import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 16 * 1024;
const TRACK_LIMIT = 20;
const TRACK_WINDOW_SECONDS = 600;
const ORDER_NUMBER_RE = /^FR-[A-Z0-9-]{4,40}$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const LAST4_RE = /^\d{4}$/;
const NOT_FOUND_MESSAGE =
  "Pesanan tidak ditemukan atau kontak tidak cocok. Periksa kembali nomor pesanan dan email atau 4 digit terakhir nomor HP Anda.";

const localRateBuckets = new Map<string, { count: number; resetAt: number }>();

const timedFetch: typeof fetch = (input, init) =>
  fetch(input, {
    ...init,
    signal: init?.signal
      ? AbortSignal.any([init.signal, AbortSignal.timeout(10000)])
      : AbortSignal.timeout(10000),
  });

function extractClientKey(request: Request): string {
  // Prefer Vercel-set edge headers over client-spoofable forwarding headers.
  const raw =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0] ||
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0] ||
    "anonymous";
  return raw.trim().slice(0, 100) || "anonymous";
}

function checkLocalRateLimit(clientKey: string): Response | null {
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
      resetAt: now + TRACK_WINDOW_SECONDS * 1000,
    });
    return null;
  }
  if (bucket.count >= TRACK_LIMIT) {
    return Response.json(
      { error: "Terlalu banyak percobaan pelacakan. Tunggu sebentar lalu coba lagi." },
      { status: 429, headers: NO_STORE },
    );
  }
  bucket.count += 1;
  return null;
}

type TrackOrderRow = {
  order_number: string;
  status: string;
  created_at: string;
  updated_at: string;
  courier: string;
  payment_method: string;
  tracking_courier?: string | null;
  tracking_number?: string | null;
  total: number;
  paid_at?: string | null;
  address_snapshot?: { phone?: string | null } | null;
  profiles?: { email?: string | null; phone?: string | null } | null;
  order_items?: { format?: string; quantity?: number }[] | null;
  order_status_history?: { status: string; created_at: string }[] | null;
};

function phoneLast4(value?: string | null): string {
  const digits = (value || "").replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : "";
}

export async function POST(request: Request) {
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return Response.json(
      { error: "Permintaan tidak dapat dibaca." },
      { status: 400, headers: NO_STORE },
    );
  }
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return Response.json(
      { error: "Permintaan terlalu besar." },
      { status: 413, headers: NO_STORE },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return Response.json(
        { error: "Format permintaan tidak valid." },
        { status: 400, headers: NO_STORE },
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return Response.json(
      { error: "Data JSON tidak valid." },
      { status: 400, headers: NO_STORE },
    );
  }

  const orderNumber =
    typeof body.orderNumber === "string"
      ? body.orderNumber.trim().toUpperCase()
      : "";
  const contactRaw =
    typeof body.contact === "string" ? body.contact.trim() : "";

  if (!ORDER_NUMBER_RE.test(orderNumber)) {
    return Response.json(
      { error: "Masukkan nomor pesanan yang valid (contoh: FR-XXXXXXXXXXXX)." },
      { status: 400, headers: NO_STORE },
    );
  }

  const isEmailContact = contactRaw.includes("@");
  const normalizedEmail = isEmailContact ? contactRaw.toLowerCase() : "";
  const normalizedDigits = isEmailContact ? "" : contactRaw.replace(/\D/g, "");
  const contactLast4 =
    normalizedDigits.length >= 4 ? normalizedDigits.slice(-4) : "";

  if (
    (isEmailContact && (!EMAIL_RE.test(normalizedEmail) || normalizedEmail.length > 254)) ||
    (!isEmailContact && !LAST4_RE.test(contactLast4))
  ) {
    return Response.json(
      { error: "Masukkan email akun atau minimal 4 digit terakhir nomor HP pemesan." },
      { status: 400, headers: NO_STORE },
    );
  }

  const clientKey = extractClientKey(request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    const limited = checkLocalRateLimit(clientKey);
    if (limited) return limited;
    return Response.json(
      { error: NOT_FOUND_MESSAGE },
      { status: 404, headers: NO_STORE },
    );
  }

  const adminDb = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: timedFetch },
  });

  try {
    const { data: allowed, error: rateErr } = await adminDb.rpc(
      "consume_server_rate_limit",
      {
        p_scope: "order_track_lookup",
        p_key: clientKey,
        p_limit: TRACK_LIMIT,
        p_window_seconds: TRACK_WINDOW_SECONDS,
      },
    );
    if (rateErr) {
      return Response.json(
        { error: "Pembatas keamanan pelacakan sedang tidak tersedia." },
        { status: 503, headers: NO_STORE },
      );
    }
    if (!allowed) {
      return Response.json(
        { error: "Terlalu banyak percobaan pelacakan. Tunggu sebentar lalu coba lagi." },
        { status: 429, headers: NO_STORE },
      );
    }
  } catch {
    return Response.json(
      { error: "Pembatas keamanan pelacakan sedang tidak tersedia." },
      { status: 503, headers: NO_STORE },
    );
  }

  let orderRes: { data: TrackOrderRow | null; error: unknown };
  try {
    const query = await adminDb
      .from("orders")
      .select(
        "order_number,status,created_at,updated_at,courier,payment_method,tracking_courier,tracking_number,total,paid_at,address_snapshot,profiles!orders_user_id_fkey(email,phone),order_items(format,quantity),order_status_history(status,created_at)",
      )
      .eq("order_number", orderNumber)
      .maybeSingle();
    orderRes = {
      data: (query.data as TrackOrderRow | null) ?? null,
      error: query.error,
    };
  } catch {
    return Response.json(
      { error: "Status pesanan sedang tidak dapat diperiksa. Coba lagi." },
      { status: 503, headers: NO_STORE },
    );
  }

  if (orderRes.error) {
    return Response.json(
      { error: "Status pesanan sedang tidak dapat diperiksa. Coba lagi." },
      { status: 503, headers: NO_STORE },
    );
  }

  const row = orderRes.data;
  if (!row) {
    return Response.json(
      { error: NOT_FOUND_MESSAGE },
      { status: 404, headers: NO_STORE },
    );
  }

  // Uniform 404 on contact mismatch prevents order number enumeration and PII disclosure.
  const rowEmail = (row.profiles?.email || "").trim().toLowerCase();
  const matched = isEmailContact
    ? Boolean(rowEmail && rowEmail === normalizedEmail)
    : Boolean(
        contactLast4 &&
          (phoneLast4(row.address_snapshot?.phone) === contactLast4 ||
            phoneLast4(row.profiles?.phone) === contactLast4),
      );

  if (!matched) {
    return Response.json(
      { error: NOT_FOUND_MESSAGE },
      { status: 404, headers: NO_STORE },
    );
  }

  const items = Array.isArray(row.order_items) ? row.order_items : [];
  const itemCount = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const hasPhysical = items.some((item) => item.format === "fisik");
  const history = Array.isArray(row.order_status_history)
    ? [...row.order_status_history]
        .map((h) => ({ status: h.status, date: h.created_at }))
        .sort((a, b) => a.date.localeCompare(b.date))
    : [];

  return Response.json(
    {
      order: {
        orderNumber: row.order_number,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        courier: row.courier,
        paymentMethod: row.payment_method,
        trackingCourier: row.tracking_courier || "",
        trackingNumber: row.tracking_number || "",
        total: row.total,
        paidAt: row.paid_at || null,
        itemCount,
        hasPhysical,
        history,
      },
    },
    { status: 200, headers: NO_STORE },
  );
}
