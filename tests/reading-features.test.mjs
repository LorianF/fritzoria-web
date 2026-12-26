import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after, before } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

import { cartError, isEbookPurchasable, totals } from "../lib/store/logic.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const catalog = JSON.parse(
  fs.readFileSync(path.join(root, "lib/store/catalog.json"), "utf8"),
);

const SLOP_PATTERNS = [
  /book title\s*\d+/i,
  /\bjohn doe\b/i,
  /\bjane doe\b/i,
  /lorem ipsum/i,
  /sample book/i,
  /belum terverifikasi/i,
];

let vite;
let readingMeta;
let READING_MOODS;
let getBookExcerpt;
let getBookMoods;
let getBookPages;
let getReadingEstimate;
let mergeCuratedCatalog;
let mergeCuratedMetadata;
let recommendBooksByMood;
let getCompletionDays;
let getPairedBooks;
let filterCatalogByDuration;
let getCuratedBundleOffer;
let previewRoute;
let recommendationsRoute;
let simulateCheckoutRoute;
let waitlistRoute;

before(async () => {
  vite = await createServer({
    appType: "custom",
    configFile: false,
    root,
    resolve: { alias: { "@": root } },
    server: { middlewareMode: true, hmr: false },
  });
  readingMeta = await vite.ssrLoadModule("/lib/store/reading-meta.ts");
  ({
    READING_MOODS,
    getBookExcerpt,
    getBookMoods,
    getBookPages,
    getReadingEstimate,
    mergeCuratedCatalog,
    mergeCuratedMetadata,
    recommendBooksByMood,
    getCompletionDays,
    getPairedBooks,
    filterCatalogByDuration,
    getCuratedBundleOffer,
  } = readingMeta);
  previewRoute = await vite.ssrLoadModule("/app/api/books/[slug]/preview/route.ts");
  recommendationsRoute = await vite.ssrLoadModule(
    "/app/api/books/recommendations/route.ts",
  );
  simulateCheckoutRoute = await vite.ssrLoadModule(
    "/app/api/checkout/simulate/route.ts",
  );
  waitlistRoute = await vite.ssrLoadModule("/app/api/books/waitlist/route.ts");
});

after(async () => {
  await vite?.close();
});

test("all 60 curated books have complete literary metadata and zero placeholder slop", () => {
  const validMoodIds = new Set(READING_MOODS.map((m) => m.id));
  assert.equal(catalog.length, 60);
  assert.equal(READING_MOODS.length, 5);

  for (const book of catalog) {
    assert.ok(
      Number.isInteger(book.pages) && book.pages > 0,
      `${book.slug} must have integer pages > 0`,
    );
    assert.equal(
      typeof book.publisher,
      "string",
      `${book.slug} must have publisher`,
    );
    assert.ok(
      book.publisher.trim().length >= 2,
      `${book.slug} publisher must be non-empty`,
    );
    assert.match(
      String(book.year || ""),
      /^\d{4}$/,
      `${book.slug} must have 4-digit publication year`,
    );
    assert.ok(
      typeof book.language === "string" &&
        book.language.trim().length > 0 &&
        book.language !== "Belum terverifikasi",
      `${book.slug} language must be verified`,
    );

    assert.ok(
      Array.isArray(book.moods) &&
        book.moods.length >= 1 &&
        book.moods.length <= 3,
      `${book.slug} must have 1..3 moods`,
    );
    for (const mood of book.moods) {
      assert.ok(
        validMoodIds.has(mood),
        `${book.slug} has unknown mood "${mood}"`,
      );
    }

    assert.ok(
      book.firstPageExcerpt &&
        typeof book.firstPageExcerpt.chapterLabel === "string" &&
        book.firstPageExcerpt.chapterLabel.trim().length > 0,
      `${book.slug} must have firstPageExcerpt.chapterLabel`,
    );
    assert.ok(
      Array.isArray(book.firstPageExcerpt.pages) &&
        book.firstPageExcerpt.pages.length >= 1,
      `${book.slug} must have at least 1 excerpt page`,
    );
    for (const pageText of book.firstPageExcerpt.pages) {
      assert.ok(
        typeof pageText === "string" && pageText.trim().length >= 40,
        `${book.slug} excerpt page must contain literary prose`,
      );
    }

    const haystack = [
      book.title,
      book.author,
      book.publisher,
      book.language,
      book.summary,
      book.firstPageExcerpt.chapterLabel,
      ...book.firstPageExcerpt.pages,
    ].join(" ");
    for (const pattern of SLOP_PATTERNS) {
      assert.equal(
        pattern.test(haystack),
        false,
        `${book.slug} matched forbidden placeholder pattern ${pattern}`,
      );
    }
  }
});

