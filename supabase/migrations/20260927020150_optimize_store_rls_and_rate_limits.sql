begin;

-- Cover foreign keys used by joins, deletes and ownership checks.
create index if not exists books_category_idx on public.books(category);
create index if not exists order_items_book_id_idx on public.order_items(book_id);
create index if not exists order_status_history_changed_by_idx on public.order_status_history(changed_by);
create index if not exists order_status_history_order_id_idx on public.order_status_history(order_id);
create index if not exists reading_progress_book_id_idx on public.reading_progress(book_id);
create index if not exists wishlists_book_id_idx on public.wishlists(book_id);

-- Keep one SELECT policy per role and table, and cache request identity in RLS.
drop policy "Users read own profile" on public.profiles;
drop policy "Users update own profile" on public.profiles;
drop policy "Admins manage profiles" on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_insert_admin on public.profiles for insert to authenticated
  with check ((select public.is_admin()));
create policy profiles_delete_admin on public.profiles for delete to authenticated
  using ((select public.is_admin()));

drop policy "Users manage own addresses" on public.addresses;
drop policy "Admins read addresses" on public.addresses;
create policy addresses_select on public.addresses for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy addresses_insert on public.addresses for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy addresses_update on public.addresses for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy addresses_delete on public.addresses for delete to authenticated
  using (user_id = (select auth.uid()));

alter policy "Users manage own wishlist" on public.wishlists
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "Users read own orders" on public.orders
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy "Users read own order items" on public.order_items;
drop policy "Admins manage order items" on public.order_items;
create policy order_items_select on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
    and (o.user_id = (select auth.uid()) or (select public.is_admin()))));
create policy order_items_insert_admin on public.order_items for insert to authenticated
  with check ((select public.is_admin()));
create policy order_items_update_admin on public.order_items for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy order_items_delete_admin on public.order_items for delete to authenticated
  using ((select public.is_admin()));

drop policy "Users read own order history" on public.order_status_history;
drop policy "Admins manage order history" on public.order_status_history;
create policy order_history_select on public.order_status_history for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
    and (o.user_id = (select auth.uid()) or (select public.is_admin()))));
create policy order_history_insert_admin on public.order_status_history for insert to authenticated
  with check ((select public.is_admin()));
create policy order_history_update_admin on public.order_status_history for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy order_history_delete_admin on public.order_status_history for delete to authenticated
  using ((select public.is_admin()));

drop policy "Public can read active books" on public.books;
drop policy "Admins can read hidden books" on public.books;
drop policy "Admins manage books" on public.books;
create policy books_select_anon on public.books for select to anon using (not hidden);
create policy books_select_authenticated on public.books for select to authenticated
  using (not hidden or (select public.is_admin()));
create policy books_insert_admin on public.books for insert to authenticated
  with check ((select public.is_admin()));
create policy books_update_admin on public.books for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy books_delete_admin on public.books for delete to authenticated
  using ((select public.is_admin()));

drop policy "Read categories" on public.categories;
drop policy "Admins manage categories" on public.categories;
create policy categories_select on public.categories for select to anon, authenticated using (true);
create policy categories_insert_admin on public.categories for insert to authenticated
  with check ((select public.is_admin()));
create policy categories_update_admin on public.categories for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy categories_delete_admin on public.categories for delete to authenticated
  using ((select public.is_admin()));

drop policy "Public reads visible reviews" on public.reviews;
drop policy "Admins can read hidden reviews" on public.reviews;
drop policy "Users create own reviews" on public.reviews;
drop policy "Users update own reviews" on public.reviews;
drop policy "Admins moderate reviews" on public.reviews;
create policy reviews_select_anon on public.reviews for select to anon using (not hidden);
create policy reviews_select_authenticated on public.reviews for select to authenticated
  using (not hidden or (select public.is_admin()));
create policy reviews_insert on public.reviews for insert to authenticated
  with check (user_id = (select auth.uid()) or (select public.is_admin()));
create policy reviews_update on public.reviews for update to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()))
  with check (user_id = (select auth.uid()) or (select public.is_admin()));
create policy reviews_delete_admin on public.reviews for delete to authenticated
  using ((select public.is_admin()));

