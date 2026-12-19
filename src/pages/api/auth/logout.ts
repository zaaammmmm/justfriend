import type { APIRoute } from 'astro';
import { clearSessionCookie } from '../../../lib/auth';

export const POST: APIRoute = async ({ cookies, url }) => {
  const secure = url.protocol === 'https:' || import.meta.env.PROD;
  clearSessionCookie(cookies, secure);
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
