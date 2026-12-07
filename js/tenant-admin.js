import { db } from "./firebase-config.js";
import { doc, getDoc, updateDoc, collection, getDocs, setDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js";

let allTenantCustomersCache = [];
let activeTenantReportTab = 'all';
let currentTenantIdActive = '';

// تحميل بيانات لوحة تحكم مدير المنشأة
window.loadTenantAdminData = async function(tenantId) {
    if (!tenantId) return;
    currentTenantIdActive = tenantId;
    window.currentTenantIdActive = tenantId;
    
    try {
        const tDoc = await getDoc(doc(db, "tenants", tenantId));
        if (!tDoc.exists()) return;

        const data = tDoc.data();
        document.getElementById('current-tenant-name').innerText = data.businessName || tenantId;
        document.getElementById('current-tenant-id-badge').innerText = tenantId;
        document.getElementById('tenant-country-badge').innerText = data.country || 'السعودية';
        document.getElementById('tenant-currency-badge').innerText = data.currency || 'ريال سعودي';
        
        if (data.loyaltyRules) {
            document.getElementById('rule-currency-per-point').value = data.loyaltyRules.currencyPerPoint || 10;
            document.getElementById('rule-point-value').value = data.loyaltyRules.pointValue || 1;
            document.getElementById('rule-min-redemption').value = data.loyaltyRules.minRedemption || 50;
            document.getElementById('rule-welcome-points').value = data.loyaltyRules.welcomePoints || 50;
            document.getElementById('rule-referral-points').value = data.loyaltyRules.referralPoints || 25;
        }
        if (typeof window.renderTierSettings === 'function') window.renderTierSettings(tenantId, data.loyaltyRules || {});

        const directLink = `${window.location.origin}${window.location.pathname}?tenant=${tenantId}`;
        const directLinkInput = document.getElementById('tenant-direct-reg-link');
        if (directLinkInput) directLinkInput.value = directLink;

        const qrContainer = document.getElementById('tenant-reg-qrcode');
        if (qrContainer && typeof QRCode !== 'undefined') {
            qrContainer.innerHTML = '';
            new QRCode(qrContainer, {
                text: directLink,
                width: 140,
                height: 140,
                colorDark: "#000000",
                colorLight: "#ffffff",
                correctLevel: QRCode.CorrectLevel.H
            });
        }

        if (typeof window.loadTenantServices === 'function') window.loadTenantServices(tenantId);
        if (typeof window.loadTenantAbout === 'function') window.loadTenantAbout(tenantId);
        if (typeof window.loadTenantContact === 'function') window.loadTenantContact(tenantId);
        if (typeof window.loadTenantOffers === 'function') window.loadTenantOffers(tenantId);
        if (typeof window.loadTenantGallery === 'function') window.loadTenantGallery(tenantId);
        if (typeof window.loadTenantCustomers === 'function') window.loadTenantCustomers(tenantId);

    } catch (err) {
        console.error("Error loading tenant admin data:", err);
    }
};

// حفظ ضوابط الولاء للمنشأة
window.saveTenantLoyaltyRules = async function(e, tenantId) {
    e.preventDefault();
    if (!tenantId) return;

    // حقول محددة فقط (مسارات منقطة) كي لا تُمسح إعدادات المستويات والصلاحية المحفوظة
    const loyaltyRules = {
        'loyaltyRules.currencyPerPoint': Number(document.getElementById('rule-currency-per-point').value),
        'loyaltyRules.pointValue': Number(document.getElementById('rule-point-value').value),
        'loyaltyRules.minRedemption': Number(document.getElementById('rule-min-redemption').value),
        'loyaltyRules.welcomePoints': Number(document.getElementById('rule-welcome-points').value),
        'loyaltyRules.referralPoints': Number(document.getElementById('rule-referral-points').value)
    };

    try {
        await updateDoc(doc(db, "tenants", tenantId), loyaltyRules);
        
        alert('تم حفظ ضوابط الولاء بنجاح!');
    } catch (err) {
        console.error("Error saving rules:", err);
        alert('حدث خطأ أثناء الحفظ: ' + err.message);
    }
};

window.saveTenantAbout = async function(e, tenantId) {
    e.preventDefault();
    const about = document.getElementById('tenant-about-text').value.trim();
    try {
        await updateDoc(doc(db, "tenants", tenantId), { about });
        alert('تم حفظ النبذة التعريفية بنجاح!');
    } catch (err) {
        alert('خطأ: ' + err.message);
    }
};

window.loadTenantAbout = async function(tenantId) {
    const tDoc = await getDoc(doc(db, "tenants", tenantId));
    if (tDoc.exists() && document.getElementById('tenant-about-text')) {
        document.getElementById('tenant-about-text').value = tDoc.data().about || '';
    }
};

window.saveTenantContact = async function(e, tenantId) {
    e.preventDefault();
    const contact = {
        phone: document.getElementById('contact-phone').value.trim(),
        email: document.getElementById('contact-email').value.trim(),
        web: document.getElementById('contact-web').value.trim(),
        whatsapp: document.getElementById('contact-whatsapp').value.trim(),
        facebook: document.getElementById('contact-facebook').value.trim(),
        instagram: document.getElementById('contact-instagram').value.trim(),
        snapchat: document.getElementById('contact-snapchat').value.trim(),
        tiktok: document.getElementById('contact-tiktok').value.trim(),
        googleReviews: document.getElementById('contact-google-reviews').value.trim()
    };
    try {
        await updateDoc(doc(db, "tenants", tenantId), { contact });
        alert('تم حفظ بيانات التواصل والسوشيال بنجاح!');
    } catch (err) {
        alert('خطأ: ' + err.message);
    }
};

window.loadTenantContact = async function(tenantId) {
    const tDoc = await getDoc(doc(db, "tenants", tenantId));
    if (tDoc.exists() && tDoc.data().contact) {
        const c = tDoc.data().contact;
        if(document.getElementById('contact-phone')) document.getElementById('contact-phone').value = c.phone || '';
        if(document.getElementById('contact-email')) document.getElementById('contact-email').value = c.email || '';
        if(document.getElementById('contact-web')) document.getElementById('contact-web').value = c.web || '';
        if(document.getElementById('contact-whatsapp')) document.getElementById('contact-whatsapp').value = c.whatsapp || '';
        if(document.getElementById('contact-facebook')) document.getElementById('contact-facebook').value = c.facebook || '';
        if(document.getElementById('contact-instagram')) document.getElementById('contact-instagram').value = c.instagram || '';
        if(document.getElementById('contact-snapchat')) document.getElementById('contact-snapchat').value = c.snapchat || '';
        if(document.getElementById('contact-tiktok')) document.getElementById('contact-tiktok').value = c.tiktok || '';
        if(document.getElementById('contact-google-reviews')) document.getElementById('contact-google-reviews').value = c.googleReviews || '';
    }
};

window.addTenantService = async function(e, tenantId) {
    e.preventDefault();
    const name = document.getElementById('srv-name').value.trim();
    const price = Number(document.getElementById('srv-price').value);
    const notes = document.getElementById('srv-notes').value.trim();

    try {
        const srvRef = doc(collection(db, "tenants", tenantId, "services"));
        await setDoc(srvRef, { name, price, notes, isActive: true, createdAt: new Date().toISOString() });
        alert('تم إضافة الخدمة بنجاح!');
        document.getElementById('srv-name').value = '';
        document.getElementById('srv-price').value = '';
        document.getElementById('srv-notes').value = '';
        window.loadTenantServices(tenantId);
    } catch (err) {
        alert('خطأ: ' + err.message);
    }
};

window.loadTenantServices = async function(tenantId) {
    const listEl = document.getElementById('admin-services-list');
    if (!listEl) return;
    try {
        const snap = await getDocs(collection(db, "tenants", tenantId, "services"));
        if (snap.empty) {
            listEl.innerHTML = '<p class="text-gray-400 text-sm">لا توجد خدمات مضافة حتى الآن.</p>';
            return;
        }
        let html = '<table class="w-full text-right border-collapse"><thead><tr class="bg-gray-50 border-b text-xs text-gray-500"><th class="p-2">الخدمة</th><th class="p-2">السعر</th><th class="p-2">ملاحظات</th><th class="p-2 text-center">إجراءات</th></tr></thead><tbody class="divide-y">';
        snap.forEach(d => {
            const s = d.data();
            html += `<tr class="hover:bg-gray-50">
                <td class="p-2 font-bold text-indigo-900">${esc(s.name)}</td>
                <td class="p-2 text-emerald-600 font-bold">${esc(s.price)}</td>
                <td class="p-2 text-gray-500">${esc(s.notes || '--')}</td>
                <td class="p-2 text-center">
                    <button onclick="deleteTenantService(${escJs(tenantId)}, ${escJs(d.id)})" class="text-red-500 hover:text-red-700 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"><i class="fa-solid fa-trash-can"></i><span>حذف</span></button>
                </td>
            </tr>`;
        });
        html += '</tbody></table>';
        listEl.innerHTML = html;
    } catch (err) {
        listEl.innerHTML = '<p class="text-red-500 text-sm">خطأ في التحميل.</p>';
    }
};

window.deleteTenantService = async function(tenantId, srvId) {
    if (!confirm('هل أنت متأكد من حذف هذه الخدمة؟')) return;
    try {
        await deleteDoc(doc(db, "tenants", tenantId, "services", srvId));
        window.loadTenantServices(tenantId);
    } catch (err) {
        alert('خطأ: ' + err.message);
    }
};

window.addTenantOffer = async function(e, tenantId) {
    e.preventDefault();
    const title = document.getElementById('offer-title').value.trim();
    const desc = document.getElementById('offer-desc').value.trim();
    const img = document.getElementById('offer-img').value.trim();

    try {
        await setDoc(doc(collection(db, "tenants", tenantId, "offers")), {
            title, desc, img, createdAt: new Date().toISOString()
        });
        alert('تم نشر العرض بنجاح!');
        document.getElementById('offer-title').value = '';
        document.getElementById('offer-desc').value = '';
        document.getElementById('offer-img').value = '';
        window.loadTenantOffers(tenantId);
    } catch (err) {
        alert('خطأ: ' + err.message);
    }
};

window.loadTenantOffers = async function(tenantId) {
    const listEl = document.getElementById('admin-offers-list');
    if (!listEl) return;
    try {
        const snap = await getDocs(collection(db, "tenants", tenantId, "offers"));
        if (snap.empty) {
            listEl.innerHTML = '<p class="text-gray-400 text-sm">لا توجد عروض منشورة حالياً.</p>';
            return;
        }
        let html = '';
        snap.forEach(d => {
            const o = d.data();
            html += `<div class="p-3 bg-gray-50 border rounded-xl flex justify-between items-center">
                <div>
                    <h6 class="font-bold text-indigo-900">${esc(o.title)}</h6>
                    <p class="text-xs text-gray-500">${esc(o.desc || '')}</p>
                </div>
                <button onclick="deleteTenantOffer(${escJs(tenantId)}, ${escJs(d.id)})" class="text-red-500 hover:text-red-700 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"><i class="fa-solid fa-trash-can"></i><span>حذف</span></button>
            </div>`;
        });
        listEl.innerHTML = html;
    } catch (e) {
        listEl.innerHTML = '<p class="text-red-500 text-sm">فشل تحميل العروض.</p>';
    }
};

window.deleteTenantOffer = async function(tenantId, offerId) {
    if (!confirm('حذف هذا العرض؟')) return;
    await deleteDoc(doc(db, "tenants", tenantId, "offers", offerId));
    window.loadTenantOffers(tenantId);
};

window.addTenantGalleryImage = async function(e, tenantId) {
    e.preventDefault();
    const url = document.getElementById('gallery-img-url').value.trim();
    if (!url) return;
    try {
        await setDoc(doc(collection(db, "tenants", tenantId, "gallery")), {
            url, createdAt: new Date().toISOString()
        });
        alert('تم إضافة الصورة للمعرض بنجاح!');
        document.getElementById('gallery-img-url').value = '';
        window.loadTenantGallery(tenantId);
    } catch (err) {
        alert('خطأ: ' + err.message);
    }
};

window.uploadGalleryTxtFile = async function(tenantId) {
    const fileInput = document.getElementById('gallery-txt-file');
    if (!fileInput.files || fileInput.files.length === 0) return alert('الرجاء اختيار ملف نصي (.txt).');
    
    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = async function(e) {
        const text = e.target.result;
        const lines = text.split('\n');
        let count = 0;
        for (let line of lines) {
            const url = line.trim();
            if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
                await setDoc(doc(collection(db, "tenants", tenantId, "gallery")), {
                    url, createdAt: new Date().toISOString()
                });
                count++;
            }
        }
        alert(`تم بنجاح رفع ${count} صورة إلى معرض المنشأة من الملف النصي!`);
        fileInput.value = '';
        window.loadTenantGallery(tenantId);
    };
    reader.readAsText(file);
};