alter policy "Users manage reading progress" on public.reading_progress
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Save the complete address set atomically so checkout never sees a half-updated
-- primary address or a success message before the database commits.
create or replace function public.replace_my_addresses(p_addresses jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then raise exception 'Silakan masuk kembali'; end if;
  if coalesce(jsonb_typeof(p_addresses), '') <> 'array'
    or jsonb_array_length(p_addresses) > 20 then
    raise exception 'Daftar alamat tidak valid';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_addresses) as a(
      id uuid, label text, recipient_name text, phone text, city text,
      province text, postal_code text, street text, is_primary boolean)
    where a.id is null or char_length(trim(coalesce(a.label, ''))) not between 1 and 100
      or char_length(trim(coalesce(a.recipient_name, ''))) not between 1 and 100
      or coalesce(a.phone, '') !~ '^\+?[0-9 -]{9,16}$'
      or char_length(trim(coalesce(a.city, ''))) not between 1 and 100
      or char_length(trim(coalesce(a.province, ''))) not between 1 and 100
      or coalesce(a.postal_code, '') !~ '^[0-9]{5}$'
      or char_length(trim(coalesce(a.street, ''))) not between 8 and 500
  ) then raise exception 'Data alamat tidak valid'; end if;
  if (select count(*) from jsonb_to_recordset(p_addresses) as a(is_primary boolean)
      where a.is_primary) > 1
    or (select count(*) from jsonb_to_recordset(p_addresses) as a(id uuid)) <>
      (select count(distinct a.id) from jsonb_to_recordset(p_addresses) as a(id uuid)) then
    raise exception 'Alamat utama atau ID alamat tidak valid';
  end if;

  perform 1 from public.profiles where id = v_user for update;
  if not found then raise exception 'Profil tidak ditemukan'; end if;
  if exists (
    select 1 from public.addresses existing
    join jsonb_to_recordset(p_addresses) as a(id uuid) on a.id = existing.id
    where existing.user_id <> v_user
  ) then raise exception 'Alamat tidak ditemukan'; end if;

  update public.addresses set is_primary = false where user_id = v_user and is_primary;
  delete from public.addresses where user_id = v_user and id not in
    (select a.id from jsonb_to_recordset(p_addresses) as a(id uuid));
  insert into public.addresses(id, user_id, label, recipient_name, phone, city,
    province, postal_code, street, is_primary, updated_at)
  select a.id, v_user, a.label, a.recipient_name, a.phone, a.city,
    a.province, a.postal_code, a.street, coalesce(a.is_primary, false), now()
  from jsonb_to_recordset(p_addresses) as a(
    id uuid, label text, recipient_name text, phone text, city text,
    province text, postal_code text, street text, is_primary boolean)
  on conflict(id) do update set
    label = excluded.label, recipient_name = excluded.recipient_name,
    phone = excluded.phone, city = excluded.city, province = excluded.province,
    postal_code = excluded.postal_code, street = excluded.street,
    is_primary = excluded.is_primary, updated_at = now();
end;
$$;
revoke all on function public.replace_my_addresses(jsonb) from public, anon;
grant execute on function public.replace_my_addresses(jsonb) to authenticated;

-- Retain rate limit windows for 48 hours; occasional request-time cleanup avoids
-- introducing a separate scheduler for this small table.
create or replace function public.consume_server_rate_limit(
  p_scope text, p_key text, p_limit integer, p_window_seconds integer
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_window timestamptz;
  v_count integer;
begin
  if p_scope !~ '^[a-z0-9_]{1,64}$'
    or char_length(p_key) not between 1 and 200
    or p_limit not between 1 and 1000
    or p_window_seconds not between 1 and 86400 then
    raise exception 'Parameter pembatas permintaan tidak valid';
  end if;

  v_window := to_timestamp(floor(extract(epoch from statement_timestamp()) / p_window_seconds)
    * p_window_seconds);
  insert into private.server_rate_limits(scope, subject_key, window_start, request_count)
  values (p_scope, p_key, v_window, 1)
  on conflict (scope, subject_key, window_start) do update
    set request_count = private.server_rate_limits.request_count + 1
    where private.server_rate_limits.request_count < p_limit
  returning request_count into v_count;

  if random() < 0.01 then
    delete from private.server_rate_limits
      where window_start < statement_timestamp() - interval '48 hours';
  end if;
  return v_count is not null;
end;
$$;
revoke all on function public.consume_server_rate_limit(text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_server_rate_limit(text, text, integer, integer)
  to service_role;

commit;
