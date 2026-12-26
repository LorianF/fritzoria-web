import { createClient } from "@supabase/supabase-js";
import catalog from "@/lib/store/catalog.json";
import {
  cartError,
  isVoucherAvailable,
  money,
  totals,
  unit,
  voucherUsable,
} from "@/lib/store/logic";
import { mergeCuratedCatalog } from "@/lib/store/reading-meta";
import type {
  Book,
  GuestOrder,
  Line,
  OrderLine,
  OrderStatus,
  Voucher,
} from "@/lib/store/types";
import {
  fromDatabaseBook,
  isMissingColumnError,
  LEGACY_PUBLIC_BOOK_COLUMNS,
  PUBLIC_BOOK_COLUMNS,
  type DatabaseBook,
} from "@/lib/supabase/books";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 16 * 1024;
const SIMULATE_LIMIT = 30;
const SIMULATE_WINDOW_SECONDS = 600;
const localRateBuckets = new Map<string, { count: number; resetAt: number }>();

class ServiceUnavailableError extends Error {}

function extractClientKey(request: Request): string {
  // Prefer Vercel-set edge headers over client-spoofable forwarding headers.
  const raw =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0] ||
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0] ||
    "anonymous";
  const cleaned = raw.trim().slice(0, 100);
  return cleaned || "anonymous";
}

async function enforceSimulateRateLimit(request: Request): Promise<Response | null> {
  const clientKey = extractClientKey(request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (url && serviceKey) {
    try {
      const adminDb = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
          fetch: (input, init) =>
            fetch(input, { ...init, signal: AbortSignal.timeout(5000) }),
        },
      });
      const { data, error } = await adminDb.rpc("consume_server_rate_limit", {
        p_scope: "checkout_simulate",
        p_key: clientKey,
        p_limit: SIMULATE_LIMIT,
        p_window_seconds: SIMULATE_WINDOW_SECONDS,
      });
      if (error) {
        return Response.json(
          { error: "Pembatas keamanan simulasi sedang tidak tersedia." },
          { status: 503, headers: NO_STORE },
        );
      }
      if (!data) {
        return Response.json(
          { error: "Terlalu banyak percobaan simulasi. Tunggu sebentar lalu coba lagi." },
          { status: 429, headers: NO_STORE },
        );
      }
      return null;
    } catch {
      return Response.json(
        { error: "Pembatas keamanan simulasi sedang tidak tersedia." },
        { status: 503, headers: NO_STORE },
      );
    }
  }

  // Fallback in-memory window when service-role DB rate limiting is not configured.
  const now = Date.now();
  if (localRateBuckets.size > 1000) {
    for (const [k, v] of localRateBuckets) {
      if (v.resetAt <= now) localRateBuckets.delete(k);
    }
  }
  const bucket = localRateBuckets.get(clientKey);
  if (!bucket || bucket.resetAt <= now) {
    localRateBuckets.set(clientKey, {
      count: 1,
      resetAt: now + SIMULATE_WINDOW_SECONDS * 1000,
    });
    return null;
  }
  if (bucket.count >= SIMULATE_LIMIT) {
    return Response.json(
      { error: "Terlalu banyak percobaan simulasi. Tunggu sebentar lalu coba lagi." },
      { status: 429, headers: NO_STORE },
    );
  }
  bucket.count += 1;
  return null;
}

const DEFAULT_VOUCHERS: Voucher[] = [
  {
    code: "BACA10",
    percent: 10,
    max: 30000,
    min: 150000,
    active: true,
    description: "Hemat 10%, maksimal Rp30.000. Minimum belanja Rp150.000.",
  },
  {
    code: "FRITZORIA15",
    percent: 15,
    max: 50000,
    min: 300000,
    active: true,
    description: "Hemat 15%, maksimal Rp50.000. Minimum belanja Rp300.000.",
  },
];

const PAYMENT_METHODS = new Set([
  "COD (Simulasi)",
  "Transfer Bank (Simulasi)",
  "QRIS (Simulasi)",
]);

