// ==========================================
// مبدّل الأنماط المركزي (Style Switcher)
// كل نمط = مدخل في STYLES. يُطبَّق بوضع data-style على <html> ويُحفظ اختيار المستخدم في المتصفح.
// css: قواعد النمط، يجب أن تبدأ كلها بـ [data-style="المفتاح"] كي لا تتأثر الأنماط الأخرى.
// لإضافة نمط جديد: أضف مدخلاً هنا فقط، ويظهر تلقائياً في القائمة. لا تعدّل أي شاشة.
// الألوان الافتراضية تأتي من متغيرات --theme-* في index.html، وكل نمط يعدّلها بقواعده.
// ==========================================
export const STYLES = {
    classic: { label: 'الكلاسيكي (الحالي)', icon: 'fa-solid fa-table-cells-large', css: '' },

    // مرجع 1 (Messaging Analytics Dashboard): خلفية كريمية دافئة، لون رئيسي قرميدي/برتقالي محروق، بطاقات ناعمة وحواف مستديرة كبيرة
    warm: { label: 'دافئ (كريمي وقرميدي)', icon: 'fa-solid fa-mug-hot', css: `
[data-style="warm"] body { background: #f4eee6 !important; color: #2b211b; }
[data-style="warm"] nav { background: #fbf7f1 !important; border-color: #eadfd2 !important; box-shadow: none !important; }
[data-style="warm"] .bg-white, [data-style="warm"] .bg-gray-50 { background-color: #fbf7f1 !important; }
[data-style="warm"] .border, [data-style="warm"] [class*="border-gray"] { border-color: #eadfd2 !important; }
[data-style="warm"] .rounded-2xl { border-radius: 1.5rem !important; }
[data-style="warm"] .shadow-md, [data-style="warm"] .shadow-xl, [data-style="warm"] .shadow-sm { box-shadow: 0 2px 14px rgba(120,70,30,.08) !important; }
[data-style="warm"] .theme-bg-primary { background: linear-gradient(135deg,#d9622b,#a8441a) !important; color:#fff !important; }
[data-style="warm"] .theme-text-primary, [data-style="warm"] .theme-text-dark { color: #a8441a !important; }
[data-style="warm"] .theme-bg-light { background-color: #f6e3d3 !important; }
[data-style="warm"] .theme-border { border-color: #ecc9b0 !important; }
[data-style="warm"] input, [data-style="warm"] select, [data-style="warm"] textarea { background:#fffaf4 !important; border-color:#e6d6c4 !important; }
[data-style="warm"] table thead { background:#f3e6d8 !important; }
[data-style="warm"] #customer-view > div:first-child { background: linear-gradient(135deg,#d9622b,#a8441a) !important; }
` },

    // مرجع 2 (Mortgage Loan CRM): رمادي دافئ فاتح مسطح، حدود رفيعة، كثافة عالية، أزرار أحمر برتقالي، شارات خضراء
    clean: { label: 'نظيف مسطح (CRM)', icon: 'fa-solid fa-table-columns', css: `
[data-style="clean"] body { background: #eceae6 !important; color: #1f1f1f; }
[data-style="clean"] nav { background: #f6f5f2 !important; border-color: #dcdad5 !important; box-shadow: none !important; }
[data-style="clean"] .bg-white, [data-style="clean"] .bg-gray-50 { background-color: #f6f5f2 !important; }
[data-style="clean"] .border, [data-style="clean"] [class*="border-gray"] { border-color: #dcdad5 !important; }
[data-style="clean"] .rounded-2xl { border-radius: .875rem !important; }
[data-style="clean"] .rounded-xl { border-radius: .625rem !important; }
[data-style="clean"] .shadow-md, [data-style="clean"] .shadow-xl, [data-style="clean"] .shadow-sm, [data-style="clean"] .shadow-lg { box-shadow: none !important; }
[data-style="clean"] .theme-bg-primary { background: #ea4a2a !important; color:#fff !important; }
[data-style="clean"] .theme-text-primary, [data-style="clean"] .theme-text-dark { color: #c93a1c !important; }
[data-style="clean"] .theme-bg-light { background-color: #fdebe6 !important; }
[data-style="clean"] .theme-border { border-color: #f3c3b8 !important; }
[data-style="clean"] input, [data-style="clean"] select, [data-style="clean"] textarea { background:#fff !important; border-color:#d6d3cd !important; border-radius:.5rem !important; }
[data-style="clean"] table thead { background:#ebe9e4 !important; }
[data-style="clean"] #customer-view > div:first-child { background: #ea4a2a !important; }
[data-style="clean"] .text-emerald-600, [data-style="clean"] .text-emerald-700 { color:#1f8f55 !important; }
` },

    // مرجع 3 (Smart Home Dashboard): داكن، أسطح شبه شفافة بضبابية، لون مميز فيروزي
    dark: { label: 'داكن (فيروزي)', icon: 'fa-solid fa-moon', css: `
[data-style="dark"] body { background: radial-gradient(1200px 600px at 80% -10%, #1d3b3a 0%, #101517 55%) fixed !important; color: #e5ecec; }
[data-style="dark"] nav { background: rgba(16,21,23,.7) !important; backdrop-filter: blur(14px); border-color: rgba(255,255,255,.08) !important; box-shadow: none !important; }
[data-style="dark"] .bg-white, [data-style="dark"] .bg-gray-50, [data-style="dark"] .bg-gray-100 { background-color: rgba(30,38,41,.72) !important; backdrop-filter: blur(12px); }
[data-style="dark"] .border, [data-style="dark"] [class*="border-gray"] { border-color: rgba(255,255,255,.1) !important; }
[data-style="dark"] [class*="text-gray-"], [data-style="dark"] [class*="text-slate-"] { color: #b4c2c4 !important; }
[data-style="dark"] [class*="text-indigo-9"], [data-style="dark"] [class*="text-indigo-8"], [data-style="dark"] .font-bold, [data-style="dark"] h1, [data-style="dark"] h2, [data-style="dark"] h3, [data-style="dark"] label { color: #eef6f6; }
[data-style="dark"] .theme-bg-primary { background: linear-gradient(135deg,#2dd4bf,#0f766e) !important; color:#04201d !important; }
[data-style="dark"] .theme-text-primary, [data-style="dark"] .theme-text-dark { color: #5eead4 !important; }
[data-style="dark"] .theme-bg-light { background-color: rgba(45,212,191,.12) !important; }
[data-style="dark"] .theme-border { border-color: rgba(45,212,191,.35) !important; }
[data-style="dark"] input, [data-style="dark"] select, [data-style="dark"] textarea { background: rgba(255,255,255,.06) !important; color:#eef6f6 !important; border-color: rgba(255,255,255,.15) !important; }
[data-style="dark"] table thead { background: rgba(255,255,255,.06) !important; }
[data-style="dark"] #customer-view > div:first-child { background: linear-gradient(135deg,#134e4a,#0f766e) !important; }
[data-style="dark"] [class*="bg-"][class*="-50"], [data-style="dark"] [class*="bg-"][class*="-100"] { background-color: rgba(255,255,255,.08) !important; }
[data-style="dark"] [class*="text-"][class*="-800"], [data-style="dark"] [class*="text-"][class*="-900"], [data-style="dark"] [class*="text-"][class*="-950"] { color: #e6f2f2 !important; }
[data-style="dark"] .rounded-2xl { border-radius: 1.25rem !important; }
` },

    // زجاجي فاتح (Glassmorphism): خلفية متدرجة وبطاقات زجاجية شفافة
    glass: { label: 'زجاجي (Glassmorphism)', icon: 'fa-solid fa-droplet', css: `
[data-style="glass"] body { background: linear-gradient(135deg,#c9b6ff 0%,#ffc2e2 45%,#a9e6ff 100%) fixed !important; color:#1d1b3a; }
[data-style="glass"] nav { background: rgba(255,255,255,.35) !important; backdrop-filter: blur(18px); border-color: rgba(255,255,255,.5) !important; box-shadow: none !important; }
[data-style="glass"] .bg-white, [data-style="glass"] .bg-gray-50, [data-style="glass"] .bg-gray-100 { background-color: rgba(255,255,255,.32) !important; backdrop-filter: blur(18px) saturate(140%); -webkit-backdrop-filter: blur(18px) saturate(140%); }
[data-style="glass"] .border, [data-style="glass"] [class*="border-gray"] { border-color: rgba(255,255,255,.6) !important; }
[data-style="glass"] .rounded-2xl { border-radius: 1.5rem !important; }
[data-style="glass"] .shadow-md, [data-style="glass"] .shadow-xl, [data-style="glass"] .shadow-sm { box-shadow: 0 8px 32px rgba(80,60,160,.18) !important; }
[data-style="glass"] .theme-bg-primary { background: linear-gradient(135deg,rgba(124,58,237,.9),rgba(219,39,119,.85)) !important; color:#fff !important; backdrop-filter: blur(8px); }
[data-style="glass"] .theme-text-primary, [data-style="glass"] .theme-text-dark { color: #5b21b6 !important; }
[data-style="glass"] .theme-bg-light { background-color: rgba(255,255,255,.45) !important; }
[data-style="glass"] input, [data-style="glass"] select, [data-style="glass"] textarea { background: rgba(255,255,255,.5) !important; border-color: rgba(255,255,255,.8) !important; }
[data-style="glass"] table thead { background: rgba(255,255,255,.4) !important; }
[data-style="glass"] #customer-view > div:first-child { background: linear-gradient(135deg,rgba(124,58,237,.85),rgba(219,39,119,.8)) !important; backdrop-filter: blur(14px); }
` }
};

