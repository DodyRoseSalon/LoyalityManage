// liquid-sidebar.js: adds the sliding white tab to the tenant-admin sidebar. Display only: it never reads or writes data,
// and it does not change switchAdminTab; it only watches which button is active and which one the pointer is over.
(function () {
    const aside = document.getElementById('tenant-admin-sidebar');
    if (!aside) return;
    aside.classList.add('liquid-nav');
    const head = aside.querySelector(':scope > div');
    if (head) head.classList.add('liq-head');
    const rail = document.createElement('div'); rail.className = 'liq-rail';
    const tab = document.createElement('div'); tab.className = 'liq-tab';
    aside.prepend(tab); aside.prepend(rail);

    // collapse toggle (icons only)
    if (head && !head.querySelector('.liq-toggle')) {
        const t = document.createElement('button');
        t.type = 'button'; t.className = 'liq-toggle hidden lg:inline text-white/80 hover:text-white text-xs cursor-pointer';
        t.title = 'تصغير / تكبير القائمة'; t.innerHTML = '<i class="fa-solid fa-angles-left"></i>';
        t.onclick = () => { aside.classList.toggle('liq-collapsed'); requestAnimationFrame(() => move(current())); };
        head.appendChild(t);
    }

    const buttons = () => [...aside.querySelectorAll('.admin-tab-btn')];
    const active = () => buttons().find(b => b.classList.contains('theme-bg-primary')) || buttons()[0];
    let hovered = null;
    const current = () => hovered || active();

    function move(btn) {
        if (!btn || !btn.offsetHeight) return;
        buttons().forEach(b => b.classList.toggle('liq-on', b === btn));
        tab.style.height = btn.offsetHeight + 'px';
        tab.style.transform = 'translateY(' + btn.offsetTop + 'px)';
    }

    aside.addEventListener('mouseover', (e) => { const b = e.target.closest('.admin-tab-btn'); if (b) { hovered = b; move(b); } });
    aside.addEventListener('mouseleave', () => { hovered = null; move(active()); });
    aside.addEventListener('focusin', (e) => { const b = e.target.closest('.admin-tab-btn'); if (b) { hovered = b; move(b); } });
    aside.addEventListener('focusout', () => { hovered = null; move(active()); });
    // active tab changes (switchAdminTab swaps classes on the buttons)
    let lastActive = null;
    new MutationObserver(() => { const a = active(); if (a !== lastActive) { lastActive = a; if (!hovered) move(a); } })
        .observe(aside, { subtree: true, attributes: true, attributeFilter: ['class'] });
    // sidebar becomes visible or changes size (drawer on phones, window resize)
    if (window.ResizeObserver) new ResizeObserver(() => move(current())).observe(aside);
    window.addEventListener('resize', () => move(current()));
    move(active());
})();
