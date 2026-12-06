// فتح وإغلاق قائمة تبديل الصلاحيات المرتبطة بأيقونة الثلاث شرطات
window.toggleRoleSwitcherMenu = function() {
    const dropdown = document.getElementById('role-switcher-dropdown');
    if (!dropdown) return;
    dropdown.classList.toggle('hidden');
};

document.addEventListener('click', function(event) {
    const container = document.getElementById('role-menu-container');
    const dropdown = document.getElementById('role-switcher-dropdown');
    if (!container || !dropdown || dropdown.classList.contains('hidden')) return;
    if (!container.contains(event.target)) {
        dropdown.classList.add('hidden');
    }
});

// إظهار/إخفاء الشريط الجانبي على الشاشات الصغيرة
window.toggleSidebarDrawer = function(scope) {
    const sidebarId = scope === 'super' ? 'super-admin-sidebar' : 'tenant-admin-sidebar';
    const sidebar = document.getElementById(sidebarId);
    if (!sidebar) return;
    sidebar.classList.toggle('hidden');
};

// دالة نسخ النصوص للحافظة
window.copyTextValue = function(elementId) {
    const input = document.getElementById(elementId);
    if (!input) return;
    input.select();
    input.setSelectionRange(0, 99999);
    navigator.clipboard.writeText(input.value);
    alert('تم نسخ الرابط بنجاح إلى الحافظة!');
};

// مشاركة عبر واتساب
window.shareViaWhatsApp = function(linkInputId, customMessage = '') {
    const input = document.getElementById(linkInputId);
    if (!input) return;
    const text = encodeURIComponent(`${customMessage}\n${input.value}`);
    window.open(`https://wa.me/?text=${text}`, '_blank');
};

// تحميل QR كصورة PNG
window.downloadQrPng = function(qrContainerId, filename = 'qrcode.png') {
    const container = document.getElementById(qrContainerId);
    if (!container) return;
    const img = container.querySelector('img');
    const canvas = container.querySelector('canvas');
    
    let imageUrl = '';
    if (img && img.src) {
        imageUrl = img.src;
    } else if (canvas) {
        imageUrl = canvas.toDataURL("image/png");
    }

    if (!imageUrl) {
        alert('تعذر العثور على صورة الباركود للتحميل.');
        return;
    }

    const a = document.createElement('a');
    a.href = imageUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
};

// التنقل في شريط السوبر أدمن الجانبي
window.switchSuperSection = function(sectionName, ev) {
    document.querySelectorAll('.super-section-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.super-nav-btn').forEach(btn => {
        btn.classList.remove('bg-indigo-600', 'text-white', 'font-bold');
        btn.classList.add('bg-gray-50', 'text-gray-700', 'font-semibold');
    });

    const targetSec = document.getElementById(`super-sec-${sectionName}`);
    if (targetSec) targetSec.classList.remove('hidden');

    if (ev && ev.currentTarget) {
        ev.currentTarget.classList.remove('bg-gray-50', 'text-gray-700', 'font-semibold');
        ev.currentTarget.classList.add('bg-indigo-600', 'text-white', 'font-bold');
    }

    if (window.innerWidth < 1024) {
        const sidebar = document.getElementById('super-admin-sidebar');
        if (sidebar) sidebar.classList.add('hidden');
    }
};

// التنقل في شريط مدير المنشأة الجانبي
window.switchAdminTab = function(tabName, ev) {
    document.querySelectorAll('.admin-tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.admin-tab-btn').forEach(btn => {
        btn.classList.remove('bg-indigo-600', 'theme-bg-primary', 'text-white', 'font-bold');
        btn.classList.add('bg-gray-50', 'text-gray-700', 'font-semibold');
    });

    const targetTab = document.getElementById(`admin-tab-${tabName}`);
    if (targetTab) targetTab.classList.remove('hidden');

    if (ev && ev.currentTarget) {
        ev.currentTarget.classList.remove('bg-gray-50', 'text-gray-700', 'font-semibold');
        ev.currentTarget.classList.add('bg-indigo-600', 'theme-bg-primary', 'text-white', 'font-bold');
    }

    if (window.innerWidth < 1024) {
        const sidebar = document.getElementById('tenant-admin-sidebar');
        if (sidebar) sidebar.classList.add('hidden');
    }
};

// نظام التبويبات للعميل
window.switchCustomerTab = function(tabName, ev) {
    document.querySelectorAll('.cust-tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.cust-tab-btn').forEach(btn => {
        btn.classList.remove('bg-indigo-600', 'theme-bg-primary', 'text-white', 'font-bold');
        btn.classList.add('bg-gray-100', 'text-gray-700', 'font-semibold');
    });

    const targetTab = document.getElementById(`cust-tab-${tabName}`);
    if (targetTab) targetTab.classList.remove('hidden');

    if (ev && ev.currentTarget) {
        ev.currentTarget.classList.remove('bg-gray-100', 'text-gray-700', 'font-semibold');
        ev.currentTarget.classList.add('bg-indigo-600', 'theme-bg-primary', 'text-white', 'font-bold');
    }
};

// نظام التبويبات لبوابة المنشأة للعميل
window.switchPortalTab = function(tabName, ev) {
    document.querySelectorAll('.portal-tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.portal-tab-btn').forEach(btn => {
        btn.classList.remove('bg-indigo-600', 'theme-bg-primary', 'text-white', 'font-bold');
        btn.classList.add('bg-gray-100', 'text-gray-700', 'font-semibold');
    });

    const targetTab = document.getElementById(`portal-tab-${tabName}`);
    if (targetTab) targetTab.classList.remove('hidden');

    if (ev && ev.currentTarget) {
        ev.currentTarget.classList.remove('bg-gray-100', 'text-gray-700', 'font-semibold');
        ev.currentTarget.classList.add('bg-indigo-600', 'theme-bg-primary', 'text-white', 'font-bold');
    }
};
// حماية XSS: تهريب النصوص القادمة من قاعدة البيانات قبل إدراجها في HTML
window.esc = function(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
};
// تهريب قيمة لاستخدامها كوسيط نصي داخل onclick="..."
window.escJs = function(v) {
    return window.esc(JSON.stringify(String(v ?? '')));
};
// يسمح فقط بروابط http/https/tel/mailto لمنع javascript: في الروابط والصور
window.safeUrl = function(u) {
    const s = String(u ?? '').trim();
    return /^(https?:|mailto:|tel:)/i.test(s) ? window.esc(s) : '#';
};
