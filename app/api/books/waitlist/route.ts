import { createClient } from "@supabase/supabase-js";
import {
  buildWaitlistConfirmationEmail,
  sendTransactionalEmail,
} from "@/lib/notifications/email";
import catalog from "@/lib/store/catalog.json";
import type { Book } from "@/lib/store/types";
import { isMissingColumnError } from "@/lib/supabase/books";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 16 * 1024;
const WAITLIST_LIMIT = 20;
const WAITLIST_WINDOW_SECONDS = 600;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const SLUG_RE = /^[a-z0-9]+(?:-+[a-z0-9]+)*$/;

const localRateBuckets = new Map<string, { count: number; resetAt: number }>();
const localWaitlist = new Set<string>();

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

const timedFetch: typeof fetch = (input, init) =>
  fetch(input, {
    ...init,
    signal: init?.signal
      ? AbortSignal.any([init.signal, AbortSignal.timeout(10000)])
      : AbortSignal.timeout(10000),
  });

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
      resetAt: now + WAITLIST_WINDOW_SECONDS * 1000,
    });
    return null;
  }
  if (bucket.count >= WAITLIST_LIMIT) {
    return Response.json(
      { error: "Terlalu banyak permintaan daftar tunggu. Tunggu sebentar lalu coba lagi." },
      { status: 429, headers: NO_STORE },
    );
  }
  bucket.count += 1;
  return null;
}

