// The editor: the live site stays on screen, a panel (bottom sheet on phones) edits the config.
// Drafts and local files live in IndexedDB until the doctor signs in and publishes.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const { esc, api, ApiError, modal, qrModal, compressImage, dominantColor, copy } = window.BXUI;
  const BX = window.BX;
  const DB = window.BXStore;
  const ico = BX.ico;

  const params = new URLSearchParams(location.search);
  const editSlug = (location.pathname.match(/^\/edit\/([a-z0-9-]+)/) || [])[1] || null;
  const DRAFT_KEY = editSlug ? `draft:${editSlug}` : 'draft:new';

  let info = null;        // /api/public
  let me = null;          // signed-in user
  let methods = { google: true, email: false };
  let site = null;        // server summary for an existing site
  let cfg = null;         // the config being edited
  let files = {};         // local id -> Blob (not uploaded yet)
  let uploaded = {};      // local id -> /m/ url (uploaded during a publish that did not finish)
  let videoGrp = null;
  let tab = 'data';
  let saveT = 0;
  const urls = new Map(); // local id -> object URL

  const SECTION_NAMES = {
    hero: 'العرض الرئيسي', about: 'عن الدكتور والفريق', services: 'الخدمات والأسعار', beforeafter: 'قبل وبعد',
    portfolio: 'معرض الأعمال', testimonials: 'آراء المرضى', faq: 'الأسئلة الشائعة', hours: 'المواعيد والخريطة', booking: 'فورم الحجز',
  };
  const QUALITIES = [[150, 'سريع', 'الأخف'], [240, 'المقترح', 'جودة حلوة'], [360, 'أعلى جودة', 'أبطأ']];
  const SPEEDS = [[45, 'بطيء'], [30, 'عادي'], [20, 'سريع']];
  const SMOOTH = [[3, 'سريعة'], [6, 'ناعمة'], [8, 'ناعمة جدًا']];
  const FITS = [['auto', 'تلقائي'], ['fill', 'ملء الشاشة'], ['whole', 'الفيديو كامل']];

  // ---------- media references ----------
  const newLocalId = () => 'l' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  BX.media = u => {
    if (!u) return '';
    if (u.startsWith('local:')) {
      const id = u.slice(6);
      if (uploaded[id]) return uploaded[id];
      if (!files[id]) return '';
      if (!urls.has(id)) urls.set(id, URL.createObjectURL(files[id]));
      return urls.get(id);
    }
    return u;
  };
  function addFile(blob) { const id = newLocalId(); files[id] = blob; return 'local:' + id; }
  function limits() { return site?.limits || info?.limits || {}; }

  // ---------- save / render ----------
  function changed({ rerender = true, panel = false } = {}) {
    // The first doctor in the list stands in for the old single «doctor» field (page titles fall back to it).
    const first = (cfg.about?.team || []).find(t => t.name);
    if (cfg.clinic) cfg.clinic.doctor = first ? first.name : '';
    if (rerender) BX.render(cfg);
    if (panel) renderPanel();
    clearTimeout(saveT);
    saveT = setTimeout(saveDraft, 400);
  }
  async function saveDraft() {
    // Drop files nothing points at any more, so IndexedDB does not grow forever.
    const used = new Set(JSON.stringify(cfg).match(/local:[a-z0-9]+/g)?.map(x => x.slice(6)) || []);
    for (const id of Object.keys(files)) if (!used.has(id)) { delete files[id]; if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } }
    try { await DB.set(DRAFT_KEY, { config: cfg, files, uploaded, videoGrp, base: site?.updated_at || null, at: Date.now() }); }
    catch (e) { console.warn('draft not saved', e); }
  }

  // ---------- preview (inside the phone / desktop frame) ----------
  if (params.get('preview') === '1' && window.parent !== window) {
    const st = window.parent.BX?.previewState?.();
    if (st) {
      BX.edit = false; BX.boot.slug = null; BX.boot.palettes = st.palettes; BX.media = st.media; BX.pageId = st.pageId;
      BX.render(st.cfg);
      // Page links switch pages inside the preview instead of leaving it.
      document.addEventListener('click', e => {
        const a = e.target.closest('a[data-page]');
        if (a) { e.preventDefault(); e.stopPropagation(); BX.pageId = a.dataset.page || null; window.BX.closeSheet(); BX.render(st.cfg); scrollTo(0, 0); }
        else if (e.target.closest('a[href^="http"]')) e.preventDefault();
      }, true);
    }
    return;
  }

  // ---------- boot ----------
  async function start() {
    const [pub, auth] = await Promise.all([api('/api/public'), api('/api/auth/me').catch(() => ({ user: null }))]);
    info = pub; me = auth.user; if (auth.methods) methods = auth.methods;
    BX.boot.palettes = info.palettes;
    const saved = await DB.get(DRAFT_KEY).catch(() => null);

    if (editSlug) {
      site = await api(`/api/sites/${editSlug}`);
      BX.boot.slug = site.slug;
      if (saved && saved.base === site.updated_at && saved.config) restore(saved);
      else cfg = site.config;
    } else if (params.get('new') && params.get('new') !== 'upload') {
      cfg = clone(info.demo.ar);
      cfg.template = params.get('new');
      // Each layout opens in the palette it was designed with; the doctor can change it after.
      if (TPL_PALETTE[cfg.template]) cfg.look = { ...cfg.look, palette: TPL_PALETTE[cfg.template] };
    } else if (saved?.config) {
      restore(saved);
    } else {
      cfg = clone(info.demo.ar);
    }
    // Fill anything a template update added since the draft was made.
    cfg = { ...clone(info.demo.ar), ...cfg };

    buildChrome();
    BX.render(cfg);
    renderPanel();

    if (params.get('new') === 'upload') {
      history.replaceState(null, '', '/edit');
      const file = await DB.get('pending-video').catch(() => null);
      await DB.del('pending-video').catch(() => {});
      const photos = await DB.get('pending-photos').catch(() => null);
      await DB.del('pending-photos').catch(() => {});
      cfg = clone(info.demo.ar);
      files = {}; uploaded = {};
      BX.render(cfg);
      if (file) await encodeVideo(file);
      else if (photos?.length) await encodePhotos(photos);
    } else if (params.get('new')) {
      history.replaceState(null, '', '/edit');
      changed();
    }
    if (params.get('publish') === '1') {
      history.replaceState(null, '', location.pathname);
      publish();
    } else if (matchMedia('(min-width: 761px)').matches) {
      openPanel('data');
    } else {
      // Bo explains how editing works, once. He leaves as soon as the doctor starts, so he never covers the element toolbar.
      const hint = window.BXBo?.float({ pose: 'hello', key: 'ed-hint', intro: true, cls: 'bo-card--sm', text: 'دوس على «عدّل» تحت، أو على أي حاجة في الصفحة علشان تعدّلها مكانها.' });
      if (hint) {
        window.BXBo.hide('ed-hint');
        addEventListener('pointerdown', e => { if (!hint.contains(e.target)) window.BXBo.close(hint); }, { once: true, capture: true });
        setTimeout(() => window.BXBo.close(hint), 9000);
      } else if (!window.BXBo) BX.toast('دوس على «عدّل» تحت، أو على أي حاجة في الصفحة علشان تعدّلها', 4500);
    }
  }
  function restore(d) { cfg = d.config; files = d.files || {}; uploaded = d.uploaded || {}; videoGrp = d.videoGrp || null; }
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---------- chrome: top bar buttons, panel, dock ----------
  const DOCK = [
    ['data', 'البيانات', '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>'],
    ['look', 'الشكل', '<path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.4-3.4 2 2 0 0 1 1.4-3.4H18a3 3 0 0 0 3-3A8.2 8.2 0 0 0 12 3Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="11" cy="7" r="1"/><circle cx="15.5" cy="8" r="1"/>'],
    ['sections', 'الأقسام', '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>'],
    ['pages', 'الصفحات', '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>'],
    ['instr', 'التعليمات', '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM21 21h-4"/>'],
  ];
  const DOCK_NAME = Object.fromEntries(DOCK.map(([t, l]) => [t, l]));
  function buildChrome() {
    $('#tbActs').innerHTML = `
      <div class="ed-dev" role="group" aria-label="معاينة">
        <button type="button" data-preview="phone" aria-label="معاينة موبايل" title="معاينة موبايل"><svg viewBox="0 0 24 24" class="ico"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg></button>
        <button type="button" data-preview="desktop" aria-label="معاينة كمبيوتر" title="معاينة كمبيوتر"><svg viewBox="0 0 24 24" class="ico"><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 20.5h8M12 17v3.5"/></svg></button>
      </div>
      <div class="acct" id="edAcct"></div>
      <button class="ed-pub" type="button" id="pubBtn"><span class="lg">${editSlug ? 'انشر التعديلات' : 'انشر موقعي'}</span><span class="sm">انشر</span></button>`;
    $('#pubBtn').addEventListener('click', publish);
    window.BXUI.accountMenu($('#edAcct'), me, { compact: true, onLogin: loginStep });
    // A new site from an account that already has one: say so now, not after all the work.
    if (me && !editSlug && me.canCreate === false) {
      const s0 = me.sites?.[0];
      const m = modal(`<h2>انت عندك موقع بالفعل</h2><p>كل حساب ليه موقع واحد دلوقتي. تقدر تعدّل موقعك، أو تكلمنا لو محتاج موقع تاني لعيادة أو فرع تاني.</p>
        <div class="ed-row">${s0 ? `<a class="btn" href="/edit/${esc(s0.slug)}">عدّل موقعي</a>` : ''}<a class="btn ghost" href="${window.BXUI.contactUrl('more_sites')}">كلمنا</a><button class="btn ghost" type="button" data-x>جرّب التصميم بس</button></div>`);
      m.el.querySelector('[data-x]').addEventListener('click', m.close);
    }
    $('#tbActs').addEventListener('click', e => { const b = e.target.closest('[data-preview]'); if (b) openPreview(b.dataset.preview); });
    const ed = document.createElement('aside');
    ed.id = 'ed'; ed.dir = 'rtl'; ed.className = 'closed'; ed.setAttribute('aria-label', 'تعديل الموقع');
    ed.innerHTML = `
      <div class="ed-grab" role="separator" aria-label="غيّر ارتفاع اللوحة"><i></i></div>
      <div class="ed-head">
        <div class="ed-tabs" role="tablist" aria-label="أقسام المحرر">${DOCK.map(([t, label]) => `<button type="button" role="tab" data-tab="${t}" aria-selected="false">${label}</button>`).join('')}</div>
        <div class="ed-title"><small id="edCrumb">${editSlug ? 'تعديل موقعك' : 'موقع جديد'}</small><b id="edTitle"></b></div>
        <button class="ed-x" type="button" aria-label="اقفل" data-act="close-ed"><svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      </div>
      <div class="ed-body" id="edBody"></div>
      <div class="ed-foot" id="edFoot"></div>`;
    document.body.appendChild(ed);
    sheetResize(ed);
    // Wide screens: the editor's sections sit in a rail at the side. Phones: one floating «عدّل» button,
    // and the same sections become tabs at the top of the sheet. The site's own rail stays for pages and sections.
    const dock = document.createElement('nav');
    dock.className = 'ed-dock'; dock.dir = 'rtl'; dock.setAttribute('role', 'tablist'); dock.setAttribute('aria-label', 'أقسام المحرر');
    dock.innerHTML = DOCK.map(([t, label, path]) => `<button type="button" role="tab" data-tab="${t}" aria-selected="false"><svg viewBox="0 0 24 24" class="ico" aria-hidden="true">${path}</svg><span>${label}</span></button>`).join('');
    document.body.appendChild(dock);
    document.documentElement.classList.add('ed-chrome');
    const fab = document.createElement('button');
    fab.type = 'button'; fab.dir = 'rtl'; fab.className = 'ed-fab'; fab.dataset.act = 'edit';
    fab.innerHTML = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/></svg><span>عدّل</span>';
    document.body.appendChild(fab);
    ed.querySelector('.ed-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; renderPanel(); $('#edBody').scrollTop = 0; } });
    dock.addEventListener('click', e => {
      const b = e.target.closest('[data-tab]'); if (!b) return;
      const open = !$('#ed').classList.contains('closed');
      if (open && tab === b.dataset.tab) { closePanel(); return; }
      openPanel(b.dataset.tab); $('#edBody').scrollTop = 0;
    });
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'edit') { e.preventDefault(); togglePanel(); }
      if (a.dataset.act === 'close-ed') closePanel();
    });
    // The panel closes when the doctor scrolls the site (not when they type or scroll inside it).
    let y0 = 0;
    addEventListener('scroll', () => {
      if ($('#ed').classList.contains('closed')) return;
      if ($('#ed').contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { y0 = scrollY; return; }
      if (document.documentElement.classList.contains('bl-dragging') || document.activeElement?.closest?.('#landing [data-edit]')) { y0 = scrollY; return; }
      // Only the phone sheet closes on scroll, and not while building (you scroll to find where to drop).
      if (!matchMedia('(max-width: 760px)').matches || tab === 'sections' || tab === 'pages') { y0 = scrollY; return; }
      if (Math.abs(scrollY - y0) > 90) closePanel();
    }, { passive: true });
    BX._resetScrollAnchor = () => { y0 = scrollY; };
    addEventListener('beforeunload', () => { clearTimeout(saveT); saveDraft(); });
  }
  function openPanel(t, { compact = false } = {}) {
    if (t) tab = t;
    renderPanel();
    const wasClosed = $('#ed').classList.contains('closed');
    // On phones the sheet opens at the height the doctor chose last time; to show an element's settings it
    // opens lower when it was closed, so the element stays in view above it.
    if (wasClosed) setSheetH(compact ? Math.min(sheetPref(), 0.46) : sheetPref());
    $('#ed').classList.remove('closed');
    document.documentElement.classList.add('ed-open');
    document.querySelectorAll('.ed-dock [data-tab], .ed-tabs [data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    BX._resetScrollAnchor();
  }
  function closePanel() { $('#ed').classList.add('closed'); document.documentElement.classList.remove('ed-open'); document.querySelectorAll('.ed-dock [data-tab], .ed-tabs [data-tab]').forEach(b => b.setAttribute('aria-selected', 'false')); }
  const isPhone = () => matchMedia('(max-width: 760px)').matches;
  const SHEET_KEY = 'bx-sheet-h';
  const sheetPref = () => { const v = parseFloat(localStorage.getItem(SHEET_KEY)); return v >= 0.25 && v <= 0.92 ? v : 0.6; };
  /** Sheet height as a share of the screen (phones only). */
  function setSheetH(frac) { $('#ed').style.setProperty('--edh', (Math.max(0.25, Math.min(0.92, frac)) * 100).toFixed(1) + 'svh'); }
  /** How much of the bottom of the screen the panel covers (0 on wide screens, where it sits at the side). */
  function coverBottom() { const ed = $('#ed'); return ed && !ed.classList.contains('closed') && isPhone() ? ed.getBoundingClientRect().height : 0; }

  // Drag the handle at the top of the phone sheet to make it taller or shorter; pull it all the way down to close.
  function sheetResize(ed) {
    let st = null;
    ed.addEventListener('pointerdown', e => {
      if (!isPhone() || !e.target.closest('.ed-grab')) return;
      st = { y: e.clientY, h: ed.getBoundingClientRect().height, id: e.pointerId };
      ed.classList.add('resizing');
      e.target.setPointerCapture?.(e.pointerId);
    });
    ed.addEventListener('pointermove', e => {
      if (!st || e.pointerId !== st.id) return;
      e.preventDefault();
      const h = st.h + (st.y - e.clientY);
      ed.style.setProperty('--edh', Math.max(80, Math.min(innerHeight * 0.92, h)) + 'px');
    });
    const end = e => {
      if (!st || e.pointerId !== st.id) return;
      const h = st.h + (st.y - e.clientY); st = null;
      ed.classList.remove('resizing');
      const frac = h / innerHeight;
      if (frac < 0.2) { closePanel(); setSheetH(sheetPref()); return; }
      const f = Math.max(0.25, Math.min(0.92, frac));
      localStorage.setItem(SHEET_KEY, f.toFixed(3));
      setSheetH(f);
    };
    ed.addEventListener('pointerup', end);
    ed.addEventListener('pointercancel', end);
  }
  function togglePanel() { $('#ed').classList.contains('closed') ? openPanel() : closePanel(); }

  // ---------- panel ----------
  const fld = (label, html, req) => `<label class="fld"><span>${label}${req ? ' <b>*</b>' : ''}</span>${html}</label>`;
  const inp = (path, attrs = '') => `<input class="ed-in" data-k="${path}" value="${esc(get(path))}" ${attrs}>`;
  const area = (path, attrs = '') => `<textarea class="ed-in" data-k="${path}" ${attrs}>${esc(get(path))}</textarea>`;
  const seg = (name, opts, cur) => `<div class="seg" role="radiogroup">${opts.map(([v, t, s]) => `<label><input type="radio" name="${name}" value="${v}" ${String(cur) === String(v) ? 'checked' : ''}><span>${t}${s ? `<br><small class="muted">${s}</small>` : ''}</span></label>`).join('')}</div>`;
  const sw = (path, on, label) => `<label class="ed-row" style="justify-content:space-between"><span>${label}</span><span class="switch"><input type="checkbox" data-k="${path}" ${on ? 'checked' : ''}><i></i></span></label>`;

  function get(path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), cfg) ?? ''; }
  function set(path, v) {
    const ks = path.split('.'); let o = cfg;
    for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks.at(-1)] = v;
  }

  function renderPanel() {
    if (!$('#edBody')) return;
    const open = !$('#ed').classList.contains('closed');
    document.querySelectorAll('.ed-dock [data-tab], .ed-tabs [data-tab]').forEach(b => b.setAttribute('aria-selected', String(open && b.dataset.tab === tab)));
    $('#edTitle').textContent = DOCK_NAME[tab] || '';
    $('#ed').dataset.tab = tab;
    $('#edBody').innerHTML = boTip() + { data: tabData, look: tabLook, sections: tabSections, pages: () => window.BXBuilder.pagesTab(), instr: tabInstr }[tab]();
    $('#edFoot').innerHTML = footHtml();
  }

  // Bo's first-time tip for each panel tab. Closed once, stays closed.
  const BO_TIPS = {
    data: ['hello', 'ابدأ باسم العيادة ورقم الموبايل، دول اللي المريض هيكلمك عليهم. وأي حاجة في الصفحة تقدر تدوس عليها وتعدّلها مكانها.'],
    look: ['website', 'اختار الألوان والخط اللي شبه عيادتك. التغيير بيظهر على طول في الصفحة، فجرّب براحتك.'],
    sections: ['thinking', 'رتّب أجزاء الصفحة أو اخفي اللي مش محتاجه. نصيحتي: خلّي الخدمات وآراء المرضى قريبين من فوق.'],
    pages: ['growth', 'لو عندك عرض أو خدمة مهمة، اعملها صفحة لوحدها بصورها وتفاصيلها، وابعت رابطها في الإعلانات.'],
    instr: ['messaging', 'اكتب هنا تعليمات بعد الزيارة، زي بعد الخلع أو التركيب. كل تعليمة ليها QR تطبعه وتديه للمريض.'],
  };
  function boTip() {
    const t = BO_TIPS[tab];
    return t && window.BXBo ? window.BXBo.html({ pose: t[0], text: t[1], key: 'ed-tab-' + tab, intro: true, cls: 'bo-card--sm ed-bo' }) : '';
  }

  function footHtml() {
    const l = limits();
    let usage = '';
    if (site) {
      const mb = site.usage.bytes / 1048576, pct = Math.min(100, (mb / l.storageMB) * 100);
      usage = `<div class="usage"><div class="ed-row" style="justify-content:space-between"><span>المساحة</span><span dir="ltr">${mb.toFixed(1)} / ${l.storageMB} MB</span></div><div class="bar"><i class="${pct >= 95 ? 'full' : ''}" style="width:${pct}%"></i></div></div>`;
    }
    return `${usage}<button class="ed-btn pri" type="button" data-pub>${editSlug ? 'انشر التعديلات' : 'انشر موقعي'}</button>`;
  }

  function tabData() {
    const c = cfg.clinic;
    return `
      ${fld('اسم العيادة', inp('clinic.name', 'maxlength="100" autocomplete="organization"'), true)}
      ${fld('رقم التليفون', inp('clinic.phone', 'type="tel" inputmode="tel" maxlength="20" placeholder="01012345678"'), true)}
      ${fld('رقم الواتساب (لو مختلف)', inp('clinic.whatsapp', 'type="tel" inputmode="tel" maxlength="20" placeholder="زي التليفون"'))}
      <div class="grp"><h4>اللوجو</h4>
        <div class="ed-row">${c.logo ? `<img class="thumb logo" src="${esc(BX.media(c.logo))}" alt="">` : '<div class="thumb logo"></div>'}
          <button class="ed-btn" type="button" data-pick="logo">${c.logo ? 'غيّر اللوجو' : 'ارفع اللوجو'}</button>
          ${c.logo ? '<button class="ed-btn danger sm" type="button" data-del="logo">شيله</button>' : ''}</div>
        <p class="muted">PNG أو SVG. بيظهر فوق وتحت وفي أيقونة المتصفح.</p>
      </div>
      ${fld('العنوان', inp('clinic.address', 'maxlength="200"'))}
      <div class="grp docs"><h4>الدكاترة</h4>
        <p class="muted">ضيف كل دكتور في العيادة بصورته وتخصصه. بيظهروا في قسم «عن العيادة».</p>
        ${listEditor('about.team', [['name', 'اسم الدكتور'], ['role', 'التخصص']], { addLabel: 'ضيف دكتور', imgs: [['photo', 'صورة الدكتور']], max: 12 })}
      </div>
      ${fld('المواعيد', inp('hours.text', 'maxlength="300"'))}
      <div class="grp"><h4>السوشيال ميديا (اختياري)</h4>
        ${fld('فيسبوك', inp('clinic.facebook', 'type="url" placeholder="https://facebook.com/..."'))}
        ${fld('إنستجرام', inp('clinic.instagram', 'type="url" placeholder="https://instagram.com/..."'))}
        ${fld('تيك توك', inp('clinic.tiktok', 'type="url" placeholder="https://tiktok.com/@..."'))}
      </div>
      <div class="grp"><h4>لغة الموقع</h4>${seg('lang', [['ar', 'عربي'], ['en', 'English']], cfg.lang)}</div>`;
  }

  const TPL_PALETTE = { editorial: 'coral', atelier: 'bordeaux' };
  /** A tiny drawing of each layout, in the site's colours. */
  function tplThumb(id, bg, ac) {
    const k = ['clinic', 'editorial', 'atelier'].includes(id) ? id : 'clinic';
    return `<span class="tth tth-${k}" style="--tb:${esc(bg)};--ta:${esc(ac)}" aria-hidden="true"><i></i><b></b><b></b><b></b></span>`;
  }

  function tabLook() {
    const pals = info.palettes, cur = cfg.look, l = limits();
    const pal = pals.find(p => p.id === cur.palette) || pals[0];
    const accent = cur.accent || pal.accent;
    const ratio = BX.contrast(accent, pal.bg);
    const v = cfg.video;
    return `
      <div class="grp"><h4>التصميم</h4>
        <div class="tpl-pick">${info.templates.map(t => `<button type="button" aria-pressed="${(cfg.template || 'clinic') === t.id}" data-tpl="${esc(t.id)}">${tplThumb(t.id, pal.bg, accent)}<small>${esc(t.name)}</small></button>`).join('')}</div>
      </div>
      <div class="grp"><h4>الألوان</h4>
        <div class="sw">${pals.map(p => `<button type="button" aria-pressed="${p.id === cur.palette && !cur.accent}" data-pal="${p.id}" style="background:${p.bg}" title="${p.name}"><small>${p.name}</small><i style="background:${p.accent}"></i></button>`).join('')}
        ${suggested ? `<button type="button" aria-pressed="${cur.accent === suggested.accent}" data-sug style="background:${suggested.bg}" title="من اللوجو"><small>من اللوجو</small><i style="background:${suggested.accent}"></i></button>` : ''}</div>
        <label class="ed-row"><span>لون مخصوص</span><input type="color" data-accent value="${esc(accent)}" style="width:56px;height:40px;border:0;background:none">${cur.accent ? '<button class="ed-btn sm" type="button" data-accent-reset>رجّع لون الباليت</button>' : ''}</label>
        ${ratio < 3 ? `<p class="warn">التباين ${ratio.toFixed(1)} أقل من 3، الكلام على اللون ده هيبقى صعب يتقري. اختار لون أغمق أو أفتح.</p>` : `<p class="ok">التباين ${ratio.toFixed(1)}، كويس.</p>`}
      </div>
      <div class="grp"><h4>الفيديو أو الصور</h4>
        <p class="muted">${v ? (v.photos ? `عرض من ${v.photos} ${photoWord(v.photos)} بيتحرك مع السكرول.` : `فيديو ${v.dur.toFixed(1)} ثانية، ${v.count} فريم.`) : (BX.boot.templateVideo ? 'شغال بفيديو التصميم الافتراضي.' : 'لسه مفيش فيديو، شغال بخلفية متحركة.')}</p>
        <div class="ed-row" style="flex-wrap:wrap"><button class="ed-btn pri" type="button" data-pick="video">${v && !v.photos ? 'غيّر الفيديو' : 'ارفع فيديو'}</button><button class="ed-btn" type="button" data-pick="photos">${v?.photos ? 'غيّر الصور' : 'أو اختار صور'}</button>${v ? '<button class="ed-btn danger sm" type="button" data-del="video">شيلهم</button>' : ''}</div>
        <p class="muted">الفيديو لحد ${l.videoSec || 60} ثانية و${l.videoMB || 300} ميجا. أو لحد ${l.photos || 12} ${photoWord(l.photos || 12)}، زي حالات قبل وبعد أو صور العيادة، وبتتعرض ورا بعض بحركة هادية.</p>
        <span class="muted">جودة الفيديو الجاي</span>${seg('quality', QUALITIES, cur.quality)}
      </div>
      <div class="grp"><h4>الحركة</h4>
        <span class="muted">سرعة الفيديو مع السكرول</span>${seg('speed', SPEEDS, cur.speed)}
        <span class="muted">إحساس الحركة</span>${seg('smooth', SMOOTH, cur.smooth)}
        <span class="muted">مقاس الصورة</span>${seg('fit', FITS, cur.fit)}
      </div>
      ${fld('الجمل اللي بتظهر على الفيديو، كل جملة في سطر', `<textarea class="ed-in" data-captions rows="4">${esc(cfg.captions.join('\n'))}</textarea>`)}`;
  }

  /** Sections of the page being edited (home or an extra page). */
  const curList = () => (BX.pageId ? (cfg.pages || []).find(p => p.id === BX.pageId)?.sections || cfg.sections : cfg.sections);
  function tabSections() { return window.BXBuilder.sectionsTab(builtinRow); }
  function builtinRow(s, i) {
    return `
      <div class="sec-item" data-i="${i}">
        <div class="sec-top">
          <button class="handle" type="button" aria-label="اسحب علشان ترتّب">⋮⋮</button>
          <span class="nm">${SECTION_NAMES[s.id]}</span>
          <button class="mv" type="button" data-mv="-1" aria-label="لفوق" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="mv" type="button" data-mv="1" aria-label="لتحت" ${i === curList().length - 1 ? 'disabled' : ''}>↓</button>
          <span class="switch"><input type="checkbox" data-sec-on aria-label="${SECTION_NAMES[s.id]}" ${s.on ? 'checked' : ''}><i></i></span>
          <button class="ex" type="button" data-open-sec="${s.id}" aria-expanded="${openSec === s.id}" aria-label="عدّل">${openSec === s.id ? '−' : '✎'}</button>
        </div>
        ${openSec === s.id ? `<div class="sec-body">${secEditor(s.id)}</div>` : ''}
      </div>`;
  }
  let openSec = null;

  function listEditor(key, fields, { addLabel, max, imgs } = {}) {
    const list = cfg[key] || get(key);
    const full = max != null && list.length >= max;
    return `${list.map((it, i) => `<div class="item">
        <button class="ed-btn danger sm rm" type="button" data-rm="${key}" data-i="${i}" aria-label="امسح">✕</button>
        ${(imgs || []).map(([f, label]) => `<div class="ed-row">${it[f] ? `<img class="thumb" src="${esc(BX.media(it[f]))}" alt="">` : '<div class="thumb"></div>'}<button class="ed-btn sm" type="button" data-pick-item="${key}" data-f="${f}" data-i="${i}">${label}</button></div>`).join('')}
        ${fields.map(([f, label, type]) => fld(label, type === 'area'
          ? `<textarea class="ed-in" data-list="${key}" data-i="${i}" data-f="${f}">${esc(it[f])}</textarea>`
          : `<input class="ed-in" data-list="${key}" data-i="${i}" data-f="${f}" value="${esc(it[f])}">`)).join('')}
      </div>`).join('')}
      ${full ? limitBox() : `<button class="ed-btn" type="button" data-add="${key}">+ ${addLabel}</button>`}
      ${max != null ? `<p class="muted">${list.length} من ${max}</p>` : ''}`;
  }

  function limitBox() {
    return `<div class="limit"><span>عايز مساحة أكتر؟ كلم BondX</span><button class="ed-btn sm pri" type="button" data-more>كلم BondX</button></div>`;
  }

  function secEditor(id) {
    const l = limits();
    switch (id) {
      case 'hero': return fld('سطر صغير فوق العنوان', inp('hero.eyebrow')) + fld('العنوان', inp('hero.title')) + fld('الوصف', area('hero.sub')) + fld('كلمة زرار الحجز', inp('hero.cta'));
      case 'about': return fld('العنوان', inp('about.title')) + fld('عن العيادة', area('about.text', 'rows="5"'))
        + `<div class="limit"><span>الدكاترة وصورهم بتتعدل من تاب البيانات.</span><button class="ed-btn sm" type="button" data-go-data>روح للبيانات</button></div>`;
      case 'services': return listEditor('services', [['name', 'الخدمة'], ['desc', 'وصف قصير'], ['price', 'السعر']], { addLabel: 'ضيف خدمة', max: 30 });
      case 'beforeafter': return listEditor('beforeafter', [['title', 'وصف الحالة']], { addLabel: 'ضيف حالة قبل وبعد', imgs: [['before', 'صورة قبل'], ['after', 'صورة بعد']], max: l.beforeafter });
      case 'portfolio': {
        const full = cfg.portfolio.length >= l.portfolio;
        return `<div class="pgrid">${cfg.portfolio.map((p, i) => `<div class="pi"><img src="${esc(BX.media(p.src))}" alt=""><input class="ed-in" data-list="portfolio" data-i="${i}" data-f="cat" value="${esc(p.cat)}" placeholder="نوع العلاج"><button class="ed-btn danger sm" type="button" data-rm="portfolio" data-i="${i}">امسح</button></div>`).join('')}</div>
          ${full ? limitBox() : '<button class="ed-btn" type="button" data-pick="portfolio">+ ضيف صور</button>'}
          <p class="muted">${cfg.portfolio.length} من ${l.portfolio}. اكتب نوع العلاج تحت كل صورة علشان المريض يفلتر.</p>`;
      }
      case 'testimonials': return listEditor('testimonials', [['text', 'الرأي', 'area'], ['name', 'الاسم'], ['meta', 'العلاج']], { addLabel: 'ضيف رأي', max: 20 });
      case 'faq': return listEditor('faq', [['q', 'السؤال'], ['a', 'الإجابة', 'area']], { addLabel: 'ضيف سؤال', max: 30 });
      case 'hours': return sw('hours.map', cfg.hours.map, 'اعرض الخريطة من العنوان') + '<p class="muted">المواعيد والعنوان بيتعدلوا من تاب البيانات.</p>';
      case 'booking': return fld('العنوان', inp('booking.title')) + fld('الوصف', area('booking.sub')) + fld('العلاجات اللي في القايمة، كل واحد في سطر', `<textarea class="ed-in" data-interests rows="5">${esc(cfg.booking.interests.join('\n'))}</textarea>`);
    }
    return '';
  }

  function tabInstr() {
    const l = limits(), items = cfg.instructions.items, full = items.length >= l.instructions;
    const link = site ? site.url : null;
    return `
      <div class="grp"><h4>إزاي المريض يوصلها؟</h4>
        ${seg('instrPublic', [['1', 'ظاهرة في القايمة'], ['0', 'بالـ QR بس']], cfg.instructions.public ? '1' : '0')}
        <p class="muted">${cfg.instructions.public ? 'هتظهر أيقونة التعليمات في القايمة الجانبية للموقع.' : 'مش هتظهر في الموقع، المريض بيفتحها من الـ QR اللي بتديهوله.'}</p>
      </div>
      ${!link ? '<p class="muted">الـ QR بيشتغل بعد ما تنشر الموقع.</p>' : ''}
      ${items.map((it, i) => `<div class="item">
        <button class="ed-btn danger sm rm" type="button" data-rm="instructions.items" data-i="${i}" aria-label="امسح">✕</button>
        ${fld('العنوان', `<input class="ed-in" data-list="instructions.items" data-i="${i}" data-f="title" value="${esc(it.title)}">`)}
        ${fld('التعليمات، كل نقطة في سطر', `<textarea class="ed-in" rows="5" data-list="instructions.items" data-i="${i}" data-f="body">${esc(it.body)}</textarea>`)}
        ${link ? `<div class="ed-row"><button class="ed-btn sm" type="button" data-qr="${esc(it.id)}">QR</button><a class="ed-btn sm" target="_blank" rel="noopener" href="${esc(link)}/q/${esc(it.id)}">افتح الصفحة</a></div>` : ''}
      </div>`).join('')}
      ${full ? limitBox() : '<button class="ed-btn" type="button" data-add="instructions.items">+ ضيف تعليمات</button>'}
      <p class="muted">${items.length} من ${l.instructions}</p>`;
  }

  // ---------- panel events ----------
  document.addEventListener('input', e => {
    const t = e.target;
    if (!t.closest('#ed')) return;
    if (window.BXBuilder.onInput(t)) return;
    if (t.dataset.k) {
      set(t.dataset.k, t.type === 'checkbox' ? t.checked : t.value);
      if (t.dataset.k.startsWith('clinic.name') || t.dataset.k.startsWith('clinic.phone')) t.removeAttribute('aria-invalid');
      changed();
    } else if (t.dataset.list) {
      get(t.dataset.list)[+t.dataset.i][t.dataset.f] = t.value; changed();
    } else if (t.matches('[data-captions]')) {
      cfg.captions = t.value.split('\n').map(s => s.trim()).filter(Boolean); changed();
    } else if (t.matches('[data-interests]')) {
      cfg.booking.interests = t.value.split('\n').map(s => s.trim()).filter(Boolean); changed();
    } else if (t.matches('[data-accent]')) {
      cfg.look.accent = t.value; changed();
      clearTimeout(renderPanel.t); renderPanel.t = setTimeout(renderPanel, 250);
    }
  });

  // Changing the site language flips the page direction, so ask first. «إلغاء» leaves everything as it was.
  function askLang(v) {
    const en = v === 'en';
    const m = modal(`<h2>${en ? 'تحوّل الموقع للإنجليزي؟' : 'ترجّع الموقع للعربي؟'}</h2>
      <p>${en ? 'الموقع هيتقلب من الشمال لليمين، والكلام اللي كاتبه هيفضل زي ما هو لحد ما تكتبه بالإنجليزي. لوحة التعديل هتفضل بالعربي.' : 'الموقع هيرجع من اليمين للشمال، والكلام اللي كاتبه هيفضل زي ما هو.'}</p>
      <div class="ed-row" style="flex-wrap:wrap">
        <button class="btn" type="button" data-l="all">${en ? 'حوّل، وحوّل التعليمات للإنجليزي' : 'حوّل، ورجّع التعليمات للعربي'}</button>
        <button class="btn ghost" type="button" data-l="only">حوّل اللغة بس</button>
        <button class="btn ghost" type="button" data-l="no">إلغاء</button>
      </div>`, { onClose: () => renderPanel() });
    m.el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-l]'); if (!b) return;
      if (b.dataset.l !== 'no') {
        cfg.lang = v;
        if (b.dataset.l === 'all') cfg.instructions.items = clone(info.demo[v].instructions.items);
        changed();
      }
      m.close();
      // Flipping the direction moves the scroll position, which closes the panel; bring it back.
      if (b.dataset.l !== 'no') setTimeout(() => openPanel('data'), 250);
    });
  }

  document.addEventListener('change', e => {
    const t = e.target;
    if (!t.closest('#ed')) return;
    if (window.BXBuilder.onChange(t)) return;
    if (t.type === 'radio') {
      const v = t.value;
      if (t.name === 'lang') { askLang(v); return; }
      else if (t.name === 'quality') cfg.look.quality = +v;
      else if (t.name === 'speed') cfg.look.speed = +v;
      else if (t.name === 'smooth') cfg.look.smooth = +v;
      else if (t.name === 'fit') cfg.look.fit = v;
      else if (t.name === 'instrPublic') cfg.instructions.public = v === '1';
      changed({ panel: true });
    }
    if (t.matches('[data-sec-on]')) {
      curList()[+t.closest('.sec-item').dataset.i].on = t.checked; changed();
    }
  });

  document.addEventListener('click', async e => {
    const t = e.target.closest('button,a');
    if (!t || !t.closest('#ed')) return;
    const d = t.dataset;
    if (window.BXBuilder.onClick(t)) return;
    if ('pub' in d) return publish();
    if (d.pal) { cfg.look.palette = d.pal; cfg.look.accent = ''; return changed({ panel: true }); }
    if ('sug' in d && suggested) { cfg.look.palette = suggested.palette; cfg.look.accent = suggested.accent; return changed({ panel: true }); }
    if ('accentReset' in d) { cfg.look.accent = ''; return changed({ panel: true }); }
    if (d.tpl) { cfg.template = d.tpl; return changed({ panel: true }); }
    if ('goData' in d) { tab = 'data'; renderPanel(); $('#edBody').scrollTop = 0; return; }
    if (d.pick) return pick(d.pick);
    if (d.pickItem) return pickItem(d.pickItem, d.f, +d.i);
    if (d.del === 'logo') { cfg.clinic.logo = ''; suggested = null; return changed({ panel: true }); }
    if (d.del === 'video') { cfg.video = null; videoGrp = null; return changed({ panel: true }); }
    if (d.rm) { get(d.rm).splice(+d.i, 1); return changed({ panel: true }); }
    if (d.add) {
      const list = get(d.add);
      const blank = { 'about.team': { name: '', role: '', photo: '' }, services: { name: '', desc: '', price: '' }, testimonials: { text: '', name: '', meta: '' },
        faq: { q: '', a: '' }, beforeafter: null, 'instructions.items': { id: 'note-' + (list.length + 1), title: 'تعليمات جديدة', body: '' } }[d.add];
      if (d.add === 'beforeafter') return pickBeforeAfter();
      list.push(blank); changed({ panel: true });
      const last = [...document.querySelectorAll(`[data-list="${d.add}"]`)].at(-1); last?.focus();
      return;
    }
    if (d.openSec) { openSec = openSec === d.openSec ? null : d.openSec; renderPanel(); return; }
    if (d.mv) { moveSection(+t.closest('.sec-item').dataset.i, +d.mv); return; }
    if ('more' in d) return askMoreSpace();
    if (d.qr && site) {
      const it = cfg.instructions.items.find(x => x.id === d.qr);
      qrModal({ link: `${site.url}/q/${d.qr}`, title: it?.title || 'تعليمات', cardUrl: `${site.url}/q/${d.qr}/card` });
    }
  });

  function moveSection(i, dir) {
    const j = i + dir;
    const list = curList();
    if (j < 0 || j >= list.length) return;
    const [s] = list.splice(i, 1); list.splice(j, 0, s);
    changed({ panel: true });
  }

  // drag to reorder sections (pointer events, works with touch)
  let drag = null;
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest('#secList .handle'); if (!h) return;
    e.preventDefault();
    drag = { from: +h.closest('.sec-item').dataset.i, over: null };
    h.closest('.sec-item').classList.add('dragging');
    h.setPointerCapture(e.pointerId);
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('#secList .sec-item');
    document.querySelectorAll('#secList .over').forEach(x => x.classList.remove('over'));
    if (el) { el.classList.add('over'); drag.over = +el.dataset.i; }
  });
  document.addEventListener('pointerup', () => {
    if (!drag) return;
    const { from, over } = drag; drag = null;
    if (over != null && over !== from) { const list = curList(); const [s] = list.splice(from, 1); list.splice(over, 0, s); changed(); }
    renderPanel();
  });

  // ---------- files ----------
  function chooseFiles(accept, multiple) {
    return new Promise(res => {
      const i = document.createElement('input');
      i.type = 'file'; i.accept = accept; i.multiple = !!multiple;
      i.addEventListener('change', () => res([...i.files]));
      i.click();
    });
  }
  let suggested = null;
  async function suggestFromLogo() {
    suggested = null;
    if (!cfg.clinic.logo) return;
    const col = await dominantColor(BX.media(cfg.clinic.logo));
    if (!col) return;
    // Pair the logo colour with the dark palette it reads best on.
    let best = null;
    for (const p of info.palettes) { const r = BX.contrast(col, p.bg); if (!best || r > best.r) best = { r, p }; }
    suggested = { accent: col, palette: best.p.id, bg: best.p.bg };
  }

  async function pick(kind) {
    const l = limits();
    try {
      if (kind === 'logo') {
        const [f] = await chooseFiles('image/png,image/svg+xml,image/webp,image/jpeg'); if (!f) return;
        cfg.clinic.logo = addFile(await compressImage(f, { maxEdge: 512, targetKB: l.imageKB, keepAlpha: true }));
        await suggestFromLogo();
        changed({ panel: true });
        if (suggested) BX.toast('اقترحنا لون من اللوجو في تاب الشكل');
      } else if (kind === 'video') {
        const [f] = await chooseFiles('video/*'); if (!f) return;
        await encodeVideo(f);
      } else if (kind === 'photos') {
        const fs = await chooseFiles('image/*', true); if (!fs.length) return;
        await encodePhotos(fs);
      } else if (kind === 'portfolio') {
        const fs = await chooseFiles('image/*', true);
        for (const f of fs) {
          if (cfg.portfolio.length >= l.portfolio) { BX.toast('وصلت للحد الأقصى. عايز مساحة أكتر؟ كلم BondX'); break; }
          cfg.portfolio.push({ src: addFile(await compressImage(f, { targetKB: l.imageKB })), cat: '' });
        }
        changed({ panel: true });
      }
    } catch (err) { BX.toast(err.message || 'حصلت مشكلة'); }
  }
  async function pickItem(key, f, i) {
    const [file] = await chooseFiles('image/*'); if (!file) return;
    try {
      get(key)[i][f] = addFile(await compressImage(file, { maxEdge: f === 'photo' ? 600 : 1600, targetKB: limits().imageKB }));
      changed({ panel: true });
    } catch (err) { BX.toast(err.message); }
  }
  async function pickBeforeAfter() {
    BX.toast('اختار صورة "قبل" الأول');
    const [b] = await chooseFiles('image/*'); if (!b) return;
    BX.toast('دلوقتي اختار صورة "بعد"');
    const [a] = await chooseFiles('image/*'); if (!a) return;
    try {
      const l = limits();
      cfg.beforeafter.push({ before: addFile(await compressImage(b, { targetKB: l.imageKB })), after: addFile(await compressImage(a, { targetKB: l.imageKB })), title: '' });
      if (!cfg.sections.find(s => s.id === 'beforeafter').on) cfg.sections.find(s => s.id === 'beforeafter').on = true;
      changed({ panel: true });
    } catch (err) { BX.toast(err.message); }
  }

  // ---------- video and photo encoding (progress screen from the lab) ----------
  /** Shows Bo in the progress frame while `work(signal, onProgress)` turns a file into frames, then uses them. */
  async function runEncode(title, work, done) {
    const w = document.createElement('div');
    w.id = 'work';
    // Bo sits inside a rounded-square progress frame that fills clockwise from the top.
    const SQ = 'M100 5H150A45 45 0 0 1 195 50V150A45 45 0 0 1 150 195H50A45 45 0 0 1 5 150V50A45 45 0 0 1 50 5Z';
    w.innerHTML = `<div class="work-in"><div class="bo-load"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="boLoadG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2D74F5"/><stop offset="1" stop-color="#14B8D5"/></linearGradient></defs><path class="bl-track" d="${SQ}"/><path class="bl-bar" d="${SQ}" pathLength="100"/></svg>
      <img class="bo-work" src="/bo/pose-thinking.webp" alt="" width="86" height="150"><span class="bl-pct" id="workPct">0%</span></div>
      <b>${title}</b><span id="workSub">بنقرا الملفات…</span>${window.BXBo ? window.BXBo.msg('', { id: 'boTip', cls: 'bo-work-msg' }) : '<p id="boTip"></p>'}<button class="btn ghost" type="button">إلغاء</button></div>`;
    document.body.appendChild(w);
    const signal = { cancelled: false };
    // Bo keeps the doctor company with short tips while the video gets ready.
    const tips = ['بجهّز ملفاتك على جهازك، ومفيش حاجة بتترفع غير لما تنشر.', 'خلّي الصفحة دي مفتوحة لحد ما أخلّص، الموضوع مش هياخد كتير.', 'بعد ما أخلّص، اسحب لتحت وشوف عيادتك بتتحرك مع السكرول.', 'الصور والفيديو اللي فيهم نور كويس بيطلعوا أحلى بكتير.'];
    let ti = 0;
    const tipEl = w.querySelector('#boTip');
    tipEl.textContent = tips[0];
    const tipT = setInterval(() => { tipEl.classList.add('is-fade'); setTimeout(() => { tipEl.textContent = tips[++ti % tips.length]; tipEl.classList.remove('is-fade'); }, 300); }, 5000);
    w.querySelector('button').addEventListener('click', () => { signal.cancelled = true; });
    const onProgress = (p, i, n, left) => {
      w.querySelector('.bl-bar').style.strokeDashoffset = 100 * (1 - p);
      w.querySelector('#workPct').textContent = Math.round(p * 100) + '%';
      w.querySelector('#workSub').textContent = `فريم ${i} من ${n}` + (i > 4 ? ` · فاضل حوالي ${Math.ceil(left)} ثانية` : '');
    };
    try {
      const out = await work(signal, onProgress);
      cfg.video = { w: out.w, h: out.h, dur: out.dur, count: out.count, segments: out.segments.map(x => ({ url: addFile(x.blob), from: x.from, count: x.count })), ...(out.photos ? { photos: out.photos } : {}) };
      videoGrp = null;
      changed({ panel: true });
      scrollTo(0, 0);
      done(out);
    } catch (err) {
      if (err.message !== 'cancelled') throw err;
    } finally {
      clearInterval(tipT);
      w.remove();
    }
  }

  async function encodeVideo(file) {
    const l = limits(), maxMB = l.videoMB || 300, maxSec = l.videoSec || 60;
    if (file.size > maxMB * 1048576) { BX.toast(`الفيديو أكبر من ${maxMB} ميجا. صوّره أقصر أو بجودة أقل وجرّب تاني.`, 6000); return; }
    try {
      await runEncode('بنجهّز الفيديو بتاعك',
        (signal, onProgress) => window.BXEncode(file, { frames: cfg.look.quality || 240, maxFrames: l.frames || 360, maxSec, signal, onProgress }),
        out => BX.toast(out.trimmed ? `الفيديو ${Math.round(out.trimmed)} ثانية، أخدنا أول ${maxSec} ثانية منه. اسحب لتحت وشوفه.` : 'الفيديو جاهز! اسحب لتحت وشوفه.', out.trimmed ? 6000 : 4000));
    } catch (err) {
      BX.toast(err.message === 'not_video' ? 'الملف ده مش فيديو. جرّب MP4 أو MOV.' : 'مقدرناش نقرا الفيديو ده. جرّب MP4 (H.264).', 5000);
    }
  }

  const photoWord = n => (n > 10 ? 'صورة' : 'صور'); // Arabic counts above ten take the singular
  async function encodePhotos(list) {
    const l = limits(), max = l.photos || 12;
    let fs = [...list].filter(f => f.type?.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|avif)$/i.test(f.name || ''));
    if (!fs.length) { BX.toast('اختار صور (JPG أو PNG).'); return; }
    const extra = fs.length > max;
    if (extra) fs = fs.slice(0, max);
    try {
      await runEncode(`بنجهّز ${fs.length} ${photoWord(fs.length)}`,
        (signal, onProgress) => window.BXEncodePhotos(fs, { frames: cfg.look.quality || 240, maxFrames: l.frames || 360, signal, onProgress }),
        () => BX.toast(extra ? `أخدنا أول ${max} ${photoWord(max)}، ده أقصى عدد. اسحب لتحت وشوفهم.` : 'الصور جاهزة! اسحب لتحت وشوفهم بتتحرك.', extra ? 6000 : 4000));
    } catch {
      BX.toast('مقدرناش نقرا الصور دي. جرّب صور JPG أو PNG.', 5000);
    }
  }

  async function askMoreSpace() {
    if (!me) { BX.toast('سجّل دخول الأول من "انشر موقعي"، وبعدين اطلب مساحة أكتر.'); return; }
    try {
      const r = await api('/api/bondx-lead', { method: 'POST', body: { kind: 'space', slug: site?.slug || null, phone: cfg.clinic.phone } });
      BX.toast(r.message);
    } catch (err) { BX.toast(err.message); }
  }

  // ---------- publish ----------
  const GOOGLE_SVG = '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  function missingRequired() {
    const bad = [];
    if (!cfg.clinic.name.trim()) bad.push('clinic.name');
    if (!/^\+?\d{8,15}$/.test(String(cfg.clinic.phone).replace(/[\s\-()]/g, ''))) bad.push('clinic.phone');
    return bad;
  }

  async function publish() {
    clearTimeout(saveT); await saveDraft();
    const bad = missingRequired();
    if (bad.length) {
      openPanel('data');
      bad.forEach(k => document.querySelector(`[data-k="${k}"]`)?.setAttribute('aria-invalid', 'true'));
      document.querySelector(`[data-k="${bad[0]}"]`)?.focus();
      BX.toast(bad.includes('clinic.name') ? 'اكتب اسم العيادة الأول' : 'اكتب رقم تليفون صح، أرقام بس');
      return;
    }
    if (!me) return loginStep();
    if (editSlug) return doPublish(editSlug);
    if (me.canCreate === false) return window.BXUI.limitModal();
    slugStep();
  }

  function loginStep() {
    const m = modal(`
      <h2>خطوة أخيرة: سجّل دخول علشان ننشر موقعك</h2>
      <p>تعديلاتك محفوظة على الجهاز ده ومش هتضيع.</p>
      <a class="gbtn" href="/api/auth/google?next=${encodeURIComponent('/edit?publish=1')}">${GOOGLE_SVG} كمّل بحساب جوجل</a>
      ${methods.email ? `<div class="or">أو بالإيميل</div>
      <form class="ed-row" id="mailForm" style="flex-wrap:nowrap"><input class="ed-in ltr" type="email" required placeholder="you@mail.com" autocomplete="email" style="flex:1"><button class="ed-btn" type="submit">ابعت رابط</button></form>
      <p class="muted" id="mailMsg"></p>` : ''}`);
    m.el.querySelector('#mailForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const email = e.target.querySelector('input').value.trim();
      try {
        await api('/api/auth/email', { method: 'POST', body: { email, next: '/edit?publish=1' } });
        m.el.querySelector('#mailMsg').textContent = 'بعتنالك رابط على الإيميل، افتحه من نفس الجهاز ده.';
      } catch (err) { m.el.querySelector('#mailMsg').textContent = err.message; }
    });
  }

  function suggestSlug() {
    const latin = cfg.clinic.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (latin.length >= 3) return latin.slice(0, 32).replace(/-+$/, '');
    const fromEmail = (me?.email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return fromEmail.length >= 3 ? ('dr-' + fromEmail).slice(0, 32).replace(/-+$/, '') : '';
  }

  function slugStep() {
    const host = info.siteMode === 'host';
    const m = modal(`
      <h2>اختار رابط موقعك</h2>
      <p>حروف إنجليزي صغيرة وأرقام وشرطة. مثلًا dr-ahmed</p>
      <div class="slug">${host ? '' : `<span>${esc(info.appHost)}/s/</span>`}<input id="slugIn" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="32" value="${esc(suggestSlug())}" autofocus>${host ? `<span>.${esc(info.rootDomain)}</span>` : ''}</div>
      <p class="muted" id="slugMsg" role="status"></p>
      <button class="btn" type="button" id="slugGo" disabled>انشر موقعي</button>`);
    const input = m.el.querySelector('#slugIn'), msg = m.el.querySelector('#slugMsg'), go = m.el.querySelector('#slugGo');
    let t = 0, seq = 0;
    const check = async () => {
      const v = input.value.trim().toLowerCase(), my = ++seq;
      go.disabled = true;
      if (!v) { msg.textContent = ''; return; }
      const r = await api(`/api/slug-check?slug=${encodeURIComponent(v)}`).catch(() => ({ ok: false, message: 'مقدرناش نتأكد، جرّب تاني.' }));
      if (my !== seq) return;
      msg.className = r.ok ? 'ok' : 'warn';
      msg.textContent = r.ok ? 'الاسم ده متاح ✓' : r.message;
      go.disabled = !r.ok;
    };
    input.addEventListener('input', () => { input.value = input.value.toLowerCase().replace(/[^a-z0-9-]/g, ''); clearTimeout(t); t = setTimeout(check, 300); });
    go.addEventListener('click', async () => {
      go.disabled = true;
      try {
        await api('/api/sites', { method: 'POST', body: { slug: input.value.trim(), config: stripLocal(cfg) } });
        m.close();
        await doPublish(input.value.trim(), true);
      } catch (err) {
        if (err.body?.error === 'too_many_sites') { m.close(); window.BXUI.limitModal(err.message); return; }
        msg.className = 'warn'; msg.textContent = err.message; go.disabled = false;
      }
    });
    check();
  }

  /** A copy of the config without local media (the server only accepts uploaded /m/ files). */
  function stripLocal(c) {
    return JSON.parse(JSON.stringify(c), (k, v) => (typeof v === 'string' && v.startsWith('local:') ? (uploaded[v.slice(6)] || '') : v));
  }

  async function doPublish(slug, isNew) {
    const pending = [...new Set(JSON.stringify(cfg).match(/local:[a-z0-9]+/g) || [])].map(x => x.slice(6)).filter(id => !uploaded[id] && files[id]);
    const total = pending.reduce((a, id) => a + files[id].size, 0) || 1;
    const m = modal(`<img class="bo-hero" src="/bo/pose-website.webp" alt="" width="121" height="130"><h2>بننشر موقعك…</h2><div class="pbar"><i id="pb"></i></div><p class="muted" id="pmsg">${pending.length ? `بنرفع ${pending.length} ملف` : 'لحظة واحدة'}</p>`, { closable: false });
    const pb = m.el.querySelector('#pb'), pmsg = m.el.querySelector('#pmsg');
    let sent = 0;
    try {
      // Video segments carry the group id so the server can replace the old video.
      const videoIds = new Set((cfg.video?.segments || []).map(s => s.url.startsWith('local:') ? s.url.slice(6) : null).filter(Boolean));
      if (videoIds.size && !videoGrp) videoGrp = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
      const segIndex = id => (cfg.video?.segments || []).findIndex(s => s.url === 'local:' + id);
      for (const id of pending) {
        const blob = files[id];
        const isVideo = videoIds.has(id);
        const q = isVideo ? `kind=video&grp=${videoGrp}&n=${segIndex(id)}` : 'kind=image';
        const r = await api(`/api/sites/${slug}/media?${q}`, { method: 'POST', raw: blob, type: isVideo ? 'application/octet-stream' : blob.type });
        uploaded[id] = r.url;
        sent += blob.size;
        pb.style.width = Math.round((sent / total) * 90) + '%';
        pmsg.textContent = `اترفع ${Math.round((sent / total) * 100)}%`;
        await saveDraft();
      }
      pmsg.textContent = 'بنحفظ…';
      const out = await api(`/api/sites/${slug}`, { method: 'PUT', body: { config: stripLocal(cfg), publish: true } });
      pb.style.width = '100%';
      site = out;
      // The server copy is now the truth: swap local refs for uploaded ones and clear the draft.
      cfg = out.config; files = {}; uploaded = {}; videoGrp = null;
      urls.forEach(u => URL.revokeObjectURL(u)); urls.clear();
      await DB.del(DRAFT_KEY).catch(() => {});
      m.close();
      if (isNew) {
        history.replaceState(null, '', `/edit/${slug}`);
        location.replace(`/edit/${slug}?ready=1`);
        return;
      }
      BX.render(cfg); renderPanel();
      BX.toast('اتنشرت التعديلات ✓');
    } catch (err) {
      m.close();
      if (err instanceof ApiError && err.status === 401) { me = null; return loginStep(); }
      if (err instanceof ApiError && err.status === 413) {
        const lm = modal(`<h2>${esc(err.message.replace(' عايز مساحة أكتر؟ كلم BondX', ''))}</h2>${limitBox()}`);
        lm.el.querySelector('[data-more]').addEventListener('click', async () => { await askMoreSpace(); lm.close(); });
        return;
      }
      BX.toast(err.message || 'حصلت مشكلة، جرّب تاني.', 5000);
    }
  }

  // ---------- "your site is ready" ----------
  async function readyScreen() {
    const url = site.url;
    const m = modal(`
      <img class="bo-hero" src="/bo/pose-thumbs.webp" alt="" width="70" height="130">
      <h2>موقعك جاهز 🎉</h2>
      ${window.BXBo ? window.BXBo.msg('مبروك! ابعت الرابط لمرضاك، واطبع الـ QR وحطه على مكتب الاستقبال.', { cls: 'bo-ready-msg' }) : ''}
      <div class="ready-link"><a href="${esc(url)}" target="_blank" rel="noopener">${esc(url.replace(/^https?:\/\//, ''))}</a><button class="ed-btn sm" type="button" data-copy>انسخ</button></div>
      <div class="qrbox"><img src="/qr.svg?d=${encodeURIComponent(url)}" alt="QR"></div>
      <div class="ed-row" style="justify-content:center">
        <a class="btn" href="${esc(url)}" target="_blank" rel="noopener">افتح موقعي</a>
        <a class="btn ghost" href="https://wa.me/?text=${encodeURIComponent('شوف موقع عيادتنا: ' + url)}" target="_blank" rel="noopener">ابعته على واتساب</a>
      </div>
      <div class="grp"><h4>توصلك الحجوزات على تليجرام؟ (اختياري)</h4>
        <p class="muted" id="tgMsg">${site.telegram.linked ? 'تليجرام مربوط ✓' : 'كل حجز جديد هيوصلك رسالة فيها زراير تغيّر حالته.'}</p>
        ${site.telegram.linked ? '' : `<button class="ed-btn" type="button" id="tgGo">اربط تليجرام</button>`}
      </div>
      <div class="ed-row" style="justify-content:center"><a class="ed-btn" href="/dashboard">لوحة التحكم</a><button class="ed-btn" type="button" data-close-ready>كمّل تعديل</button></div>`);
    m.el.querySelector('[data-copy]').addEventListener('click', e => copy(url, e.target));
    m.el.querySelector('[data-close-ready]').addEventListener('click', m.close);
    m.el.querySelector('#tgGo')?.addEventListener('click', () => connectTelegram(m.el.querySelector('#tgMsg'), m.el.querySelector('#tgGo')));
  }

  async function connectTelegram(msg, btn) {
    try {
      const w = window.open('about:blank', '_blank');
      const r = await api(`/api/sites/${site.slug}/telegram`, { method: 'POST' });
      if (w) w.location.href = r.link; else location.href = r.link;
      msg.textContent = 'افتح البوت في تليجرام واضغط Start. هنستنى هنا…';
      btn.disabled = true;
      for (let i = 0; i < 60; i++) {
        await new Promise(r => setTimeout(r, 3000));
        const s = await api(`/api/sites/${site.slug}/telegramstatus`).catch(() => null);
        if (s?.linked) { msg.textContent = 'تليجرام اتربط ✓'; btn.remove(); return; }
      }
      btn.disabled = false;
    } catch (err) { msg.textContent = err.message; }
  }

  // ---------- builder + preview ----------
  window.BXBuilder.init({
    cfg: () => cfg, limits, changed, addFile, chooseFiles, compressImage, limitBox,
    toast: m => BX.toast(m), openPanel, renderPanel, coverBottom,
    isOpen: () => !$('#ed').classList.contains('closed'),
    renderPanelSoft: () => { if (!$('#ed').contains(document.activeElement)) renderPanel(); },
    siteUrl: () => site?.url || '',
  });
  BX.previewState = () => ({ cfg, media: BX.media, pageId: BX.pageId || null, palettes: info?.palettes || BX.boot.palettes });

  function openPreview(dev) {
    closePanel();
    const sizes = { phone: [390, 844], desktop: [1366, 820] };
    const w = document.createElement('div');
    w.id = 'pv';
    w.innerHTML = `<div class="pv-bar">
        <div class="ed-dev"><button type="button" data-d="phone" aria-pressed="${dev === 'phone'}">موبايل</button><button type="button" data-d="desktop" aria-pressed="${dev === 'desktop'}">كمبيوتر</button></div>
        <span class="muted">معاينة، زي ما المريض هيشوفها</span>
        <button class="ed-x" type="button" data-pv-x aria-label="اقفل">✕</button></div>
      <div class="pv-stage"><div class="pv-frame"><iframe title="معاينة"></iframe></div></div>`;
    document.body.appendChild(w);
    document.documentElement.classList.add('locked');
    const frame = w.querySelector('.pv-frame'), ifr = w.querySelector('iframe'), stage = w.querySelector('.pv-stage');
    const fit = () => {
      const [fw, fh] = sizes[dev];
      const k = Math.min(1, (stage.clientWidth - 24) / fw, (stage.clientHeight - 24) / fh);
      frame.style.width = fw + 'px'; frame.style.height = fh + 'px';
      frame.style.transform = `translate(-50%,-50%) scale(${k})`;
      frame.className = 'pv-frame ' + dev;
      w.querySelectorAll('[data-d]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.d === dev)));
    };
    ifr.src = location.pathname + '?preview=1';
    fit();
    const onResize = () => fit();
    addEventListener('resize', onResize);
    const close = () => { w.remove(); document.documentElement.classList.remove('locked'); removeEventListener('resize', onResize); removeEventListener('keydown', key); };
    const key = e => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', key);
    w.addEventListener('click', e => {
      if (e.target.closest('[data-pv-x]')) return close();
      const b = e.target.closest('[data-d]'); if (b && b.dataset.d !== dev) { dev = b.dataset.d; fit(); ifr.src = location.pathname + '?preview=1'; }
    });
  }

  start().then(() => {
    if (params.get('ready') === '1' && site) { history.replaceState(null, '', location.pathname); readyScreen(); }
    if (cfg.clinic.logo) suggestFromLogo();
  }).catch(err => {
    console.error(err);
    if (err instanceof ApiError && err.status === 401) location.href = `/api/auth/google?next=${encodeURIComponent(location.pathname)}`;
    else BX.toast('مقدرناش نفتح المحرر. اعمل ريفرش للصفحة.', 8000);
  });
})();
