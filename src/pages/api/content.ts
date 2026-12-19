import type { APIRoute } from 'astro';
import { isAuthenticated } from '../../lib/auth';
import { getAdminSupabase, isAdminSupabaseConfigured, MEDIA_BUCKET } from '../../lib/supabase';
import {
  isAllowedTable,
  isSafeStoragePath,
  validateTablePayload,
  type ContentTable,
} from '../../lib/validation';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function getStoragePathField(table: ContentTable): 'photo_path' | 'poster_path' | null {
  if (table === 'jokes') return null;
  if (table === 'videos') return 'poster_path';
  return 'photo_path';
}

async function removeStorageFile(path: unknown): Promise<void> {
  if (!isSafeStoragePath(path)) return;
  const supabase = getAdminSupabase();
  await supabase.storage.from(MEDIA_BUCKET).remove([path]);
}

function guard(cookies: Parameters<typeof isAuthenticated>[0]): Response | null {
  if (!isAuthenticated(cookies)) return json({ error: 'Sesi tidak valid. Silakan login ulang.' }, 401);
  if (!isAdminSupabaseConfigured()) return json({ error: 'Supabase secret key belum diatur di server.' }, 503);
  return null;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const denied = guard(cookies);
  if (denied) return denied;

  let body: { table?: unknown; data?: Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Body JSON tidak valid.' }, 400);
  }

  if (!isAllowedTable(body.table) || !body.data || typeof body.data !== 'object') {
    return json({ error: 'Parameter table atau data tidak valid.' }, 400);
  }

  let validated: Record<string, unknown>;
  try {
    validated = validateTablePayload(body.table, body.data);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Validasi gagal.' }, 400);
  }

  const supabase = getAdminSupabase();
  if (body.table === 'site_sections') {
    const sectionKey = String(validated.section_key ?? '');
    const existing = await supabase
      .from('site_sections')
      .select('photo_path, content')
      .eq('section_key', sectionKey)
      .maybeSingle();
    const prevPhoto = existing.data?.photo_path ?? null;
    const prevFg = (existing.data?.content as Record<string, string | null> | null)?.foregroundPath ?? null;
    const nextFg = (validated.content as Record<string, string | null> | null)?.foregroundPath ?? null;

    const { data, error } = await supabase
      .from('site_sections')
      .upsert(validated, { onConflict: 'section_key' })
      .select()
      .single();
    if (error) return json({ error: error.message }, 400);

    if (prevPhoto && prevPhoto !== validated.photo_path) await removeStorageFile(prevPhoto);
    if (prevFg && prevFg !== nextFg) await removeStorageFile(prevFg);
    return json({ item: data }, 200);
  }

  const { data, error } = await supabase.from(body.table).insert(validated).select().single();
  if (error) return json({ error: error.message }, 400);
  return json({ item: data }, 201);
};

export const PATCH: APIRoute = async ({ request, cookies }) => {
  const denied = guard(cookies);
  if (denied) return denied;

  let body: { table?: unknown; id?: unknown; data?: Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Body JSON tidak valid.' }, 400);
  }

  if (!isAllowedTable(body.table) || !body.data || typeof body.data !== 'object') {
    return json({ error: 'Parameter table atau data tidak valid.' }, 400);
  }

  const supabase = getAdminSupabase();

  // Shortcut toggle hidden tanpa kirim ulang seluruh payload.
  if (
    body.table !== 'site_sections' &&
    Object.keys(body.data).length === 1 &&
    typeof body.data.hidden === 'boolean'
  ) {
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) return json({ error: 'ID tidak valid.' }, 400);
    const { data, error } = await supabase
      .from(body.table)
      .update({ hidden: body.data.hidden })
      .eq('id', id)
      .select()
      .single();
    if (error) return json({ error: error.message }, 400);
    return json({ item: data }, 200);
  }

  let validated: Record<string, unknown>;
  try {
    validated = validateTablePayload(body.table, body.data);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Validasi gagal.' }, 400);
  }

  if (body.table === 'site_sections') {
    const sectionKey = String(validated.section_key ?? '');
    const existing = await supabase
      .from('site_sections')
      .select('photo_path, content')
      .eq('section_key', sectionKey)
      .maybeSingle();
    const prevPhoto = existing.data?.photo_path ?? null;
    const prevFg = (existing.data?.content as Record<string, string | null> | null)?.foregroundPath ?? null;
    const nextFg = (validated.content as Record<string, string | null> | null)?.foregroundPath ?? null;

    const { data, error } = await supabase
      .from('site_sections')
      .upsert(validated, { onConflict: 'section_key' })
      .select()
      .single();
    if (error) return json({ error: error.message }, 400);

    if (prevPhoto && prevPhoto !== validated.photo_path) await removeStorageFile(prevPhoto);
    if (prevFg && prevFg !== nextFg) await removeStorageFile(prevFg);
    return json({ item: data }, 200);
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) return json({ error: 'ID tidak valid.' }, 400);

  const pathField = getStoragePathField(body.table);
  let previousPath: string | null = null;
  if (pathField) {
    const existing = await supabase.from(body.table).select(pathField).eq('id', id).maybeSingle();
    previousPath = (existing.data as Record<string, string | null> | null)?.[pathField] ?? null;
  }

  const { data, error } = await supabase
    .from(body.table)
    .update(validated)
    .eq('id', id)
    .select()
    .single();
  if (error) return json({ error: error.message }, 400);

  if (pathField && previousPath && previousPath !== validated[pathField]) {
    await removeStorageFile(previousPath);
  }

  return json({ item: data }, 200);
};

export const DELETE: APIRoute = async ({ request, cookies }) => {
  const denied = guard(cookies);
  if (denied) return denied;

  let body: { table?: unknown; id?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Body JSON tidak valid.' }, 400);
  }

  if (!isAllowedTable(body.table) || body.table === 'site_sections') {
    return json({ error: 'Tabel tidak dapat dihapus.' }, 400);
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) return json({ error: 'ID tidak valid.' }, 400);

  const supabase = getAdminSupabase();
  const pathField = getStoragePathField(body.table);
  let oldPath: string | null = null;
  if (pathField) {
    const existing = await supabase.from(body.table).select(pathField).eq('id', id).maybeSingle();
    oldPath = (existing.data as Record<string, string | null> | null)?.[pathField] ?? null;
  }

  const { error } = await supabase.from(body.table).delete().eq('id', id);
  if (error) return json({ error: error.message }, 400);

  if (oldPath) await removeStorageFile(oldPath);
  return json({ ok: true }, 200);
};