window.loadTenantGallery = async function(tenantId) {
    const listEl = document.getElementById('admin-gallery-list');
    if (!listEl) return;
    try {
        const snap = await getDocs(collection(db, "tenants", tenantId, "gallery"));
        if (snap.empty) {
            listEl.innerHTML = '<p class="text-gray-400 text-sm col-span-4">لا توجد صور في المعرض.</p>';
            return;
        }
        let html = '';
        snap.forEach(d => {
            const img = d.data();
            html += `<div class="relative group rounded-xl overflow-hidden border shadow-xs bg-white">
                <img src="${safeUrl(img.url)}" class="w-full h-32 object-cover">
                <button onclick="deleteTenantGalleryImage(${escJs(tenantId)}, ${escJs(d.id)})" class="absolute top-2 left-2 bg-red-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition shadow-md cursor-pointer"><i class="fa-solid fa-xmark"></i></button>
            </div>`;
        });
        listEl.innerHTML = html;
    } catch (e) {
        listEl.innerHTML = '<p class="text-red-500 text-sm col-span-4">فشل تحميل المعرض.</p>';
    }
};

window.deleteTenantGalleryImage = async function(tenantId, imgId) {
    if (!confirm('حذف هذه الصورة من المعرض؟')) return;
    await deleteDoc(doc(db, "tenants", tenantId, "gallery", imgId));
    window.loadTenantGallery(tenantId);
};

