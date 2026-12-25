import { createClient } from "@supabase/supabase-js";
import catalog from "@/lib/store/catalog.json";
import {
  getBookMoods,
  getReadingEstimate,
  mergeCuratedCatalog,
  READING_MOODS,
  recommendBooksByMood,
} from "@/lib/store/reading-meta";
import type { Book, ReadingMoodId } from "@/lib/store/types";
import {
  fromDatabaseBook,
  isMissingColumnError,
  LEGACY_PUBLIC_BOOK_COLUMNS,
  PUBLIC_BOOK_COLUMNS,
  type DatabaseBook,
} from "@/lib/supabase/books";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE_HEADERS = { "Cache-Control": "public, max-age=60" };
const VALID_MOOD_IDS = new Set<string>(READING_MOODS.map((m) => m.id));

async function loadPublicCatalog(): Promise<Book[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    try {
      const db = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const primary = await db
        .from("books")
        .select(PUBLIC_BOOK_COLUMNS)
        .eq("hidden", false)
        .abortSignal(AbortSignal.timeout(10000));
      let data: unknown[] | null = primary.data as unknown[] | null;
      let error: unknown = primary.error;
      if (error && isMissingColumnError(error)) {
        const fallback = await db
          .from("books")
          .select(`${LEGACY_PUBLIC_BOOK_COLUMNS},reader_path`)
          .eq("hidden", false)
          .abortSignal(AbortSignal.timeout(10000));
        data = fallback.data as unknown[] | null;
        error = fallback.error;
      }
      if (!error && Array.isArray(data) && data.length > 0) {
        return mergeCuratedCatalog((data as DatabaseBook[]).map(fromDatabaseBook));
      }
    } catch {
      /* fallback cleanly to curated local catalog */
    }
  }
  return mergeCuratedCatalog((catalog as Book[]).filter((b) => !b.hidden));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const moodParam = searchParams.get("mood") || "all";
  const durationParam = searchParams.get("duration") || "all";
  const limitParam = searchParams.get("limit");

  if (moodParam !== "all" && !VALID_MOOD_IDS.has(moodParam)) {
    return Response.json(
      { error: "Parameter mood bacaan tidak valid." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!["all", "quick", "deep"].includes(durationParam)) {
    return Response.json(
      { error: "Parameter durasi baca tidak valid." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  let limit = 6;
  if (limitParam !== null && limitParam !== "") {
    const parsed = Number(limitParam);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 24) {
      return Response.json(
        { error: "Parameter limit harus bilangan bulat antara 1 dan 24." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }
    limit = parsed;
  }

  const mood = moodParam as ReadingMoodId | "all";
  const duration = durationParam as "all" | "quick" | "deep";
  const books = await loadPublicCatalog();
  const recommended = recommendBooksByMood(books, mood, duration, limit).map(
    (book) => {
      const { readerPath: _rp, readerText: _rt, ...publicBook } = book;
      void _rp;
      void _rt;
      return {
        ...publicBook,
        readable: Boolean(book.readable),
        readingEstimate: getReadingEstimate(book),
        resolvedMoods: getBookMoods(book),
      };
    },
  );

  return Response.json(
    {
      mood,
      duration,
      moods: READING_MOODS,
      books: recommended,
    },
    { status: 200, headers: CACHE_HEADERS },
  );
}
