import { getCollection } from 'astro:content';
import { getImage } from 'astro:assets';
import sequencePhoto from '../content/moments/moment-5.png';
import closingPhoto from '../content/moments/moment-7.png';
import {
  getAdminSupabase,
  getPublicSupabase,
  isAdminSupabaseConfigured,
  isSupabaseConfigured,
} from './supabase';
import {
  DEFAULT_SECTIONS,
  type GalleryItem,
  type JokeItem,
  type MemberItem,
  type MomentItem,
  type SectionKey,
  type SiteData,
  type SiteSections,
  type VideoItem,
} from './types';

function mergeSections(
  rows: Array<{ section_key: string; content: Record<string, string> | null; photo_url: string | null; photo_path: string | null }>,
): SiteSections {
  const sections: SiteSections = {
    hero: { ...DEFAULT_SECTIONS.hero },
    opening: { ...DEFAULT_SECTIONS.opening },
    visual: { ...DEFAULT_SECTIONS.visual },
    middle: { ...DEFAULT_SECTIONS.middle },
    late: { ...DEFAULT_SECTIONS.late },
    scroll_word: { ...DEFAULT_SECTIONS.scroll_word },
    closing: { ...DEFAULT_SECTIONS.closing },
  };

  for (const row of rows) {
    const key = row.section_key as SectionKey;
    const c = row.content ?? {};
    if (key === 'hero') {
      sections.hero = {
        ...sections.hero,
        ...c,
        foregroundUrl: c.foregroundUrl || null,
        foregroundPath: c.foregroundPath || null,
        photoUrl: row.photo_url || sections.hero.photoUrl,
        photoPath: row.photo_path ?? null,
      };
    } else if (key === 'opening') {
      sections.opening = { ...sections.opening, ...c };
    } else if (key === 'visual') {
      sections.visual = {
        ...sections.visual,
        ...c,
        photoUrl: row.photo_url || sections.visual.photoUrl,
        photoPath: row.photo_path ?? null,
      };
    } else if (key === 'middle') {
      sections.middle = { ...sections.middle, ...c };
    } else if (key === 'late') {
      sections.late = { ...sections.late, ...c };
    } else if (key === 'scroll_word') {
      sections.scroll_word = { ...sections.scroll_word, ...c };
    } else if (key === 'closing') {
      sections.closing = {
        ...sections.closing,
        ...c,
        photoUrl: row.photo_url || sections.closing.photoUrl,
        photoPath: row.photo_path ?? null,
      };
    }
  }
  return sections;
}

async function loadLocalFallback(supabaseError?: string): Promise<SiteData> {
  const [rawMembers, rawMoments, rawJokes, rawGallery, rawVideos, seqImg, closeImg] =
    await Promise.all([
      getCollection('members'),
      getCollection('moments'),
      getCollection('jokes'),
      getCollection('gallery'),
      getCollection('videos'),
      getImage({ src: sequencePhoto, width: 1600, format: 'webp', quality: 82 }),
      getImage({ src: closingPhoto, width: 1600, format: 'webp', quality: 78 }),
    ]);

  const members: MemberItem[] = rawMembers
    .filter((m) => m.data.consent && !m.data.hidden)
    .map((m, i) => ({
      id: m.id,
      name: m.data.name,
      nickname: m.data.nickname,
      fact: m.data.fact,
      role: m.data.role,
      quote: m.data.quote,
      photoUrl: m.data.photo.src,
      photoPath: null,
      alt: m.data.alt,
      signaturePath: m.data.signaturePath ?? null,
      sortOrder: i + 1,
      consent: m.data.consent,
      hidden: m.data.hidden,
    }));

  const moments: MomentItem[] = rawMoments
    .filter((m) => m.data.consent && !m.data.hidden)
    .sort((a, b) => a.data.date.localeCompare(b.data.date))
    .map((m, i) => ({
      id: m.id,
      slug: m.data.slug,
      date: m.data.date,
      dateLabel: m.data.dateLabel,
      title: m.data.title,
      story: m.data.story,
      photoUrl: m.data.photo.src,
      photoPath: null,
      alt: m.data.alt,
      caption: m.data.caption ?? null,
      showInTimeline: m.data.showInTimeline,
      featured: m.data.featured,
      sortOrder: i + 1,
      consent: m.data.consent,
      hidden: m.data.hidden,
    }));

  const jokes: JokeItem[] = rawJokes
    .filter((j) => j.data.consent && !j.data.hidden)
    .sort((a, b) => a.data.order - b.data.order)
    .map((j) => ({
      id: j.id,
      quote: j.data.quote,
      sortOrder: j.data.order,
      consent: j.data.consent,
      hidden: j.data.hidden,
    }));

  const gallery: GalleryItem[] = rawGallery
    .filter((g) => g.data.consent && !g.data.hidden)
    .sort((a, b) => a.data.order - b.data.order)
    .map((g) => ({
      id: g.id,
      photoUrl: g.data.photo.src,
      photoPath: null,
      alt: g.data.alt,
      caption: g.data.caption,
      sortOrder: g.data.order,
      rotation: g.data.rotation,
      consent: g.data.consent,
      hidden: g.data.hidden,
    }));

  const videos: VideoItem[] = rawVideos
    .filter((v) => v.data.consent && !v.data.hidden)
    .sort((a, b) => a.data.kind.localeCompare(b.data.kind))
    .map((v) => ({
      id: v.id,
      slug: v.data.slug,
      title: v.data.title,
      kind: v.data.kind,
      posterUrl: v.data.poster.src,
      posterPath: null,
      mp4Url: v.data.mp4,
      webmUrl: v.data.webm ?? null,
      aspect: v.data.aspect,
      hasSpeech: v.data.hasSpeech,
      transcript: v.data.transcript ?? null,
      captionsUrl: v.data.captions ?? null,
      sourceReady: v.data.sourceReady,
      consent: v.data.consent,
      hidden: v.data.hidden,
    }));

  return {
    source: 'local',
    supabaseError,
    sections: {
      ...DEFAULT_SECTIONS,
      visual: { ...DEFAULT_SECTIONS.visual, photoUrl: seqImg.src },
      closing: { ...DEFAULT_SECTIONS.closing, photoUrl: closeImg.src },
    },
    members,
    moments,
    timelineMoments: moments.filter((m) => m.showInTimeline),
    featuredMoments: moments.filter((m) => m.featured).slice(0, 7),
    jokes,
    gallery,
    videos,
  };
}

