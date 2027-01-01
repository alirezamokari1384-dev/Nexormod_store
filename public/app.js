let DATA = DEFAULT_DATA;
let cart = []; try { const c = JSON.parse(localStorage.getItem('nx-cart2')); if (Array.isArray(c)) cart = c; } catch (e) {}

function notify(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(window.toastTimer); window.toastTimer = setTimeout(() => el.classList.remove('show'), 2600); }
const product = id => DATA.products.find(p => p.id === id);
const catName = k => (CATEGORIES.find(c => c[0] === k) || [])[1] || '';
const available = p => p.sizes.length && p.colors.length;

function card(p) {
  return `<article class="product"><a href="#p/${esc(p.id)}"><div class="product-photo">${p.images[0] ? `<img loading="lazy" src="${esc(p.images[0])}" alt="${esc(p.name)}">` : ''}</div>
  <div class="product-info"><h3>${esc(p.name)}</h3><div class="product-meta"><span>${esc(catName(p.cat))}</span><span class="price">${money(p.price)}</span></div><span class="add">${available(p) ? 'مشاهده و خرید' : 'ناموجود'}</span></div></a></article>`;
}
const grid = list => list.length ? list.map(card).join('') : '<p>هنوز محصولی در این بخش نیست.</p>';

function renderHome() {
  const q = $('q').value.trim();
  $('home-grid').innerHTML = grid(q ? DATA.products.filter(p => p.name.includes(q)) : DATA.products.slice(0, 8));
  $('cats').innerHTML = CATEGORIES.map(([k, n]) => {
    const p = DATA.products.find(x => x.cat === k && x.images[0]), own = DATA.settings.banners?.['cat_' + k];
    const src = /^\/img\/[a-f0-9-]{36}$/.test(own || '') ? own : p?.images[0];
    return `<a class="category" href="#c/${k}">${src ? `<img loading="lazy" src="${esc(src)}" alt="">` : ''}<span>${n}</span></a>`;
  }).join('');
}

function renderProduct(p) {
  const options = a => a.map(v => `<option>${esc(v)}</option>`).join('');
  const rows = (p.chart || '').split('\n').filter(r => r.trim()).map(r => r.split(/[|,،]/));
  $('page').innerHTML = `<div class="wrap"><a class="textlink" href="#c/${esc(p.cat)}">→ ${esc(catName(p.cat))}</a>
  <div class="detail"><div><div class="main-photo">${p.images[0] ? `<img id="main-img" src="${esc(p.images[0])}" alt="${esc(p.name)}">` : ''}</div>
  <small>برای زوم روی عکس بزنید</small><div class="thumbs">${p.images.map(u => `<img src="${esc(u)}" alt="">`).join('')}</div></div>
  <div><h1>${esc(p.name)}</h1><div class="detail-price">${money(p.price)}</div><p class="desc">${esc(p.desc)}</p>
  ${available(p) ? `<label>سایز<select id="size"><option value="">انتخاب سایز</option>${options(p.sizes)}</select></label>
  <label>رنگ<select id="color"><option value="">انتخاب رنگ</option>${options(p.colors)}</select></label>
  <button class="goldbtn wide" id="buy">افزودن به سبد</button>` : '<p class="desc">این محصول فعلاً ناموجود است.</p>'}
  ${rows.length ? `<h3>جدول سایزبندی</h3><div class="chart"><table>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c.trim())}</td>`).join('')}</tr>`).join('')}</table></div>` : ''}</div></div></div>`;
  const main = $('main-img');
  if (main) main.onclick = () => openZoom(main.src);
  $('page').querySelectorAll('.thumbs img').forEach(t => t.onclick = () => { main.src = t.getAttribute('src'); });
  if ($('buy')) $('buy').onclick = () => addCart(p, $('size').value, $('color').value);
}

