import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const MEDIA_BUCKET = 'media';

function readEnv(key: string): string {
  const metaEnv = (import.meta as { env?: Record<string, string | undefined> }).env;
  return (process.env[key] ?? metaEnv?.[key] ?? '').trim();
}

export function isSupabaseConfigured(): boolean {
  const url = readEnv('SUPABASE_URL');
  const pubKey = readEnv('SUPABASE_PUBLISHABLE_KEY') || readEnv('SUPABASE_ANON_KEY');
  return Boolean(url && pubKey);
}

export function isAdminSupabaseConfigured(): boolean {
  const url = readEnv('SUPABASE_URL');
  const secretKey = readEnv('SUPABASE_SECRET_KEY') || readEnv('SUPABASE_SERVICE_ROLE_KEY');
  return Boolean(url && secretKey);
}

export function getPublicSupabase(): SupabaseClient {
  const url = readEnv('SUPABASE_URL');
  const key = readEnv('SUPABASE_PUBLISHABLE_KEY') || readEnv('SUPABASE_ANON_KEY');
  if (!url || !key) {
    throw new Error('SUPABASE_URL atau SUPABASE_PUBLISHABLE_KEY belum diisi.');
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getAdminSupabase(): SupabaseClient {
  const url = readEnv('SUPABASE_URL');
  const key = readEnv('SUPABASE_SECRET_KEY') || readEnv('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) {
    throw new Error('SUPABASE_URL atau SUPABASE_SECRET_KEY belum diisi.');
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
