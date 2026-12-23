// Server-side Xendit Live integration. Never import this module into a Client Component.
import { createClient } from "@supabase/supabase-js";

export class PaymentLiveError extends Error {
  status: number;
  definitiveRejection: boolean;
  constructor(message: string, status = 400, definitiveRejection = false) {
    super(message);
    this.status = status;
    this.definitiveRejection = definitiveRejection;
  }
}

export const LIVE_CHANNELS = [
  "QRIS",
  "DANA",
  "OVO",
  "SHOPEEPAY",
  "LINKAJA",
  "ASTRAPAY",
  "GOPAY",
  "BCA_VIRTUAL_ACCOUNT",
  "BNI_VIRTUAL_ACCOUNT",
  "BRI_VIRTUAL_ACCOUNT",
  "MANDIRI_VIRTUAL_ACCOUNT",
  "PERMATA_VIRTUAL_ACCOUNT",
  "CIMB_VIRTUAL_ACCOUNT",
  "BSI_VIRTUAL_ACCOUNT",
] as const;

export type LiveChannel = (typeof LIVE_CHANNELS)[number];

export const LIVE_CHANNEL_MIN_AMOUNT: Record<LiveChannel, number> = {
  QRIS: 1500,
  DANA: 1000,
  OVO: 1000,
  SHOPEEPAY: 1000,
  LINKAJA: 1000,
  ASTRAPAY: 1000,
  GOPAY: 1000,
  BCA_VIRTUAL_ACCOUNT: 10000,
  BNI_VIRTUAL_ACCOUNT: 10000,
  BRI_VIRTUAL_ACCOUNT: 10000,
  MANDIRI_VIRTUAL_ACCOUNT: 10000,
  PERMATA_VIRTUAL_ACCOUNT: 10000,
  CIMB_VIRTUAL_ACCOUNT: 10000,
  BSI_VIRTUAL_ACCOUNT: 10000,
};

// Biaya admin Xendit ditanggung toko (Rp0 tambahan untuk pembeli).
export const LIVE_BUYER_SURCHARGE = 0;

export function liveEnvironmentEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.XENDIT_LIVE_ENABLED !== "true") return false;
  const key = (env.XENDIT_LIVE_SECRET_KEY || env.XENDIT_SECRET_KEY || "").trim();
  return key.startsWith("xnd_production_");
}

export function liveKey(env: NodeJS.ProcessEnv = process.env): string {
  if (env.XENDIT_LIVE_ENABLED !== "true") {
    throw new PaymentLiveError("Pembayaran online Xendit Live belum diaktifkan.", 404);
  }
  const key = (env.XENDIT_LIVE_SECRET_KEY || env.XENDIT_SECRET_KEY || "").trim();
  if (!key.startsWith("xnd_production_")) {
    throw new PaymentLiveError(
      "Secret API Key Xendit Live (xnd_production_...) belum dikonfigurasi.",
      503,
    );
  }
  return key;
}

export function liveWebhookToken(env: NodeJS.ProcessEnv = process.env): string {
  return (env.XENDIT_LIVE_WEBHOOK_TOKEN || env.XENDIT_WEBHOOK_TOKEN || "").trim();
}

export async function liveCustomerContext(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) throw new PaymentLiveError("Masuk untuk melanjutkan pembayaran.", 401);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new PaymentLiveError("Konfigurasi autentikasi belum tersedia.", 503);
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(10000) }),
    },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) {
    throw new PaymentLiveError("Sesi tidak valid. Silakan masuk kembali.", 401);
  }
  return {
    userId: data.user.id,
    email: data.user.email || "",
    name: String(data.user.user_metadata?.name || data.user.email?.split("@")[0] || "Pembeli Fritzoria"),
    db,
  };
}

