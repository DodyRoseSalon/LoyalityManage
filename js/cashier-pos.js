import { db, auth } from "./firebase-config.js";
import { collection, doc, getDoc, setDoc, updateDoc, getDocs, query, where, limit, writeBatch } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js";
import { tiersConfig, earnedPointsFor, invoiceCounts } from "./loyalty-core.js";
import { getLoyaltyStatus, applyExpiry, grantMonthlyGift } from "./loyalty-data.js";

let html5QrCode = null;
let activePosCustomerUid = null;
let activeTenantRules = { currencyPerPoint: 10, pointValue: 1, minRedemption: 50 };
let currentTenantCurrency = 'ريال سعودي';
let activeLoyalty = null; // آخر حالة ولاء للعميل المعروض (المستوى، الرصيد الفعّال، هدية الشهر)
const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function renderLoyaltyBox() {
    let box = document.getElementById('pos-loyalty-box');
    if (!box) {
        const anchor = document.getElementById('pos-c-details');
        if (!anchor || !anchor.parentElement) return;
        box = document.createElement('div');
        box.id = 'pos-loyalty-box';
        box.className = 'mt-2 text-xs space-y-1';
        anchor.parentElement.appendChild(box);
    }
    const st = activeLoyalty;
    let h = '';
    if (st && st.cfg.enabled && st.tier) {
        h += `<div><span class="tier-chip tier-${['blue','silver','gold','teal'][st.tierIdx] || 'blue'}">${'★'.repeat(st.tierIdx + 1)} ${escHtml(st.tier.name)}</span> <span class="text-gray-600">عدد الفواتير: ${st.count}${st.next ? ` | يتبقى ${st.next.remaining} للمستوى «${escHtml(st.next.name)}»` : ''}</span></div>`;
        if (st.tier.gift) h += `<div class="text-gray-600">هدايا المستوى: ${escHtml(st.tier.gift)}</div>`;
        if (st.giftDue) {
            const what = [st.giftDue.points > 0 ? st.giftDue.points + ' نقطة' : '', st.giftDue.text].filter(Boolean).join(' + ');
            h += `<div><button onclick="posGrantMonthlyGift()" class="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1 rounded-lg font-bold cursor-pointer">منح هدية هذا الشهر: ${escHtml(what)}</button></div>`;
        }
    }
    if (st && st.cfg.expiryDays > 0) {
        if (st.expiredNow > 0) h += `<div class="text-red-600">نقاط منتهية الصلاحية (${st.expiredNow}) ستُخصم من الرصيد عند أول عملية.</div>`;
        if (st.nextExpiry) h += `<div class="text-gray-600">${st.nextExpiry.points} نقطة تنتهي بتاريخ ${st.nextExpiry.date.toLocaleDateString('ar-SA-u-nu-latn')}</div>`;
    }
    box.innerHTML = h;
}

// قبل أي منح أو استبدال: تسجيل النقاط المنتهية في كشف الحساب (تبقى في السجل ولا تُحذف)
async function settleExpiry(tenantId, uid) {
    const walletSnap = await getDoc(doc(db, "tenants", tenantId, "customers", uid));
    const wallet = walletSnap.exists() ? walletSnap.data() : null;
    if (!wallet) return null;
    const st = await getLoyaltyStatus(tenantId, uid, activeTenantRules, wallet);
    if (st.expiredNow > 0) {
        wallet.points = await applyExpiry(tenantId, uid, st.expiredNow, Number(wallet.points) || 0, auth.currentUser ? auth.currentUser.uid : '');
    }
    return { wallet, st };
}

window.posGrantMonthlyGift = async function() {
    const tenantId = resolveTenantId(null);
    if (!tenantId || !activePosCustomerUid || !activeLoyalty || !activeLoyalty.giftDue) return;
    try {
        const settled = await settleExpiry(tenantId, activePosCustomerUid);
        if (!settled) return alert('لا توجد محفظة لهذا العميل في الفرع.');
        const fresh = await getLoyaltyStatus(tenantId, activePosCustomerUid, activeTenantRules, settled.wallet);
        if (!fresh.giftDue) { activeLoyalty = fresh; renderLoyaltyBox(); return alert('تم منح هدية هذا الشهر من قبل.'); }
        const after = await grantMonthlyGift(tenantId, activePosCustomerUid, Number(settled.wallet.points) || 0, fresh.giftDue, auth.currentUser ? auth.currentUser.uid : '');
        document.getElementById('pos-c-points').innerText = after;
        await refreshLoyalty(tenantId, activePosCustomerUid);
        alert('تم منح هدية هذا الشهر.');
    } catch (err) {
        alert('تعذر منح الهدية: ' + err.message);
    }
};