function route(scroll = true) {
  const [type, id] = location.hash.slice(1).split('/');
  const p = type === 'p' && product(id);
  const inner = p || (type === 'c' && catName(id)) || type === 'sets' || type === 'terms';
  closeSheet();
  $('home-view').style.display = inner ? 'none' : '';
  $('page').style.display = inner ? 'block' : 'none';
  if (p) renderProduct(p);
  else if (type === 'sets') renderSets();
  else if (type === 'terms') $('page').innerHTML = `<div class="wrap"><a class="textlink" href="#home">→ خانه</a><h2>شرایط ارسال و تعویض</h2><p class="desc">${esc(DATA.settings.terms || DEFAULT_TERMS)}</p></div>`;
  else if (inner) $('page').innerHTML = `<div class="wrap"><a class="textlink" href="#categories">→ همه دسته‌ها</a><h2>${catName(id)}</h2><div class="product-grid">${grid(DATA.products.filter(x => x.cat === id))}</div></div>`;
  if (scroll) { if (inner) window.scrollTo({ top: 0, behavior: 'instant' }); else if (type) document.getElementById(type)?.scrollIntoView(); }
}

// ---------- زوم عکس: دو انگشت، دابل‌تپ، دکمه‌ها ----------
let z = 1, zx = 0, zy = 0, lastTap = 0; const points = new Map();
function applyZoom() { if (z <= 1) { z = 1; zx = zy = 0; } $('zoom-img').style.transform = `translate(${zx}px,${zy}px) scale(${z})`; }
const setZoom = v => { const n = Math.min(5, Math.max(1, v)); zx *= n / z; zy *= n / z; z = n; applyZoom(); };
function openZoom(src) { $('zoom-img').src = src; z = 1; applyZoom(); points.clear(); $('zoom').classList.add('open'); document.body.style.overflow = 'hidden'; }
function closeZoom() { $('zoom').classList.remove('open'); document.body.style.overflow = ''; }
const stage = $('zoom-stage');
stage.onpointerdown = e => {
  stage.setPointerCapture(e.pointerId); points.set(e.pointerId, [e.clientX, e.clientY]);
  if (points.size === 1) { if (Date.now() - lastTap < 300) setZoom(z > 1 ? 1 : 2.5); lastTap = Date.now(); }
};
stage.onpointermove = e => {
  const old = points.get(e.pointerId); if (!old) return;
  const dist = () => { const [a, b] = [...points.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  if (points.size === 2) { const before = dist(); points.set(e.pointerId, [e.clientX, e.clientY]); if (before) setZoom(z * dist() / before); }
  else { points.set(e.pointerId, [e.clientX, e.clientY]); if (z > 1) { zx += e.clientX - old[0]; zy += e.clientY - old[1]; applyZoom(); } }
};
stage.onpointerup = stage.onpointercancel = e => points.delete(e.pointerId);
stage.onwheel = e => { e.preventDefault(); setZoom(z * (e.deltaY < 0 ? 1.15 : 0.87)); };

// ---------- سبد و سفارش ----------
function addCart(p, size, color) {
  if (!size || !color) return notify('اول سایز و رنگ را انتخاب کنید');
  const f = cart.find(i => i.id === p.id && i.size === size && i.color === color);
  if (f) f.qty++; else cart.push({ id: p.id, size, color, qty: 1 });
  render(); notify(p.name + ' به سبد اضافه شد');
}
function change(i, d) { cart[i].qty += d; if (cart[i].qty < 1) cart.splice(i, 1); render(); }
function totals() {
  const sub = cart.reduce((a, i) => a + product(i.id).price * i.qty, 0), s = DATA.settings.shipping[$('ship').value];
  const ship = cart.length && s ? s[1] : 0; return { sub, ship, shipName: s ? s[0] : '', total: sub + ship };
}
function render() {
  try { localStorage.setItem('nx-cart2', JSON.stringify(cart)); } catch (e) {}
  $('count').textContent = fa(cart.reduce((a, i) => a + i.qty, 0));
  $('items').innerHTML = cart.length ? '' : '<p>سبد خرید خالی است.</p>';
  cart.forEach((i, n) => {
    const p = product(i.id), d = document.createElement('div'); d.className = 'item';
    d.innerHTML = `<div><span>${esc(p.name)}</span><small>سایز ${esc(i.size)} | ${esc(i.color)} | ${money(p.price)}</small></div><div class="qty"><button type="button">+</button><b>${fa(i.qty)}</b><button type="button">−</button></div>`;
    const [plus, minus] = d.querySelectorAll('button'); plus.onclick = () => change(n, 1); minus.onclick = () => change(n, -1); $('items').appendChild(d);
  });
  $('order').style.display = cart.length ? 'block' : 'none';
  const t = totals(); $('sub').textContent = money(t.sub); $('shipcost').textContent = money(t.ship); $('total').textContent = money(t.total);
}
function showCart() { render(); $('drawer').classList.add('open'); document.body.style.overflow = 'hidden'; }
function closeCart() { $('drawer').classList.remove('open'); document.body.style.overflow = ''; }
function orderText() {
  const f = $('order').elements, t = totals();
  return ['سفارش جدید NEXORMODE' + (DATA.settings.testMode ? ' (آزمایشی)' : ''),
    ...cart.map(i => { const p = product(i.id); return `- ${p.name} | سایز ${i.size} | ${i.color} | تعداد ${fa(i.qty)} | ${money(p.price * i.qty)}`; }),
    `ارسال: ${t.shipName} (${money(t.ship)})`, 'مبلغ کل: ' + money(t.total), 'نام: ' + f.name.value, 'موبایل: ' + f.phone.value,
    'آدرس: ' + f.address.value, 'کد پستی: ' + f.zip.value, 'کد پیگیری کارت به کارت: ' + f.ref.value].join('\n');
}
function copyText(t, msg) { navigator.clipboard.writeText(t).then(() => notify(msg), () => notify('کپی انجام نشد')); }
function toggleSearch() { $('searchbar').classList.toggle('open'); $('q').focus(); }

// بنرها: فقط آدرس عکس‌هایی که از پنل آپلود شده‌اند
function applyBanners(b) {
  const ok = u => /^\/img\/[a-f0-9-]{36}$/.test(u || '');
  if (ok(b.hero)) $('home').style.backgroundImage = `linear-gradient(90deg,#090909 0%,#090909db 36%,#09090922 100%),url('${b.hero}')`;
  if (ok(b.look)) document.querySelector('.look-image').style.backgroundImage = `url('${b.look}')`;
  document.querySelectorAll('.editorial-card img').forEach((img, i) => { const u = b['ed' + (i + 1)]; if (ok(u)) img.src = u; });
}

function apply() {
  const s = DATA.settings;
  cart = cart.filter(i => { const p = product(i.id); return p && p.sizes.includes(i.size) && p.colors.includes(i.color); });
  $('testbar').style.display = s.testMode ? '' : 'none';
  $('card-label').textContent = s.testMode ? 'شماره کارت (آزمایشی، واریز نکنید)' : 'شماره کارت';
  $('card').textContent = s.card; $('owner').textContent = s.owner;
  $('ship').innerHTML = s.shipping.map(([n, c], i) => `<option value="${i}">${esc(n)} - ${money(c)}</option>`).join('');
  applyBanners(s.banners || {});
  renderHome(); render();
}

$('q').addEventListener('input', () => { if (location.hash.match(/^#([cp]\/|sets|terms)/)) location.hash = 'new'; renderHome(); $('new').scrollIntoView(); });
$('ship').addEventListener('change', render);
$('order').addEventListener('submit', async e => {
  e.preventDefault(); if (!cart.length) return;
  const f = $('order').elements, btn = $('submit-order'), text = orderText();
  btn.disabled = true;
  try {
    const r = await fetch('/api/order', { method: 'POST', body: JSON.stringify({ items: cart, ship: $('ship').value, name: f.name.value, phone: f.phone.value, address: f.address.value, zip: f.zip.value, ref: f.ref.value }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error);
    cart = []; $('order').reset(); render();
    const wa = DATA.settings.whatsapp;
    $('items').innerHTML = `<div class="cardbox">سفارش شما ثبت شد ✅<b>${esc(d.number)}</b>مبلغ: ${money(d.total)}<br>بعد از بررسی واریز، سفارش ارسال می‌شود.
    ${wa ? `<a class="goldbtn" href="https://wa.me/${esc(wa)}?text=${encodeURIComponent('رسید واریز سفارش ' + d.number + '\n' + text)}">ارسال عکس رسید در واتساپ</a>` : ''}</div>`;
  } catch (err) { notify(err.message && !(err instanceof TypeError || err instanceof SyntaxError) ? err.message : 'ثبت سفارش ناموفق بود؛ دوباره تلاش کنید'); }
  btn.disabled = false;
});
window.addEventListener('hashchange', () => { closeZoom(); route(); });
const observer = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); } }), { threshold: 0.02 });
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

fetch('/api/data').then(r => r.ok ? r.json() : null).catch(() => null).then(d => { if (d && d.products) DATA = migrate(d); apply(); route(); });

// ---------- ست‌های پیشنهادی ----------
const looks = () => (DATA.looks || []).filter(l => product(l.main.id));
function renderSets() {
  const list = looks();
  $('page').innerHTML = `<div class="wrap"><a class="textlink" href="#home">→ خانه</a><h2>ست‌های پیشنهادی</h2><p class="desc">روی هر لباس بزنید تا ببینید با چه چیزهایی ست می‌شود.</p>
  <div class="product-grid">${list.map((l, n) => { const p = product(l.main.id); return `<article class="product"><button type="button" class="setcard" data-n="${n}"><div class="product-photo">${p.images[0] ? `<img loading="lazy" src="${esc(p.images[0])}" alt="">` : ''}</div>
  <div class="product-info"><h3>${esc(p.name)}</h3><div class="product-meta"><span>رنگ ${esc(l.main.color)}</span></div><span class="add">مشاهده ست</span></div></button></article>`; }).join('') || '<p>هنوز ستی ثبت نشده است.</p>'}</div></div>`;
  $('page').querySelectorAll('.setcard').forEach(b => b.onclick = () => openSheet(list[b.dataset.n]));
}
function setRow(ref) {
  const p = product(ref.id), d = document.createElement('div'); d.className = 'set-item';
  const opts = (a, sel) => a.map(v => `<option${v === sel ? ' selected' : ''}>${esc(v)}</option>`).join('');
  d.innerHTML = `<a href="#p/${esc(p.id)}">${p.images[0] ? `<img src="${esc(p.images[0])}" alt="">` : ''}</a><div><b>${esc(p.name)}</b><small>رنگ پیشنهادی: ${esc(ref.color)} | ${money(p.price)}</small>
  ${available(p) ? `<div class="product-opts"><select><option value="">سایز</option>${opts(p.sizes)}</select><select>${opts(p.colors, ref.color)}</select></div><button type="button" class="ghost">افزودن به سبد</button>` : '<small>ناموجود</small>'}</div>`;
  const btn = d.querySelector('button'); if (btn) btn.onclick = () => { const [s, c] = d.querySelectorAll('select'); addCart(p, s.value, c.value); };
  return d;
}
function openSheet(look) {
  const body = $('sheet-body'); body.innerHTML = '';
  const title = t => { const h = document.createElement('h3'); h.textContent = t; body.appendChild(h); };
  title('انتخاب شما'); body.appendChild(setRow(look.main));
  title('با این‌ها ست می‌شود'); look.items.filter(i => product(i.id)).forEach(i => body.appendChild(setRow(i)));
  $('sheet').classList.add('open'); $('sheet').querySelector('.sheet-panel').scrollTop = 0; document.body.style.overflow = 'hidden';
}
function closeSheet() { if (!$('sheet').classList.contains('open')) return; $('sheet').classList.remove('open'); document.body.style.overflow = ''; }
$('sheet').onclick = e => { if (e.target === $('sheet')) closeSheet(); };
