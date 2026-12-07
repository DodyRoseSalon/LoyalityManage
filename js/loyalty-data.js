// loyalty-data.js: Firestore side of tiers / monthly gift / points expiry. Logic lives in loyalty-core.js.
import { db } from "./firebase-config.js";
import { collection, doc, getDocs, query, where, orderBy, limit, writeBatch, getCountFromServer } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js";
import { tiersConfig, tierIndexFor, nextTierInfo, windowCutoffIso, currentMonthKey, computeExpiry } from "./loyalty-core.js";

function txCol(tenantId, uid) {
    return collection(db, "tenants", tenantId, "customers", uid, "transactions");
}

// number of invoices counted toward the level (ledger rows type 'earn', inside the window, above the minimum amount)
export async function countInvoices(tenantId, uid, cfg) {
    const cutoff = windowCutoffIso(cfg);
    const cons = [where("type", "==", "earn")];
    if (cutoff) cons.push(where("createdAt", ">=", cutoff));
    if (cfg.minInvoiceAmount > 0) {
        // minimum amount: read rows and filter here (avoids one more Firestore index)
        const snap = await getDocs(query(txCol(tenantId, uid), ...cons, limit(2000)));
        let n = 0;
        snap.forEach(d => { if (Number(d.data().amount) >= cfg.minInvoiceAmount) n++; });
        return n;
    }
    const agg = await getCountFromServer(query(txCol(tenantId, uid), ...cons));
    return agg.data().count;
}

async function loadLedger(tenantId, uid, max = 500) {
    const snap = await getDocs(query(txCol(tenantId, uid), orderBy("createdAt", "desc"), limit(max)));
    return snap.docs.map(d => d.data());
}

// Everything the screens need about one customer wallet in one facility.
export async function getLoyaltyStatus(tenantId, uid, rules, wallet) {
    const cfg = tiersConfig(rules);
    const walletPoints = Number((wallet && wallet.points) || 0);
    const out = { cfg, walletPoints, count: 0, tierIdx: 0, tier: null, next: null,
                  active: walletPoints, expiredNow: 0, nextExpiry: null, giftDue: null, tierError: false };
    try {
        if (cfg.enabled) {
            out.count = await countInvoices(tenantId, uid, cfg);
            out.tierIdx = tierIndexFor(cfg, out.count);
            out.tier = cfg.tiers[out.tierIdx];
            out.next = nextTierInfo(cfg, out.count);
            const t = out.tier;
            if ((t.monthlyGiftPoints > 0 || t.monthlyGiftText) && (wallet && wallet.lastGiftMonth) !== currentMonthKey()) {
                out.giftDue = { points: t.monthlyGiftPoints, text: t.monthlyGiftText };
            }
        }
    } catch (e) { out.tierError = true; console.warn('tier status', e); }
    try {
        if (cfg.expiryDays > 0) {
            const ex = computeExpiry(await loadLedger(tenantId, uid), walletPoints, cfg.expiryDays);
            out.active = ex.active; out.expiredNow = ex.expiredNow; out.nextExpiry = ex.nextExpiry;
        }
    } catch (e) { console.warn('expiry status', e); }
    return out;
}

// Staff only. Writes the 'expire' ledger row and lowers the wallet (separate batch: one ledger row per wallet change).
// Returns the new stored balance.
export async function applyExpiry(tenantId, uid, expiredNow, walletPoints, byUid) {
    if (!(expiredNow > 0)) return walletPoints;
    const walletRef = doc(db, "tenants", tenantId, "customers", uid);
    const after = walletPoints - expiredNow;
    const nowIso = new Date().toISOString();
    const batch = writeBatch(db);
    batch.update(walletRef, { points: after });
    batch.set(doc(txCol(tenantId, uid)), { type: 'expire', points: expiredNow, balanceAfter: after, createdAt: nowIso, by: byUid || '', note: 'انتهاء صلاحية' });
    await batch.commit();
    return after;
}

// Staff only. Monthly gift: points (ledger row type 'gift') and/or text; marks the month as done.
export async function grantMonthlyGift(tenantId, uid, walletPoints, gift, byUid) {
    const walletRef = doc(db, "tenants", tenantId, "customers", uid);
    const month = currentMonthKey();
    const nowIso = new Date().toISOString();
    const batch = writeBatch(db);
    const after = walletPoints + (gift.points > 0 ? gift.points : 0);
    batch.update(walletRef, gift.points > 0 ? { points: after, lastGiftMonth: month } : { lastGiftMonth: month });
    if (gift.points > 0) {
        batch.set(doc(txCol(tenantId, uid)), { type: 'gift', points: gift.points, balanceAfter: after, createdAt: nowIso, by: byUid || '', note: (gift.text || 'هدية شهرية').slice(0, 120) });
    }
    await batch.commit();
    return after;
}
