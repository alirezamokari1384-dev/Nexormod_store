let pass = '', DATA, editing, images = [], busy = false;
function say(t) { $('msg').textContent = t; $('msg').style.display = 'block'; clearTimeout(window.t); window.t = setTimeout(() => $('msg').style.display = 'none', 3500); }
async function api(path, method, body) {
  const r = await fetch(path, { method, body, headers: { 'x-admin-password': encodeURIComponent(pass) } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'خطا در ارتباط با سرور');
  return d;
}
async function save(next) { await api('/api/data', 'PUT', JSON.stringify(next)); DATA = next; say('ذخیره شد. تا حدود یک دقیقه روی سایت دیده می‌شود'); }

$('login').onsubmit = async e => {
  e.preventDefault(); pass = $('pass').value;
  try {
    await api('/api/login', 'POST');
    const r = await fetch('/api/data'); if (!r.ok) throw new Error('خواندن اطلاعات ناموفق بود');
    DATA = migrate((await r.json()) || structuredClone(DEFAULT_DATA));
    $('login').style.display = 'none'; $('app').style.display = 'block'; fillSettings(); renderList(); renderBanners(); renderLooks();
  } catch (err) { say(err.message); }
};
function renderList() {
  $('products').innerHTML = '';
  DATA.products.forEach(p => {
    const d = document.createElement('div'); d.className = 'row';
    d.innerHTML = `${p.images[0] ? `<img src="${esc(p.images[0])}">` : ''}<span>${esc(p.name)}<br><small>${money(p.price)}</small></span><button class="ghost">ویرایش</button><button class="ghost">حذف</button>`;
    const [ed, del] = d.querySelectorAll('button');
    ed.onclick = () => openEditor(p);
    del.onclick = async () => { if (!confirm('«' + p.name + '» حذف شود؟')) return; try { await save({ ...DATA, products: DATA.products.filter(x => x.id !== p.id) }); renderList(); renderLooks(); } catch (err) { say(err.message); } };
    $('products').appendChild(d);
  });
}
function fillSettings() {
  const f = $('settings').elements, s = DATA.settings;
  f.whatsapp.value = s.whatsapp; f.card.value = s.card; f.owner.value = s.owner; f.testMode.checked = s.testMode; f.terms.value = s.terms || DEFAULT_TERMS;
  f.shipping.value = s.shipping.map(x => x.join(' | ')).join('\n');
}
$('settings').onsubmit = async e => {
  e.preventDefault(); const f = $('settings').elements;
  let wa = latin(f.whatsapp.value).replace(/\D/g, '').replace(/^00/, ''); if (wa.startsWith('0')) wa = '98' + wa.slice(1);
  const shipping = f.shipping.value.split('\n').filter(l => l.includes('|')).map(l => { const [n, c] = l.split('|'); return [n.trim(), Number(latin(c).replace(/\D/g, ''))]; });
  if (!shipping.length) return say('حداقل یک روش ارسال بنویسید: نام | هزینه');
  try { await save({ ...DATA, settings: { ...DATA.settings, whatsapp: wa, card: latin(f.card.value).trim(), owner: f.owner.value.trim(), testMode: f.testMode.checked, terms: f.terms.value.trim(), shipping } }); } catch (err) { say(err.message); }
};

const check = (v, on) => `<label><input type="checkbox" value="${esc(v)}"${on ? ' checked' : ''}> ${esc(v)}</label>`;
const checked = id => [...$(id).querySelectorAll('input:checked')].map(i => i.value);
function renderSizes(sel) { $('sizes').innerHTML = ($('editor').elements.cat.value === 'misc' ? [...TOP_SIZES, ...PANT_SIZES] : PANTS.includes($('editor').elements.cat.value) ? PANT_SIZES : TOP_SIZES).map(s => check(s, sel.includes(s))).join(''); }
function renderImages() {
  $('imgs').innerHTML = '';
  images.forEach((u, i) => {
    const d = document.createElement('div'); d.innerHTML = `<img src="${esc(u)}"><button type="button" class="ghost">حذف</button>`;
    d.querySelector('button').onclick = () => { images.splice(i, 1); renderImages(); }; $('imgs').appendChild(d);
  });
}
function openEditor(p) {
  editing = p; images = [...p.images];
  const f = $('editor').elements; f.name.value = p.name; f.price.value = p.price || ''; f.cat.value = p.cat; f.desc.value = p.desc; f.chart.value = p.chart;
  renderSizes(p.sizes); $('colors').innerHTML = [...new Set([...COLORS, ...p.colors])].map(c => check(c, p.colors.includes(c))).join('');
  renderImages(); $('list').style.display = 'none'; $('editor').style.display = 'block'; scrollTo(0, 0);
}
const closeEditor = () => { $('editor').style.display = 'none'; $('list').style.display = 'block'; renderList(); renderLooks(); };
$('editor').elements.cat.innerHTML = CATEGORIES.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
$('editor').elements.cat.onchange = () => renderSizes(checked('sizes'));
$('new').onclick = () => openEditor({ id: crypto.randomUUID(), name: '', price: '', cat: 'jacket', desc: '', chart: '', sizes: [], colors: [], images: [] });
$('cancel').onclick = closeEditor;
$('addcolor').onclick = () => { const c = $('newcolor').value.trim(); if (c) { $('colors').insertAdjacentHTML('beforeend', check(c, true)); $('newcolor').value = ''; } };
async function shrink(file) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, 'image/jpeg', 0.85));
}
$('file').onchange = async () => {
  busy = true;
  try { for (const f of $('file').files) { say('در حال آپلود عکس...'); images.push((await api('/api/images', 'POST', await shrink(f))).url); renderImages(); } say('آپلود شد'); }
  catch (err) { say(err.message || 'آپلود ناموفق بود'); }
  busy = false; $('file').value = '';
};
$('editor').onsubmit = async e => {
  e.preventDefault(); if (busy) return say('صبر کنید تا آپلود تمام شود');
  const f = $('editor').elements, price = Number(latin(f.price.value).replace(/\D/g, ''));
  if (!price) return say('قیمت را درست وارد کنید');
  const p = { id: editing.id, name: f.name.value.trim(), price, cat: f.cat.value, desc: f.desc.value.trim(), chart: f.chart.value.trim(), sizes: checked('sizes'), colors: checked('colors'), images };
  const exists = DATA.products.some(x => x.id === p.id);
  try { await save({ ...DATA, products: exists ? DATA.products.map(x => x.id === p.id ? p : x) : [p, ...DATA.products] }); closeEditor(); } catch (err) { say(err.message); }
};

