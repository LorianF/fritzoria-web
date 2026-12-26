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
let contact;
let giftNote;
let readingGoal;
let trackRoute;
let emailHelper;
let liveWebhookRoute;
let sandboxWebhookRoute;

before(async () => {
  vite = await createServer({
    appType: "custom",
    configFile: false,
    root,
    resolve: { alias: { "@": root } },
    server: { middlewareMode: true, hmr: false },
  });
  contact = await vite.ssrLoadModule("/lib/store/contact.ts");
  giftNote = await vite.ssrLoadModule("/lib/store/gift-note.ts");
  readingGoal = await vite.ssrLoadModule("/lib/store/reading-goal.ts");
  trackRoute = await vite.ssrLoadModule("/app/api/orders/track/route.ts");
  emailHelper = await vite.ssrLoadModule("/lib/notifications/email.ts");
  liveWebhookRoute = await vite.ssrLoadModule("/app/api/payments/live-webhook/route.ts");
  sandboxWebhookRoute = await vite.ssrLoadModule("/app/api/payments/webhook/route.ts");
});

after(async () => {
  await vite?.close();
});

test("WhatsApp and social contact helpers normalize, sanitize, and build safe contextual URLs", () => {
  assert.equal(contact.DEFAULT_WHATSAPP, "6285349851329");
  assert.equal(contact.normalizeWhatsAppNumber("085349851329"), "6285349851329");
  assert.equal(contact.normalizeWhatsAppNumber("+62 853-4985-1329"), "6285349851329");
  assert.equal(contact.normalizeWhatsAppNumber("85349851329"), "6285349851329");
  assert.equal(contact.normalizeWhatsAppNumber("12345"), "");

  assert.equal(contact.formatWhatsAppDisplay("6285349851329"), "0853-4985-1329");
  assert.equal(contact.formatWhatsAppInternational("6285349851329"), "+62-853-4985-1329");

  assert.equal(
    contact.sanitizeSocialUrl("instagram", "https://www.instagram.com/pramzjr/"),
    "https://www.instagram.com/pramzjr/",
  );
  assert.equal(
    contact.sanitizeSocialUrl("tiktok", "https://www.tiktok.com/@fritzoria"),
    "https://www.tiktok.com/@fritzoria",
  );
  assert.equal(contact.sanitizeSocialUrl("tiktok", "  "), "");
  for (const bad of [
    "javascript:alert(1)",
    "http://www.instagram.com/pramzjr/",
    "https://evil-instagram.com/fake",
    "https://user:pass@instagram.com/a",
  ]) {
    assert.throws(() => contact.sanitizeSocialUrl("instagram", bad));
  }

  const defaults = contact.resolveStoreSettings(null);
  assert.equal(defaults.whatsapp, "6285349851329");
  assert.equal(defaults.instagram, "https://www.instagram.com/pramzjr/");
  assert.equal(contact.getActiveSocialUrls(defaults).length, 1);

  const custom = contact.resolveStoreSettings({
    contact_whatsapp: "085349851329",
    social_instagram: "https://www.instagram.com/pramzjr/",
    social_tiktok: "https://www.tiktok.com/@fritzoria",
    social_youtube: "https://evil.test/bad",
  });
  assert.deepEqual(
    contact.getActiveSocialUrls(custom).map((s) => s.id),
    ["instagram", "tiktok"],
  );

  const laut = catalog.find((b) => b.slug === "laut-bercerita");
  const bookWa = contact.buildBookWhatsAppUrl("6285349851329", laut, "fisik");
  assert.match(bookWa, /^https:\/\/wa\.me\/6285349851329\?text=/);
  assert.equal(decodeURIComponent(bookWa).includes("\u2014"), false);
  assert.match(decodeURIComponent(bookWa), /Laut Bercerita/);

  const orderWa = contact.buildOrderWhatsAppUrl(
    "6285349851329",
    "FR-ABC12345",
    "Dikirim",
    "COD",
    "JNE999",
  );
  assert.match(decodeURIComponent(orderWa), /FR-ABC12345/);
  assert.match(decodeURIComponent(orderWa), /JNE999/);
  assert.equal(decodeURIComponent(orderWa).includes("\u2014"), false);

  const cartWa = contact.buildCartWhatsAppUrl(
    "6285349851329",
    [{ title: "Laut Bercerita", format: "fisik", qty: 2 }],
    184000,
  );
  assert.match(decodeURIComponent(cartWa), /2x Laut Bercerita/);

  const buyerWa = contact.buildBuyerOrderUpdateWhatsAppUrl("0812-3456-7890", {
    id: "FR-UPDATE01",
    name: "Nadia",
    status: "Dikirim",
    courier: "Reguler",
    trackingCourier: "JNE Reguler",
    trackingNumber: "JNE123456789",
  });
  assert.match(buyerWa, /^https:\/\/wa\.me\/6281234567890\?text=/);
  const decodedBuyerWa = decodeURIComponent(buyerWa);
  assert.match(decodedBuyerWa, /Nadia/);
  assert.match(decodedBuyerWa, /FR-UPDATE01/);
  assert.match(decodedBuyerWa, /JNE123456789/);
  assert.match(decodedBuyerWa, /https:\/\/fritzoria-web\.vercel\.app\/lacak/);
  assert.equal(decodedBuyerWa.includes("\u2014"), false);
  assert.equal(
    contact.buildBuyerOrderUpdateWhatsAppUrl("invalid", {
      id: "FR-UPDATE01",
      status: "Diproses",
    }),
    "",
  );

  const wishShare = contact.formatWishlistShareText([laut]);
  assert.match(wishShare, /1\. Laut Bercerita/);
  assert.match(wishShare, /https:\/\/fritzoria-web\.vercel\.app\/buku\/laut-bercerita/);
  assert.equal(wishShare.includes("\u2014"), false);
  assert.equal(contact.formatWishlistShareText([]), "");

  const wishWa = contact.buildWishlistWhatsAppUrl("6285349851329", [laut]);
  assert.match(wishWa, /^https:\/\/wa\.me\/6285349851329\?text=/);
  assert.match(decodeURIComponent(wishWa), /Laut Bercerita/);
  assert.equal(decodeURIComponent(wishWa).includes("\u2014"), false);
});