async function loadPublicBooksForCheckout(): Promise<Book[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    try {
      const db = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const primary = await db
        .from("books")
        .select(PUBLIC_BOOK_COLUMNS)
        .eq("hidden", false)
        .abortSignal(AbortSignal.timeout(10000));
      let data: unknown[] | null = primary.data as unknown[] | null;
      let error: unknown = primary.error;
      if (error && isMissingColumnError(error)) {
        const fallback = await db
          .from("books")
          .select(`${LEGACY_PUBLIC_BOOK_COLUMNS},reader_path`)
          .eq("hidden", false)
          .abortSignal(AbortSignal.timeout(10000));
        data = fallback.data as unknown[] | null;
        error = fallback.error;
      }
      if (!error && Array.isArray(data) && data.length > 0) {
        return mergeCuratedCatalog((data as DatabaseBook[]).map(fromDatabaseBook));
      }
    } catch {
      /* fallback cleanly to curated local catalog */
    }
  }
  return mergeCuratedCatalog((catalog as Book[]).filter((b) => !b.hidden));
}

async function resolveVoucher(code: string): Promise<Voucher | undefined> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return undefined;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    let data: Record<string, unknown> | null = null;
    let error: unknown = null;
    try {
      const db = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const res = await db
        .from("vouchers")
        .select("id,code,percent,max_discount,min_subtotal,quota,used_count,active,description,expires_at")
        .eq("code", normalized)
        .abortSignal(AbortSignal.timeout(6000))
        .maybeSingle();
      data = res.data as Record<string, unknown> | null;
      error = res.error;
    } catch {
      throw new ServiceUnavailableError("Layanan voucher sedang tidak tersedia. Silakan coba lagi.");
    }
    if (error) {
      throw new ServiceUnavailableError("Layanan voucher sedang tidak tersedia. Silakan coba lagi.");
    }
    if (!data) {
      return undefined;
    }
    return {
      id: String(data.id),
      code: String(data.code),
      percent: Number(data.percent),
      max: Number(data.max_discount),
      min: Number(data.min_subtotal),
      quota: (data.quota as number | null | undefined) ?? null,
      usedCount: Number(data.used_count ?? 0),
      active: Boolean(data.active),
      description: String(data.description || ""),
      expiresAt: (data.expires_at as string | null | undefined) ?? null,
    };
  }

  return DEFAULT_VOUCHERS.find((v) => v.code === normalized);
}

function badRequest(message: string) {
  return Response.json({ error: message }, { status: 400, headers: NO_STORE });
}

