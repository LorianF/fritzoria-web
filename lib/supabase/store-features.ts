import type { Review, Voucher } from "../store/types";
import { getSupabaseBrowserClient } from "./client";

type VoucherRow = {
  id: string;
  code: string;
  percent: number;
  max_discount: number;
  min_subtotal: number;
  quota: number | null;
  used_count: number;
  active: boolean;
  description: string;
  expires_at: string | null;
};

type ReviewRow = {
  id: string;
  user_id: string;
  book_id: string;
  rating: number;
  body: string;
  hidden: boolean;
  reviewer_name?: string | null;
  created_at: string;
  books?: { slug: string } | null;
};

type ReaderStateRow = {
  book_slug: string;
  page: number;
  bookmarks: number[];
};

const mapVoucher = (row: VoucherRow): Voucher => ({
  id: row.id,
  code: row.code,
  percent: row.percent,
  max: row.max_discount,
  min: row.min_subtotal,
  quota: row.quota,
  usedCount: row.used_count,
  active: row.active,
  description: row.description,
  expiresAt: row.expires_at,
});

export async function loadVouchers(): Promise<Voucher[] | null> {
  const { data, error } = await getSupabaseBrowserClient()
    .from("vouchers")
    .select("*")
    .order("created_at", { ascending: true });
  if (error || !Array.isArray(data)) return null;
  return (data as VoucherRow[]).map(mapVoucher);
}

export async function createRemoteVoucher(input: {
  code: string;
  percent: number;
  min: number;
  max: number;
  quota?: number | null;
  description: string;
  expiresAt?: string | null;
}): Promise<Voucher> {
  const { data, error } = await getSupabaseBrowserClient()
    .from("vouchers")
    .insert({
      code: input.code.trim().toUpperCase(),
      percent: input.percent,
      min_subtotal: input.min,
      max_discount: input.max,
      quota: input.quota ?? null,
      active: true,
      description: input.description,
      expires_at: input.expiresAt || null,
    })
    .select("*")
    .single();
  if (error) {
    if (error.code === "23505") throw new Error("Kode voucher sudah digunakan.");
    throw new Error(error.message || "Voucher gagal ditambahkan.");
  }
  return mapVoucher(data as VoucherRow);
}

export async function toggleRemoteVoucher(
  code: string,
  active: boolean,
): Promise<Voucher> {
  const { data, error } = await getSupabaseBrowserClient()
    .from("vouchers")
    .update({ active, updated_at: new Date().toISOString() })
    .eq("code", code)
    .select("*")
    .single();
  if (error) throw new Error(error.message || "Status voucher gagal diubah.");
  return mapVoucher(data as VoucherRow);
}

export async function deleteRemoteVoucher(code: string): Promise<void> {
  const { error } = await getSupabaseBrowserClient()
    .from("vouchers")
    .delete()
    .eq("code", code);
  if (error) throw new Error(error.message || "Voucher gagal dihapus.");
}

export async function loadStoreBanner(): Promise<string | null> {
  const { data, error } = await getSupabaseBrowserClient()
    .from("store_settings")
    .select("value")
    .eq("key", "home_banner")
    .maybeSingle();
  if (error || !data?.value) return null;
  return String(data.value);
}

export async function saveStoreBanner(value: string): Promise<string> {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) {
    throw new Error("Teks banner harus 1–500 karakter.");
  }
  const { data, error } = await getSupabaseBrowserClient()
    .from("store_settings")
    .upsert(
      { key: "home_banner", value: trimmed, updated_at: new Date().toISOString() },
      { onConflict: "key" },
    )
    .select("value")
    .single();
  if (error) throw new Error(error.message || "Banner gagal disimpan.");
  return String(data.value);
}

export async function loadRemoteReviews(): Promise<Review[] | null> {
  const { data, error } = await getSupabaseBrowserClient()
    .from("reviews")
    .select("id,user_id,book_id,rating,body,hidden,reviewer_name,created_at,books(slug)")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error || !Array.isArray(data)) return null;
  return (data as unknown as ReviewRow[])
    .filter((row) => row.books?.slug)
    .map((row) => ({
      id: row.id,
      bookId: row.book_id,
      userId: row.user_id,
      email: "",
      name: row.reviewer_name || "Pembaca Fritzoria",
      slug: row.books!.slug,
      rating: row.rating,
      text: row.body,
      date: row.created_at,
      hidden: row.hidden,
    }));
}

