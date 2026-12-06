import { db, auth } from "./firebase-config.js";
import { doc, getDoc, setDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js";

// ==========================================
// صور بطاقات الولاء للمنشآت
// التخزين: مستند tenants/{id}/assets/card داخل Firestore (بدون Firebase Storage ولا خطة مدفوعة).
// الصورة تُصغَّر وتُعاد ترميزها في المتصفح قبل الحفظ (يزيل أي محتوى مخفي) ولا تتجاوز ~150KB.
// لإضافة نوع بطاقة جديد: أضف مدخلاً في CARD_TYPES ودالة render له.
// ==========================================
export const CARD_LIMITS = {
    allowedInput: ['image/png', 'image/jpeg', 'image/webp'],
    maxInputBytes: 15 * 1024 * 1024,
    width: 960,
    height: 600,
    minWidth: 640,
    minHeight: 400,
    maxOutputChars: 190000
};
const DATA_IMG_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export const CARD_TYPES = {
    gradient: { label: 'بطاقة بتدرج لون المنشأة (افتراضي)' },
    image:    { label: 'صورة مخصصة من المنشأة' }
};

export function isSafeCardImage(s) {
    return typeof s === 'string' && s.length <= CARD_LIMITS.maxOutputChars && DATA_IMG_RE.test(s);
}

async function decodeImage(file) {
    // المحاولة 1: createImageBitmap (يدعم الصور الكبيرة واتجاه EXIF)
    if (typeof createImageBitmap === 'function') {
        try {
            const bmp = await createImageBitmap(file);
            return { src: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close && bmp.close() };
        } catch (e) { /* ننتقل للمحاولة 2 */ }
    }
    // المحاولة 2: عنصر Image
    return await new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolve({ src: img, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height, close: () => {} }); };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('تعذر قراءة الصورة. إن كانت بصيغة HEIC/HEIF (صور آيفون القديمة) فحوّلها إلى JPG أو PNG، أو التقط لقطة شاشة لها.')); };
        img.src = url;
    });
}

async function fileToProcessedDataUrl(file) {
    // بعض أجهزة أندرويد تعطي نوعاً فارغاً للملف، لذلك لا نعتمد على file.type إلا لرفض ما ليس صورة بوضوح
    if (file.type && !file.type.startsWith('image/')) throw new Error('الملف ليس صورة.');
    if (/heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name || '')) {
        throw new Error('صيغة HEIC/HEIF غير مدعومة. حوّل الصورة إلى JPG أو PNG (أو التقط لقطة شاشة لها) ثم اخترها.');
    }
    if (file.size > CARD_LIMITS.maxInputBytes) throw new Error(`حجم الصورة ${(file.size / 1048576).toFixed(1)} ميجابايت وهو أكبر من ${CARD_LIMITS.maxInputBytes / 1048576} ميجابايت.`);
    const im = await decodeImage(file);
    try {
        if (im.width < CARD_LIMITS.minWidth || im.height < CARD_LIMITS.minHeight) {
            throw new Error(`الصورة صغيرة (${im.width}×${im.height}). الحد الأدنى ${CARD_LIMITS.minWidth}×${CARD_LIMITS.minHeight} والموصى به 1280×800.`);
        }
        let out = '';
        // نصغّر الأبعاد تدريجياً إن بقي الحجم كبيراً (صور كثيرة التفاصيل)
        for (const k of [1, 0.75, 0.55]) {
            const W = Math.round(CARD_LIMITS.width * k), H = Math.round(CARD_LIMITS.height * k);
            const canvas = document.createElement('canvas');
            canvas.width = W; canvas.height = H;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('المتصفح لا يدعم معالجة الصور.');
            // قص بنمط cover للحفاظ على نسبة البطاقة
            const scale = Math.max(W / im.width, H / im.height);
            const w = im.width * scale, h = im.height * scale;
            ctx.drawImage(im.src, (W - w) / 2, (H - h) / 2, w, h);
            for (const q of [0.85, 0.7, 0.55, 0.4, 0.3]) {
                out = canvas.toDataURL('image/webp', q);
                if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', q);
                if (out.length <= CARD_LIMITS.maxOutputChars) break;
            }
            if (out.length <= CARD_LIMITS.maxOutputChars) break;
        }
        if (!isSafeCardImage(out)) throw new Error('تعذر تصغير الصورة بالحجم المسموح. جرّب صورة أبسط.');
        return out;
    } finally { im.close(); }
}

export async function loadCardAsset(tenantId) {
    try {
        const s = await getDoc(doc(db, "tenants", tenantId, "assets", "card"));
        if (!s.exists()) return null;
        const d = s.data();
        if (d.type === 'image' && isSafeCardImage(d.image)) return d;
    } catch (e) { console.warn('card asset read failed', e && e.code, e && e.message); }
    return null;
}

let pendingImage = null;