test("getReadingEstimate computes deterministic reading durations and spine thickness tiers", () => {
  const thin = getReadingEstimate({ pages: 120, category: "Komik & Manga" });
  assert.equal(thin.pages, 120);
  assert.equal(thin.minutes, 120);
  assert.equal(thin.thicknessTier, "tipis");
  assert.equal(thin.thicknessLabel, "Tipis & Ringkas");
  assert.equal(thin.spineBars, 1);
  assert.match(thin.hoursText, /^±2 jam/);

  const boundary180 = getReadingEstimate({ pages: 180, category: "Sastra" });
  assert.equal(boundary180.spineBars, 1);
  assert.equal(boundary180.thicknessTier, "tipis");

  const medium = getReadingEstimate({ pages: 320, category: "Novel Indonesia" });
  assert.equal(medium.spineBars, 2);
  assert.equal(medium.thicknessTier, "sedang");
  assert.equal(medium.thicknessLabel, "Sedang & Pas");

  const thick = getReadingEstimate({ pages: 480, category: "Novel Indonesia" });
  assert.equal(thick.spineBars, 3);
  assert.equal(thick.thicknessTier, "tebal");
  assert.equal(thick.thicknessLabel, "Tebal & Imersif");

  const marathon = getReadingEstimate({ pages: 481, category: "Sejarah & Filsafat" });
  assert.equal(marathon.spineBars, 4);
  assert.equal(marathon.thicknessTier, "maraton");
  assert.equal(marathon.thicknessLabel, "Edisi Maraton");

  // Minimum floor & category speed differentiation
  const tiny = getReadingEstimate({ pages: 5, category: "Anak" });
  assert.equal(tiny.pages, 5);
  assert.equal(tiny.minutes, 15);

  const comicPace = getReadingEstimate({ pages: 240, category: "Komik & Manga" });
  const techPace = getReadingEstimate({ pages: 240, category: "Teknologi" });
  assert.ok(techPace.minutes > comicPace.minutes);

  // Fallback page count when pages omitted
  assert.equal(getBookPages({ pages: undefined, category: "Anak" }), 32);
  assert.equal(getBookPages({ pages: 0, category: "Teknologi" }), 280);
});

test("getBookMoods and getBookExcerpt handle explicit, fallback, Indonesian and English books", () => {
  assert.deepEqual(
    getBookMoods({
      moods: ["reflektif", "reflektif", "malam-hujan"],
      category: "Teknologi",
      title: "X",
      summary: "Y",
    }),
    ["reflektif", "malam-hujan"],
  );

  assert.deepEqual(
    getBookMoods({
      moods: [],
      category: "Novel Indonesia",
      title: "Misteri Rumah Kosong",
      summary: "Rahasia gelap di balik pintu tua.",
    }),
    ["malam-hujan", "reflektif"],
  );

  assert.deepEqual(
    getBookMoods({
      moods: undefined,
      category: "Kategori Lain",
      title: "Judul",
      summary: "Ringkas",
    }),
    ["akhir-pekan"],
  );

  const englishFallback = getBookExcerpt({
    slug: "custom-english-book",
    title: "Quiet Harbor",
    author: "A. Reader",
    category: "Sastra",
    language: "Inggris",
    cover: "/covers/laut-bercerita.webp",
    source: "https://example.com/quiet-harbor",
    summary: "An unhurried study of coastal memory and letters.",
    price: 110000,
    originalPrice: 110000,
    stock: 4,
    added: 1,
  });
  assert.match(englishFallback.chapterLabel, /Chapter One/);
  assert.equal(englishFallback.pages.length, 2);
  assert.match(englishFallback.pages[0], /Quiet Harbor/);

  const curatedBySlugFallback = getBookExcerpt({
    ...catalog[0],
    firstPageExcerpt: undefined,
  });
  assert.equal(
    curatedBySlugFallback.chapterLabel,
    catalog[0].firstPageExcerpt.chapterLabel,
  );
});

