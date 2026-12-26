import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import test, { after, before } from "node:test";
import { chromium } from "@playwright/test";
import { books } from "./qa-fixtures.mjs";

const base = "http://127.0.0.1:5181";
let server;
let browser;
let logs = "";

before(async () => {
  server = spawn(
    process.execPath,
    [
      "--import",
      "./tests/qa-server-fixture.mjs",
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "5181",
    ],
    {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );
  server.stdout.on("data", (b) => {
    logs += b;
  });
  server.stderr.on("data", (b) => {
    logs += b;
  });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  assert.equal(server.exitCode, null, logs);
  browser = await chromium.launch({ channel: "msedge", headless: true });
});

after(async () => {
  await browser?.close();
  server?.kill();
});

async function openGuestContext() {
  const context = await browser.newContext();
  await context.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.origin === base) return route.continue();
    if (!u.pathname.startsWith("/rest/v1/") && !u.pathname.startsWith("/auth/v1/")) {
      return route.abort();
    }
    if (u.pathname.endsWith("/books")) {
      return route.fulfill({ json: books });
    }
    if (u.pathname.endsWith("/categories")) {
      return route.fulfill({
        json: [...new Set(books.map((b) => b.category))].map((name, i) => ({
          id: String(i),
          name,
        })),
      });
    }
    if (u.pathname.endsWith("/vouchers")) {
      return route.fulfill({
        json: [
          {
            id: "v-baca10",
            code: "BACA10",
            percent: 10,
            max_discount: 30000,
            min_subtotal: 150000,
            quota: null,
            used_count: 0,
            active: true,
            description: "Hemat 10%, maksimal Rp30.000. Minimum belanja Rp150.000.",
            expires_at: null,
          },
        ],
      });
    }
    if (u.pathname.endsWith("/store_settings")) {
      return route.fulfill({
        json: [
          {
            key: "home_banner",
            value: "Buku yang tepat, untuk setiap babak hidup.",
          },
        ],
      });
    }
    return route.fulfill({ json: [] });
  });
  return context;
}

function attachTelemetry(page) {
  const consoleErrors = [];
  const pageErrors = [];
  const server5xx = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("response", (res) => {
    if (res.url().startsWith(base) && res.status() >= 500) {
      server5xx.push(`${res.status()} ${res.url()}`);
    }
  });
  return { consoleErrors, pageErrors, server5xx };
}

