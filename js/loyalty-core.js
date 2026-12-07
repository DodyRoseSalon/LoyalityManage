// loyalty-core.js: pure logic (no Firebase). Shared by cashier-pos.js and customer.js.
// All settings come from tenants/{id}.loyaltyRules, set by the facility manager. Nothing is hardcoded per business type.

export const MAX_TIERS = 4;
export const TIER_COLORS = ['blue', 'silver', 'gold', 'teal']; // fixed ribbon style per level position

export function tiersConfig(rules) {
    const r = rules || {};
    const list = Array.isArray(r.tiers) ? r.tiers.slice(0, MAX_TIERS) : [];
    return {
        enabled: r.tiersEnabled === true && list.length > 0,
        tiers: list.map((t, i) => ({
            name: String((t && t.name) || ('المستوى ' + (i + 1))).slice(0, 30),
            minInvoices: i === 0 ? 0 : Math.max(0, Math.floor(Number(t && t.minInvoices) || 0)),
            pointsPer100: Number(t && t.pointsPer100) >= 0 ? Number(t.pointsPer100) : null,
            gift: String((t && t.gift) || '').slice(0, 200),
            monthlyGiftPoints: Math.max(0, Math.floor(Number(t && t.monthlyGiftPoints) || 0)),
            monthlyGiftText: String((t && t.monthlyGiftText) || '').slice(0, 120)
        })),
        windowDays: Math.max(0, Math.floor(Number(r.tierWindowDays) || 0)),   // 0 = lifetime
        minInvoiceAmount: Math.max(0, Number(r.minInvoiceAmount) || 0),       // 0 = every invoice counts
        expiryDays: Math.max(0, Math.floor(Number(r.pointsExpiryDays) || 0))  // 0 = never expire
    };
}

// index of the level for a given invoice count (0 when tiers are off)
export function tierIndexFor(cfg, count) {
    if (!cfg.enabled) return 0;
    let idx = 0;
    cfg.tiers.forEach((t, i) => { if (count >= t.minInvoices) idx = i; });
    return idx;
}

export function nextTierInfo(cfg, count) {
    if (!cfg.enabled) return null;
    const idx = tierIndexFor(cfg, count);
    const nxt = cfg.tiers[idx + 1];
    return nxt ? { name: nxt.name, remaining: Math.max(0, nxt.minInvoices - count) } : null;
}

// points for one invoice. Level rate when set, else the facility base rate (currencyPerPoint).
export function earnedPointsFor(rules, cfg, tierIdx, amount) {
    amount = Number(amount);
    if (!(amount > 0)) return 0;
    if (cfg.enabled && cfg.minInvoiceAmount > 0 && amount < cfg.minInvoiceAmount) { /* still earns points, only the count is affected */ }
    const t = cfg.enabled ? cfg.tiers[tierIdx] : null;
    if (t && t.pointsPer100 !== null) return Math.floor(amount * t.pointsPer100 / 100);
    const per = Number(rules && rules.currencyPerPoint) > 0 ? Number(rules.currencyPerPoint) : 10;
    return Math.floor(amount / per);
}

// does this invoice count toward the level? (ledger rows type 'earn' with amount >= minInvoiceAmount)
export function invoiceCounts(cfg, amount) {
    return Number(amount) > 0 && Number(amount) >= cfg.minInvoiceAmount;
}

export function windowCutoffIso(cfg, now = new Date()) {
    return cfg.windowDays > 0 ? new Date(now.getTime() - cfg.windowDays * 86400000).toISOString() : null;
}

export function currentMonthKey(now = new Date()) {
    return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
}

// Lazy points expiry (FIFO) from the ledger, oldest points consumed first.
// rows: ledger rows, any order: {type, points, createdAt, balanceAfter}. walletPoints: stored wallet balance.
// Returns {active, expiredNow, nextExpiry:{points, date}|null}
//  - expiredNow: points past expiry that are still counted in the stored wallet (not yet written as an 'expire' row)
//  - active: usable balance = walletPoints - expiredNow
// Points without ledger rows (balance before the ledger existed) never expire.
export function computeExpiry(rows, walletPoints, expiryDays, now = new Date()) {
    walletPoints = Number(walletPoints) || 0;
    if (!(expiryDays > 0) || !rows || rows.length === 0) return { active: walletPoints, expiredNow: 0, nextExpiry: null };
    const sorted = rows.slice().sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
    const lots = [];
    const first = sorted[0];
    const opening = (Number(first.balanceAfter) || 0) - (first.type === 'redeem' || first.type === 'expire' ? -Number(first.points) : Number(first.points));
    if (opening > 0) lots.push({ points: opening, date: null }); // never expires
    for (const r of sorted) {
        const p = Number(r.points) || 0;
        if (r.type === 'redeem' || r.type === 'expire') {
            let need = p;
            const rowTime = new Date(r.createdAt).getTime();
            for (const l of lots) {
                if (need <= 0) break;
                // an 'expire' row only removes points that were already past expiry when it was written
                if (r.type === 'expire' && (!l.date || l.date.getTime() > rowTime - expiryDays * 86400000)) continue;
                const take = Math.min(l.points, need);
                l.points -= take; need -= take;
            }
        } else {
            lots.push({ points: p, date: new Date(r.createdAt) });
        }
    }
    const cutoff = now.getTime() - expiryDays * 86400000;
    let expiredNow = 0, next = null;
    for (const l of lots) {
        if (l.points <= 0 || !l.date) continue;
        if (l.date.getTime() <= cutoff) expiredNow += l.points;
        else if (!next) next = { points: l.points, date: new Date(l.date.getTime() + expiryDays * 86400000) };
    }
    expiredNow = Math.min(expiredNow, walletPoints);
    return { active: walletPoints - expiredNow, expiredNow, nextExpiry: next };
}
