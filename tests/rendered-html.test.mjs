import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import test from "node:test";

test("production HTML includes Fritzoria metadata without a development marker", async () => {
  const base = "http://127.0.0.1:5178";
  const server = spawn(process.execPath, [
    "node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "5178",
  ], { stdio: "ignore", windowsHide: true });
  try {
    let response;
    for (let attempt = 0; attempt < 60; attempt++) {
      try { response = await fetch(base); break; } catch {}
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.ok(response, "Production server did not start");
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-powered-by"), null);
    assert.equal(
      response.headers.get("strict-transport-security"),
      "max-age=63072000; includeSubDomains; preload",
    );
    assert.equal(
      response.headers.get("cross-origin-opener-policy"),
      "same-origin-allow-popups",
    );
    assert.equal(response.headers.get("x-dns-prefetch-control"), "off");
    assert.equal(response.headers.get("x-permitted-cross-domain-policies"), "none");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    const csp = response.headers.get("content-security-policy") || "";
    assert.match(csp, /https:\/\/va\.vercel-scripts\.com/);
    assert.match(csp, /https:\/\/vitals\.vercel-insights\.com/);
    const html = await response.text();
    assert.match(html, /<title>Fritzoria/);
    assert.doesNotMatch(html, /name="codex-preview"/);
    assert.match(html, /rel="canonical" href="https:\/\/fritzoria-web\.vercel\.app"/);
    assert.match(html, /application\/ld\+json/);
    assert.match(html, /"@type":"BookStore"/);
    assert.match(html, /\+62-853-4985-1329/);
    assert.match(html, /https:\/\/wa\.me\/6285349851329/);
    assert.match(html, /https:\/\/www\.instagram\.com\/pramzjr\//);

    // Public order tracker route renders 200 with canonical URL
    const trackPageRes = await fetch(`${base}/lacak`);
    assert.equal(trackPageRes.status, 200);
    assert.match(
      await trackPageRes.text(),
      /rel="canonical" href="https:\/\/fritzoria-web\.vercel\.app\/lacak"/,
    );

    // OpenGraph image renders valid PNG
    const ogRes = await fetch(`${base}/opengraph-image`);
    assert.equal(ogRes.status, 200);
    assert.match(ogRes.headers.get("content-type") || "", /^image\/png/i);

    // Local book covers carry long-term immutable caching alongside security headers
    const coverRes = await fetch(`${base}/covers/laut-bercerita.webp`);
    assert.equal(coverRes.status, 200);
    assert.equal(
      coverRes.headers.get("cache-control"),
      "public, max-age=31536000, immutable",
    );
    assert.equal(coverRes.headers.get("x-content-type-options"), "nosniff");

    const iconRes = await fetch(`${base}/favicon.svg`);
    assert.equal(iconRes.status, 200);
    assert.equal(iconRes.headers.get("cache-control"), "public, max-age=86400");

    // Book PDP renders canonical, OG image, Book + BreadcrumbList JSON-LD
    const bookRes = await fetch(`${base}/buku/laut-bercerita`);
    assert.equal(bookRes.status, 200);
    const bookHtml = await bookRes.text();
    assert.match(bookHtml, /rel="canonical" href="https:\/\/fritzoria-web\.vercel\.app\/buku\/laut-bercerita"/);
    assert.match(bookHtml, /"@type":"Book"/);
    assert.match(bookHtml, /"@type":"BreadcrumbList"/);

    // Private/auth routes carry noindex while public /pembayaran info page stays indexable
    const loginRes = await fetch(`${base}/masuk`);
    assert.equal(loginRes.status, 200);
    assert.match(await loginRes.text(), /noindex,\s*nofollow/i);

    const paymentInfoRes = await fetch(`${base}/pembayaran`);
    assert.equal(paymentInfoRes.status, 200);
    assert.doesNotMatch(await paymentInfoRes.text(), /noindex/i);
  } finally {
    server.kill();
  }
});