const BANNERS = [['hero', 'عکس بزرگ بالای صفحه'], ['look', 'ست پیشنهادی'], ['ed1', 'کالکشن اول (پایین صفحه)'], ['ed2', 'کالکشن دوم (پایین صفحه)'], ...CATEGORIES.map(([k, n]) => ['cat_' + k, 'کارت دسته: ' + n])];
async function setBanner(key, url) {
  await save({ ...DATA, settings: { ...DATA.settings, banners: { ...DATA.settings.banners, [key]: url } } });
  renderBanners();
}
function renderBanners() {
  $('banners').innerHTML = '';
  BANNERS.forEach(([key, title]) => {
    const url = DATA.settings.banners?.[key], d = document.createElement('div'); d.className = 'row';
    d.innerHTML = `${url ? `<img src="${esc(url)}">` : ''}<span>${title}<br><small>${url ? 'عکس خودت' : 'عکس پیش‌فرض'}</small></span><label class="pick">تغییر عکس<input type="file" accept="image/*" hidden></label>${url ? '<button type="button" class="ghost">پیش‌فرض</button>' : ''}`;
    d.querySelector('input').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { say('در حال آپلود عکس...'); await setBanner(key, (await api('/api/images', 'POST', await shrink(f))).url); } catch (err) { say(err.message || 'آپلود ناموفق بود'); }
    };
    const reset = d.querySelector('button'); if (reset) reset.onclick = () => setBanner(key, '').catch(err => say(err.message));
    $('banners').appendChild(d);
  });
}

