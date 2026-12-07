// liquid-sidebar.js v2: sliding light tab for the menus (tenant admin, super admin, customer tabs).
// Display only: never reads or writes data, does not change the tab-switching functions. It only watches which button is
// active (the app marks it with bg-indigo-600 / theme-bg-primary) and which one the pointer is over, and it reuses the app's theme classes.
(function () {
    function setup(root, btnSel, horizontal) {
        if (!root || root.classList.contains('liq')) return;
        root.classList.add('liq', horizontal ? 'liq-horizontal' : 'liq-vertical', 'theme-bg-primary'); root.classList.remove('bg-white');
        const rail = document.createElement('div'); rail.className = 'liq-rail theme-bg-light theme-text-primary';
        const tab = document.createElement('div'); tab.className = 'liq-tab theme-bg-light';
        const head = horizontal ? null : root.querySelector(':scope > div');
        if (head) head.classList.add('liq-head');
        root.prepend(tab); root.prepend(rail);

        if (!horizontal) {
            if (root.parentElement) root.parentElement.classList.add('liq-wrap');
            const desk = () => window.matchMedia('(min-width:1024px)').matches;
            const touch = window.matchMedia('(hover: none)').matches;
            const open = () => { if (desk()) { root.classList.add('liq-open'); } };
            const close = () => { root.classList.remove('liq-open'); };
            if (!touch) { root.addEventListener('mouseenter', open); root.addEventListener('mouseleave', close); }
            root.addEventListener('focusin', open);
            root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) close(); });
            // touch: first tap expands (does not press a button), tap outside collapses
            root.addEventListener('click', (e) => {
                if (touch && desk() && !root.classList.contains('liq-open')) { e.preventDefault(); e.stopPropagation(); open(); }
            }, true);
            document.addEventListener('pointerdown', (e) => { if (!root.contains(e.target)) close(); });
        }

        if (!horizontal) { // phone drawer: dim backdrop, tap outside closes, tapped item glides before the drawer closes
            const bd = document.createElement('div'); bd.className = 'liq-backdrop'; document.body.appendChild(bd);
            const phone = () => !window.matchMedia('(min-width:1024px)').matches;
            const sync = () => bd.classList.toggle('on', phone() && !root.classList.contains('hidden'));
            bd.addEventListener('click', () => root.classList.add('hidden'));
            new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
            window.addEventListener('resize', sync);
            root.addEventListener('click', (e) => {
                const b = e.target.closest(btnSel); if (!b || !phone()) return;
                root.classList.add('liq-picked'); move(b);
                setTimeout(() => root.classList.remove('liq-picked'), 900);
            }, true);
        }
        const buttons = () => [...root.querySelectorAll(btnSel)];
        const isActive = (b) => b.classList.contains('bg-indigo-600') || b.classList.contains('theme-bg-primary');
        const active = () => buttons().find(isActive) || buttons()[0];
        let hovered = null;
        const current = () => hovered || active();

        function syncFill() { // the light color follows the current theme style
            const c = getComputedStyle(rail).backgroundColor;
            if (c) root.style.setProperty('--liq-fill', c);
            const ink = getComputedStyle(rail).color;
            root.style.setProperty('--liq-ink', /^rgb\(25[0-5], 25[0-5], 25[0-5]\)$/.test(ink) ? '#1e3a8a' : ink);
        }
        function move(btn) {
            if (!btn || !btn.offsetHeight) return;
            syncFill();
            if (!horizontal) rail.style.height = Math.max(40, root.scrollHeight - 28) + 'px';
            buttons().forEach(b => {
                b.classList.add('liq-btn'); b.style.setProperty('--i', buttons().indexOf(b));
                const on = b === btn;
                b.classList.toggle('liq-on', on);
            });
            if (horizontal) {
                tab.style.width = (btn.offsetWidth + 12) + 'px';
                tab.style.transform = 'translateX(' + (btn.offsetLeft - 6) + 'px)';
            } else {
                tab.style.height = btn.offsetHeight + 'px';
                tab.style.transform = 'translateY(' + btn.offsetTop + 'px)';
                if (!hovered) btn.scrollIntoView({ block: 'nearest' });
            }
        }

        root.addEventListener('mouseover', (e) => { const b = e.target.closest(btnSel); if (b && root.contains(b)) { hovered = b; move(b); } });
        root.addEventListener('mouseleave', () => { hovered = null; move(active()); });
        root.addEventListener('focusin', (e) => { const b = e.target.closest(btnSel); if (b) { hovered = b; move(b); } });
        root.addEventListener('focusout', () => { hovered = null; move(active()); });
        let lastKey = null;
        new MutationObserver(() => {
            const a = active(); const key = buttons().indexOf(a) + ':' + buttons().length;
            if (key !== lastKey) { lastKey = key; if (!hovered) move(a); }
        }).observe(root, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
        // theme style switch (data-style on <html>) and visibility/size changes
        new MutationObserver(() => requestAnimationFrame(() => move(current())))
            .observe(document.documentElement, { attributes: true, attributeFilter: ['data-style', 'style', 'class'] });
        if (window.ResizeObserver) new ResizeObserver(() => move(current())).observe(root);
        window.addEventListener('resize', () => move(current()));
        move(active());
    }

    setup(document.getElementById('tenant-admin-sidebar'), '.admin-tab-btn', false);
    setup(document.getElementById('super-admin-sidebar'), '.super-nav-btn', false);
    const bar = (sel) => { const b = document.querySelector(sel); return b ? b.parentElement : null; };
    setup(bar('.cust-tab-btn'), '.cust-tab-btn', true);
    setup(bar('.portal-tab-btn'), '.portal-tab-btn', true);
})();
