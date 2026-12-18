// Admin panel: stats, sites (open, disable, limit overrides, delete), global limits and settings,
// BondX leads, templates (default video) and the Telegram webhook.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const { esc, api, modal } = window.BXUI;
  const LIMIT_NAMES = { instructions: 'التعليمات', beforeafter: 'حالات قبل وبعد', portfolio: 'صور الأعمال', videos: 'الفيديوهات', frames: 'فريمات الفيديو', imageKB: 'حجم الصورة KB', storageMB: 'المساحة MB' };
  let tab = 'stats';
  const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3500); };
  const fmt = ms => ms ? new Date(ms).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) : '';
  const mb = b => (b / 1048576).toFixed(1);

  const views = {
    async stats() {
      const s = await api('/api/admin/stats');
      return `<div class="stats">
        <div><b>${s.sites}</b><span>موقع</span></div><div><b>${s.live}</b><span>منشور</span></div><div><b>${s.users}</b><span>مستخدم</span></div>
        <div><b>${s.leads}</b><span>حجز</span></div><div><b>${s.leads30}</b><span>حجز آخر 30 يوم</span></div>
        <div><b>${s.visits}</b><span>زيارة</span></div><div><b>${s.visits30}</b><span>زيارة آخر 30 يوم</span></div>
        <div><b>${s.bondxLeads}</b><span>طلبات BondX جديدة</span></div><div><b class="ltr">${mb(s.storageBytes)} MB</b><span>المساحة المستخدمة</span></div>
      </div>
      <div class="card"><p class="mute">التخزين: <b>${s.store === 'r2' ? 'R2' : 'KV'}</b> · المواقع على: <b>${s.siteMode === 'host' ? 'subdomain' : '/s/slug'}</b> · تليجرام: <b>${s.telegram ? 'متظبط' : 'مش متظبط'}</b> · الإيميل: <b>${s.email ? 'شغال' : 'مقفول'}</b></p></div>`;
    },

    async sites() {
      const { sites } = await api('/api/admin/sites');
      if (!sites.length) return '<p class="mute">لسه مفيش مواقع.</p>';
      return `<div class="tbl-wrap"><table><thead><tr><th>العيادة</th><th>الرابط</th><th>صاحبها</th><th>الحالة</th><th>حجوزات</th><th>زيارات</th><th>المساحة</th><th>اتعمل</th><th></th></tr></thead><tbody>
        ${sites.map(s => `<tr>
          <td>${esc(s.name)}<br><span class="mute ltr">${esc(s.phone)}</span></td>
          <td><a class="ltr" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.slug)}</a></td>
          <td class="ltr">${esc(s.email)}</td>
          <td><span class="badge ${s.status}">${s.status}</span>${s.tg ? ' <span class="badge">TG</span>' : ''}${s.limits ? ' <span class="badge">حدود خاصة</span>' : ''}</td>
          <td>${s.leads}</td><td>${s.visits}</td><td class="ltr">${mb(s.bytes)} MB</td><td>${fmt(s.created_at)}</td>
          <td><div class="row" style="flex-wrap:nowrap">
            <a class="ed-btn sm" href="/edit/${esc(s.slug)}">عدّل</a>
            <button class="ed-btn sm" type="button" data-toggle="${esc(s.slug)}" data-status="${s.status}">${s.status === 'disabled' ? 'شغّل' : 'وقّف'}</button>
            <button class="ed-btn sm" type="button" data-limits="${esc(s.slug)}" data-cur='${esc(JSON.stringify(s.limits || {}))}'>الحدود</button>
            <button class="ed-btn sm" type="button" data-del="${esc(s.slug)}" style="color:#FF6B7D">امسح</button>
          </div></td></tr>`).join('')}
      </tbody></table></div>`;
    },

    async leads() {
      const { leads } = await api('/api/admin/bondx-leads');
      if (!leads.length) return '<p class="mute">مفيش طلبات لسه.</p>';
      return `<div class="tbl-wrap"><table><thead><tr><th>النوع</th><th>الموقع</th><th>الإيميل</th><th>التليفون</th><th>ملاحظة</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody>
        ${leads.map(l => `<tr><td>${l.kind === 'space' ? 'مساحة أكتر' : 'خدمات BondX'}</td><td class="ltr">${esc(l.slug || '')}</td><td class="ltr">${esc(l.email)}</td>
          <td><a class="ltr" href="tel:${esc(l.phone)}">${esc(l.phone)}</a></td><td>${esc(l.note)}</td><td>${fmt(l.created_at)}</td>
          <td><select class="in" data-bl="${esc(l.id)}">${[['new', 'جديد'], ['contacted', 'اتكلمنا'], ['done', 'خلص']].map(([k, v]) => `<option value="${k}" ${l.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td></tr>`).join('')}
      </tbody></table></div>`;
    },

    async settings() {
      const s = await api('/api/admin/settings');
      return `<form class="card" id="limForm" style="display:grid;gap:14px"><h2 style="font-size:20px">الحدود لكل المواقع</h2>
        <div class="form-grid">${Object.keys(s.defaults).map(k => `<label>${LIMIT_NAMES[k] || k}<input class="in" type="number" min="0" name="${k}" value="${s.limits[k]}"></label>`).join('')}</div>
        <div class="row"><button class="btn sm" type="submit">احفظ الحدود</button><button class="ed-btn sm" type="button" id="limReset">رجّع الافتراضي</button></div></form>
      <div class="card" style="display:grid;gap:12px"><h2 style="font-size:20px">فيديو البرومو في الصفحة الرئيسية</h2>
        <p class="mute">${s.promo ? `الحالي: <a class="ltr" href="${esc(s.promo)}" target="_blank" rel="noopener">${esc(s.promo)}</a>` : 'لسه مفيش، شغال بخلفية متحركة.'}</p>
        <div class="row"><button class="btn sm" type="button" id="promoUp">ارفع فيديو MP4 (لحد 24MB)</button>${s.promo ? '<button class="ed-btn sm" type="button" id="promoDel">شيله</button>' : ''}</div>
        <div class="pbar hidden" id="promoBar"><i></i></div></div>`;
    },

    async templates() {
      const { templates } = await api('/api/admin/templates');
      return templates.map(t => `<div class="card" style="display:grid;gap:12px">
        <div class="site-head"><h2 style="font-size:20px">${esc(t.name)} <span class="mute ltr">(${esc(t.id)})</span></h2><span class="badge ${t.active ? 'live' : 'disabled'}">${t.active ? 'شغال' : 'مقفول'}</span></div>
        <p class="mute">الفيديو الافتراضي: ${t.video ? `${t.video.count} فريم، ${Number(t.video.dur).toFixed(1)} ثانية` : 'مفيش، شغال بخلفية متحركة.'}</p>
        <div class="row"><button class="btn sm" type="button" data-tvid="${esc(t.id)}">${t.video ? 'غيّر الفيديو' : 'ارفع فيديو'}</button>
          ${t.video ? `<button class="ed-btn sm" type="button" data-tvdel="${esc(t.id)}">شيل الفيديو</button>` : ''}
          <a class="ed-btn sm" href="/edit?new=${esc(t.id)}" target="_blank" rel="noopener">جرّبه</a></div>
        <div class="pbar hidden" data-tbar="${esc(t.id)}"><i></i></div><p class="mute" data-tmsg="${esc(t.id)}"></p></div>`).join('');
    },

    async telegram() {
      const s = await api('/api/admin/telegram');
      return `<div class="card" style="display:grid;gap:12px"><h2 style="font-size:20px">بوت تليجرام</h2>
        ${s.configured ? `<p>البوت: <b class="ltr">@${esc(s.bot || '?')}</b></p><p class="mute ltr">webhook: ${esc(s.webhook || 'not set')} · pending: ${s.pending}${s.lastError ? ' · last error: ' + esc(s.lastError) : ''}</p>`
        : '<p class="mute">لسه مفيش TG_BOT_TOKEN. ضيفه بـ wrangler secret put TG_BOT_TOKEN وبعدين اضغط الزرار.</p>'}
        <div class="row"><button class="btn sm" type="button" id="tgSetup" ${s.configured ? '' : 'disabled'}>اظبط الـ webhook</button></div><pre class="mute ltr" id="tgOut" style="white-space:pre-wrap;font-size:12px"></pre></div>`;
    },
  };

  async function show(t) {
    tab = t;
    document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    $('#pane').innerHTML = '<p class="mute">بنحمّل…</p>';
    try { $('#pane').innerHTML = `<div style="display:grid;gap:16px">${await views[t]()}</div>`; }
    catch (err) { $('#pane').innerHTML = `<p class="mute">${esc(err.message)}</p>`; }
  }
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); });

  const pickFile = accept => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => res(i.files[0]); i.click(); });

  document.addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t) return;
    const d = t.dataset;
    try {
      if (d.toggle) {
        await api(`/api/admin/sites/${d.toggle}`, { method: 'PATCH', body: { status: d.status === 'disabled' ? 'live' : 'disabled' } });
        toast('اتحدث ✓'); return show('sites');
      }
      if (d.del) {
        const typed = prompt(`علشان تمسح الموقع وكل الحجوزات والملفات، اكتب اسمه: ${d.del}`);
        if (typed !== d.del) return;
        await api(`/api/admin/sites/${d.del}`, { method: 'DELETE' });
        toast('اتمسح'); return show('sites');
      }
      if (d.limits) {
        const curL = JSON.parse(d.cur || '{}');
        const m = modal(`<h2>حدود ${esc(d.limits)}</h2><p>سيب الخانة فاضية علشان ياخد الحد العام.</p>
          <form id="lf" style="display:grid;gap:12px"><div class="form-grid">${Object.keys(LIMIT_NAMES).map(k => `<label>${LIMIT_NAMES[k]}<input class="in" type="number" min="0" name="${k}" value="${curL[k] ?? ''}"></label>`).join('')}</div>
          <button class="btn sm" type="submit">احفظ</button></form>`);
        m.el.querySelector('#lf').addEventListener('submit', async ev => {
          ev.preventDefault();
          const limits = Object.fromEntries([...new FormData(ev.target)].filter(([, v]) => v !== ''));
          await api(`/api/admin/sites/${d.limits}`, { method: 'PATCH', body: { limits } });
          m.close(); toast('اتحفظ ✓'); show('sites');
        });
      }
      if (t.id === 'limReset') { await api('/api/admin/settings', { method: 'PUT', body: { limits: {} } }); toast('رجعت للافتراضي'); return show('settings'); }
      if (t.id === 'promoDel') { await api('/api/admin/settings', { method: 'PUT', body: { promo: null } }); return show('settings'); }
      if (t.id === 'promoUp') {
        const f = await pickFile('video/mp4,video/webm'); if (!f) return;
        if (f.size > 24 * 1024 * 1024) return toast('الفيديو أكبر من 24MB، صغّره الأول.');
        $('#promoBar').classList.remove('hidden'); $('#promoBar i').style.width = '30%';
        const r = await api('/api/admin/media?kind=promo', { method: 'POST', raw: f, type: f.type });
        $('#promoBar i').style.width = '100%';
        await api('/api/admin/settings', { method: 'PUT', body: { promo: r.url } });
        toast('اترفع ✓'); return show('settings');
      }
      if (d.tvid) return uploadTemplateVideo(d.tvid);
      if (d.tvdel) { await api(`/api/admin/templates/${d.tvdel}`, { method: 'PUT', body: { video: null } }); return show('templates'); }
      if (t.id === 'tgSetup') {
        const r = await api('/api/admin/telegram', { method: 'POST' });
        $('#tgOut').textContent = JSON.stringify(r, null, 2);
        toast(r.ok ? 'الـ webhook اتظبط ✓' : 'في مشكلة، شوف التفاصيل');
      }
    } catch (err) { toast(err.message); }
  });

  document.addEventListener('submit', async e => {
    if (e.target.id !== 'limForm') return;
    e.preventDefault();
    const limits = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, Number(v)]));
    try { await api('/api/admin/settings', { method: 'PUT', body: { limits } }); toast('اتحفظ ✓'); } catch (err) { toast(err.message); }
  });

  document.addEventListener('change', async e => {
    if (!e.target.dataset.bl) return;
    try { await api(`/api/admin/bondx-leads/${e.target.dataset.bl}`, { method: 'PATCH', body: { status: e.target.value } }); toast('اتحدث ✓'); } catch (err) { toast(err.message); }
  });

  async function uploadTemplateVideo(id) {
    const f = await pickFile('video/*'); if (!f) return;
    const bar = document.querySelector(`[data-tbar="${id}"]`), msg = document.querySelector(`[data-tmsg="${id}"]`);
    bar.classList.remove('hidden');
    try {
      const out = await window.BXEncode(f, { frames: 240, onProgress: (p, i, n) => { bar.firstElementChild.style.width = Math.round(p * 60) + '%'; msg.textContent = `فريم ${i} من ${n}`; } });
      const grp = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
      const segments = [];
      for (let i = 0; i < out.segments.length; i++) {
        const s = out.segments[i];
        const r = await api(`/api/admin/media?kind=video&template=${encodeURIComponent(id)}&grp=${grp}&n=${i}`, { method: 'POST', raw: s.blob, type: 'application/octet-stream' });
        segments.push({ url: r.url, from: s.from, count: s.count });
        bar.firstElementChild.style.width = Math.round(60 + (i + 1) / out.segments.length * 40) + '%';
        msg.textContent = `بنرفع ${i + 1} من ${out.segments.length}`;
      }
      await api(`/api/admin/templates/${id}`, { method: 'PUT', body: { video: { w: out.w, h: out.h, dur: out.dur, count: out.count, segments } } });
      toast('الفيديو الافتراضي اتحدث ✓'); show('templates');
    } catch (err) { msg.textContent = err.message === 'not_video' ? 'الملف ده مش فيديو.' : err.message; }
  }

  show('stats');
})();