function status(msg, kind) {
    const el = document.getElementById('card-asset-status');
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'text-xs font-bold ' + (kind === 'ok' ? 'text-emerald-700' : kind === 'err' ? 'text-red-600' : 'text-gray-500');
}

function setSaveEnabled(on) {
    const b = document.getElementById('card-asset-save-btn');
    if (!b) return;
    b.disabled = !on;
    b.classList.toggle('opacity-50', !on);
}

function setPreview(dataUrl) {
    const box = document.getElementById('card-asset-preview');
    const rm = document.getElementById('card-asset-remove-btn');
    if (!box) return;
    box.innerHTML = '';
    if (dataUrl && isSafeCardImage(dataUrl)) {
        const im = document.createElement('img');
        im.src = dataUrl; im.className = 'w-full h-full object-cover';
        box.appendChild(im);
    } else {
        box.textContent = 'لا توجد صورة مخصصة، تظهر البطاقة بتدرج لون المنشأة';
    }
    if (rm) rm.classList.toggle('hidden', !dataUrl);
}

// تشخيص (قراءة فقط): يوضّح أي شرط من شروط القواعد قد يفشل، دون تعديل أي بيانات.
async function diagnose(tenantId) {
    const lines = [];
    try {
        const u = auth.currentUser;
        lines.push('البريد: ' + (u ? u.email : 'غير مسجل'));
        if (!u) return lines.join('\n');
        const ud = await getDoc(doc(db, "users", u.uid));
        if (!ud.exists()) { lines.push('مستند المستخدم غير موجود في users'); return lines.join('\n'); }
        const d = ud.data();
        const perms = Array.isArray(d.permissions) ? d.permissions.map(p => `${p.role}@${p.facilityId}`).join(', ') : '(لا يوجد)';
        lines.push('role في الحساب: ' + (d.role || '(فارغ)'));
        lines.push('permissions: ' + perms);
        lines.push('staffTenants: ' + (Array.isArray(d.staffTenants) ? '[' + d.staffTenants.join(', ') + ']' : '(غير موجود: لم يتم الترحيل بعد)'));
        lines.push('المنشأة الحالية: ' + tenantId + ' | الدور النشط: ' + (localStorage.getItem('active_user_role') || '(افتراضي)'));
        const staffRole = ['tenant_admin', 'manager', 'cashier', 'super_admin'].includes(d.role);
        const inList = Array.isArray(d.staffTenants) && d.staffTenants.map(String).includes(String(tenantId));
        lines.push('الشرط 1 (دور موظف في الحساب): ' + (staffRole ? 'نعم' : 'لا'));
        lines.push('الشرط 2 (المنشأة ضمن staffTenants): ' + (inList ? 'نعم' : 'لا'));
        const td = await getDoc(doc(db, "tenants", tenantId));
        const me = td.exists() ? (td.data().managerEmail || '') : '';
        lines.push('الشرط 3 (بريدك = managerEmail للمنشأة): ' + (me && u.email && me.toLowerCase() === u.email.toLowerCase() ? 'نعم' : 'لا') + ' (managerEmail=' + (me || 'فارغ') + ')');
    } catch (e) { lines.push('تعذر التشخيص: ' + (e.code || e.message)); }
    return lines.join('\n');
}

function explain(err) {
    if (err && err.code === 'permission-denied') {
        return 'لا توجد صلاحية للحفظ. تأكد أن حسابك مدير منشأة وأن قواعد Firestore المحدّثة منشورة (انظر ملاحظات النسخة 5).';
    }
    return ((err && err.message) || 'خطأ غير معروف') + (err && err.code ? ' [' + err.code + ']' : '');
}


// اختبار الصلاحيات (تشخيص): يكتب نصوصاً قصيرة ثم طويلة في مستند البطاقة ليعرف أين يبدأ الرفض، ثم يعيد الحالة السابقة.
window.probeCardRules = async function() {
    const tenantId = window.currentTenantIdActive;
    if (!tenantId) return alert('لا توجد منشأة محددة');
    if (!confirm('سيجرّب النظام الكتابة مؤقتاً في مستند صورة البطاقة ثم يعيده كما كان. متابعة؟')) return;
    const ref = doc(db, "tenants", tenantId, "assets", "card");
    const prev = await loadCardAsset(tenantId);
    const lines = [];
    const tiny = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const tests = [
        ['1) صورة صغيرة جداً (1x1)', tiny],
        ['2) نص بطول 50 ألف حرف', 'data:image/png;base64,' + 'A'.repeat(50000)],
        ['3) نص بطول 150 ألف حرف', 'data:image/png;base64,' + 'A'.repeat(150000)]
    ];
    for (const [name, img] of tests) {
        try {
            await setDoc(ref, { type: 'image', image: img, updatedAt: new Date().toISOString() });
            lines.push(name + ': نجح');
        } catch (e) { lines.push(name + ': رُفض [' + (e.code || e.message) + ']'); }
    }
    try {
        if (prev) await setDoc(ref, { type: 'image', image: prev.image, updatedAt: prev.updatedAt || new Date().toISOString() });
        else await deleteDoc(ref);
        lines.push('تمت إعادة الحالة السابقة');
    } catch (e) { lines.push('تعذرت إعادة الحالة: ' + (e.code || e.message) + ' (احذف الصورة بزر الحذف)'); }
    const st = document.getElementById('card-asset-status');
    if (st) { st.style.whiteSpace = 'pre-line'; st.className = 'text-xs font-bold text-gray-800'; st.textContent = 'نتيجة الاختبار:\n' + lines.join('\n'); }
    alert('نتيجة الاختبار:\n' + lines.join('\n'));
    window.loadCardAssetPreview();
};

