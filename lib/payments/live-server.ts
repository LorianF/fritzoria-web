import { createClient } from "@supabase/supabase-js";
import { PaymentLiveError, publicLiveSession, xenditLiveRequest } from "./xendit-live";

export function liveDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new PaymentLiveError("Konfigurasi server pembayaran belum tersedia.", 503);
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(10000) }),
    },
  });
}

export async function enforceLiveRateLimit(
  scope: string,
  subjectKey: string,
  limit: number,
  windowSeconds: number,
) {
  const { data, error } = await liveDatabase().rpc("consume_server_rate_limit", {
    p_scope: scope,
    p_key: subjectKey,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    throw new PaymentLiveError("Pembatas keamanan pembayaran belum tersedia.", 503);
  }
  if (!data) {
    throw new PaymentLiveError("Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.", 429);
  }
}

export async function reconcileLiveOrder(
  key: string,
  sessionId: string,
  expectedUser?: string,
  expectedOrderId?: string,
) {
  const session = await xenditLiveRequest(key, `/sessions/${encodeURIComponent(sessionId)}`);
  const meta = session.metadata;
  if (
    meta?.fritzoria_mode !== "live" ||
    !/^[0-9a-f-]{36}$/i.test(meta?.fritzoria_order_id || "") ||
    (expectedUser && meta.fritzoria_user_id !== expectedUser) ||
    (expectedOrderId && meta.fritzoria_order_id !== expectedOrderId)
  ) {
    throw new PaymentLiveError("Sesi pembayaran tidak ditemukan.", 404);
  }

  const db = liveDatabase();
  const { data: order, error } = await db
    .from("orders")
    .select("*")
    .eq("id", meta.fritzoria_order_id)
    .eq("user_id", meta.fritzoria_user_id)
    .eq("payment_provider", "xendit")
    .maybeSingle();

  if (error) throw new PaymentLiveError("Status pesanan belum dapat diperiksa.", 503);
  if (!order) throw new PaymentLiveError("Pesanan tidak ditemukan.", 404);

  const payment = publicLiveSession(session, order.user_id, order.total, order.id);
  if (
    payment.id !== sessionId ||
    payment.channel !== order.payment_channel ||
    (order.payment_session_id && order.payment_session_id !== sessionId)
  ) {
    throw new PaymentLiveError("Sesi pembayaran tidak cocok dengan pesanan.", 502);
  }

  const { data: saved, error: saveError } = await db.rpc("reconcile_xendit_order", {
    p_order_id: order.id,
    p_user: order.user_id,
    p_session: payment.id,
    p_status: payment.status,
    p_url: payment.url,
    p_expires: session.expires_at || null,
  });

  if (saveError) {
    throw new PaymentLiveError("Status pembayaran belum tersimpan. Coba periksa kembali.", 503);
  }

  return { order: saved, payment };
}
