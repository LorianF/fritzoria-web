import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FREE_SHIPPING_THRESHOLD,
  buildDailyOrderSeries,
  buildStatusSummary,
  csvCell,
  estimateReadingMinutes,
  freeShippingProgress,
  ordersToCsv,
  subscribersToCsv,
  waitlistToCsv,
} from '../lib/store/admin-analytics.ts';

test('freeShippingProgress computes remaining amount and qualification accurately', () => {
  const empty = freeShippingProgress(0);
  assert.equal(empty.qualified, false);
  assert.equal(empty.remaining, FREE_SHIPPING_THRESHOLD);
  assert.equal(empty.percent, 0);

  const halfway = freeShippingProgress(125000);
  assert.equal(halfway.qualified, false);
  assert.equal(halfway.remaining, 125000);
  assert.equal(halfway.percent, 50);

  const exact = freeShippingProgress(FREE_SHIPPING_THRESHOLD);
  assert.equal(exact.qualified, true);
  assert.equal(exact.remaining, 0);
  assert.equal(exact.percent, 100);

  const above = freeShippingProgress(420000);
  assert.equal(above.qualified, true);
  assert.equal(above.remaining, 0);
  assert.equal(above.percent, 100);
});

test('csvCell neutralizes spreadsheet formula injection and quotes RFC 4180 fields', () => {
  assert.equal(csvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(csvCell('+1234'), "'+1234");
  assert.equal(csvCell('-cmd'), "'-cmd");
  assert.equal(csvCell('@evil'), "'@evil");
  assert.equal(csvCell('hello, "world"'), '"hello, ""world"""');
  assert.equal(csvCell('=1+1,test'), '"\'=1+1,test"');
  assert.equal(csvCell(null), '');
});

test('buildDailyOrderSeries aggregates 14 days and counts only paid revenue', () => {
  const now = new Date('2026-12-24T12:00:00.000Z');
  const orders = [
    {
      id: 'FRZ-1',
      date: '2026-12-24T05:00:00.000Z',
      name: 'Ayu',
      email: 'ayu@example.com',
      method: 'COD',
      courier: 'Reguler',
      subtotal: 100000,
      discount: 0,
      shipping: 18000,
      total: 118000,
      status: 'Selesai',
      lines: [],
      address: '',
    },
    {
      id: 'FRZ-2',
      date: '2026-12-24T08:00:00.000Z',
      name: 'Bima',
      email: 'bima@example.com',
      method: 'COD',
      courier: 'Reguler',
      subtotal: 90000,
      discount: 0,
      shipping: 18000,
      total: 108000,
      status: 'Menunggu pembayaran',
      lines: [],
      address: '',
    },
    {
      id: 'FRZ-OLD',
      date: '2026-11-01T08:00:00.000Z',
      name: 'Lama',
      email: 'lama@example.com',
      method: 'COD',
      courier: 'Reguler',
      subtotal: 50000,
      discount: 0,
      shipping: 18000,
      total: 68000,
      status: 'Selesai',
      lines: [],
      address: '',
    },
  ];
  const series = buildDailyOrderSeries(orders, 14, now);
  assert.equal(series.length, 14);
  const today = series.at(-1);
  assert.equal(today.day, '2026-12-24');
  assert.equal(today.orders, 2);
  assert.equal(today.revenue, 118000);

  const summary = buildStatusSummary(orders);
  assert.deepEqual(summary, [
    { status: 'Selesai', count: 2 },
    { status: 'Menunggu pembayaran', count: 1 },
  ]);
});

test('ordersToCsv and subscribersToCsv produce valid CRLF CSV with safe cells', () => {
  const csv = ordersToCsv([
    {
      id: 'FRZ-100',
      date: '2026-12-24T05:00:00.000Z',
      name: '=Injected, Name',
      email: 'u@example.com',
      method: 'COD',
      courier: 'Reguler',
      trackingCourier: 'JNE',
      trackingNumber: 'JNE12345',
      voucher: 'BACA10',
      subtotal: 100000,
      discount: 10000,
      shipping: 18000,
      total: 108000,
      status: 'Dikirim',
      lines: [{ slug: 'laut', title: 'Laut Bercerita', format: 'fisik', qty: 1, price: 100000 }],
      address: 'Jakarta',
    },
  ]);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^Nomor Pesanan,Tanggal,Pelanggan/);
  assert.match(lines[1], /"'=Injected, Name"/);
  assert.match(lines[1], /JNE,JNE12345,BACA10/);

  const subCsv = subscribersToCsv([
    { email: 'reader@example.com', created_at: '2026-12-24T01:00:00.000Z' },
  ]);
  assert.match(subCsv, /^Email,Tanggal Daftar\r\nreader@example\.com,/);

  const wlCsv = waitlistToCsv([
    { id: 'w-1', email: '=bad@example.com', bookSlug: 'laut-bercerita', createdAt: '2026-12-25T02:00:00.000Z' },
  ]);
  assert.match(wlCsv, /^Email,Slug Buku,Tanggal Daftar\r\n'=bad@example\.com,laut-bercerita,/);
});

test('estimateReadingMinutes estimates remaining reading time from current page', () => {
  const pages = [
    { text: Array(200).fill('kata').join(' ') },
    { text: Array(400).fill('kata').join(' ') },
  ];
  assert.equal(estimateReadingMinutes(pages, 0), 3);
  assert.equal(estimateReadingMinutes(pages, 1), 2);
  assert.equal(estimateReadingMinutes([{ text: 'sedikit' }], 0), 1);
});
