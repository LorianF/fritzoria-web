import type { Book, SocialPlatformId, StoreSettings } from "./types";

export const DEFAULT_WHATSAPP = "6285349851329";
export const DEFAULT_INSTAGRAM = "https://www.instagram.com/pramzjr/";
export const DEFAULT_CONTACT_HOURS = "Setiap hari, 09.00 - 21.00 WIB";
export const DEFAULT_HOME_BANNER = "Buku yang tepat, untuk setiap babak hidup.";

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  homeBanner: DEFAULT_HOME_BANNER,
  whatsapp: DEFAULT_WHATSAPP,
  email: "",
  hours: DEFAULT_CONTACT_HOURS,
  instagram: DEFAULT_INSTAGRAM,
  tiktok: "",
  x: "",
  youtube: "",
  facebook: "",
  threads: "",
};

export type SocialPlatformMeta = {
  id: SocialPlatformId;
  settingKey: string;
  label: string;
  placeholder: string;
  hosts: string[];
};

export const SOCIAL_PLATFORMS: SocialPlatformMeta[] = [
  {
    id: "instagram",
    settingKey: "social_instagram",
    label: "Instagram",
    placeholder: "https://www.instagram.com/namaakun/",
    hosts: ["instagram.com"],
  },
  {
    id: "tiktok",
    settingKey: "social_tiktok",
    label: "TikTok",
    placeholder: "https://www.tiktok.com/@namaakun",
    hosts: ["tiktok.com"],
  },
  {
    id: "x",
    settingKey: "social_x",
    label: "X",
    placeholder: "https://x.com/namaakun",
    hosts: ["x.com", "twitter.com"],
  },
  {
    id: "youtube",
    settingKey: "social_youtube",
    label: "YouTube",
    placeholder: "https://www.youtube.com/@namakanal",
    hosts: ["youtube.com", "youtu.be"],
  },
  {
    id: "facebook",
    settingKey: "social_facebook",
    label: "Facebook",
    placeholder: "https://www.facebook.com/namahalaman",
    hosts: ["facebook.com", "fb.com"],
  },
  {
    id: "threads",
    settingKey: "social_threads",
    label: "Threads",
    placeholder: "https://www.threads.net/@namaakun",
    hosts: ["threads.net", "threads.com"],
  },
];

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function normalizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  let normalized = digits;
  if (normalized.startsWith("0")) {
    normalized = `62${normalized.slice(1)}`;
  } else if (normalized.startsWith("8")) {
    normalized = `62${normalized}`;
  }
  return /^62[0-9]{8,14}$/.test(normalized) ? normalized : "";
}

export function formatWhatsAppDisplay(phone: string): string {
  const normalized = normalizeWhatsAppNumber(phone) || DEFAULT_WHATSAPP;
  const local = `0${normalized.slice(2)}`;
  if (local.length === 12) {
    return `${local.slice(0, 4)}-${local.slice(4, 8)}-${local.slice(8)}`;
  }
  if (local.length === 11) {
    return `${local.slice(0, 4)}-${local.slice(4, 7)}-${local.slice(7)}`;
  }
  return local.replace(/(\d{4})(?=\d)/g, "$1-");
}

export function formatWhatsAppInternational(phone: string): string {
  const normalized = normalizeWhatsAppNumber(phone) || DEFAULT_WHATSAPP;
  const tail = normalized.slice(2);
  if (tail.length === 11) {
    return `+62-${tail.slice(0, 3)}-${tail.slice(3, 7)}-${tail.slice(7)}`;
  }
  return `+${normalized}`;
}

function hostMatches(hostname: string, allowedHosts: string[]): boolean {
  const lower = hostname.toLowerCase();
  return allowedHosts.some(
    (allowed) => lower === allowed || lower.endsWith(`.${allowed}`),
  );
}

