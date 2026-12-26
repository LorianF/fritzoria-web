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
  } finally {
    globalThis.fetch = prevFetch;
    if (prevEnv.NEXT_PUBLIC_SUPABASE_URL === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevEnv.NEXT_PUBLIC_SUPABASE_URL;
    if (prevEnv.SUPABASE_SERVICE_ROLE_KEY === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevEnv.SUPABASE_SERVICE_ROLE_KEY;
  }
});
