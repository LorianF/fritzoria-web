import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LIVE_CHANNELS,
  LIVE_BUYER_SURCHARGE,
  liveEnvironmentEnabled,
  liveKey,
  liveWebhookToken,
  livePayload,
  publicLiveSession,
  validateChannelAmount,
  xenditLiveRequest,
} from '../lib/payments/xendit-live.ts';

const user = '00000000-0000-4000-8000-000000000001';
const orderId = '00000000-0000-4000-8000-000000000099';
const liveSession = {
  payment_session_id: 'ps-live661f87c614802d6c402cd82d',
  payment_link_url: 'https://checkout.xendit.co/sessions/live',
  amount: 198000,
  currency: 'IDR',
  status: 'ACTIVE',
  allowed_payment_channels: ['QRIS'],
  metadata: {
    fritzoria_mode: 'live',
    fritzoria_user_id: user,
    fritzoria_order_id: orderId,
    fritzoria_order_number: 'FR-TEST0001',
  },
};

test('Xendit Live fails closed unless explicitly enabled with dedicated live env vars', () => {
  assert.equal(LIVE_BUYER_SURCHARGE, 0);
  assert.equal(liveEnvironmentEnabled({ XENDIT_LIVE_ENABLED: 'false', XENDIT_LIVE_SECRET_KEY: 'xnd_production_ok' }), false);
  assert.equal(liveEnvironmentEnabled({ XENDIT_LIVE_ENABLED: 'true', XENDIT_LIVE_SECRET_KEY: 'xnd_development_no' }), false);
  assert.equal(liveEnvironmentEnabled({ XENDIT_LIVE_ENABLED: 'true', XENDIT_LIVE_SECRET_KEY: 'xnd_production_ok' }), true);
  assert.equal(liveEnvironmentEnabled({ XENDIT_LIVE_ENABLED: 'true', XENDIT_SECRET_KEY: 'xnd_production_fallback' }), false);

  for (const env of [
    {},
    { XENDIT_LIVE_ENABLED: 'false', XENDIT_LIVE_SECRET_KEY: 'xnd_production_ok' },
    { XENDIT_LIVE_ENABLED: 'true', XENDIT_LIVE_SECRET_KEY: 'xnd_development_bad' },
    { XENDIT_LIVE_ENABLED: 'true', XENDIT_SECRET_KEY: 'xnd_production_fallback' },
    { XENDIT_LIVE_ENABLED: 'true', XENDIT_SECRET_KEY: 'xnd_public_production_bad' },
  ]) {
    assert.throws(() => liveKey(env));
  }
  assert.equal(liveKey({ XENDIT_LIVE_ENABLED: 'true', XENDIT_LIVE_SECRET_KEY: 'xnd_production_fixture' }), 'xnd_production_fixture');

  assert.equal(liveWebhookToken({}), '');
  assert.equal(liveWebhookToken({ XENDIT_WEBHOOK_TOKEN: 'sandbox-only-token' }), '');
  assert.equal(
    liveWebhookToken({ XENDIT_LIVE_WEBHOOK_TOKEN: 'live-only-token', XENDIT_WEBHOOK_TOKEN: 'sandbox-token' }),
    'live-only-token',
  );
});

test('Live channels include QRIS, e-wallets, VAs and enforce channel minimums + exact item totals', () => {
  assert.ok(LIVE_CHANNELS.includes('QRIS'));
  assert.equal(LIVE_CHANNELS.length, 14);
  assert.throws(() => validateChannelAmount('QRIS', 1000), /1\.500/);
  assert.throws(() => validateChannelAmount('BCA_VIRTUAL_ACCOUNT', 5000), /10\.000/);
  assert.throws(() => validateChannelAmount('CARDS', 100000));

  // Without discount: itemized book + shipping sum matches amount
  const noDiscount = livePayload({
    orderId,
    orderNumber: 'FR-LIVE1',
    userId: user,
    customerName: 'Pembaca Uji',
    channel: 'QRIS',
    amount: 218000,
    discount: 0,
    shipping: 18000,
    expiresAt: '2026-12-31T00:00:00Z',
    returnUrl: 'https://fritzoria-web.vercel.app/pesanan/FR-LIVE1',
    items: [{ slug: 'uji', title: 'Buku Uji', format: 'fisik', quantity: 2, unit_price: 100000 }],
  });
  assert.equal(noDiscount.items.reduce((n, i) => n + i.quantity * i.net_unit_amount, 0), 218000);
  assert.equal(noDiscount.metadata.fritzoria_mode, 'live');

  // With voucher discount: single summary line matches exact net amount
  const withDiscount = livePayload({
    orderId,
    orderNumber: 'FR-LIVE2',
    userId: user,
    customerName: 'Pembaca Uji',
    channel: 'DANA',
    amount: 198000,
    discount: 20000,
    shipping: 18000,
    expiresAt: '2026-12-31T00:00:00Z',
    returnUrl: 'https://fritzoria-web.vercel.app/pesanan/FR-LIVE2',
    items: [{ slug: 'uji', title: 'Buku Uji', format: 'fisik', quantity: 2, unit_price: 100000 }],
  });
  assert.equal(withDiscount.items.reduce((n, i) => n + i.quantity * i.net_unit_amount, 0), 198000);
});

test('publicLiveSession strictly allows only production Xendit checkout URLs and live metadata', () => {
  const ok = publicLiveSession(liveSession, user, 198000, orderId);
  assert.equal(ok.channel, 'QRIS');
  assert.equal(ok.status, 'ACTIVE');
  assert.equal(publicLiveSession({ ...liveSession, payment_link_url: 'https://xen.to/abc' }, user, 198000, orderId).url, 'https://xen.to/abc');

  for (const payment_link_url of [
    'https://checkout-staging.xendit.co/test',
    'https://dev.xen.to/test',
    'https://evil.test/pay',
    'javascript:alert(1)',
    'https://user:pass@checkout.xendit.co/test',
  ]) {
    assert.throws(() => publicLiveSession({ ...liveSession, payment_link_url }, user, 198000, orderId));
  }
  assert.throws(() => publicLiveSession({ ...liveSession, metadata: { ...liveSession.metadata, fritzoria_mode: 'sandbox' } }, user, 198000, orderId));
  assert.throws(() => publicLiveSession({ ...liveSession, amount: 1 }, user, 198000, orderId));
});

test('xenditLiveRequest marks definitive 4xx rejections vs ambiguous network errors without leaking secrets', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ error_code: 'CHANNEL_NOT_ACTIVATED', message: 'internal-secret' }, { status: 400 });
    await assert.rejects(
      xenditLiveRequest('xnd_production_fixture', '/sessions', {}),
      (e) => e.definitiveRejection === true && !e.message.includes('internal-secret'),
    );
    globalThis.fetch = async () => { throw new Error('network-secret'); };
    await assert.rejects(
      xenditLiveRequest('xnd_production_fixture', '/sessions', {}),
      (e) => e.definitiveRejection === false && e.status === 502 && !e.message.includes('network-secret'),
    );
  } finally {
    globalThis.fetch = original;
  }
});
