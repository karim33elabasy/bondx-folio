// Doctor dashboard: sites, leads with status, notifications, Telegram, instruction QR codes, BondX upsell.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const { esc, api, qrModal, copy, modal, accountMenu, limitModal, contactUrl, compressImage } = window.BXUI;
  const STATUS = { new: 'جديد', called: 'اتصلت بيه', booked: 'اتحجز', cancelled: 'ملغي' };
  let sites = [], cur = null, leads = [], meUser = null;

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3500); }
  const fmtDate = ms => new Date(ms).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
  const mb = b => (b / 1048576).toFixed(1);

  async function load() {
    const me = await api('/api/auth/me');
    if (!me.user) { location.href = '/?login=1&next=/dashboard'; return; }
    meUser = me.user;
    accountMenu($('#acct'), me.user);
    sites = (await api('/api/sites')).sites;
    if (!sites.length) {
      $('#main').innerHTML = `${hello()}${bo(null)}<div class="card empty"><span class="drop-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="14" height="12" rx="3"/><path d="m17 10 4-2.5v9L17 14"/></svg></span><h2 style="font-size:var(--text-2xl)">لسه معندكش موقع</h2><p class="mute">ارفع فيديو قصير لعيادتك، وخد موقع سينمائي بحجز على تليجرام في 5 دقايق.</p><div class="row" style="justify-content:center"><a class="btn" href="/">ارفع فيديو عيادتك</a><a class="btn ghost" href="/#tpls">ابدأ بتصميم جاهز</a></div></div>${profileHtml()}`;
      afterRender();
      return;
    }
    const want = new URLSearchParams(location.search).get('site');
    cur = sites.find(s => s.slug === want) || sites[0];
    await render();
  }

  async function render() {
    leads = (await api(`/api/sites/${cur.slug}/leads`)).leads;
    const s = cur, c = s.config, l = s.limits;
    const pct = Math.min(100, (s.usage.bytes / 1048576 / l.storageMB) * 100);
    const wa = p => 'https://wa.me/' + String(p || '').replace(/\D/g, '').replace(/^0/, '20');
    $('#main').innerHTML = `${hello()}
      ${bo(s)}
      ${sites.length > 1 ? `<div class="tabs">${sites.map(x => `<button type="button" data-site="${esc(x.slug)}" aria-selected="${x.slug === s.slug}">${esc(x.config.clinic.name || x.slug)}</button>`).join('')}</div>` : ''}
      <section class="card site-card">
        <div class="site-thumb grad" aria-hidden="true"></div>
        <div class="site-main">
          <div class="site-head"><span class="badge ${s.status}">${{ live: 'منشور', draft: 'مسودة', disabled: 'متوقف' }[s.status]}</span></div>
          <h2 class="site-name">${esc(c.clinic.name)}</h2>
          <div class="link"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url.replace(/^https?:\/\//, ''))}</a><button class="ed-btn sm" type="button" data-copy>انسخ</button></div>
          <div class="row">
            <a class="btn" href="/edit/${esc(s.slug)}">عدّل الموقع</a>
            <a class="btn ghost" href="${esc(s.url)}" target="_blank" rel="noopener">افتح الموقع</a>
            <button class="btn ghost" type="button" data-qr-site>كارت QR</button>
            <a class="btn ghost wa-btn" href="https://wa.me/?text=${encodeURIComponent('شوف موقع عيادتنا: ' + s.url)}" target="_blank" rel="noopener">شارك على واتساب</a>
          </div>
        </div>
      </section>
      <div class="stat-row">
        <div class="card stat"><span class="mute small">الزيارات</span><b>${s.visits}</b><span class="mute small">من أول ما اتنشر</span></div>
        <div class="card stat"><span class="mute small">إجمالي الحجوزات</span><b>${s.leads.total}</b><span class="mute small">كل الوقت</span></div>
        <div class="card stat"><span class="mute small">حجوزات جديدة</span><b>${s.leads.fresh}</b><span class="mute small">محتاجة تتابعها</span></div>
        <div class="card stat usage"><div class="row" style="justify-content:space-between"><span>المساحة</span><span class="ltr">${mb(s.usage.bytes)} / ${l.storageMB} MB</span></div><div class="bar"><i class="${pct >= 80 ? 'warn' : ''}" style="width:${pct}%"></i></div>
          <button class="link-btn" type="button" data-more>محتاج مساحة أكتر؟</button></div>
      </div>

      <div class="dash-cols">
      <section class="card">
        <div class="row" style="justify-content:space-between;margin-bottom:12px"><h2 class="card-h">طلبات الحجز</h2>${s.leads.fresh ? `<span class="badge draft">${s.leads.fresh} جديد</span>` : ''}</div>
        ${leads.length ? `<div class="lead-list">${leads.map(x => `<article class="lead-card">
            <div class="row" style="justify-content:space-between"><b>${esc(x.name)}</b><span class="badge st-${esc(x.status)}">${STATUS[x.status] || ''}</span></div>
            <span class="mute small"><span class="ltr">${esc(x.phone)}</span> · ${fmtDate(x.created_at)}</span>
            ${x.interest || x.via ? `<span class="small">${esc([x.interest, x.via].filter(Boolean).join(' · '))}</span>` : ''}
            ${x.note ? `<p class="small mute">${esc(x.note)}</p>` : ''}
            <div class="row"><a class="ed-btn sm" href="tel:${esc(x.phone)}">اتصل</a><a class="ed-btn sm wa-btn" href="${wa(x.phone)}" target="_blank" rel="noopener">واتساب</a>${statusSel(x)}</div>
          </article>`).join('')}</div>`
        : '<div class="empty-mini"><b>لسه مفيش حجوزات</b><p class="mute small">شارك رابط موقعك على واتساب وإنستجرام، وأول حجز هيوصلك هنا وعلى تليجرام.</p></div>'}
      </section>

      <section class="card">
        <h2 class="card-h" style="margin-bottom:6px">الإشعارات</h2>
        <div class="sw-row"><div><b>تليجرام</b><p class="mute" style="font-size:14px">${s.telegram.linked ? 'مربوط ✓ الحجوزات بتوصلك على الموبايل' : s.telegram.available ? 'اربطه علشان الحجوزات توصلك فورًا' : 'تليجرام لسه مش متاح، قريب.'}</p></div>
          <div class="row">${s.telegram.linked ? '<button class="ed-btn sm" type="button" data-tg-off>افصل</button>' : s.telegram.available ? '<button class="ed-btn sm tg-btn" type="button" data-tg-on>اربط دلوقتي</button>' : ''}
          <label class="switch"><input type="checkbox" data-n="telegram" ${s.notify.telegram !== false ? 'checked' : ''} aria-label="تليجرام"><i></i></label></div></div>
        <div class="sw-row"><div><b>الإيميل</b><p class="mute" style="font-size:14px">${s.email.available ? 'هيوصلك على ' + esc(meUser.email) : 'الإيميل مش متاح دلوقتي.'}</p></div>
          <label class="switch"><input type="checkbox" data-n="email" ${s.notify.email ? 'checked' : ''} ${s.email.available ? '' : 'disabled'} aria-label="الإيميل"><i></i></label></div>
        <div class="sw-row"><div><b>حجز جديد</b><p class="mute" style="font-size:14px">ابعتلي لما حد يحجز من الموقع.</p></div>
          <label class="switch"><input type="checkbox" data-n="lead" ${s.notify.events?.lead !== false ? 'checked' : ''} aria-label="حجز جديد"><i></i></label></div>
      </section>
      </div>

      <section class="card">
        <h2 class="card-h" style="margin-bottom:6px">تعليمات بعد الزيارة</h2>
        <p class="mute" style="margin-bottom:12px">${c.instructions.public ? 'ظاهرة في القايمة الجانبية للموقع.' : 'بالـ QR بس.'} اطبع الكارت أو ابعت الـ QR للمريض.</p>
        <div class="grid">${c.instructions.items.map(i => `<div class="ins-card"><b>${esc(i.title)}</b><div class="row" style="margin-top:10px"><button class="ed-btn sm" type="button" data-qr="${esc(i.id)}">QR</button><a class="ed-btn sm" href="${esc(s.url)}/q/${esc(i.id)}/card" target="_blank" rel="noopener">اطبع كارت</a></div></div>`).join('')}</div>
      </section>

      <section class="card upsell">
        <h2 style="font-size:22px">عايز عيادتك تكبر أكتر؟</h2>
        <p class="mute" style="margin:6px 0 14px">BondX بتعمل إعلانات، وسوشيال ميديا، وأنظمة حجز وإدارة للعيادات. سيب طلبك ونكلمك.</p>
        <button class="btn" type="button" data-upsell>كلموني</button>
      </section>
      ${profileHtml()}`;
    afterRender();
  }

  /** Bo points at the one next step that matters most right now. */
  function bo(s) {
    if (!window.BXBo) return '';
    const B = o => window.BXBo.html({ ...o, cls: 'bo-dash', intro: 'dash' });
    if (!s) return B({ pose: 'website', title: 'يلا نبدأ أول موقع', text: 'ارفع فيديو قصير للعيادة أو اختار صور، وأنا أجهزلك الموقع في دقايق.' });
    if (s.leads.fresh) return B({ pose: 'booking', title: `عندك ${s.leads.fresh} ${s.leads.fresh === 1 ? 'حجز جديد' : 'حجوزات جديدة'}`, text: 'كلّمهم بدري، المريض اللي بيتكلّم في نفس اليوم فرصته يحجز أكبر بكتير. وبعد ما تكلّمه غيّر الحالة علشان تفتكر.', actions: [{ label: 'شوف الحجوزات', attrs: 'data-bo-leads' }] });
    if (s.telegram.available && !s.telegram.linked) return B({ pose: 'messaging', key: 'dash-tg', title: 'خلّي الحجز يوصلك على الموبايل', text: 'اربط تليجرام مرة واحدة، وكل حجز جديد هيوصلك رسالة فورًا.', actions: [{ label: 'اربط تليجرام', attrs: 'data-tg-on' }] });
    if (!s.leads.total) return B({ pose: 'growth', key: 'dash-share', title: 'موقعك شغال، يلا نجيب أول حجز', text: 'ابعت الرابط على جروبات واتساب، وحطه في البايو على إنستجرام وفيسبوك، واطبع كارت QR على مكتب الاستقبال.', actions: [{ label: 'شارك على واتساب', href: 'https://wa.me/?text=' + encodeURIComponent('شوف موقع عيادتنا: ' + s.url), attrs: 'target="_blank" rel="noopener"' }, { label: 'كارت QR', attrs: 'data-qr-site', ghost: true }] });
    return B({ pose: 'thumbs', key: 'dash-good', title: 'شغل حلو!', text: `موقعك جاب ${s.visits} زيارة و${s.leads.total} حجز لحد دلوقتي. عدّل الصور أو الخدمات كل فترة علشان يفضل جديد.` });
  }

  /** Greeting with who is signed in, and the new-site button (or the one-site note). */
  function hello() {
    const u = meUser;
    return `<section class="page-head">
      <div><h1>أهلًا${u.name ? '، ' + esc(u.name) : ''}</h1><p>تابع موقع عيادتك وطلبات الحجز من مكان واحد. داخل بـ <span dir="ltr">${esc(u.email)}</span></p></div>
      <div class="row"><a class="btn ghost sm" href="#profile">الملف الشخصي</a>${u.canCreate ? '<a class="btn ghost sm" href="/">+ موقع جديد</a>' : `<button class="btn ghost sm" type="button" data-newsite>+ موقع جديد</button>`}</div>
    </section>`;
  }

  function profileHtml() {
    const u = meUser;
    return `<section class="card" id="profile">
      <h2 class="card-h" style="margin-bottom:4px">الملف الشخصي</h2>
      <p class="mute" style="margin-bottom:16px">البيانات دي بتساعد فريق BondX يكلمك، ومش بتظهر في موقعك.</p>
      <form class="profile" id="profileForm">
        <div class="pf-photo">${u.picture ? `<img class="av big" src="${esc(u.picture)}" alt="" referrerpolicy="no-referrer">` : `<span class="av big">${esc((u.name || u.email).trim().slice(0, 1).toUpperCase())}</span>`}
          <div class="row"><button class="ed-btn sm" type="button" data-avatar>${u.picture ? 'غيّر الصورة' : 'ضيف صورة'}</button>${u.picture ? '<button class="ed-btn sm" type="button" data-avatar-del>شيلها</button>' : ''}</div></div>
        <div class="pf-fields">
          <label class="fld"><span>اسمك</span><input class="in" name="name" maxlength="80" required value="${esc(u.name || '')}" autocomplete="name"></label>
          <label class="fld"><span>رقم الموبايل</span><input class="in ltr" name="phone" type="tel" inputmode="tel" maxlength="20" value="${esc(u.phone || '')}" autocomplete="tel"></label>
          <label class="fld"><span>اسم العيادة أو المكان</span><input class="in" name="clinic" maxlength="100" value="${esc(u.clinic || '')}"></label>
          <label class="fld"><span>الإيميل</span><input class="in ltr" value="${esc(u.email)}" disabled></label>
          <div class="row"><button class="btn sm" type="submit">احفظ</button><span class="mute small" id="pfMsg" role="status"></span></div>
        </div>
      </form>
      <div class="pf-foot"><a href="${contactUrl()}">كلم BondX</a><button class="ed-btn sm danger-t" type="button" data-signout>خروج من الحساب</button></div>
    </section>`;
  }

  async function afterRender() {
    // Profile fields that /api/auth/me does not carry.
    if (meUser.phone === undefined) {
      const r = await api('/api/me').catch(() => null);
      if (r) { Object.assign(meUser, r.user); const f = $('#profileForm'); if (f) { f.phone.value = r.user.phone || ''; f.clinic.value = r.user.clinic || ''; } }
    }
    if (location.hash === '#profile') $('#profile')?.scrollIntoView();
  }

  document.addEventListener('submit', async e => {
    if (e.target.id !== 'profileForm') return;
    e.preventDefault();
    const f = e.target, msg = $('#pfMsg');
    try {
      await api('/api/me', { method: 'PUT', body: { name: f.name.value, phone: f.phone.value, clinic: f.clinic.value } });
      Object.assign(meUser, { name: f.name.value.trim(), phone: f.phone.value.trim(), clinic: f.clinic.value.trim() });
      accountMenu($('#acct'), meUser);
      msg.textContent = 'اتحفظ ✓';
    } catch (err) { msg.textContent = err.message; }
  });

  const statusSel = x => `<select class="in" data-lead="${esc(x.id)}" aria-label="الحالة">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${x.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select>`;

  document.addEventListener('change', async e => {
    const t = e.target;
    try {
      if (t.dataset.lead) {
        await api(`/api/leads/${t.dataset.lead}`, { method: 'PATCH', body: { status: t.value } });
        toast('اتحدثت الحالة ✓');
      } else if (t.dataset.n) {
        const n = { telegram: cur.notify.telegram !== false, email: !!cur.notify.email, events: { lead: cur.notify.events?.lead !== false } };
        if (t.dataset.n === 'lead') n.events.lead = t.checked; else n[t.dataset.n] = t.checked;
        cur.notify = (await api(`/api/sites/${cur.slug}/notify`, { method: 'PUT', body: n })).notify;
        toast('اتحفظ ✓');
      }
    } catch (err) { toast(err.message); }
  });

  document.addEventListener('click', async e => {
    if (e.target.closest('[data-bo-leads]')) { document.querySelector('.lead-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const t = e.target.closest('button,a'); if (!t) return;
    const d = t.dataset;
    try {
      if ('newsite' in d) { limitModal(); return; }
      if ('signout' in d) { await api('/api/auth/logout', { method: 'POST' }).catch(() => {}); location.href = '/'; return; }
      if ('avatar' in d || 'avatarDel' in d) {
        let r;
        if ('avatarDel' in d) r = await api('/api/me/avatar', { method: 'DELETE' });
        else {
          const file = await new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => res(i.files[0]); i.click(); });
          if (!file) return;
          const blob = await compressImage(file, { maxEdge: 400, targetKB: 120, type: 'image/jpeg' });
          r = await api('/api/me/avatar', { method: 'POST', raw: blob, type: blob.type || 'image/jpeg' });
        }
        meUser.picture = r.picture;
        accountMenu($('#acct'), meUser);
        if (cur) await render(); else location.reload();
        toast('اتحفظت ✓');
        return;
      }
      if (d.site) { cur = sites.find(s => s.slug === d.site); history.replaceState(null, '', `?site=${cur.slug}`); await render(); }
      if ('copy' in d) copy(cur.url, t);
      if ('qrSite' in d) qrModal({ link: cur.url, title: cur.config.clinic.name });
      if (d.qr) { const i = cur.config.instructions.items.find(x => x.id === d.qr); qrModal({ link: `${cur.url}/q/${d.qr}`, title: i.title, cardUrl: `${cur.url}/q/${d.qr}/card` }); }
      if ('more' in d) toast((await api('/api/bondx-lead', { method: 'POST', body: { kind: 'space', slug: cur.slug } })).message);
      if ('upsell' in d) toast((await api('/api/bondx-lead', { method: 'POST', body: { kind: 'services', slug: cur.slug } })).message);
      if ('tgOff' in d) { await api(`/api/sites/${cur.slug}/telegram`, { method: 'DELETE' }); cur.telegram.linked = false; await render(); toast('اتفصل تليجرام'); }
      if ('tgOn' in d) {
        const w = window.open('about:blank', '_blank');
        const r = await api(`/api/sites/${cur.slug}/telegram`, { method: 'POST' });
        if (w) w.location.href = r.link; else location.href = r.link;
        const m = modal('<h2>اربط تليجرام</h2><p>افتح البوت في تليجرام واضغط Start. الصفحة دي هتتحدث لوحدها.</p>');
        for (let i = 0; i < 60 && document.body.contains(m.el); i++) {
          await new Promise(r => setTimeout(r, 3000));
          const s = await api(`/api/sites/${cur.slug}/telegramstatus`).catch(() => null);
          if (s?.linked) { m.close(); cur.telegram.linked = true; await render(); toast('تليجرام اتربط ✓'); break; }
        }
      }
    } catch (err) { toast(err.message); }
  });

  load().catch(err => { $('#main').innerHTML = `<p class="mute">${esc(err.message)}</p>`; });
})();
