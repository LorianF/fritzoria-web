import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Storefront from "@/components/store/storefront";
import type { Book } from "@/lib/store/types";
import { loadPublicBook } from "@/lib/supabase/public-book";
import {
  NOINDEX_ROOTS,
  SITE_URL,
  absoluteUrl,
  buildBookBreadcrumbsJsonLd,
  buildBookJsonLd,
  safeJsonLd,
} from "@/lib/seo/structured-data";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ path: string[] }> };
const singles = [
  "katalog",
  "wishlist",
  "penulis",
  "keranjang",
  "checkout",
  "pesanan",
  "akun",
  "masuk",
  "daftar",
  "lupa-sandi",
  "atur-ulang-sandi",
  "rak-digital",
  "promo",
  "lacak",
  "bantuan",
  "kontak",
  "sumber",
  "tentang",
  "pengiriman",
  "pembayaran",
  "pengembalian",
  "privasi",
  "syarat",
  "admin",
];
const admin = [
  "produk",
  "kategori",
  "pesanan",
  "pelanggan",
  "promo",
  "ulasan",
  "bantuan",
  "pengaturan",
];
const pageTitles: Record<string, string> = {
  katalog: "Katalog",
  wishlist: "Wishlist",
  penulis: "Penulis",
  keranjang: "Keranjang",
  checkout: "Checkout",
  pesanan: "Pesanan",
  akun: "Akun",
  masuk: "Masuk",
  daftar: "Daftar",
  "rak-digital": "Rak digital",
  promo: "Promo",
  lacak: "Lacak pesanan",
  bantuan: "Bantuan",
  kontak: "Kontak",
  sumber: "Sumber katalog",
  tentang: "Tentang Fritzoria",
  pengiriman: "Informasi pengiriman",
  pembayaran: "Informasi pembayaran",
  pengembalian: "Pengembalian pesanan",
  privasi: "Privasi",
  syarat: "Syarat penggunaan",
  admin: "Admin",
};

function valid(path: string[]) {
  if (path.length === 1) return singles.includes(path[0]);
  if (path.length !== 2) return false;
  if (
    ["buku", "penulis", "pesanan", "pembayaran", "invoice", "baca"].includes(
      path[0],
    )
  )
    return true;
  if (path[0] === "akun")
    return ["alamat", "pengaturan", "notifikasi"].includes(path[1]);
  return path[0] === "admin" && admin.includes(path[1]);
}
function decodeSegment(value = "") {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
function turnstileSiteKey() {
  const name = ["NEXT", "PUBLIC", "TURNSTILE", "SITE", "KEY"].join("_");
  return process.env[name]?.trim() || "";
}
function isSafeImageUrl(url?: string) {
  return Boolean(url && (/^https?:\/\//i.test(url) || url.startsWith("/")));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { path } = await params;
  const id = decodeSegment(path[1]);
  const book = path[0] === "buku" ? await loadPublicBook(id) : undefined;
  if (!valid(path) || (path[0] === "buku" && !book)) {
    return {
      title: "Halaman tidak ditemukan | Fritzoria",
      robots: { index: false, follow: false },
    };
  }
  if (["lupa-sandi", "atur-ulang-sandi"].includes(path[0])) {
    return {
      title: "Pemulihan akun | Fritzoria",
      robots: { index: false, follow: false },
    };
  }

  const isNoindex =
    path[0] === "pembayaran"
      ? path.length > 1
      : NOINDEX_ROOTS.has(path[0]);

  const title = book
    ? `${book.title}, ${book.author}`
    : path[0] === "penulis" && id
      ? `Penulis: ${id}`
      : path[0] === "baca"
        ? id === "pride-and-prejudice"
          ? "Baca Pride and Prejudice"
          : "Ruang baca"
        : pageTitles[path[0]] || "Fritzoria";
  const fullTitle = `${title} | Fritzoria`;
  const description =
    book?.summary || "Jelajahi buku fisik dan e-book di Fritzoria.";

  if (isNoindex) {
    return {
      title: fullTitle,
      description,
      robots: { index: false, follow: false },
    };
  }

  if (book) {
    const canonicalPath = `/buku/${encodeURIComponent(book.slug)}`;
    const bookUrl = absoluteUrl(canonicalPath);
    const bookCover = isSafeImageUrl(book.cover)
      ? absoluteUrl(book.cover)
      : undefined;
    return {
      title: fullTitle,
      description,
      alternates: { canonical: canonicalPath },
      openGraph: {
        type: "book",
        locale: "id_ID",
        siteName: "Fritzoria",
        url: bookUrl,
        title: fullTitle,
        description,
        ...(bookCover
          ? { images: [{ url: bookCover, alt: `Sampul ${book.title}` }] }
          : {}),
      },
      twitter: {
        card: "summary_large_image",
        title: fullTitle,
        description,
        ...(bookCover ? { images: [bookCover] } : {}),
      },
    };
  }

  const canonicalPath =
    "/" + path.map((segment) => encodeURIComponent(decodeSegment(segment))).join("/");
  return {
    title: fullTitle,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      type: "website",
      locale: "id_ID",
      siteName: "Fritzoria",
      url: `${SITE_URL}${canonicalPath}`,
      title: fullTitle,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
    },
  };
}

export default async function Page({ params }: Props) {
  const { path } = await params;
  if (!valid(path)) notFound();
  const book =
    path[0] === "buku" ? await loadPublicBook(decodeSegment(path[1])) : undefined;
  if (path[0] === "buku" && !book) notFound();

  return (
    <>
      {book && (
        <>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: safeJsonLd(buildBookJsonLd(book as Book)),
            }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: safeJsonLd(buildBookBreadcrumbsJsonLd(book as Book)),
            }}
          />
        </>
      )}
      <Storefront path={path} turnstileSiteKey={turnstileSiteKey()} />
    </>
  );
}
