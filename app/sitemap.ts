import type { MetadataRoute } from "next";
import catalog from "@/lib/store/catalog.json";

const BASE = "https://fritzoria-web.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPaths = [
    "",
    "/katalog",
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
    url: `${BASE}${p}`,
    changeFrequency: p === "" || p === "/katalog" ? "daily" : "weekly",
    priority: p === "" ? 1 : p === "/katalog" ? 0.9 : 0.6,
  }));

  const bookEntries: MetadataRoute.Sitemap = (catalog as { slug: string; hidden?: boolean }[])
    .filter((b) => !b.hidden)
    .map((b) => ({
      url: `${BASE}/buku/${b.slug}`,
      changeFrequency: "weekly",
      priority: 0.8,
    }));

  return [...staticEntries, ...bookEntries];
}
