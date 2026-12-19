import type { SectionKey } from './types';

export const ALLOWED_TABLES = [
  'site_sections',
  'members',
  'moments',
  'jokes',
  'gallery',
  'videos',
] as const;

export type ContentTable = (typeof ALLOWED_TABLES)[number];

export const ALLOWED_FOLDERS = ['members', 'moments', 'gallery', 'sections', 'videos'] as const;
export type MediaFolder = (typeof ALLOWED_FOLDERS)[number];

const SECTION_KEYS: readonly SectionKey[] = [
  'hero',
  'opening',
  'visual',
  'middle',
  'late',
  'scroll_word',
  'closing',
];

export function isAllowedTable(value: unknown): value is ContentTable {
  return typeof value === 'string' && (ALLOWED_TABLES as readonly string[]).includes(value);
}

export function isAllowedFolder(value: unknown): value is MediaFolder {
  return typeof value === 'string' && (ALLOWED_FOLDERS as readonly string[]).includes(value);
}

export function isAllowedSectionKey(value: unknown): value is SectionKey {
  return typeof value === 'string' && (SECTION_KEYS as readonly string[]).includes(value);
}

export function isSafeMediaUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2000) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeStoragePath(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^(members|moments|gallery|sections|videos)\/[a-z0-9][a-z0-9._-]{0,120}\.webp$/.test(value);
}

function asText(value: unknown, field: string, min: number, max: number): string {
  if (typeof value !== 'string') throw new Error(`${field} harus berupa teks.`);
  const trimmed = value.trim();
  if (trimmed.length < min) throw new Error(`${field} minimal ${min} karakter.`);
  if (trimmed.length > max) throw new Error(`${field} maksimal ${max} karakter.`);
  return trimmed;
}

function asOptionalText(value: unknown, field: string, max: number): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') throw new Error(`${field} harus berupa teks.`);
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) throw new Error(`${field} maksimal ${max} karakter.`);
  return trimmed;
}

function asPositiveInt(value: unknown, fallback = 1): number {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > 10000) {
    throw new Error('Urutan harus berupa angka bulat positif.');
  }
  return num;
}

function asBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  return fallback;
}

function asPhotoPath(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (!isSafeStoragePath(value)) throw new Error('Path foto Storage tidak valid.');
  return value;
}

function asRequiredMediaUrl(value: unknown, field: string): string {
  if (!isSafeMediaUrl(value)) {
    throw new Error(`${field} wajib berupa URL https:// atau path lokal diawali /.`);
  }
  return value.trim();
}

function asOptionalMediaUrl(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === '') return null;
  return asRequiredMediaUrl(value, field);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || `item-${Date.now()}`;
}

