-- Store features: order tracking, server-side vouchers, store settings,
-- newsletter subscriptions, verified reviews, cross-device reader progress,
-- private e-book manuscript storage, and unified order transitions.
begin;

-- 1. Order tracking, paid timestamp, and atomic stock-restoration guard.
alter table public.orders
  add column if not exists tracking_number text not null default '',
  add column if not exists tracking_courier text not null default '',
  add column if not exists paid_at timestamptz,
  add column if not exists stock_restored boolean not null default false;

update public.orders
set stock_restored = true
where status in ('Dibatalkan', 'Dikembalikan')
  and not stock_restored;

-- 2. Server-side vouchers managed by admins and validated atomically at checkout.
create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{3,20}$'),
  percent integer not null check (percent between 1 and 100),
  max_discount integer not null check (max_discount >= 1 and max_discount <= 10000000),
  min_subtotal integer not null default 0 check (min_subtotal >= 0 and min_subtotal <= 100000000),
  quota integer check (quota is null or quota > 0),
  used_count integer not null default 0 check (used_count >= 0),
  active boolean not null default true,
  description text not null default '' check (char_length(description) <= 300),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.vouchers (code, percent, max_discount, min_subtotal, quota, active, description)
values
  ('BACA10', 10, 30000, 150000, null, true, 'Hemat 10%, maksimal Rp30.000. Minimum belanja Rp150.000.'),
  ('FRITZORIA15', 15, 50000, 300000, null, true, 'Hemat 15%, maksimal Rp50.000. Minimum belanja Rp300.000.')
on conflict (code) do nothing;

alter table public.vouchers enable row level security;

drop policy if exists vouchers_select_anon on public.vouchers;
drop policy if exists vouchers_select_authenticated on public.vouchers;
drop policy if exists vouchers_insert_admin on public.vouchers;
drop policy if exists vouchers_update_admin on public.vouchers;
drop policy if exists vouchers_delete_admin on public.vouchers;

create policy vouchers_select_anon on public.vouchers
  for select to anon
  using (active and (expires_at is null or expires_at > now()) and (quota is null or used_count < quota));

create policy vouchers_select_authenticated on public.vouchers
  for select to authenticated
  using (
    (active and (expires_at is null or expires_at > now()) and (quota is null or used_count < quota))
    or (select public.is_admin())
  );

create policy vouchers_insert_admin on public.vouchers
  for insert to authenticated
  with check ((select public.is_admin()));

create policy vouchers_update_admin on public.vouchers
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy vouchers_delete_admin on public.vouchers
  for delete to authenticated
  using ((select public.is_admin()));

revoke all on public.vouchers from public, anon, authenticated;
grant select on public.vouchers to anon, authenticated;
grant insert, update, delete on public.vouchers to authenticated;
grant all on public.vouchers to service_role;

-- 3. Storefront settings (e.g. homepage banner) persisted across devices.
create table if not exists public.store_settings (
  key text primary key check (key ~ '^[a-z0-9_]{1,64}$'),
  value text not null check (char_length(value) between 1 and 500),
  updated_at timestamptz not null default now()
);

insert into public.store_settings (key, value)
values ('home_banner', 'Buku yang tepat, untuk setiap babak hidup.')
on conflict (key) do nothing;

alter table public.store_settings enable row level security;

drop policy if exists store_settings_select on public.store_settings;
drop policy if exists store_settings_insert_admin on public.store_settings;
drop policy if exists store_settings_update_admin on public.store_settings;
drop policy if exists store_settings_delete_admin on public.store_settings;

create policy store_settings_select on public.store_settings
  for select to anon, authenticated
  using (true);

create policy store_settings_insert_admin on public.store_settings
  for insert to authenticated
  with check ((select public.is_admin()));

create policy store_settings_update_admin on public.store_settings
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy store_settings_delete_admin on public.store_settings
  for delete to authenticated
  using ((select public.is_admin()));

