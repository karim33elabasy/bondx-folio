// bondxtech.net: account menu (who is signed in on the app), promo sound, scroll reveal, offline banner and the contact form.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const boot = JSON.parse($('#boot').textContent);
  const ar = boot.lang !== 'en';
  const A = (a, e) => (ar ? a : e);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

  function toast(m, variant) {
    let w = $('.bx-toasts');
    if (!w) { w = document.createElement('div'); w.className = 'bx-toasts'; w.setAttribute('aria-live', 'polite'); document.body.appendChild(w); }
    const t = document.createElement('div');
    t.className = 'bx-toast' + (variant ? ' bx-toast--' + variant : ''); t.setAttribute('role', 'status'); t.textContent = m;
    w.appendChild(t); setTimeout(() => t.remove(), 3400);
  }

  // ---------- account: always show whether you are signed in ----------
  const acct = $('#acct');
  const initials = n => (String(n || '').trim().split(/\s+/).slice(0, 2).map(w => Array.from(w)[0] || '').join('') || 'B').toUpperCase();
  const avatar = u => `<span class="bx-avatar${u.admin ? ' bx-avatar--admin' : ''}">${u.picture ? `<img src="${esc(u.picture.startsWith('/') ? boot.app + u.picture : u.picture)}" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover">` : esc(initials(u.name || u.email))}</span>`;
  function contactAbout(topic) {
    const sel = $('#c-topic'); if (sel) sel.value = topic;
    $('#contact')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }
  function renderUser(u) {
    const site = u.sites?.[0];
    acct.innerHTML = `<button class="bx-account__trigger" type="button" id="whoBtn" aria-haspopup="menu" aria-expanded="false" aria-controls="acctMenu" aria-label="${A('قايمة الحساب', 'Account menu')}">${avatar(u)}<span class="bx-account__name">${esc(u.name || u.email)}</span><span class="bx-dot" style="background:var(--bx-success)" title="${A('داخل', 'Signed in')}"></span></button>
      <div class="bx-menu" id="acctMenu" role="menu">
        <div class="bx-menu__head"><div style="font-weight:700;font-size:var(--text-sm)">${esc(u.name || A('حسابي', 'My account'))}</div><div class="bx-xs bx-muted bidi-ltr">${esc(u.email)}</div><div class="bx-xs" style="color:var(--bx-success);margin-top:.25rem">${A('انت داخل بالحساب ده', 'You are signed in')}</div></div>
        <a class="bx-menu__item" role="menuitem" href="${boot.app}/dashboard">${A('لوحة التحكم', 'Dashboard')}</a>
        ${(u.sites || []).map(s => `<a class="bx-menu__item" role="menuitem" href="${esc(s.url)}" target="_blank" rel="noopener">${A('موقعي', 'My site')}: ${esc(s.name)}</a>`).join('')}
        ${site ? `<a class="bx-menu__item" role="menuitem" href="${boot.app}/edit/${esc(site.slug)}">${A('عدّل موقعي', 'Edit my site')}</a>` : ''}
        ${u.canCreate ? `<a class="bx-menu__item" role="menuitem" href="${boot.app}/">${A('اعمل موقع جديد', 'Create a site')}</a>`
          : `<a class="bx-menu__item" role="menuitem" href="#contact" data-topic="more_sites"><span>${A('موقع واحد لكل حساب. محتاج أكتر؟', 'One site per account. Need more?')} <b style="color:var(--accent-bright)">${A('كلمنا', 'Contact us')}</b></span></a>`}
        <a class="bx-menu__item" role="menuitem" href="${boot.app}/dashboard#profile">${A('الملف الشخصي', 'Profile')}</a>
        ${u.admin ? `<a class="bx-menu__item" role="menuitem" href="${boot.app}/admin">${A('لوحة الأدمن', 'Admin')}</a>` : ''}
        <div class="bx-menu__sep"></div>
        <button class="bx-menu__item bx-menu__item--danger" role="menuitem" type="button" id="signOut">${A('تسجيل الخروج', 'Sign out')}</button>
      </div>`;
    const btn = $('#whoBtn'), menu = $('#acctMenu');
    const setOpen = o => { menu.classList.toggle('is-open', o); btn.setAttribute('aria-expanded', String(o)); };
    btn.addEventListener('click', e => { e.stopPropagation(); setOpen(!menu.classList.contains('is-open')); });
    document.addEventListener('click', e => { if (menu.classList.contains('is-open') && !e.target.closest('#acctMenu')) setOpen(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('is-open')) { setOpen(false); btn.focus(); } });
    menu.addEventListener('click', e => { const t = e.target.closest('[data-topic]'); if (t) { e.preventDefault(); setOpen(false); contactAbout(t.dataset.topic); } });
    $('#signOut').addEventListener('click', async () => {
      try { await fetch(boot.app + '/api/auth/logout', { method: 'POST', credentials: 'include' }); } catch { /* still update the page */ }
      renderGuest(); toast(A('خرجت من حسابك', 'You are signed out'), 'success');
    });
  }
  function renderGuest() {
    acct.innerHTML = `<a class="bx-btn bx-btn--ghost bx-btn--sm" href="${boot.app}/?login=1">${A('دخول', 'Sign in')}</a>`;
  }
  fetch(boot.app + '/api/auth/me', { credentials: 'include' })
    .then(r => r.json()).then(r => (r.user ? renderUser(r.user) : renderGuest())).catch(() => {});

  // ---------- promo video sound ----------
  const film = $('#promoVideo'), sound = $('#soundToggle');
  if (film && sound) {
    sound.addEventListener('click', () => { film.muted = !film.muted; if (!film.muted) film.play(); sound.setAttribute('aria-pressed', String(!film.muted)); });
    if (reduce) { film.pause(); film.controls = true; }
  }

  // ---------- offline banner ----------
  const off = $('.bx-offline-banner');
  const net = () => off?.classList.toggle('is-visible', !navigator.onLine);
  addEventListener('online', net); addEventListener('offline', net); net();

  // ---------- reveal on scroll ----------
  const items = document.querySelectorAll('.www-reveal');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('is-in'); io.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach((el, i) => { el.style.transitionDelay = `${(i % 3) * 70}ms`; io.observe(el); });
  } else items.forEach(el => el.classList.add('is-in'));

  // ---------- contact ----------
  const form = $('#cform'), fields = $('#cfields'), ok = $('#cok'), errBox = $('#cerr'), errMsg = $('#cerrMsg'), send = $('#csend');
  const topic = new URLSearchParams(location.search).get('topic');
  if (topic && form.topic.querySelector(`option[value="${CSS.escape(topic)}"]`)) form.topic.value = topic;
  const showErr = m => { errMsg.textContent = m; errBox.hidden = false; };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const f = form.elements;
    const name = f.name.value.trim(), phone = f.phone.value.trim(), email = f.email.value.trim();
    f.name.setAttribute('aria-invalid', String(name.length < 2));
    const noWay = !phone && !email;
    f.phone.setAttribute('aria-invalid', String(noWay)); f.email.setAttribute('aria-invalid', String(noWay));
    errBox.hidden = true;
    if (name.length < 2 || noWay) { showErr(boot.t.need); (name.length < 2 ? f.name : f.phone).focus(); return; }
    send.disabled = true; send.textContent = boot.t.sending;
    try {
      const r = await fetch(boot.api, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, phone, email, topic: f.topic.value, message: f.message.value.trim(), website: f.website.value, lang: boot.lang }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.message || A('حصلت مشكلة، جرّب تاني أو كلمنا على واتساب.', 'Something went wrong. Try again or reach us on WhatsApp.'));
      form.reset(); fields.hidden = true; ok.hidden = false;
    } catch (err) { showErr(err.message); }
    finally { send.disabled = false; send.textContent = boot.t.send; }
  });
  $('#cagain').addEventListener('click', () => { ok.hidden = true; fields.hidden = false; form.elements.name.focus(); });
})();