async function assertEditorialDesign(page, url) {
  await page.goto(url);
  await page.locator("main h1").waitFor();
  await page
    .locator(".cover-surface img, .hero-book-frame img, .product-cover img")
    .first()
    .waitFor();
  const audit = await page.evaluate(() => {
    const bodyStyle = getComputedStyle(document.body);
    const heading = document.querySelector("main h1");
    const headingFont = heading ? getComputedStyle(heading).fontFamily : "";

    const titleNodes = [
      ...document.querySelectorAll(
        ".book-title, .hero-book-title, .cart-title, .look-inside-title",
      ),
    ];
    const bookTitleFonts = titleNodes.map((el) => getComputedStyle(el).fontFamily);

    const uiEl = document.querySelector(
      "button, .price, .book-author, .site-nav a",
    );
    const uiFont = uiEl ? getComputedStyle(uiEl).fontFamily : "";

    const slopTextMatch =
      /(book title\s*\d+|john doe|jane doe|belum terverifikasi)/i.test(
        document.body.innerText,
      );

    const legacyPaletteBleed = [
      ...document.querySelectorAll(
        "body, header, main, .panel, .book-card, .mood-curator, .spotlight-spread, .purchase-box, .order-summary",
      ),
    ]
      .filter((el) => {
        const s = getComputedStyle(el);
        return (
          s.backgroundColor === "rgb(27, 67, 50)" ||
          s.backgroundColor === "rgb(251, 248, 243)" ||
          s.color === "rgb(27, 67, 50)"
        );
      })
      .map((el) => el.className || el.tagName);

    const gradientViolations = [
      ...document.querySelectorAll(
        ".home-hero, .book-card, .panel, .mood-curator, .spotlight-spread",
      ),
    ]
      .filter((el) => {
        const bgImg = getComputedStyle(el).backgroundImage || "";
        return /gradient\(/i.test(bgImg);
      })
      .map((el) => el.className || el.tagName);

    const glassViolations = [
      ...document.querySelectorAll(".book-card, .surface, .panel, .order-summary"),
    ]
      .filter((el) => {
        const bf = getComputedStyle(el).backdropFilter || "";
        return bf !== "" && bf !== "none";
      })
      .map((el) => el.className || el.tagName);

    const infiniteAnimations = [...document.querySelectorAll("main *")]
      .filter((el) => {
        const s = getComputedStyle(el);
        return (
          s.animationName !== "none" && s.animationIterationCount === "infinite"
        );
      })
      .map((el) => el.className || el.tagName);

    const coverImgs = [
      ...document.querySelectorAll(
        ".cover-surface img, .hero-book-frame img, .spotlight-cover img, .product-cover img, .cart-row img, .checkout-summary-item img",
      ),
    ]
      .map((img) => {
        const rect = img.getBoundingClientRect();
        return {
          alt: img.getAttribute("alt") || "",
          w: rect.width,
          h: rect.height,
          ratio: rect.height > 0 ? rect.width / rect.height : 0,
        };
      })
      .filter((item) => item.w > 0 && item.h > 0);

    const badImgRatios = coverImgs.filter(
      (item) => Math.abs(item.ratio - 2 / 3) > 0.05,
    );

    const coverFrames = [
      ...document.querySelectorAll(
        ".cover-surface, .hero-book-frame, .spotlight-cover, .product-cover",
      ),
    ]
      .map((frame) => {
        const rect = frame.getBoundingClientRect();
        return {
          cls: frame.className,
          w: rect.width,
          h: rect.height,
          ratio: rect.height > 0 ? rect.width / rect.height : 0,
        };
      })
      .filter((item) => item.w > 0 && item.h > 0);

    const badFrameRatios = coverFrames.filter(
      (item) => Math.abs(item.ratio - 2 / 3) > 0.05,
    );

    return {
      bg: bodyStyle.backgroundColor,
      headingFont,
      bookTitleFonts,
      uiFont,
      slopTextMatch,
      legacyPaletteBleed,
      gradientViolations,
      glassViolations,
      infiniteAnimations,
      coverCount: coverImgs.length,
      badImgRatios,
      badFrameRatios,
    };
  });

  assert.equal(audit.bg, "rgb(255, 255, 255)", `Expected gallery white #FFFFFF on ${url}`);
  assert.match(
    audit.headingFont,
    /(newsreader|georgia|cambria|serif)/i,
    `Expected serif heading on ${url}: ${audit.headingFont}`,
  );
  for (const font of audit.bookTitleFonts) {
    assert.match(
      font,
      /(newsreader|georgia|cambria|serif)/i,
      `Expected serif book title on ${url}: ${font}`,
    );
  }
  if (audit.uiFont) {
    assert.match(
      audit.uiFont,
      /(jakarta|segoe|system-ui|sans-serif)/i,
      `Expected sans-serif UI font on ${url}: ${audit.uiFont}`,
    );
  }
  assert.equal(audit.slopTextMatch, false, `Found slop text on ${url}`);
  assert.deepEqual(audit.legacyPaletteBleed, [], `Found legacy forest/cream bleed on ${url}`);
  assert.deepEqual(audit.gradientViolations, [], `Found gradient slop on ${url}`);
  assert.deepEqual(audit.glassViolations, [], `Found glassmorphism on ${url}`);
  assert.deepEqual(audit.infiniteAnimations, [], `Found infinite pulse/shimmer on ${url}`);
  assert.ok(audit.coverCount >= 1, `Expected visible book covers on ${url}`);
  assert.deepEqual(audit.badImgRatios, [], `Non-2:3 cover img ratio on ${url}`);
  assert.deepEqual(audit.badFrameRatios, [], `Non-2:3 cover frame ratio on ${url}`);
}

test("editorial literary aesthetic, 2:3 covers, and responsive layout across 1440px, 768px, 375px", async () => {
  const context = await openGuestContext();
  const page = await context.newPage();
  const { consoleErrors, pageErrors, server5xx } = attachTelemetry(page);

  for (const path of ["/", "/katalog", "/buku/laut-bercerita"]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await assertEditorialDesign(page, `${base}${path}`);
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 768, height: 1024 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      assert.equal(
        overflow,
        false,
        `Horizontal overflow at ${path} (${vp.width}x${vp.height})`,
      );
      if (vp.width === 375 && path === "/") {
        const headerRowAligned = await page.evaluate(() => {
          const menu = document.querySelector(".mobile-menu")?.getBoundingClientRect();
          const brand = document.querySelector(".site-header .brand")?.getBoundingClientRect();
          const actions = document.querySelector(".header-actions")?.getBoundingClientRect();
          if (!menu || !brand || !actions) return false;
          const maxTopDiff = Math.max(
            Math.abs(menu.top - brand.top),
            Math.abs(actions.top - brand.top),
          );
          return maxTopDiff < 16;
        });
        assert.equal(headerRowAligned, true, "Mobile 375px header Menu/Brand/Actions must sit on one single row");
      }
    }
  }

  assert.deepEqual(consoleErrors, []);
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(server5xx, []);
  await context.close();
});