export async function submitRemoteReview(input: {
  slug: string;
  rating: number;
  body: string;
  reviewerName: string;
}): Promise<Review> {
  const db = getSupabaseBrowserClient();
  const {
    data: { user },
    error: authError,
  } = await db.auth.getUser();
  if (authError || !user) throw new Error("Silakan masuk terlebih dahulu.");
  const bookRes = await db
    .from("books")
    .select("id,slug")
    .eq("slug", input.slug)
    .maybeSingle();
  if (bookRes.error || !bookRes.data?.id) {
    throw new Error("Buku tidak ditemukan.");
  }
  const { data, error } = await db
    .from("reviews")
    .insert({
      user_id: user.id,
      book_id: bookRes.data.id,
      rating: input.rating,
      body: input.body.trim(),
      reviewer_name: input.reviewerName.trim() || user.email?.split("@")[0] || "Pembaca",
    })
    .select("id,user_id,book_id,rating,body,hidden,reviewer_name,created_at")
    .single();
  if (error) {
    if (error.code === "23505")
      throw new Error("Anda sudah mengirim ulasan untuk buku ini.");
    if (error.code === "42501")
      throw new Error("Ulasan hanya dapat dikirim setelah pembelian buku terkonfirmasi.");
    throw new Error(error.message || "Ulasan gagal dikirim.");
  }
  const row = data as ReviewRow;
  return {
    id: row.id,
    bookId: row.book_id,
    userId: row.user_id,
    email: user.email || "",
    name: row.reviewer_name || input.reviewerName,
    slug: input.slug,
    rating: row.rating,
    text: row.body,
    date: row.created_at,
    hidden: row.hidden,
  };
}

export async function moderateRemoteReview(
  id: string,
  hidden: boolean,
): Promise<void> {
  const { error } = await getSupabaseBrowserClient()
    .from("reviews")
    .update({ hidden, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message || "Moderasi ulasan gagal disimpan.");
}

export async function loadRemoteReaderStates(): Promise<{
  progress: Record<string, number>;
  bookmarks: Record<string, number[]>;
} | null> {
  const db = getSupabaseBrowserClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user?.email) return null;
  const { data, error } = await db
    .from("reader_states")
    .select("book_slug,page,bookmarks")
    .eq("user_id", user.id);
  if (error || !Array.isArray(data)) return null;
  const progress: Record<string, number> = {};
  const bookmarks: Record<string, number[]> = {};
  for (const row of data as ReaderStateRow[]) {
    const key = `${user.email}:${row.book_slug}`;
    progress[key] = row.page;
    bookmarks[key] = Array.isArray(row.bookmarks) ? row.bookmarks : [];
  }
  return { progress, bookmarks };
}

export async function saveRemoteReaderState(
  slug: string,
  page: number,
  bookmarks: number[],
): Promise<void> {
  const db = getSupabaseBrowserClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return;
  const { error } = await db.from("reader_states").upsert(
    {
      user_id: user.id,
      book_slug: slug,
      page: Math.max(0, Math.floor(page)),
      bookmarks: [...new Set(bookmarks.filter((n) => Number.isInteger(n) && n >= 0))].sort(
        (a, b) => a - b,
      ),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,book_slug" },
  );
  if (error) throw new Error(error.message || "Progres membaca gagal disinkronkan.");
}

export async function subscribeRemoteNewsletter(email: string): Promise<"created" | "exists"> {
  const normalized = email.trim().toLowerCase();
  const { error } = await getSupabaseBrowserClient()
    .from("newsletter_subscribers")
    .insert({ email: normalized });
  if (error) {
    if (error.code === "23505") return "exists";
    throw new Error(error.message || "Email belum dapat disimpan.");
  }
  return "created";
}

export type NewsletterSubscriber = { email: string; created_at: string };

export async function loadNewsletterSubscribers(): Promise<NewsletterSubscriber[]> {
  const { data, error } = await getSupabaseBrowserClient()
    .from("newsletter_subscribers")
    .select("email,created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message || "Daftar pelanggan newsletter tidak dapat dimuat.");
  return (data || []) as NewsletterSubscriber[];
}
