import crypto from 'node:crypto';
import type { APIRoute } from 'astro';
import { isAuthenticated } from '../../lib/auth';
import { getAdminSupabase, isAdminSupabaseConfigured, MEDIA_BUCKET } from '../../lib/supabase';
import { isAllowedFolder, isSafeStoragePath } from '../../lib/validation';

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

function isWebPBuffer(buf: Uint8Array): boolean {
  if (buf.byteLength < 12) return false;
  return (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && // RIFF
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50 // WEBP
  );
}

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isAuthenticated(cookies)) {
    return new Response(JSON.stringify({ error: 'Sesi tidak valid. Silakan login ulang.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!isAdminSupabaseConfigured()) {
    return new Response(JSON.stringify({ error: 'Supabase secret key belum diatur di server.' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return new Response(JSON.stringify({ error: 'Payload upload harus FormData.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const file = form.get('file');
  const folder = form.get('folder');
  const oldPath = form.get('oldPath');

  if (!(file instanceof File)) {
    return new Response(JSON.stringify({ error: 'File gambar wajib dikirim.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  if (!isAllowedFolder(folder)) {
    return new Response(JSON.stringify({ error: 'Folder tujuan tidak valid.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  if (file.size === 0 || file.size > MAX_BYTES) {
    return new Response(JSON.stringify({ error: 'Ukuran file WebP harus di antara 1 byte sampai 2 MB.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (file.type !== 'image/webp' || !isWebPBuffer(bytes)) {
    return new Response(JSON.stringify({ error: 'File harus berupa gambar WebP yang valid.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.webp`;
  const storagePath = `${folder}/${fileName}`;
  const supabase = getAdminSupabase();

  const { error: uploadError } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(storagePath, bytes, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    return new Response(JSON.stringify({ error: `Gagal upload ke Storage: ${uploadError.message}` }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Hapus file lama bila diganti agar kuota storage Supabase tidak bocor.
  if (isSafeStoragePath(oldPath)) {
    await supabase.storage.from(MEDIA_BUCKET).remove([oldPath]);
  }

  const { data: publicData } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(storagePath);

  return new Response(
    JSON.stringify({ url: publicData.publicUrl, path: storagePath, bytes: bytes.byteLength }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
};