test("end-to-end guest journey: mood curator, search, filters, look inside, wishlist, cart, simulated checkout & invoice", async () => {
  const context = await openGuestContext();
  const page = await context.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  const { consoleErrors, pageErrors, server5xx } = attachTelemetry(page);

  // 1. Homepage: Spotlight distinct from hero shelf, Mood Curator tabs & duration filter, '/' search shortcut
  await page.goto(`${base}/`);
  await page.locator(".home-hero h1").waitFor();

  const distinctCheck = await page.evaluate(() => {
    const heroHrefs = [
      ...document.querySelectorAll(".hero-slideshow a.hero-book-item"),
    ].map((a) => a.getAttribute("href"));
    const spotlightHref = document
      .querySelector(".spotlight-spread .spotlight-cover")
      ?.getAttribute("href");
    return { heroHrefs, spotlightHref };
  });
  assert.ok(distinctCheck.heroHrefs.length >= 1);
  assert.equal(
    distinctCheck.heroHrefs.includes(distinctCheck.spotlightHref),
    false,
    "Homepage spotlight must not repeat in hero shelf",
  );

  await page.getByRole("tab", { name: /Teman Malam Hujan/i }).click();
  await page.getByRole("button", { name: /Bacaan Mendalam/i }).click();
  await page.locator(".mood-grid .mood-card").first().waitFor();
  await page.locator(".mood-grid .reading-badge-compact").first().waitFor();

  await page.keyboard.press("/");
  const searchInput = page.getByRole("combobox", { name: /Cari judul/i });
  await searchInput.fill("Laut Bercerita");
  await page.getByRole("listbox").getByRole("option").first().waitFor();

  // Homepage Editorial Bulletin band uses .home-bulletin (never .newsletter)
  await page.locator(".home-bulletin").waitFor();

  // 2. Catalog filters: mood, duration (durasi), genre (kategori), author (penulis)
  await page.goto(`${base}/katalog?mood=malam-hujan&durasi=deep`);
  await page.locator(".active-filters .filter-chip").nth(1).waitFor();

  await page.getByRole("combobox", { name: "Kategori", exact: true }).click();
  await page.getByRole("option", { name: "Novel Indonesia", exact: true }).click();
  await page.waitForFunction(() =>
    window.location.search.includes("kategori=Novel"),
  );

  await page.getByRole("combobox", { name: "Penulis", exact: true }).click();
  await page.getByRole("option", { name: "Leila S. Chudori", exact: true }).click();
  await page.waitForFunction(() =>
    window.location.search.includes("penulis=Leila"),
  );
  await page.getByRole("link", { name: /Laut Bercerita/i }).first().waitFor();
  await page.getByRole("button", { name: /Intip cuplikan Laut Bercerita/i }).first().click();
  const quickModal = page.getByRole("dialog");
  await quickModal.waitFor();
  await quickModal.getByText(/Air laut selalu tahu/i).waitFor();
  await page.keyboard.press("ArrowRight");
  await quickModal.getByText(/Halaman 2 \/ 2/).waitFor();
  await quickModal.getByRole("button", { name: "Tutup", exact: true }).click();
  await quickModal.waitFor({ state: "hidden" });

  // 3. Book Detail: Reading Time & Spine Thickness badge, Look Inside modal controls, guest wishlist, add to cart
  await page.goto(`${base}/buku/laut-bercerita`);
  await page.locator(".reading-badge").getByText(/400 halaman/i).waitFor();
  await page.locator(".reading-badge").getByText(/Tebal & Imersif/i).waitFor();
  await page.getByRole("button", { name: "1 jam/hari", exact: true }).click();
  await page.locator(".reading-pace-label").getByText(/±9 hari/i).waitFor();
  await page.locator(".pdp-mood-tags .pdp-mood-chip").first().waitFor();

  await page
    .getByRole("button", { name: /Baca Cuplikan Halaman Pertama/i })
    .click();
  const modal = page.getByRole("dialog");
  await modal.waitFor();
  await modal.getByText(/Air laut selalu tahu/i).waitFor();

  await modal.getByRole("button", { name: "Perbesar teks cuplikan" }).click();
  await modal.getByText("19px").waitFor();
  await modal.getByRole("button", { name: "Sepia", exact: true }).click();
  await modal.getByRole("button", { name: /Berikutnya/i }).click();
  await modal.getByText(/Halaman 2 \/ 2/).waitFor();
  await modal.getByText(/Asmara selalu mengingatkanku/i).waitFor();
  await modal.getByRole("button", { name: "Tutup", exact: true }).click();
  await modal.waitFor({ state: "hidden" });

  // Guest wishlist persistence isolated in fritzoria-wish-v1
  await page.getByRole("button", { name: /Simpan ke wishlist/i }).click();
  await page.getByRole("button", { name: /Tersimpan di wishlist/i }).waitFor();
  const wishState = await page.evaluate(() => ({
    guestWish: JSON.parse(localStorage.getItem("fritzoria-wish-v1") || "[]"),
    storeSession:
      JSON.parse(localStorage.getItem("fritzoria-store-v2") || "{}").session ??
      null,
  }));
  assert.ok(wishState.guestWish.includes("laut-bercerita"));
  assert.equal(wishState.storeSession, null);

  await page
    .getByRole("button", { name: "Tambah ke keranjang", exact: true })
    .first()
    .click();

  // Verify Slide-Over Mini-Cart Drawer opens from header Cart button and closes with Escape
  await page.locator(".site-header").getByRole("button", { name: /Keranjang/i }).click();
  const cartDrawer = page.locator(".mini-cart-sheet");
  await cartDrawer.waitFor();
  await cartDrawer.getByText(/Laut Bercerita/i).first().waitFor();
  await page.keyboard.press("Escape");
  await cartDrawer.waitFor({ state: "hidden" });

  // 4. Cart: qty + / - and free-shipping progress bar, ending with qty 2 (Rp184.000 >= Rp150.000)
  await page.goto(`${base}/keranjang`);
  await page.locator(".free-ship-banner").waitFor();
  assert.ok(
    await page.getByRole("progressbar", { name: "Progres gratis ongkir" }).isVisible(),
  );
  await page.getByRole("button", { name: "Tambah Laut Bercerita" }).click();
  await page.getByRole("button", { name: "Tambah Laut Bercerita" }).click();
  await page.getByRole("button", { name: "Kurangi Laut Bercerita" }).click();
  await page.locator(".cart-row").getByText(/Rp\s*184\.000/).waitFor();

  // 5. Guest Simulation Checkout -> Order Detail & Printable Invoice
  await page.getByRole("link", { name: /Lanjut checkout/i }).click();
  await page.waitForURL("**/checkout");
  await page.locator("input[name=name]").waitFor();

  // Check responsive checkout on mobile viewport before submitting
  await page.setViewportSize({ width: 375, height: 812 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
    false,
    "Horizontal overflow on /checkout (375x812)",
  );
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.locator("input[name=name]").fill("Nadia Putri");
  await page.locator("input[name=phone]").fill("081234567890");
  await page.locator("textarea[name=street]").fill("Jalan Diponegoro No. 42");
  await page.locator("input[name=city]").fill("Bandung");
  await page.locator("input[name=province]").fill("Jawa Barat");
  await page.locator("input[name=postal]").fill("40115");

  await page
    .locator(".voucher-chips .voucher-chip", { hasText: "BACA10" })
    .click();
  await page.getByText(/Voucher BACA10 aktif/i).waitFor();

  await page
    .locator(".simulation-method", { hasText: "QRIS (Simulasi)" })
    .click();
  await page.locator(".checkout-agreement input[type='checkbox']").check();
  await page
    .getByRole("button", { name: /Selesaikan Simulasi Pesanan/i })
    .click();

  await page.waitForURL(/\/pesanan\/FR-SIM-/);
  await page.locator("main h1").waitFor();
  assert.equal(await page.locator("main h1").count(), 1);

  const guestOrderId = await page.evaluate(() => {
    const orders = JSON.parse(
      localStorage.getItem("fritzoria-guest-orders-v1") || "[]",
    );
    return orders[0]?.id || "";
  });
  assert.match(guestOrderId, /^FR-SIM-/);

  await page.goto(`${base}/pesanan`);
  await page.getByText(guestOrderId).first().waitFor();

  await page.goto(`${base}/invoice/${guestOrderId}`);
  await page.getByText(guestOrderId).first().waitFor();
  await page.getByText(/Nadia Putri/i).first().waitFor();

  assert.deepEqual(consoleErrors, []);
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(server5xx, []);
  await context.close();
});

test("Phase 5 motion, reduced-motion guard, collision-free overlays, /penulis, weight shipping & /wishlist share", async () => {
  const context = await openGuestContext();
  const page = await context.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  const { consoleErrors, pageErrors, server5xx } = attachTelemetry(page);

  // 1. Homepage: hero LCP never hidden, home-facts & featured-authors render, scroll reveals & Back-to-Top clear Chat CS
  await page.goto(`${base}/`);
  await page.locator(".home-hero h1").waitFor();
  await page.locator(".home-facts").waitFor();
  await page.locator(".featured-authors").waitFor();

  const heroOpacity = await page.evaluate(() =>
    getComputedStyle(document.querySelector(".home-hero")).opacity,
  );
  assert.equal(heroOpacity, "1", "Above-the-fold hero must never start opacity 0");

  await page.evaluate(() => window.scrollTo(0, 1400));
  await page.locator(".back-to-top.visible").waitFor();
  const overlayCollision = await page.evaluate(() => {
    const btt = document.querySelector(".back-to-top.visible")?.getBoundingClientRect();
    const chat = document.querySelector(".support-widget")?.getBoundingClientRect();
    if (!btt || !chat) return false;
    return !(
      btt.right <= chat.left ||
      btt.left >= chat.right ||
      btt.bottom <= chat.top ||
      btt.top >= chat.bottom
    );
  });
  assert.equal(overlayCollision, false, ".back-to-top must not overlap .support-widget");

  // 2. Reduced-motion mode keeps every reveal section immediately visible
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${base}/`);
  await page.locator(".home-hero h1").waitFor();
  const hiddenInReducedMotion = await page.evaluate(() =>
    [...document.querySelectorAll(".reveal-section")].filter(
      (el) => Number(getComputedStyle(el).opacity) < 0.99,
    ).length,
  );
  assert.equal(hiddenInReducedMotion, 0, "All reveal sections must stay opacity 1 under prefers-reduced-motion");
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // 3. PDP: transparent weight estimate + sticky buy bar appears when scrolled past purchase box
  await page.goto(`${base}/buku/laut-bercerita`);
  await page.locator("main h1").waitFor();
  await page.getByText(/Estimasi berat/i).first().waitFor();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.locator(".pdp-sticky-bar.visible").waitFor();

  // Save to wishlist and verify /wishlist share actions
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: /Simpan ke wishlist/i }).click();
  await page.goto(`${base}/wishlist`);
  await page.getByRole("button", { name: /Salin daftar wishlist/i }).waitFor();
  await page.getByRole("link", { name: /Tanya wishlist via WhatsApp/i }).waitFor();

  // 4. /penulis directory: cover thumbnails & zero overflow on desktop and mobile
  await page.goto(`${base}/penulis`);
  await page.locator("main h1").waitFor();
  for (const vp of [
    { width: 1440, height: 900 },
    { width: 375, height: 812 },
  ]) {
    await page.setViewportSize(vp);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    assert.equal(overflow, false, `Horizontal overflow on /penulis (${vp.width}px)`);
  }

  assert.deepEqual(consoleErrors, []);
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(server5xx, []);
  await context.close();
});

test("Phase 6 Deep Navy Hero Slideshow, Embla Book Carousels, Navy Spotlight, Scroll Progress & Reader Theme Preview", async () => {
  const context = await openGuestContext();
  const page = await context.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  const { consoleErrors, pageErrors, server5xx } = attachTelemetry(page);

  await page.goto(`${base}/`);
  await page.locator(".home-hero.hero-slideshow h1").waitFor();

  // 1. Deep Navy Hero (#0F2340) & Deep Navy Spotlight (#132B4C), single H1, eager local LCP cover
  const visualChecks = await page.evaluate(() => {
    const hero = document.querySelector(".home-hero.hero-slideshow");
    const bandNavy = document.querySelector(".band-navy");
    const lcpImg = document.querySelector(".hero-lead-card img");
    const h1Count = document.querySelectorAll("main h1").length;
    return {
      heroBg: hero ? getComputedStyle(hero).backgroundColor : "",
      bandNavyBg: bandNavy ? getComputedStyle(bandNavy).backgroundColor : "",
      lcpSrc: lcpImg?.getAttribute("src") || "",
      lcpLoading: lcpImg?.getAttribute("loading") || "",
      h1Count,
    };
  });
  assert.equal(visualChecks.heroBg, "rgb(15, 35, 64)", "Hero stage must use solid Deep Navy #0F2340");
  assert.equal(visualChecks.bandNavyBg, "rgb(19, 43, 76)", "Spotlight band must use solid Navy #132B4C");
  assert.match(visualChecks.lcpSrc, /(^\/covers\/|url=%2Fcovers%2F)/i, "Hero Slide 1 LCP cover must be a local /covers/ asset");
  assert.equal(visualChecks.lcpLoading, "eager");
  assert.equal(visualChecks.h1Count, 1);

  // 2. Slideshow controls: Play/Pause toggle, Next button, and slide tabs
  const pauseBtn = page.getByRole("button", { name: /Jeda slideshow otomatis/i });
  await pauseBtn.click();
  await page.getByRole("button", { name: /Putar slideshow otomatis/i }).waitFor();

  await page.getByRole("button", { name: "Slide berikutnya", exact: true }).click();
  await page.waitForFunction(() =>
    document.querySelectorAll(".hero-tab")[1]?.getAttribute("aria-selected") === "true",
  );

  await page.getByRole("tab", { name: /03 Reader Gratis/i }).click();
  await page.waitForFunction(() =>
    document.querySelectorAll(".hero-tab")[2]?.getAttribute("aria-selected") === "true",
  );
  await page.locator(".hero-paper-preview").waitFor();

  await page.getByRole("tab", { name: /04 Promo/i }).click();
  await page.waitForFunction(() =>
    document.querySelectorAll(".hero-tab")[3]?.getAttribute("aria-selected") === "true",
  );

  // 3. Visual category cards with live title counts + swipeable Embla BookCarousel
  const catCards = await page.locator(".category-rail a").count();
  assert.ok(catCards >= 5, "Category showcase cards should list real catalog categories");
  const firstCarouselNext = page.locator(".book-carousel .carousel-nav-btn").nth(1);
  await firstCarouselNext.waitFor();
  await firstCarouselNext.click();

  // 4. Band 7 interactive Free Reader Preview theme switcher
  const darkPreviewBtn = page.locator(".reader-preview-switch").getByRole("button", { name: "Malam", exact: true });
  await darkPreviewBtn.click();
  await page.locator(".reader-preview-sheet.theme-dark").waitFor();
  const lightPreviewBtn = page.locator(".reader-preview-switch").getByRole("button", { name: "Putih", exact: true });
  await lightPreviewBtn.click();
  await page.locator(".reader-preview-sheet.theme-light").waitFor();

  // 5. Top scroll-progress bar advances on scroll
  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.waitForFunction(() => {
    const bar = document.querySelector(".scroll-progress-bar");
    if (!bar) return false;
    const t = bar.style.transform || "";
    return t.startsWith("scaleX(") && t !== "scaleX(0)" && t !== "scaleX(0.0000)";
  });

  // 6. Reduced-motion pauses slideshow progress animation cleanly
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${base}/`);
  await page.locator(".home-hero.hero-slideshow h1").waitFor();
  assert.equal(
    await page.locator(".hero-tab-fill.running").count(),
    0,
    "Slideshow auto-advance progress must not run under prefers-reduced-motion: reduce",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // 7. Zero horizontal overflow on mobile 390px and 375px with Embla carousels
  for (const vp of [
    { width: 390, height: 844 },
    { width: 375, height: 812 },
  ]) {
    await page.setViewportSize(vp);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    assert.equal(overflow, false, `Horizontal overflow on Phase 6 homepage (${vp.width}px)`);
  }

  assert.deepEqual(consoleErrors, []);
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(server5xx, []);
  await context.close();
});