export function parseLiveLines(value: unknown) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 50) {
    throw new PaymentLiveError("Keranjang harus berisi 1–50 item.");
  }
  const seen = new Set<string>();
  return value.map((line) => {
    const slug = line?.slug;
    const format = line?.format;
    const qty = line?.qty;
    const key = `${slug}:${format}`;
    if (
      !line ||
      typeof slug !== "string" ||
      !/^[a-z0-9-]{1,180}$/.test(slug) ||
      (format !== "fisik" && format !== "ebook") ||
      !Number.isSafeInteger(qty) ||
      qty < 1 ||
      qty > 99 ||
      (format === "ebook" && qty !== 1) ||
      seen.has(key)
    ) {
      throw new PaymentLiveError("Isi keranjang pembayaran tidak valid.");
    }
    seen.add(key);
    return { slug, format: format as "fisik" | "ebook", qty: qty as number };
  });
}

export function validateChannelAmount(channel: string, amount: number): LiveChannel {
  if (!LIVE_CHANNELS.includes(channel as LiveChannel)) {
    throw new PaymentLiveError("Channel pembayaran tidak didukung.");
  }
  const typed = channel as LiveChannel;
  const min = LIVE_CHANNEL_MIN_AMOUNT[typed];
  if (!Number.isSafeInteger(amount) || amount < min) {
    throw new PaymentLiveError(
      `Minimum transaksi untuk ${typed.replaceAll("_", " ")} adalah Rp${min.toLocaleString("id-ID")}.`,
    );
  }
  if (amount > 50000000) {
    throw new PaymentLiveError("Nominal transaksi melebihi batas maksimum Rp50.000.000.");
  }
  return typed;
}