function injectProbeButton() {
    const rm = document.getElementById('card-asset-remove-btn');
    if (!rm || document.getElementById('card-asset-probe-btn')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'card-asset-probe-btn';
    b.className = 'px-4 py-2 rounded-xl bg-gray-100 text-gray-700 border text-xs font-bold cursor-pointer';
    b.textContent = 'اختبار الصلاحيات (تشخيص)';
    b.onclick = window.probeCardRules;
    rm.parentNode.appendChild(b);
}

window.loadCardAssetPreview = async function() {
    injectProbeButton();
    pendingImage = null; setSaveEnabled(false);
    const tenantId = window.currentTenantIdActive;
    if (!tenantId) { status('لم يتم تحديد المنشأة.', 'err'); return; }
    status('جاري تحميل الصورة الحالية...');
    const a = await loadCardAsset(tenantId);
    setPreview(a ? a.image : null);
    status(a ? 'هذه هي الصورة المطبّقة حالياً على بطاقات العملاء.' : 'لا توجد صورة مخصصة بعد. اختر صورة ثم اضغط حفظ.');
};

// الخطوة 1: اختيار الصورة ومعاينتها فقط (بدون حفظ)
window.pickTenantCardImage = async function(inputEl) {
    const file = inputEl.files && inputEl.files[0];
    if (!file) { status('لم يتم اختيار ملف.', 'err'); return; }
    // رسالة فورية قبل أي معالجة
    status(`تم اختيار: ${file.name || 'صورة'} (${(file.size / 1048576).toFixed(1)} ميجابايت). جاري التجهيز...`);
    try {
        const out = await fileToProcessedDataUrl(file);
        pendingImage = out;
        setPreview(pendingImage);
        document.getElementById('card-asset-remove-btn')?.classList.add('hidden');
        setSaveEnabled(true);
        status('معاينة فقط. لم تُحفظ بعد: اضغط (2. حفظ وتطبيق على بطاقات العملاء).', 'info');
    } catch (err) {
        pendingImage = null; setSaveEnabled(false);
        status('تعذر تجهيز الصورة: ' + explain(err), 'err');
        alert('تعذر تجهيز الصورة: ' + explain(err));
    } finally {
        try { inputEl.value = ''; } catch (e) {}
    }
};

// الخطوة 2: الحفظ في Firestore
window.saveTenantCardImage = async function() {
    const tenantId = window.currentTenantIdActive;
    if (!tenantId || !pendingImage) return;
    setSaveEnabled(false);
    status('جاري الحفظ...');
    try {
        await setDoc(doc(db, "tenants", tenantId, "assets", "card"), {
            type: 'image', image: pendingImage, updatedAt: new Date().toISOString()
        });
        // تأكيد حقيقي: إعادة القراءة من الخادم
        const back = await loadCardAsset(tenantId);
        if (!back) throw new Error('تم الإرسال لكن تعذرت قراءة الصورة المحفوظة.');
        pendingImage = null;
        setPreview(back.image);
        status('تم الحفظ. ستظهر الصورة على بطاقة المنشأة في محفظة العملاء (حدّث صفحة العميل إن كانت مفتوحة).', 'ok');
        alert('تم حفظ صورة البطاقة بنجاح.');
    } catch (err) {
        setSaveEnabled(true);
        let extra = '';
        if (err && err.code) extra = '\n\n' + await diagnose(tenantId);
        status('تعذر الحفظ: ' + explain(err) + extra, 'err');
        const st = document.getElementById('card-asset-status'); if (st) st.style.whiteSpace = 'pre-line';
        alert('تعذر حفظ الصورة: ' + explain(err) + extra);
    }
};

window.removeTenantCardImage = async function() {
    const tenantId = window.currentTenantIdActive;
    if (!tenantId || !confirm('حذف صورة البطاقة والعودة للتصميم الافتراضي؟')) return;
    try {
        await deleteDoc(doc(db, "tenants", tenantId, "assets", "card"));
        pendingImage = null; setSaveEnabled(false);
        setPreview(null);
        status('تم حذف الصورة. البطاقة تعود للتدرج الافتراضي.', 'ok');
    } catch (err) {
        status('تعذر الحذف: ' + explain(err), 'err');
    }
};

window.CARD_ASSETS_VERSION = '5.1';
