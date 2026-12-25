import type { Book } from "../store/types";
import { getSupabaseBrowserClient } from "./client";
import {
  fromDatabaseBook,
  PUBLIC_BOOK_COLUMNS,
  validateBook,
  type DatabaseBook,
} from "./books";

export function bookError(error: unknown): string {
  const e = error as { code?: string; message?: string };
  if (e.code === "23505")
    return "URL buku sudah digunakan. Gunakan judul berbeda.";
  if (e.code === "23503")
    return "Buku terkait pesanan. Arsipkan buku agar riwayat tetap tersedia.";
  if (
    e.code === "42501" ||
    /row-level|permission denied/i.test(e.message || "")
  )
    return "Izin ditolak. Pastikan akun admin dan migrasi CRUD buku sudah dijalankan.";
  if (/bucket not found/i.test(e.message || ""))
    return "Penyimpanan file belum siap. Jalankan migrasi terbaru di Supabase.";
  return (
    e.message || "Perubahan gagal disimpan. Periksa koneksi dan coba lagi."
  );
}

export async function saveBook(
  book: Book,
  existing: boolean,
  coverFile?: File,
  manuscriptFile?: File,
  clearManuscript = false,
) {
  validateBook(book);
  if (!coverFile && !/^(https?:\/\/|\/[^/])/.test(book.cover))
    throw Error("Unggah sampul buku yang valid.");
  const db = getSupabaseBrowserClient();
  const { data: category, error: categoryFailure } = await db
    .from("categories")
    .select("id")
    .eq("name", book.category)
    .maybeSingle();
  if (categoryFailure)
    throw Error(
      "Kategori tidak dapat diperiksa. Pastikan migrasi kategori sudah dijalankan.",
    );
  if (!category)
    throw Error(
      "Kategori sudah berubah atau tidak tersedia. Muat ulang pilihan kategori.",
    );
  let cover = book.cover;
  if (coverFile) {
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(coverFile.type) ||
      coverFile.size > 2 * 1024 * 1024
    )
      throw Error("Gunakan JPG, PNG, atau WebP maksimal 2 MB.");
    const extension = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    }[coverFile.type];
    const path = `${book.slug}/${crypto.randomUUID()}.${extension}`;
    const { error } = await db.storage
      .from("book-covers")
      .upload(path, coverFile, { upsert: false, contentType: coverFile.type });
    if (error) throw error;
    cover = db.storage.from("book-covers").getPublicUrl(path).data.publicUrl;
  }

  // Private e-book manuscripts live in the private ebook-manuscripts bucket (never public URLs).
  let readerPath: string | null | undefined =
    book.ebookPrice === undefined || clearManuscript
      ? null
      : book.readerPath ?? undefined;
  if (manuscriptFile && book.ebookPrice !== undefined) {
    if (
      (manuscriptFile.type && manuscriptFile.type !== "text/plain") ||
      !/\.txt$/i.test(manuscriptFile.name) ||
      manuscriptFile.size === 0 ||
      manuscriptFile.size > 10 * 1024 * 1024
    ) {
      throw Error("Naskah e-book harus berupa file teks (.txt) maksimal 10 MB.");
    }
    const path = `${book.slug}/${crypto.randomUUID()}.txt`;
    const { error } = await db.storage
      .from("ebook-manuscripts")
      .upload(path, manuscriptFile, {
        upsert: false,
        contentType: "text/plain",
      });
    if (error) throw error;
    readerPath = path;
  }

  const values: Record<string, unknown> = {
    slug: book.slug,
    title: book.title,
    author: book.author,
    category: book.category,
    language: book.language,
    isbn: book.isbn || null,
    publisher: book.publisher || null,
    pages: book.pages || null,
    publication_year: book.year || null,
    cover_url: cover,
    source_url: book.source,
    summary: book.summary,
    physical_price: book.price,
    original_price: book.originalPrice,
    stock: book.stock,
    ebook_price: book.ebookPrice ?? null,
    featured: !!book.featured,
    hidden: !!book.hidden,
    preorder: !!book.preorder,
    release_date: book.preorder ? book.releaseDate : null,
    ...(book.moods !== undefined ? { moods: [...new Set(book.moods)] } : {}),
    ...(book.firstPageExcerpt !== undefined
      ? {
          first_page_excerpt: {
            chapterLabel: book.firstPageExcerpt.chapterLabel.trim(),
            pages: book.firstPageExcerpt.pages.map((p) => p.trim()).filter(Boolean),
          },
        }
      : existing
        ? { first_page_excerpt: null }
        : {}),
  };
  if (readerPath !== undefined) {
    values.reader_path = readerPath;
  }

  const query = existing
    ? db.from("books").update(values).eq("slug", book.slug)
    : db.from("books").insert(values);
  const { data, error } = await query.select(PUBLIC_BOOK_COLUMNS).single();
  if (error) throw error;
  return fromDatabaseBook(data as DatabaseBook);
}

export async function setBookHidden(slug: string, hidden: boolean) {
  const { data, error } = await getSupabaseBrowserClient()
    .from("books")
    .update({ hidden })
    .eq("slug", slug)
    .select(PUBLIC_BOOK_COLUMNS)
    .single();
  if (error) throw error;
  return fromDatabaseBook(data as DatabaseBook);
}

export async function updateBookStock(slug: string, stock: number) {
  if (!Number.isInteger(stock) || stock < 0 || stock > 2147483647) {
    throw Error("Stok harus berupa bilangan bulat 0 atau lebih.");
  }
  const { data, error } = await getSupabaseBrowserClient()
    .from("books")
    .update({ stock })
    .eq("slug", slug)
    .select(PUBLIC_BOOK_COLUMNS)
    .single();
  if (error) throw error;
  return fromDatabaseBook(data as DatabaseBook);
}

export async function deleteBook(slug: string) {
  const { data, error } = await getSupabaseBrowserClient()
    .from("books")
    .delete()
    .eq("slug", slug)
    .select("slug")
    .single();
  if (error) throw error;
  return data.slug as string;
}