export function sanitizeSocialUrl(
  platform: SocialPlatformId,
  raw: string,
): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const meta = SOCIAL_PLATFORMS.find((item) => item.id === platform);
  if (!meta) throw new Error("Platform media sosial tidak dikenal.");
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Tautan ${meta.label} harus berupa URL HTTPS yang valid.`);
  }
  if (
    parsed.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    !hostMatches(parsed.hostname, meta.hosts)
  ) {
    throw new Error(
      `Tautan ${meta.label} harus menggunakan HTTPS dan domain resmi ${meta.hosts[0]}.`,
    );
  }
  if (parsed.href.length > 500) {
    throw new Error(`Tautan ${meta.label} maksimal 500 karakter.`);
  }
  return parsed.href;
}

export function safeSocialUrl(platform: SocialPlatformId, raw?: string): string {
  if (!raw) return "";
  try {
    return sanitizeSocialUrl(platform, raw);
  } catch {
    return "";
  }
}

export function sanitizeContactEmail(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return "";
  if (trimmed.length > 254 || !EMAIL_RE.test(trimmed)) {
    throw new Error("Alamat email toko tidak valid.");
  }
  return trimmed;
}

export function resolveStoreSettings(
  rows?: Record<string, string | undefined> | null,
): StoreSettings {
  const map = rows || {};
  const banner = map.home_banner?.trim() || DEFAULT_HOME_BANNER;
  const whatsapp =
    normalizeWhatsAppNumber(map.contact_whatsapp || "") || DEFAULT_WHATSAPP;
  const hours = map.contact_hours?.trim().slice(0, 120) || DEFAULT_CONTACT_HOURS;
  let email = "";
  try {
    email = sanitizeContactEmail(map.contact_email || "");
  } catch {
    email = "";
  }
  const hasInstagramKey = Object.prototype.hasOwnProperty.call(
    map,
    "social_instagram",
  );
  const instagram = hasInstagramKey
    ? safeSocialUrl("instagram", map.social_instagram)
    : DEFAULT_INSTAGRAM;

  return {
    homeBanner: banner,
    whatsapp,
    email,
    hours,
    instagram,
    tiktok: safeSocialUrl("tiktok", map.social_tiktok),
    x: safeSocialUrl("x", map.social_x),
    youtube: safeSocialUrl("youtube", map.social_youtube),
    facebook: safeSocialUrl("facebook", map.social_facebook),
    threads: safeSocialUrl("threads", map.social_threads),
  };
}

export function getActiveSocialUrls(
  settings: StoreSettings,
): { id: SocialPlatformId; label: string; url: string }[] {
  const out: { id: SocialPlatformId; label: string; url: string }[] = [];
  for (const platform of SOCIAL_PLATFORMS) {
    const url = safeSocialUrl(platform.id, settings[platform.id]);
    if (url) {
      out.push({ id: platform.id, label: platform.label, url });
    }
  }
  return out;
}

function cleanMessage(message: string): string {
  return message.replace(/\s*\u2014\s*/g, ", ").trim().slice(0, 500);
}

export function buildWhatsAppUrl(phone?: string, message?: string): string {
  const normalized = normalizeWhatsAppNumber(phone || "") || DEFAULT_WHATSAPP;
  const base = `https://wa.me/${normalized}`;
  const cleaned = message ? cleanMessage(message) : "";
  return cleaned ? `${base}?text=${encodeURIComponent(cleaned)}` : base;
}

export function buildGeneralWhatsAppUrl(phone?: string): string {
  return buildWhatsAppUrl(
    phone,
    "Halo CS Fritzoria, saya ingin bertanya mengenai katalog atau pesanan buku.",
  );
}

export function buildBookWhatsAppUrl(
  phone: string,
  book: Pick<
    Book,
    "title" | "author" | "slug" | "stock" | "preorder" | "ebookPrice" | "readable"
  >,
  format: "fisik" | "ebook" = "fisik",
  siteUrl = "https://fritzoria-web.vercel.app",
): string {
  const formatText = format === "ebook" ? "edisi E-book" : "Buku fisik";
  const statusText = book.preorder
    ? "status preorder"
    : format === "ebook"
      ? book.readable
        ? "ketersediaan e-book"
        : "kapan naskah e-book tersedia"
      : book.stock > 0
        ? `ketersediaan stok (${book.stock} eks)`
        : "jadwal restok";
  return buildWhatsAppUrl(
    phone,
    `Halo CS Fritzoria, saya ingin menanyakan ${statusText} untuk buku "${book.title}" karya ${book.author} (${formatText}): ${siteUrl}/buku/${book.slug}`,
  );
}

