import {
  liveCustomerContext,
  liveKey,
  livePayload,
  parseLiveLines,
  PaymentLiveError,
  publicLiveSession,
  validateChannelAmount,
  xenditLiveRequest,
} from "@/lib/payments/xendit-live";
import {
  enforceLiveRateLimit,
  liveDatabase,
  reconcileLiveOrder,
} from "@/lib/payments/live-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const orderNumRe = /^FR-[A-Z0-9-]{4,40}$/;

function assertAllowedOrigin(request: Request): string {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) {
    throw new PaymentLiveError("Origin tidak diizinkan.", 403);
  }
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    throw new PaymentLiveError("Origin tidak diizinkan.", 403);
  }
  if ((parsed.protocol !== "https:" && parsed.protocol !== "http:") || parsed.host !== host) {
    throw new PaymentLiveError("Origin tidak diizinkan.", 403);
  }
  return parsed.origin;
}

function fail(error: unknown) {
  return Response.json(
    {
      error:
        error instanceof PaymentLiveError
          ? error.message
          : "Pembayaran online belum dapat diproses.",
    },
    { status: error instanceof PaymentLiveError ? error.status : 500, headers },
  );
}

export async function GET(request: Request) {
  try {
    const key = liveKey();
    const { db, userId } = await liveCustomerContext(request);
    await enforceLiveRateLimit("xendit_live_status", userId, 60, 600);
    const params = new URL(request.url).searchParams;
    const orderNumber = params.get("orderNumber");
    const orderId = params.get("id");

    if (!orderNumber && !orderId) {
      throw new PaymentLiveError("Sertakan nomor pesanan untuk memeriksa pembayaran.");
    }
    if (orderNumber && !orderNumRe.test(orderNumber)) {
      throw new PaymentLiveError("Nomor pesanan tidak valid.");
    }
    if (orderId && !uuidRe.test(orderId)) {
      throw new PaymentLiveError("ID pesanan tidak valid.");
    }

    let query = db
      .from("orders")
      .select("id,order_number,status,total,payment_provider,payment_channel,payment_session_id,payment_url,payment_expires_at,payment_setup_error,paid_at")
      .eq("user_id", userId)
      .eq("payment_provider", "xendit");
    query = orderNumber ? query.eq("order_number", orderNumber) : query.eq("id", orderId!);
    const { data, error } = await query.maybeSingle();
    if (error) throw new PaymentLiveError("Pesanan tidak dapat dimuat.", 503);
    if (!data) throw new PaymentLiveError("Pesanan online tidak ditemukan.", 404);

    if (
      data.payment_session_id &&
      ["Menunggu pembayaran", "Pembayaran gagal", "Dibatalkan"].includes(data.status)
    ) {
      return Response.json(
        await reconcileLiveOrder(key, data.payment_session_id, userId, data.id),
        { headers },
      );
    }

    return Response.json(
      {
        order: data,
        payment: data.payment_session_id
          ? {
              id: data.payment_session_id,
              url: data.payment_url || "",
              status:
                data.status === "Menunggu pembayaran"
                  ? "ACTIVE"
                  : ["Diproses", "Dikirim", "Selesai", "Retur diajukan", "Dikembalikan", "Menunggu verifikasi"].includes(data.status)
                    ? "COMPLETED"
                    : data.status === "Dibatalkan"
                      ? "CANCELED"
                      : "EXPIRED",
              amount: data.total,
              channel: data.payment_channel,
            }
          : null,
      },
      { headers },
    );
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    const key = liveKey();
    const allowedOrigin = assertAllowedOrigin(request);
    const { userId, name } = await liveCustomerContext(request);
    await enforceLiveRateLimit("xendit_live_create", userId, 20, 3600);

    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 16000) throw new PaymentLiveError("Permintaan terlalu besar.", 413);
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new PaymentLiveError("Permintaan tidak valid.");
    }

    if (!body || !uuidRe.test(body.key)) {
      throw new PaymentLiveError("Kunci transaksi tidak valid.");
    }
    const lines = parseLiveLines(body.lines);
    const channel = validateChannelAmount(body.channel, Number(body.expectedTotal));
    if (body.courier !== "Reguler" && body.courier !== "Ekspres") {
      throw new PaymentLiveError("Pilih kurir Reguler atau Ekspres.", 400);
    }
    const courier = body.courier;
    const note = typeof body.note === "string" ? body.note.slice(0, 300) : "";
    const voucherCode =
      typeof body.voucherCode === "string" && body.voucherCode.trim()
        ? body.voucherCode.trim().toUpperCase()
        : null;
    const addressId =
      typeof body.addressId === "string" && uuidRe.test(body.addressId)
        ? body.addressId
        : null;

    const db = liveDatabase();

    // Check existing order for idempotent retry first.
    const existing = await db
      .from("orders")
      .select("*")
      .eq("user_id", userId)
      .eq("checkout_key", body.key)
      .maybeSingle();
    if (existing.error) {
      throw new PaymentLiveError("Penyimpanan pesanan belum tersedia.", 503);
    }
    if (existing.data) {
      if (existing.data.payment_session_id) {
        return Response.json(
          await reconcileLiveOrder(
            key,
            existing.data.payment_session_id,
            userId,
            existing.data.id,
          ),
          { headers },
        );
      }
      throw new PaymentLiveError(
        "Pesanan sudah tercatat. Buka detail pesanan Anda untuk memeriksa status pembayaran.",
        409,
      );
    }

    const reserved = await db.rpc("reserve_xendit_order", {
      p_key: body.key,
      p_user: userId,
      p_address: addressId,
      p_lines: lines,
      p_courier: courier,
      p_channel: channel,
      p_note: note,
      p_expected_total: body.expectedTotal,
      p_voucher_code: voucherCode,
    });
    if (reserved.error) {
      const safeMessage =
        reserved.error.code === "P0001" && reserved.error.message
          ? reserved.error.message
          : "Pesanan belum dapat dibuat. Periksa stok dan total terbaru.";
      throw new PaymentLiveError(
        safeMessage,
        reserved.error.code === "P0001" ? 409 : 503,
      );
    }

    const reservedOrder = reserved.data.order;
    if (!reserved.data.created) {
      if (reservedOrder.payment_session_id) {
        return Response.json(
          await reconcileLiveOrder(
            key,
            reservedOrder.payment_session_id,
            userId,
            reservedOrder.id,
          ),
          { headers },
        );
      }
      throw new PaymentLiveError(
        "Transaksi sedang diproses. Periksa halaman Pesanan saya sebelum mencoba ulang.",
        409,
      );
    }

    const returnUrl = new URL(`/pesanan/${reservedOrder.order_number}`, allowedOrigin);
    returnUrl.searchParams.set("pembayaran", "kembali");

    const payload = livePayload({
      orderId: reservedOrder.id,
      orderNumber: reservedOrder.order_number,
      userId,
      customerName: name,
      channel,
      amount: reservedOrder.total,
      discount: reservedOrder.discount || 0,
      shipping: reservedOrder.shipping || 0,
      expiresAt: reservedOrder.payment_expires_at,
      returnUrl: returnUrl.href,
      items: reserved.data.items || [],
    });

    try {
      const sessionData = await xenditLiveRequest(key, "/sessions", payload);
      const payment = publicLiveSession(
        sessionData,
        userId,
        reservedOrder.total,
        reservedOrder.id,
      );
      if (payment.channel !== channel) {
        throw new PaymentLiveError("Channel sesi pembayaran tidak cocok.", 502, false);
      }
      const saved = await db.rpc("reconcile_xendit_order", {
        p_order_id: reservedOrder.id,
        p_user: userId,
        p_session: payment.id,
        p_status: payment.status,
        p_url: payment.url,
        p_expires: sessionData.expires_at || reservedOrder.payment_expires_at,
      });
      if (saved.error) {
        throw new PaymentLiveError(
          "Sesi pembayaran dibuat, tetapi konfirmasi penyimpanan tertunda. Buka Pesanan saya.",
          503,
          false,
        );
      }
      return Response.json(
        { order: saved.data, payment },
        { status: 201, headers },
      );
    } catch (error) {
      const releaseStock =
        error instanceof PaymentLiveError && error.definitiveRejection;
      const message =
        error instanceof PaymentLiveError
          ? error.message
          : "Hasil pembayaran Xendit belum terkonfirmasi. Periksa Pesanan saya.";
      try {
        await db.rpc("fail_xendit_order_setup", {
          p_order_id: reservedOrder.id,
          p_user: userId,
          p_error: message,
          p_release_stock: releaseStock,
        });
      } catch {
        /* preserve original error */
      }
      throw error;
    }
  } catch (error) {
    return fail(error);
  }
}