test("mergeCuratedMetadata & mergeCuratedCatalog preserve DB commercial fields while backfilling metadata", () => {
  const dbRow = {
    id: "db-1",
    slug: "laut-bercerita",
    title: "Laut Bercerita (Edisi DB)",
    author: "Leila S. Chudori",
    category: "Novel Indonesia",
    language: "Belum terverifikasi",
    isbn: undefined,
    publisher: undefined,
    pages: undefined,
    year: undefined,
    cover: "/covers/laut-bercerita.webp",
    source: "https://www.gramedia.com/products/laut-bercerita",
    summary: "Ringkasan DB.",
    price: 145000,
    originalPrice: 160000,
    stock: 3,
    ebookPrice: 55000,
    readable: true,
    readerPath: "laut-bercerita/full.txt",
    featured: false,
    added: 99,
    hidden: false,
    preorder: true,
    releaseDate: "2027-01-15",
  };

  const merged = mergeCuratedMetadata(dbRow);
  // Commercial / availability fields strictly preserved from DB
  assert.equal(merged.id, "db-1");
  assert.equal(merged.title, "Laut Bercerita (Edisi DB)");
  assert.equal(merged.price, 145000);
  assert.equal(merged.originalPrice, 160000);
  assert.equal(merged.stock, 3);
  assert.equal(merged.ebookPrice, 55000);
  assert.equal(merged.readable, true);
  assert.equal(merged.readerPath, "laut-bercerita/full.txt");
  assert.equal(merged.featured, false);
  assert.equal(merged.preorder, true);
  assert.equal(merged.releaseDate, "2027-01-15");

  // Curated metadata backfilled
  assert.equal(merged.language, "Indonesia");
  assert.equal(merged.pages, 400);
  assert.equal(merged.publisher, "Kepustakaan Populer Gramedia");
  assert.equal(merged.year, "2017");
  assert.deepEqual(merged.moods, ["reflektif", "malam-hujan"]);
  assert.ok(merged.firstPageExcerpt?.pages?.length >= 2);

  // Unknown slugs pass through untouched; verified DB language is kept
  const customBook = {
    ...dbRow,
    slug: "buku-kustom-eksternal",
    language: "Jepang",
  };
  assert.deepEqual(mergeCuratedCatalog([customBook])[0], customBook);
});

test("recommendBooksByMood respects hidden flag, mood, quick/deep duration, and limit bounds", () => {
  const hiddenMalam = {
    ...catalog[0],
    slug: "hidden-malam",
    hidden: true,
    moods: ["malam-hujan"],
  };
  const augmented = [...catalog, hiddenMalam];

  const quickWeekend = recommendBooksByMood(
    augmented,
    "akhir-pekan",
    "quick",
    5,
  );
  assert.ok(quickWeekend.length >= 1 && quickWeekend.length <= 5);
  for (const b of quickWeekend) {
    assert.notEqual(b.hidden, true);
    assert.ok(getBookMoods(b).includes("akhir-pekan"));
    assert.ok(getReadingEstimate(b).minutes <= 210);
  }

  const deepMalam = recommendBooksByMood(augmented, "malam-hujan", "deep", 8);
  assert.ok(deepMalam.length >= 1 && deepMalam.length <= 8);
  assert.equal(
    deepMalam.some((b) => b.slug === "hidden-malam"),
    false,
  );
  for (const b of deepMalam) {
    assert.ok(getBookMoods(b).includes("malam-hujan"));
    assert.ok(getReadingEstimate(b).minutes > 210);
  }

  assert.equal(recommendBooksByMood(catalog, "all", "all", 99).length, 24);
  assert.equal(recommendBooksByMood(catalog, "all", "all", -5).length, 1);
  assert.equal(recommendBooksByMood(catalog, "all", "all", 0).length, 6);
});

test("hardened cartError rejects duplicate (slug, format) pairs and non-purchasable e-books", () => {
  const baseBook = catalog.find((b) => b.slug === "laut-bercerita");
  assert.ok(baseBook);

  // Duplicate physical line rejected
  assert.match(
    cartError(
      [
        { slug: "laut-bercerita", format: "fisik", qty: 1 },
        { slug: "laut-bercerita", format: "fisik", qty: 2 },
      ],
      catalog,
    ),
    /duplikat/i,
  );

  // E-book with ebookPrice but readable !== true is rejected
  assert.equal(isEbookPurchasable(baseBook), false);
  assert.match(
    cartError([{ slug: "laut-bercerita", format: "ebook", qty: 1 }], catalog),
    /E-book/i,
  );

  // Readable e-book allowed both solo and paired with physical copy of same slug
  const readableCatalog = catalog.map((b) =>
    b.slug === "laut-bercerita" ? { ...b, readable: true } : b,
  );
  assert.equal(
    cartError(
      [
        { slug: "laut-bercerita", format: "fisik", qty: 1 },
        { slug: "laut-bercerita", format: "ebook", qty: 1 },
      ],
      readableCatalog,
    ),
    "",
  );

  // Duplicate ebook line rejected
  assert.match(
    cartError(
      [
        { slug: "laut-bercerita", format: "ebook", qty: 1 },
        { slug: "laut-bercerita", format: "ebook", qty: 1 },
      ],
      readableCatalog,
    ),
    /duplikat/i,
  );
});