export async function loadSiteData(options: { includeHidden?: boolean } = {}): Promise<SiteData> {
  const { includeHidden = false } = options;
  const canQuery = includeHidden ? isAdminSupabaseConfigured() : isSupabaseConfigured();
  if (!canQuery) {
    return loadLocalFallback(
      includeHidden
        ? 'SUPABASE_URL atau SUPABASE_SECRET_KEY belum diisi di environment variables.'
        : undefined,
    );
  }

  try {
    const client = includeHidden ? getAdminSupabase() : getPublicSupabase();
    const [sectionsRes, membersRes, momentsRes, jokesRes, galleryRes, videosRes] =
      await Promise.all([
        client.from('site_sections').select('section_key, content, photo_url, photo_path'),
        client
          .from('members')
          .select('id, name, nickname, fact, role, quote, photo_url, photo_path, alt, signature_path, sort_order, consent, hidden')
          .order('sort_order', { ascending: true })
          .order('id', { ascending: true }),
        client
          .from('moments')
          .select('id, slug, date, date_label, title, story, photo_url, photo_path, alt, caption, show_in_timeline, featured, sort_order, consent, hidden')
          .order('date', { ascending: true })
          .order('sort_order', { ascending: true }),
        client
          .from('jokes')
          .select('id, quote, sort_order, consent, hidden')
          .order('sort_order', { ascending: true })
          .order('id', { ascending: true }),
        client
          .from('gallery')
          .select('id, photo_url, photo_path, alt, caption, sort_order, rotation, consent, hidden')
          .order('sort_order', { ascending: true })
          .order('id', { ascending: true }),
        client
          .from('videos')
          .select('id, slug, title, kind, poster_url, poster_path, mp4_url, webm_url, aspect, has_speech, transcript, captions_url, source_ready, consent, hidden')
          .order('kind', { ascending: true })
          .order('id', { ascending: true }),
      ]);

    const firstError = [
      sectionsRes.error,
      membersRes.error,
      momentsRes.error,
      jokesRes.error,
      galleryRes.error,
      videosRes.error,
    ].find(Boolean);

    if (firstError) {
      return loadLocalFallback(`Query Supabase gagal: ${firstError.message}`);
    }

    const sections = mergeSections((sectionsRes.data ?? []) as Array<{
      section_key: string;
      content: Record<string, string> | null;
      photo_url: string | null;
      photo_path: string | null;
    }>);

    const members: MemberItem[] = (membersRes.data ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      nickname: r.nickname,
      fact: r.fact,
      role: r.role,
      quote: r.quote,
      photoUrl: r.photo_url,
      photoPath: r.photo_path,
      alt: r.alt,
      signaturePath: r.signature_path,
      sortOrder: r.sort_order,
      consent: r.consent,
      hidden: r.hidden,
    }));

    const moments: MomentItem[] = (momentsRes.data ?? []).map((r) => ({
      id: r.id,
      slug: r.slug,
      date: r.date,
      dateLabel: r.date_label,
      title: r.title,
      story: r.story,
      photoUrl: r.photo_url,
      photoPath: r.photo_path,
      alt: r.alt,
      caption: r.caption,
      showInTimeline: r.show_in_timeline,
      featured: r.featured,
      sortOrder: r.sort_order,
      consent: r.consent,
      hidden: r.hidden,
    }));

    const jokes: JokeItem[] = (jokesRes.data ?? []).map((r) => ({
      id: r.id,
      quote: r.quote,
      sortOrder: r.sort_order,
      consent: r.consent,
      hidden: r.hidden,
    }));

    const gallery: GalleryItem[] = (galleryRes.data ?? []).map((r) => ({
      id: r.id,
      photoUrl: r.photo_url,
      photoPath: r.photo_path,
      alt: r.alt,
      caption: r.caption,
      sortOrder: r.sort_order,
      rotation: r.rotation,
      consent: r.consent,
      hidden: r.hidden,
    }));

    const videos: VideoItem[] = (videosRes.data ?? []).map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      kind: r.kind as 'ambient' | 'story',
      posterUrl: r.poster_url,
      posterPath: r.poster_path,
      mp4Url: r.mp4_url,
      webmUrl: r.webm_url,
      aspect: r.aspect,
      hasSpeech: r.has_speech,
      transcript: r.transcript,
      captionsUrl: r.captions_url,
      sourceReady: r.source_ready,
      consent: r.consent,
      hidden: r.hidden,
    }));

    return {
      source: 'supabase',
      sections,
      members,
      moments,
      timelineMoments: moments.filter((m) => m.showInTimeline && m.consent && !m.hidden),
      featuredMoments: moments.filter((m) => m.featured && m.consent && !m.hidden).slice(0, 7),
      jokes,
      gallery,
      videos,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gagal menghubungi Supabase.';
    return loadLocalFallback(message);
  }
}