export function validateTablePayload(
  table: ContentTable,
  raw: Record<string, unknown>,
): Record<string, unknown> {
  switch (table) {
    case 'site_sections': {
      const sectionKey = raw.section_key;
      if (!isAllowedSectionKey(sectionKey)) throw new Error('Section key tidak valid.');
      const content = raw.content;
      if (!content || typeof content !== 'object' || Array.isArray(content)) {
        throw new Error('Payload content section tidak valid.');
      }
      const cleanContent: Record<string, string> = {};
      for (const [key, val] of Object.entries(content as Record<string, unknown>)) {
        if (typeof val !== 'string') throw new Error(`Field ${key} harus berupa teks.`);
        if (val.trim().length > 800) throw new Error(`Field ${key} maksimal 800 karakter.`);
        cleanContent[key] = val.trim();
      }
      const photoUrl = asOptionalMediaUrl(raw.photo_url, 'URL foto section');
      const photoPath = asPhotoPath(raw.photo_path);
      return {
        section_key: sectionKey,
        content: cleanContent,
        photo_url: photoUrl,
        photo_path: photoPath,
      };
    }

    case 'members':
      return {
        name: asText(raw.name, 'Nama', 1, 80),
        nickname: asText(raw.nickname ?? raw.name, 'Panggilan', 1, 60),
        fact: asText(raw.fact, 'Fakta singkat', 1, 120),
        role: asText(raw.role ?? 'ANGGOTA', 'Peran', 1, 40),
        quote: asText(raw.quote, 'Kutipan', 1, 120),
        photo_url: asRequiredMediaUrl(raw.photo_url, 'Foto anggota'),
        photo_path: asPhotoPath(raw.photo_path),
        alt: asText(raw.alt ?? `Foto ${String(raw.name ?? 'anggota')}`, 'Teks alt foto', 5, 160),
        signature_path: asOptionalText(raw.signature_path, 'SVG path tanda tangan', 500),
        sort_order: asPositiveInt(raw.sort_order, 1),
        consent: asBool(raw.consent, true),
        hidden: asBool(raw.hidden, false),
      };

    case 'moments': {
      const title = asText(raw.title, 'Judul momen', 1, 120);
      const slugRaw = typeof raw.slug === 'string' && raw.slug.trim() ? raw.slug.trim() : slugify(title);
      if (!/^[a-z0-9-]+$/.test(slugRaw)) throw new Error('Slug hanya boleh huruf kecil, angka, dan tanda hubung.');
      const date = asText(raw.date, 'Tanggal (YYYY atau YYYY-MM atau YYYY-MM-DD)', 4, 10);
      if (!/^\d{4}(-\d{2})?(-\d{2})?$/.test(date)) {
        throw new Error('Format tanggal harus YYYY, YYYY-MM, atau YYYY-MM-DD.');
      }
      return {
        slug: slugRaw,
        date,
        date_label: asText(raw.date_label, 'Label tanggal', 1, 60),
        title,
        story: asText(raw.story, 'Cerita', 1, 600),
        photo_url: asRequiredMediaUrl(raw.photo_url, 'Foto momen'),
        photo_path: asPhotoPath(raw.photo_path),
        alt: asText(raw.alt ?? `Foto momen ${title}`, 'Teks alt foto', 5, 160),
        caption: asOptionalText(raw.caption, 'Caption', 120),
        show_in_timeline: asBool(raw.show_in_timeline, false),
        featured: asBool(raw.featured, false),
        sort_order: asPositiveInt(raw.sort_order, 1),
        consent: asBool(raw.consent, true),
        hidden: asBool(raw.hidden, false),
      };
    }

    case 'jokes':
      return {
        quote: asText(raw.quote, 'Catatan / kutipan', 1, 80),
        sort_order: asPositiveInt(raw.sort_order, 1),
        consent: asBool(raw.consent, true),
        hidden: asBool(raw.hidden, false),
      };

    case 'gallery': {
      const rotation = raw.rotation === undefined || raw.rotation === '' ? 0 : Number(raw.rotation);
      if (!Number.isFinite(rotation) || rotation < -5 || rotation > 5) {
        throw new Error('Rotasi harus di antara -5 sampai 5.');
      }
      const caption = asText(raw.caption, 'Caption galeri', 1, 100);
      return {
        photo_url: asRequiredMediaUrl(raw.photo_url, 'Foto galeri'),
        photo_path: asPhotoPath(raw.photo_path),
        alt: asText(raw.alt ?? caption, 'Teks alt foto', 5, 160),
        caption,
        sort_order: asPositiveInt(raw.sort_order, 1),
        rotation,
        consent: asBool(raw.consent, true),
        hidden: asBool(raw.hidden, false),
      };
    }

    case 'videos': {
      const title = asText(raw.title, 'Judul video', 1, 120);
      const slugRaw = typeof raw.slug === 'string' && raw.slug.trim() ? raw.slug.trim() : slugify(title);
      if (!/^[a-z0-9-]+$/.test(slugRaw)) throw new Error('Slug video tidak valid.');
      const kind = raw.kind === 'story' ? 'story' : 'ambient';
      const hasSpeech = asBool(raw.has_speech, false);
      const transcript = asOptionalText(raw.transcript, 'Transkrip', 2000);
      const captionsUrl = asOptionalMediaUrl(raw.captions_url, 'URL subtitle/caption');
      if (hasSpeech && !transcript && !captionsUrl) {
        throw new Error('Transkrip atau URL subtitle wajib diisi jika video memiliki ucapan.');
      }
      return {
        slug: slugRaw,
        title,
        kind,
        poster_url: asRequiredMediaUrl(raw.poster_url, 'Poster video'),
        poster_path: asPhotoPath(raw.poster_path),
        mp4_url: asRequiredMediaUrl(raw.mp4_url, 'URL video MP4 eksternal'),
        webm_url: asOptionalMediaUrl(raw.webm_url, 'URL video WebM eksternal'),
        aspect: asText(raw.aspect ?? '16/9', 'Rasio aspek', 3, 16),
        has_speech: hasSpeech,
        transcript,
        captions_url: captionsUrl,
        source_ready: asBool(raw.source_ready, true),
        consent: asBool(raw.consent, true),
        hidden: asBool(raw.hidden, false),
      };
    }
  }
}