test("transactional email helper safely no-ops without RESEND_API_KEY and sends cleanly when configured", async () => {
  const prevKey = process.env.RESEND_API_KEY;
  const prevFrom = process.env.EMAIL_FROM;
  const prevFetch = globalThis.fetch;

  try {
    delete process.env.RESEND_API_KEY;
    assert.equal(emailHelper.isEmailNotificationEnabled(), false);
    const skipped = await emailHelper.sendTransactionalEmail(
      emailHelper.buildWaitlistConfirmationEmail({
        to: "reader@example.test",
        bookTitle: "Laut Bercerita",
        bookSlug: "laut-bercerita",
        format: "ebook",
      }),
    );
    assert.deepEqual(skipped, { sent: false, skipped: true });

    process.env.RESEND_API_KEY = "re_test_key_123";
    process.env.EMAIL_FROM = "Fritzoria <hello@fritzoria.test>";
    assert.equal(emailHelper.isEmailNotificationEnabled(), true);

    const invalidEmail = await emailHelper.sendTransactionalEmail({
      to: "not-an-email",
      subject: "Test",
      text: "Hello",
    });
    assert.equal(invalidEmail.sent, false);

    let capturedBody = null;
    globalThis.fetch = async (url, init) => {
      assert.equal(String(url), "https://api.resend.com/emails");
      assert.equal(init.headers.Authorization, "Bearer re_test_key_123");
      capturedBody = JSON.parse(init.body);
      return Response.json({ id: "email_123" }, { status: 200 });
    };

    const paidEmail = emailHelper.buildOrderPaidEmail({
      to: "BUYER@EXAMPLE.TEST",
      customerName: "Raka",
      orderNumber: "FR-PAID999",
      totalFormatted: "Rp110.000",
      status: "Diproses",
    });
    const sent = await emailHelper.sendTransactionalEmail({
      ...paidEmail,
      subject: `${paidEmail.subject} \u2014 Terima kasih`,
    });
    assert.deepEqual(sent, { sent: true, id: "email_123" });
    assert.equal(capturedBody.to, "buyer@example.test");
    assert.equal(capturedBody.from, "Fritzoria <hello@fritzoria.test>");
    assert.equal(capturedBody.subject.includes("\u2014"), false);
    assert.match(capturedBody.text, /FR-PAID999/);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevKey;
    if (prevFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = prevFrom;
  }
});

test("encodeGiftNote and parseOrderNote roundtrip cleanly within 300-char limit", () => {
  assert.equal(giftNote.encodeGiftNote(null, "Titip di satpam"), "Titip di satpam");
  assert.deepEqual(giftNote.parseOrderNote("Titip di satpam"), {
    gift: null,
    note: "Titip di satpam",
  });

  const encoded = giftNote.encodeGiftNote(
    { from: "Raka", message: "Selamat ulang tahun — semoga suka!" },
    "Bungkus rapi",
  );
  assert.ok(encoded.length <= 300);
  assert.equal(encoded.includes("\u2014"), false);
  assert.deepEqual(giftNote.parseOrderNote(encoded), {
    gift: { from: "Raka", message: "Selamat ulang tahun, semoga suka!" },
    note: "Bungkus rapi",
  });

  // Long inputs never exceed 300 chars
  const longEncoded = giftNote.encodeGiftNote(
    { from: "A".repeat(80), message: "B".repeat(260) },
    "C".repeat(260),
  );
  assert.ok(longEncoded.length <= 300);
});

test("computeReadingStats computes honest progress, completed books, bookmarks, and notes", () => {
  const empty = readingGoal.computeReadingStats(
    catalog,
    { session: null, progress: {}, bookmarks: {}, notes: {}, totalPages: {} },
    [],
    12,
    2026,
  );
  assert.equal(empty.target, 12);
  assert.equal(empty.completedCount, 0);
  assert.equal(empty.inProgressCount, 0);
  assert.equal(empty.percentOfGoal, 0);
  assert.equal(empty.recentItem, null);

  const active = readingGoal.computeReadingStats(
    catalog,
    {
      session: "reader@example.test",
      progress: {
        "reader@example.test:pride-and-prejudice": 320,
        "reader@example.test:laut-bercerita": 15,
      },
      bookmarks: {
        "reader@example.test:pride-and-prejudice": [10, 42],
      },
      notes: {
        "reader@example.test:laut-bercerita": [
          {
            id: "n1",
            page: 15,
            chapter: "Bab 2",
            body: "Kutipan bagus",
            createdAt: "2026-12-26T00:00:00Z",
          },
        ],
      },
      totalPages: {
        "reader@example.test:pride-and-prejudice": 321,
        "reader@example.test:laut-bercerita": 100,
      },
    },
    ["laut-bercerita"],
    6,
    2026,
  );
  assert.equal(active.completedCount, 1);
  assert.equal(active.inProgressCount, 1);
  assert.equal(active.percentOfGoal, 17);
  assert.equal(active.totalBookmarks, 2);
  assert.equal(active.totalNotes, 1);
  assert.equal(active.recentItem?.slug, "laut-bercerita");
  assert.equal(readingGoal.clampReadingGoal(999), 200);
  assert.equal(readingGoal.clampReadingGoal(0), 1);
});

test("POST /api/orders/track enforces rate limits, contact matching, uniform 404, and zero PII disclosure", async () => {
  const prevEnv = {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
  const prevFetch = globalThis.fetch;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://mock.supabase.test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-mock";

  globalThis.fetch = async (input, init) => {
    const u = new URL(typeof input === "string" ? input : input.url);
    if (u.pathname === "/rest/v1/rpc/consume_server_rate_limit") {
      const p = JSON.parse(init?.body || "{}");
      return Response.json(p.p_key !== "198.51.100.88");
    }
    if (u.pathname === "/rest/v1/orders") {
      const num = u.searchParams.get("order_number")?.replace(/^eq\./, "");
      if (num === "FR-TRACK12345") {
        return Response.json({
          order_number: "FR-TRACK12345",
          status: "Dikirim",
          created_at: "2026-12-24T10:00:00Z",
          updated_at: "2026-12-25T10:00:00Z",
          courier: "Reguler",
          payment_method: "COD",
          tracking_courier: "JNE Reguler",
          tracking_number: "JNE001234567",
          total: 110000,
          paid_at: null,
          address_snapshot: {
            street: "Jl. Rahasia No. 99",
            phone: "081234567890",
            recipient_name: "Pembeli Rahasia",
          },
          profiles: { email: "buyer@example.test", phone: "081234567890" },
          order_items: [{ format: "fisik", quantity: 2 }],
          order_status_history: [
            { status: "Menunggu pembayaran", created_at: "2026-12-24T10:00:00Z" },
            { status: "Dikirim", created_at: "2026-12-25T10:00:00Z" },
          ],
        });
      }
      return Response.json(null);
    }
    return Response.json(null);
  };

  try {
    const call = (body, ip = "198.51.100.20") =>
      trackRoute.POST(
        new Request("http://127.0.0.1/api/orders/track", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
          body: typeof body === "string" ? body : JSON.stringify(body),
        }),
      );

    assert.equal((await call({ orderNumber: "BAD", contact: "buyer@example.test" })).status, 400);
    assert.equal((await call({ orderNumber: "FR-TRACK12345", contact: "12" })).status, 400);
    assert.equal((await call({ orderNumber: "FR-TRACK12345", contact: "a".repeat(17000) })).status, 413);
    assert.equal((await call({ orderNumber: "FR-TRACK12345", contact: "7890" }, "198.51.100.88")).status, 429);

    // Uniform 404 for unknown order AND mismatched contact
    const missing = await call({ orderNumber: "FR-UNKNOWN999", contact: "buyer@example.test" });
    const wrongEmail = await call({ orderNumber: "FR-TRACK12345", contact: "other@example.test" });
    const wrongLast4 = await call({ orderNumber: "FR-TRACK12345", contact: "0000" });
    assert.equal(missing.status, 404);
    assert.equal(wrongEmail.status, 404);
    assert.equal(wrongLast4.status, 404);
    assert.equal((await missing.json()).error, (await wrongEmail.json()).error);

    // Valid match by email
    const byEmail = await call({ orderNumber: "fr-track12345", contact: "BUYER@example.test" });
    assert.equal(byEmail.status, 200);
    assert.equal(byEmail.headers.get("cache-control"), "no-store");
    const emailPayload = await byEmail.json();
    assert.equal(emailPayload.order.orderNumber, "FR-TRACK12345");
    assert.equal(emailPayload.order.trackingNumber, "JNE001234567");
    assert.equal(emailPayload.order.itemCount, 2);
    const serialized = JSON.stringify(emailPayload);
    assert.equal(serialized.includes("Jl. Rahasia"), false);
    assert.equal(serialized.includes("081234567890"), false);
    assert.equal(serialized.includes("buyer@example.test"), false);
    assert.equal(serialized.includes("Pembeli Rahasia"), false);

    // Valid match by last 4 digits of phone
    const byLast4 = await call({ orderNumber: "FR-TRACK12345", contact: "7890" });
    assert.equal(byLast4.status, 200);
    assert.equal((await byLast4.json()).order.status, "Dikirim");

    // Vercel edge header takes precedence over client-supplied cf-connecting-ip
    const vercelIpRes = await trackRoute.POST(
      new Request("http://127.0.0.1/api/orders/track", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-vercel-forwarded-for": "198.51.100.88",
          "cf-connecting-ip": "198.51.100.1",
        },
        body: JSON.stringify({ orderNumber: "FR-TRACK12345", contact: "7890" }),
      }),
    );
    assert.equal(vercelIpRes.status, 429);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevEnv.NEXT_PUBLIC_SUPABASE_URL === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevEnv.NEXT_PUBLIC_SUPABASE_URL;
    if (prevEnv.SUPABASE_SERVICE_ROLE_KEY === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevEnv.SUPABASE_SERVICE_ROLE_KEY;
  }
});