async function refreshLoyalty(tenantId, uid) {
    const w = await getDoc(doc(db, "tenants", tenantId, "customers", uid));
    if (!w.exists()) return;
    activeLoyalty = await getLoyaltyStatus(tenantId, uid, activeTenantRules, w.data());
    document.getElementById('pos-c-points').innerText = activeLoyalty.active;
    renderLoyaltyBox();
}
// معرف المنشأة الحقيقي للكاشير (يُحدد من بيانات الحساب بعد التحقق من وجود المنشأة).
// لا نعتمد أبدا على نص عنصر الصفحة (كان يعطي '--' فتُكتب النقاط في منشأة وهمية).
let cashierTenantId = null;
function resolveTenantId(passedId) {
    const bad = (v) => !v || v === '--' || v === '1001' || /[\/\s]/.test(v);
    if (cashierTenantId && !bad(cashierTenantId)) return cashierTenantId;
    if (!bad(passedId)) return passedId;
    return null;
}

window.loadCashierDashboard = async function(currentUserTenantId) {
    if (!currentUserTenantId) return;
    try {
        const tDoc = await getDoc(doc(db, "tenants", currentUserTenantId));
        if (tDoc.exists()) {
            cashierTenantId = currentUserTenantId;
            const data = tDoc.data();
            if(document.getElementById('cashier-tenant-name')) {
                document.getElementById('cashier-tenant-name').innerText = data.businessName || currentUserTenantId;
            }
            currentTenantCurrency = data.currency || 'ريال سعودي';
            document.querySelectorAll('.pos-curr-text').forEach(el => el.innerText = currentTenantCurrency);
            if (data.loyaltyRules) activeTenantRules = data.loyaltyRules;
        }
    } catch (err) {
        console.error("Error loading cashier dashboard:", err);
    }
};

window.toggleCameraScanner = function(currentUserTenantId) {
    const readerDiv = document.getElementById('reader');
    const btn = document.getElementById('cam-toggle-btn');
    
    if (html5QrCode && html5QrCode.isScanning) {
        stopCamera();
        return;
    }

    readerDiv.classList.remove('hidden');
    btn.innerHTML = '<i class="fa-solid fa-stop"></i><span>إيقاف الكاميرا</span>';
    
    html5QrCode = new Html5Qrcode("reader");
    html5QrCode.start(
        { facingMode: "environment" }, 
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
            const cleanUid = decodedText.trim();
            document.getElementById('pos-customer-uid').value = cleanUid;
            stopCamera();
            posFindCustomer(currentUserTenantId);
        },
        () => {}
    ).catch(() => {
        alert('تعذر تشغيل الكاميرا: تأكد من السماح للمتصفح بالوصول للكاميرا.');
        readerDiv.classList.add('hidden');
        btn.innerHTML = '<i class="fa-solid fa-camera"></i><span>تشغيل كاميرا المسح</span>';
    });
};

function stopCamera() {
    if (html5QrCode && html5QrCode.isScanning) {
        html5QrCode.stop().then(() => {
            html5QrCode.clear();
            document.getElementById('reader').classList.add('hidden');
            document.getElementById('cam-toggle-btn').innerHTML = '<i class="fa-solid fa-camera"></i><span>تشغيل كاميرا المسح</span>';
        }).catch(err => console.error(err));
    } else {
        if(document.getElementById('reader')) document.getElementById('reader').classList.add('hidden');
        if(document.getElementById('cam-toggle-btn')) document.getElementById('cam-toggle-btn').innerHTML = '<i class="fa-solid fa-camera"></i><span>تشغيل كاميرا المسح</span>';
    }
}