export function buildOrderWhatsAppUrl(
  phone: string,
  orderNumber: string,
  status?: string,
  method?: string,
  trackingNumber?: string,
): string {
  const parts = [`Halo CS Fritzoria, saya ingin menanyakan pesanan ${orderNumber}`];
  if (status) parts.push(`status: ${status}`);
  if (method) parts.push(`metode: ${method}`);
  if (trackingNumber) parts.push(`resi: ${trackingNumber}`);
  return buildWhatsAppUrl(phone, `${parts.join(", ")}.`);
}

export function buildCartWhatsAppUrl(
  phone: string,
  items: { title: string; format: string; qty: number }[],
  total: number,
): string {
  const summary = items
    .slice(0, 6)
    .map((item) => `${item.qty}x ${item.title} (${item.format})`)
    .join(", ");
  const extra = items.length > 6 ? ` dan ${items.length - 6} judul lainnya` : "";
  const formattedTotal = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(total);
  return buildWhatsAppUrl(
    phone,
    `Halo CS Fritzoria, saya ingin menanyakan keranjang belanja saya: ${summary}${extra} (estimasi ${formattedTotal}).`,
  );
}

export function buildBuyerOrderUpdateWhatsAppUrl(
  buyerPhone: string,
  order: {
    id: string;
    name?: string;
    status: string;
    courier?: string;
    trackingCourier?: string;
    trackingNumber?: string;
  },
  siteUrl = "https://fritzoria-web.vercel.app",
): string {
  const normalized = normalizeWhatsAppNumber(buyerPhone || "");
  if (!normalized) return "";
  const greetingName = order.name?.trim() ? ` ${order.name.trim()}` : "";
  const parts = [
    `Halo${greetingName}, update pesanan Fritzoria Anda (${order.id}): status saat ini "${order.status}".`,
  ];
  const courierLabel = order.trackingCourier?.trim() || order.courier?.trim();
  if (order.trackingNumber?.trim()) {
    parts.push(
      courierLabel
        ? `Kurir: ${courierLabel}, nomor resi: ${order.trackingNumber.trim()}.`
        : `Nomor resi: ${order.trackingNumber.trim()}.`,
    );
  } else if (courierLabel) {
    parts.push(`Layanan pengiriman: ${courierLabel}.`);
  }
  const baseUrl = siteUrl.replace(/\/+$/, "");
  parts.push(`Lacak pesanan kapan saja di ${baseUrl}/lacak`);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(cleanMessage(parts.join(" ")))}`;
}

export function formatWishlistShareText(
  books: Pick<Book, "title" | "author" | "slug" | "price">[],
  siteUrl = "https://fritzoria-web.vercel.app",
): string {
  if (!books.length) return "";
  const baseUrl = siteUrl.replace(/\/+$/, "");
  const formatIdr = (amount: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(amount);
  const lines = books.slice(0, 20).map((book, index) => {
    const safeTitle = book.title.replace(/\s*\u2014\s*/g, ", ");
    const safeAuthor = book.author.replace(/\s*\u2014\s*/g, ", ");
    return `${index + 1}. ${safeTitle} oleh ${safeAuthor} (${formatIdr(book.price)})\n${baseUrl}/buku/${book.slug}`;
  });
  const extra =
    books.length > 20 ? `\n...dan ${books.length - 20} buku lainnya di ${baseUrl}/wishlist` : "";
  return `Daftar Wishlist Buku Fritzoria:\n\n${lines.join("\n\n")}${extra}`;
}

export function buildWishlistWhatsAppUrl(
  phone: string,
  books: Pick<Book, "title" | "author" | "slug" | "price">[],
  siteUrl = "https://fritzoria-web.vercel.app",
): string {
  if (!books.length) return buildGeneralWhatsAppUrl(phone);
  const summary = books
    .slice(0, 5)
    .map((book) => `"${book.title}" (${book.author})`)
    .join(", ");
  const extra = books.length > 5 ? ` dan ${books.length - 5} judul lainnya` : "";
  const baseUrl = siteUrl.replace(/\/+$/, "");
  return buildWhatsAppUrl(
    phone,
    `Halo CS Fritzoria, saya ingin menanyakan ketersediaan buku di wishlist saya: ${summary}${extra}. Katalog: ${baseUrl}/katalog`,
  );
}