type WaitlistBookRow = {
  slug: string;
  title?: string | null;
  stock: number;
  hidden: boolean;
  preorder: boolean;
  ebook_price?: number | null;
  readable?: boolean | null;
  reader_path?: string | null;
};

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

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const slug = typeof body.slug === "string" ? body.slug.trim() : "";
  const rawFormat = body.format === undefined ? "fisik" : body.format;

  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return Response.json(
      { error: "Masukkan alamat email yang valid." },
      { status: 400, headers: NO_STORE },
    );
  }
  if (!slug || slug.length > 200 || !SLUG_RE.test(slug)) {
    return Response.json(
      { error: "Slug buku tidak valid." },
      { status: 400, headers: NO_STORE },
    );
  }
  if (rawFormat !== "fisik" && rawFormat !== "ebook") {
    return Response.json(
      { error: "Format buku tidak valid." },
      { status: 400, headers: NO_STORE },
    );
  }
  const format: "fisik" | "ebook" = rawFormat;

  const clientKey = extractClientKey(request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (url && !serviceKey) {
    return Response.json(
      { error: "Layanan daftar tunggu belum dikonfigurasi." },
      { status: 503, headers: NO_STORE },
    );
  }

  if (url && serviceKey) {
    const adminDb = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: timedFetch },
    });

    try {
      const { data: allowed, error: rateErr } = await adminDb.rpc("consume_server_rate_limit", {
        p_scope: "book_waitlist_join",
        p_key: clientKey,
        p_limit: WAITLIST_LIMIT,
        p_window_seconds: WAITLIST_WINDOW_SECONDS,
      });
      if (rateErr) {
        return Response.json(
          { error: "Pembatas keamanan daftar tunggu sedang tidak tersedia." },
          { status: 503, headers: NO_STORE },
        );
      }
      if (!allowed) {
        return Response.json(
          { error: "Terlalu banyak permintaan daftar tunggu. Tunggu sebentar lalu coba lagi." },
          { status: 429, headers: NO_STORE },
        );
      }
    } catch {
      return Response.json(
        { error: "Pembatas keamanan daftar tunggu sedang tidak tersedia." },
        { status: 503, headers: NO_STORE },
      );
    }

    let bookResult: { data: WaitlistBookRow | null; error: unknown };
    try {
      const primary = await adminDb
        .from("books")
        .select("slug,title,stock,hidden,preorder,ebook_price,readable")
        .eq("slug", slug)
        .maybeSingle();
      if (primary.error && isMissingColumnError(primary.error)) {
        const fallback = await adminDb
          .from("books")
          .select("slug,title,stock,hidden,preorder,ebook_price,reader_path")
          .eq("slug", slug)
          .maybeSingle();
        bookResult = {
          data: (fallback.data as WaitlistBookRow | null) ?? null,
          error: fallback.error,
        };
      } else {
        bookResult = {
          data: (primary.data as WaitlistBookRow | null) ?? null,
          error: primary.error,
        };
      }
    } catch {
      return Response.json(
        { error: "Status ketersediaan buku tidak dapat diperiksa." },
        { status: 503, headers: NO_STORE },
      );
    }

    const { data: bookData, error: bookErr } = bookResult;
    if (bookErr) {
      return Response.json(
        { error: "Status ketersediaan buku tidak dapat diperiksa." },
        { status: 503, headers: NO_STORE },
      );
    }
    if (!bookData || bookData.hidden) {
      return Response.json(
        { error: "Buku tidak ditemukan." },
        { status: 404, headers: NO_STORE },
      );
    }
    const isReadable =
      typeof bookData.readable === "boolean"
        ? bookData.readable
        : Boolean(bookData.reader_path?.trim());
    if (format === "ebook") {
      if (bookData.ebook_price == null) {
        return Response.json(
          { error: "Edisi e-book tidak tersedia untuk buku ini." },
          { status: 409, headers: NO_STORE },
        );
      }
      if (isReadable) {
        return Response.json(
          { error: "E-book ini sudah tersedia dan dapat langsung dibeli." },
          { status: 409, headers: NO_STORE },
        );
      }
    } else if (!bookData.preorder && bookData.stock > 0) {
      return Response.json(
        { error: "Stok buku ini sedang tersedia dan dapat langsung dipesan." },
        { status: 409, headers: NO_STORE },
      );
    }

    let insertErr;
    try {
      ({ error: insertErr } = await adminDb
        .from("book_waitlist")
        .insert({ email, book_slug: slug }));
    } catch {
      return Response.json(
        { error: "Daftar tunggu gagal disimpan. Coba beberapa saat lagi." },
        { status: 503, headers: NO_STORE },
      );
    }

    if (insertErr) {
      if (insertErr.code === "23505") {
        return Response.json(
          {
            status: "exists",
            message: "Email Anda sudah terdaftar dalam daftar tunggu buku ini.",
          },
          { status: 200, headers: NO_STORE },
        );
      }
      return Response.json(
        { error: "Daftar tunggu gagal disimpan. Coba beberapa saat lagi." },
        { status: 503, headers: NO_STORE },
      );
    }

    void sendTransactionalEmail(
      buildWaitlistConfirmationEmail({
        to: email,
        bookTitle: bookData.title?.trim() || slug,
        bookSlug: slug,
        format,
      }),
    );

    return Response.json(
      {
        status: "created",
        message: "Email Anda terdaftar. Kami akan mengabari saat buku tersedia.",
      },
      { status: 201, headers: NO_STORE },
    );
  }

  // Offline local fallback when Supabase env is not configured.
  const limited = checkLocalRateLimit(clientKey);
  if (limited) return limited;

  const localBook = (catalog as Book[]).find((b) => b.slug === slug && !b.hidden);
  if (!localBook) {
    return Response.json(
      { error: "Buku tidak ditemukan." },
      { status: 404, headers: NO_STORE },
    );
  }
  if (format === "ebook") {
    if (localBook.ebookPrice === undefined) {
      return Response.json(
        { error: "Edisi e-book tidak tersedia untuk buku ini." },
        { status: 409, headers: NO_STORE },
      );
    }
    if (localBook.readable) {
      return Response.json(
        { error: "E-book ini sudah tersedia dan dapat langsung dibeli." },
        { status: 409, headers: NO_STORE },
      );
    }
  } else if (!localBook.preorder && localBook.stock > 0) {
    return Response.json(
      { error: "Stok buku ini sedang tersedia dan dapat langsung dipesan." },
      { status: 409, headers: NO_STORE },
    );
  }

  const key = `${email}:${slug}`;
  if (localWaitlist.has(key)) {
    return Response.json(
      {
        status: "exists",
        message: "Email Anda sudah terdaftar dalam daftar tunggu buku ini.",
      },
      { status: 200, headers: NO_STORE },
    );
  }
  localWaitlist.add(key);
  return Response.json(
    {
      status: "created",
      message: "Email Anda terdaftar. Kami akan mengabari saat buku tersedia.",
    },
    { status: 201, headers: NO_STORE },
  );
}
