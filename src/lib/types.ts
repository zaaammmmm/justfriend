export type SectionKey =
  | 'hero'
  | 'opening'
  | 'visual'
  | 'middle'
  | 'late'
  | 'scroll_word'
  | 'closing';

export interface HeroSection {
  lead: string;
  title: string;
  pill: string;
  description: string;
  foregroundUrl: string | null;
  foregroundPath: string | null;
  photoUrl: string;
  photoPath: string | null;
}

export interface OpeningSection {
  line1: string;
  line2: string;
  line3: string;
}

export interface VisualSection {
  alt: string;
  photoUrl: string;
  photoPath: string | null;
}

export interface MiddleSection {
  leftText: string;
  rightText: string;
}

export interface LateSection {
  line1: string;
  line2: string;
}

export interface ScrollWordSection {
  kicker: string;
  title: string;
  caption: string;
}

export interface ClosingSection {
  headingLine1: string;
  headingLine2: string;
  body: string;
  signature: string;
  primaryCta: string;
  secondaryCta: string;
  photoUrl: string;
  photoPath: string | null;
}

export interface SiteSections {
  hero: HeroSection;
  opening: OpeningSection;
  visual: VisualSection;
  middle: MiddleSection;
  late: LateSection;
  scroll_word: ScrollWordSection;
  closing: ClosingSection;
}

export interface MemberItem {
  id: number | string;
  name: string;
  nickname: string;
  fact: string;
  role: string;
  quote: string;
  photoUrl: string;
  photoPath: string | null;
  alt: string;
  signaturePath: string | null;
  sortOrder: number;
  consent: boolean;
  hidden: boolean;
}

export interface MomentItem {
  id: number | string;
  slug: string;
  date: string;
  dateLabel: string;
  title: string;
  story: string;
  photoUrl: string;
  photoPath: string | null;
  alt: string;
  caption: string | null;
  showInTimeline: boolean;
  featured: boolean;
  sortOrder: number;
  consent: boolean;
  hidden: boolean;
}

export interface JokeItem {
  id: number | string;
  quote: string;
  sortOrder: number;
  consent: boolean;
  hidden: boolean;
}

export interface GalleryItem {
  id: number | string;
  photoUrl: string;
  photoPath: string | null;
  alt: string;
  caption: string;
  sortOrder: number;
  rotation: number;
  consent: boolean;
  hidden: boolean;
}

export interface VideoItem {
  id: number | string;
  slug: string;
  title: string;
  kind: 'ambient' | 'story';
  posterUrl: string;
  posterPath: string | null;
  mp4Url: string;
  webmUrl: string | null;
  aspect: string;
  hasSpeech: boolean;
  transcript: string | null;
  captionsUrl: string | null;
  sourceReady: boolean;
  consent: boolean;
  hidden: boolean;
}

export interface SiteData {
  source: 'supabase' | 'local';
  supabaseError?: string;
  sections: SiteSections;
  members: MemberItem[];
  moments: MomentItem[];
  timelineMoments: MomentItem[];
  featuredMoments: MomentItem[];
  jokes: JokeItem[];
  gallery: GalleryItem[];
  videos: VideoItem[];
}

export const DEFAULT_SECTIONS: SiteSections = {
  hero: {
    lead: 'Just',
    title: 'Friend',
    pill: 'Sampai kapan?',
    description:
      'Tentang orang-orang yang datang tanpa rencana, lalu entah bagaimana menjadi bagian dari hampir semua cerita.',
    foregroundUrl: null,
    foregroundPath: null,
    photoUrl: '/images/main.jpg',
    photoPath: null,
  },
  opening: {
    line1: 'Semua',
    line2: 'berawal',
    line3: 'dari hal sederhana.',
  },
  visual: {
    alt: 'Potret kebersamaan dalam arsip visual',
    photoUrl: '/images/main.jpg',
    photoPath: null,
  },
  middle: {
    leftText: 'Ada tawa.',
    rightText: 'Ada cerita.',
  },
  late: {
    line1: 'Tapi beberapa hal',
    line2: 'tetap tinggal.',
  },
  scroll_word: {
    kicker: 'Bukan tentang seberapa jauh kita pergi',
    title: 'Bersama.',
    caption: 'Ada cerita yang tetap tinggal.',
  },
  closing: {
    headingLine1: 'Jarak boleh bertambah.',
    headingLine2: 'Cerita jangan.',
    body: 'Kalau suatu hari kita lupa detailnya, semoga halaman kecil ini cukup untuk mengingatkan bahwa kita pernah ada di sini, bersama-sama. Dan bila nanti ada sesi berikutnya, semoga kita masih tahu cara menjemputnya dengan lembut.',
    signature: '— untuk kita, selalu.',
    primaryCta: 'Kembali ke awal',
    secondaryCta: 'Acak satu cerita',
    photoUrl: '/images/main.jpg',
    photoPath: null,
  },
};
