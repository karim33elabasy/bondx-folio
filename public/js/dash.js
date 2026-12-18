// Doctor dashboard: sites, leads with status, notifications, Telegram, instruction QR codes, BondX upsell.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const { esc, api, qrModal, copy, modal } = window.BXUI;
  const STATUS = { new: 'جديد', called: 'اتصلت بيه', booked: 'اتحجز', cancelled: 'ملغي' };
  let sites = [], cur = null, leads = [];

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3500); }
  const fmtDate = ms => new Date(ms).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
  const mb = b => (b / 1048576).toFixed(1);

  async function load() {
    const me = await api('/api/auth/me');
    if (!me.user) { location.href = '/?login=1&next=/dashboard'; return; }
    $('#who').textContent = me.user.email;
    if (me.user.admin) $('#adminLink').classList.remove('hidden');
    sites = (await api('/api/sites')).sites;
    if (!sites.length) {
      $('#main').innerHTML = `<div class="card empty"><h1>لسه معندكش موقع</h1><p class="mute">ارفع فيديو عيادتك وخد موقعك في 5 دقايق.</p><a class="btn" href="/">ابدأ موقعك</a></div>`;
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
    $('#main').innerHTML = `
      ${sites.length > 1 ? `<div class="tabs">${sites.map(x => `<button type="button" data-site="${esc(x.slug)}" aria-selected="${x.slug === s.slug}">${esc(x.config.clinic.name || x.slug)}</button>`).join('')}</div>` : ''}
      <section class="card site-card">
        <div class="site-head"><h2>${esc(c.clinic.name)}</h2><span class="badge ${s.status}">${{ live: 'منشور', draft: 'مسودة', disabled: 'متوقف' }[s.status]}</span></div>
        <div class="link"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url.replace(/^https?:\/\//, ''))}</a><button class="ed-btn sm" type="button" data-copy>انسخ</button></div>
        <div class="row">
          <a class="btn" href="/edit/${esc(s.slug)}">عدّل الموقع</a>
          <a class="btn ghost" href="${esc(s.url)}" target="_blank" rel="noopener">افتح الموقع</a>
          <button class="btn ghost" type="button" data-qr-site>QR</button>
          <a class="btn ghost" href="https://wa.me/?text=${encodeURIComponent('شوف موقع عيادتنا: ' + s.url)}" target="_blank" rel="noopener">شارك على واتساب</a>
        </div>
        <div class="stats">
          <div><b>${s.visits}</b><span>زيارة</span></div>
          <div><b>${s.leads.total}</b><span>حجز</span></div>
          <div><b>${s.leads.fresh}</b><span>حجز جديد</span></div>
        </div>
        <div class="usage"><div class="row" style="justify-content:space-between"><span>المساحة</span><span class="ltr">${mb(s.usage.bytes)} / ${l.storageMB} MB</span></div><div class="bar"><i style="width:${pct}%"></i></div>
          ${pct >= 90 ? '<div class="row" style="margin-top:8px"><span>عايز مساحة أكتر؟ كلم BondX</span><button class="ed-btn sm" type="button" data-more>كلم BondX</button></div>' : ''}</div>
      </section>

      <section class="card">
        <h2 style="font-size:20px;margin-bottom:12px">الحجوزات</h2>
        ${leads.length ? `
        <div class="tbl-wrap leads"><table><thead><tr><th>الاسم</th><th>الموبايل</th><th>العلاج</th><th>أنسب وقت</th><th>ملاحظة</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody>
          ${leads.map(x => `<tr><td>${esc(x.name)}</td><td><a class="ltr" href="tel:${esc(x.phone)}">${esc(x.phone)}</a></td><td>${esc(x.interest)}</td><td>${esc(x.via)}</td><td>${esc(x.note)}</td><td>${fmtDate(x.created_at)}</td><td>${statusSel(x)}</td></tr>`).join('')}
        </tbody></table></div>
        <div class="lead-cards">${leads.map(x => `<div class="lead-card"><b>${esc(x.name)}</b><a class="ltr" href="tel:${esc(x.phone)}">${esc(x.phone)}</a><span class="mute">${esc(x.interest)} · ${esc(x.via)}</span>${x.note ? `<span>${esc(x.note)}</span>` : ''}<span class="mute" style="font-size:13px">${fmtDate(x.created_at)}</span>${statusSel(x)}</div>`).join('')}</div>`
        : '<p class="mute">لسه مفيش حجوزات. شارك رابط موقعك علشان تبدأ.</p>'}
      </section>

      <section class="card">
        <h2 style="font-size:20px;margin-bottom:6px">الإشعارات</h2>
        <div class="sw-row"><div><b>تليجرام</b><p class="mute" style="font-size:14px">${s.telegram.linked ? 'مربوط ✓' : s.telegram.available ? 'مش مربوط' : 'تليجرام لسه مش متاح، قريب.'}</p></div>
          <div class="row">${s.telegram.linked ? '<button class="ed-btn sm" type="button" data-tg-off>افصل</button>' : s.telegram.available ? '<button class="ed-btn sm" type="button" data-tg-on>اربط تليجرام</button>' : ''}
          <label class="switch"><input type="checkbox" data-n="telegram" ${s.notify.telegram !== false ? 'checked' : ''} aria-label="تليجرام"><i></i></label></div></div>
        <div class="sw-row"><div><b>الإيميل</b><p class="mute" style="font-size:14px">${s.email.available ? 'هيوصلك على ' + esc($('#who').textContent) : 'الإيميل مش متاح دلوقتي.'}</p></div>
          <label class="switch"><input type="checkbox" data-n="email" ${s.notify.email ? 'checked' : ''} ${s.email.available ? '' : 'disabled'} aria-label="الإيميل"><i></i></label></div>
        <div class="sw-row"><div><b>حجز جديد</b><p class="mute" style="font-size:14px">ابعتلي لما حد يحجز من الموقع.</p></div>
          <label class="switch"><input type="checkbox" data-n="lead" ${s.notify.events?.lead !== false ? 'checked' : ''} aria-label="حجز جديد"><i></i></label></div>
      </section>

      <section class="card">
        <h2 style="font-size:20px;margin-bottom:6px">تعليمات بعد الزيارة</h2>
        <p class="mute" style="margin-bottom:12px">${c.instructions.public ? 'ظاهرة في القايمة الجانبية للموقع.' : 'بالـ QR بس.'} اطبع الكارت أو ابعت الـ QR للمريض.</p>
        <div class="grid">${c.instructions.items.map(i => `<div class="card" style="background:var(--bg)"><b>${esc(i.title)}</b><div class="row" style="margin-top:10px"><button class="ed-btn sm" type="button" data-qr="${esc(i.id)}">QR</button><a class="ed-btn sm" href="${esc(s.url)}/q/${esc(i.id)}/card" target="_blank" rel="noopener">اطبع كارت</a></div></div>`).join('')}</div>
      </section>

      <section class="card upsell">
        <h2 style="font-size:22px">عايز عيادتك تكبر أكتر؟</h2>
        <p class="mute" style="margin:6px 0 14px">BondX بتعمل إعلانات، وسوشيال ميديا، وأنظمة حجز وإدارة للعيادات. سيب طلبك ونكلمك.</p>
        <button class="btn" type="button" data-upsell>كلموني</button>
      </section>`;
  }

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
    const t = e.target.closest('button,a'); if (!t) return;
    const d = t.dataset;
    try {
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

  $('#logout').addEventListener('click', async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => {}); location.href = '/'; });
  load().catch(err => { $('#main').innerHTML = `<p class="mute">${esc(err.message)}</p>`; });
})();
