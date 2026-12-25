import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const base = 'http://127.0.0.1:5179';
let server;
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
      '5179',
    ],
    {
      env: {
        ...process.env,
        NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture',
        SUPABASE_SERVICE_ROLE_KEY: 'fixture-service-role',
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
});

after(() => server?.kill());

test('HTTP Xendit Live checkout: QRIS order creation, replay, status reconciliation, and live webhook', async () => {
  const body = {
    key: crypto.randomUUID(),
    channel: 'QRIS',
    addressId: '00000000-0000-4000-8000-000000000003',
    courier: 'Reguler',
    note: '',
    lines: [{ slug: 'uji', format: 'fisik', qty: 1 }],
    expectedTotal: 118000,
  };
  const post = (value = body, token = 'customer', origin = base) =>
    fetch(`${base}/api/payments/live-orders`, {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(value),
    });

  assert.equal((await post(body, null)).status, 401);
  assert.equal((await post(body, 'customer', 'https://evil.test')).status, 403);
  assert.equal((await post(body, 'customer', 'not-a-valid-url')).status, 403);
  assert.equal((await post(body, 'customer', 'javascript://127.0.0.1:5179')).status, 403);
  assert.equal((await post({ ...body, courier: 'Kilat' })).status, 400);
  assert.equal((await post({ ...body, courier: '' })).status, 400);
  assert.equal((await post({ ...body, channel: 'CARDS' })).status, 400);
  assert.equal((await post({ ...body, channel: 'BCA_VIRTUAL_ACCOUNT', expectedTotal: 5000 })).status, 400);

  // Domain P0001 message forwarded cleanly; raw non-P0001 DB error never leaked
  const domainErrRes = await post({ ...body, key: crypto.randomUUID(), note: 'trigger-domain-error' });
  assert.equal(domainErrRes.status, 409);
  assert.equal((await domainErrRes.json()).error, 'Stok buku tidak cukup.');

  const internalErrRes = await post({ ...body, key: crypto.randomUUID(), note: 'trigger-internal-error' });
  assert.equal(internalErrRes.status, 503);
  const internalErrBody = await internalErrRes.json();
  assert.equal(internalErrBody.error.includes('internal_secret'), false);

  const createdRes = await post(body, 'customer');
  assert.equal(createdRes.status, 201, await createdRes.clone().text());
  const created = await createdRes.json();
  assert.equal(created.order.payment_channel, 'QRIS');
  assert.equal(created.payment.status, 'ACTIVE');
  assert.match(created.payment.url, /^https:\/\/checkout\.xendit\.co\/sessions\//);

  // Replay with same idempotency key reconciles and returns same session
  const replay = await (await post(body, 'customer')).json();
  assert.equal(replay.payment.id, created.payment.id);
  assert.equal(replay.order.status, 'Diproses');

  // GET status check by orderNumber
  const statusRes = await fetch(
    `${base}/api/payments/live-orders?orderNumber=${encodeURIComponent(created.order.order_number)}`,
    { headers: { Authorization: 'Bearer customer' } },
  );
  assert.equal(statusRes.status, 200);
  assert.equal((await statusRes.json()).order.status, 'Diproses');

  // GET reconciles Dibatalkan orders that still have an active Xendit payment_session_id
  const canceledReconRes = await fetch(
    `${base}/api/payments/live-orders?orderNumber=FR-CANCELED-RECON`,
    { headers: { Authorization: 'Bearer customer' } },
  );
  assert.equal(canceledReconRes.status, 200);
  assert.equal((await canceledReconRes.json()).order.status, 'Menunggu verifikasi');

  // Live webhook security & idempotency
  const webhook = (token, payload) =>
    fetch(`${base}/api/payments/live-webhook`, {
      method: 'POST',
      headers: { 'x-callback-token': token, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

  const event = {
    event: 'payment_session.completed',
    data: { payment_session_id: created.payment.id, status: 'COMPLETED', amount: 1 },
  };
  assert.equal((await webhook('wrong-token', event)).status, 401);
  assert.equal((await webhook('fixture-live-webhook', event)).status, 200);
  assert.equal((await webhook('fixture-live-webhook', event)).status, 200);
  assert.equal((await webhook('fixture-live-webhook', { event: 'unknown.event' })).status, 200);
  assert.equal(
    (await webhook('fixture-live-webhook', { event: 'payment_session.completed', data: { payment_session_id: 'bad' } })).status,
    400,
  );
});

test('HTTP private e-book reader enforces auth, rate limit, and verified ownership', async () => {
  assert.equal((await fetch(`${base}/api/reader/buku-digital`)).status, 401);
  assert.equal(
    (await fetch(`${base}/api/reader/buku-digital`, { headers: { Authorization: 'Bearer rate-limited' } })).status,
    429,
  );
  assert.equal(
    (await fetch(`${base}/api/reader/buku-digital`, { headers: { Authorization: 'Bearer other' } })).status,
    403,
  );
  const res = await fetch(`${base}/api/reader/buku-digital`, {
    headers: { Authorization: 'Bearer customer' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const data = await res.json();
  assert.equal(data.title, 'Buku Digital Privat');
  assert.ok(data.pages.length >= 1);
  assert.match(data.pages[0].text, /naskah privat/);
});
