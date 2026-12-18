// bondxtech.net: account menu (who is signed in on the app), mobile menu, scroll reveal and the contact form.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const boot = JSON.parse($('#boot').textContent);
  const ar = boot.lang !== 'en';
  const A = (a, e) => (ar ? a : e);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  document.documentElement.classList.add('js');

  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3800); }

  // ---------- header ----------
  const nav = $('.nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const burger = $('#burger'), links = $('#links');
  burger.addEventListener('click', () => { const o = !links.classList.contains('open'); links.classList.toggle('open', o); burger.setAttribute('aria-expanded', String(o)); });
  links.addEventListener('click', e => { if (e.target.closest('a')) { links.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); } });

  // ---------- account: always show whether you are signed in ----------
  const acct = $('#acct');
  const initials = n => (String(n || '').trim().split(/\s+/).slice(0, 2).map(w => Array.from(w)[0] || '').join('') || 'B').toUpperCase();
  const avatar = u => (u.picture ? `<img class="av" src="${esc(u.picture.startsWith('/') ? boot.app + u.picture : u.picture)}" alt="" referrerpolicy="no-referrer">` : `<span class="av">${esc(initials(u.name || u.email))}</span>`);
  function contactAbout(topic) {
    const sel = document.querySelector('#cform [name=topic]'); if (sel) sel.value = topic;
    $('#contact')?.scrollIntoView({ behavior: 'smooth' });
  }
  function renderUser(u) {
    const site = u.sites?.[0];
    acct.innerHTML = `<button class="who" type="button" aria-haspopup="menu" aria-expanded="false" id="whoBtn">${avatar(u)}<b>${esc(u.name || u.email)}</b><i class="dot" title="${A('داخل', 'Signed in')}"></i></button>
      <div class="menu" id="acctMenu" role="menu" hidden>
        <div class="mh"><b>${esc(u.name || A('حسابي', 'My account'))}</b><span dir="ltr">${esc(u.email)}</span><span>${A('انت داخل بالحساب ده', 'You are signed in')}</span></div>
        <a role="menuitem" href="${boot.app}/dashboard">${A('لوحة التحكم', 'Dashboard')}</a>
        ${(u.sites || []).map(s => `<a role="menuitem" href="${esc(s.url)}" target="_blank" rel="noopener">${A('موقعي', 'My website')}: ${esc(s.name)}</a>`).join('')}
        ${site ? `<a role="menuitem" href="${boot.app}/edit/${esc(site.slug)}">${A('عدّل موقعي', 'Edit my website')}</a>` : ''}
        ${u.canCreate ? `<a role="menuitem" href="${boot.app}/">${A('اعمل موقع جديد', 'Create a website')}</a>`
          : `<p class="note">${A('كل حساب ليه موقع واحد دلوقتي. محتاج أكتر؟', 'Each account has one website for now. Need more?')} <a href="#contact" data-topic="more_sites">${A('كلمنا', 'Contact us')}</a></p>`}
        <a role="menuitem" href="${boot.app}/dashboard#profile">${A('حسابي وبياناتي', 'Profile')}</a>
        ${u.admin ? `<a role="menuitem" href="${boot.app}/admin">${A('الأدمن', 'Admin')}</a>` : ''}
        <button role="menuitem" type="button" class="out" id="signOut">${A('خروج', 'Sign out')}</button>
      </div>`;
    const btn = $('#whoBtn'), menu = $('#acctMenu');
    const setOpen = o => { menu.hidden = !o; btn.setAttribute('aria-expanded', String(o)); };
    btn.addEventListener('click', e => { e.stopPropagation(); setOpen(menu.hidden); });
    document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('#acctMenu')) setOpen(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus(); } });
    menu.addEventListener('click', e => { const t = e.target.closest('[data-topic]'); if (t) { e.preventDefault(); setOpen(false); contactAbout(t.dataset.topic); } });
    $('#signOut').addEventListener('click', async () => {
      try { await fetch(boot.app + '/api/auth/logout', { method: 'POST', credentials: 'include' }); } catch { /* still update the page */ }
      renderGuest(); toast(A('خرجت من حسابك', 'You are signed out'));
    });
  }
  function renderGuest() {
    acct.innerHTML = `<a class="btn ghost sm" href="${boot.app}/?login=1">${A('دخول', 'Sign in')}</a>`;
  }
  fetch(boot.app + '/api/auth/me', { credentials: 'include' })
    .then(r => r.json()).then(r => (r.user ? renderUser(r.user) : renderGuest())).catch(() => {});

  // ---------- film: sound on/off for the promo video ----------
  const film = $('.film');
  $('[data-sound]')?.addEventListener('click', e => { film.muted = !film.muted; if (!film.muted) film.play(); e.currentTarget.setAttribute('aria-pressed', String(!film.muted)); });
  if (film && matchMedia('(prefers-reduced-motion: reduce)').matches) { film.pause(); film.controls = true; }

  // ---------- reveal on scroll ----------
  const items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach((el, i) => { el.style.transitionDelay = `${(i % 3) * 70}ms`; io.observe(el); });
  } else items.forEach(el => el.classList.add('in'));

  // ---------- contact ----------
  const form = $('#cform'), msg = $('#fmsg');
  const topic = new URLSearchParams(location.search).get('topic');
  if (topic && form.topic.querySelector(`option[value="${CSS.escape(topic)}"]`)) form.topic.value = topic;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const f = form.elements;
    const name = f.name.value.trim(), phone = f.phone.value.trim(), email = f.email.value.trim();
    f.name.setAttribute('aria-invalid', String(name.length < 2));
    const noWay = !phone && !email;
    f.phone.setAttribute('aria-invalid', String(noWay)); f.email.setAttribute('aria-invalid', String(noWay));
    if (name.length < 2 || noWay) { msg.className = 'fmsg bad'; msg.textContent = boot.t.need; (name.length < 2 ? f.name : f.phone).focus(); return; }
    const btn = form.querySelector('button[type=submit]'), label = btn.querySelector('span');
    btn.disabled = true; label.textContent = boot.t.sending; msg.textContent = ''; msg.className = 'fmsg';
    try {
      const r = await fetch(boot.api, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, phone, email, topic: f.topic.value, message: f.message.value.trim(), website: f.website.value, lang: boot.lang }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.message || A('حصلت مشكلة، جرّب تاني.', 'Something went wrong, try again.'));
      form.reset(); msg.className = 'fmsg ok'; msg.textContent = boot.t.ok;
    } catch (err) { msg.className = 'fmsg bad'; msg.textContent = err.message; }
    finally { btn.disabled = false; label.textContent = boot.t.send; }
  });
})();
