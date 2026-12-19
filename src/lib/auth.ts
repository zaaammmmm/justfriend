import crypto from 'node:crypto';
import type { AstroCookies } from 'astro';

export const SESSION_COOKIE = 'jf_edit_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 hari

function readEnv(key: string): string {
  const metaEnv = (import.meta as { env?: Record<string, string | undefined> }).env;
  return (process.env[key] ?? metaEnv?.[key] ?? '').trim();
}

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function getSigningSecret(): string {
  const explicit = readEnv('SESSION_SECRET');
  if (explicit) return explicit;
  // shortcut: fallback ke hash env lain saat dev lokal, isi SESSION_SECRET di production
  const fallback = `${readEnv('ADMIN_PASSWORD')}:${readEnv('SUPABASE_SECRET_KEY')}`;
  return crypto.createHash('sha256').update(fallback, 'utf8').digest('hex');
}

export function isPasswordConfigured(): boolean {
  return Boolean(readEnv('ADMIN_PASSWORD'));
}

export function verifyPassword(input: string, expected = readEnv('ADMIN_PASSWORD')): boolean {
  const trimmedExpected = expected.trim();
  if (!trimmedExpected || typeof input !== 'string') return false;
  return crypto.timingSafeEqual(sha256(input), sha256(trimmedExpected));
}

export function createSessionToken(nowMs = Date.now(), secret = getSigningSecret()): string {
  const expiresAt = Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `v1.${expiresAt}.${nonce}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
  nowMs = Date.now(),
  secret = getSigningSecret(),
): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return false;
  const [, expRaw, nonce, sig] = parts;
  const expiresAt = Number(expRaw);
  if (!Number.isInteger(expiresAt) || expiresAt <= Math.floor(nowMs / 1000)) return false;
  if (!nonce || !sig) return false;

  const payload = `v1.${expRaw}.${nonce}`;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const actualBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function isAuthenticated(cookies: AstroCookies): boolean {
  return verifySessionToken(cookies.get(SESSION_COOKIE)?.value);
}

export function setSessionCookie(cookies: AstroCookies, secure: boolean): void {
  cookies.set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(cookies: AstroCookies, secure: boolean): void {
  cookies.delete(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
  });
}