async function withMockedEnvAndFetch(envOverrides, fetchImpl, fn) {
  const prevEnv = {};
  for (const [k, v] of Object.entries(envOverrides)) {
    prevEnv[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  const prevFetch = globalThis.fetch;
  if (fetchImpl) globalThis.fetch = fetchImpl;
  try {
    return await fn();
  } finally {
    globalThis.fetch = prevFetch;
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test("GET /api/books/[slug]/preview returns 200, 400, 404 and returns 503 no-store on DB error", async () => {
  const badRes = await previewRoute.GET(
    new Request("http://127.0.0.1/api/books/Bad_Slug!/preview"),
    { params: Promise.resolve({ slug: "Bad_Slug!" }) },
  );
  assert.equal(badRes.status, 400);

  await withMockedEnvAndFetch(
    {
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
    },
    null,
    async () => {
      const missingRes = await previewRoute.GET(
        new Request("http://127.0.0.1/api/books/tidak-ada-sama-sekali/preview"),
        { params: Promise.resolve({ slug: "tidak-ada-sama-sekali" }) },
      );
      assert.equal(missingRes.status, 404);

      const okRes = await previewRoute.GET(
        new Request("http://127.0.0.1/api/books/laut-bercerita/preview"),
        { params: Promise.resolve({ slug: "laut-bercerita" }) },
      );
      assert.equal(okRes.status, 200);
      assert.equal(okRes.headers.get("cache-control"), "public, max-age=60");
      const data = await okRes.json();
      assert.equal(data.slug, "laut-bercerita");
      assert.equal(data.publisher, "Kepustakaan Populer Gramedia");
      assert.equal(data.year, "2017");
      assert.ok(data.readingEstimate.pages === 400);
      assert.ok(data.readingEstimate.spineBars === 3);
      assert.ok(Array.isArray(data.moods) && data.moods.length >= 1);
      assert.ok(data.excerpt.chapterLabel.length > 0);
      assert.ok(data.excerpt.pages.length >= 2);
    },
  );

  // Supabase outage returns 503 with Cache-Control: no-store instead of serving stale catalog.json
  await withMockedEnvAndFetch(
    {
      NEXT_PUBLIC_SUPABASE_URL: "https://down.supabase.test",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    },
    async () => {
      throw new Error("Simulated network outage");
    },
    async () => {
      const outageRes = await previewRoute.GET(
        new Request("http://127.0.0.1/api/books/laut-bercerita/preview"),
        { params: Promise.resolve({ slug: "laut-bercerita" }) },
      );
      assert.equal(outageRes.status, 503);
      assert.equal(outageRes.headers.get("cache-control"), "no-store");
      const body = await outageRes.json();
      assert.ok(typeof body.error === "string" && body.error.length > 0);
    },
  );
});

test("GET /api/books/recommendations computes readable accurately without leaking reader_path", async () => {
  let seenSelect = "";
  await withMockedEnvAndFetch(
    {
      NEXT_PUBLIC_SUPABASE_URL: "https://mock.supabase.test",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_mock",
    },
    async (input) => {
      const u = new URL(typeof input === "string" ? input : input.url);
      if (u.pathname === "/rest/v1/books") {
        seenSelect = u.searchParams.get("select") || "";
        return Response.json([
          {
            id: "b-1",
            slug: "laut-bercerita",
            title: "Laut Bercerita",
            author: "Leila S. Chudori",
            category: "Novel Indonesia",
            language: "Indonesia",
            isbn: null,
            publisher: "Kepustakaan Populer Gramedia",
            pages: 400,
            publication_year: "2017",
            cover_url: "/covers/laut-bercerita.webp",
            source_url: "https://www.gramedia.com/products/laut-bercerita",
            summary: "Novel tentang persahabatan dan perjuangan.",
            physical_price: 92000,
            original_price: 115000,
            stock: 10,
            ebook_price: 64000,
            readable: true,
            featured: true,
            hidden: false,
            preorder: false,
            release_date: null,
            moods: ["reflektif", "malam-hujan"],
            first_page_excerpt: null,
            created_at: "2026-09-10T00:00:00Z",
          },
        ]);
      }
      return Response.json([]);
    },
    async () => {
      const res = await recommendationsRoute.GET(
        new Request("http://127.0.0.1/api/books/recommendations?mood=malam-hujan&limit=2"),
      );
      assert.equal(res.status, 200);
      assert.ok(seenSelect.length > 0 && seenSelect !== "*");
      assert.equal(seenSelect.includes("reader_path"), false);
      assert.equal(seenSelect.includes("readable"), true);
      const data = await res.json();
      assert.ok(data.books.length >= 1);
      const laut = data.books.find((b) => b.slug === "laut-bercerita");
      assert.ok(laut);
      assert.equal(laut.readable, true);
      for (const b of data.books) {
        assert.equal("readerPath" in b, false);
        assert.equal("reader_path" in b, false);
        assert.equal(typeof b.readable, "boolean");
      }
    },
  );
});

test("GET /api/books/recommendations returns 200 with estimates and 400 on invalid params", async () => {
  await withMockedEnvAndFetch(
    {
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
    },
    null,
    async () => {
      for (const badQuery of [
        "?mood=tidak-valid",
        "?duration=kilat",
        "?limit=0",
        "?limit=25",
        "?limit=abc",
      ]) {
        const res = await recommendationsRoute.GET(
          new Request(`http://127.0.0.1/api/books/recommendations${badQuery}`),
        );
        assert.equal(res.status, 400, `Expected 400 for ${badQuery}`);
      }

      const res = await recommendationsRoute.GET(
        new Request(
          "http://127.0.0.1/api/books/recommendations?mood=malam-hujan&duration=deep&limit=4",
        ),
      );
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("cache-control"), "public, max-age=60");
      const data = await res.json();
      assert.equal(data.mood, "malam-hujan");
      assert.equal(data.duration, "deep");
      assert.equal(data.moods.length, 5);
      assert.ok(data.books.length >= 1 && data.books.length <= 4);
      for (const b of data.books) {
        assert.ok(b.resolvedMoods.includes("malam-hujan"));
        assert.ok(b.readingEstimate.minutes > 210);
      }
    },
  );
});

test("POST /api/checkout/simulate validates physical, ebook-only, vouchers, and bad inputs", async () => {
  const post = (payload) =>
    simulateCheckoutRoute.POST(
      new Request("http://127.0.0.1/api/checkout/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    );

  await withMockedEnvAndFetch(
    {
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
    },
    null,
    async () => {
      // Invalid address / postal / courier / duplicate lines / unavailable ebook
      const invalidCases = [
        {
          name: "A",
          phone: "08123456789",
          street: "Jl. Mawar No. 10",
          city: "Bandung",
          province: "Jawa Barat",
          postal: "40115",
          courier: "Reguler",
          paymentMethod: "QRIS (Simulasi)",
          lines: [{ slug: "laut-bercerita", format: "fisik", qty: 1 }],
        },
        {
          name: "Nadia Putri",
          phone: "08123456789",
          street: "Pendek",
          city: "Bandung",
          province: "Jawa Barat",
          postal: "40115",
          courier: "Reguler",
          paymentMethod: "QRIS (Simulasi)",
          lines: [{ slug: "laut-bercerita", format: "fisik", qty: 1 }],
        },
        {
          name: "Nadia Putri",
          phone: "08123456789",
          street: "Jl. Mawar No. 10",
          city: "Bandung",
          province: "Jawa Barat",
          postal: "4011",
          courier: "Reguler",
          paymentMethod: "QRIS (Simulasi)",
          lines: [{ slug: "laut-bercerita", format: "fisik", qty: 1 }],
        },
        {
          name: "Nadia Putri",
          phone: "08123456789",
          street: "Jl. Mawar No. 10",
          city: "Bandung",
          province: "Jawa Barat",
          postal: "40115",
          courier: "Kilat",
          paymentMethod: "QRIS (Simulasi)",
          lines: [{ slug: "laut-bercerita", format: "fisik", qty: 1 }],
        },
        {
          name: "Nadia Putri",
          phone: "08123456789",
          street: "Jl. Mawar No. 10",
          city: "Bandung",
          province: "Jawa Barat",
          postal: "40115",
          courier: "Reguler",
          paymentMethod: "QRIS (Simulasi)",
          lines: [
            { slug: "laut-bercerita", format: "fisik", qty: 1 },
            { slug: "laut-bercerita", format: "fisik", qty: 1 },
          ],
        },
        {
          name: "Nadia Putri",
          phone: "08123456789",
          paymentMethod: "QRIS (Simulasi)",
          lines: [{ slug: "laut-bercerita", format: "ebook", qty: 1 }],
        },
      ];

      for (const payload of invalidCases) {
        const res = await post(payload);
        assert.equal(res.status, 400, `Expected 400 for ${JSON.stringify(payload)}`);
      }

      // Valid physical checkout with BACA10 voucher
      const physicalRes = await post({
        name: "Nadia Putri",
        phone: "081234567890",
        street: "Jalan Diponegoro No. 42",
        city: "Bandung",
        province: "Jawa Barat",
        postal: "40115",
        courier: "Reguler",
        paymentMethod: "QRIS (Simulasi)",
        voucherCode: "BACA10",
        note: "Bungkus kertas kraft.",
        lines: [{ slug: "laut-bercerita", format: "fisik", qty: 2 }],
      });
      assert.equal(physicalRes.status, 201);
      const { order } = await physicalRes.json();
      assert.match(order.id, /^FR-SIM-/);
      assert.equal(order.simulated, true);
      assert.equal(order.status, "Diproses");
      assert.equal(order.voucher, "BACA10");
      const expected = totals(
        [{ slug: "laut-bercerita", format: "fisik", qty: 2 }],
        catalog,
        { code: "BACA10", percent: 10, max: 30000, min: 150000, active: true, description: "" },
        "Reguler",
      );
      assert.equal(order.subtotal, expected.subtotal);
      assert.equal(order.discount, expected.discount);
      assert.equal(order.shipping, expected.shipping);
      assert.equal(order.total, expected.total);
      assert.equal(order.address.postal, "40115");

      // COD (Simulasi) sets status "Menunggu pembayaran"
      const codRes = await post({
        name: "Nadia Putri",
        phone: "081234567890",
        street: "Jalan Diponegoro No. 42",
        city: "Bandung",
        province: "Jawa Barat",
        postal: "40115",
        courier: "Ekspres",
        paymentMethod: "COD (Simulasi)",
        lines: [{ slug: "laut-bercerita", format: "fisik", qty: 1 }],
      });
      assert.equal(codRes.status, 201);
      const codData = await codRes.json();
      assert.equal(codData.order.status, "Menunggu pembayaran");
      assert.equal(codData.order.shipping, 30000);
    },
  );

  // Ebook-only checkout when a book is readable via Supabase: 201 without address, 400 on COD
  await withMockedEnvAndFetch(
    {
      NEXT_PUBLIC_SUPABASE_URL: "https://mock.supabase.test",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_mock",
    },
    async (input) => {
      const u = new URL(typeof input === "string" ? input : input.url);
      if (u.pathname === "/rest/v1/books") {
        return Response.json([
          {
            id: "eb-1",
            slug: "laut-bercerita",
            title: "Laut Bercerita",
            author: "Leila S. Chudori",
            category: "Novel Indonesia",
            language: "Indonesia",
            cover_url: "/covers/laut-bercerita.webp",
            source_url: "https://www.gramedia.com/products/laut-bercerita",
            summary: "Novel tentang persahabatan dan perjuangan.",
            physical_price: 92000,
            original_price: 115000,
            stock: 10,
            ebook_price: 64000,
            reader_path: "laut-bercerita/sample.txt",
            featured: true,
            hidden: false,
            preorder: false,
            created_at: "2026-09-10T00:00:00Z",
          },
        ]);
      }
      return Response.json(null);
    },
    async () => {
      const codEbookRes = await post({
        name: "Raka Mahendra",
        phone: "081234567890",
        paymentMethod: "COD (Simulasi)",
        lines: [{ slug: "laut-bercerita", format: "ebook", qty: 1 }],
      });
      assert.equal(codEbookRes.status, 400);

      const ebookRes = await post({
        name: "Raka Mahendra",
        phone: "081234567890",
        paymentMethod: "Transfer Bank (Simulasi)",
        lines: [{ slug: "laut-bercerita", format: "ebook", qty: 1 }],
      });
      assert.equal(ebookRes.status, 201);
      const { order } = await ebookRes.json();
      assert.equal(order.simulated, true);
      assert.equal(order.shipping, 0);
      assert.equal(order.courier, "Pengiriman Digital");
      assert.equal(order.total, 64000);
      assert.equal(order.address, undefined);

      // When Supabase is configured and returns null for BACA10, do NOT fall back to DEFAULT_VOUCHERS
      const rejectedVoucherRes = await post({
        name: "Raka Mahendra",
        phone: "081234567890",
        street: "Jalan Diponegoro No. 42",
        city: "Bandung",
        province: "Jawa Barat",
        postal: "40115",
        courier: "Reguler",
        paymentMethod: "QRIS (Simulasi)",
        voucherCode: "BACA10",
        lines: [{ slug: "laut-bercerita", format: "fisik", qty: 2 }],
      });
      assert.equal(rejectedVoucherRes.status, 400);
    },
  );

  // Oversized body (> 16 KB) returns 413 and rate limit enforces 429
  await withMockedEnvAndFetch(
    {
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
      SUPABASE_SERVICE_ROLE_KEY: undefined,
    },
    null,
    async () => {
      const hugeRes = await simulateCheckoutRoute.POST(
        new Request("http://127.0.0.1/api/checkout/simulate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "203.0.113.55",
          },
          body: JSON.stringify({ note: "x".repeat(17000) }),
        }),
      );
      assert.equal(hugeRes.status, 413);
      assert.equal(hugeRes.headers.get("cache-control"), "no-store");

      let saw429 = false;
      for (let i = 0; i < 31; i++) {
        const r = await simulateCheckoutRoute.POST(
          new Request("http://127.0.0.1/api/checkout/simulate", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-forwarded-for": "203.0.113.99",
            },
            body: "{}",
          }),
        );
        if (r.status === 429) {
          saw429 = true;
          assert.equal(r.headers.get("cache-control"), "no-store");
          break;
        }
      }
      assert.equal(saw429, true, "Expected 429 after exceeding checkout simulation rate limit");
    },
  );
});

test("recommendBooksByMood curates diverse categories and getPairedBooks / getCompletionDays work accurately", () => {
  const weekend = recommendBooksByMood(catalog, "akhir-pekan", "all", 4);
  assert.equal(weekend.length, 4);
  const categories = new Set(weekend.map((b) => b.category));
  assert.ok(categories.size >= 2, "Expected diverse categories in weekend recommendations");
  assert.ok(weekend.every((b) => (b.pages || 0) >= 100), "Expected substantial books in default weekend curation");

  assert.equal(getCompletionDays(533, 30), 18);
  assert.equal(getCompletionDays(533, 60), 9);
  assert.equal(getCompletionDays(15, 60), 1);

  const laut = catalog.find((b) => b.slug === "laut-bercerita");
  assert.ok(laut);
  const paired = getPairedBooks(laut, catalog, 4);
  assert.equal(paired.length, 4);
  assert.equal(paired.some((b) => b.slug === laut.slug), false);
  for (const p of paired) {
    assert.ok(
      getBookMoods(p).some((m) => getBookMoods(laut).includes(m)),
      `Paired book ${p.slug} should share a reading mood with Laut Bercerita`,
    );
  }

  const quick = filterCatalogByDuration(catalog, "quick");
  const deep = filterCatalogByDuration(catalog, "deep");
  assert.ok(quick.length > 0 && deep.length > 0);
  assert.equal(quick.length + deep.length, catalog.length);
  assert.ok(quick.every((b) => getReadingEstimate(b).minutes <= 210));
  assert.ok(deep.every((b) => getReadingEstimate(b).minutes > 210));

  const bundle = getCuratedBundleOffer(laut, catalog);
  assert.ok(bundle && bundle.partner.slug !== laut.slug);
  assert.equal(bundle.combinedPrice, laut.price + bundle.partner.price);
  assert.equal(getCuratedBundleOffer({ ...laut, stock: 0 }, catalog), null);
});

test("POST /api/books/waitlist validates email/slug, enforces stock/preorder eligibility, idempotency, and rate limits", async () => {
  const registered = new Set();
  await withMockedEnvAndFetch(
    {
      NEXT_PUBLIC_SUPABASE_URL: "https://mock.supabase.test",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_mock",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-mock",
    },
    async (input, init) => {
      const u = new URL(typeof input === "string" ? input : input.url);
      if (u.pathname === "/rest/v1/rpc/consume_server_rate_limit") {
        const body = JSON.parse(init?.body || "{}");
        return Response.json(body.p_key !== "198.51.100.77");
      }
      if (u.pathname === "/rest/v1/books") {
        const slug = u.searchParams.get("slug")?.replace(/^eq\./, "");
        if (slug === "habis-stok") {
          return Response.json({ slug, stock: 0, hidden: false, preorder: false, ebook_price: null, readable: false });
        }
        if (slug === "preorder-buku") {
          return Response.json({ slug, stock: 10, hidden: false, preorder: true, ebook_price: null, readable: false });
        }
        if (slug === "tersedia-stok") {
          return Response.json({ slug, stock: 5, hidden: false, preorder: false, ebook_price: null, readable: false });
        }
        if (slug === "ebook-belum-siap") {
          return Response.json({ slug, stock: 12, hidden: false, preorder: false, ebook_price: 64000, readable: false });
        }
        if (slug === "ebook-tersedia") {
          return Response.json({ slug, stock: 12, hidden: false, preorder: false, ebook_price: 50000, readable: true });
        }
        return Response.json(null);
      }
      if (u.pathname === "/rest/v1/book_waitlist") {
        const payload = JSON.parse(init?.body || "{}");
        const key = `${payload.email}:${payload.book_slug}`;
        if (registered.has(key)) {
          return Response.json({ code: "23505", message: "duplicate" }, { status: 409 });
        }
        registered.add(key);
        return Response.json({ id: "wl-1", ...payload }, { status: 201 });
      }
      return Response.json(null);
    },
    async () => {
      const call = (body, ip = "198.51.100.10") =>
        waitlistRoute.POST(
          new Request("http://127.0.0.1/api/books/waitlist", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
            body: typeof body === "string" ? body : JSON.stringify(body),
          }),
        );

      assert.equal((await call({ email: "not-an-email", slug: "habis-stok" })).status, 400);
      assert.equal((await call({ email: "a@example.com", slug: "BAD_SLUG!" })).status, 400);
      assert.equal((await call({ email: "a@example.com", slug: "x".repeat(17000) })).status, 413);
      assert.equal((await call({ email: "a@example.com", slug: "tidak-ada" })).status, 404);
      assert.equal((await call({ email: "a@example.com", slug: "tersedia-stok" })).status, 409);
      assert.equal((await call({ email: "a@example.com", slug: "habis-stok" }, "198.51.100.77")).status, 429);

      const created = await call({ email: "Reader@Example.com", slug: "habis-stok" });
      assert.equal(created.status, 201);
      assert.equal(created.headers.get("cache-control"), "no-store");
      assert.equal((await created.json()).status, "created");

      const duplicate = await call({ email: "reader@example.com", slug: "habis-stok" });
      assert.equal(duplicate.status, 200);
      assert.equal((await duplicate.json()).status, "exists");

      const preorder = await call({ email: "reader@example.com", slug: "preorder-buku" });
      assert.equal(preorder.status, 201);

      // E-book format waitlist: allowed iff ebook_price != null && !readable
      assert.equal((await call({ email: "reader@example.com", slug: "ebook-belum-siap", format: "audiobook" })).status, 400);
      assert.equal((await call({ email: "reader@example.com", slug: "tersedia-stok", format: "ebook" })).status, 409);
      assert.equal((await call({ email: "reader@example.com", slug: "ebook-tersedia", format: "ebook" })).status, 409);
      const ebookWait = await call({ email: "reader@example.com", slug: "ebook-belum-siap", format: "ebook" });
      assert.equal(ebookWait.status, 201);
      const ebookDup = await call({ email: "reader@example.com", slug: "ebook-belum-siap", format: "ebook" });
      assert.equal(ebookDup.status, 200);
      assert.equal((await ebookDup.json()).status, "exists");
    },
  );
});

