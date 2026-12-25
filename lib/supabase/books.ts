import type { Book, BookExcerpt, ReadingMoodId } from "@/lib/store/types";

const VALID_MOOD_IDS = new Set<ReadingMoodId>([
  "akhir-pekan",
  "kontemplatif",
  "reflektif",
  "malam-hujan",
  "eksplorasi",
]);

function normalizeMoods(raw: unknown): ReadingMoodId[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned = [
    ...new Set(
      raw.filter(
        (m): m is ReadingMoodId =>
          typeof m === "string" && VALID_MOOD_IDS.has(m as ReadingMoodId),
      ),
    ),
  ];
  return cleaned.length > 0 ? cleaned : undefined;
}

function normalizeExcerpt(raw: unknown): BookExcerpt | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const candidate = raw as { chapterLabel?: unknown; pages?: unknown };
  const chapterLabel =
    typeof candidate.chapterLabel === "string"
      ? candidate.chapterLabel.trim().replace(/\s*\u2014\s*/g, ": ")
      : "";
  const pages = Array.isArray(candidate.pages)
    ? candidate.pages
        .filter((p): p is string => typeof p === "string")
        .map((p) => p.trim().replace(/\s*\u2014\s*/g, ", "))
        .filter(Boolean)
    : [];
  if (!chapterLabel || pages.length === 0) return undefined;
  return { chapterLabel, pages };
}

export const LEGACY_PUBLIC_BOOK_COLUMNS =
  "id,slug,title,author,category,language,isbn,publisher,pages,publication_year,cover_url,source_url,summary,physical_price,original_price,stock,ebook_price,featured,hidden,preorder,release_date,moods,first_page_excerpt,created_at";

export const PUBLIC_BOOK_COLUMNS = `${LEGACY_PUBLIC_BOOK_COLUMNS},readable`;

export function isMissingColumnError(error: unknown): boolean {
  const err = error as { code?: string; message?: string } | null | undefined;
  return err?.code === "42703" || /column .* does not exist/i.test(err?.message || "");
}

type BooksQueryClient = {
  from: (table: "books") => {
    select: (columns: string) => {
      order: (
        col: string,
        opts: { ascending: boolean },
      ) => PromiseLike<{ data: unknown[] | null; error: unknown }>;
    };
  };
};

// Queries explicit public columns without reader_path; falls back before 202612250001 applies.
export async function fetchPublicBooks(db: BooksQueryClient): Promise<Book[]> {
  let { data, error } = await db
    .from("books")
    .select(PUBLIC_BOOK_COLUMNS)
    .order("created_at", { ascending: false });
  if (error && isMissingColumnError(error)) {
    ({ data, error } = await db
      .from("books")
      .select(LEGACY_PUBLIC_BOOK_COLUMNS)
      .order("created_at", { ascending: false }));
  }
  if (error) throw error;
  return ((data || []) as DatabaseBook[]).map(fromDatabaseBook);
}

export type DatabaseBook = {
  id?: string;
  slug: string;
  title: string;
  author: string;
  category: string;
  language: string;
  isbn: string | null;
  publisher: string | null;
  pages: number | null;
  publication_year: string | null;
  cover_url: string;
  source_url: string;
  summary: string;
  physical_price: number;
  original_price: number;
  stock: number;
  ebook_price: number | null;
  reader_path?: string | null;
  readable?: boolean | null;
  featured: boolean;
  hidden: boolean;
  preorder: boolean;
  release_date: string | null;
  moods?: string[] | null;
  first_page_excerpt?: BookExcerpt | null;
  created_at: string;
};

export function fromDatabaseBook(book: DatabaseBook): Book {
  const moods = normalizeMoods(book.moods);
  const firstPageExcerpt = normalizeExcerpt(book.first_page_excerpt);
  return {
    id: book.id,
    slug: book.slug,
    title: book.title,
    author: book.author.trim().replace(/\s+/g, " "),
    category: book.category,
    language: book.language,
    isbn: book.isbn || undefined,
    publisher: book.publisher || undefined,
    pages: book.pages || undefined,
    year: book.publication_year || undefined,
    cover: book.cover_url,
    source: book.source_url,
    summary: book.summary,
    price: book.physical_price,
    originalPrice: book.original_price,
    stock: book.stock,
    ebookPrice: book.ebook_price ?? undefined,
    readable:
      typeof book.readable === "boolean"
        ? book.readable
        : Boolean(book.reader_path?.trim()),
    featured: book.featured,
    hidden: book.hidden,
    preorder: book.preorder,
    releaseDate: book.release_date || undefined,
    ...(moods ? { moods } : {}),
    ...(firstPageExcerpt ? { firstPageExcerpt } : {}),
    added: new Date(book.created_at).getTime(),
  };
}

export function validateBook(book: Book): void {
  if (!/^[a-z0-9]+(?:-+[a-z0-9]+)*$/.test(book.slug) || book.slug.length > 200)
    throw Error("URL buku tidak valid. Gunakan judul dengan huruf atau angka.");
  if (
    [book.title, book.author, book.category, book.language].some(
      (v) => !v.trim() || v.length > 500,
    )
  )
    throw Error(
      "Lengkapi judul, penulis, kategori, dan bahasa (maksimal 500 karakter).",
    );
  if (book.summary.trim().length < 20 || book.summary.length > 1500)
    throw Error("Ringkasan harus berisi 20–1.500 karakter.");
  if (
    [
      book.price,
      book.originalPrice,
      book.stock,
      ...(book.ebookPrice === undefined ? [] : [book.ebookPrice]),
    ].some((v) => !Number.isInteger(v) || v < 0 || v > 2147483647)
  )
    throw Error(
      "Harga dan stok harus bilangan bulat antara 0 dan 2.147.483.647.",
    );
  if (book.originalPrice < book.price)
    throw Error("Harga sebelum diskon tidak boleh di bawah harga jual.");
  if (
    book.pages !== undefined &&
    (!Number.isInteger(book.pages) || book.pages < 1 || book.pages > 2147483647)
  )
    throw Error("Jumlah halaman harus bilangan bulat positif.");
  try {
    if (!["http:", "https:"].includes(new URL(book.source).protocol))
      throw Error();
  } catch {
    throw Error("Sumber harus berupa URL HTTP atau HTTPS yang valid.");
  }
  if (
    book.preorder &&
    (!book.releaseDate ||
      !/^\d{4}-\d{2}-\d{2}$/.test(book.releaseDate) ||
      Number.isNaN(Date.parse(book.releaseDate)) ||
      new Date(book.releaseDate).toISOString().slice(0, 10) !==
        book.releaseDate)
  )
    throw Error("Isi tanggal tersedia yang valid untuk buku preorder.");
  if (book.moods !== undefined) {
    if (
      !Array.isArray(book.moods) ||
      book.moods.length > 5 ||
      book.moods.some((m) => !VALID_MOOD_IDS.has(m))
    ) {
      throw Error("Pilihan mood bacaan tidak valid.");
    }
  }
  if (book.firstPageExcerpt !== undefined) {
    const label = book.firstPageExcerpt.chapterLabel?.trim() || "";
    const pages = Array.isArray(book.firstPageExcerpt.pages)
      ? book.firstPageExcerpt.pages.map((p) => p.trim()).filter(Boolean)
      : [];
    if (
      label.length < 1 ||
      label.length > 200 ||
      pages.length < 1 ||
      pages.length > 10
    ) {
      throw Error(
        "Cuplikan halaman pertama harus memiliki judul bab (1–200 karakter) dan 1–10 halaman.",
      );
    }
  }
}
