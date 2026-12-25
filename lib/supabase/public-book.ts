import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import catalog from "@/lib/store/catalog.json";
import {
  fromDatabaseBook,
  isMissingColumnError,
  LEGACY_PUBLIC_BOOK_COLUMNS,
  PUBLIC_BOOK_COLUMNS,
  type DatabaseBook,
} from "./books";

// No service-role key: public product routes must never disclose hidden books.
export const loadPublicBook = cache(async (slug: string) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return catalog.find(book => book.slug === slug);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const primary = await db.from("books").select(PUBLIC_BOOK_COLUMNS).eq("slug", slug).eq("hidden", false).abortSignal(AbortSignal.timeout(10000)).maybeSingle();
  let data: unknown = primary.data;
  let error: unknown = primary.error;
  if (error && isMissingColumnError(error)) {
    const fallback = await db.from("books").select(LEGACY_PUBLIC_BOOK_COLUMNS).eq("slug", slug).eq("hidden", false).abortSignal(AbortSignal.timeout(10000)).maybeSingle();
    data = fallback.data;
    error = fallback.error;
  }
  // A backend outage must not be cached or misrepresented as a missing product.
  if (error) throw new Error("Katalog tidak dapat dimuat. Silakan coba lagi.");
  return data ? fromDatabaseBook(data as DatabaseBook) : undefined;
});
