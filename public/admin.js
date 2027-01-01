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
    DATA = (await r.json()) || structuredClone(DEFAULT_DATA);
    $('login').style.display = 'none'; $('app').style.display = 'block'; fillSettings(); renderList(); renderBanners();
  } catch (err) { say(err.message); }
};
function renderList() {
  $('products').innerHTML = '';
  DATA.products.forEach(p => {
    const d = document.createElement('div'); d.className = 'row';
    d.innerHTML = `${p.images[0] ? `<img src="${esc(p.images[0])}">` : ''}<span>${esc(p.name)}<br><small>${money(p.price)}</small></span><button class="ghost">ویرایش</button><button class="ghost">حذف</button>`;
    const [ed, del] = d.querySelectorAll('button');
    ed.onclick = () => openEditor(p);
    del.onclick = async () => { if (!confirm('«' + p.name + '» حذف شود؟')) return; try { await save({ ...DATA, products: DATA.products.filter(x => x.id !== p.id) }); renderList(); } catch (err) { say(err.message); } };
    $('products').appendChild(d);
  });
}
function fillSettings() {
  const f = $('settings').elements, s = DATA.settings;
  f.whatsapp.value = s.whatsapp; f.card.value = s.card; f.owner.value = s.owner; f.testMode.checked = s.testMode;
  f.shipping.value = s.shipping.map(x => x.join(' | ')).join('\n');
}
$('settings').onsubmit = async e => {
  e.preventDefault(); const f = $('settings').elements;
  let wa = latin(f.whatsapp.value).replace(/\D/g, '').replace(/^00/, ''); if (wa.startsWith('0')) wa = '98' + wa.slice(1);
  const shipping = f.shipping.value.split('\n').filter(l => l.includes('|')).map(l => { const [n, c] = l.split('|'); return [n.trim(), Number(latin(c).replace(/\D/g, ''))]; });
  if (!shipping.length) return say('حداقل یک روش ارسال بنویسید: نام | هزینه');
  try { await save({ ...DATA, settings: { ...DATA.settings, whatsapp: wa, card: latin(f.card.value).trim(), owner: f.owner.value.trim(), testMode: f.testMode.checked, shipping } }); } catch (err) { say(err.message); }
};

const check = (v, on) => `<label><input type="checkbox" value="${esc(v)}"${on ? ' checked' : ''}> ${esc(v)}</label>`;
const checked = id => [...$(id).querySelectorAll('input:checked')].map(i => i.value);
function renderSizes(sel) { $('sizes').innerHTML = (PANTS.includes($('editor').elements.cat.value) ? PANT_SIZES : TOP_SIZES).map(s => check(s, sel.includes(s))).join(''); }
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
const closeEditor = () => { $('editor').style.display = 'none'; $('list').style.display = 'block'; renderList(); };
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

const BANNERS = [['hero', 'عکس بزرگ بالای صفحه'], ['look', 'ست پیشنهادی'], ['ed1', 'کالکشن اول (پایین صفحه)'], ['ed2', 'کالکشن دوم (پایین صفحه)']];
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
