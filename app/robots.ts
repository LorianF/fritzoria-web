import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/structured-data";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/api/",
          "/akun",
          "/checkout",
          "/daftar",
          "/keranjang",
          "/masuk",
          "/pesanan",
          "/pesanan-simulasi",
          "/uji-pembayaran",
          "/atur-ulang-sandi",
          "/lupa-sandi",
          "/invoice",
          "/pembayaran/",
          "/wishlist",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
