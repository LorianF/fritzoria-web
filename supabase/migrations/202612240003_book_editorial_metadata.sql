-- Editorial metadata on public.books: curated reading moods, Look Inside excerpts,
-- and legacy double-hyphen slug compatibility on UPDATE.
begin;

alter table public.books
  add column if not exists moods text[] not null default '{}',
  add column if not exists first_page_excerpt jsonb;

alter table public.books
  drop constraint if exists books_moods_valid,
  add constraint books_moods_valid check (
    moods <@ array['akhir-pekan', 'kontemplatif', 'reflektif', 'malam-hujan', 'eksplorasi']::text[]
    and coalesce(array_length(moods, 1), 0) <= 5
  );

alter table public.books
  drop constraint if exists books_first_page_excerpt_valid,
  add constraint books_first_page_excerpt_valid check (
    first_page_excerpt is null
    or (
      jsonb_typeof(first_page_excerpt) = 'object'
      and coalesce(length(trim(first_page_excerpt ->> 'chapterLabel')), 0) between 1 and 200
      and jsonb_typeof(first_page_excerpt -> 'pages') = 'array'
      and jsonb_array_length(first_page_excerpt -> 'pages') between 1 and 10
    )
  );

create index if not exists idx_books_moods_gin
  on public.books using gin (moods)
  where not hidden;

create or replace function public.validate_book_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (TG_OP = 'INSERT' and new.slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$')
     or (TG_OP = 'UPDATE' and new.slug !~ '^[a-z0-9]+(-+[a-z0-9]+)*$')
     or length(new.slug) > 200
     or length(trim(new.title)) not between 1 and 500
     or length(trim(new.author)) not between 1 and 500
     or length(trim(new.category)) not between 1 and 500
     or length(trim(new.language)) not between 1 and 500
     or length(trim(new.summary)) not between 20 and 1500
     or new.source_url !~ '^https?://'
     or (new.cover_url !~ '^https?://' and new.cover_url !~ '^/[^/]')
     or (new.preorder and new.release_date is null) then
    raise exception 'Metadata buku tidak valid.' using errcode = '23514';
  end if;
  if TG_OP = 'UPDATE' and new.slug <> old.slug then
    raise exception 'URL buku tidak boleh berubah setelah dibuat.' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

commit;
