import type { APIRoute } from 'astro';
import { isPasswordConfigured, setSessionCookie, verifyPassword } from '../../../lib/auth';

export const POST: APIRoute = async ({ request, cookies, url }) => {
  if (!isPasswordConfigured()) {
    return new Response(
      JSON.stringify({ error: 'ADMIN_PASSWORD belum diatur di server.' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } },
    );
  }

  let password = '';
  try {
    const body = (await request.json()) as { password?: unknown };
    if (typeof body.password === 'string') password = body.password;
  } catch {
    return new Response(
      JSON.stringify({ error: 'Body JSON tidak valid.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  if (!verifyPassword(password)) {
    return new Response(
      JSON.stringify({ error: 'Password salah.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const secure = url.protocol === 'https:' || import.meta.env.PROD;
  setSessionCookie(cookies, secure);
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
