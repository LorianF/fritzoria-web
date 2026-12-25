-- Phase 2 upgrades: DB-enforced public readable flag, reader_path column lockdown,
-- legacy excerpt em-dash backfill, synced reader notes/total_pages, and book waitlist.
begin;

-- Generated readable flag on public.books and column-level SELECT lockdown on reader_path.
alter table public.books
  add column if not exists readable boolean
  generated always as (reader_path is not null and btrim(reader_path) <> '') stored;

revoke select on public.books from anon, authenticated;
grant select (
  id, slug, title, author, category, language, isbn, publisher, pages,
  publication_year, cover_url, source_url, summary, physical_price,
  original_price, stock, ebook_price, readable, featured, hidden,
  preorder, release_date, moods, first_page_excerpt, created_at, updated_at
) on public.books to anon, authenticated;
grant all on public.books to service_role;

-- Backfill legacy em dashes stored in public.books.first_page_excerpt.
update public.books
set first_page_excerpt = jsonb_build_object(
      'chapterLabel',
      regexp_replace(coalesce(first_page_excerpt ->> 'chapterLabel', ''), '\s*' || chr(8212) || '\s*', ': ', 'g'),
      'pages',
      coalesce(
        (
          select jsonb_agg(
            regexp_replace(p.val, '\s*' || chr(8212) || '\s*', ', ', 'g')
            order by p.ord
          )
          from jsonb_array_elements_text(first_page_excerpt -> 'pages') with ordinality as p(val, ord)
        ),
        '[]'::jsonb
      )
    ),
    updated_at = now()
where first_page_excerpt is not null
  and first_page_excerpt::text like '%' || chr(8212) || '%';

-- Synced reader notes and total_pages on public.reader_states.
alter table public.reader_states
  add column if not exists notes jsonb not null default '[]'::jsonb,
  add column if not exists total_pages integer;

alter table public.reader_states
  drop constraint if exists reader_states_notes_valid,
  add constraint reader_states_notes_valid check (
    jsonb_typeof(notes) = 'array'
    and jsonb_array_length(notes) <= 200
  );

alter table public.reader_states
  drop constraint if exists reader_states_total_pages_valid,
  add constraint reader_states_total_pages_valid check (
    total_pages is null or total_pages between 1 and 100000
  );

create or replace function public.validate_reader_state_notes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if jsonb_typeof(new.notes) <> 'array' or jsonb_array_length(new.notes) > 200 then
    raise exception 'Daftar catatan baca maksimal 200 entri.' using errcode = '23514';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(new.notes) as elem
    where jsonb_typeof(elem) <> 'object'
      or char_length(trim(coalesce(elem ->> 'id', ''))) not between 1 and 80
      or coalesce(elem ->> 'page', '') !~ '^[0-9]{1,6}$'
      or char_length(trim(coalesce(elem ->> 'chapter', ''))) not between 1 and 200
      or char_length(trim(coalesce(elem ->> 'body', ''))) not between 1 and 600
      or char_length(coalesce(elem ->> 'quote', '')) > 300
  ) then
    raise exception 'Format catatan baca tidak valid.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists validate_reader_state_notes_trigger on public.reader_states;
create trigger validate_reader_state_notes_trigger
  before insert or update on public.reader_states
  for each row execute function public.validate_reader_state_notes();

-- Preorder and out-of-stock waitlist managed via rate-limited server route.
create table if not exists public.book_waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  book_slug text not null references public.books(slug) on delete cascade,
  created_at timestamptz not null default now(),
  unique (email, book_slug)
);

create index if not exists book_waitlist_book_slug_idx on public.book_waitlist(book_slug);
create index if not exists book_waitlist_created_at_idx on public.book_waitlist(created_at desc);

alter table public.book_waitlist enable row level security;

drop policy if exists book_waitlist_select_admin on public.book_waitlist;
drop policy if exists book_waitlist_delete_admin on public.book_waitlist;

create policy book_waitlist_select_admin on public.book_waitlist
  for select to authenticated
  using ((select public.is_admin()));

create policy book_waitlist_delete_admin on public.book_waitlist
  for delete to authenticated
  using ((select public.is_admin()));

revoke all on public.book_waitlist from public, anon, authenticated;
grant select, delete on public.book_waitlist to authenticated;
grant all on public.book_waitlist to service_role;

commit;
