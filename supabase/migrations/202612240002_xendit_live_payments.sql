-- Production Xendit Live payment integration on real orders.
-- Runs cleanly alongside sandbox tables without touching simulation_orders.
begin;

alter table public.orders
  add column if not exists payment_provider text,
  add column if not exists payment_channel text,
  add column if not exists payment_session_id text,
  add column if not exists payment_url text,
  add column if not exists payment_expires_at timestamptz,
  add column if not exists payment_verified_at timestamptz,
  add column if not exists payment_setup_error text not null default '';

create unique index if not exists orders_payment_session_id_uidx
  on public.orders(payment_session_id)
  where payment_session_id is not null;

-- Store verified webhook/reconciliation events in the private schema
-- so they are never exposed through the public Data API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists private.payment_events (
  session_id text not null,
  status text not null check (status in ('ACTIVE', 'COMPLETED', 'EXPIRED', 'CANCELED')),
  received_at timestamptz not null default now(),
  primary key (session_id, status)
);

revoke all on private.payment_events from public, anon, authenticated;
grant all on private.payment_events to service_role;

-- Atomically reserve real inventory, validate prices/vouchers, and create a real order
-- awaiting Xendit Live payment. Callable only by server routes using service_role.
create or replace function public.reserve_xendit_order(
  p_key uuid,
  p_user uuid,
  p_address uuid,
  p_lines jsonb,
  p_courier text,
  p_channel text,
  p_note text,
  p_expected_total integer,
  p_voucher_code text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_existing public.orders%rowtype;
  v_address public.addresses%rowtype;
  v_book public.books%rowtype;
  v_voucher public.vouchers%rowtype;
  v_voucher_code text := nullif(upper(trim(coalesce(p_voucher_code, ''))), '');
  v_line jsonb;
  v_order public.orders%rowtype;
  v_subtotal bigint := 0;
  v_discount integer := 0;
  v_shipping integer := 0;
  v_has_physical boolean := false;
  v_qty integer;
  v_format text;
  v_unit_price integer;
  v_items jsonb := '[]'::jsonb;
  v_allowed_channels text[] := array[
    'QRIS',
    'BCA_VIRTUAL_ACCOUNT', 'BNI_VIRTUAL_ACCOUNT', 'BRI_VIRTUAL_ACCOUNT',
    'MANDIRI_VIRTUAL_ACCOUNT', 'PERMATA_VIRTUAL_ACCOUNT', 'CIMB_VIRTUAL_ACCOUNT',
    'BSI_VIRTUAL_ACCOUNT',
    'DANA', 'OVO', 'SHOPEEPAY', 'LINKAJA', 'ASTRAPAY', 'GOPAY'
  ];
begin
  if p_user is null or p_key is null then
    raise exception 'Kunci transaksi dan akun wajib tersedia.';
  end if;
  if p_channel is null or not (p_channel = any(v_allowed_channels)) then
    raise exception 'Channel pembayaran tidak valid.';
  end if;
  if p_courier is null or p_courier not in ('Reguler', 'Ekspres') or p_note is null or length(p_note) > 300 then
    raise exception 'Pengiriman atau catatan tidak valid.';
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 1 and 50 then
    raise exception 'Keranjang harus berisi 1–50 item.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_lines) l
    group by l->>'slug', l->>'format'
    having count(*) > 1
  ) then
    raise exception 'Item duplikat dalam keranjang.';
  end if;

  -- Serialize per user/key retries.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':xendit:' || p_key::text, 0));

  select * into v_existing from public.orders where user_id = p_user and checkout_key = p_key;
  if found then
    return jsonb_build_object('created', false, 'order', to_jsonb(v_existing));
  end if;

  if (
    select count(*) from public.orders
    where user_id = p_user
      and payment_provider = 'xendit'
      and created_at > now() - interval '1 hour'
  ) >= 20 then
    raise exception 'Batas 20 transaksi pembayaran online per jam telah tercapai.';
  end if;

  -- Validate and lock catalog items in deterministic slug order to prevent deadlocks.
  for v_line in
    select value from jsonb_array_elements(p_lines)
    order by value->>'slug', value->>'format'
  loop
    v_format := v_line->>'format';
    if v_format not in ('fisik', 'ebook') or coalesce(v_line->>'qty', '') !~ '^[1-9][0-9]{0,1}$' then
      raise exception 'Item keranjang tidak valid.';
    end if;
    v_qty := (v_line->>'qty')::integer;
    if v_format = 'ebook' and v_qty <> 1 then
      raise exception 'E-book hanya dapat dibeli satu salinan per pesanan.';
    end if;

    select * into v_book from public.books where slug = v_line->>'slug' for update;
    if not found or v_book.hidden or v_book.preorder then
      raise exception 'Buku tidak tersedia: %', coalesce(v_book.title, v_line->>'slug');
    end if;

    if v_format = 'fisik' then
      v_has_physical := true;
      if v_book.stock < v_qty then
        raise exception 'Stok tidak cukup: %', v_book.title;
      end if;
      v_unit_price := v_book.physical_price;
    else
      if v_book.ebook_price is null or v_book.reader_path is null or trim(v_book.reader_path) = '' then
        raise exception 'E-book belum tersedia untuk dibeli: %', v_book.title;
      end if;
      v_unit_price := v_book.ebook_price;
    end if;

    v_subtotal := v_subtotal + v_unit_price::bigint * v_qty;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'book_id', v_book.id,
      'slug', v_book.slug,
      'title', v_book.title,
      'author', v_book.author,
      'cover_url', v_book.cover_url,
      'format', v_format,
      'quantity', v_qty,
      'unit_price', v_unit_price
    ));
  end loop;

  if v_has_physical then
    if p_address is null then
      raise exception 'Pilih alamat pengiriman untuk buku fisik.';
    end if;
    select * into v_address from public.addresses where id = p_address and user_id = p_user;
    if not found then
      raise exception 'Alamat belum tersimpan di akun. Muat ulang alamat lalu coba lagi.';
    end if;
  elsif p_address is not null then
    select * into v_address from public.addresses where id = p_address and user_id = p_user;
  end if;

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

  v_shipping := case
    when not v_has_physical then 0
    when (v_subtotal - v_discount) >= 250000 then 0
    when p_courier = 'Ekspres' then 30000
    else 18000
  end;

  if (v_subtotal - v_discount + v_shipping) < 1000 then
    raise exception 'Minimum pembayaran online adalah Rp1.000.';
  end if;
  if (v_subtotal - v_discount + v_shipping) > 50000000 then
    raise exception 'Nominal transaksi melebihi batas maksimum Rp50.000.000.';
  end if;
  if p_expected_total is null or p_expected_total <> (v_subtotal - v_discount + v_shipping) then
    raise exception 'Harga atau ongkir telah berubah. Muat ulang checkout sebelum membayar.';
  end if;

  insert into public.orders (
    user_id, checkout_key, address_snapshot, subtotal, discount, shipping, total,
    voucher_code, courier, payment_method, customer_note, status,
    payment_provider, payment_channel, payment_expires_at
  )
  values (
    p_user,
    p_key,
    case when v_address.id is not null then to_jsonb(v_address) else null end,
    v_subtotal,
    v_discount,
    v_shipping,
    v_subtotal - v_discount + v_shipping,
    v_voucher_code,
    case when v_has_physical then p_courier else 'Digital' end,
    'Xendit · ' || p_channel,
    p_note,
    'Menunggu pembayaran',
    'xendit',
    p_channel,
    now() + interval '30 minutes'
  )
  returning * into v_order;

  for v_line in select value from jsonb_array_elements(v_items) loop
    insert into public.order_items (
      order_id, book_id, slug, title, author, cover_url, format, quantity, unit_price
    )
    values (
      v_order.id,
      (v_line->>'book_id')::uuid,
      v_line->>'slug',
      v_line->>'title',
      v_line->>'author',
      v_line->>'cover_url',
      (v_line->>'format')::public.book_format,
      (v_line->>'quantity')::integer,
      (v_line->>'unit_price')::integer
    );
    if v_line->>'format' = 'fisik' then
      update public.books
      set stock = stock - (v_line->>'quantity')::integer
      where id = (v_line->>'book_id')::uuid;
    end if;
  end loop;

  insert into public.order_status_history(order_id, status, changed_by)
  values(v_order.id, 'Menunggu pembayaran', p_user);

  return jsonb_build_object('created', true, 'order', to_jsonb(v_order), 'items', v_items);
