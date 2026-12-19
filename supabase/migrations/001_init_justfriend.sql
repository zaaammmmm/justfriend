-- Just Friend: schema awal, RLS, index, dan bucket Storage `media` (khusus WebP).
-- Jalankan di Supabase Dashboard -> SQL Editor.

-- 1. Helper trigger updated_at dengan search_path terkunci (aman dari advisor warning).
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Tabel section statis (Hero, Opening, Visual, Middle, Late, Scroll Word, Closing).
create table if not exists public.site_sections (
  section_key text primary key check (
    section_key in ('hero', 'opening', 'visual', 'middle', 'late', 'scroll_word', 'closing')
  ),
  content jsonb not null default '{}'::jsonb,
  photo_url text,
  photo_path text,
  updated_at timestamptz not null default now()
);

-- 3. Tabel members (Anggota).
create table if not exists public.members (
  id bigint generated always as identity primary key,
  name text not null check (char_length(trim(name)) >= 1),
  nickname text not null check (char_length(trim(nickname)) >= 1),
  fact text not null check (char_length(fact) <= 120),
  role text not null default 'ANGGOTA',
  quote text not null check (char_length(quote) <= 120),
  photo_url text not null,
  photo_path text,
  alt text not null check (char_length(trim(alt)) >= 5),
  signature_path text,
  sort_order integer not null default 1 check (sort_order > 0),
  consent boolean not null default true,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Tabel moments (dipakai di Timeline, StackCards, dan MemoryShuffle).
create table if not exists public.moments (
  id bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  date text not null check (date ~ '^\d{4}(-\d{2})?(-\d{2})?$'),
  date_label text not null check (char_length(trim(date_label)) >= 1),
  title text not null check (char_length(trim(title)) >= 1),
  story text not null check (char_length(story) <= 600),
  photo_url text not null,
  photo_path text,
  alt text not null check (char_length(trim(alt)) >= 5),
  caption text,
  show_in_timeline boolean not null default false,
  featured boolean not null default false,
  sort_order integer not null default 1 check (sort_order > 0),
  consent boolean not null default true,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Tabel jokes (dipakai di NotesWall dan Marquee).
create table if not exists public.jokes (
  id bigint generated always as identity primary key,
  quote text not null check (char_length(trim(quote)) between 1 and 80),
  sort_order integer not null default 1 check (sort_order > 0),
  consent boolean not null default true,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Tabel gallery (dipakai di Hero polaroid dan HorizontalGallery).
create table if not exists public.gallery (
  id bigint generated always as identity primary key,
  photo_url text not null,
  photo_path text,
  alt text not null check (char_length(trim(alt)) >= 5),
  caption text not null check (char_length(trim(caption)) between 1 and 100),
  sort_order integer not null default 1 check (sort_order > 0),
  rotation double precision not null default 0 check (rotation between -5 and 5),
  consent boolean not null default true,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Tabel videos (video menggunakan URL eksternal; hanya poster yang di-upload ke Storage).
create table if not exists public.videos (
  id bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  title text not null check (char_length(trim(title)) >= 1),
  kind text not null default 'ambient' check (kind in ('ambient', 'story')),
  poster_url text not null,
  poster_path text,
  mp4_url text not null check (mp4_url ~ '^(https://|/)'),
  webm_url text check (webm_url is null or webm_url = '' or webm_url ~ '^(https://|/)'),
  aspect text not null default '16/9',
  has_speech boolean not null default false,
  transcript text,
  captions_url text check (captions_url is null or captions_url = '' or captions_url ~ '^(https://|/)'),
  source_ready boolean not null default true,
  consent boolean not null default true,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint videos_speech_requires_text check (
    not has_speech
    or coalesce(nullif(trim(transcript), ''), nullif(trim(captions_url), '')) is not null
  )
);

-- 8. Triggers updated_at.
drop trigger if exists trg_site_sections_updated_at on public.site_sections;
create trigger trg_site_sections_updated_at before update on public.site_sections
  for each row execute function public.set_updated_at();

drop trigger if exists trg_members_updated_at on public.members;
create trigger trg_members_updated_at before update on public.members
  for each row execute function public.set_updated_at();

drop trigger if exists trg_moments_updated_at on public.moments;
create trigger trg_moments_updated_at before update on public.moments
  for each row execute function public.set_updated_at();

drop trigger if exists trg_jokes_updated_at on public.jokes;
create trigger trg_jokes_updated_at before update on public.jokes
  for each row execute function public.set_updated_at();

drop trigger if exists trg_gallery_updated_at on public.gallery;
create trigger trg_gallery_updated_at before update on public.gallery
  for each row execute function public.set_updated_at();

drop trigger if exists trg_videos_updated_at on public.videos;
create trigger trg_videos_updated_at before update on public.videos
  for each row execute function public.set_updated_at();

-- 9. Index untuk query publik yang terurut dan terfilter.
create index if not exists idx_members_visible on public.members (sort_order, id) where consent = true and hidden = false;
create index if not exists idx_moments_visible on public.moments (date, sort_order, id) where consent = true and hidden = false;
create index if not exists idx_jokes_visible on public.jokes (sort_order, id) where consent = true and hidden = false;
create index if not exists idx_gallery_visible on public.gallery (sort_order, id) where consent = true and hidden = false;
create index if not exists idx_videos_visible on public.videos (kind, id) where consent = true and hidden = false;

-- 10. Row Level Security (RLS) dan Grant eksplisit.
-- Semua operasi tulis dilakukan oleh server API (SUPABASE_SECRET_KEY); anon hanya boleh SELECT konten publik.
grant usage on schema public to anon, authenticated;
grant select on public.site_sections, public.members, public.moments, public.jokes, public.gallery, public.videos
  to anon, authenticated;

alter table public.site_sections enable row level security;
alter table public.members enable row level security;
alter table public.moments enable row level security;
alter table public.jokes enable row level security;
alter table public.gallery enable row level security;
alter table public.videos enable row level security;

drop policy if exists "Public read site_sections" on public.site_sections;
create policy "Public read site_sections" on public.site_sections
  for select to anon, authenticated
  using (true);

drop policy if exists "Public read members" on public.members;
create policy "Public read members" on public.members
  for select to anon, authenticated
  using (consent = true and hidden = false);

drop policy if exists "Public read moments" on public.moments;
create policy "Public read moments" on public.moments
  for select to anon, authenticated
  using (consent = true and hidden = false);

drop policy if exists "Public read jokes" on public.jokes;
create policy "Public read jokes" on public.jokes
  for select to anon, authenticated
  using (consent = true and hidden = false);

drop policy if exists "Public read gallery" on public.gallery;
create policy "Public read gallery" on public.gallery
  for select to anon, authenticated
  using (consent = true and hidden = false);

drop policy if exists "Public read videos" on public.videos;
create policy "Public read videos" on public.videos
  for select to anon, authenticated
  using (consent = true and hidden = false);

-- 11. Storage bucket `media` (khusus WebP, maks 2 MB per file).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 2097152, array['image/webp'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read media bucket" on storage.objects;
create policy "Public read media bucket" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'media');