// ==========================================
// العملاء والتقارير الأربعة لمدير المنشأة
// ==========================================
window.loadTenantCustomers = async function(tenantId) {
    const listEl = document.getElementById('tenant-customers-list');
    if (!listEl) return;
    try {
        const snap = await getDocs(collection(db, "tenants", tenantId, "customers"));
        allTenantCustomersCache = [];
        if (snap.empty) {
            listEl.innerHTML = '<p class="text-gray-400 text-sm py-4">لا توجد عملاء مسجلون في هذه المنشأة حتى الآن.</p>';
            if(document.getElementById('tenant-stat-customers')) document.getElementById('tenant-stat-customers').innerText = '0';
            if(document.getElementById('tenant-stat-points')) document.getElementById('tenant-stat-points').innerText = '0';
            window.renderTenantReportsDashboard(tenantId, activeTenantReportTab);
            return;
        }
        let totalPts = 0;
        snap.forEach(d => {
            const c = d.data();
            const pts = Number(c.points || 0);
            totalPts += pts;
            allTenantCustomersCache.push({ id: d.id, ...c, points: pts });
        });
        if(document.getElementById('tenant-stat-customers')) document.getElementById('tenant-stat-customers').innerText = allTenantCustomersCache.length;
        if(document.getElementById('tenant-stat-points')) document.getElementById('tenant-stat-points').innerText = totalPts;

        renderTenantCustomersTable(allTenantCustomersCache);
        window.renderTenantReportsDashboard(tenantId, activeTenantReportTab);
    } catch (err) {
        listEl.innerHTML = '<p class="text-red-500 text-sm">خطأ في تحميل عملاء المنشأة.</p>';
    }
};

