import type { MetadataRoute } from "next";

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
          "/keranjang",
          "/pesanan",
          "/pesanan-simulasi",
          "/uji-pembayaran",
          "/atur-ulang-sandi",
          "/lupa-sandi",
          "/invoice",
          "/pembayaran/",
        ],
      },
    ],
    sitemap: "https://fritzoria-web.vercel.app/sitemap.xml",
  };
}
