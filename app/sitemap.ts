import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import catalog from "@/lib/store/catalog.json";
import { SITE_URL } from "@/lib/seo/structured-data";

export const revalidate = 3600;

async function loadSitemapBooks(): Promise<
  { slug: string; author: string; updatedAt?: string }[]
> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    try {
      const db = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await db
        .from("books")
        .select("slug,author,updated_at")
        .eq("hidden", false)
        .order("updated_at", { ascending: false })
        .abortSignal(AbortSignal.timeout(8000));
      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map((row) => ({
          slug: String(row.slug),
          author: String(row.author || "").trim().replace(/\s+/g, " "),
          updatedAt: row.updated_at ? String(row.updated_at) : undefined,
        }));
      }
    } catch {
      /* fallback cleanly to curated local catalog */
    }
  }
  return (catalog as { slug: string; author: string; hidden?: boolean }[])
    .filter((b) => !b.hidden)
    .map((b) => ({
      slug: b.slug,
      author: b.author.trim().replace(/\s+/g, " "),
    }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPaths = [
    "",
    "/katalog",
    "/lacak",
    "/penulis",
    "/promo",
    "/rak-digital",
    "/baca/pride-and-prejudice",
    "/tentang",
    "/pengiriman",
    "/pembayaran",
    "/pengembalian",
    "/bantuan",
    "/kontak",
    "/sumber",
    "/privasi",
    "/syarat",
  ];

  const staticEntries: MetadataRoute.Sitemap = staticPaths.map((p) => ({
    url: `${SITE_URL}${p}`,
    changeFrequency: p === "" || p === "/katalog" ? "daily" : "weekly",
    priority: p === "" ? 1 : p === "/katalog" ? 0.9 : 0.6,
  }));

  const liveBooks = await loadSitemapBooks();
  const bookEntries: MetadataRoute.Sitemap = liveBooks.map((b) => ({
    url: `${SITE_URL}/buku/${b.slug}`,
    ...(b.updatedAt ? { lastModified: new Date(b.updatedAt) } : {}),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const authors = [
    ...new Set(liveBooks.map((b) => b.author).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b, "id"));

  const authorEntries: MetadataRoute.Sitemap = authors.map((author) => ({
    url: `${SITE_URL}/penulis/${encodeURIComponent(author)}`,
    changeFrequency: "weekly",
    priority: 0.5,
  }));

  return [...staticEntries, ...bookEntries, ...authorEntries];
}
