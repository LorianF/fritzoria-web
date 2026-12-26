import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after, before } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const catalog = JSON.parse(
  fs.readFileSync(path.join(root, "lib/store/catalog.json"), "utf8"),
);

let vite;
let seo;
let robotsMod;
let sitemapMod;

before(async () => {
  vite = await createServer({
    appType: "custom",
    configFile: false,
    root,
    resolve: { alias: { "@": root } },
    server: { middlewareMode: true, hmr: false },
  });
  seo = await vite.ssrLoadModule("/lib/seo/structured-data.ts");
  robotsMod = await vite.ssrLoadModule("/app/robots.ts");
  sitemapMod = await vite.ssrLoadModule("/app/sitemap.ts");
});

after(async () => {
  await vite?.close();
});

test("robots disallows private, auth, checkout, and utility paths while exposing sitemap", () => {
  const result = robotsMod.default();
  const rule = Array.isArray(result.rules) ? result.rules[0] : result.rules;
  assert.equal(result.sitemap, `${seo.SITE_URL}/sitemap.xml`);
  for (const blocked of [
    "/admin",
    "/api/",
    "/akun",
    "/checkout",
    "/keranjang",
    "/masuk",
    "/daftar",
    "/wishlist",
    "/pesanan",
    "/invoice",
  ]) {
    assert.ok(rule.disallow.includes(blocked), `Expected robots disallow ${blocked}`);
  }
});

test("sitemap includes static routes, live book pages, and distinct encoded author pages", async () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  try {
    const entries = await sitemapMod.default();
    const urls = entries.map((e) => e.url);
    assert.ok(urls.includes(seo.SITE_URL));
    assert.ok(urls.includes(`${seo.SITE_URL}/katalog`));
    assert.ok(urls.includes(`${seo.SITE_URL}/lacak`));
    assert.ok(urls.includes(`${seo.SITE_URL}/buku/laut-bercerita`));
    assert.ok(
      urls.includes(`${seo.SITE_URL}/penulis/${encodeURIComponent("Leila S. Chudori")}`),
    );
    assert.equal(new Set(urls).size, urls.length, "Sitemap URLs must be deduplicated");
  } finally {
    if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevKey !== undefined) process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
  }
});

test("structured-data helpers build valid Store, Book, and Breadcrumb JSON-LD without advertising unreadable e-books", () => {
  const storeLd = seo.buildStoreJsonLd();
  assert.equal(storeLd["@context"], "https://schema.org");
  assert.equal(storeLd["@graph"].length, 2);
  assert.equal(storeLd["@graph"][0]["@type"], "BookStore");
  assert.equal(storeLd["@graph"][0].telephone, "+62-853-4985-1329");
  assert.ok(storeLd["@graph"][0].sameAs.includes("https://wa.me/6285349851329"));
  assert.ok(storeLd["@graph"][0].sameAs.includes("https://www.instagram.com/pramzjr/"));
  assert.equal(storeLd["@graph"][1]["@type"], "WebSite");
  assert.match(storeLd["@graph"][1].potentialAction.target.urlTemplate, /\/katalog\?q=/);

  const customStoreLd = seo.buildStoreJsonLd({
    homeBanner: "Banner",
    whatsapp: "6285349851329",
    email: "halo@fritzoria.id",
    hours: "Setiap hari",
    instagram: "https://www.instagram.com/pramzjr/",
    tiktok: "https://www.tiktok.com/@fritzoria",
    x: "",
    youtube: "",
    facebook: "",
    threads: "",
  });
  assert.equal(customStoreLd["@graph"][0].email, "halo@fritzoria.id");
  assert.ok(customStoreLd["@graph"][0].sameAs.includes("https://www.tiktok.com/@fritzoria"));

  const laut = catalog.find((b) => b.slug === "laut-bercerita");
  assert.ok(laut);

  // Unreadable paid e-book must NOT emit an e-book Offer or fake AggregateRating
  const unreadableLd = seo.buildBookJsonLd({ ...laut, ebookPrice: 64000, readable: false });
  assert.equal(unreadableLd["@type"], "Book");
  assert.equal(unreadableLd.offers.length, 1);
  assert.equal(unreadableLd.offers[0].availability, "https://schema.org/InStock");
  assert.equal(unreadableLd.offers[0].price, laut.price);
  assert.equal("aggregateRating" in unreadableLd, false);

  // Readable e-book emits both physical and e-book offers
  const readableLd = seo.buildBookJsonLd({ ...laut, ebookPrice: 64000, readable: true });
  assert.equal(readableLd.offers.length, 2);
  assert.equal(readableLd.offers[1].price, 64000);

  // Out-of-stock and preorder availability map accurately
  assert.equal(
    seo.buildBookJsonLd({ ...laut, stock: 0, preorder: false }).offers[0].availability,
    "https://schema.org/OutOfStock",
  );
  assert.equal(
    seo.buildBookJsonLd({ ...laut, preorder: true }).offers[0].availability,
    "https://schema.org/PreOrder",
  );

  // Breadcrumbs include Home -> Katalog -> Category -> Book
  const crumbs = seo.buildBookBreadcrumbsJsonLd(laut);
  assert.equal(crumbs["@type"], "BreadcrumbList");
  assert.equal(crumbs.itemListElement.length, 4);
  assert.equal(crumbs.itemListElement[3].item, `${seo.SITE_URL}/buku/${laut.slug}`);

  // XSS escaping neutralizes closing script tags and HTML chars
  const escaped = seo.safeJsonLd({ title: "</script><script>alert('x')&</script>" });
  assert.equal(escaped.includes("<"), false);
  assert.equal(escaped.includes(">"), false);
  assert.equal(escaped.includes("&"), false);

  // NOINDEX_ROOTS protects auth/personal/transactional routes without blocking catalog SEO
  for (const p of ["admin", "akun", "keranjang", "checkout", "masuk", "daftar", "wishlist", "invoice"]) {
    assert.equal(seo.NOINDEX_ROOTS.has(p), true);
  }
  for (const p of ["katalog", "buku", "penulis", "promo"]) {
    assert.equal(seo.NOINDEX_ROOTS.has(p), false);
  }
});