revoke all on public.store_settings from public, anon, authenticated;
grant select on public.store_settings to anon, authenticated;
grant insert, update, delete on public.store_settings to authenticated;
grant all on public.store_settings to service_role;

-- 4. Newsletter subscribers (insert-only for visitors, readable only by admins).
create table if not exists public.newsletter_subscribers (
  email text primary key check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  created_at timestamptz not null default now()
);

alter table public.newsletter_subscribers enable row level security;

drop policy if exists newsletter_insert_public on public.newsletter_subscribers;
drop policy if exists newsletter_select_admin on public.newsletter_subscribers;
drop policy if exists newsletter_delete_admin on public.newsletter_subscribers;

create policy newsletter_insert_public on public.newsletter_subscribers
  for insert to anon, authenticated
  with check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254);

create policy newsletter_select_admin on public.newsletter_subscribers
  for select to authenticated
  using ((select public.is_admin()));

create policy newsletter_delete_admin on public.newsletter_subscribers
  for delete to authenticated
  using ((select public.is_admin()));

revoke all on public.newsletter_subscribers from public, anon, authenticated;
grant insert on public.newsletter_subscribers to anon, authenticated;
grant select, delete on public.newsletter_subscribers to authenticated;
grant all on public.newsletter_subscribers to service_role;

-- 5. Verified book reviews: store display name snapshot & enforce verified buyer RLS.
alter table public.reviews
  add column if not exists reviewer_name text not null default '',
  add column if not exists updated_at timestamptz not null default now();

drop policy if exists reviews_insert on public.reviews;
drop policy if exists reviews_update on public.reviews;

create policy reviews_insert on public.reviews
  for insert to authenticated
  with check (
    (select public.is_admin())
    or (
      user_id = (select auth.uid())
      and not hidden
      and char_length(trim(body)) between 10 and 1500
      and exists (
        select 1
        from public.orders o
        join public.order_items oi on oi.order_id = o.id
        where o.user_id = (select auth.uid())
          and oi.book_id = reviews.book_id
          and (
            (o.payment_method = 'COD' and o.status in ('Selesai', 'Retur diajukan'))
            or (o.payment_method <> 'COD' and o.status in ('Diproses', 'Dikirim', 'Selesai', 'Retur diajukan'))
          )
      )
    )
  );

create policy reviews_update on public.reviews
  for update to authenticated
  using ((user_id = (select auth.uid()) and not hidden) or (select public.is_admin()))
  with check ((user_id = (select auth.uid()) and not hidden) or (select public.is_admin()));

grant insert(user_id, book_id, rating, body, reviewer_name) on public.reviews to authenticated;
grant update(rating, body, reviewer_name, hidden, updated_at) on public.reviews to authenticated;
grant delete on public.reviews to authenticated;

-- 6. Cross-device reader progress & bookmarks (supports catalog books and free classics).
create table if not exists public.reader_states (
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_slug text not null check (book_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(book_slug) <= 200),
  page integer not null default 0 check (page between 0 and 100000),
  bookmarks integer[] not null default '{}' check (coalesce(array_length(bookmarks, 1), 0) <= 500),
  updated_at timestamptz not null default now(),
  primary key (user_id, book_slug)
);

alter table public.reader_states enable row level security;

drop policy if exists reader_states_owner on public.reader_states;
create policy reader_states_owner on public.reader_states
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.reader_states from public, anon, authenticated;
grant select, insert, update, delete on public.reader_states to authenticated;
grant all on public.reader_states to service_role;

-- 7. Private storage bucket for e-book manuscripts (.txt only, max 10 MB, admin-managed).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ebook-manuscripts', 'ebook-manuscripts', false, 10485760, array['text/plain'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins manage ebook manuscripts" on storage.objects;
create policy "Admins manage ebook manuscripts" on storage.objects
  for all to authenticated
  using (bucket_id = 'ebook-manuscripts' and (select public.is_admin()))
  with check (bucket_id = 'ebook-manuscripts' and (select public.is_admin()));