export function livePayload(input: {
  orderId: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  channel: LiveChannel;
  amount: number;
  discount: number;
  shipping: number;
  expiresAt: string;
  returnUrl: string;
  items: { slug: string; title: string; format: string; quantity: number; unit_price: number }[];
}) {
  validateChannelAmount(input.channel, input.amount);
  const safeName =
    input.customerName.replace(/[^a-zA-Z0-9 .,'-]/g, "").trim().slice(0, 60) ||
    "Pembeli Fritzoria";

  // Include itemized lines when there is no voucher discount so Xendit's item sum matches amount exactly.
  const xenditItems =
    input.discount === 0
      ? [
          ...input.items.map((item) => ({
            reference_id: item.slug,
            name: item.title.slice(0, 100),
            type: item.format === "ebook" ? "DIGITAL_PRODUCT" : "PHYSICAL_PRODUCT",
            category: "BOOKS",
            quantity: item.quantity,
            net_unit_amount: item.unit_price,
          })),
          ...(input.shipping > 0
            ? [
                {
                  reference_id: "shipping",
                  name: "Biaya pengiriman Fritzoria",
                  type: "FEE",
                  category: "SHIPPING",
                  quantity: 1,
                  net_unit_amount: input.shipping,
                },
              ]
            : []),
        ]
      : [
          {
            reference_id: input.orderNumber,
            name: `Pesanan Fritzoria ${input.orderNumber} (termasuk diskon & ongkir)`,
            type: "PHYSICAL_PRODUCT",
            category: "BOOKS",
            quantity: 1,
            net_unit_amount: input.amount,
          },
        ];

  return {
    reference_id: input.orderNumber,
    session_type: "PAY",
    mode: "PAYMENT_LINK",
    country: "ID",
    currency: "IDR",
    amount: input.amount,
    allowed_payment_channels: [input.channel],
    allow_save_payment_method: "DISABLED",
    description: `Pembayaran pesanan Fritzoria ${input.orderNumber}`,
    expires_at: input.expiresAt,
    locale: "id",
    success_return_url: input.returnUrl,
    cancel_return_url: input.returnUrl,
    customer: {
      reference_id: `fritzoria-${input.orderId.replaceAll("-", "")}`,
      type: "INDIVIDUAL",
      individual_detail: { given_names: safeName },
    },
    metadata: {
      fritzoria_mode: "live",
      fritzoria_user_id: input.userId,
      fritzoria_order_id: input.orderId,
      fritzoria_order_number: input.orderNumber,
    },
    items: xenditItems,
  };
}

export async function xenditLiveRequest(key: string, path: string, payload?: unknown) {
  let response: Response;
  try {
    response = await fetch(`https://api.xendit.co${path}`, {
      method: payload ? "POST" : "GET",
      headers: {
        Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: payload ? JSON.stringify(payload) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new PaymentLiveError(
      "Xendit belum merespons. Periksa status pesanan Anda sebelum membuat pembayaran baru.",
      502,
      false,
    );
  }
  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    const code = [
      "DUPLICATE_ERROR",
      "API_VALIDATION_ERROR",
      "INVALID_PAYMENT_CHANNEL",
      "INVALID_AMOUNT",
      "INVALID_URL",
      "MISSING_CUSTOMER",
      "CHANNEL_NOT_ACTIVATED",
    ].includes(errorBody?.error_code)
      ? errorBody.error_code
      : "";
    const definitive =
      [400, 401, 403, 422].includes(response.status) && code !== "DUPLICATE_ERROR";
    const message =
      response.status === 401 || response.status === 403
        ? "Xendit menolak akses. Periksa konfigurasi API key Live untuk Payments / Payment Sessions."
        : response.status === 404
          ? "Sesi pembayaran tidak ditemukan."
          : code === "CHANNEL_NOT_ACTIVATED" || code === "INVALID_PAYMENT_CHANNEL"
            ? "Channel pembayaran ini belum diaktifkan pada akun Xendit toko. Pilih metode lain."
            : "Xendit belum dapat memproses pembayaran. Pilih metode lain atau coba kembali.";
    throw new PaymentLiveError(
      `${message}${code ? ` (${code})` : ""}`,
      response.status === 404 ? 404 : 502,
      definitive,
    );
  }
  return response.json();
}

export function publicLiveSession(
  data: Record<string, unknown>,
  userId: string,
  expectedAmount: number,
  expectedOrderId?: string,
) {
  const metadata = data.metadata as Record<string, unknown> | undefined;
  if (
    metadata?.fritzoria_mode !== "live" ||
    metadata.fritzoria_user_id !== userId ||
    (expectedOrderId && metadata.fritzoria_order_id !== expectedOrderId)
  ) {
    throw new PaymentLiveError("Sesi pembayaran tidak ditemukan.", 404);
  }
  if (data.amount !== expectedAmount || data.currency !== "IDR") {
    throw new PaymentLiveError("Nominal sesi pembayaran tidak sesuai.", 502);
  }
  const channels = data.allowed_payment_channels;
  if (
    !Array.isArray(channels) ||
    channels.length !== 1 ||
    !LIVE_CHANNELS.includes(channels[0] as LiveChannel)
  ) {
    throw new PaymentLiveError("Channel sesi pembayaran tidak sesuai.", 502);
  }
  let url: URL | undefined;
  try {
    if (data.payment_link_url) url = new URL(String(data.payment_link_url));
  } catch {
    /* rejected below */
  }
  if (
    (!url && (data.status === "ACTIVE" || data.payment_link_url != null)) ||
    (url &&
      (url.protocol !== "https:" ||
        url.username ||
        url.password ||
        !["checkout.xendit.co", "xen.to"].includes(url.hostname)))
  ) {
    throw new PaymentLiveError(
      "Xendit tidak mengembalikan tautan pembayaran Live yang dikenal.",
      502,
    );
  }
  if (
    !/^ps-[a-zA-Z0-9-]{20,64}$/.test(String(data.payment_session_id)) ||
    !["ACTIVE", "COMPLETED", "EXPIRED", "CANCELED"].includes(String(data.status))
  ) {
    throw new PaymentLiveError("Respons sesi pembayaran tidak valid.", 502);
  }
  return {
    id: String(data.payment_session_id),
    url: url?.href || "",
    status: String(data.status) as "ACTIVE" | "COMPLETED" | "EXPIRED" | "CANCELED",
    amount: expectedAmount,
    channel: channels[0] as LiveChannel,
  };
}