const KEY = 'ui_style';
const DEFAULT_STYLE = 'classic';

function currentStyle() {
    const s = localStorage.getItem(KEY);
    return STYLES[s] ? s : DEFAULT_STYLE;
}

window.applyUiStyle = function(key) {
    if (!STYLES[key]) key = DEFAULT_STYLE;
    document.documentElement.setAttribute('data-style', key);
    localStorage.setItem(KEY, key);
    document.querySelectorAll('.style-option').forEach(b => b.classList.toggle('font-extrabold', b.dataset.style === key));
};

function build() {
    const css = Object.values(STYLES).map(s => s.css).join('\n');
    const tag = document.createElement('style');
    tag.id = 'style-pack';
    tag.textContent = css;
    document.head.appendChild(tag);
    window.applyUiStyle(currentStyle());

    if (Object.keys(STYLES).length < 2) return; // لا حاجة للقائمة بنمط واحد
    const wrap = document.createElement('div');
    wrap.className = 'fixed bottom-4 left-4 z-50';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.title = 'تغيير المظهر';
    btn.className = 'w-11 h-11 rounded-full theme-bg-primary text-white shadow-lg cursor-pointer';
    btn.innerHTML = '<i class="fa-solid fa-palette"></i>';
    const menu = document.createElement('div');
    menu.className = 'hidden absolute bottom-14 left-0 bg-white rounded-xl shadow-xl border p-2 min-w-[170px] space-y-1';
    Object.entries(STYLES).forEach(([k, s]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.style = k;
        b.className = 'style-option w-full text-right px-3 py-2 rounded-lg text-sm hover:bg-gray-100 cursor-pointer flex items-center gap-2';
        const i = document.createElement('i'); i.className = s.icon;
        const sp = document.createElement('span'); sp.textContent = s.label;
        b.append(i, sp);
        b.onclick = () => { window.applyUiStyle(k); menu.classList.add('hidden'); };
        menu.appendChild(b);
    });
    btn.onclick = () => menu.classList.toggle('hidden');
    wrap.append(menu, btn);
    document.body.appendChild(wrap);
    window.applyUiStyle(currentStyle());
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
