import {
  buildWhatsAppUrl,
  DEFAULT_STORE_SETTINGS,
  formatWhatsAppInternational,
  getActiveSocialUrls,
} from "../store/contact";
import { isEbookPurchasable } from "../store/logic";
import type { Book, StoreSettings } from "../store/types";

export const SITE_URL = "https://fritzoria-web.vercel.app";

export const NOINDEX_ROOTS = new Set([
  "admin",
  "akun",
  "keranjang",
  "checkout",
  "pesanan",
  "pembayaran",
  "invoice",
  "masuk",
  "daftar",
  "wishlist",
  "lupa-sandi",
  "atur-ulang-sandi",
]);

export function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const normalized = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${SITE_URL}${normalized}`;
}

// Escape HTML/JS-sensitive characters for inline application/ld+json script tags.
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function schemaLanguage(language: string): string {
  const lower = language.trim().toLowerCase();
  if (lower.includes("inggris") || lower === "en" || lower === "english") return "en";
  if (lower.includes("indonesia") || lower === "id") return "id";
  return language.trim() || "id";
}

export function buildStoreJsonLd(settings: StoreSettings = DEFAULT_STORE_SETTINGS) {
  const sameAs = [
    buildWhatsAppUrl(settings.whatsapp),
    ...getActiveSocialUrls(settings).map((item) => item.url),
  ];

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BookStore",
        "@id": `${SITE_URL}/#bookstore`,
        name: "Fritzoria",
        url: SITE_URL,
        logo: absoluteUrl("/favicon.svg"),
        image: absoluteUrl("/opengraph-image"),
        description:
          "Toko buku fisik dan bacaan digital pilihan di Indonesia dengan pembayaran COD dan Xendit.",
        inLanguage: "id-ID",
        areaServed: "ID",
        currenciesAccepted: "IDR",
        telephone: formatWhatsAppInternational(settings.whatsapp),
        ...(settings.email ? { email: settings.email } : {}),
        sameAs,
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: "Fritzoria",
        url: SITE_URL,
        inLanguage: "id-ID",
        publisher: { "@id": `${SITE_URL}/#bookstore` },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/katalog?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

export function buildBookJsonLd(book: Book) {
  const bookUrl = absoluteUrl(`/buku/${book.slug}`);
  const physicalAvailability = book.preorder
    ? "https://schema.org/PreOrder"
    : book.stock > 0
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock";

  const offers: Record<string, unknown>[] = [
    {
      "@type": "Offer",
      url: bookUrl,
      priceCurrency: "IDR",
      price: book.price,
      availability: physicalAvailability,
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: "Fritzoria", url: SITE_URL },
    },
  ];

  // Never advertise an unreadable e-book without a manuscript as a purchasable Offer.
  if (isEbookPurchasable(book)) {
    offers.push({
      "@type": "Offer",
      url: bookUrl,
      sku: `${book.slug}-ebook`,
      priceCurrency: "IDR",
      price: book.ebookPrice,
      availability: "https://schema.org/InStock",
      seller: { "@type": "Organization", name: "Fritzoria", url: SITE_URL },
    });
  }

  return {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    url: bookUrl,
    image: absoluteUrl(book.cover),
    description: book.summary,
    author: { "@type": "Person", name: book.author },
    inLanguage: schemaLanguage(book.language),
    genre: book.category,
    ...(book.isbn ? { isbn: book.isbn } : {}),
    ...(book.pages ? { numberOfPages: book.pages } : {}),
    ...(book.year ? { datePublished: book.year } : {}),
    ...(book.publisher
      ? { publisher: { "@type": "Organization", name: book.publisher } }
      : {}),
    offers,
  };
}

export function buildBookBreadcrumbsJsonLd(book: Book) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Beranda",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Katalog",
        item: absoluteUrl("/katalog"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: book.category,
        item: absoluteUrl(`/katalog?kategori=${encodeURIComponent(book.category)}`),
      },
      {
        "@type": "ListItem",
        position: 4,
        name: book.title,
        item: absoluteUrl(`/buku/${book.slug}`),
      },
    ],
  };
}