window.renderTenantReportsDashboard = function(tenantId = currentTenantIdActive, reportTab = activeTenantReportTab) {
    activeTenantReportTab = reportTab;
    const reportsBox = document.getElementById('tenant-admin-reports-box');
    if (!reportsBox) return;

    const currentMonth = String(new Date().getMonth() + 1).padStart(2, '0');

    const birthdayCustomers = allTenantCustomersCache.filter(c => {
        if (!c.birthdate) return false;
        const parts = String(c.birthdate).split('-');
        return parts[1] === currentMonth;
    });

    const anniversaryCustomers = allTenantCustomersCache.filter(c => {
        if (!c.anniversary) return false;
        const parts = String(c.anniversary).split('-');
        return parts[1] === currentMonth;
    });

    const sortedByPointsAndActivity = [...allTenantCustomersCache].sort((a, b) => {
        const dateA = a.updatedAt || a.lastVisitAt || a.createdAt || '';
        const dateB = b.updatedAt || b.lastVisitAt || b.createdAt || '';
        if (dateA && dateB && dateA !== dateB) return String(dateB).localeCompare(String(dateA));
        return Number(b.points || 0) - Number(a.points || 0);
    });

    const totalPointsAll = allTenantCustomersCache.reduce((sum, c) => sum + Number(c.points || 0), 0);

    let listToShow = allTenantCustomersCache;
    let titleText = '1. تقرير العملاء والمحافظ';
    if (reportTab === 'birthdays') {
        listToShow = birthdayCustomers;
        titleText = `2. تقرير أعياد ميلاد الشهر (شهر ${currentMonth})`;
    } else if (reportTab === 'anniversaries') {
        listToShow = anniversaryCustomers;
        titleText = `3. تقرير تواريخ الزواج والمناسبات بالشهر (شهر ${currentMonth})`;
    } else if (reportTab === 'activity') {
        listToShow = sortedByPointsAndActivity;
        titleText = '4. تقرير حركة ونشاط النقاط للعملاء المرتبطين';
    }

    let rowsHtml = '';
    if (!listToShow.length) {
        rowsHtml = '<tr><td colspan="5" class="p-4 text-center text-gray-400">لا توجد سجلات مطابقة لهذا التقرير حالياً.</td></tr>';
    } else {
        listToShow.forEach(c => {
            const activityDateRaw = c.updatedAt || c.lastVisitAt || c.createdAt || '';
            const activityLabel = activityDateRaw && !isNaN(new Date(activityDateRaw).getTime())
                ? new Date(activityDateRaw).toLocaleDateString('ar-SA')
                : 'مسجل';
            rowsHtml += `
                <tr class="hover:bg-gray-50 text-xs">
                    <td class="p-2.5 font-bold text-indigo-950">${esc(c.name || '--')}</td>
                    <td class="p-2.5 font-mono" dir="ltr">${esc(c.phone || '--')}</td>
                    <td class="p-2.5 font-extrabold text-emerald-700">${c.points || 0} نقطة</td>
                    <td class="p-2.5 text-gray-600">${esc(c.birthdate || '--')} / ${esc(c.anniversary || '--')}</td>
                    <td class="p-2.5 text-gray-500">${activityLabel}</td>
                </tr>
            `;
        });
    }

    reportsBox.innerHTML = `
        <div class="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div>
                    <h4 class="font-extrabold text-sm text-indigo-950">${titleText}</h4>
                    <p class="text-[11px] text-gray-500">عدد السجلات: ${listToShow.length} • إجمالي نقاط المنشأة: ${totalPointsAll}</p>
                </div>
                <button type="button" onclick="window.exportTenantCustomersCSV(${escJs(reportTab)})" class="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5">
                    <i class="fa-solid fa-file-csv"></i>
                    <span>تصدير CSV</span>
                </button>
            </div>

            <div class="grid grid-cols-2 md:grid-cols-4 gap-2 text-right">
                <button type="button" onclick="window.renderTenantReportsDashboard(${escJs(tenantId)}, 'all')" class="p-2.5 rounded-xl border text-xs transition cursor-pointer ${reportTab === 'all' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-indigo-50/70 hover:bg-indigo-100 text-indigo-950'}">
                    <div class="font-bold">1. العملاء والمحافظ</div>
                    <div class="text-sm font-extrabold mt-0.5">${allTenantCustomersCache.length} عميل</div>
                </button>
                <button type="button" onclick="window.renderTenantReportsDashboard(${escJs(tenantId)}, 'birthdays')" class="p-2.5 rounded-xl border text-xs transition cursor-pointer ${reportTab === 'birthdays' ? 'bg-pink-600 text-white border-pink-600' : 'bg-pink-50/70 hover:bg-pink-100 text-pink-950'}">
                    <div class="font-bold">2. أعياد ميلاد الشهر</div>
                    <div class="text-sm font-extrabold mt-0.5">${birthdayCustomers.length} عميل</div>
                </button>
                <button type="button" onclick="window.renderTenantReportsDashboard(${escJs(tenantId)}, 'anniversaries')" class="p-2.5 rounded-xl border text-xs transition cursor-pointer ${reportTab === 'anniversaries' ? 'bg-amber-600 text-white border-amber-600' : 'bg-amber-50/70 hover:bg-amber-100 text-amber-950'}">
                    <div class="font-bold">3. تواريخ الزواج بالشهر</div>
                    <div class="text-sm font-extrabold mt-0.5">${anniversaryCustomers.length} عميل</div>
                </button>
                <button type="button" onclick="window.renderTenantReportsDashboard(${escJs(tenantId)}, 'activity')" class="p-2.5 rounded-xl border text-xs transition cursor-pointer ${reportTab === 'activity' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-emerald-50/70 hover:bg-emerald-100 text-emerald-950'}">
                    <div class="font-bold">4. حركة ونشاط النقاط</div>
                    <div class="text-sm font-extrabold mt-0.5">${totalPointsAll} نقطة</div>
                </button>
            </div>

            <div class="overflow-x-auto">
                <table class="w-full text-right border-collapse">
                    <thead>
                        <tr class="bg-gray-50 border-b text-[11px] text-gray-600">
                            <th class="p-2.5">العميل</th>
                            <th class="p-2.5">الهاتف</th>
                            <th class="p-2.5">رصيد النقاط</th>
                            <th class="p-2.5">الميلاد / الزواج</th>
                            <th class="p-2.5">آخر نشاط</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y">${rowsHtml}</tbody>
                </table>
            </div>
        </div>
    `;
};

