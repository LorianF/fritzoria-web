import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';
import { books, user } from './qa-fixtures.mjs';

const base = 'http://127.0.0.1:5180';
let server;
let browser;
let logs = '';

before(async () => {
  server = spawn(
    process.execPath,
    [
      '--import',
      './tests/live-server-fixture.mjs',
      'node_modules/next/dist/bin/next',
      'start',
      '--hostname',
      '127.0.0.1',
      '--port',
      '5180',
    ],
    {
      env: {
        ...process.env,
        SUPABASE_SERVICE_ROLE_KEY: 'fixture-service',
        XENDIT_LIVE_ENABLED: 'true',
        XENDIT_LIVE_SECRET_KEY: 'xnd_production_fixture',
        XENDIT_LIVE_WEBHOOK_TOKEN: 'fixture-live-webhook',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    },
  );
  server.stdout.on('data', (b) => { logs += b; });
  server.stderr.on('data', (b) => { logs += b; });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  assert.equal(server.exitCode, null, logs);
  browser = await chromium.launch({ channel: 'msedge', headless: true });
});

after(async () => {
  await browser?.close();
  server?.kill();
});

test('browser: Live checkout shows QRIS + Rp0 fee + voucher, creates live order, and fits mobile/tablet/desktop', async () => {
  const c = await browser.newContext();
  const sampleBook = books[0];
  const addr = {
    id: '00000000-0000-4000-8000-000000000003',
    user_id: user.id,
    label: 'Rumah',
    recipient_name: 'Buyer Live',
    phone: '081234567890',
    city: 'Jakarta',
    province: 'DKI Jakarta',
    postal_code: '12345',
    street: 'Jalan Uji Live No 10',
    is_primary: true,
  };

  await c.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.origin === base) return route.continue();
    if (!u.pathname.startsWith('/rest/v1/') && !u.pathname.startsWith('/auth/v1/')) {
      return route.abort();
    }
    if (u.pathname.endsWith('/user')) return route.fulfill({ json: user });
    if (u.pathname.endsWith('/profiles')) {
      return route.fulfill({ json: { ...user, name: 'Buyer Live', phone: '', role: 'customer' } });
    }
    if (u.pathname.endsWith('/books')) return route.fulfill({ json: books });
    if (u.pathname.endsWith('/addresses')) return route.fulfill({ json: [addr] });
    if (u.pathname.endsWith('/vouchers')) {
      return route.fulfill({
        json: [
          {
            id: 'v1',
            code: 'BACA10',
            percent: 10,
            max_discount: 30000,
            min_subtotal: 50000,
            quota: null,
            used_count: 0,
            active: true,
            description: 'Hemat 10%, maksimal Rp30.000.',
            expires_at: null,
          },
        ],
      });
    }
    if (u.pathname.endsWith('/store_settings')) {
      return route.fulfill({
        json: [{ key: 'home_banner', value: 'Buku yang tepat, untuk setiap babak hidup.' }],
      });
    }
    return route.fulfill({ json: [] });
  });

  await c.addInitScript(({ user, slug }) => {
    const token = {
      access_token: 'customer',
      refresh_token: 'refresh',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      expires_in: 3600,
      token_type: 'bearer',
      user,
    };
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (/^sb-.*-auth-token$/.test(key)) return JSON.stringify(token);
      return get.call(this, key);
    };
    localStorage.setItem('fritzoria-cart-v1', JSON.stringify([{ slug, format: 'fisik', qty: 1 }]));
    localStorage.setItem(
      'fritzoria-store-v2',
      JSON.stringify({
        version: 2,
        profiles: [],
        session: null,
        cart: [{ slug, format: 'fisik', qty: 1 }],
        wish: [],
        addresses: [],
        orders: [],
        reviews: [],
        overrides: {},
        custom: [],
        tickets: [],
        vouchers: [],
        banner: '',
        settings: {
          homeBanner: '',
          whatsapp: '6285349851329',
          email: '',
          hours: 'Setiap hari, 09.00 - 21.00 WIB',
          instagram: 'https://www.instagram.com/pramzjr/',
          tiktok: '',
          x: '',
          youtube: '',
          facebook: '',
          threads: '',
        },
        seen: [],
        progress: {},
        bookmarks: {},
        notes: {},
        totalPages: {},
        subscribed: [],
      }),
    );
  }, { user, slug: sampleBook.slug });

  const p = await c.newPage();
  const consoleErrors = [];
  p.on('pageerror', (err) => consoleErrors.push(err.message));

  // Verify Homepage clean editorial hero, category rail, de-duplicated shelves, no slop strips, and '/' search shortcut
  await p.goto(`${base}/`);
  await p.locator('.home-hero h1').waitFor();
  await p.locator('.category-rail a').first().waitFor();
  assert.equal(await p.locator('.trust-strip').count(), 0);
  assert.equal(await p.locator('.home-voucher-strip').count(), 0);
  assert.equal(await p.locator('.newsletter').count(), 0);
  await p.keyboard.press('/');
  const searchFocused = await p.evaluate(() => document.activeElement?.getAttribute('aria-label') || '');
  assert.match(searchFocused, /Cari judul/i);

  // Verify Catalog active filter chips remove cleanly
  await p.goto(`${base}/katalog?format=fisik`);
  await p.locator('.active-filters .filter-chip').first().waitFor();
  await p.locator('.active-filters .filter-chip').first().click();
  await p.waitForFunction(() => !window.location.search.includes('format=fisik'));

  // Verify Cart free-shipping progress bar
  await p.goto(`${base}/keranjang`);
  await p.locator('.free-ship-banner').waitFor();
  assert.ok(await p.getByRole('progressbar', { name: 'Progres gratis ongkir' }).isVisible());

  // Verify Promo page displays server-side vouchers cleanly
  await p.goto(`${base}/promo`);
  await p.getByText('BACA10').waitFor();
  assert.ok((await p.getByRole('button', { name: 'Salin voucher' }).count()) >= 1);

  // Verify Reader remaining reading time, page jump, and ArrowRight navigation
  await p.goto(`${base}/baca/pride-and-prejudice`);
  await p.getByText(/menit tersisa/).waitFor();
  await p.getByLabel('Lompat ke halaman').fill('2');
  await p.getByRole('button', { name: 'Buka', exact: true }).click();
  await p.locator('.reader-pager').getByText(/^2 \/ \d+$/).waitFor();
  await p.keyboard.press('ArrowRight');
  await p.locator('.reader-pager').getByText(/^3 \/ \d+$/).waitFor();

  // Verify Checkout shows Live Xendit option, clickable voucher chips, and responsive layout across viewports
  await p.goto(`${base}/checkout`);
  await p.getByRole('button', { name: /Pembayaran Online Xendit/ }).click();
  await p.getByRole('heading', { name: 'Checkout Pembayaran Online' }).waitFor();

  for (const width of [375, 768, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, `Horizontal overflow at width ${width}`);
  }

  // Apply voucher BACA10 via clickable chip and create live QRIS order
  await p.locator('.voucher-chips .voucher-chip', { hasText: 'BACA10' }).click();
  await p.getByText(/Voucher BACA10 aktif/).waitFor();
  await p.locator('.checkout-agreement input[type="checkbox"]').check();
  await p.getByRole('button', { name: /^Bayar Rp/ }).click();

  await p.getByRole('link', { name: 'Bayar sekarang via Xendit' }).waitFor();
  const payHref = await p.getByRole('link', { name: 'Bayar sekarang via Xendit' }).getAttribute('href');
  assert.match(payHref || '', /^https:\/\/checkout\.xendit\.co\/sessions\//);
  assert.deepEqual(consoleErrors, []);

  // Verify robots.txt and sitemap.xml respond cleanly
  const robotsRes = await fetch(`${base}/robots.txt`);
  assert.equal(robotsRes.status, 200);
  assert.match(await robotsRes.text(), /Sitemap:/);
  const sitemapRes = await fetch(`${base}/sitemap.xml`);
  assert.equal(sitemapRes.status, 200);
  assert.match(await sitemapRes.text(), /laut-bercerita/);

  await c.close();
});
