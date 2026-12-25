-- Harden Xendit Live order cancellation and late-settlement reconciliation.
begin;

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

  -- Sticky settlement: never downgrade or duplicate history once settled or awaiting verification.
  if v_order.status in ('Menunggu verifikasi', 'Diproses', 'Dikirim', 'Selesai', 'Retur diajukan', 'Dikembalikan') then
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
    else
      update public.orders
      set payment_verified_at = now(),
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

    -- Late completion after restoration or cancellation requires admin verification, including digital orders.
    if v_order.stock_restored or v_order.status in ('Dibatalkan', 'Pembayaran gagal') then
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
  v_book public.books%rowtype;
  v_voucher public.vouchers%rowtype;
  v_item record;
  v_allowed boolean := false;
  v_tracking text := trim(coalesce(p_tracking_number, ''));
  v_courier_name text := trim(coalesce(p_tracking_courier, ''));
  v_is_cod boolean;
  v_next_stock_restored boolean;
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

  -- Idempotent retries by the same actor return cleanly without re-mutating stock or vouchers.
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

  v_is_cod := v_order.payment_method = 'COD' and v_order.payment_provider is null;

  -- Block buyer self-cancel for online Xendit orders because the payment link remains payable until expiry.
  if not v_admin
     and v_order.user_id = v_user
     and not v_is_cod
     and v_order.status = 'Menunggu pembayaran'
     and p_status = 'Dibatalkan' then
    raise exception 'Pesanan pembayaran online tidak dapat dibatalkan sendiri selama sesi pembayaran aktif. Tunggu sesi kedaluwarsa atau hubungi admin.';
  end if;

  if v_admin then
    if v_is_cod then
      v_allowed := (v_order.status = 'Menunggu pembayaran' and p_status in ('Diproses', 'Dibatalkan'))
        or (v_order.status = 'Diproses' and p_status in ('Dikirim', 'Dibatalkan'))
        or (v_order.status = 'Dikirim' and p_status = 'Selesai')
        or (v_order.status = 'Retur diajukan' and p_status in ('Dikembalikan', 'Selesai'));
    else
      v_allowed := (v_order.status = 'Menunggu pembayaran' and p_status = 'Dibatalkan')
        or (v_order.status = 'Menunggu verifikasi' and p_status in ('Diproses', 'Dibatalkan'))
        or (v_order.status = 'Diproses' and p_status in ('Dikirim', 'Dibatalkan'))
        or (v_order.status = 'Dikirim' and p_status = 'Selesai')
        or (v_order.status = 'Retur diajukan' and p_status in ('Dikembalikan', 'Selesai'));
    end if;
  end if;

  if v_order.user_id = v_user then
    v_allowed := v_allowed
      or (v_is_cod and v_order.status = 'Menunggu pembayaran' and p_status = 'Dibatalkan')
      or (v_order.status = 'Dikirim' and p_status = 'Selesai')
      or (v_order.status = 'Selesai' and p_status = 'Retur diajukan');
  end if;

  if not v_allowed then
    raise exception 'Perubahan status tidak diizinkan.';
  end if;

  if p_status = 'Retur diajukan' and (p_reason is null or length(trim(p_reason)) not between 10 and 1000) then
    raise exception 'Alasan retur harus 10–1000 karakter.';
  end if;

  v_next_stock_restored := v_order.stock_restored;

  -- Re-check and re-deduct physical stock and voucher quota when approving a late-settled order.
  if v_order.status = 'Menunggu verifikasi' and p_status = 'Diproses' and v_order.stock_restored then
    for v_item in
      select oi.book_id, oi.slug, oi.title, oi.quantity
      from public.order_items oi
      where oi.order_id = v_order.id and oi.format = 'fisik'
      order by oi.slug
    loop
      if v_item.book_id is null then
        raise exception 'Buku fisik tidak lagi tersedia di katalog: %', v_item.title;
      end if;
      select * into v_book from public.books where id = v_item.book_id for update;
      if not found or v_book.stock < v_item.quantity then
        raise exception 'Stok fisik tidak cukup untuk memproses pesanan: %', coalesce(v_book.title, v_item.title);
      end if;
      update public.books
      set stock = stock - v_item.quantity
      where id = v_book.id;
    end loop;

    if v_order.voucher_code is not null then
      select * into v_voucher from public.vouchers where code = v_order.voucher_code for update;
      if not found then
        raise exception 'Voucher % tidak lagi ditemukan. Batalkan pesanan dan proses pengembalian dana.', v_order.voucher_code;
      end if;
      if v_voucher.quota is not null and v_voucher.used_count >= v_voucher.quota then
        raise exception 'Kuota voucher % sudah habis. Batalkan pesanan dan proses pengembalian dana.', v_order.voucher_code;
      end if;
      update public.vouchers
      set used_count = used_count + 1, updated_at = now()
      where id = v_voucher.id;
    end if;

    v_next_stock_restored := false;
  end if;

  if p_status in ('Dibatalkan', 'Dikembalikan') and not v_next_stock_restored then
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

    v_next_stock_restored := true;
  end if;

  update public.orders
  set status = p_status,
      updated_at = now(),
      paid_at = case
        when v_is_cod and p_status = 'Selesai' and paid_at is null then now()
        else paid_at
      end,
      stock_restored = v_next_stock_restored,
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

commit;
