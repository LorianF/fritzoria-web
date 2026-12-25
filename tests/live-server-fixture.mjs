// Isolated HTTP fixture for Xendit Live orders, Live webhook, and private e-book reader.
import { user } from './qa-fixtures.mjs';

const otherUser = {
  id: '00000000-0000-4000-8000-000000000099',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'other@example.test',
  user_metadata: { name: 'Other Reader' },
};

const original = globalThis.fetch;
const orders = new Map();
const sessions = new Map();
let orderSeq = 1;

globalThis.fetch = async (input, init) => {
  const u = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  const h = new Headers(init?.headers);
  const method = init?.method || 'GET';
  const auth = h.get('authorization') || '';

  if (u.pathname === '/auth/v1/user') {
    if (auth === 'Bearer other') return Response.json(otherUser);
    if (auth === 'Bearer rate-limited') {
      return Response.json({
        id: '00000000-0000-4000-8000-000000000098',
        aud: 'authenticated',
        role: 'authenticated',
        email: 'limited@example.test',
        user_metadata: { name: 'Rate Limited Reader' },
      });
    }
    if (auth === 'Bearer customer' || auth === 'Bearer admin') return Response.json(user);
    return Response.json({ message: 'Invalid token' }, { status: 401 });
  }

  if (u.pathname === '/rest/v1/profiles') {
    const id = u.searchParams.get('id')?.slice(3);
    return Response.json({ role: id === user.id && auth === 'Bearer admin' ? 'admin' : 'customer' });
  }

  if (u.pathname === '/rest/v1/rpc/consume_server_rate_limit') {
    const body = JSON.parse(init?.body || '{}');
    if (body.p_scope === 'ebook_reader_read' && body.p_key === '00000000-0000-4000-8000-000000000098') {
      return Response.json(false);
    }
    return Response.json(true);
  }

  if (u.pathname === '/rest/v1/books') {
    const slug = u.searchParams.get('slug')?.slice(3);
    if (slug === 'buku-digital') {
      return Response.json({
        id: '00000000-0000-4000-8000-000000000077',
        slug: 'buku-digital',
        title: 'Buku Digital Privat',
        author: 'Penulis Digital',
        reader_path: 'buku-digital/sample.txt',
        hidden: false,
      });
    }
    return Response.json(null);
  }

  if (u.pathname === '/storage/v1/object/ebook-manuscripts/buku-digital/sample.txt') {
    return new Response('Bab Pertama\n\nIni adalah isi naskah privat buku digital Fritzoria.', {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  if (u.pathname === '/rest/v1/rpc/reserve_xendit_order') {
    const p = JSON.parse(init.body);
    if (p.p_note === 'trigger-domain-error') {
      return Response.json({ code: 'P0001', message: 'Stok buku tidak cukup.' }, { status: 400 });
    }
    if (p.p_note === 'trigger-internal-error') {
      return Response.json({ code: '42P01', message: 'relation private.internal_secret does not exist' }, { status: 500 });
    }
    const existing = [...orders.values()].find((o) => o.checkout_key === p.p_key && o.user_id === p.p_user);
    if (existing) return Response.json({ created: false, order: existing });
    const row = {
      id: crypto.randomUUID(),
      order_number: `FR-LIVE000${orderSeq++}`,
      user_id: p.p_user,
      checkout_key: p.p_key,
      subtotal: p.p_expected_total,
      discount: 0,
      shipping: 0,
      total: p.p_expected_total,
      courier: p.p_courier,
      payment_provider: 'xendit',
      payment_channel: p.p_channel,
      payment_method: `Xendit · ${p.p_channel}`,
      status: 'Menunggu pembayaran',
      payment_session_id: null,
      payment_url: null,
      payment_expires_at: new Date(Date.now() + 1800000).toISOString(),
      payment_setup_error: '',
      paid_at: null,
    };
    orders.set(row.id, row);
    return Response.json({
      created: true,
      order: row,
      items: p.p_lines.map((l) => ({
        slug: l.slug,
        title: 'Buku Live',
        format: l.format,
        quantity: l.qty,
        unit_price: Math.floor(p.p_expected_total / l.qty),
      })),
    });
  }

  if (u.pathname === '/rest/v1/rpc/reconcile_xendit_order') {
    const p = JSON.parse(init.body);
    const row = orders.get(p.p_order_id);
    if (!row) return Response.json({ message: 'not found' }, { status: 404 });
    row.payment_session_id = p.p_session;
    row.payment_url = p.p_url;
    if (p.p_status === 'COMPLETED') {
      row.status = row.stock_restored || row.status === 'Dibatalkan' ? 'Menunggu verifikasi' : 'Diproses';
      row.paid_at = new Date().toISOString();
    } else if (p.p_status === 'EXPIRED') {
      if (row.status === 'Menunggu pembayaran') row.status = 'Pembayaran gagal';
    }
    return Response.json(row);
  }

  if (u.pathname === '/rest/v1/rpc/fail_xendit_order_setup') {
    const p = JSON.parse(init.body);
    const row = orders.get(p.p_order_id);
    if (row) {
      row.payment_setup_error = p.p_error;
      if (p.p_release_stock) row.status = 'Pembayaran gagal';
    }
    return Response.json(row || null);
  }

  if (u.pathname === '/rest/v1/orders') {
    const orderItemsSlug = u.searchParams.get('order_items.slug')?.slice(3);
    if (orderItemsSlug) {
      const uid = u.searchParams.get('user_id')?.slice(3);
      return Response.json(
        uid === user.id
          ? [{ id: 'paid-ebook', payment_method: 'Xendit · QRIS', status: 'Selesai' }]
          : [],
      );
    }
    const checkoutKey = u.searchParams.get('checkout_key')?.slice(3);
    const id = u.searchParams.get('id')?.slice(3);
    const orderNumber = u.searchParams.get('order_number')?.slice(3);
    if (orderNumber === 'FR-CANCELED-RECON') {
      const canceledId = '00000000-0000-4000-8000-000000000777';
      const canceledSession = 'ps-livecanceled00000000000001';
      if (!orders.has(canceledId)) {
        orders.set(canceledId, {
          id: canceledId,
          order_number: 'FR-CANCELED-RECON',
          user_id: user.id,
          checkout_key: '00000000-0000-4000-8000-000000000778',
          subtotal: 118000,
          discount: 0,
          shipping: 0,
          total: 118000,
          courier: 'Reguler',
          payment_provider: 'xendit',
          payment_channel: 'QRIS',
          payment_method: 'Xendit · QRIS',
          status: 'Dibatalkan',
          stock_restored: true,
          payment_session_id: canceledSession,
          payment_url: `https://checkout.xendit.co/sessions/${canceledSession}`,
          payment_expires_at: new Date(Date.now() + 1800000).toISOString(),
          payment_setup_error: '',
          paid_at: null,
        });
        sessions.set(canceledSession, {
          payment_session_id: canceledSession,
          payment_link_url: `https://checkout.xendit.co/sessions/${canceledSession}`,
          amount: 118000,
          currency: 'IDR',
          allowed_payment_channels: ['QRIS'],
          metadata: {
            fritzoria_mode: 'live',
            fritzoria_user_id: user.id,
            fritzoria_order_id: canceledId,
            fritzoria_order_number: 'FR-CANCELED-RECON',
          },
          status: 'COMPLETED',
        });
      }
      return Response.json(orders.get(canceledId));
    }
    const found = [...orders.values()].find(
      (o) =>
        (checkoutKey && o.checkout_key === checkoutKey) ||
        (id && o.id === id) ||
        (orderNumber && o.order_number === orderNumber),
    );
    return Response.json(found || null);
  }

  if (u.hostname === 'api.xendit.co') {
    if (method === 'POST') {
      const p = JSON.parse(init.body);
      const id = 'ps-live' + String(sessions.size + 1).padStart(20, '0');
      const s = {
        ...p,
        payment_session_id: id,
        payment_link_url: 'https://checkout.xendit.co/sessions/' + id,
        status: 'ACTIVE',
      };
      sessions.set(id, s);
      return Response.json(s);
    }
    const id = u.pathname.split('/').at(-1);
    const existing = sessions.get(id);
    if (!existing) return Response.json({ error_code: 'NOT_FOUND' }, { status: 404 });
    return Response.json({ ...existing, status: 'COMPLETED' });
  }

  if (!['127.0.0.1', 'localhost'].includes(u.hostname)) {
    throw new Error('External traffic blocked: ' + u.href);
  }
  return original(input, init);
};
