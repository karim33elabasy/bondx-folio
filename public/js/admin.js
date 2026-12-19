// Admin panel: stats, sites (open, disable, limit overrides, delete), global limits and settings,
// BondX leads, templates (default video) and the Telegram bot (profile, channel, indexing, broadcasts).
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const { esc, api, modal } = window.BXUI;
  const LIMIT_NAMES = { instructions: 'التعليمات', beforeafter: 'حالات قبل وبعد', portfolio: 'صور الأعمال', videos: 'الفيديوهات', frames: 'فريمات الفيديو', videoSec: 'أقصى طول للفيديو (ثانية)', videoMB: 'أقصى حجم لملف الفيديو MB', photos: 'أقصى عدد صور بدل الفيديو', imageKB: 'حجم الصورة KB', storageMB: 'المساحة MB', pages: 'عدد الصفحات', sections: 'سكاشن حرة في الصفحة', items: 'عناصر في السكشن' };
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
          <td>${s.leads}</td><td>${s.visits}</td>
          <td><div class="ltr" style="font-size:13px">${mb(s.bytes)} / ${s.storageMB} MB</div><div class="mbar"><i style="width:${Math.min(100, s.bytes / 1048576 / (s.storageMB || 1) * 100)}%" class="${s.bytes / 1048576 >= s.storageMB * 0.9 ? 'full' : ''}"></i></div>
            <button class="ed-btn sm" type="button" data-space="${esc(s.slug)}" data-mb="${s.storageMB}" style="margin-top:4px">غيّر المساحة</button></td>
          <td>${fmt(s.created_at)}</td>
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

    async messages() {
      const { messages } = await api('/api/admin/contact');
      if (!messages.length) return '<p class="mute">لسه مفيش رسايل من bondxtech.net.</p>';
      const TOP = { site: 'موقع على Folio', more_sites: 'أكتر من موقع', services: 'إعلانات وسوشيال وأنظمة', other: 'حاجة تانية' };
      return `<div class="tbl-wrap"><table><thead><tr><th>الاسم</th><th>الموضوع</th><th>الموبايل</th><th>الإيميل</th><th>الرسالة</th><th>اللغة</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody>
        ${messages.map(x => `<tr><td>${esc(x.name)}</td><td>${TOP[x.topic] || esc(x.topic)}</td>
          <td>${x.phone ? `<a class="ltr" href="tel:${esc(x.phone)}">${esc(x.phone)}</a> <a class="ed-btn sm" href="https://wa.me/${esc(String(x.phone).replace(/[^\d]/g, '').replace(/^0/, '20'))}" target="_blank" rel="noopener">واتساب</a>` : ''}</td>
          <td>${x.email ? `<a class="ltr" href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ''}</td><td style="white-space:pre-wrap;max-width:320px">${esc(x.message || '')}</td><td>${x.lang === 'en' ? 'EN' : 'ع'}</td><td>${fmt(x.created_at)}</td>
          <td><select class="in" data-cm="${esc(x.id)}">${[['new', 'جديد'], ['done', 'اترد عليه']].map(([k, v]) => `<option value="${k}" ${x.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td></tr>`).join('')}
      </tbody></table></div>`;
    },

    async settings() {
      const s = await api('/api/admin/settings');
      const c = s.contact || {};
      return `<form class="card" id="siteForm" style="display:grid;gap:14px"><h2 style="font-size:20px">الحسابات وموقع <span dir="ltr">bondxtech.net</span></h2>
        <div class="form-grid">
          <label>عدد المواقع لكل حساب<input class="in" type="number" min="1" max="50" name="sitesPerUser" value="${s.sitesPerUser}"></label>
          <label>واتساب BondX (بكود الدولة، مثلًا 2010…)<input class="in ltr" name="whatsapp" inputmode="tel" value="${esc(c.whatsapp || '')}"></label>
          <label>إيميل BondX<input class="in ltr" type="email" name="email" value="${esc(c.email || '')}"></label>
          <label>يوزر تليجرام للتواصل (من غير @)<input class="in ltr" name="telegram" value="${esc(c.telegram || '')}"></label>
        </div>
        <p class="mute">الحسابات اللي وصلت للحد بيظهرلها "كلمنا". التواصل ده بيظهر في قسم "كلمنا" في bondxtech.net، والفاضي مش بيظهر.</p>
        <div class="row"><button class="btn sm" type="submit">احفظ</button></div></form>
      <form class="card" id="limForm" style="display:grid;gap:14px"><h2 style="font-size:20px">الحدود لكل المواقع</h2>
        <div class="form-grid">${Object.keys(s.defaults).map(k => `<label>${LIMIT_NAMES[k] || k}<input class="in" type="number" min="0" name="${k}" value="${s.limits[k]}"></label>`).join('')}</div>
        <div class="row"><button class="btn sm" type="submit">احفظ الحدود</button><button class="ed-btn sm" type="button" id="limReset">رجّع الافتراضي</button></div></form>
      <div class="card" style="display:grid;gap:12px"><h2 style="font-size:20px">فيديو bondxtech.net (البرومو)</h2>
        <p class="mute">بيظهر في أول bondxtech.net شغال لوحده من غير صوت، وفي صفحة البداية في التطبيق. لحد ما ترفعه، الصفحة بتعرض أنيميشن بداله.</p>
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
      const s = await api('/api/admin/tg');
      if (!s.configured) return '<div class="card"><p class="mute">لسه مفيش TG_BOT_TOKEN. ضيفه بـ wrangler secret put TG_BOT_TOKEN.</p></div>';
      const whOk = s.webhook.url && s.webhook.updates.includes('channel_post');
      const ch = s.channel || {};
      setTimeout(loadChannel, 0); setTimeout(loadBroadcasts, 0);
      return `<div class="stats">
          <div><b>${s.users}</b><span>مستخدم للبوت</span></div><div><b>${s.doctors}</b><span>دكتور مربوط</span></div>
          <div><b>${s.posts?.n ?? 0}</b><span>محاضرة متفهرسة</span></div><div><b>${s.admins}</b><span>شات أدمن</span></div>
        </div>
        <div class="card" style="display:grid;gap:12px"><h2 style="font-size:20px">البوت ${s.bot ? `<a class="ltr" href="https://t.me/${esc(s.bot.username)}" target="_blank" rel="noopener">@${esc(s.bot.username)}</a>` : ''}</h2>
          ${s.error ? `<p style="color:#FF6B7D">${esc(s.error)}</p>` : ''}
          <p class="mute">الـ webhook: <b>${whOk ? 'شغال ✓' : 'محتاج يتظبط'}</b>${s.webhook.pending ? ` · مستني ${s.webhook.pending}` : ''}${s.webhook.lastError ? ` · آخر غلطة: <span class="ltr">${esc(s.webhook.lastError)}</span>` : ''}</p>
          <div class="row"><button class="btn sm" type="button" id="tgSetup">${whOk ? 'اظبط الـ webhook تاني' : 'اظبط الـ webhook'}</button>
            <button class="ed-btn sm" type="button" id="tgAdminLink">اربط شاتي كأدمن</button>
            ${s.admins ? '<button class="ed-btn sm" type="button" id="tgAdminsClear">افصل شاتات الأدمن</button>' : ''}</div>
          <p class="mute" id="tgOut"></p></div>

        <form class="card" id="tgBotForm" style="display:grid;gap:12px"><h2 style="font-size:20px">بروفايل البوت</h2>
          <label>الاسم<input class="in" name="name" maxlength="64" value="${esc(s.profile.name)}"></label>
          <label>وصف قصير (بيظهر في البروفايل)<input class="in" name="short" maxlength="120" value="${esc(s.profile.short)}"></label>
          <label>الوصف (بيظهر قبل ما حد يدوس Start)<textarea class="in" name="description" maxlength="512" rows="3">${esc(s.profile.description)}</textarea></label>
          <label>رسالة الترحيب (اكتب {name} مكان اسم الشخص)<textarea class="in" name="welcome" maxlength="2000" rows="7">${esc(s.welcome)}</textarea></label>
          <label class="row" style="gap:6px"><input type="checkbox" name="protect" ${s.protect ? 'checked' : ''}> امنع الناس يعملوا forward أو يحفظوا المحاضرات اللي البوت بيبعتها</label>
          <div class="row"><button class="btn sm" type="submit">احفظ</button><button class="ed-btn sm" type="button" id="tgBotPhoto">غيّر صورة البوت</button>
            <button class="ed-btn sm" type="button" id="tgWelcomeReset">رجّع رسالة الترحيب الأصلية</button></div>
          <p class="mute">الأوامر: ${s.profile.commands.map(c => `<span class="ltr">/${esc(c.command)}</span>`).join(' · ') || 'هتتظبط مع الحفظ'}</p></form>

        <div class="card" style="display:grid;gap:12px" id="tgChannel"><h2 style="font-size:20px">القناة <span class="mute">${esc(ch.title || ch.username || '')}</span></h2><p class="mute">بنحمّل…</p></div>

        <form class="card" id="tgBackfill" style="display:grid;gap:12px"><h2 style="font-size:20px">فهرسة المحاضرات القديمة</h2>
          <p class="mute">أي منشور جديد في القناة بيتضاف للبحث لوحده. القديم محتاج يتسحب مرة واحدة: اكتب رقم آخر منشور (آخر رقم في رابط المنشور، مثلًا …/<b>950</b>) واضغط ابدأ. البوت هيعمل forward لكل منشور لشات الأدمن ويمسحه على طول. لازم تربط شاتك كأدمن الأول.</p>
          <div class="form-grid"><label>من منشور رقم<input class="in" type="number" min="1" name="from" value="1"></label><label>لحد منشور رقم<input class="in" type="number" min="1" name="to" value="${s.posts?.last || ''}" placeholder="مثلًا 950"></label></div>
          <div class="row"><button class="btn sm" type="submit">ابدأ الفهرسة</button><button class="ed-btn sm hidden" type="button" id="tgBfStop">وقّف</button></div>
          <div class="pbar hidden" id="tgBfBar"><i></i></div><p class="mute" id="tgBfMsg"></p>
          <p class="mute">طريقة تانية: اعمل forward لأي منشور من القناة للبوت من شات الأدمن وهيتضاف.</p></form>

        <form class="card" id="tgBroadcast" style="display:grid;gap:12px"><h2 style="font-size:20px">رسالة جماعية</h2>
          <div class="row" role="radiogroup">
            <label class="row" style="gap:6px"><input type="radio" name="target" value="users" checked> كل مستخدمين البوت (${s.users})</label>
            <label class="row" style="gap:6px"><input type="radio" name="target" value="doctors"> الدكاترة المربوطين (${s.doctors})</label>
            <label class="row" style="gap:6px"><input type="radio" name="target" value="channel"> انشر في القناة</label>
          </div>
          <label>الرسالة<textarea class="in" name="text" rows="6" maxlength="4000" required></textarea></label>
          <label class="row" style="gap:6px"><input type="checkbox" name="html"> فيها تنسيق HTML (زي &lt;b&gt;عريض&lt;/b&gt;)</label>
          <div class="form-grid"><label>زرار تحت الرسالة (اختياري)<input class="in" name="btext" maxlength="40" placeholder="مثلًا: افتح المحاضرة"></label><label>رابط الزرار<input class="in ltr" name="burl" placeholder="https://"></label></div>
          <div class="row"><button class="btn sm" type="submit">ابعت</button><button class="ed-btn sm" type="button" id="tgBcTest">جرّبها عليا الأول</button></div>
          <div class="pbar hidden" id="tgBcBar"><i></i></div><p class="mute" id="tgBcMsg"></p>
          <div id="tgBcList"></div></form>`;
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
  api('/api/auth/me').then(r => window.BXUI.accountMenu($('#acct'), r.user)).catch(() => {});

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
      if (d.space) {
        const v = prompt(`المساحة المخصصة لـ ${d.space} بالـ MB (فاضي = الحد العام):`, d.mb);
        if (v === null) return;
        const cur = JSON.parse(document.querySelector(`[data-limits="${d.space}"]`)?.dataset.cur || '{}');
        if (v.trim() === '') delete cur.storageMB; else if (Number(v) >= 0) cur.storageMB = Number(v); else return toast('اكتب رقم صح');
        await api(`/api/admin/sites/${d.space}`, { method: 'PATCH', body: { limits: cur } });
        toast('اتحفظ ✓'); return show('sites');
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
        const r = await api('/api/admin/tg/webhook', { method: 'POST' });
        toast(r.ok ? 'الـ webhook اتظبط ✓' : 'في مشكلة: ' + JSON.stringify(r.detail));
        if (r.ok) return show('telegram');
      }
      if (t.id === 'tgAdminLink') {
        const r = await api('/api/admin/tg/admin-link', { method: 'POST' });
        $('#tgOut').innerHTML = `افتح الرابط ده من تليجرام بتاعك واضغط Start (شغال 30 دقيقة): <a class="ltr" href="${esc(r.link)}" target="_blank" rel="noopener">${esc(r.link)}</a>`;
        window.open(r.link, '_blank', 'noopener');
      }
      if (t.id === 'tgAdminsClear') { if (!confirm('تفصل كل شاتات الأدمن؟')) return; await api('/api/admin/tg/admins', { method: 'DELETE' }); return show('telegram'); }
      if (t.id === 'tgWelcomeReset') { await api('/api/admin/tg/bot', { method: 'PUT', body: { welcome: '' } }); toast('رجعت ✓'); return show('telegram'); }
      if (t.id === 'tgBotPhoto' || t.id === 'tgChPhoto') {
        const f = await pickFile('image/jpeg,image/png'); if (!f) return;
        const img = await squareJpeg(f);
        const r = await api(t.id === 'tgBotPhoto' ? '/api/admin/tg/bot/photo' : '/api/admin/tg/channel/photo', { method: 'POST', raw: img, type: 'image/jpeg' });
        toast(r.ok ? 'الصورة اتغيرت ✓' : (r.message || 'مقدرتش أغيرها'));
        if (r.ok && t.id === 'tgChPhoto') loadChannel();
      }
      if (t.id === 'tgChUser') {
        const un = prompt('يوزرنيم القناة (من غير @)، أو الـ ID بتاعها لو برايفت (بيبدأ بـ -100):', $('#tgChannel').dataset.user || '');
        if (!un) return;
        await api('/api/admin/tg/channel', { method: 'PUT', body: { username: un } });
        toast('اتغيرت ✓'); return show('telegram');
      }
      if (t.id === 'tgBfStop') bfStop = true;
      if (t.id === 'tgBcTest') {
        const body = bcBody(); if (!body) return;
        const r = await api('/api/admin/tg/broadcasts', { method: 'POST', body: { ...body, target: 'test' } });
        toast(r.ok ? 'وصلتلك على تليجرام ✓' : (r.message || 'في مشكلة'));
      }
    } catch (err) { toast(err.message); }
  });

  document.addEventListener('submit', async e => {
    if (e.target.id === 'tgBotForm') {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target));
      fd.protect = !!fd.protect;
      try { const r = await api('/api/admin/tg/bot', { method: 'PUT', body: fd }); toast(r.ok ? 'اتحفظ ✓' : (r.message || 'في مشكلة')); } catch (err) { toast(err.message); }
      return;
    }
    if (e.target.id === 'tgChForm') {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target));
      try { const r = await api('/api/admin/tg/channel', { method: 'PUT', body: fd }); toast(r.ok ? 'اتحفظ ✓' : (r.message || 'في مشكلة')); } catch (err) { toast(err.message); }
      return;
    }
    if (e.target.id === 'tgBackfill') { e.preventDefault(); return runBackfill(e.target); }
    if (e.target.id === 'tgBroadcast') { e.preventDefault(); return runBroadcast(); }
    if (e.target.id === 'siteForm') {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target));
      try {
        await api('/api/admin/settings', { method: 'PUT', body: { sitesPerUser: Number(fd.sitesPerUser), contact: { whatsapp: fd.whatsapp, email: fd.email, telegram: fd.telegram } } });
        toast('اتحفظ ✓');
      } catch (err) { toast(err.message); }
      return;
    }
    if (e.target.id !== 'limForm') return;
    e.preventDefault();
    const limits = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, Number(v)]));
    try { await api('/api/admin/settings', { method: 'PUT', body: { limits } }); toast('اتحفظ ✓'); } catch (err) { toast(err.message); }
  });

  document.addEventListener('change', async e => {
    if (e.target.dataset.cm) {
      try { await api(`/api/admin/contact/${e.target.dataset.cm}`, { method: 'PATCH', body: { status: e.target.value } }); toast('اتحدث ✓'); } catch (err) { toast(err.message); }
      return;
    }
    if (!e.target.dataset.bl) return;
    try { await api(`/api/admin/bondx-leads/${e.target.dataset.bl}`, { method: 'PATCH', body: { status: e.target.value } }); toast('اتحدث ✓'); } catch (err) { toast(err.message); }
  });

  // ---------- Telegram helpers ----------
  async function loadChannel() {
    const box = $('#tgChannel'); if (!box) return;
    try {
      const r = await api('/api/admin/tg/channel');
      if (!r.ok) {
        box.innerHTML = `<h2 style="font-size:20px">القناة</h2><p style="color:#FF6B7D">${esc(r.message || 'مش قادر أوصل للقناة')}</p><p class="mute">اتأكد إن البوت أدمن في القناة.</p><div class="row"><button class="ed-btn sm" type="button" id="tgChUser">غيّر القناة</button></div>`;
        return;
      }
      const c = r.channel, rt = r.rights || {};
      box.dataset.user = c.username || c.id || '';
      const yes = (v, t) => `<span class="badge ${v ? 'live' : 'disabled'}">${v ? '✓' : '✕'} ${t}</span>`;
      box.innerHTML = `<div class="row" style="align-items:center;gap:14px">
          ${c.hasPhoto ? `<img src="/api/admin/tg/channel/photo?t=${Date.now()}" alt="" width="64" height="64" style="border-radius:50%;object-fit:cover">` : ''}
          <div><h2 style="font-size:20px">${esc(c.title)}</h2><p class="mute">${c.username ? `<span class="ltr">@${esc(c.username)}</span> · عامة` : `برايفت 🔒 · <span class="ltr">${esc(c.id)}</span>`}${c.members != null ? ` · ${c.members} مشترك` : ''}</p></div></div>
        <p>${yes(rt.post, 'ينشر')} ${yes(rt.edit, 'يعدّل')} ${yes(rt.info, 'يغيّر الاسم والصورة')}</p>
        <form id="tgChForm" style="display:grid;gap:12px">
          <label>اسم القناة<input class="in" name="title" maxlength="128" value="${esc(c.title)}" ${rt.info ? '' : 'disabled'}></label>
          <label>الوصف<textarea class="in" name="description" maxlength="255" rows="3" ${rt.info ? '' : 'disabled'}>${esc(c.description)}</textarea></label>
          <div class="row"><button class="btn sm" type="submit" ${rt.info ? '' : 'disabled'}>احفظ</button><button class="ed-btn sm" type="button" id="tgChPhoto" ${rt.info ? '' : 'disabled'}>غيّر صورة القناة</button>
            <button class="ed-btn sm" type="button" id="tgChUser">غيّر القناة</button></div>
          ${rt.info ? '' : '<p class="mute">علشان تغيّر الاسم والصورة من هنا، ادي البوت صلاحية "Change channel info" في القناة.</p>'}
        </form>`;
    } catch (err) { box.innerHTML = `<p class="mute">${esc(err.message)}</p>`; }
  }

  /** Center-crops to a square JPEG (Telegram wants square profile photos). */
  async function squareJpeg(file) {
    const bmp = await createImageBitmap(file);
    const s = Math.min(bmp.width, bmp.height), out = Math.min(1024, s);
    const c = document.createElement('canvas'); c.width = c.height = out;
    c.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, out, out);
    return new Promise(res => c.toBlob(res, 'image/jpeg', 0.9));
  }

  let bfStop = false;
  async function runBackfill(form) {
    const fd = new FormData(form);
    let from = Number(fd.get('from')) || 1; const to = Number(fd.get('to'));
    if (!to || to < from) return toast('اكتب رقم آخر منشور.');
    const bar = $('#tgBfBar'), msg = $('#tgBfMsg'), stop = $('#tgBfStop'), start = from;
    bfStop = false; bar.classList.remove('hidden'); stop.classList.remove('hidden');
    let total = 0;
    try {
      while (from <= to && !bfStop) {
        const r = await api('/api/admin/tg/backfill', { method: 'POST', body: { from, to } });
        if (!r.ok) { msg.textContent = r.message; break; }
        total += r.indexed; from = r.next;
        bar.firstElementChild.style.width = Math.round((from - start) / (to - start + 1) * 100) + '%';
        msg.textContent = `وصلنا لمنشور ${Math.min(from, to)} من ${to} · اتضاف ${total}`;
        form.from.value = from;
        if (r.wait) { msg.textContent += ` · تليجرام طالب نستنى ${r.wait} ثانية`; await new Promise(res => setTimeout(res, r.wait * 1000 + 300)); }
        if (r.done) break;
      }
      if (from > to) { msg.textContent = `خلصنا ✓ اتضاف ${total} محاضرة للبحث.`; toast('الفهرسة خلصت ✓'); }
    } catch (err) { msg.textContent = err.message; }
    stop.classList.add('hidden');
  }

  function bcBody() {
    const f = $('#tgBroadcast'), fd = new FormData(f);
    const text = String(fd.get('text') || '').trim();
    if (!text) { toast('اكتب الرسالة الأول.'); return null; }
    const btext = String(fd.get('btext') || '').trim(), burl = String(fd.get('burl') || '').trim();
    return { text, html: !!fd.get('html'), button: btext && burl ? { text: btext, url: burl } : null, target: fd.get('target') };
  }
  const TARGETS = { users: 'كل مستخدمين البوت', doctors: 'الدكاترة', channel: 'القناة' };
  async function runBroadcast() {
    const body = bcBody(); if (!body) return;
    if (!confirm(`هتبعت الرسالة دي لـ ${TARGETS[body.target]}. متأكد؟`)) return;
    const bar = $('#tgBcBar'), msg = $('#tgBcMsg');
    try {
      let r = await api('/api/admin/tg/broadcasts', { method: 'POST', body });
      if (!r.ok) return toast(r.message || 'في مشكلة');
      if (body.target === 'channel') { msg.innerHTML = `اتنشرت ✓ <a class="ltr" href="${esc(r.link)}" target="_blank" rel="noopener">${esc(r.link)}</a>`; return; }
      bar.classList.remove('hidden');
      const id = r.id;
      for (;;) {
        r = await api(`/api/admin/tg/broadcasts/${id}/step`, { method: 'POST' });
        bar.firstElementChild.style.width = (r.total ? Math.round((r.sent + r.failed) / r.total * 100) : 100) + '%';
        msg.textContent = `اتبعتت لـ ${r.sent} من ${r.total}${r.failed ? ` · ${r.failed} موصلتش` : ''}`;
        if (r.wait) await new Promise(res => setTimeout(res, r.wait * 1000 + 300));
        if (r.done) break;
      }
      toast('الرسالة اتبعتت ✓'); $('#tgBroadcast').text.value = ''; loadBroadcasts();
    } catch (err) { toast(err.message); }
  }
  async function loadBroadcasts() {
    const box = $('#tgBcList'); if (!box) return;
    try {
      const { broadcasts } = await api('/api/admin/tg/broadcasts');
      box.innerHTML = broadcasts.length ? `<h3 style="font-size:16px;margin-top:6px">اللي اتبعت قبل كده</h3><div class="tbl-wrap"><table><tbody>${broadcasts.map(b => `<tr><td>${fmt(b.created_at)}</td><td>${TARGETS[b.target] || b.target}</td><td>${esc(b.text)}</td><td>${b.sent}/${b.total}${b.failed ? ` · ✕${b.failed}` : ''}${b.done ? '' : ' · وقفت في النص'}</td></tr>`).join('')}</tbody></table></div>` : '';
    } catch { /* ignore */ }
  }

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