-- 8. Upgrade create_cod_order with server-side voucher validation (backwards-compatible default).
drop function if exists public.create_cod_order(uuid, uuid, jsonb, text, text, integer);

create or replace function public.create_cod_order(
  p_key uuid,
  p_address uuid,
  p_lines jsonb,
  p_courier text,
  p_note text,
  p_expected_total integer,
  p_voucher_code text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_address public.addresses%rowtype;
  v_book public.books%rowtype;
  v_voucher public.vouchers%rowtype;
  v_voucher_code text := nullif(upper(trim(coalesce(p_voucher_code, ''))), '');
  v_line jsonb;
  v_order uuid;
  v_number text;
  v_subtotal bigint := 0;
  v_discount integer := 0;
  v_shipping integer;
  v_qty integer;
begin
  if v_user is null then raise exception 'Masuk terlebih dahulu.'; end if;
  if p_key is null then raise exception 'Kunci checkout wajib tersedia.'; end if;
  -- Serialize retries by user/key before checking an existing committed result.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text || p_key::text, 0));
  select order_number into v_number from public.orders where user_id = v_user and checkout_key = p_key;
  if found then return v_number; end if;
  if p_courier is null or p_courier not in ('Reguler', 'Ekspres') or p_note is null or length(p_note) > 300 then
    raise exception 'Pengiriman atau catatan tidak valid.';
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' then raise exception 'Keranjang tidak valid.'; end if;
  if jsonb_array_length(p_lines) not between 1 and 100 then raise exception 'Keranjang harus berisi 1–100 judul.'; end if;
  if exists(select 1 from jsonb_array_elements(p_lines) l group by l->>'slug' having count(*) > 1) then
    raise exception 'Buku duplikat dalam keranjang.';
  end if;
  select * into v_address from public.addresses where id = p_address and user_id = v_user;
  if not found then raise exception 'Alamat belum tersimpan di akun. Muat ulang alamat lalu coba lagi.'; end if;
  -- Stable locking order avoids deadlocks between carts containing the same books.
  for v_line in select value from jsonb_array_elements(p_lines) order by value->>'slug' loop
    if (v_line->>'format') is distinct from 'fisik' or coalesce(v_line->>'qty', '') !~ '^[1-9][0-9]{0,2}$' then
      raise exception 'COD hanya untuk buku fisik dengan jumlah 1–999.';
    end if;
    v_qty := (v_line->>'qty')::integer;
    select * into v_book from public.books where slug = v_line->>'slug' for update;
    if not found then raise exception 'Buku tidak ditemukan.'; end if;
    if v_book.hidden or v_book.preorder then raise exception 'Buku tidak tersedia untuk checkout COD: %', v_book.title; end if;
    if v_book.stock < v_qty then raise exception 'Stok tidak cukup: %', v_book.title; end if;
    v_subtotal := v_subtotal + v_book.physical_price::bigint * v_qty;
  end loop;

  if v_voucher_code is not null then
    select * into v_voucher from public.vouchers where code = v_voucher_code for update;
    if not found or not v_voucher.active then
      raise exception 'Kode voucher tidak valid atau sedang nonaktif.';
    end if;
    if v_voucher.expires_at is not null and v_voucher.expires_at <= now() then
      raise exception 'Voucher % sudah kedaluwarsa.', v_voucher_code;
    end if;
    if v_voucher.quota is not null and v_voucher.used_count >= v_voucher.quota then
      raise exception 'Kuota voucher % sudah habis.', v_voucher_code;
    end if;
    if v_subtotal < v_voucher.min_subtotal then
      raise exception 'Minimum belanja untuk voucher % belum terpenuhi.', v_voucher_code;
    end if;
    v_discount := least(v_voucher.max_discount, ((v_subtotal * v_voucher.percent) / 100)::integer);
    update public.vouchers set used_count = used_count + 1, updated_at = now() where id = v_voucher.id;
  end if;

  v_shipping := case when (v_subtotal - v_discount) >= 250000 then 0 when p_courier = 'Ekspres' then 30000 else 18000 end;
  if v_subtotal - v_discount + v_shipping > 2147483647 then raise exception 'Total pesanan terlalu besar.'; end if;
  if p_expected_total is null or p_expected_total <> (v_subtotal - v_discount + v_shipping) then
    raise exception 'Harga buku berubah. Muat ulang keranjang dan periksa total terbaru.';
  end if;

  insert into public.orders(
    user_id, checkout_key, address_snapshot, subtotal, discount, shipping, total,
    voucher_code, courier, payment_method, customer_note, status
  )
  values (
    v_user, p_key, to_jsonb(v_address), v_subtotal, v_discount, v_shipping,
    v_subtotal - v_discount + v_shipping, v_voucher_code, p_courier, 'COD', p_note,
    'Menunggu pembayaran'
  )
  returning id, order_number into v_order, v_number;

  for v_line in select value from jsonb_array_elements(p_lines) loop
    select * into v_book from public.books where slug = v_line->>'slug';
    v_qty := (v_line->>'qty')::integer;
    insert into public.order_items(order_id, book_id, slug, title, author, cover_url, format, quantity, unit_price)
    values(v_order, v_book.id, v_book.slug, v_book.title, v_book.author, v_book.cover_url, 'fisik', v_qty, v_book.physical_price);
    update public.books set stock = stock - v_qty where id = v_book.id;
  end loop;

  insert into public.order_status_history(order_id, status, changed_by)
  values(v_order, 'Menunggu pembayaran', v_user);

  return v_number;
