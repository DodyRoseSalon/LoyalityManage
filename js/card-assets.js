import { db } from "./firebase-config.js";
import { doc, getDoc, setDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js";

// ==========================================
// صور بطاقات الولاء للمنشآت
// التخزين: مستند tenants/{id}/assets/card داخل Firestore (بدون Firebase Storage ولا خطة مدفوعة).
// الصورة تُصغَّر وتُعاد ترميزها في المتصفح قبل الحفظ (يزيل أي محتوى مخفي) ولا تتجاوز ~150KB.
// لإضافة نوع بطاقة جديد: أضف مدخلاً في CARD_TYPES ودالة render له.
// ==========================================
export const CARD_LIMITS = {
    allowedInput: ['image/png', 'image/jpeg', 'image/webp'],
    maxInputBytes: 5 * 1024 * 1024,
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

function fileToProcessedDataUrl(file) {
    return new Promise((resolve, reject) => {
        if (!CARD_LIMITS.allowedInput.includes(file.type)) return reject(new Error('الصيغة غير مدعومة. استخدم PNG أو JPG أو WEBP.'));
        if (file.size > CARD_LIMITS.maxInputBytes) return reject(new Error('حجم الصورة أكبر من 5 ميجابايت.'));
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            if (img.width < CARD_LIMITS.minWidth || img.height < CARD_LIMITS.minHeight) return reject(new Error(`الصورة صغيرة (${img.width}×${img.height}). الحد الأدنى ${CARD_LIMITS.minWidth}×${CARD_LIMITS.minHeight} والموصى به 1280×800.`));
            const { width: W, height: H } = CARD_LIMITS;
            const canvas = document.createElement('canvas');
            canvas.width = W; canvas.height = H;
            const ctx = canvas.getContext('2d');
            // قص بنمط cover للحفاظ على نسبة البطاقة
            const scale = Math.max(W / img.width, H / img.height);
            const w = img.width * scale, h = img.height * scale;
            ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
            let out = '';
            for (const q of [0.85, 0.7, 0.55, 0.4]) {
                out = canvas.toDataURL('image/webp', q);
                if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', q);
                if (out.length <= CARD_LIMITS.maxOutputChars) break;
            }
            if (!isSafeCardImage(out)) return reject(new Error('تعذر تصغير الصورة بالحجم المسموح. جرّب صورة أبسط.'));
            resolve(out);
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('تعذر قراءة الصورة.')); };
        img.src = url;
    });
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

function explain(err) {
    if (err && err.code === 'permission-denied') {
        return 'لا توجد صلاحية للحفظ. تأكد أن حسابك مدير منشأة وأن قواعد Firestore المحدّثة منشورة (انظر ملاحظات النسخة 5).';
    }
    return (err && err.message) || 'خطأ غير معروف';
}

window.loadCardAssetPreview = async function() {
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
    inputEl.value = '';
    if (!file) return;
    try {
        status('جاري تجهيز الصورة...');
        pendingImage = await fileToProcessedDataUrl(file);
        setPreview(pendingImage);
        document.getElementById('card-asset-remove-btn')?.classList.add('hidden');
        setSaveEnabled(true);
        status('معاينة فقط. لم تُحفظ بعد: اضغط (2. حفظ وتطبيق على بطاقات العملاء).', 'info');
    } catch (err) {
        pendingImage = null; setSaveEnabled(false);
        status('تعذر تجهيز الصورة: ' + explain(err), 'err');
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
        status('تعذر الحفظ: ' + explain(err), 'err');
        alert('تعذر حفظ الصورة: ' + explain(err));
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
