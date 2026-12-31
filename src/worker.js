const json = (d, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

async function isAdmin(request, env) {
  const enc = new TextEncoder();
  const hash = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)));
  const [a, b] = await Promise.all([hash(request.headers.get('x-admin-password') || ''), hash(encodeURIComponent(env.ADMIN_PASSWORD))]);
  return a.reduce((diff, v, i) => diff | (v ^ b[i]), 0) === 0;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const method = request.method;

    if (pathname === '/api/data' && method === 'GET') return json(await env.STORE.get('data', 'json'));

    const img = pathname.match(/^\/img\/([a-f0-9-]{36})$/);
    if (img && method === 'GET') {
      const body = await env.STORE.get('img:' + img[1], 'arrayBuffer');
      if (!body) return new Response('not found', { status: 404 });
      return new Response(body, { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, immutable' } });
    }

    if (!pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(request) : new Response('not found', { status: 404 });

    if (!env.ADMIN_PASSWORD) return json({ error: 'رمز مدیریت هنوز در Cloudflare تنظیم نشده است' }, 503);
    if (!(await isAdmin(request, env))) {
      await new Promise(r => setTimeout(r, 1000));
      return json({ error: 'رمز اشتباه است' }, 401);
    }

    if (pathname === '/api/login' && method === 'POST') return json({ ok: true });

    if (pathname === '/api/data' && method === 'PUT') {
      let data;
      try { data = await request.json(); } catch { return json({ error: 'داده نامعتبر' }, 400); }
      if (!Array.isArray(data?.products) || !data.settings) return json({ error: 'داده نامعتبر' }, 400);
      await env.STORE.put('data', JSON.stringify(data));
      return json({ ok: true });
    }

    if (pathname === '/api/images' && method === 'POST') {
      const body = await request.arrayBuffer();
      const head = new Uint8Array(body.slice(0, 2));
      if (body.byteLength > 3e6 || head[0] !== 0xff || head[1] !== 0xd8) return json({ error: 'عکس نامعتبر یا بزرگ است' }, 400);
      const id = crypto.randomUUID();
      await env.STORE.put('img:' + id, body);
      return json({ url: '/img/' + id });
    }

    return json({ error: 'not found' }, 404);
  },
};
