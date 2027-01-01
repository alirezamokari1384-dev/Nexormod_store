const CATEGORIES = [['jacket','کاپشن'],['crewneck','دورس'],['hoodie','هودی و سویشرت'],['jeans','شلوار جین'],['jogger','جاگر'],['classic','شلوار کلاسیک'],['shirt','پیراهن'],['tshirt','تیشرت'],['misc','متفرقه']];
// محصولات دسته‌ی قدیمی فیت‌شرت به متفرقه منتقل می‌شوند
const migrate = d => { d.products.forEach(p => { if (p.cat === 'fitshirt') p.cat = 'misc'; }); return d; };
const PANTS = ['jeans','jogger','classic'];
const TOP_SIZES = ['S','M','L','XL','2XL','3XL','4XL','5XL','6XL'];
const PANT_SIZES = ['30','31','32','33','34','36','38','40','42','44','46','48','50','52'];
const COLORS = ['مشکی','سفید','طوسی','سرمه‌ای','کرم','قهوه‌ای','سبز','آبی','قرمز'];
const unsplash = id => 'https://images.unsplash.com/photo-' + id + '?auto=format&fit=crop&w=1400&q=80';
const demo = (id, cat, name, price, photo, sizes) => ({ id, cat, name, price, sizes, colors: ['مشکی','سفید','طوسی'], images: [unsplash(photo)], desc: 'محصول نمایشی', chart: '' });
const DEFAULT_DATA = {
  // تنظیمات آزمایشی؛ از پنل مدیریت عوض می‌شوند
  settings: { testMode: true, whatsapp: '', card: '0000-0000-0000-0000', owner: 'نام صاحب کارت (آزمایشی)', shipping: [['پست پیشتاز', 90000], ['تیپاکس', 150000], ['پیک (داخل شهر)', 120000]] },
  products: [
    demo('d1', 'jacket', 'جکت چرمی مینیمال', 3890000, '1529139574466-a303027c1d8b', ['M','L','XL']),
    demo('d2', 'hoodie', 'هودی روزمره پریمیوم', 1490000, '1556821840-3a63f95609a7', ['S','M','L','XL','2XL']),
    demo('d3', 'jeans', 'شلوار جین راسته', 1790000, '1542272604-787c3835535d', ['30','31','32','34','36']),
    demo('d4', 'tshirt', 'تیشرت Essential', 890000, '1521572163474-6864f9cf17ab', ['S','M','L','XL','2XL','3XL']),
  ],
};
const $ = id => document.getElementById(id);
const fa = n => Number(n).toLocaleString('fa-IR'), money = n => fa(n) + ' تومان';
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const latin = t => String(t).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