// ---------- ست‌های پیشنهادی ----------
let lookId;
const byId = id => DATA.products.find(p => p.id === id);
function picker(ref, removable) {
  const d = document.createElement('div'); d.className = 'pickrow';
  d.innerHTML = `<select><option value="">انتخاب محصول</option>${DATA.products.map(p => `<option value="${esc(p.id)}">${esc((CATEGORIES.find(c => c[0] === p.cat) || [])[1])} — ${esc(p.name)}</option>`).join('')}</select><select></select>${removable ? '<button type="button" class="ghost">حذف این گزینه</button>' : ''}`;
  const [prod, color] = d.querySelectorAll('select');
  const fill = sel => { color.innerHTML = '<option value="">انتخاب رنگ</option>' + (byId(prod.value)?.colors || []).map(c => `<option>${esc(c)}</option>`).join(''); color.value = sel || ''; if (color.selectedIndex < 0) color.value = ''; };
  if (ref && byId(ref.id)) prod.value = ref.id;
  fill(ref?.color); prod.onchange = () => fill();
  const del = d.querySelector('button'); if (del) del.onclick = () => d.remove();
  return d;
}
const readPick = d => { const [p, c] = d.querySelectorAll('select'); return { id: p.value, color: c.value }; };
function openLook(l) {
  lookId = l.id; $('lookmain').replaceChildren(picker(l.main)); $('lookitems').replaceChildren(...(l.items.length ? l.items : [null]).map(i => picker(i, true)));
  $('list').style.display = 'none'; $('lookform').style.display = 'block'; scrollTo(0, 0);
}
function closeLook() { $('lookform').style.display = 'none'; $('list').style.display = 'block'; renderLooks(); }
function renderLooks() {
  $('looks').innerHTML = '';
  (DATA.looks || []).forEach(l => {
    const p = byId(l.main.id), d = document.createElement('div'); d.className = 'row';
    d.innerHTML = `<span>${p ? esc(p.name) : 'محصول حذف‌شده'}<br><small>رنگ ${esc(l.main.color)} | ${fa(l.items.length)} گزینه</small></span><button type="button" class="ghost">ویرایش</button><button type="button" class="ghost">حذف</button>`;
    const [ed, del] = d.querySelectorAll('button'); ed.onclick = () => openLook(l);
    del.onclick = async () => { if (!confirm('این ست حذف شود؟')) return; try { await save({ ...DATA, looks: DATA.looks.filter(x => x.id !== l.id) }); renderLooks(); } catch (err) { say(err.message); } };
    $('looks').appendChild(d);
  });
}
$('newlook').onclick = () => openLook({ id: crypto.randomUUID(), main: null, items: [] });
$('additem').onclick = () => $('lookitems').appendChild(picker(null, true));
$('lookcancel').onclick = closeLook;
$('lookform').onsubmit = async e => {
  e.preventDefault();
  const main = readPick($('lookmain').firstChild), items = [...$('lookitems').children].map(readPick).filter(i => i.id);
  if (!main.id || !main.color) return say('لباس اصلی و رنگش را انتخاب کنید');
  if (!items.length || items.some(i => !i.color)) return say('برای هر گزینه محصول و رنگ را انتخاب کنید');
  const all = DATA.looks || [], look = { id: lookId, main, items };
  try { await save({ ...DATA, looks: all.some(x => x.id === lookId) ? all.map(x => x.id === lookId ? look : x) : [...all, look] }); closeLook(); } catch (err) { say(err.message); }
};

// ---------- سفارش‌ها و تلگرام ----------
async function loadOrders() {
  try {
    const orders = await api('/api/orders', 'GET');
    $('orders').innerHTML = orders.length ? '' : '<p>سفارشی ثبت نشده است.</p>';
    orders.forEach(o => {
      const d = document.createElement('div'); d.className = 'order';
      d.textContent = [`سفارش ${o.number}${o.test ? ' (آزمایشی)' : ''} — ${new Date(o.date).toLocaleString('fa-IR')}`,
        ...o.items.map(i => `• ${i.name} | سایز ${i.size} | ${i.color} | ${fa(i.qty)} عدد`),
        `مبلغ کل: ${money(o.total)} | ${o.ship[0]}`, `${o.name} | ${o.phone}`, `${o.address} | کد پستی ${o.zip}`, `کد پیگیری: ${o.ref}`].join('\n');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost'; b.textContent = 'حذف';
      b.onclick = async () => { if (!confirm('سفارش ' + o.number + ' حذف شود؟')) return; try { await api('/api/orders?key=' + encodeURIComponent(o.key), 'DELETE'); d.remove(); } catch (err) { say(err.message); } };
      d.append(document.createElement('br'), b); $('orders').appendChild(d);
    });
  } catch (err) { say(err.message); }
}
$('loadorders').onclick = loadOrders;
async function connect(channel, title) {
  try {
    const chat = await api(`/api/${channel}/find`, 'POST');
    if (!confirm(`نوتیف‌های ${title} برای «${chat.name}» فرستاده شود؟`)) return;
    await api(`/api/${channel}/save`, 'POST', JSON.stringify({ id: chat.id })); say(title + ' وصل شد');
  } catch (err) { say(err.message); }
}
$('tg').onclick = () => connect('telegram', 'تلگرام');
$('bale').onclick = () => connect('bale', 'بله');
