import catalog from "@/lib/store/catalog.json";
import {
  getBookExcerpt,
  getBookMoods,
  getReadingEstimate,
  mergeCuratedMetadata,
} from "@/lib/store/reading-meta";
import type { Book } from "@/lib/store/types";
import { loadPublicBook } from "@/lib/supabase/public-book";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE_HEADERS = { "Cache-Control": "public, max-age=60" };

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!/^[a-z0-9]+(?:-+[a-z0-9]+)*$/.test(slug) || slug.length > 200) {
    return Response.json(
      { error: "Slug buku tidak valid." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  let rawBook: Book | undefined;
  try {
    rawBook = (await loadPublicBook(slug)) as Book | undefined;
  } catch {
    rawBook = (catalog as Book[]).find((b) => b.slug === slug && !b.hidden);
  }

  if (!rawBook || rawBook.hidden) {
    return Response.json(
      { error: "Buku tidak ditemukan." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const book = mergeCuratedMetadata(rawBook);
  return Response.json(
    {
      slug: book.slug,
      title: book.title,
      author: book.author,
      category: book.category,
      publisher: book.publisher,
      year: book.year,
      readingEstimate: getReadingEstimate(book),
      moods: getBookMoods(book),
      excerpt: getBookExcerpt(book),
      source: book.source,
    },
    { status: 200, headers: CACHE_HEADERS },
  );
}