test("buildHeroShowcaseData and getCategorySummaries produce deduplicated real-data slides and category counts", () => {
  const vouchers = [
    {
      code: "BACA10",
      percent: 10,
      max: 30000,
      min: 150000,
      active: true,
      description: "Hemat 10%.",
      quota: 100,
      usedCount: 5,
    },
    {
      code: "EXPIRED",
      percent: 20,
      max: 50000,
      min: 100000,
      active: true,
      description: "Sudah lewat.",
      expiresAt: "2020-01-01T00:00:00Z",
    },
    {
      code: "MATI",
      percent: 15,
      max: 25000,
      min: 100000,
      active: false,
      description: "Nonaktif.",
    },
  ];
  const showcase = readingMeta.buildHeroShowcaseData(catalog, vouchers);
  assert.ok(showcase.leadBook, "Lead book must exist");
  assert.ok(
    showcase.leadBook.cover.startsWith("/covers/"),
    "Lead hero book must prioritize local /covers/ asset for fast LCP",
  );
  assert.ok(showcase.leadQuote.length > 20);
  assert.equal(showcase.leadQuote.includes("\u2014"), false);

  assert.equal(showcase.curatedTrio.length, 3);
  const heroSlugs = new Set([
    showcase.leadBook.slug,
    ...showcase.curatedTrio.map((b) => b.slug),
  ]);
  assert.equal(heroSlugs.size, 4, "Lead book and curated trio must be 4 distinct books");

  assert.ok(showcase.spotlightBook, "Spotlight book must exist");
  assert.equal(
    heroSlugs.has(showcase.spotlightBook.slug),
    false,
    "Spotlight book must not duplicate hero slideshow books",
  );
  assert.equal(showcase.spotlightQuote.includes("\u2014"), false);

  assert.ok(showcase.freeClassicExcerpt?.pages?.length >= 1);
  assert.match(showcase.freeClassicExcerpt.pages[0], /universally acknowledged/i);
  assert.equal(showcase.freeClassicExcerpt.pages[0].includes("\u2014"), false);
  assert.deepEqual(
    showcase.activeVouchers.map((v) => v.code),
    ["BACA10"],
  );
  assert.ok(showcase.discountedBooks.length >= 1);
  assert.ok(
    showcase.discountedBooks.every((b) => b.originalPrice > b.price && b.stock > 0),
  );

  const summaries = readingMeta.getCategorySummaries(catalog);
  assert.ok(summaries.length >= 5);
  const totalCount = summaries.reduce((sum, item) => sum + item.count, 0);
  assert.equal(
    totalCount,
    catalog.filter((b) => !b.hidden).length,
    "Category summary counts must equal total live catalog books",
  );
  assert.ok(summaries.every((item) => item.count > 0 && item.sampleCover.startsWith("/covers/")));

  // Respects explicit category order and skips empty categories
  const ordered = readingMeta.getCategorySummaries(catalog, [
    "Sastra",
    "Kategori Kosong",
    "Novel Indonesia",
  ]);
  assert.deepEqual(
    ordered.map((c) => c.name),
    ["Sastra", "Novel Indonesia"],
  );
});