window.posFindCustomer = async function(currentUserTenantId) {
    currentUserTenantId = resolveTenantId(currentUserTenantId);
    if (!currentUserTenantId) return alert('تعذر تحديد المنشأة الحالية. اضغط خروج ثم تبديل المستخدم وسجّل الدخول من جديد.');
    stopCamera();
    const searchVal = document.getElementById('pos-customer-uid').value.trim();
    if (!searchVal) return alert('الرجاء مسح الكود بالكاميرا أو إدخال معرف العميل أو رقم الهاتف.');

    try {
        let customerUid = searchVal;
        let userDoc = await getDoc(doc(db, "users", customerUid));

        if (!userDoc.exists() || userDoc.data().role !== 'customer') {
            // Search by phone inside THIS facility's own customer wallets only (no scan of all users)
            let foundUser = null;
            const walletsCol = collection(db, "tenants", currentUserTenantId, "customers");
            for (const field of ['phone', 'secondaryPhone']) {
                if (foundUser) break;
                const q = query(walletsCol, where(field, '==', searchVal), limit(1));
                const snap = await getDocs(q);
                snap.forEach(d => { foundUser = { id: d.id }; });
            }

            if (foundUser) {
                customerUid = foundUser.id;
                userDoc = await getDoc(doc(db, "users", customerUid));
            }
        }

        if (!userDoc.exists() || userDoc.data().role !== 'customer') {
            alert('لم يتم العثور على عميل بهذا المعرف أو رقم الهاتف في النظام المركزي.');
            return;
        }

        const userData = userDoc.data();
        activePosCustomerUid = customerUid;

        const walletRef = doc(db, "tenants", currentUserTenantId, "customers", customerUid);
        const walletDoc = await getDoc(walletRef);
        activeLoyalty = walletDoc.exists() ? await getLoyaltyStatus(currentUserTenantId, customerUid, activeTenantRules, walletDoc.data()) : null;
        let currentPoints = activeLoyalty ? activeLoyalty.active : 0;

        document.getElementById('pos-c-name').innerText = userData.name;
        document.getElementById('pos-c-phone').innerText = `هاتف: ${userData.phone || '--'} ${userData.secondaryPhone ? `| إضافي: ${userData.secondaryPhone}` : ''}`;
        document.getElementById('pos-c-email').innerText = userData.email;
        
        let detailsText = '';
        if (userData.gender) detailsText += `النوع: ${userData.gender} `;
        if (userData.city) detailsText += `| المدينة: ${userData.city} `;
        if (userData.birthdate) detailsText += `| ميلاد: ${userData.birthdate} `;
        document.getElementById('pos-c-details').innerText = detailsText || 'لا توجد تفاصيل إضافية مسجلة';

        document.getElementById('pos-c-points').innerText = currentPoints;
        renderLoyaltyBox();
        document.getElementById('pos-active-session').classList.remove('hidden');
    } catch (err) {
        alert('خطأ أثناء البحث عن العميل: ' + err.message);
    }
};

window.resetPosSession = function() {
    activePosCustomerUid = null;
    activeLoyalty = null;
    renderLoyaltyBox();
    const input = document.getElementById('pos-customer-uid');
    input.value = '';
    document.getElementById('pos-active-session').classList.add('hidden');
    document.getElementById('pos-amount-input').value = '';
    document.getElementById('pos-service-price-input').value = '';
    input.focus();
};

window.posEarnPoints = async function(currentUserTenantId) {
    currentUserTenantId = resolveTenantId(currentUserTenantId);
    if (!currentUserTenantId) return alert('تعذر تحديد المنشأة الحالية. اضغط خروج ثم تبديل المستخدم وسجّل الدخول من جديد.');
    if (!activePosCustomerUid) return;
    const amount = Number(document.getElementById('pos-amount-input').value);
    if (amount <= 0) return alert('الرجاء إدخال مبلغ فاتورة صحيح.');

    const walletRef = doc(db, "tenants", currentUserTenantId, "customers", activePosCustomerUid);
    try {
        await settleExpiry(currentUserTenantId, activePosCustomerUid);
    } catch (err) {
        return alert('تعذر تحديث النقاط المنتهية: ' + err.message);
    }
    const walletDoc = await getDoc(walletRef);
    // المستوى الحالي (قبل هذه الفاتورة) يحدد نسبة النقاط
    const status = await getLoyaltyStatus(currentUserTenantId, activePosCustomerUid, activeTenantRules, walletDoc.exists() ? walletDoc.data() : null);
    const earnedPoints = earnedPointsFor(activeTenantRules, status.cfg, status.tierIdx, amount);

    let newPoints = earnedPoints;
    const userDoc = await getDoc(doc(db, "users", activePosCustomerUid));
    const userData = userDoc.data();

    if (walletDoc.exists()) {
        newPoints += (walletDoc.data().points || 0);
    }

    try {
        const nowIso = new Date().toISOString();
        const batch = writeBatch(db);
        batch.set(walletRef, {
            name: userData.name,
            phone: userData.phone || '',
            secondaryPhone: userData.secondaryPhone || '',
            email: userData.email,
            gender: userData.gender || '',
            country: userData.country || '',
            city: userData.city || '',
            address: userData.address || '',
            birthdate: userData.birthdate || '',
            anniversary: userData.anniversary || '',
            hobbies: userData.hobbies || '',
            points: newPoints,
            lastVisit: nowIso
        }, { merge: true });
        // كشف الحساب: سجل الحركة يُكتب مع تغيير الرصيد في عملية واحدة
        if (earnedPoints > 0) {
            batch.set(doc(collection(walletRef, "transactions")), {
                type: 'earn',
                points: earnedPoints,
                amount: amount,
                balanceAfter: newPoints,
                createdAt: nowIso,
                by: auth.currentUser ? auth.currentUser.uid : ''
            });
        }
        await batch.commit();
    } catch (err) {
        return alert('تعذر حفظ العملية (قد يكون الرصيد تغيّر من جهاز آخر). أعد البحث عن العميل وحاول مرة ثانية. ' + err.message);
    }

    alert(`تم بنجاح منح العميل ${earnedPoints} نقطة! الرصيد الإجمالي بالمحفظة: ${newPoints} نقطة.`);
    document.getElementById('pos-c-points').innerText = newPoints;
    try { await refreshLoyalty(currentUserTenantId, activePosCustomerUid); } catch (e) {}
    document.getElementById('pos-amount-input').value = '';
};