test("Xendit webhook routes enforce Cache-Control: no-store and UTF-8 byte caps", async () => {
  const prevEnv = {
    VERCEL_ENV: process.env.VERCEL_ENV,
    XENDIT_LIVE_ENABLED: process.env.XENDIT_LIVE_ENABLED,
    XENDIT_LIVE_SECRET_KEY: process.env.XENDIT_LIVE_SECRET_KEY,
    XENDIT_LIVE_WEBHOOK_TOKEN: process.env.XENDIT_LIVE_WEBHOOK_TOKEN,
    XENDIT_SECRET_KEY: process.env.XENDIT_SECRET_KEY,
    XENDIT_WEBHOOK_TOKEN: process.env.XENDIT_WEBHOOK_TOKEN,
  };
  try {
    process.env.VERCEL_ENV = "preview";
    process.env.XENDIT_LIVE_ENABLED = "true";
    process.env.XENDIT_LIVE_SECRET_KEY = "xnd_production_test_fixture";
    process.env.XENDIT_LIVE_WEBHOOK_TOKEN = "live_token_secret";
    process.env.XENDIT_SECRET_KEY = "xnd_development_test_fixture";
    process.env.XENDIT_WEBHOOK_TOKEN = "sandbox_token_secret";

    // Multibyte payload: 22,000 3-byte chars = 66,000 bytes (> 64,000 byte limit, < 64,000 UTF-16 length)
    const oversizedUtf8 = "\u20AC".repeat(22000);
    assert.ok(oversizedUtf8.length < 64000);
    assert.ok(Buffer.byteLength(oversizedUtf8, "utf8") > 64000);

    const live401 = await liveWebhookRoute.POST(
      new Request("http://127.0.0.1/api/payments/live-webhook", {
        method: "POST",
        headers: { "x-callback-token": "wrong" },
        body: "{}",
      }),
    );
    assert.equal(live401.status, 401);
    assert.equal(live401.headers.get("cache-control"), "no-store");

    const live413 = await liveWebhookRoute.POST(
      new Request("http://127.0.0.1/api/payments/live-webhook", {
        method: "POST",
        headers: { "x-callback-token": "live_token_secret" },
        body: oversizedUtf8,
      }),
    );
    assert.equal(live413.status, 413);
    assert.equal(live413.headers.get("cache-control"), "no-store");

    const sandbox401 = await sandboxWebhookRoute.POST(
      new Request("http://127.0.0.1/api/payments/webhook", {
        method: "POST",
        headers: { "x-callback-token": "wrong" },
        body: "{}",
      }),
    );
    assert.equal(sandbox401.status, 401);
    assert.equal(sandbox401.headers.get("cache-control"), "no-store");

    const sandbox413 = await sandboxWebhookRoute.POST(
      new Request("http://127.0.0.1/api/payments/webhook", {
        method: "POST",
        headers: { "x-callback-token": "sandbox_token_secret" },
        body: oversizedUtf8,
      }),
    );
    assert.equal(sandbox413.status, 413);
    assert.equal(sandbox413.headers.get("cache-control"), "no-store");
  } finally {
    for (const [key, value] of Object.entries(prevEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
