// Free GitHub login for the /admin panel (Cloudflare Pages Function).
// Needs two secret variables in Cloudflare Pages: GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.
export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  if (!env.GITHUB_CLIENT_ID) return new Response('GITHUB_CLIENT_ID is not set in Cloudflare Pages.', { status: 500 });
  const state = crypto.randomUUID();
  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: url.origin + '/api/callback',
    scope: 'repo,user',
    state,
  });
  return new Response(null, {
    status: 302,
    headers: {
      Location: 'https://github.com/login/oauth/authorize?' + params.toString(),
      'Set-Cookie': 'pw_state=' + state + '; HttpOnly; Secure; Path=/; Max-Age=600; SameSite=Lax',
    },
  });
}