window.posRedeemPoints = async function(currentUserTenantId) {
    currentUserTenantId = resolveTenantId(currentUserTenantId);
    if (!currentUserTenantId) return alert('تعذر تحديد المنشأة الحالية. اضغط خروج ثم تبديل المستخدم وسجّل الدخول من جديد.');
    if (!activePosCustomerUid) return;
    const servicePrice = Number(document.getElementById('pos-service-price-input').value);
    if (servicePrice <= 0) return alert('الرجاء إدخال قيمة الخدمة الفعلية.');

    const pointValue = activeTenantRules.pointValue || 1;
    const minRedemption = activeTenantRules.minRedemption ?? 50;
    const requiredPoints = Math.ceil(servicePrice / pointValue);

    const walletRef = doc(db, "tenants", currentUserTenantId, "customers", activePosCustomerUid);
    try {
        await settleExpiry(currentUserTenantId, activePosCustomerUid);
    } catch (err) {
        return alert('تعذر تحديث النقاط المنتهية: ' + err.message);
    }
    const walletDoc = await getDoc(walletRef);

    if (!walletDoc.exists()) return alert('لا توجد محفظة لهذا العميل في الفرع.');
    const currentPts = walletDoc.data().points || 0;

    if (currentPts < minRedemption) {
        return alert(`عذراً، رصيد العميل الحالي (${currentPts} نقطة) أقل من الحد الأدنى المسموح للاستبدال وهو (${minRedemption} نقطة).`);
    }

    if (requiredPoints > currentPts) {
        return alert(`رصيد النقاط الحالي (${currentPts} نقطة) لا يكفي لتغطية هذه الخدمة. النقاط المطلوبة حسب السعر (${servicePrice} ${currentTenantCurrency}) هي: ${requiredPoints} نقطة.`);
    }

    const remainingPts = currentPts - requiredPoints;
    try {
        const nowIso = new Date().toISOString();
        const batch = writeBatch(db);
        batch.update(walletRef, {
            points: remainingPts,
            lastVisit: nowIso
        });
        // كشف الحساب: سجل الحركة يُكتب مع تغيير الرصيد في عملية واحدة
        batch.set(doc(collection(walletRef, "transactions")), {
            type: 'redeem',
            points: requiredPoints,
            amount: servicePrice,
            balanceAfter: remainingPts,
            createdAt: nowIso,
            by: auth.currentUser ? auth.currentUser.uid : ''
        });
        await batch.commit();
    } catch (err) {
        return alert('تعذر حفظ العملية (قد يكون الرصيد تغيّر من جهاز آخر). أعد البحث عن العميل وحاول مرة ثانية. ' + err.message);
    }

    alert(`تم استبدال وخصم ${requiredPoints} نقطة مقابل الخدمة بقيمة ${servicePrice} ${currentTenantCurrency}! الرصيد المتبقي: ${remainingPts} نقطة.`);
    document.getElementById('pos-c-points').innerText = remainingPts;
    document.getElementById('pos-service-price-input').value = '';
    try { await refreshLoyalty(currentUserTenantId, activePosCustomerUid); } catch (e) {}
};