end;
$$;

revoke all on function public.create_cod_order(uuid, uuid, jsonb, text, text, integer, text) from public, anon;
grant execute on function public.create_cod_order(uuid, uuid, jsonb, text, text, integer, text) to authenticated;

-- 9. Unified order state transitions (COD + Xendit online orders, tracking numbers, atomic restock).
create or replace function public.transition_order(
  p_number text,
  p_expected public.order_status,
  p_status public.order_status,
  p_reason text default '',
  p_tracking_number text default null,
  p_tracking_courier text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_admin boolean := public.is_admin();
  v_order public.orders%rowtype;
  v_item record;
  v_allowed boolean := false;
  v_tracking text := trim(coalesce(p_tracking_number, ''));
  v_courier_name text := trim(coalesce(p_tracking_courier, ''));
  v_is_cod boolean;
begin
  if v_user is null then raise exception 'Masuk terlebih dahulu.'; end if;
  select * into v_order from public.orders where order_number = p_number for update;
  if not found or (not v_admin and v_order.user_id <> v_user) then
    raise exception 'Pesanan tidak ditemukan atau akses ditolak.';
  end if;
  if p_status is null or p_expected is null then raise exception 'Status wajib diisi.'; end if;
  if char_length(v_tracking) > 80 or char_length(v_courier_name) > 80 then
    raise exception 'Nomor resi atau nama ekspedisi terlalu panjang.';
  end if;

  -- Idempotent duplicate requests by the same actor return cleanly.
  if v_order.status = p_status and exists (
    select 1 from public.order_status_history
    where order_id = v_order.id and status = p_status and changed_by = v_user
  ) then
    if v_admin and p_status = 'Dikirim' and (v_tracking <> '' or v_courier_name <> '') then
      update public.orders
      set tracking_number = case when v_tracking <> '' then v_tracking else tracking_number end,
          tracking_courier = case when v_courier_name <> '' then v_courier_name else tracking_courier end,
          updated_at = now()
      where id = v_order.id;
    end if;
    return;
  end if;

  if v_order.status <> p_expected then
    raise exception 'Status sudah berubah. Muat ulang pesanan.';
  end if;

  v_is_cod := v_order.payment_method = 'COD';

  if v_admin then
    if v_is_cod then
      v_allowed := (v_order.status = 'Menunggu pembayaran' and p_status in ('Diproses', 'Dibatalkan'))
        or (v_order.status = 'Diproses' and p_status in ('Dikirim', 'Dibatalkan'))
        or (v_order.status = 'Dikirim' and p_status = 'Selesai')
        or (v_order.status = 'Retur diajukan' and p_status in ('Dikembalikan', 'Selesai'));
    else
      -- Online Xendit orders only enter Diproses via verified payment reconciliation
      -- or explicit admin verification after late settlement ('Menunggu verifikasi').
      v_allowed := (v_order.status = 'Menunggu pembayaran' and p_status = 'Dibatalkan')
        or (v_order.status = 'Menunggu verifikasi' and p_status in ('Diproses', 'Dibatalkan'))
        or (v_order.status = 'Diproses' and p_status in ('Dikirim', 'Dibatalkan'))
        or (v_order.status = 'Dikirim' and p_status = 'Selesai')
        or (v_order.status = 'Retur diajukan' and p_status in ('Dikembalikan', 'Selesai'));
    end if;
  end if;

  if v_order.user_id = v_user then
    v_allowed := v_allowed
      or (v_order.status = 'Menunggu pembayaran' and p_status = 'Dibatalkan')
      or (v_order.status = 'Dikirim' and p_status = 'Selesai')
      or (v_order.status = 'Selesai' and p_status = 'Retur diajukan');
  end if;

  if not v_allowed then
    raise exception 'Perubahan status tidak diizinkan.';
  end if;

  if p_status = 'Retur diajukan' and (p_reason is null or length(trim(p_reason)) not between 10 and 1000) then
    raise exception 'Alasan retur harus 10–1000 karakter.';
  end if;

  if p_status in ('Dibatalkan', 'Dikembalikan') and not v_order.stock_restored then
    for v_item in
      select book_id, quantity from public.order_items
      where order_id = v_order.id and format = 'fisik' and book_id is not null
      order by slug
    loop
      update public.books set stock = stock + v_item.quantity where id = v_item.book_id;
    end loop;

    if p_status = 'Dibatalkan' and v_order.voucher_code is not null then
      update public.vouchers
      set used_count = greatest(0, used_count - 1), updated_at = now()
      where code = v_order.voucher_code;
    end if;
  end if;

  update public.orders
  set status = p_status,
      updated_at = now(),
      paid_at = case
        when v_is_cod and p_status = 'Selesai' and paid_at is null then now()
        else paid_at
      end,
      stock_restored = stock_restored or (p_status in ('Dibatalkan', 'Dikembalikan')),
      return_reason = case when p_status = 'Retur diajukan' then trim(p_reason) else return_reason end,
      tracking_number = case when v_admin and p_status = 'Dikirim' and v_tracking <> '' then v_tracking else tracking_number end,
      tracking_courier = case when v_admin and p_status = 'Dikirim' and v_courier_name <> '' then v_courier_name else tracking_courier end
  where id = v_order.id;

  insert into public.order_status_history(order_id, status, changed_by)
  values(v_order.id, p_status, v_user);
end;
$$;

revoke all on function public.transition_order(text, public.order_status, public.order_status, text, text, text) from public, anon;
grant execute on function public.transition_order(text, public.order_status, public.order_status, text, text, text) to authenticated;

-- Keep transition_cod_order backwards compatible and aligned with stock_restored.
create or replace function public.transition_cod_order(
  p_number text,
  p_expected public.order_status,
  p_status public.order_status,
  p_reason text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_method text;
begin
  select payment_method into v_method from public.orders where order_number = p_number;
  if found and v_method <> 'COD' then
    raise exception 'Pesanan ini bukan COD.';
  end if;
  perform public.transition_order(p_number, p_expected, p_status, p_reason, null, null);
end;
$$;

revoke all on function public.transition_cod_order(text, public.order_status, public.order_status, text) from public, anon;
grant execute on function public.transition_cod_order(text, public.order_status, public.order_status, text) to authenticated;

commit;
