import { db, auth } from "./firebase-config.js";
import { collection, doc, getDoc, setDoc, updateDoc, getDocs, writeBatch, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js";
import { loadCardAsset } from "./card-assets.js";

window.saveCustomerProfile = async function(e) {
    e.preventDefault();
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const gender = document.getElementById('cust-gender').value;
    const secondaryPhone = document.getElementById('cust-secondary-phone').value.trim();
    const country = document.getElementById('cust-country').value.trim();
    const city = document.getElementById('cust-city').value.trim();
    const address = document.getElementById('cust-address').value.trim();
    const birthdate = document.getElementById('cust-birthdate').value;
    const anniversary = document.getElementById('cust-anniversary').value;
    const hobbies = document.getElementById('cust-hobbies').value.trim();

    try {
        await updateDoc(doc(db, "users", uid), { gender, secondaryPhone, country, city, address, birthdate, anniversary, hobbies });
        
        const tenantsSnap = await getDocs(collection(db, "tenants"));
        for (const tDoc of tenantsSnap.docs) {
            const custRef = doc(db, "tenants", tDoc.id, "customers", uid);
            const custSnap = await getDoc(custRef);
            if (custSnap.exists()) {
                await updateDoc(custRef, { gender, secondaryPhone, country, city, address, birthdate, anniversary, hobbies });
            }
        }

        alert('تم حفظ بياناتك الشخصية في تبويب الخصوصية بنجاح!');
    } catch (err) {
        alert('خطأ أثناء الحفظ: ' + err.message);
    }
};

window.openJoinTenantModal = function() {
    if(document.getElementById('join-tenant-id-input')) document.getElementById('join-tenant-id-input').value = '';
    if(document.getElementById('join-tenant-modal')) document.getElementById('join-tenant-modal').classList.remove('hidden');
    if(document.getElementById('join-tenant-id-input')) document.getElementById('join-tenant-id-input').focus();
};

window.closeJoinTenantModal = function() {
    if(document.getElementById('join-tenant-modal')) document.getElementById('join-tenant-modal').classList.add('hidden');
};

window.joinNewTenant = async function(e) {
    e.preventDefault();
    if (!auth.currentUser) return;

    const tenantId = document.getElementById('join-tenant-id-input').value.trim();
    if (!tenantId) return alert('الرجاء إدخال معرف المنشأة (Facility ID).');

    const btn = document.getElementById('join-tenant-submit-btn');
    btn.disabled = true;
    btn.innerText = 'جاري التحقق والانضمام...';

    try {
        const tenantRef = doc(db, "tenants", tenantId);
        const tenantSnap = await getDoc(tenantRef);

        if (!tenantSnap.exists()) {
            alert('عذراً، معرف المنشأة غير صحيح أو غير مسجل في النظام.');
            return;
        }

        const tenantData = tenantSnap.data();
        if (tenantData.isActive === false) {
            alert('عذراً، هذه المنشأة موقوفة حالياً ولا تستقبل اشتراكات جديدة.');
            return;
        }

        const uid = auth.currentUser.uid;
        const walletRef = doc(db, "tenants", tenantId, "customers", uid);
        const walletSnap = await getDoc(walletRef);

        if (walletSnap.exists()) {
            alert(`أنت مشترك بالفعل في (${tenantData.businessName})! سيتم فتح بطاقة المنشأة الآن.`);
            closeJoinTenantModal();
            openCustomerTenantPortal(tenantId);
            return;
        }

        const userRef = doc(db, "users", uid);
        const userSnap = await getDoc(userRef);
        const userData = userSnap.exists() ? userSnap.data() : {};

        const welcomePts = (tenantData.loyaltyRules && tenantData.loyaltyRules.welcomePoints !== undefined)
            ? Number(tenantData.loyaltyRules.welcomePoints)
            : 50;

        const joinNow = new Date().toISOString();
        const joinBatch = writeBatch(db);
        joinBatch.set(walletRef, {
            name: userData.name || '',
            phone: userData.phone || '',
            secondaryPhone: userData.secondaryPhone || '',
            email: userData.email || auth.currentUser.email || '',
            points: welcomePts,
            gender: userData.gender || '',
            country: userData.country || '',
            city: userData.city || '',
            address: userData.address || '',
            birthdate: userData.birthdate || '',
            anniversary: userData.anniversary || '',
            hobbies: userData.hobbies || '',
            joinedAt: joinNow,
            lastVisit: joinNow
        });
        // كشف الحساب: حركة النقاط الترحيبية (تُكتب مع المحفظة في عملية واحدة)
        if (welcomePts > 0) {
            joinBatch.set(doc(walletRef, "transactions", "welcome"), {
                type: 'welcome',
                points: welcomePts,
                balanceAfter: welcomePts,
                createdAt: joinNow,
                note: 'نقاط ترحيبية'
            });
        }
        await joinBatch.commit();

        const existingTenants = Array.isArray(userData.joinedTenants) ? userData.joinedTenants : [];
        if (!existingTenants.includes(tenantId)) {
            await updateDoc(userRef, {
                joinedTenants: [...existingTenants, tenantId]
            });
        }

        closeJoinTenantModal();
        alert(`تم انضمامك إلى (${tenantData.businessName}) بنجاح وحصلت على ${welcomePts} نقطة ترحيبية.`);
        await loadCustomerDashboard(uid);
        openCustomerTenantPortal(tenantId);
    } catch (err) {
        alert('حدث خطأ أثناء الانضمام للمنشأة: ' + err.message);
    } finally {
        btn.disabled = false;
        btn.innerText = 'تأكيد الانضمام وإنشاء المحفظة';
    }
};

window.loadCustomerDashboard = async function(userId) {
    const userDoc = await getDoc(doc(db, "users", userId));
    if (!userDoc.exists()) return;
    const userData = userDoc.data();
    if(document.getElementById('customer-welcome-name')) document.getElementById('customer-welcome-name').innerText = `أهلاً بك، ${userData.name || 'عميل الشبكة'}`;
    if(document.getElementById('customer-phone-display')) {
        document.getElementById('customer-phone-display').innerHTML = userData.phone
            ? `<i class="fa-solid fa-mobile-screen-button ml-1"></i><span>${esc(userData.phone)}</span>`
            : '';
    }
    if(document.getElementById('customer-uid-badge')) document.getElementById('customer-uid-badge').innerText = userId;

    if(document.getElementById('cust-gender')) document.getElementById('cust-gender').value = userData.gender || '';
    if(document.getElementById('cust-secondary-phone')) document.getElementById('cust-secondary-phone').value = userData.secondaryPhone || '';
    if(document.getElementById('cust-country')) document.getElementById('cust-country').value = userData.country || '';
    if(document.getElementById('cust-city')) document.getElementById('cust-city').value = userData.city || '';
    if(document.getElementById('cust-address')) document.getElementById('cust-address').value = userData.address || '';
    if(document.getElementById('cust-birthdate')) document.getElementById('cust-birthdate').value = userData.birthdate || '';
    if(document.getElementById('cust-anniversary')) document.getElementById('cust-anniversary').value = userData.anniversary || '';
    if(document.getElementById('cust-hobbies')) document.getElementById('cust-hobbies').value = userData.hobbies || '';

    const qrContainer = document.getElementById('qrcode');
    if (qrContainer) {
        qrContainer.innerHTML = '';
        new QRCode(qrContainer, {
            text: userId,
            width: 140,
            height: 140,
            colorDark: "#000000",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });
    }

    const walletsEl = document.getElementById('customer-wallets-list');
    if (!walletsEl) return;
    walletsEl.innerHTML = '<p class="text-gray-400 text-sm py-4">جاري تحميل بطاقات منشآتك...</p>';

    try {
        const tenantsSnap = await getDocs(collection(db, "tenants"));
        if (tenantsSnap.empty) {
            walletsEl.innerHTML = '<p class="text-gray-400 text-sm py-4">لا توجد منشآت متاحة حالياً.</p>';
            return;
        }

        let walletsHtml = '';
        let foundAny = false;
        let defaultTenantId = null;
        const syncedTenantIds = [];

        for (const tDoc of tenantsSnap.docs) {
            const tenantId = tDoc.id;
            const tenantData = tDoc.data();
            try {
                const custWalletDoc = await getDoc(doc(db, "tenants", tenantId, "customers", userId));
                if (custWalletDoc.exists()) {
                    foundAny = true;
                    syncedTenantIds.push(tenantId);
                    const wData = custWalletDoc.data();
                    const pts = wData.points || 0;
                    if (!defaultTenantId) defaultTenantId = tenantId;

                    // تدرج البطاقة الافتراضي (يُغطّى بصورة المنشأة إن وُجدت)
                    const gradientClass = 'from-indigo-700 via-purple-800 to-slate-900 border-indigo-400/30';

                    const cardAsset = await loadCardAsset(tenantId);
                    const hasImg = !!cardAsset;
                    // البطاقة: حواف مدوّرة + قص تلقائي لأي صورة (overflow-hidden + isolate). الصورة تملأ البطاقة كاملة،
                    // والبيانات في شريط داكن شفاف أسفل البطاقة وشارة صغيرة أعلاها كي تبقى مقروءة فوق أي صورة.
                    const imgLayer = hasImg ? `<img src="${cardAsset.image}" alt="" class="absolute inset-0 w-full h-full object-cover pointer-events-none">` : '';
                    const shade = hasImg
                        ? `<div class="absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-black/80 via-black/45 to-transparent pointer-events-none"></div>`
                        : '';
                    const pad = hasImg ? 'p-3' : 'p-5';
                    walletsHtml += `
                        <div onclick="openCustomerTenantPortal(${escJs(tenantId)}, true)" data-has-card-image="${hasImg ? '1' : '0'}"
                             class="loyalty-card snap-start shrink-0 w-[280px] sm:w-[320px] h-[180px] sm:h-[200px] isolate bg-gradient-to-br ${gradientClass} text-white ${pad} rounded-2xl border shadow-xl cursor-pointer transform transition-all duration-300 hover:scale-[1.02] flex flex-col justify-between relative overflow-hidden">
                            ${imgLayer}
                            ${shade}
                            <div class="flex justify-between items-center z-10">
                                <span class="bg-black/35 backdrop-blur-md text-white text-[10px] font-mono px-2.5 py-1 rounded-md tracking-wider">${esc(tenantId)}</span>
                                <span class="text-xs text-white font-medium ${hasImg ? 'bg-black/35 backdrop-blur-md px-2 py-0.5 rounded-md' : 'text-white/90'}">${esc(tenantData.country || '')}</span>
                            </div>
                            ${hasImg ? '' : `<div class="z-10"><h5 class="text-lg font-black tracking-wide truncate">${esc(tenantData.businessName)}</h5></div>`}
                            <div class="flex justify-between items-end z-10 ${hasImg ? '' : 'pt-2 border-t border-white/15'}">
                                <div class="min-w-0 text-[11px] text-white/90">
                                    ${hasImg ? `<h5 class="text-sm font-black truncate max-w-[170px]">${esc(tenantData.businessName)}</h5>` : ''}
                                    <span>انقر لعرض كشف النقاط والخدمات</span>
                                </div>
                                <div class="text-left shrink-0">
                                    <span class="text-2xl font-black leading-none">${pts}</span>
                                    <span class="text-[10px] text-white/90 block">نقطة ولاء</span>
                                </div>
                            </div>
                        </div>
                    `;
                }
            } catch (e) {}
        }

        if (syncedTenantIds.length > 0) {
            const currentJoined = Array.isArray(userData.joinedTenants) ? userData.joinedTenants : [];
            if (JSON.stringify(currentJoined.sort()) !== JSON.stringify([...syncedTenantIds].sort())) {
                updateDoc(doc(db, "users", userId), { joinedTenants: syncedTenantIds }).catch(() => {});
            }
        }

        if (!foundAny) {
            walletsHtml = `
                <div class="w-full text-center py-8 bg-gray-50 rounded-2xl border border-dashed border-gray-300 space-y-2">
                    <p class="text-gray-600 text-sm font-semibold">لست مشتركاً في أي منشأة بعد.</p>
                    <p class="text-xs text-gray-500">اضغط على زر "انضمام لمنشأة جديدة" وأدخل معرف المنشأة للبدء.</p>
                </div>
            `;
        }
        walletsEl.innerHTML = walletsHtml;

        if (defaultTenantId) {
            openCustomerTenantPortal(defaultTenantId);
        }
    } catch (err) {
        walletsEl.innerHTML = '<p class="text-red-500 text-sm py-4">فشل تحميل بطاقات المنشآت.</p>';
    }
};

// ===== كشف حساب النقاط لكل منشأة =====
function ensureStatementTab() {
    if (document.getElementById('portal-tab-statement')) return;
    const firstBtn = document.querySelector('#customer-tenant-portal .portal-tab-btn');
    const firstContent = document.getElementById('portal-tab-about');
    if (!firstBtn || !firstContent) return;
    const btn = document.createElement('button');
    btn.id = 'portal-tab-statement-btn';
    btn.type = 'button';
    btn.className = 'portal-tab-btn px-4 py-2 rounded-xl text-sm font-semibold bg-gray-100 text-gray-700 cursor-pointer transition whitespace-nowrap flex items-center gap-1.5';
    btn.innerHTML = '<i class="fa-solid fa-receipt"></i><span>كشف النقاط</span>';
    btn.addEventListener('click', function(ev) { switchPortalTab('statement', ev); });
    firstBtn.parentNode.insertBefore(btn, firstBtn);
    const panel = document.createElement('div');
    panel.id = 'portal-tab-statement';
    panel.className = 'portal-tab-content hidden space-y-2 text-sm';
    firstContent.parentNode.insertBefore(panel, firstContent);
}

function fmtStatementDate(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('ar-SA-u-nu-latn', { year: 'numeric', month: '2-digit', day: '2-digit' })
        + ' ' + d.toLocaleTimeString('ar-SA-u-nu-latn', { hour: '2-digit', minute: '2-digit' });
}

async function loadPointsStatement(tenantId, uid, currency) {
    const panel = document.getElementById('portal-tab-statement');
    if (!panel) return;
    panel.innerHTML = '<p class="text-gray-400">جاري تحميل كشف النقاط...</p>';
    try {
        const q = query(collection(db, "tenants", tenantId, "customers", uid, "transactions"), orderBy("createdAt", "desc"), limit(50));
        const snap = await getDocs(q);
        if (snap.empty) {
            panel.innerHTML = '<p class="text-gray-500 text-sm py-4 text-center">لا توجد حركات مسجلة بعد. تظهر هنا الحركات الجديدة (كسب واستبدال النقاط) ابتداءً من تفعيل هذه الميزة.</p>';
            return;
        }
        const labels = { earn: 'نقاط مكتسبة', redeem: 'نقاط مستبدلة', welcome: 'نقاط ترحيبية' };
        let html = '';
        snap.forEach(d => {
            const t = d.data();
            const plus = t.type !== 'redeem';
            const sign = plus ? '+' : '-';
            const color = plus ? 'text-emerald-600' : 'text-red-600';
            const amountLine = (t.amount && t.type !== 'welcome')
                ? `<span class="text-[11px] text-gray-500">${t.type === 'redeem' ? 'قيمة الخدمة' : 'مبلغ الفاتورة'}: ${esc(t.amount)} ${esc(currency)}</span>` : '';
            html += `<div class="p-3 bg-gray-50 rounded-xl border border-gray-100 flex justify-between items-center gap-3">
                <div class="min-w-0">
                    <div class="font-bold text-gray-800">${esc(labels[t.type] || t.type)}</div>
                    <div class="text-[11px] text-gray-500">${esc(fmtStatementDate(t.createdAt))}</div>
                    ${amountLine}
                </div>
                <div class="text-left shrink-0">
                    <div class="text-lg font-black ${color}" dir="ltr">${sign}${esc(t.points)}</div>
                    <div class="text-[11px] text-gray-500">الرصيد بعدها: ${esc(t.balanceAfter)}</div>
                </div>
            </div>`;
        });
        html += '<p class="text-[11px] text-gray-400 pt-2 text-center">آخر 50 حركة. الحركات القديمة قبل تفعيل الكشف غير معروضة.</p>';
        panel.innerHTML = html;
    } catch (e) {
        panel.innerHTML = '<p class="text-red-500 text-sm py-4">تعذر تحميل كشف النقاط.</p>';
    }
}

window.openCustomerTenantPortal = async function(tenantId, showStatement) {
    const portalEl = document.getElementById('customer-tenant-portal');
    if (!portalEl) return;
    portalEl.classList.remove('hidden');
    ensureStatementTab();
    if (showStatement) {
        const stBtn = document.getElementById('portal-tab-statement-btn');
        switchPortalTab('statement', { currentTarget: stBtn });
        portalEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    document.getElementById('portal-tenant-id-label').innerText = tenantId;

    const currentUid = auth.currentUser ? auth.currentUser.uid : '';
    document.getElementById('portal-customer-uid-text').innerText = currentUid;

    const portalQrEl = document.getElementById('portal-customer-qrcode');
    if (portalQrEl) {
        portalQrEl.innerHTML = '';
        new QRCode(portalQrEl, {
            text: currentUid,
            width: 150,
            height: 150,
            colorDark: "#1e1b4b",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });
    }

    const referralLink = `${window.location.origin}${window.location.pathname}?tenant=${tenantId}&ref=${currentUid}`;
    document.getElementById('cust-referral-link').value = referralLink;

    const refQrEl = document.getElementById('cust-referral-qrcode');
    if (refQrEl) {
        refQrEl.innerHTML = '';
        new QRCode(refQrEl, {
            text: referralLink,
            width: 130,
            height: 130,
            colorDark: "#065f46",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });
    }

    let tenantCurrency = 'ريال';
    try {
        const tDoc = await getDoc(doc(db, "tenants", tenantId));
        if (tDoc.exists()) {
            const data = tDoc.data();
            tenantCurrency = data.currency || 'ريال';
            document.getElementById('portal-tenant-title').innerText = data.businessName || tenantId;

            const refBonus = (data.loyaltyRules && data.loyaltyRules.referralPoints !== undefined) ? data.loyaltyRules.referralPoints : 25;
            document.getElementById('cust-referral-bonus-badge').innerText = refBonus;
            document.getElementById('portal-tab-about').innerText = data.about || 'لم تقم المنشأة بإضافة نبذة بعد.';
            
            const c = data.contact || {};
            document.getElementById('portal-tab-contact').innerHTML = `
                <div class="space-y-3">
                    <p><i class="fa-solid fa-phone text-indigo-600 theme-text-primary ml-2 w-5"></i><strong>الهاتف:</strong> ${c.phone ? `<a href="tel:${esc(c.phone)}" class="theme-text-primary underline">${esc(c.phone)}</a>` : '--'}</p>
                    <p><i class="fa-solid fa-envelope text-indigo-600 theme-text-primary ml-2 w-5"></i><strong>البريد الإلكتروني:</strong> ${c.email ? `<a href="mailto:${esc(c.email)}" class="theme-text-primary underline">${esc(c.email)}</a>` : '--'}</p>
                    <hr class="my-2 border-gray-100">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <p>${c.web ? `<i class="fa-solid fa-globe text-indigo-600 theme-text-primary ml-2 w-5"></i><strong>الموقع:</strong> <a href="${safeUrl(c.web)}" target="_blank" class="theme-text-primary underline">زيارة الموقع</a>` : '<i class="fa-solid fa-globe text-gray-400 ml-2 w-5"></i><strong>الموقع:</strong> --'}</p>
                        <p>${c.whatsapp ? `<i class="fa-brands fa-whatsapp text-emerald-600 ml-2 w-5 text-base"></i><strong>واتساب:</strong> <a href="${safeUrl(c.whatsapp)}" target="_blank" class="text-emerald-600 underline">مراسلة واتساب</a>` : '<i class="fa-brands fa-whatsapp text-gray-400 ml-2 w-5 text-base"></i><strong>واتساب:</strong> --'}</p>
                        <p>${c.facebook ? `<i class="fa-brands fa-facebook text-blue-600 ml-2 w-5 text-base"></i><strong>فيسبوك:</strong> <a href="${safeUrl(c.facebook)}" target="_blank" class="text-blue-600 underline">رابط فيسبوك</a>` : '<i class="fa-brands fa-facebook text-gray-400 ml-2 w-5 text-base"></i><strong>فيسبوك:</strong> --'}</p>
                        <p>${c.instagram ? `<i class="fa-brands fa-instagram text-pink-600 ml-2 w-5 text-base"></i><strong>انستجرام:</strong> <a href="${safeUrl(c.instagram)}" target="_blank" class="text-pink-600 underline">رابط انستجرام</a>` : '<i class="fa-brands fa-instagram text-gray-400 ml-2 w-5 text-base"></i><strong>انستجرام:</strong> --'}</p>
                        <p>${c.snapchat ? `<i class="fa-brands fa-snapchat text-yellow-500 ml-2 w-5 text-base"></i><strong>سناب شات:</strong> <a href="${safeUrl(c.snapchat)}" target="_blank" class="text-yellow-600 underline">رابط سناب شات</a>` : '<i class="fa-brands fa-snapchat text-gray-400 ml-2 w-5 text-base"></i><strong>سناب شات:</strong> --'}</p>
                        <p>${c.tiktok ? `<i class="fa-brands fa-tiktok text-gray-900 ml-2 w-5 text-base"></i><strong>تيك توك:</strong> <a href="${safeUrl(c.tiktok)}" target="_blank" class="text-gray-900 underline">رابط تيك توك</a>` : '<i class="fa-brands fa-tiktok text-gray-400 ml-2 w-5 text-base"></i><strong>تيك توك:</strong> --'}</p>
                    </div>
                    <p class="pt-2">${c.googleReviews ? `<i class="fa-solid fa-star text-amber-500 ml-2 w-5 text-base"></i><strong>تقييمات جوجل:</strong> <a href="${safeUrl(c.googleReviews)}" target="_blank" class="text-amber-600 font-bold underline">اضغط هنا لكتابة تقييمك في جوجل</a>` : '<i class="fa-solid fa-star text-gray-400 ml-2 w-5 text-base"></i><strong>تقييمات جوجل:</strong> --'}</p>
                </div>
            `;
        }

        const walletSnap = await getDoc(doc(db, "tenants", tenantId, "customers", currentUid));
        if (walletSnap.exists()) {
            document.getElementById('portal-tenant-points-badge').innerText = `${walletSnap.data().points || 0} نقطة`;
        }
    } catch (e) {}

    if (auth.currentUser) loadPointsStatement(tenantId, auth.currentUser.uid, tenantCurrency);

    const srvEl = document.getElementById('portal-tab-services');
    srvEl.innerHTML = 'جاري التحميل...';
    try {
        const srvSnap = await getDocs(collection(db, "tenants", tenantId, "services"));
        if (srvSnap.empty) {
            srvEl.innerHTML = '<p class="text-gray-400 text-sm">لا توجد خدمات متاحة حالياً.</p>';
        } else {
            let srvHtml = '';
            srvSnap.forEach(d => {
                const s = d.data();
                if (s.isActive !== false) {
                    srvHtml += `<div class="p-3 theme-bg-light rounded-xl border theme-border flex justify-between items-center">
                        <div>
                            <h6 class="font-bold theme-text-dark">${esc(s.name)}</h6>
                            <p class="text-xs text-gray-500">${esc(s.notes || '')}</p>
                        </div>
                        <span class="font-bold text-emerald-600">${esc(s.price)} ${tenantCurrency}</span>
                    </div>`;
                }
            });
            srvEl.innerHTML = srvHtml || '<p class="text-gray-400 text-sm">لا توجد خدمات نشطة حالياً.</p>';
        }
    } catch (e) {
        srvEl.innerHTML = '<p class="text-red-500 text-sm">فشل تحميل الخدمات.</p>';
    }

    const offerEl = document.getElementById('portal-tab-offers');
    offerEl.innerHTML = 'جاري التحميل...';
    try {
        const offerSnap = await getDocs(collection(db, "tenants", tenantId, "offers"));
        if (offerSnap.empty) {
            offerEl.innerHTML = '<p class="text-gray-400 text-sm col-span-2">لا توجد عروض ترويجية حالياً.</p>';
        } else {
            let offerHtml = '';
            offerSnap.forEach(d => {
                const o = d.data();
                offerHtml += `<div class="bg-white border rounded-2xl overflow-hidden shadow-xs flex flex-col justify-between">
                    ${o.img ? `<img src="${safeUrl(o.img)}" class="w-full h-40 object-cover">` : ''}
                    <div class="p-4 space-y-2">
                        <h6 class="font-bold theme-text-dark text-base">${esc(o.title)}</h6>
                        <p class="text-xs text-gray-600 leading-relaxed">${esc(o.desc || '')}</p>
                    </div>
                </div>`;
            });
            offerEl.innerHTML = offerHtml;
        }
    } catch (e) {
        offerEl.innerHTML = '<p class="text-red-500 text-sm col-span-2">فشل تحميل العروض.</p>';
    }

    const galleryEl = document.getElementById('portal-tab-gallery');
    galleryEl.innerHTML = 'جاري التحميل...';
    try {
        const gallerySnap = await getDocs(collection(db, "tenants", tenantId, "gallery"));
        if (gallerySnap.empty) {
            galleryEl.innerHTML = '<p class="text-gray-400 text-sm col-span-4">لا توجد صور في معرض المنشأة حالياً.</p>';
        } else {
            let galleryHtml = '';
            gallerySnap.forEach(d => {
                const img = d.data();
                galleryHtml += `<div class="rounded-xl overflow-hidden border shadow-xs bg-white">
                    <img src="${safeUrl(img.url)}" class="w-full h-36 object-cover hover:scale-105 transition duration-300">
                </div>`;
            });
            galleryEl.innerHTML = galleryHtml;
        }
    } catch (e) {
        galleryEl.innerHTML = '<p class="text-red-500 text-sm col-span-4">فشل تحميل المعرض.</p>';
    }

    portalEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};
