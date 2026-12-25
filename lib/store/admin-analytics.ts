import type { BookWaitlistEntry, Order } from "./types";

const PAID_COD_STATUSES = ["Selesai", "Retur diajukan"];
const PAID_ONLINE_STATUSES = ["Diproses", "Dikirim", "Selesai", "Retur diajukan"];

function isOrderPaid(o: Order): boolean {
  return (o.method === "COD" ? PAID_COD_STATUSES : PAID_ONLINE_STATUSES).includes(o.status);
}

export const FREE_SHIPPING_THRESHOLD = 250000;

export function freeShippingProgress(subtotalAfterDiscount: number) {
  const safe = Math.max(0, Math.floor(subtotalAfterDiscount));
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - safe);
  const percent = Math.min(100, Math.round((safe / FREE_SHIPPING_THRESHOLD) * 100));
  return {
    qualified: remaining === 0 && safe > 0,
    remaining,
    percent,
    threshold: FREE_SHIPPING_THRESHOLD,
  };
}

export type DailyPoint = {
  day: string;
  label: string;
  orders: number;
  revenue: number;
};

function localDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function buildDailyOrderSeries(
  orders: Order[],
  days = 14,
  now = new Date(),
): DailyPoint[] {
  const map = new Map<string, DailyPoint>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = localDayKey(d);
    const label = d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
    map.set(key, { day: key, label, orders: 0, revenue: 0 });
  }
  for (const order of orders) {
    const parsed = new Date(order.date);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = localDayKey(parsed);
    const bucket = map.get(key);
    if (!bucket) continue;
    bucket.orders += 1;
    if (isOrderPaid(order)) {
      bucket.revenue += order.total;
    }
  }
  return [...map.values()];
}

export function buildStatusSummary(orders: Order[]) {
  const counts = new Map<string, number>();
  for (const o of orders) {
    counts.set(o.status, (counts.get(o.status) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([status, count]) => ({ status, count }))
    .sort((a, b) => b.count - a.count);
}

// Neutralize spreadsheet formula prefixes (=, +, -, @, tab, CR) and quote per RFC 4180.
export function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function ordersToCsv(orders: Order[]): string {
  const header = [
    "Nomor Pesanan",
    "Tanggal",
    "Pelanggan",
    "Email",
    "Metode",
    "Kurir",
    "Ekspedisi",
    "Nomor Resi",
    "Voucher",
    "Subtotal",
    "Diskon",
    "Ongkir",
    "Total",
    "Status",
    "Item",
  ];
  const rows = orders.map((o) => [
    o.id,
    new Date(o.date).toISOString(),
    o.name,
    o.email,
    o.method,
    o.courier,
    o.trackingCourier || "",
    o.trackingNumber || "",
    o.voucher || "",
    o.subtotal,
    o.discount,
    o.shipping,
    o.total,
    o.status,
    o.lines.map((l) => `${l.qty}x ${l.title} (${l.format})`).join("; "),
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export function subscribersToCsv(
  subscribers: { email: string; created_at: string }[],
): string {
  const header = ["Email", "Tanggal Daftar"];
  const rows = subscribers.map((s) => [s.email, new Date(s.created_at).toISOString()]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export function waitlistToCsv(entries: BookWaitlistEntry[]): string {
  const header = ["Email", "Slug Buku", "Tanggal Daftar"];
  const rows = entries.map((e) => [e.email, e.bookSlug, new Date(e.createdAt).toISOString()]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export function estimateReadingMinutes(
  pages: { text: string }[],
  fromPage: number,
  wordsPerMinute = 200,
): number {
  let words = 0;
  for (let i = Math.max(0, fromPage); i < pages.length; i++) {
    const trimmed = pages[i]?.text.trim();
    if (trimmed) words += trimmed.split(/\s+/).length;
  }
  return Math.max(1, Math.ceil(words / wordsPerMinute));
}
