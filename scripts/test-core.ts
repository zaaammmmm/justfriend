import assert from 'node:assert/strict';
import test from 'node:test';
import { createSessionToken, verifyPassword, verifySessionToken } from '../src/lib/auth.ts';
import { isSafeMediaUrl, isSafeStoragePath, validateTablePayload } from '../src/lib/validation.ts';

test('auth: verifyPassword checks exact secret safely', () => {
  assert.equal(verifyPassword('pondokalya', 'pondokalya'), true);
  assert.equal(verifyPassword('salah', 'pondokalya'), false);
  assert.equal(verifyPassword('pondokalya', ''), false);
});

test('auth: HMAC session token validates, rejects tamper and expiry', () => {
  const now = 1_700_000_000_000;
  const secret = 'test-session-secret-32-chars-minimum';
  const token = createSessionToken(now, secret);
  assert.equal(verifySessionToken(token, now + 1000, secret), true);
  assert.equal(verifySessionToken(`${token}x`, now + 1000, secret), false);
  assert.equal(verifySessionToken(token, now + 1000, 'wrong-secret'), false);
  assert.equal(verifySessionToken(token, now + 8 * 86_400 * 1000, secret), false);
});

test('validation: blocks unsafe URLs and storage path traversal', () => {
  assert.equal(isSafeMediaUrl('https://cdn.example.com/clip.mp4'), true);
  assert.equal(isSafeMediaUrl('/images/main.jpg'), true);
  assert.equal(isSafeMediaUrl('http://insecure.example.com/a.mp4'), false);
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaUrl('//evil.com/x.png'), false);

  assert.equal(isSafeStoragePath('members/170000-abcdef.webp'), true);
  assert.equal(isSafeStoragePath('members/../secret.webp'), false);
  assert.equal(isSafeStoragePath('members/photo.png'), false);
});

test('validation: enforces video external URL and transcript rules', () => {
  const ok = validateTablePayload('videos', {
    title: 'Sore',
    mp4_url: 'https://cdn.example.com/sore.mp4',
    poster_url: 'https://proj.supabase.co/storage/v1/object/public/media/videos/p.webp',
    poster_path: 'videos/p.webp',
    has_speech: false,
  });
  assert.equal(ok.slug, 'sore');

  assert.throws(() =>
    validateTablePayload('videos', {
      title: 'Bicara',
      mp4_url: 'https://cdn.example.com/talk.mp4',
      poster_url: '/images/main.jpg',
      has_speech: true,
    }),
  );
});
