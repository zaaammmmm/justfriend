-- Seed awal untuk section statis dan contoh konten awal Just Friend.
-- Aman dijalankan berulang (idempotent via ON CONFLICT).

insert into public.site_sections (section_key, content, photo_url, photo_path)
values
  (
    'hero',
    jsonb_build_object(
      'lead', 'Just',
      'title', 'Friend',
      'pill', 'Sampai kapan?',
      'description', 'Tentang orang-orang yang datang tanpa rencana, lalu entah bagaimana menjadi bagian dari hampir semua cerita.',
      'secretNote', 'Kalau kamu sampai di sini, berarti kamu bagian dari cerita ini.'
    ),
    '/images/main.jpg',
    null
  ),
  (
    'opening',
    jsonb_build_object(
      'line1', 'Semua',
      'line2', 'berawal',
      'line3', 'dari hal sederhana.'
    ),
    null,
    null
  ),
  (
    'visual',
    jsonb_build_object(
      'alt', 'Potret kebersamaan dalam arsip visual'
    ),
    '/images/main.jpg',
    null
  ),
  (
    'middle',
    jsonb_build_object(
      'leftText', 'Ada tawa.',
      'rightText', 'Ada cerita.'
    ),
    null,
    null
  ),
  (
    'late',
    jsonb_build_object(
      'line1', 'Tapi beberapa hal',
      'line2', 'tetap tinggal.'
    ),
    null,
    null
  ),
  (
    'scroll_word',
    jsonb_build_object(
      'kicker', 'Bukan tentang seberapa jauh kita pergi',
      'title', 'Bersama.',
      'caption', 'Ada cerita yang tetap tinggal.'
    ),
    null,
    null
  ),
  (
    'closing',
    jsonb_build_object(
      'headingLine1', 'Jarak boleh bertambah.',
      'headingLine2', 'Cerita jangan.',
      'body', 'Kalau suatu hari kita lupa detailnya, semoga halaman kecil ini cukup untuk mengingatkan bahwa kita pernah ada di sini, bersama-sama. Dan bila nanti ada sesi berikutnya, semoga kita masih tahu cara menjemputnya dengan lembut.',
      'signature', '— untuk kita, selalu.',
      'primaryCta', 'Kembali ke awal',
      'secondaryCta', 'Acak satu cerita'
    ),
    '/images/main.jpg',
    null
  )
on conflict (section_key) do nothing;

insert into public.videos (slug, title, kind, poster_url, poster_path, mp4_url, webm_url, aspect, has_speech, source_ready, consent, hidden)
values (
  'sore-yang-panjang',
  'Sore yang panjang',
  'ambient',
  '/images/main.jpg',
  null,
  '/video/ambient/sore-yang-panjang-720.mp4',
  null,
  '16/9',
  false,
  true,
  true,
  false
)
on conflict (slug) do nothing;