end;
$$;

revoke all on function public.reserve_xendit_order(uuid, uuid, uuid, jsonb, text, text, text, integer, text) from public, anon, authenticated;
grant execute on function public.reserve_xendit_order(uuid, uuid, uuid, jsonb, text, text, text, integer, text) to service_role;

-- Reconcile verified Xendit Live session state onto public.orders.
-- Sticky settlement: paid orders are never downgraded; expired/canceled orders restore stock once.
create or replace function public.reconcile_xendit_order(
  p_order_id uuid,
  p_user uuid,
  p_session text,
  p_status text,
  p_url text,
  p_expires timestamptz
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_item record;
  v_next public.order_status;
  v_has_physical boolean;
begin
  if p_status not in ('ACTIVE', 'COMPLETED', 'EXPIRED', 'CANCELED') then
    raise exception 'Status pembayaran tidak valid.';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and user_id = p_user and payment_provider = 'xendit'
  for update;

  if not found or (v_order.payment_session_id is not null and v_order.payment_session_id <> p_session) then
    raise exception 'Sesi pembayaran tidak cocok.';
  end if;

  insert into private.payment_events(session_id, status)
  values (p_session, p_status)
  on conflict do nothing;

  -- Sticky settlement: never downgrade an already paid/fulfilling/returned order.
  if v_order.status in ('Diproses', 'Dikirim', 'Selesai', 'Retur diajukan', 'Dikembalikan') then
    update public.orders
    set payment_verified_at = now(),
        updated_at = now()
    where id = v_order.id
    returning * into v_order;
    return to_jsonb(v_order);
  end if;

  if p_status = 'ACTIVE' then
    if v_order.status = 'Menunggu pembayaran' then
      update public.orders
      set payment_session_id = p_session,
          payment_url = p_url,
          payment_expires_at = coalesce(p_expires, payment_expires_at),
          payment_verified_at = now(),
          payment_setup_error = '',
          updated_at = now()
      where id = v_order.id
      returning * into v_order;
    end if;
    return to_jsonb(v_order);
  end if;

  if p_status = 'COMPLETED' then
    select exists (
      select 1 from public.order_items where order_id = v_order.id and format = 'fisik'
    ) into v_has_physical;

    if v_order.stock_restored and v_has_physical then
      -- Late settlement after expiry/cancel: require admin review instead of overselling.
      v_next := 'Menunggu verifikasi';
    else
      v_next := case when v_has_physical then 'Diproses' else 'Selesai' end;
    end if;

    update public.orders
    set status = v_next,
        payment_session_id = p_session,
        payment_url = coalesce(nullif(p_url, ''), payment_url),
        payment_expires_at = coalesce(p_expires, payment_expires_at),
        payment_verified_at = now(),
        paid_at = coalesce(paid_at, now()),
        payment_setup_error = '',
        updated_at = now()
    where id = v_order.id
    returning * into v_order;

    insert into public.order_status_history(order_id, status, changed_by)
    values (v_order.id, v_next, null);

    return to_jsonb(v_order);
  end if;

  -- EXPIRED or CANCELED while awaiting payment: atomically restore stock & voucher once.
  if v_order.status = 'Menunggu pembayaran' then
    v_next := case when p_status = 'CANCELED' then 'Dibatalkan' else 'Pembayaran gagal' end;

    if not v_order.stock_restored then
      for v_item in
        select book_id, quantity from public.order_items
        where order_id = v_order.id and format = 'fisik' and book_id is not null
        order by slug
      loop
        update public.books set stock = stock + v_item.quantity where id = v_item.book_id;
      end loop;

      if v_order.voucher_code is not null then
        update public.vouchers
        set used_count = greatest(0, used_count - 1), updated_at = now()
        where code = v_order.voucher_code;
      end if;
    end if;

    update public.orders
    set status = v_next,
        stock_restored = true,
        payment_session_id = p_session,
        payment_url = coalesce(nullif(p_url, ''), payment_url),
        payment_expires_at = coalesce(p_expires, payment_expires_at),
        payment_verified_at = now(),
        updated_at = now()
    where id = v_order.id
    returning * into v_order;

    insert into public.order_status_history(order_id, status, changed_by)
    values (v_order.id, v_next, null);
  end if;

  return to_jsonb(v_order);
end;
$$;

revoke all on function public.reconcile_xendit_order(uuid, uuid, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.reconcile_xendit_order(uuid, uuid, text, text, text, timestamptz) to service_role;

-- Record setup failure when Xendit session creation fails; only release stock when
-- Xendit definitively rejected the request before creating a session.
create or replace function public.fail_xendit_order_setup(
  p_order_id uuid,
  p_user uuid,
  p_error text,
  p_release_stock boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_item record;
begin
  select * into v_order
  from public.orders
  where id = p_order_id and user_id = p_user and payment_provider = 'xendit'
  for update;

  if not found then
    raise exception 'Pesanan tidak ditemukan.';
  end if;

  if v_order.status = 'Menunggu pembayaran' and v_order.payment_session_id is null then
    if p_release_stock and not v_order.stock_restored then
      for v_item in
        select book_id, quantity from public.order_items
        where order_id = v_order.id and format = 'fisik' and book_id is not null
        order by slug
      loop
        update public.books set stock = stock + v_item.quantity where id = v_item.book_id;
      end loop;

      if v_order.voucher_code is not null then
        update public.vouchers
        set used_count = greatest(0, used_count - 1), updated_at = now()
        where code = v_order.voucher_code;
      end if;

      update public.orders
      set status = 'Pembayaran gagal',
          stock_restored = true,
          payment_setup_error = left(coalesce(p_error, ''), 500),
          updated_at = now()
      where id = v_order.id
      returning * into v_order;

      insert into public.order_status_history(order_id, status, changed_by)
      values (v_order.id, 'Pembayaran gagal', null);
    else
      update public.orders
      set payment_setup_error = left(coalesce(p_error, ''), 500),
          updated_at = now()
      where id = v_order.id
      returning * into v_order;
    end if;
  end if;

  return to_jsonb(v_order);
end;
$$;

revoke all on function public.fail_xendit_order_setup(uuid, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.fail_xendit_order_setup(uuid, uuid, text, boolean) to service_role;

commit;
