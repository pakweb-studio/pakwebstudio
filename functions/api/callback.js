// Second half of the free GitHub login for /admin (Cloudflare Pages Function).
export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookie = (request.headers.get('Cookie') || '').match(/pw_state=([^;]+)/);
  const clear = 'pw_state=; HttpOnly; Secure; Path=/; Max-Age=0; SameSite=Lax';

  function page(status, payload) {
    const msg = 'authorization:github:' + status + ':' + JSON.stringify(payload);
    const html = '<!doctype html><meta charset="utf-8"><body><p>Signing you in…</p><script>(function(){' +
      'function receive(e){window.opener.postMessage(' + JSON.stringify(msg) + ',e.origin);window.removeEventListener("message",receive,false);window.close();}' +
      'window.addEventListener("message",receive,false);window.opener&&window.opener.postMessage("authorizing:github","*");})();</script></body>';
    return new Response(html, { headers: { 'Content-Type': 'text/html;charset=utf-8', 'Set-Cookie': clear } });
  }

  if (!code || !state || !cookie || cookie[1] !== state) return page('error', { message: 'Login check failed. Please close this window and try again.' });
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return page('error', { message: 'GitHub keys are not set in Cloudflare Pages.' });

  const r = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'pakweb-admin' },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: url.origin + '/api/callback' }),
  });
  const data = await r.json();
  if (!data.access_token) return page('error', { message: data.error_description || 'GitHub did not give a token.' });
  return page('success', { token: data.access_token, provider: 'github' });
}
