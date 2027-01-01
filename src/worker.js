const json = (d, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

async function isAdmin(request, env) {
  const enc = new TextEncoder();
  const hash = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)));
  const [a, b] = await Promise.all([hash(request.headers.get('x-admin-password') || ''), hash(encodeURIComponent(env.ADMIN_PASSWORD))]);
  return a.reduce((diff, v, i) => diff | (v ^ b[i]), 0) === 0;
}

// API بله با تلگرام سازگار است
const CHANNELS = {
  telegram: { title: 'تلگرام', base: 'https://api.telegram.org', token: 'TELEGRAM_BOT_TOKEN', key: 'tg-chat' },
  bale: { title: 'بله', base: 'https://tapi.bale.ai', token: 'BALE_BOT_TOKEN', key: 'bale-chat' },
};
const bot = async (env, ch, method, body) => {
  const r = await fetch(`${ch.base}/bot${env[ch.token]}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(8000) });
  const d = await r.json();
  if (!d.ok) throw new Error(d.description || 'bot error');
  return d.result;
};
async function notifyOwner(env, text) {
  const sent = await Promise.all(Object.values(CHANNELS).map(async ch => {
    if (!env[ch.token]) return false;
    try {
      const chat = await env.STORE.get(ch.key);
      if (!chat) return false;
      await bot(env, ch, 'sendMessage', { chat_id: chat, text: text.slice(0, 4000) });
      return true;
    } catch { return false; }
  }));
  return sent.some(Boolean);
}

// محدودیت ساده برای جلوگیری از ثبت سفارش پشت سر هم
const recent = new Map();
function tooMany(ip) {
  const now = Date.now(), list = (recent.get(ip) || []).filter(t => now - t < 600000);
  list.push(now); recent.set(ip, list);
  return list.length > 5;
}

// قیمت‌ها همیشه از اطلاعات فروشگاه حساب می‌شوند، نه از مرورگر مشتری
async function createOrder(request, env) {
  let o;
  try { const raw = await request.text(); if (raw.length > 10000) throw 0; o = JSON.parse(raw); } catch { return json({ error: 'سفارش نامعتبر است' }, 400); }
  const clean = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  const c = { name: clean(o?.name, 80), phone: clean(o?.phone, 20), address: clean(o?.address, 400), zip: clean(o?.zip, 20), ref: clean(o?.ref, 40) };
  if (Object.values(c).some(v => !v) || !Array.isArray(o.items) || !o.items.length || o.items.length > 30) return json({ error: 'اطلاعات سفارش کامل نیست' }, 400);
  const data = await env.STORE.get('data', 'json');
  if (!data) return json({ error: 'فروشگاه هنوز تنظیم نشده است' }, 409);
  const items = [];
  for (const i of o.items) {
    const p = data.products.find(x => x.id === i?.id), qty = Number(i?.qty);
    if (!p || !p.sizes.includes(i.size) || !p.colors.includes(i.color) || !Number.isInteger(qty) || qty < 1 || qty > 20) return json({ error: 'یکی از کالاها دیگر موجود نیست؛ صفحه را دوباره باز کنید' }, 409);
    items.push({ name: p.name, size: i.size, color: i.color, qty, price: p.price });
  }
  const ship = data.settings.shipping[Number(o.ship)];
  if (!ship) return json({ error: 'روش ارسال را دوباره انتخاب کنید' }, 400);
  if (tooMany(request.headers.get('cf-connecting-ip') || '')) return json({ error: 'تعداد سفارش‌ها زیاد است؛ چند دقیقه بعد دوباره تلاش کنید' }, 429);

  const total = items.reduce((a, i) => a + i.price * i.qty, ship[1]);
  const order = { number: crypto.randomUUID().slice(0, 6).toUpperCase(), date: new Date().toISOString(), test: !!data.settings.testMode, items, ship, total, ...c };
  const toman = n => n.toLocaleString('fa-IR') + ' تومان';
  order.notified = await notifyOwner(env, [`🛍 سفارش جدید ${order.number}${order.test ? ' (آزمایشی)' : ''}`,
    ...items.map(i => `- ${i.name} | سایز ${i.size} | ${i.color} | تعداد ${i.qty} | ${toman(i.price * i.qty)}`),
    `ارسال: ${ship[0]} (${toman(ship[1])})`, `مبلغ کل: ${toman(total)}`, `نام: ${c.name}`, `موبایل: ${c.phone}`, `آدرس: ${c.address}`, `کد پستی: ${c.zip}`, `کد پیگیری: ${c.ref}`,
    '⚠️ قبل از ارسال، واریز را در اپ بانک بررسی کنید.'].join('\n'));
  await env.STORE.put('order:' + order.date + ':' + order.number, JSON.stringify(order));
  return json({ number: order.number, total });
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

    if (pathname === '/api/order' && method === 'POST') return createOrder(request, env);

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

    if (pathname === '/api/orders' && method === 'GET') {
      // کلیدها بر اساس تاریخ مرتب‌اند؛ ۵۰ سفارش آخر
      let keys = [], cursor;
      do { const page = await env.STORE.list({ prefix: 'order:', cursor }); keys.push(...page.keys.map(k => k.name)); cursor = page.list_complete ? null : page.cursor; } while (cursor);
      const orders = await Promise.all(keys.slice(-50).reverse().map(async key => ({ key, ...(await env.STORE.get(key, 'json')) })));
      return json(orders);
    }
    if (pathname === '/api/orders' && method === 'DELETE') {
      const key = new URL(request.url).searchParams.get('key') || '';
      if (!key.startsWith('order:')) return json({ error: 'نامعتبر' }, 400);
      await env.STORE.delete(key);
      return json({ ok: true });
    }
    const m = pathname.match(/^\/api\/(telegram|bale)\/(find|save)$/);
    if (m && method === 'POST') {
      const ch = CHANNELS[m[1]];
      if (!env[ch.token]) return json({ error: ch.token + ' هنوز در Cloudflare تنظیم نشده است' }, 503);
      try {
        if (m[2] === 'find') {
          const updates = await bot(env, ch, 'getUpdates');
          const chat = updates.map(u => u.message?.chat).filter(c => c?.type === 'private').pop();
          if (!chat) return json({ error: `اول در ${ch.title} به ربات خودتان Start بزنید و یک پیام بفرستید` }, 404);
          return json({ id: chat.id, name: [chat.first_name, chat.last_name].filter(Boolean).join(' ') || chat.username || String(chat.id) });
        }
        const { id } = await request.json();
        if (!Number.isInteger(id)) return json({ error: 'نامعتبر' }, 400);
        await bot(env, ch, 'sendMessage', { chat_id: id, text: '✅ نوتیف سفارش‌های NEXORMODE فعال شد.' });
        await env.STORE.put(ch.key, String(id));
        return json({ ok: true });
      } catch { return json({ error: `ارتباط با ${ch.title} ناموفق بود؛ توکن ربات را بررسی کنید` }, 502); }
    }

    return json({ error: 'not found' }, 404);
  },
};
