import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

async function loadMigration(name) {
  const sql = await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8');
  return sql.replace('create extension if not exists pgcrypto;', '');
}

test('full store features + Xendit Live PostgreSQL migrations, RLS, vouchers, reviews, reader and atomic settlement', async (t) => {
  const db = new PGlite();
  const buyer = '00000000-0000-4000-8000-000000000001';
  const other = '00000000-0000-4000-8000-000000000002';
  const admin = '00000000-0000-4000-8000-000000000005';
  const addr = '00000000-0000-4000-8000-000000000003';

  const asUser = (id) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);

  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create role supabase_auth_admin;
      create schema auth;
      create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      create schema storage;
      create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects(id uuid primary key, bucket_id text);
      alter table storage.objects enable row level security;
      create publication supabase_realtime;
      grant usage on schema public, auth to anon, authenticated, service_role;
    `);

    for (const file of [
      '202609090001_fritzoria_core.sql',
      '202609090002_admin_books.sql',
      '202609090003_categories.sql',
      '202609100001_checkout.sql',
      '202609110001_qa_cod.sql',
      '20260911092022_simulation_orders.sql',
      '20260923111051_customer_sandbox_payments.sql',
      '20260924153316_support_chat.sql',
      '20260924154453_optimize_support_chat.sql',
      '20260924170011_harden_privileged_functions_and_rate_limits.sql',
      '20260927020150_optimize_store_rls_and_rate_limits.sql',
      '202612240001_store_features.sql',
      '202612240002_xendit_live_payments.sql',
      '202612240003_book_editorial_metadata.sql',
      '202612240004_xendit_live_consistency.sql',
      '202612250001_phase2_store_upgrades.sql',
      '202612250001_phase2_store_upgrades.sql',
    ]) {
      await db.exec(await loadMigration(file));
    }

    await db.exec(`grant all on all tables in schema public to service_role;
      grant all on all sequences in schema public to service_role;`);

    await db.query('insert into auth.users(id, email, raw_user_meta_data) values ($1,$2,$3),($4,$5,$6),($7,$8,$9)', [
      buyer, 'buyer@example.test', JSON.stringify({ name: 'Buyer Satu' }),
      other, 'other@example.test', JSON.stringify({ name: 'Buyer Dua' }),
      admin, 'admin@example.test', JSON.stringify({ name: 'Admin Toko' }),
    ]);
    await db.query("update public.profiles set role='admin' where id=$1", [admin]);
    await db.query(`insert into public.addresses(id,user_id,label,recipient_name,phone,city,province,postal_code,street,is_primary)
      values ($1,$2,'Rumah','Buyer Satu','081234567890','Jakarta','DKI Jakarta','12345','Jalan Uji Nomor 1',true)`, [addr, buyer]);
    await db.exec(`
      insert into public.categories(name) values ('Fiksi');
      insert into public.books(slug,title,author,category,language,cover_url,source_url,summary,physical_price,original_price,stock,ebook_price,reader_path)
      values
        ('buku-fisik','Buku Fisik','Penulis A','Fiksi','Indonesia','/cover.jpg','https://example.test','Ringkasan buku fisik uji untuk transaksi',100000,120000,5,60000,null),
        ('buku-digital','Buku Digital','Penulis B','Fiksi','Indonesia','/cover.jpg','https://example.test','Ringkasan buku digital dengan naskah privat',80000,80000,3,50000,'buku-digital/naskah.txt');
      insert into public.vouchers(code,percent,max_discount,min_subtotal,quota,active,description)
      values ('QUOTA1',20,40000,100000,1,true,'Diskon 20% kuota 1');
    `);

    await t.test('COD checkout applies server-side voucher, enforces quota, and restores quota on cancel', async () => {
      await db.exec('set role authenticated');
      await asUser(buyer);
      const key1 = '00000000-0000-4000-8000-000000000101';
      // 2 x 100,000 = 200,000; QUOTA1 20% = 40,000 -> after discount = 160,000 (<250k) -> shipping 18,000 -> total 178,000
      const num = (await db.query(
        'select public.create_cod_order($1,$2,$3::jsonb,$4,$5,$6,$7) as n',
        [key1, addr, JSON.stringify([{ slug: 'buku-fisik', format: 'fisik', qty: 2 }]), 'Reguler', '', 178000, 'quota1'],
      )).rows[0].n;
      const order = (await db.query('select * from public.orders where order_number=$1', [num])).rows[0];
      assert.equal(order.voucher_code, 'QUOTA1');
      assert.equal(order.discount, 40000);
      assert.equal(order.shipping, 18000);
      assert.equal(order.total, 178000);

      // Quota exhausted for second order
      const key2 = '00000000-0000-4000-8000-000000000102';
      await assert.rejects(
        db.query('select public.create_cod_order($1,$2,$3::jsonb,$4,$5,$6,$7)', [
          key2, addr, JSON.stringify([{ slug: 'buku-fisik', format: 'fisik', qty: 1 }]), 'Reguler', '', 98000, 'QUOTA1',
        ]),
        /Kuota voucher/,
      );

      // Cancel order restores stock AND voucher quota
      await db.query("select public.transition_order($1,'Menunggu pembayaran','Dibatalkan')", [num]);
      await db.exec('reset role');
      assert.equal((await db.query("select stock from public.books where slug='buku-fisik'")).rows[0].stock, 5);
      assert.equal((await db.query("select used_count from public.vouchers where code='QUOTA1'")).rows[0].used_count, 0);
    });

    await t.test('Xendit Live RPCs: service_role only, QRIS, atomic stock/voucher, sticky settlement, tracking & restock', async () => {
      await db.exec('set role authenticated');
      await asUser(buyer);
      const liveKey1 = '00000000-0000-4000-8000-000000000201';
      // Authenticated cannot call service_role payment RPCs
      await assert.rejects(
        db.query('select public.reserve_xendit_order($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9)', [
          liveKey1, buyer, addr, JSON.stringify([{ slug: 'buku-fisik', format: 'fisik', qty: 2 }]), 'Reguler', 'QRIS', '', 218000, null,
        ]),
        /permission denied/,
      );

      await db.exec('reset role; set role service_role');
      // Rejects e-book without reader_path
      await assert.rejects(
        db.query('select public.reserve_xendit_order($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9)', [
          liveKey1, buyer, null, JSON.stringify([{ slug: 'buku-fisik', format: 'ebook', qty: 1 }]), 'Reguler', 'QRIS', '', 60000, null,
        ]),
        /E-book belum tersedia/,
      );

      // Reserve physical order with QRIS + BACA10 (200k - 20k + 18k = 198k)
      const res1 = (await db.query(
        'select public.reserve_xendit_order($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9) as r',
        [liveKey1, buyer, addr, JSON.stringify([{ slug: 'buku-fisik', format: 'fisik', qty: 2 }]), 'Reguler', 'QRIS', 'Bungkus rapi', 198000, 'BACA10'],
      )).rows[0].r;
      assert.equal(res1.created, true);
      assert.equal(res1.order.total, 198000);
      assert.equal(res1.order.discount, 20000);
      assert.equal(res1.order.payment_channel, 'QRIS');
      assert.equal((await db.query("select stock from public.books where slug='buku-fisik'")).rows[0].stock, 3);

      // Idempotent retry returns same order without double-deducting stock
      const res1Retry = (await db.query(
        'select public.reserve_xendit_order($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9) as r',
        [liveKey1, buyer, addr, JSON.stringify([{ slug: 'buku-fisik', format: 'fisik', qty: 2 }]), 'Reguler', 'QRIS', 'Bungkus rapi', 198000, 'BACA10'],
      )).rows[0].r;
      assert.equal(res1Retry.created, false);
      assert.equal(res1Retry.order.id, res1.order.id);
      assert.equal((await db.query("select stock from public.books where slug='buku-fisik'")).rows[0].stock, 3);

      // Reconcile ACTIVE -> COMPLETED -> sticky against EXPIRED/ACTIVE
      const sessionId = 'ps-live1234567890123456789012';
      const active = (await db.query('select public.reconcile_xendit_order($1,$2,$3,$4,$5,$6) as r', [
        res1.order.id, buyer, sessionId, 'ACTIVE', 'https://checkout.xendit.co/sessions/live1', null,
      ])).rows[0].r;
      assert.equal(active.status, 'Menunggu pembayaran');

      const completed = (await db.query('select public.reconcile_xendit_order($1,$2,$3,$4,$5,$6) as r', [
        res1.order.id, buyer, sessionId, 'COMPLETED', 'https://checkout.xendit.co/sessions/live1', null,
      ])).rows[0].r;
      assert.equal(completed.status, 'Diproses');
      assert.ok(completed.paid_at);

      const staleExpired = (await db.query('select public.reconcile_xendit_order($1,$2,$3,$4,$5,$6) as r', [
        res1.order.id, buyer, sessionId, 'EXPIRED', 'https://checkout.xendit.co/sessions/live1', null,
      ])).rows[0].r;
      assert.equal(staleExpired.status, 'Diproses');
      assert.equal((await db.query("select stock from public.books where slug='buku-fisik'")).rows[0].stock, 3);

      // Admin ships with tracking number & courier via transition_order
      await db.exec('reset role; set role authenticated');
      await asUser(admin);
      await db.query("select public.transition_order($1,'Diproses','Dikirim','', 'JNE123456789', 'JNE Reguler')", [res1.order.order_number]);
      const shipped = (await db.query('select status, tracking_number, tracking_courier from public.orders where id=$1', [res1.order.id])).rows[0];
      assert.equal(shipped.status, 'Dikirim');
      assert.equal(shipped.tracking_number, 'JNE123456789');
      assert.equal(shipped.tracking_courier, 'JNE Reguler');

      // Expired live order restores stock once; late COMPLETED moves to Menunggu verifikasi (no oversell)
      await db.exec('reset role; set role service_role');
      const liveKey2 = '00000000-0000-4000-8000-000000000202';
      const res2 = (await db.query(
        'select public.reserve_xendit_order($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9) as r',
        [liveKey2, buyer, addr, JSON.stringify([{ slug: 'buku-fisik', format: 'fisik', qty: 2 }]), 'Reguler', 'DANA', '', 218000, null],
      )).rows[0].r;
      assert.equal((await db.query("select stock from public.books where slug='buku-fisik'")).rows[0].stock, 1);

      const session2 = 'ps-live2234567890123456789012';
      const exp = (await db.query('select public.reconcile_xendit_order($1,$2,$3,$4,$5,$6) as r', [
        res2.order.id, buyer, session2, 'EXPIRED', 'https://checkout.xendit.co/sessions/live2', null,
      ])).rows[0].r;
      assert.equal(exp.status, 'Pembayaran gagal');
      assert.equal(exp.stock_restored, true);
      assert.equal((await db.query("select stock from public.books where slug='buku-fisik'")).rows[0].stock, 3);

      const latePaid = (await db.query('select public.reconcile_xendit_order($1,$2,$3,$4,$5,$6) as r', [
        res2.order.id, buyer, session2, 'COMPLETED', 'https://checkout.xendit.co/sessions/live2', null,
      ])).rows[0].r;
      assert.equal(latePaid.status, 'Menunggu verifikasi');

      // Duplicate COMPLETED on Menunggu verifikasi is sticky and does not duplicate history
      const dupLate = (await db.query('select public.reconcile_xendit_order($1,$2,$3,$4,$5,$6) as r', [
        res2.order.id, buyer, session2, 'COMPLETED', 'https://checkout.xendit.co/sessions/live2', null,
      ])).rows[0].r;
      assert.equal(dupLate.status, 'Menunggu verifikasi');
      assert.equal(
        (await db.query("select count(*)::int as n from public.order_status_history where order_id=$1 and status='Menunggu verifikasi'", [res2.order.id])).rows[0].n,
        1,
      );

      // Admin approving Menunggu verifikasi -> Diproses re-deducts stock and resets stock_restored
      await db.exec('reset role; set role authenticated');
      await asUser(admin);
      await db.query("select public.transition_order($1,'Menunggu verifikasi','Diproses')", [res2.order.order_number]);
      await db.exec('reset role; set role service_role');
      assert.equal((await db.query("select stock from public.books where slug='buku-fisik'")).rows[0].stock, 1);
      assert.equal((await db.query('select stock_restored from public.orders where id=$1', [res2.order.id])).rows[0].stock_restored, false);

      // Readable e-book live order: 0 shipping, completes directly to Selesai
      const liveKey3 = '00000000-0000-4000-8000-000000000203';
      const res3 = (await db.query(
        'select public.reserve_xendit_order($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9) as r',
        [liveKey3, buyer, null, JSON.stringify([{ slug: 'buku-digital', format: 'ebook', qty: 1 }]), 'Reguler', 'QRIS', '', 50000, null],
      )).rows[0].r;
      assert.equal(res3.order.shipping, 0);
      assert.equal(res3.order.total, 50000);
      // Buyer self-cancel is blocked on active Xendit orders
      await db.exec('reset role; set role authenticated');
      await asUser(buyer);
      await assert.rejects(
        db.query("select public.transition_order($1,'Menunggu pembayaran','Dibatalkan')", [res3.order.order_number]),
        /tidak dapat dibatalkan sendiri/,
      );
      await db.exec('reset role; set role service_role');
      const digitalDone = (await db.query('select public.reconcile_xendit_order($1,$2,$3,$4,$5,$6) as r', [
        res3.order.id, buyer, 'ps-live3234567890123456789012', 'COMPLETED', 'https://checkout.xendit.co/sessions/live3', null,
      ])).rows[0].r;
      assert.equal(digitalDone.status, 'Selesai');

      // Digital order with restored stock/voucher never jumps straight to Selesai on late COMPLETED
      const liveKey4 = '00000000-0000-4000-8000-000000000204';
      const res4 = (await db.query(
        'select public.reserve_xendit_order($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9) as r',
        [liveKey4, buyer, null, JSON.stringify([{ slug: 'buku-digital', format: 'ebook', qty: 1 }]), 'Reguler', 'QRIS', '', 50000, null],
      )).rows[0].r;
      const session4 = 'ps-live4234567890123456789012';
      await db.query('select public.reconcile_xendit_order($1,$2,$3,$4,$5,$6)', [
        res4.order.id, buyer, session4, 'EXPIRED', 'https://checkout.xendit.co/sessions/live4', null,
      ]);
      const lateDigital = (await db.query('select public.reconcile_xendit_order($1,$2,$3,$4,$5,$6) as r', [
        res4.order.id, buyer, session4, 'COMPLETED', 'https://checkout.xendit.co/sessions/live4', null,
      ])).rows[0].r;
      assert.equal(lateDigital.status, 'Menunggu verifikasi');
    });

    await t.test('verified reviews RLS, reader_states isolation, store_settings & newsletter privacy', async () => {
      await db.exec('reset role');
      const bookId = (await db.query("select id from public.books where slug='buku-fisik'")).rows[0].id;

      // Other user never bought buku-fisik -> cannot insert review
      await db.exec('set role authenticated');
      await asUser(other);
      await assert.rejects(
        db.query('insert into public.reviews(user_id,book_id,rating,body,reviewer_name) values ($1,$2,5,$3,$4)', [
          other, bookId, 'Ulasan palsu tanpa pembelian', 'Buyer Dua',
        ]),
        /row-level security/,
      );

      // Buyer has paid Xendit order for buku-fisik -> can insert review
      await asUser(buyer);
      await db.query('insert into public.reviews(user_id,book_id,rating,body,reviewer_name) values ($1,$2,5,$3,$4)', [
        buyer, bookId, 'Buku sangat bagus dan pengiriman cepat.', 'Buyer Satu',
      ]);
      assert.equal((await db.query('select count(*)::int as n from public.reviews')).rows[0].n, 1);

      // Admin hides review; buyer cannot un-hide it
      await asUser(admin);
      await db.query('update public.reviews set hidden=true where user_id=$1 and book_id=$2', [buyer, bookId]);
      await asUser(buyer);
      const upd = await db.query('update public.reviews set hidden=false where user_id=$1 and book_id=$2 returning id', [buyer, bookId]);
      assert.equal(upd.rows.length, 0);

      // Reader states isolated per user (supports free classic slug)
      await db.query("insert into public.reader_states(user_id,book_slug,page,bookmarks) values ($1,'pride-and-prejudice',12,array[3,12])", [buyer]);
      assert.equal((await db.query('select page from public.reader_states')).rows[0].page, 12);
      await asUser(other);
      assert.equal((await db.query('select * from public.reader_states')).rows.length, 0);

      // Store settings: customer read-only (RLS update affects 0 rows), admin writable
      assert.equal((await db.query("select value from public.store_settings where key='home_banner'")).rows.length, 1);
      const blockedBanner = await db.query("update public.store_settings set value='Hacked' where key='home_banner' returning key");
      assert.equal(blockedBanner.rows.length, 0);
      assert.notEqual((await db.query("select value from public.store_settings where key='home_banner'")).rows[0].value, 'Hacked');
      await asUser(admin);
      await db.query("update public.store_settings set value='Rak buku pilihan terbaik.' where key='home_banner'");
      assert.equal((await db.query("select value from public.store_settings where key='home_banner'")).rows[0].value, 'Rak buku pilihan terbaik.');
      await db.query("insert into public.store_settings(key, value) values ('contact_whatsapp', '6285349851329'), ('social_tiktok', 'https://www.tiktok.com/@fritzoria')");
      assert.equal((await db.query("select value from public.store_settings where key='contact_whatsapp'")).rows[0].value, '6285349851329');
      await db.query("delete from public.store_settings where key='social_tiktok'");
      assert.equal((await db.query("select value from public.store_settings where key='social_tiktok'")).rows.length, 0);

      // Newsletter: anon can insert, cannot select; admin can select
      await db.exec('reset role; set role anon');
      await db.query("insert into public.newsletter_subscribers(email) values ('pembaca@example.test')");
      await assert.rejects(db.query('select * from public.newsletter_subscribers'), /permission denied/);
      await db.exec('reset role; set role authenticated');
      await asUser(admin);
      assert.equal((await db.query('select count(*)::int as n from public.newsletter_subscribers')).rows[0].n, 1);
    });

    await t.test('book editorial metadata columns (moods, first_page_excerpt) enforce constraints and persist via RLS', async () => {
      await db.exec('reset role; set role authenticated');
      await asUser(admin);
      const excerpt = {
        chapterLabel: 'Bab 1 — Pembuka',
        pages: ['Halaman pertama cuplikan buku fisik yang tersimpan langsung di Supabase.'],
      };
      await db.query(
        "update public.books set moods = $1, first_page_excerpt = $2::jsonb where slug = 'buku-fisik'",
        [['reflektif', 'malam-hujan'], JSON.stringify(excerpt)],
      );
      await db.exec('reset role; set role anon');
      const row = (await db.query("select moods, first_page_excerpt from public.books where slug = 'buku-fisik'")).rows[0];
      assert.deepEqual(row.moods, ['reflektif', 'malam-hujan']);
      assert.equal(row.first_page_excerpt.chapterLabel, 'Bab 1 — Pembuka');

      // Invalid mood rejected by DB constraint
      await db.exec('reset role; set role authenticated');
      await asUser(admin);
      await assert.rejects(
        db.query("update public.books set moods = array['mood-palsu']::text[] where slug = 'buku-fisik'"),
        /books_moods_valid/,
      );
    });

    await t.test('Phase 2 migration enforces books.readable projection, reader_path lockdown, em-dash backfill, reader notes, and book_waitlist RLS', async () => {
      // 1. Re-running migration backfills legacy em dashes in first_page_excerpt
      await db.exec('reset role');
      await db.exec(await loadMigration('202612250001_phase2_store_upgrades.sql'));
      const cleanedExcerpt = (await db.query("select first_page_excerpt from public.books where slug = 'buku-fisik'")).rows[0].first_page_excerpt;
      assert.equal(cleanedExcerpt.chapterLabel, 'Bab 1: Pembuka');

      // 2. Column-level SELECT lockdown: anon and authenticated cannot read reader_path, but read readable
      await db.exec('set role anon');
      await assert.rejects(
        db.query("select reader_path from public.books where slug = 'buku-digital'"),
        /permission denied/,
      );
      const anonRow = (await db.query("select slug, readable from public.books where slug in ('buku-fisik', 'buku-digital') order by slug")).rows;
      assert.deepEqual(anonRow, [
        { slug: 'buku-digital', readable: true },
        { slug: 'buku-fisik', readable: false },
      ]);

      await db.exec('reset role; set role authenticated');
      await asUser(admin);
      await assert.rejects(
        db.query("select reader_path from public.books where slug = 'buku-digital'"),
        /permission denied/,
      );
      // Admin can still write reader_path and receive computed readable = true in RETURNING
      const updated = (await db.query(
        "update public.books set reader_path = 'buku-fisik/naskah.txt' where slug = 'buku-fisik' returning slug, readable",
      )).rows[0];
      assert.deepEqual(updated, { slug: 'buku-fisik', readable: true });
      await db.query("update public.books set reader_path = null where slug = 'buku-fisik'");

      await db.exec('reset role; set role service_role');
      assert.equal(
        (await db.query("select reader_path from public.books where slug = 'buku-digital'")).rows[0].reader_path,
        'buku-digital/naskah.txt',
      );

      // 3. reader_states supports validated notes jsonb and total_pages with per-user RLS
      await db.exec('reset role; set role authenticated');
      await asUser(buyer);
      const validNotes = [
        {
          id: 'note-1',
          page: 12,
          chapter: 'Bab 3',
          quote: 'Kutipan penting.',
          body: 'Catatan pembaca untuk halaman 12.',
          createdAt: '2026-12-25T00:00:00Z',
        },
      ];
      await db.query(
        "update public.reader_states set notes = $1::jsonb, total_pages = 321 where user_id = $2 and book_slug = 'pride-and-prejudice'",
        [JSON.stringify(validNotes), buyer],
      );
      const savedState = (await db.query("select notes, total_pages from public.reader_states where book_slug = 'pride-and-prejudice'")).rows[0];
      assert.equal(savedState.total_pages, 321);
      assert.equal(savedState.notes.length, 1);
      assert.equal(savedState.notes[0].body, 'Catatan pembaca untuk halaman 12.');

      await assert.rejects(
        db.query(
          "update public.reader_states set notes = $1::jsonb where user_id = $2 and book_slug = 'pride-and-prejudice'",
          [JSON.stringify([{ id: 'bad', page: -1, chapter: '', body: '' }]), buyer],
        ),
        /Format catatan baca tidak valid/,
      );
      await assert.rejects(
        db.query("update public.reader_states set total_pages = 0 where user_id = $1 and book_slug = 'pride-and-prejudice'", [buyer]),
        /reader_states_total_pages_valid/,
      );

      // 4. book_waitlist: service_role inserts + unique email/slug; anon/customer blocked; admin reads/deletes
      await db.exec('reset role; set role anon');
      await assert.rejects(
        db.query("insert into public.book_waitlist(email, book_slug) values ('tamu@example.test', 'buku-fisik')"),
        /permission denied/,
      );
      await db.exec('reset role; set role service_role');
      await db.query("insert into public.book_waitlist(email, book_slug) values ('tamu@example.test', 'buku-fisik')");
      await assert.rejects(
        db.query("insert into public.book_waitlist(email, book_slug) values ('tamu@example.test', 'buku-fisik')"),
        /duplicate key/,
      );
      await db.exec('reset role; set role authenticated');
      await asUser(buyer);
      assert.equal((await db.query('select * from public.book_waitlist')).rows.length, 0);
      await asUser(admin);
      assert.equal((await db.query('select * from public.book_waitlist')).rows.length, 1);
      await db.query("delete from public.book_waitlist where email = 'tamu@example.test'");
      assert.equal((await db.query('select * from public.book_waitlist')).rows.length, 0);
    });
  } finally {
    await db.close();
  }
});
