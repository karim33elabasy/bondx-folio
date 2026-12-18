// Page builder for the editor: free sections made of elements (title, text, image, button, video, card,
// review, divider, space), extra pages, drag and drop from the panel onto the live page, and text editing
// right on the page. editor.js owns the config and calls in through window.BXBuilder.
(() => {
  'use strict';
  const BX = window.BX;
  const { esc } = window.BXUI;
  const $ = s => document.querySelector(s);
  let E = null; // editor API, set by init()

  const ar = () => (E?.cfg().lang !== 'en');
  const T = (a, e) => (ar() ? a : e);

  // ---------- elements ----------
  const ELEMENTS = [
    ['heading', 'عنوان', 'Title', 'T'],
    ['text', 'نص', 'Text', '¶'],
    ['image', 'صورة', 'Image', '🖼'],
    ['button', 'زرار', 'Button', '⬭'],
    ['video', 'فيديو يوتيوب', 'YouTube', '▶'],
    ['card', 'كارت', 'Card', '▤'],
    ['quote', 'رأي مريض', 'Review', '❝'],
    ['divider', 'خط فاصل', 'Divider', '―'],
    ['spacer', 'مسافة', 'Space', '↕'],
  ];
  const elName = t => { const e = ELEMENTS.find(x => x[0] === t); return e ? `${e[3]} ${T(e[1], e[2])}` : t; };

  function newItem(t) {
    switch (t) {
      case 'heading': return { t, text: T('عنوان جديد', 'New title'), size: 'l', w: 'full' };
      case 'text': return { t, text: T('اكتب هنا اللي عايز تقوله لمرضاك.', 'Write what you want your patients to know.'), w: '' };
      case 'image': return { t, src: '', caption: '', w: '' };
      case 'button': return { t, text: T('احجز دلوقتي', 'Book now'), link: '#booking', style: 'pri', w: '' };
      case 'video': return { t, yt: '', w: 'full' };
      case 'card': return { t, src: '', title: T('عنوان الكارت', 'Card title'), text: T('وصف قصير.', 'A short description.'), w: '' };
      case 'quote': return { t, text: T('تجربة ممتازة والدكتور شرح كل حاجة.', 'Great experience, the doctor explained everything.'), name: T('اسم المريض', 'Patient name'), w: '' };
      case 'divider': return { t, w: 'full' };
      case 'spacer': return { t, h: 40, w: 'full' };
    }
    return null;
  }

  // ---------- section templates ----------
  const rid = p => p + Math.random().toString(36).slice(2, 10);
  const TEMPLATES = [
    ['blank', 'فاضي', 'Blank', () => ({ cols: 1, items: [] })],
    ['textimg', 'كلام وصورة', 'Text and image', () => ({ cols: 2, items: [newItem('heading'), newItem('text'), newItem('image')] })],
    ['cards', '3 كروت', '3 cards', () => ({ cols: 3, items: [newItem('heading'), newItem('card'), newItem('card'), newItem('card')] })],
    ['gallery', 'معرض صور', 'Gallery', () => ({ cols: 3, items: [{ ...newItem('heading'), text: T('من شغلنا', 'Our work') }, newItem('image'), newItem('image'), newItem('image')] })],
    ['video', 'فيديو', 'Video', () => ({ cols: 1, items: [newItem('heading'), newItem('video')] })],
    ['cta', 'دعوة للحجز', 'Call to action', () => ({ cols: 1, bg: 'accent', align: 'center', items: [{ ...newItem('heading'), text: T('جاهز لابتسامة جديدة؟', 'Ready for a new smile?') }, { ...newItem('text'), w: 'full' }, newItem('button')] })],
    ['reviews', 'آراء المرضى', 'Reviews', () => ({ cols: 2, items: [{ ...newItem('heading'), text: T('مرضانا بيقولوا', 'What patients say') }, newItem('quote'), newItem('quote')] })],
  ];
  function newSection(kind) {
    const tp = (TEMPLATES.find(x => x[0] === kind) || TEMPLATES[0])[3]();
    return { id: rid('c'), on: true, kind: 'custom', name: T((TEMPLATES.find(x => x[0] === kind) || TEMPLATES[0])[1], (TEMPLATES.find(x => x[0] === kind) || TEMPLATES[0])[2]), cols: 1, bg: 'none', bgImg: '', align: 'start', ...tp };
  }

  // ---------- where we are ----------
  const curPage = () => (BX.pageId ? (E.cfg().pages || []).find(p => p.id === BX.pageId) : null);
  /** The section list being edited: home sections or the current page's. */
  const curSections = () => (curPage() ? curPage().sections : E.cfg().sections);
  function findSection(id) {
    const c = E.cfg();
    for (const list of [c.sections, ...(c.pages || []).map(p => p.sections)]) {
      const i = list.findIndex(s => s.id === id);
      if (i >= 0) return { list, i, s: list[i] };
    }
    return null;
  }
  const customCount = list => list.filter(s => s.kind === 'custom').length;

  let openSec = null;   // section id expanded in the panel
  let openItem = null;  // "secId:index" expanded in the panel
  let selected = null;  // {sec, i} selected on the page

  // ---------- panel: sections tab ----------
  const seg = (name, opts, cur, extra = '') => `<div class="seg" role="radiogroup">${opts.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${String(cur) === String(v) ? 'checked' : ''} ${extra}><span>${t}</span></label>`).join('')}</div>`;
  const fld = (label, html) => `<label class="fld"><span>${label}</span>${html}</label>`;

  function pagePicker() {
    const c = E.cfg(), pages = c.pages || [];
    return `<div class="pg-pick"><label class="fld"><span>${T('بتعدّل في', 'Editing')}</span>
      <select class="ed-in" data-b="page-pick"><option value="">${T('الصفحة الرئيسية', 'Home page')}</option>${pages.map(p => `<option value="${esc(p.id)}" ${p.id === BX.pageId ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label>
      <button class="ed-btn sm" type="button" data-b="go-pages">${T('الصفحات', 'Pages')}</button></div>`;
  }

  function palette() {
    return `<div class="bl-pal" aria-label="${T('العناصر', 'Elements')}">${ELEMENTS.map(([t]) => `<button type="button" class="bl-chip" data-el="${t}">${elName(t)}</button>`).join('')}</div>`;
  }

  function sectionsTab(builtinRow) {
    const l = E.limits(), list = curSections(), page = curPage();
    const n = customCount(list), full = n >= l.sections;
    return `${pagePicker()}
      <div class="grp bl-help"><b>${T('ازاي تبني', 'How to build')}</b><span class="muted">${T('اسحب أي عنصر من تحت على مكانه في الصفحة، أو دوس عليه يتضاف للسكشن المفتوح. دوس على أي كلام في الصفحة وعدّله مكانه.', 'Drag any element onto the page, or tap it to add it to the open section. Tap any text on the page to edit it in place.')}</span>${palette()}</div>
      <div class="sec-list" id="secList">${list.map((s, i) => s.kind === 'custom' ? customRow(s, i, list.length) : (page ? '' : builtinRow(s, i))).join('')}</div>
      ${full ? E.limitBox() : `<button class="ed-btn pri" type="button" data-b="add-sec">+ ${T('سكشن جديد', 'New section')}</button>`}
      <p class="muted">${n} ${T('من', 'of')} ${l.sections} ${T('سكشن حر في الصفحة دي', 'free sections on this page')}</p>`;
  }

  function customRow(s, i, len) {
    const open = openSec === s.id;
    return `<div class="sec-item custom" data-i="${i}" data-sid="${esc(s.id)}">
      <div class="sec-top">
        <button class="handle" type="button" aria-label="${T('اسحب علشان ترتّب', 'Drag to reorder')}">⋮⋮</button>
        <span class="nm">${esc(s.name || T('سكشن', 'Section'))} <small class="tag">${T('حر', 'free')}</small></span>
        <button class="mv" type="button" data-mv="-1" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="mv" type="button" data-mv="1" ${i === len - 1 ? 'disabled' : ''}>↓</button>
        <span class="switch"><input type="checkbox" data-sec-on aria-label="${esc(s.name)}" ${s.on ? 'checked' : ''}><i></i></span>
        <button class="ex" type="button" data-b="open-sec" data-sid="${esc(s.id)}" aria-expanded="${open}">${open ? '−' : '✎'}</button>
      </div>
      ${open ? `<div class="sec-body">${customEditor(s)}</div>` : ''}
    </div>`;
  }

  function customEditor(s) {
    const l = E.limits(), full = s.items.length >= l.items;
    return `
      ${fld(T('اسم السكشن (بيظهر في اللوحة بس)', 'Section name (panel only)'), `<input class="ed-in" data-bs="name" data-sid="${esc(s.id)}" value="${esc(s.name)}" maxlength="60">`)}
      <span class="muted">${T('الأعمدة', 'Columns')}</span>${seg('cols-' + s.id, [[1, T('عمود', '1')], [2, T('عمودين', '2')], [3, T('3 أعمدة', '3')]], s.cols, `data-bs="cols" data-sid="${esc(s.id)}"`)}
      <span class="muted">${T('الخلفية', 'Background')}</span>${seg('bg-' + s.id, [['none', T('بدون', 'None')], ['panel', T('رمادي', 'Soft')], ['accent', T('لون', 'Colour')], ['image', T('صورة', 'Image')]], s.bg, `data-bs="bg" data-sid="${esc(s.id)}"`)}
      ${s.bg === 'image' ? `<div class="ed-row">${s.bgImg ? `<img class="thumb" src="${esc(BX.media(s.bgImg))}" alt="">` : '<div class="thumb"></div>'}<button class="ed-btn sm" type="button" data-b="bg-img" data-sid="${esc(s.id)}">${s.bgImg ? T('غيّر الصورة', 'Change image') : T('ارفع صورة', 'Upload image')}</button></div>` : ''}
      <span class="muted">${T('المحاذاة', 'Alignment')}</span>${seg('al-' + s.id, [['start', T('عادي', 'Start')], ['center', T('في النص', 'Center')]], s.align, `data-bs="align" data-sid="${esc(s.id)}"`)}
      <h4>${T('العناصر', 'Elements')}</h4>
      <div class="bl-items" data-sid="${esc(s.id)}">${s.items.map((it, i) => itemRow(s, it, i)).join('') || `<p class="muted">${T('لسه فاضي. ضيف عناصر من تحت.', 'Empty. Add elements below.')}</p>`}</div>
      ${full ? E.limitBox() : `<div class="bl-add"><span class="muted">${T('ضيف هنا:', 'Add here:')}</span>${ELEMENTS.map(([t]) => `<button type="button" class="bl-chip sm" data-el="${t}" data-sid="${esc(s.id)}">${elName(t)}</button>`).join('')}</div>`}
      <p class="muted">${s.items.length} ${T('من', 'of')} ${l.items} ${T('عنصر', 'elements')}</p>
      <div class="ed-row"><button class="ed-btn sm" type="button" data-b="dup-sec" data-sid="${esc(s.id)}">${T('كرّر السكشن', 'Duplicate')}</button>
        <button class="ed-btn sm danger" type="button" data-b="del-sec" data-sid="${esc(s.id)}">${T('امسح السكشن', 'Delete section')}</button></div>`;
  }

  function itemRow(s, it, i) {
    const key = `${s.id}:${i}`, open = openItem === key;
    const sum = esc(String(it.text || it.title || it.caption || it.name || '').slice(0, 40));
    return `<div class="bl-it${open ? ' open' : ''}" data-sid="${esc(s.id)}" data-i="${i}">
      <div class="bl-it-top">
        <span class="bl-t">${elName(it.t)}</span><span class="bl-sum">${sum}</span>
        <button class="mv" type="button" data-b="it-mv" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="↑">↑</button>
        <button class="mv" type="button" data-b="it-mv" data-d="1" ${i === s.items.length - 1 ? 'disabled' : ''} aria-label="↓">↓</button>
        ${['divider'].includes(it.t) ? '' : `<button class="ex" type="button" data-b="it-open" aria-expanded="${open}">${open ? '−' : '✎'}</button>`}
        <button class="ex danger" type="button" data-b="it-del" aria-label="${T('امسح', 'Delete')}">✕</button>
      </div>
      ${open ? `<div class="bl-it-body">${itemFields(s, it, i)}</div>` : ''}
    </div>`;
  }

  function itemFields(s, it, i) {
    const a = f => `data-bi="${f}" data-sid="${esc(s.id)}" data-i="${i}"`;
    const inp = (f, label, attrs = '') => fld(label, `<input class="ed-in" ${a(f)} value="${esc(it[f] ?? '')}" ${attrs}>`);
    const area = (f, label) => fld(label, `<textarea class="ed-in" rows="4" ${a(f)}>${esc(it[f] ?? '')}</textarea>`);
    const img = label => `<div class="ed-row">${it.src ? `<img class="thumb" src="${esc(BX.media(it.src))}" alt="">` : '<div class="thumb"></div>'}<button class="ed-btn sm" type="button" data-b="it-img" data-sid="${esc(s.id)}" data-i="${i}">${it.src ? T('غيّر الصورة', 'Change') : label}</button></div>`;
    const wide = s.cols > 1 && !['divider', 'spacer'].includes(it.t)
      ? `<label class="ed-row" style="justify-content:space-between"><span>${T('بعرض السكشن كله', 'Full width')}</span><span class="switch"><input type="checkbox" ${a('w')} ${it.w === 'full' ? 'checked' : ''}><i></i></span></label>` : '';
    let h = '';
    switch (it.t) {
      case 'heading': h = inp('text', T('العنوان', 'Title'), 'maxlength="200"') + seg(`sz-${s.id}-${i}`, [['l', T('كبير', 'Large')], ['m', T('متوسط', 'Medium')]], it.size, a('size')); break;
      case 'text': h = area('text', T('الكلام', 'Text')); break;
      case 'image': h = img(T('ارفع صورة', 'Upload image')) + inp('caption', T('وصف تحت الصورة (اختياري)', 'Caption (optional)'), 'maxlength="140"'); break;
      case 'button': {
        const pages = E.cfg().pages || [];
        const isUrl = !['#booking', '#top', 'wa', 'tel'].includes(it.link) && !String(it.link).startsWith('page:');
        h = inp('text', T('كلام الزرار', 'Label'), 'maxlength="40"')
          + fld(T('بيودّي على', 'Goes to'), `<select class="ed-in" ${a('link-kind')}>
            <option value="#booking" ${it.link === '#booking' ? 'selected' : ''}>${T('فورم الحجز', 'Booking form')}</option>
            <option value="wa" ${it.link === 'wa' ? 'selected' : ''}>${T('واتساب', 'WhatsApp')}</option>
            <option value="tel" ${it.link === 'tel' ? 'selected' : ''}>${T('اتصال بالعيادة', 'Call the clinic')}</option>
            <option value="#top" ${it.link === '#top' ? 'selected' : ''}>${T('أول الصفحة', 'Top of page')}</option>
            ${pages.map(p => `<option value="page:${esc(p.id)}" ${it.link === 'page:' + p.id ? 'selected' : ''}>${T('صفحة', 'Page')}: ${esc(p.title)}</option>`).join('')}
            <option value="url" ${isUrl ? 'selected' : ''}>${T('لينك تاني', 'Another link')}</option></select>`)
          + (isUrl ? inp('link', T('اللينك (يبدأ بـ https://)', 'Link (https://)'), 'type="url" class="ltr" placeholder="https://"') : '')
          + seg(`st-${s.id}-${i}`, [['pri', T('مليان', 'Solid')], ['ghost', T('شفاف', 'Outline')]], it.style, a('style'));
        break;
      }
      case 'video': h = inp('yt', T('لينك الفيديو على يوتيوب', 'YouTube link'), 'type="url" placeholder="https://youtu.be/..."') + `<p class="muted">${T('الفيديو مش بياخد من مساحتك، بيشتغل من يوتيوب.', 'Videos play from YouTube and use none of your storage.')}</p>`; break;
      case 'card': h = img(T('صورة (اختياري)', 'Image (optional)')) + inp('title', T('العنوان', 'Title'), 'maxlength="100"') + area('text', T('الوصف', 'Text')); break;
      case 'quote': h = area('text', T('الرأي', 'Review')) + inp('name', T('الاسم', 'Name'), 'maxlength="80"'); break;
      case 'spacer': h = fld(`${T('المسافة', 'Height')}: ${it.h}px`, `<input type="range" min="8" max="200" step="8" ${a('h')} value="${it.h}">`); break;
    }
    return h + wide;
  }

  // ---------- panel: pages tab ----------
  function pagesTab() {
    const c = E.cfg(), l = E.limits(), pages = c.pages || [], full = pages.length >= l.pages;
    const base = E.siteUrl();
    return `<p class="muted">${T('الصفحة الرئيسية فيها الفيديو. ضيف صفحات تانية للعروض أو الخدمات أو أي حاجة، وكل صفحة تبنيها بالسكاشن الحرة.', 'The home page has the video. Add more pages for offers, services or anything, built from free sections.')}</p>
      <div class="item"><div class="ed-row" style="justify-content:space-between"><b>${T('الصفحة الرئيسية', 'Home page')}</b>
        <button class="ed-btn sm${BX.pageId ? '' : ' pri'}" type="button" data-b="edit-page" data-pid="">${BX.pageId ? T('عدّلها', 'Edit') : T('بتعدّلها دلوقتي', 'Editing')}</button></div></div>
      ${pages.map((p, i) => `<div class="item">
        <button class="ed-btn danger sm rm" type="button" data-b="del-page" data-pid="${esc(p.id)}" aria-label="${T('امسح', 'Delete')}">✕</button>
        ${fld(T('اسم الصفحة', 'Page name'), `<input class="ed-in" data-bp="title" data-pid="${esc(p.id)}" value="${esc(p.title)}" maxlength="60">`)}
        ${fld(T('الرابط', 'Address'), `<div class="slug sm"><span dir="ltr">/p/</span><input class="ed-in ltr" data-bp="slug" data-pid="${esc(p.id)}" value="${esc(p.slug)}" maxlength="30" autocapitalize="off" spellcheck="false"></div>`)}
        <label class="ed-row" style="justify-content:space-between"><span>${T('ظاهرة في الموقع', 'Visible')}</span><span class="switch"><input type="checkbox" data-bp="on" data-pid="${esc(p.id)}" ${p.on !== false ? 'checked' : ''}><i></i></span></label>
        <div class="ed-row"><button class="ed-btn sm${BX.pageId === p.id ? ' pri' : ''}" type="button" data-b="edit-page" data-pid="${esc(p.id)}">${BX.pageId === p.id ? T('بتعدّلها دلوقتي', 'Editing') : T('عدّل الصفحة', 'Edit page')}</button>
          ${base ? `<a class="ed-btn sm" href="${esc(base)}/p/${esc(p.slug)}" target="_blank" rel="noopener">${T('افتحها', 'Open')}</a>` : ''}
          <span class="muted">${p.sections.length} ${T('سكشن', 'sections')}</span></div>
      </div>`).join('')}
      ${full ? E.limitBox() : `<button class="ed-btn pri" type="button" data-b="add-page">+ ${T('صفحة جديدة', 'New page')}</button>`}
      <p class="muted">${pages.length} ${T('من', 'of')} ${l.pages} ${T('صفحات', 'pages')}</p>`;
  }

  // ---------- actions ----------
  function setPage(id) {
    BX.pageId = id || null;
    selected = null;
    E.changed({ panel: true });
    scrollTo({ top: 0 });
  }

  function addSection(kind) {
    const list = curSections();
    if (customCount(list) >= E.limits().sections) return E.toast(T('وصلت للحد الأقصى للسكاشن في الصفحة دي.', 'Section limit reached for this page.'));
    const s = newSection(kind);
    // Free sections go above the booking form on the home page.
    const bi = list.findIndex(x => x.id === 'booking');
    list.splice(!curPage() && bi >= 0 ? bi : list.length, 0, s);
    openSec = s.id; openItem = null;
    E.changed({ panel: true });
    setTimeout(() => document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  }

  function chooseTemplate() {
    const m = window.BXUI.modal(`<h2>${T('سكشن جديد', 'New section')}</h2><p>${T('اختار شكل تبدأ بيه، وتقدر تغيّر كل حاجة بعدين.', 'Pick a starting layout. You can change everything later.')}</p>
      <div class="tpl-grid">${TEMPLATES.map(([k, a, e]) => `<button type="button" class="tpl" data-tpl-k="${k}"><i class="tp-${k}"></i><span>${T(a, e)}</span></button>`).join('')}</div>`);
    m.el.querySelector('.tpl-grid').addEventListener('click', ev => { const b = ev.target.closest('[data-tpl-k]'); if (b) { m.close(); addSection(b.dataset.tplK); } });
  }

  function addItem(secId, t, at) {
    const f = findSection(secId); if (!f) return false;
    if (f.s.items.length >= E.limits().items) { E.toast(T('وصلت للحد الأقصى للعناصر في السكشن ده.', 'Element limit reached for this section.')); return false; }
    const it = newItem(t); if (!it) return false;
    const idx = at == null ? f.s.items.length : Math.max(0, Math.min(at, f.s.items.length));
    f.s.items.splice(idx, 0, it);
    openSec = secId; openItem = `${secId}:${idx}`; selected = { sec: secId, i: idx };
    E.changed({ panel: true });
    if (t === 'image' || t === 'card') setTimeout(() => pickImage(secId, idx, 'src', true), 50);
    return true;
  }

  function moveItem(fromSec, fromI, toSec, toI) {
    const a = findSection(fromSec), b = findSection(toSec); if (!a || !b) return;
    if (a.s !== b.s && b.s.items.length >= E.limits().items) return E.toast(T('السكشن ده مليان.', 'That section is full.'));
    const [it] = a.s.items.splice(fromI, 1);
    if (a.s === b.s && toI > fromI) toI--;
    b.s.items.splice(Math.max(0, Math.min(toI, b.s.items.length)), 0, it);
    selected = { sec: toSec, i: b.s.items.indexOf(it) };
    openSec = toSec; openItem = `${toSec}:${selected.i}`;
    E.changed({ panel: true });
  }

  async function pickImage(secId, i, field, auto) {
    const f = findSection(secId); if (!f) return;
    const [file] = await E.chooseFiles('image/*');
    if (!file) { if (auto) E.toast(T('تقدر ترفع الصورة بعدين من على الصفحة.', 'You can upload the image later from the page.')); return; }
    try {
      const blob = await E.compressImage(file, { maxEdge: 1600, targetKB: E.limits().imageKB });
      if (i == null) f.s[field] = E.addFile(blob); else f.s.items[i][field] = E.addFile(blob);
      E.changed({ panel: true });
    } catch (err) { E.toast(err.message); }
  }

  // ---------- panel events (called by editor.js) ----------
  function onClick(t) {
    const d = t.dataset;
    if (d.el && !t.dataset.dragged) {
      // Tap on an element: add it to the section open in the panel, or the selected one, or a new section.
      const target = d.sid || openSec || selected?.sec || [...curSections()].reverse().find(s => s.kind === 'custom')?.id;
      if (target) addItem(target, d.el);
      else { addSection('blank'); addItem(openSec, d.el); }
      return true;
    }
    switch (d.b) {
      case 'add-sec': chooseTemplate(); return true;
      case 'open-sec': openSec = openSec === d.sid ? null : d.sid; openItem = null; E.renderPanel(); if (openSec) document.getElementById(openSec)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return true;
      case 'del-sec': {
        const f = findSection(d.sid); if (!f) return true;
        if (f.s.items.length && !confirm(T('تمسح السكشن ده بكل اللي فيه؟', 'Delete this section and everything in it?'))) return true;
        f.list.splice(f.i, 1); openSec = null; E.changed({ panel: true }); return true;
      }
      case 'dup-sec': {
        const f = findSection(d.sid); if (!f) return true;
        if (customCount(f.list) >= E.limits().sections) { E.toast(T('وصلت للحد الأقصى للسكاشن.', 'Section limit reached.')); return true; }
        const copy = { ...JSON.parse(JSON.stringify(f.s)), id: rid('c') };
        f.list.splice(f.i + 1, 0, copy); openSec = copy.id; E.changed({ panel: true }); return true;
      }
      case 'bg-img': pickImage(d.sid, null, 'bgImg'); return true;
    }
    const row = t.closest('.bl-it');
    if (row) {
      const sid = row.dataset.sid, i = +row.dataset.i, f = findSection(sid);
      if (!f) return true;
      if (d.b === 'it-open') { openItem = openItem === `${sid}:${i}` ? null : `${sid}:${i}`; selected = { sec: sid, i }; E.renderPanel(); markSelected(); return true; }
      if (d.b === 'it-del') { f.s.items.splice(i, 1); openItem = null; selected = null; E.changed({ panel: true }); return true; }
      if (d.b === 'it-mv') { const j = i + +d.d; if (j >= 0 && j < f.s.items.length) { const [x] = f.s.items.splice(i, 1); f.s.items.splice(j, 0, x); openItem = openItem === `${sid}:${i}` ? `${sid}:${j}` : openItem; E.changed({ panel: true }); } return true; }
      if (d.b === 'it-img') { pickImage(sid, i, 'src'); return true; }
    }
    if (d.b === 'go-pages') { E.openPanel('pages'); return true; }
    if (d.b === 'edit-page') { setPage(d.pid); E.openPanel('sections'); return true; }
    if (d.b === 'add-page') {
      const c = E.cfg(); c.pages = c.pages || [];
      if (c.pages.length >= E.limits().pages) return true;
      const n = c.pages.length + 1;
      const p = { id: rid('p'), slug: 'page-' + n, title: T('صفحة جديدة', 'New page') + (n > 1 ? ' ' + n : ''), on: true, sections: [newSection('textimg')] };
      c.pages.push(p);
      setPage(p.id); E.openPanel('pages');
      return true;
    }
    if (d.b === 'del-page') {
      const c = E.cfg(), i = c.pages.findIndex(p => p.id === d.pid);
      if (i < 0 || !confirm(T('تمسح الصفحة دي؟', 'Delete this page?'))) return true;
      c.pages.splice(i, 1);
      // Buttons that pointed at the page fall back to the booking form.
      for (const s of [...c.sections, ...c.pages.flatMap(p => p.sections)]) for (const it of s.items || []) if (it.link === 'page:' + d.pid) it.link = '#booking';
      if (BX.pageId === d.pid) BX.pageId = null;
      E.changed({ panel: true }); return true;
    }
    return false;
  }

  function onInput(t) {
    const d = t.dataset;
    if (d.bs) { const f = findSection(d.sid); if (!f) return true; f.s[d.bs] = t.value; E.changed({ panel: false }); return true; }
    if (d.bp) {
      const p = (E.cfg().pages || []).find(x => x.id === d.pid); if (!p) return true;
      if (d.bp === 'slug') { t.value = t.value.toLowerCase().replace(/[^a-z0-9-]/g, ''); p.slug = t.value; }
      else if (d.bp === 'on') p.on = t.checked;
      else p[d.bp] = t.value;
      E.changed({ panel: false }); return true;
    }
    if (d.bi) {
      const f = findSection(d.sid); if (!f) return true;
      const it = f.s.items[+d.i]; if (!it) return true;
      if (d.bi === 'w') it.w = t.checked ? 'full' : '';
      else if (d.bi === 'h') { it.h = +t.value; t.closest('.fld').querySelector('span').textContent = `${T('المسافة', 'Height')}: ${it.h}px`; }
      else if (d.bi === 'link-kind') { it.link = t.value === 'url' ? 'https://' : t.value; E.changed({ panel: true }); return true; }
      else it[d.bi] = t.value;
      E.changed({ panel: false }); return true;
    }
    return false;
  }

  function onChange(t) {
    const d = t.dataset;
    if (t.type === 'radio' && (d.bs || d.bi)) {
      if (d.bs) { const f = findSection(d.sid); if (f) f.s[d.bs] = d.bs === 'cols' ? +t.value : t.value; }
      else { const f = findSection(d.sid); const it = f?.s.items[+d.i]; if (it) it[d.bi] = t.value; }
      E.changed({ panel: true }); return true;
    }
    if (d.b === 'page-pick') { setPage(t.value); return true; }
    if (d.bp || (d.bi && t.type === 'checkbox')) { E.renderPanel(); return true; }
    return false;
  }

  // ---------- on the page: select, inline text editing, toolbar ----------
  const tb = document.createElement('div');
  tb.className = 'bl-tb'; tb.hidden = true;
  tb.innerHTML = `<button type="button" data-tb="drag" aria-label="drag" style="touch-action:none">⋮⋮</button><button type="button" data-tb="edit">✎</button><button type="button" data-tb="dup">⧉</button><button type="button" data-tb="up">↑</button><button type="button" data-tb="down">↓</button><button type="button" data-tb="del">✕</button>`;

  function itemEl(sel) { return sel ? document.querySelector(`[data-csec="${CSS.escape(sel.sec)}"] .it[data-i="${sel.i}"]`) : null; }
  function markSelected() {
    document.querySelectorAll('.it.sel').forEach(x => x.classList.remove('sel'));
    const el = itemEl(selected);
    if (!el) { tb.hidden = true; return; }
    el.classList.add('sel');
    placeToolbar();
  }
  function placeToolbar() {
    const el = itemEl(selected); if (!el) { tb.hidden = true; return; }
    if (!tb.isConnected) document.body.appendChild(tb);
    tb.hidden = false;
    const r = el.getBoundingClientRect();
    tb.style.top = Math.max(8, r.top + scrollY - 44) + 'px';
    tb.style.left = Math.min(innerWidth - tb.offsetWidth - 8, Math.max(8, r.left + scrollX)) + 'px';
  }
  addEventListener('resize', () => selected && placeToolbar());

  function afterRender() {
    if (!E) return;
    // Inline editing: plain text only, saved as you type.
    document.querySelectorAll('#landing [data-edit]').forEach(el => {
      el.setAttribute('contenteditable', 'plaintext-only');
      if (el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true');
      el.spellcheck = false;
    });
    markSelected();
  }

  document.addEventListener('input', e => {
    const el = e.target.closest?.('#landing [data-edit]'); if (!el || !E) return;
    const v = el.innerText.replace(/\n{3,}/g, '\n\n').trimEnd();
    if (el.dataset.edit === 'page-title') { const p = curPage(); if (p) p.title = v.slice(0, 60); E.changed({ rerender: false }); return; }
    const sec = el.closest('[data-csec]'), it = el.closest('.it'); if (!sec || !it) return;
    const f = findSection(sec.dataset.csec), item = f?.s.items[+it.dataset.i]; if (!item) return;
    const max = { text: item.t === 'text' ? 3000 : 600, title: 100, name: 80, caption: 140 }[el.dataset.edit] || 200;
    item[el.dataset.edit] = v.slice(0, item.t === 'heading' ? 200 : max);
    E.changed({ rerender: false });
  });
  // Single-line fields: Enter finishes editing.
  document.addEventListener('keydown', e => {
    const el = e.target.closest?.('#landing [data-edit]'); if (!el) return;
    if (e.key === 'Enter' && !['text'].includes(el.dataset.edit)) { e.preventDefault(); el.blur(); }
    if (e.key === 'Escape') el.blur();
  });
  document.addEventListener('focusout', e => {
    if (e.target.closest?.('#landing [data-edit]') && E) { E.renderPanelSoft(); }
  });

  // Clicks on the page in edit mode.
  document.addEventListener('click', e => {
    if (!E) return;
    const tbb = e.target.closest('.bl-tb button');
    if (tbb) { toolbar(tbb.dataset.tb); return; }
    if (!e.target.closest('#landing')) { if (!e.target.closest('#ed,.mdl,.bl-tb')) { selected = null; markSelected(); } return; }
    const up = e.target.closest('[data-up]');
    const sec = e.target.closest('[data-csec]');
    const pageLink = e.target.closest('a[data-page]');
    if (pageLink) { e.preventDefault(); e.stopPropagation(); setPage(pageLink.dataset.page); return; }
    if (sec) {
      const a = e.target.closest('a'); if (a) { e.preventDefault(); e.stopPropagation(); }
      const it = e.target.closest('.it');
      if (up && it) { pickImage(sec.dataset.csec, +it.dataset.i, up.dataset.up); return; }
      selected = it ? { sec: sec.dataset.csec, i: +it.dataset.i } : null;
      if (openSec !== sec.dataset.csec || (it && openItem !== `${sec.dataset.csec}:${it.dataset.i}`)) {
        openSec = sec.dataset.csec; openItem = it ? `${sec.dataset.csec}:${it.dataset.i}` : null;
        if (!$('#ed').classList.contains('closed')) E.renderPanel();
      }
      markSelected();
    } else { selected = null; markSelected(); }
  }, true);

  function toolbar(act) {
    if (!selected) return;
    const f = findSection(selected.sec); if (!f) return;
    const i = selected.i;
    if (act === 'edit') { openSec = selected.sec; openItem = `${selected.sec}:${i}`; E.openPanel('sections'); setTimeout(() => document.querySelector('.bl-it.open')?.scrollIntoView({ block: 'nearest' }), 50); }
    if (act === 'del') { f.s.items.splice(i, 1); selected = null; openItem = null; E.changed({ panel: true }); }
    if (act === 'dup') {
      if (f.s.items.length >= E.limits().items) return E.toast(T('السكشن ده مليان.', 'That section is full.'));
      f.s.items.splice(i + 1, 0, JSON.parse(JSON.stringify(f.s.items[i]))); selected = { sec: selected.sec, i: i + 1 }; E.changed({ panel: true });
    }
    if (act === 'up' && i > 0) moveItem(selected.sec, i, selected.sec, i - 1);
    if (act === 'down' && i < f.s.items.length - 1) moveItem(selected.sec, i, selected.sec, i + 2);
  }

  // ---------- drag and drop (pointer events: mouse and touch) ----------
  let drag = null;
  const line = document.createElement('div'); line.className = 'bl-drop';
  const ghost = document.createElement('div'); ghost.className = 'bl-ghost';

  function dropTarget(x, y) {
    const el = document.elementFromPoint(x, y);
    const sec = el?.closest('#landing [data-csec]');
    if (!sec) return null;
    const items = [...sec.querySelectorAll('.cgrid > .it')];
    const multi = !sec.querySelector('.cgrid.cols-1'), rtl = document.documentElement.dir === 'rtl';
    let at = items.length;
    for (let k = 0; k < items.length; k++) {
      const r = items[k].getBoundingClientRect();
      if (y < r.top) { at = k; break; }
      if (y > r.bottom) continue;
      const inX = x >= r.left && x <= r.right;
      if (multi && !inX) continue;
      const after = multi && !items[k].classList.contains('full') ? (rtl ? x < r.left + r.width / 2 : x > r.left + r.width / 2) : y > r.top + r.height / 2;
      at = after ? k + 1 : k; break;
    }
    return { sec: sec.dataset.csec, at, el: items[at] || null, box: sec.querySelector('.cgrid') };
  }
  function showLine(tg) {
    if (!tg) { line.remove(); return; }
    if (!line.isConnected) document.body.appendChild(line);
    const r = tg.el ? tg.el.getBoundingClientRect() : tg.box.getBoundingClientRect();
    const y = tg.el ? r.top - 6 : r.bottom + 6;
    line.style.cssText = `top:${y + scrollY}px;left:${r.left + scrollX}px;width:${r.width}px`;
  }

  document.addEventListener('pointerdown', e => {
    if (!E) return;
    const chip = e.target.closest('.bl-chip');
    const h = e.target.closest('.bl-tb [data-tb="drag"]');
    if (!chip && !h) return;
    if (h && !selected) return;
    drag = { x0: e.clientX, y0: e.clientY, on: false, el: chip, t: chip?.dataset.el, move: h ? { ...selected } : null, id: e.pointerId };
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
      drag.on = true;
      document.documentElement.classList.add('bl-dragging');
      ghost.textContent = drag.t ? elName(drag.t) : '⋮⋮';
      document.body.appendChild(ghost);
      if (drag.el) drag.el.dataset.dragged = '1';
    }
    e.preventDefault();
    ghost.style.transform = `translate(${e.clientX + 10}px,${e.clientY + 10}px)`;
    drag.tg = dropTarget(e.clientX, e.clientY);
    showLine(drag.tg);
    // Scroll the page when the finger is near the top or bottom edge.
    const edge = 70, v = e.clientY < edge ? -14 : e.clientY > innerHeight - edge ? 14 : 0;
    drag.scroll = v;
    if (v && !drag.raf) { const step = () => { if (!drag?.scroll) { if (drag) drag.raf = 0; return; } scrollBy(0, drag.scroll); drag.raf = requestAnimationFrame(step); }; drag.raf = requestAnimationFrame(step); }
  }, { passive: false });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    document.documentElement.classList.remove('bl-dragging');
    ghost.remove(); line.remove();
    if (!d.on) return;
    setTimeout(() => { if (d.el) delete d.el.dataset.dragged; }, 0);
    if (!d.tg) { if (d.t) E.toast(T('سيبه جوه سكشن حر في الصفحة.', 'Drop it inside a free section on the page.')); return; }
    if (d.t) addItem(d.tg.sec, d.t, d.tg.at);
    else if (d.move) moveItem(d.move.sec, d.move.i, d.tg.sec, d.tg.at);
  }
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);

  window.BXBuilder = {
    init(api) { E = api; BX.afterRender = afterRender; },
    sectionsTab, pagesTab, onClick, onInput, onChange,
    get openSec() { return openSec; }, set openSec(v) { openSec = v; },
  };
})();