window.exportTenantCustomersCSV = function(reportTab = activeTenantReportTab) {
    if (!allTenantCustomersCache.length) return alert('لا توجد بيانات عملاء لتصديرها.');
    const currentMonth = String(new Date().getMonth() + 1).padStart(2, '0');
    let rows = allTenantCustomersCache;

    if (reportTab === 'birthdays') {
        rows = allTenantCustomersCache.filter(c => c.birthdate && String(c.birthdate).split('-')[1] === currentMonth);
    } else if (reportTab === 'anniversaries') {
        rows = allTenantCustomersCache.filter(c => c.anniversary && String(c.anniversary).split('-')[1] === currentMonth);
    }

    const headers = ['الاسم', 'الهاتف', 'البريد', 'رصيد النقاط', 'تاريخ الميلاد', 'تاريخ الزواج'];
    const lines = [headers.join(',')];

    rows.forEach(c => {
        lines.push([
            `"${String(c.name || '').replace(/"/g, '""')}"`,
            `"${String(c.phone || '').replace(/"/g, '""')}"`,
            `"${String(c.email || '').replace(/"/g, '""')}"`,
            Number(c.points || 0),
            `"${String(c.birthdate || '').replace(/"/g, '""')}"`,
            `"${String(c.anniversary || '').replace(/"/g, '""')}"`
        ].join(','));
    });

    const blob = new Blob(["\uFEFF" + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tenant_${currentTenantIdActive || 'report'}_${reportTab}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
};

window.renderTenantCustomersTable = function(customers) {
    const listEl = document.getElementById('tenant-customers-list');
    if (!listEl) return;
    if (customers.length === 0) {
        listEl.innerHTML = '<p class="text-gray-400 text-sm py-4">لا توجد نتائج مطابقة للبحث.</p>';
        return;
    }
    let html = `<table class="w-full text-right border-collapse">
        <thead>
            <tr class="bg-gray-50 border-b text-xs text-gray-500">
                <th class="p-3">اسم العميل</th>
                <th class="p-3">الهاتف</th>
                <th class="p-3">رصيد النقاط</th>
                <th class="p-3">تاريخ الميلاد</th>
                <th class="p-3">المناسبة / زواج</th>
                <th class="p-3 text-center">الإجراءات</th>
            </tr>
        </thead>
        <tbody class="divide-y">`;
    
    customers.forEach(c => {
        html += `<tr class="hover:bg-gray-50">
            <td class="p-3 font-bold text-indigo-900">${esc(c.name || '--')}</td>
            <td class="p-3 font-mono text-xs" dir="ltr">${esc(c.phone || '--')}</td>
            <td class="p-3 font-extrabold text-emerald-600">${c.points || 0} نقطة</td>
            <td class="p-3 text-xs text-gray-600">${c.birthdate ? `<i class="fa-solid fa-cake-candles text-pink-500 ml-1"></i>${esc(c.birthdate)}` : '--'}</td>
            <td class="p-3 text-xs text-gray-600">${c.anniversary ? `<i class="fa-solid fa-ring text-amber-500 ml-1"></i>${esc(c.anniversary)}` : '--'}</td>
            <td class="p-3 text-center">
                <button onclick="viewCustomerFullProfile(${escJs(c.id)})" class="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer inline-flex items-center gap-1"><i class="fa-regular fa-eye"></i><span>عرض الملف</span></button>
            </td>
        </tr>`;
    });
    html += '</tbody></table>';
    listEl.innerHTML = html;
};

window.filterAdminCustomers = function() {
    const query = document.getElementById('search-customers-input').value.toLowerCase().trim();
    const occasionFilter = document.getElementById('filter-customers-occasion').value;
    const currentMonth = String(new Date().getMonth() + 1).padStart(2, '0');

    const filtered = allTenantCustomersCache.filter(c => {
        const matchText = (c.name || '').toLowerCase().includes(query) || 
                          (c.phone || '').includes(query) || 
                          (c.email || '').toLowerCase().includes(query);
        
        if (!matchText) return false;

        if (occasionFilter === 'birthday_this_month') {
            if (!c.birthdate) return false;
            const bMonth = c.birthdate.split('-')[1];
            return bMonth === currentMonth;
        }
        if (occasionFilter === 'anniversary_this_month') {
            if (!c.anniversary) return false;
            const aMonth = c.anniversary.split('-')[1];
            return aMonth === currentMonth;
        }
        return true;
    });
    renderTenantCustomersTable(filtered);
};

// عرض الملف الشخصي الكامل للعميل في النافذة المنبثقة (Modal)
window.viewCustomerFullProfile = async function(customerId) {
    const modal = document.getElementById('customer-details-modal');
    const contentEl = document.getElementById('customer-details-content');
    if (!modal || !contentEl) return;

    contentEl.innerHTML = '<p class="text-gray-400 text-center py-4">جاري تحميل بيانات العميل...</p>';
    modal.classList.remove('hidden');

    try {
        const userDoc = await getDoc(doc(db, "users", customerId));
        if (!userDoc.exists()) {
            contentEl.innerHTML = '<p class="text-red-500 text-center py-4">عذراً، لم يتم العثور على بيانات هذا العميل في النظام المركزي.</p>';
            return;
        }

        const data = userDoc.data();
        contentEl.innerHTML = `
            <div class="space-y-3 bg-gray-50 p-4 rounded-xl border">
                <p><strong>الاسم الكامل:</strong> <span class="text-indigo-900 font-bold">${esc(data.name || '--')}</span></p>
                <p><strong>رقم الهاتف الأساسي:</strong> <span class="font-mono" dir="ltr">${esc(data.phone || '--')}</span></p>
                <p><strong>رقم الهاتف الإضافي:</strong> <span class="font-mono" dir="ltr">${esc(data.secondaryPhone || '--')}</span></p>
                <p><strong>البريد الإلكتروني:</strong> <span class="font-mono" dir="ltr">${esc(data.email || '--')}</span></p>
                <p><strong>النوع:</strong> ${esc(data.gender || '--')}</p>
                <p><strong>الدولة والمدينة:</strong> ${esc(data.country || '--')} / ${esc(data.city || '--')}</p>
                <p><strong>العنوان بالتفصيل:</strong> ${esc(data.address || '--')}</p>
                <p><strong>تاريخ الميلاد:</strong> ${data.birthdate ? `<i class="fa-solid fa-cake-candles text-pink-500 ml-1"></i> ${esc(data.birthdate)}` : '--'}</p>
                <p><strong>تاريخ المناسبة / الزواج:</strong> ${data.anniversary ? `<i class="fa-solid fa-ring text-amber-500 ml-1"></i> ${esc(data.anniversary)}` : '--'}</p>
                <p><strong>الهوايات والاهتمامات:</strong> ${esc(data.hobbies || '--')}</p>
                <p class="text-xs text-gray-400 pt-2 border-t">معرف النظام (UID): <span class="font-mono">${customerId}</span></p>
            </div>
        `;
    } catch (err) {
        contentEl.innerHTML = `<p class="text-red-500 text-center py-4">حدث خطأ أثناء تحميل البيانات: ${esc(err.message)}</p>`;
    }
};

window.closeCustomerDetailsModal = function() {
    const modal = document.getElementById('customer-details-modal');
    if (modal) modal.classList.add('hidden');
};


// ---------------- مستويات العملاء وهدايا الشهر وصلاحية النقاط (كلها بيد مدير المنشأة) ----------------
const tsEsc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TIER_RIBBON = ['blue', 'silver', 'gold', 'teal'];

function relabelBaseRules() {
    const set = (inputId, text) => {
        const inp = document.getElementById(inputId);
        const lab = inp && inp.parentElement ? inp.parentElement.querySelector('label') : null;
        if (lab) lab.textContent = text;
    };
    set('rule-currency-per-point', 'النسبة الأساسية: قيمة الإنفاق لكل 1 نقطة (تُستخدم إذا المستويات متوقفة أو إذا تُركت نسبة المستوى فارغة)');
    set('rule-point-value', 'قيمة استبدال النقطة الواحدة (لكل المستويات)');
    set('rule-min-redemption', 'الحد الأدنى للنقاط المطلوبة للاستبدال (لكل المستويات)');
    set('rule-welcome-points', 'النقاط التشجيعية للعملاء الجدد (لكل المستويات)');
    set('rule-referral-points', 'نقاط مكافأة الإحالة للعميل الداعي (لكل المستويات)');
}

window.renderTierSettings = function(tenantId, rules) {
    relabelBaseRules();
    const host = document.getElementById('admin-tab-rules');
    if (!host) return;
    let card = document.getElementById('tier-settings-card');
    if (!card) {
        card = document.createElement('div');
        card.id = 'tier-settings-card';
        card.className = 'bg-white p-6 rounded-2xl shadow-md border border-gray-100';
        host.appendChild(card);
    }
    const enabled = rules.tiersEnabled === true;
    const tiers = Array.isArray(rules.tiers) ? rules.tiers.slice(0, 4) : [];
    const count = Math.min(4, Math.max(1, tiers.length || 1));
    const win = Number(rules.tierWindowDays) || 0;
    const input = 'w-full px-3 py-2 border rounded-lg text-sm bg-gray-50 outline-none';
    let levels = '';
    for (let i = 0; i < 4; i++) {
        const t = tiers[i] || {};
        levels += `<div class="tier-level border rounded-xl p-3 space-y-2 ${i >= count ? 'hidden' : ''}" data-level="${i}">
            <div class="flex items-center gap-2"><span class="tier-chip tier-${TIER_RIBBON[i]}">${'★'.repeat(i + 1)} المستوى ${i + 1}</span></div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div><label class="block text-xs font-semibold text-gray-700 mb-1">اسم المستوى</label><input type="text" maxlength="30" class="${input} t-name" value="${tsEsc(t.name || '')}"></div>
                ${i === 0 ? '<div class="text-xs text-gray-500 self-end pb-2">كل عميل يبدأ من هذا المستوى</div>'
                           : `<div><label class="block text-xs font-semibold text-gray-700 mb-1">عدد الفواتير للوصول لهذا المستوى</label><input type="number" min="1" class="${input} t-min" value="${Number(t.minInvoices) || ''}"></div>`}
                <div><label class="block text-xs font-semibold text-gray-700 mb-1">نقاط لكل 100 من قيمة الفاتورة (فارغ = النسبة الأساسية)</label><input type="number" min="0" step="0.1" class="${input} t-rate" value="${t.pointsPer100 ?? ''}"></div>
                <div class="sm:col-span-2 text-xs font-bold text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2 t-eff"></div>
                <div><label class="block text-xs font-semibold text-gray-700 mb-1">هدايا المستوى (نص حر)</label><input type="text" maxlength="200" class="${input} t-gift" value="${tsEsc(t.gift || '')}"></div>
                <div><label class="block text-xs font-semibold text-gray-700 mb-1">هدية شهرية: نقاط (0 = بدون)</label><input type="number" min="0" class="${input} t-mpts" value="${Number(t.monthlyGiftPoints) || 0}"></div>
                <div><label class="block text-xs font-semibold text-gray-700 mb-1">هدية شهرية: نص (اختياري)</label><input type="text" maxlength="120" class="${input} t-mtxt" value="${tsEsc(t.monthlyGiftText || '')}"></div>
            </div>
        </div>`;
    }
    card.innerHTML = `
        <h4 class="text-base font-bold theme-text-dark mb-1 flex items-center gap-2"><i class="fa-solid fa-medal theme-text-primary"></i><span>مستويات العملاء والهدايا وصلاحية النقاط</span></h4>
        <p class="text-xs text-gray-500 mb-3">كل شيء هنا من تحديدك. إذا كانت المستويات متوقفة يبقى كل العملاء بنفس النسبة الأساسية.</p>
        <div class="space-y-3">
            <label class="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" id="tier-enabled" ${enabled ? 'checked' : ''}> تفعيل مستويات العملاء</label>
            <div id="tier-body" class="space-y-3 ${enabled ? '' : 'hidden'}">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div><label class="block text-xs font-semibold text-gray-700 mb-1">عدد المستويات</label>
                        <select id="tier-count" class="${input}">${[1,2,3,4].map(n => `<option value="${n}" ${n === count ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
                    <div><label class="block text-xs font-semibold text-gray-700 mb-1">فترة احتساب الفواتير</label>
                        <select id="tier-window-sel" class="${input}">
                            <option value="0" ${win === 0 ? 'selected' : ''}>بدون فترة (طوال الوقت)</option>
                            ${[90,180,365].map(n => `<option value="${n}" ${win === n ? 'selected' : ''}>آخر ${n} يوم</option>`).join('')}
                            <option value="custom" ${win && ![90,180,365].includes(win) ? 'selected' : ''}>عدد أيام آخر</option>
                        </select>
                        <input type="number" id="tier-window-custom" min="1" max="3650" placeholder="عدد الأيام" class="${input} mt-1 ${win && ![90,180,365].includes(win) ? '' : 'hidden'}" value="${win && ![90,180,365].includes(win) ? win : ''}"></div>
                    <div><label class="block text-xs font-semibold text-gray-700 mb-1">أقل قيمة فاتورة تُحتسب (اختياري)</label>
                        <input type="number" id="tier-min-amount" min="0" class="${input}" value="${Number(rules.minInvoiceAmount) || 0}"></div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3" id="tier-levels">${levels}</div>
            </div>
            <div class="border-t pt-3">
                <label class="block text-xs font-semibold text-gray-700 mb-1">انتهاء صلاحية النقاط بعد (أيام، 0 = بدون انتهاء)</label>
                <input type="number" id="tier-expiry-days" min="0" max="3650" class="${input}" value="${Number(rules.pointsExpiryDays) || 0}">
                <p class="text-[11px] text-gray-500 mt-1">النقاط المنتهية تبقى في كشف الحساب كحركة «نقاط منتهية» ولا تُحذف. تُسجَّل عند أول عملية للعميل في الكاشير، ويظهر الرصيد الفعّال للعميل مباشرة.</p>
            </div>
            <button type="button" id="tier-save-btn" class="w-full bg-indigo-600 theme-bg-primary text-white py-2.5 rounded-lg font-semibold text-sm transition cursor-pointer flex items-center justify-center gap-2"><i class="fa-solid fa-floppy-disk"></i><span>حفظ إعدادات المستويات</span></button>
        </div>`;
    const q = (id) => document.getElementById(id);
    // النسبة الفعلية لكل مستوى: نسبة المستوى إن وُجدت، وإلا النسبة الأساسية (قيمة الإنفاق لكل 1 نقطة)
    const basePer = Number(rules.currencyPerPoint) > 0 ? Number(rules.currencyPerPoint) : 10;
    const fmt = (n) => String(Math.round(n * 100) / 100);
    const updateEff = (el) => {
        const v = el.querySelector('.t-rate').value.trim();
        const box = el.querySelector('.t-eff');
        if (v === '') box.textContent = `النسبة المستخدمة: ${fmt(100 / basePer)} نقطة لكل 100 (النسبة الأساسية: كل ${fmt(basePer)} = نقطة)`;
        else box.textContent = `النسبة المستخدمة: ${fmt(Number(v))} نقطة لكل 100 (نسبة هذا المستوى)`;
    };
    card.querySelectorAll('.tier-level').forEach(el => {
        updateEff(el);
        el.querySelector('.t-rate').addEventListener('input', () => updateEff(el));
    });
    q('tier-enabled').onchange = (e) => q('tier-body').classList.toggle('hidden', !e.target.checked);
    q('tier-count').onchange = (e) => {
        const n = Number(e.target.value);
        card.querySelectorAll('.tier-level').forEach(el => el.classList.toggle('hidden', Number(el.dataset.level) >= n));
    };
    q('tier-window-sel').onchange = (e) => q('tier-window-custom').classList.toggle('hidden', e.target.value !== 'custom');
    q('tier-save-btn').onclick = () => window.saveTierSettings(tenantId);
};

window.saveTierSettings = async function(tenantId) {
    if (!tenantId) return;
    const q = (id) => document.getElementById(id);
    const enabled = q('tier-enabled').checked;
    const n = Number(q('tier-count').value) || 1;
    const sel = q('tier-window-sel').value;
    const windowDays = sel === 'custom' ? Math.floor(Number(q('tier-window-custom').value) || 0) : Number(sel);
    const tiers = [];
    let prevMin = 0;
    for (let i = 0; i < n; i++) {
        const el = document.querySelector(`#tier-settings-card .tier-level[data-level="${i}"]`);
        const val = (c) => el.querySelector(c).value;
        const rate = val('.t-rate').trim();
        const minInvoices = i === 0 ? 0 : Math.floor(Number(val('.t-min')) || 0);
        if (enabled && i > 0 && minInvoices <= prevMin) return alert(`عدد الفواتير للمستوى ${i + 1} يجب أن يكون أكبر من المستوى السابق.`);
        prevMin = minInvoices;
        tiers.push({
            name: val('.t-name').trim().slice(0, 30) || ('المستوى ' + (i + 1)),
            minInvoices,
            pointsPer100: rate === '' ? null : Math.max(0, Number(rate)),
            gift: val('.t-gift').trim().slice(0, 200),
            monthlyGiftPoints: Math.max(0, Math.floor(Number(val('.t-mpts')) || 0)),
            monthlyGiftText: val('.t-mtxt').trim().slice(0, 120)
        });
    }
    const payload = {
        'loyaltyRules.tiersEnabled': enabled,
        'loyaltyRules.tiers': tiers,
        'loyaltyRules.tierWindowDays': Math.min(3650, Math.max(0, windowDays)),
        'loyaltyRules.minInvoiceAmount': Math.max(0, Number(q('tier-min-amount').value) || 0),
        'loyaltyRules.pointsExpiryDays': Math.min(3650, Math.max(0, Math.floor(Number(q('tier-expiry-days').value) || 0)))
    };
    try {
        await updateDoc(doc(db, "tenants", tenantId), payload);
        alert('تم حفظ إعدادات المستويات والصلاحية.');
    } catch (err) {
        alert('حدث خطأ أثناء الحفظ: ' + err.message);
    }
};