export async function POST(request: Request) {
  const limited = await enforceSimulateRateLimit(request);
  if (limited) return limited;

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return badRequest("Data JSON checkout tidak dapat dibaca.");
  }
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return Response.json(
      { error: "Permintaan checkout terlalu besar." },
      { status: 413, headers: NO_STORE },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return badRequest("Format data checkout tidak valid.");
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return badRequest("Data JSON checkout tidak dapat dibaca.");
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 2 || name.length > 80) {
    return badRequest("Nama penerima harus diisi (2–80 karakter).");
  }

  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const phoneDigits = phone.replace(/\D/g, "");
  if (phone.length < 8 || phone.length > 20 || phoneDigits.length < 8 || !/^[\d+\s()-]+$/.test(phone)) {
    return badRequest("Nomor telepon harus diisi dengan benar (8–20 digit).");
  }

  const paymentMethod =
    typeof body.paymentMethod === "string" ? body.paymentMethod.trim() : "";
  if (!PAYMENT_METHODS.has(paymentMethod)) {
    return badRequest("Pilih metode pembayaran simulasi yang tersedia.");
  }

  const rawLines = body.lines;
  if (!Array.isArray(rawLines) || rawLines.length < 1 || rawLines.length > 50) {
    return badRequest("Keranjang harus berisi 1–50 item buku.");
  }

  const lines: Line[] = [];
  for (const item of rawLines) {
    if (!item || typeof item !== "object") {
      return badRequest("Format item keranjang tidak valid.");
    }
    const candidate = item as Record<string, unknown>;
    const slug = typeof candidate.slug === "string" ? candidate.slug.trim() : "";
    const format = candidate.format;
    const qty = candidate.qty;
    if (
      !/^[a-z0-9]+(?:-+[a-z0-9]+)*$/.test(slug) ||
      slug.length > 200 ||
      (format !== "fisik" && format !== "ebook") ||
      typeof qty !== "number" ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > 99
    ) {
      return badRequest("Item keranjang tidak valid.");
    }
    lines.push({ slug, format, qty });
  }

  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (note.length > 300) {
    return badRequest("Catatan pesanan maksimal 300 karakter.");
  }

  const books = await loadPublicBooksForCheckout();
  const cartErr = cartError(lines, books);
  if (cartErr) {
    return badRequest(cartErr);
  }

  if (lines.some((l) => books.find((b) => b.slug === l.slug)?.preorder)) {
    return badRequest("Buku preorder belum tersedia untuk simulasi checkout.");
  }

  const physical = lines.some((l) => l.format === "fisik");
  let street = "";
  let city = "";
  let province = "";
  let postal = "";
  let courier: "Reguler" | "Ekspres" = "Reguler";

  if (physical) {
    street = typeof body.street === "string" ? body.street.trim() : "";
    city = typeof body.city === "string" ? body.city.trim() : "";
    province = typeof body.province === "string" ? body.province.trim() : "";
    postal = typeof body.postal === "string" ? body.postal.trim() : "";
    const rawCourier = typeof body.courier === "string" ? body.courier.trim() : "";

    if (street.length < 8 || street.length > 250) {
      return badRequest("Alamat lengkap jalan harus diisi (8–250 karakter).");
    }
    if (city.length < 2 || city.length > 80) {
      return badRequest("Kota/kabupaten tujuan harus diisi.");
    }
    if (province.length < 2 || province.length > 80) {
      return badRequest("Provinsi tujuan harus diisi.");
    }
    if (!/^\d{5}$/.test(postal)) {
      return badRequest("Kode pos harus terdiri dari 5 digit angka.");
    }
    if (rawCourier !== "Reguler" && rawCourier !== "Ekspres") {
      return badRequest("Pilih layanan pengiriman Reguler atau Ekspres.");
    }
    courier = rawCourier;
  } else if (paymentMethod === "COD (Simulasi)") {
    return badRequest("Pesanan e-book hanya mendukung Transfer Bank atau QRIS simulasi.");
  }

  const voucherCode =
    typeof body.voucherCode === "string" ? body.voucherCode.trim().toUpperCase() : "";
  let appliedVoucher: Voucher | undefined;
  if (voucherCode) {
    try {
      appliedVoucher = await resolveVoucher(voucherCode);
    } catch (error) {
      if (error instanceof ServiceUnavailableError) {
        return Response.json({ error: error.message }, { status: 503, headers: NO_STORE });
      }
      throw error;
    }
    if (!appliedVoucher || !isVoucherAvailable(appliedVoucher)) {
      return badRequest(`Kode voucher "${voucherCode}" tidak ditemukan atau tidak aktif.`);
    }
    const baseTotals = totals(lines, books, undefined, courier);
    if (!voucherUsable(appliedVoucher, baseTotals.subtotal)) {
      return badRequest(
        `Voucher ${appliedVoucher.code} membutuhkan minimum belanja ${money(appliedVoucher.min)}.`,
      );
    }
  }

  const summary = totals(lines, books, appliedVoucher, courier);
  const orderLines: OrderLine[] = lines.map((line) => {
    const book = books.find((b) => b.slug === line.slug)!;
    return {
      slug: line.slug,
      format: line.format,
      qty: line.qty,
      title: book.title,
      author: book.author,
      cover: book.cover,
      price: unit(book, line.format),
      readable: book.readable,
    };
  });

  const nowIso = new Date().toISOString();
  const isCod = paymentMethod.startsWith("COD");
  const status: OrderStatus = isCod ? "Menunggu pembayaran" : "Diproses";
  const orderId = `FR-SIM-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;

  const order: GuestOrder = {
    id: orderId,
    simulated: true,
    email: "tamu@fritzoria.local",
    name,
    date: nowIso,
    lines: orderLines,
    subtotal: summary.subtotal,
    discount: summary.discount,
    shipping: summary.shipping,
    total: summary.total,
    voucher: appliedVoucher?.code || "",
    courier: physical ? courier : "Pengiriman Digital",
    method: paymentMethod,
    ...(physical
      ? {
          address: {
            id: crypto.randomUUID(),
            email: "tamu@fritzoria.local",
            label: "Alamat Pengiriman",
            name,
            phone,
            city,
            province,
            postal,
            street,
            primary: true,
          },
        }
      : {}),
    status,
    history: [
      { status: "Pesanan simulasi dibuat", date: nowIso },
      { status, date: nowIso },
    ],
    note,
    ...(isCod ? {} : { paidAt: nowIso }),
    paymentProvider: "simulasi-lokal",
    paymentChannel: paymentMethod,
  };

  return Response.json({ order }, { status: 201, headers: NO_STORE });
}
