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

  // What is selected on the page: {sec, i} for an element, {sec, i: null} for a whole free section.
  // The panel shows the settings of whatever is selected, right where you are.
  let selected = null;

  function validSel() {
    if (!selected) return null;
    const f = findSection(selected.sec);
    if (!f) { selected = null; return null; }
    if (selected.i != null && !f.s.items[selected.i]) selected = { sec: selected.sec, i: null };
    return f;
  }

  // ---------- panel: sections tab ----------
  const seg = (name, opts, cur, extra = '') => `<div class="seg" role="radiogroup">${opts.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${String(cur ?? '') === String(v) ? 'checked' : ''} ${extra}><span>${t}</span></label>`).join('')}</div>`;
  const fld = (label, html) => `<label class="fld"><span>${label}</span>${html}</label>`;
  const swc = (label, attrs, on) => `<label class="ed-row" style="justify-content:space-between"><span>${label}</span><span class="switch"><input type="checkbox" ${attrs} ${on ? 'checked' : ''}><i></i></span></label>`;
  const sub = t => `<span class="muted">${t}</span>`;

  function pagePicker() {
    const c = E.cfg(), pages = c.pages || [];
    return `<div class="pg-pick"><label class="fld"><span>${T('بتعدّل في', 'Editing')}</span>
      <select class="ed-in" data-b="page-pick"><option value="">${T('الصفحة الرئيسية', 'Home page')}</option>${pages.map(p => `<option value="${esc(p.id)}" ${p.id === BX.pageId ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label>
      <button class="ed-btn sm" type="button" data-b="go-pages">${T('الصفحات', 'Pages')}</button></div>`;
  }

  function palette(sid) {
    return `<div class="bl-pal" aria-label="${T('العناصر', 'Elements')}">${ELEMENTS.map(([t]) => `<button type="button" class="bl-chip" data-el="${t}"${sid ? ` data-sid="${esc(sid)}"` : ''}>${elName(t)}</button>`).join('')}</div>`;
  }

  function sectionsTab(builtinRow) {
    const f = validSel();
    if (f) return selected.i == null ? sectionInspector(f.s) : itemInspector(f.s, selected.i);
    const l = E.limits(), list = curSections(), page = curPage();
    const n = customCount(list), full = n >= l.sections;
    return `${pagePicker()}
      <div class="grp bl-help"><b>${T('ازاي تبني', 'How to build')}</b><span class="muted">${T('اسحب أي عنصر وسيبه في المكان اللي عايزه في الصفحة، ولو سيبته بين سكشنين يعمل سكشن جديد. دوس على أي حاجة في الصفحة تظهر إعداداتها هنا، ودوس تاني على الكلام تكتب فيه.', 'Drag any element and drop it where you want it on the page; between two sections it makes a new one. Tap anything on the page to see its settings here, tap its text again to type.')}</span>${palette()}</div>
      <div class="sec-list" id="secList">${list.map((s, i) => s.kind === 'custom' ? customRow(s, i, list.length) : (page ? '' : builtinRow(s, i))).join('')}</div>
      ${full ? E.limitBox() : `<button class="ed-btn pri" type="button" data-b="add-sec">+ ${T('سكشن جديد', 'New section')}</button>`}
      <p class="muted">${n} ${T('من', 'of')} ${l.sections} ${T('سكشن حر في الصفحة دي', 'free sections on this page')}</p>`;
  }

  function customRow(s, i, len) {
    return `<div class="sec-item custom" data-i="${i}" data-sid="${esc(s.id)}">
      <div class="sec-top">
        <button class="handle" type="button" aria-label="${T('اسحب علشان ترتّب', 'Drag to reorder')}">⋮⋮</button>
        <span class="nm">${esc(s.name || T('سكشن', 'Section'))} <small class="tag">${T('حر', 'free')}</small></span>
        <button class="mv" type="button" data-mv="-1" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="mv" type="button" data-mv="1" ${i === len - 1 ? 'disabled' : ''}>↓</button>
        <span class="switch"><input type="checkbox" data-sec-on aria-label="${esc(s.name)}" ${s.on ? 'checked' : ''}><i></i></span>
        <button class="ex" type="button" data-b="sel-sec" data-sid="${esc(s.id)}" aria-label="${T('إعدادات', 'Settings')}">⚙</button>
      </div>
    </div>`;
  }

  const inspHead = (back, title, acts) => `<div class="insp-head">
      <button class="ed-btn sm" type="button" data-b="insp-back">${ar() ? '→' : '←'} ${back}</button>
      <b>${title}</b></div>
      <div class="insp-acts">${acts}</div>`;
  const act = (b, label, extra = '') => `<button class="ed-btn sm${b === 'x-del' ? ' danger' : ''}" type="button" data-b="${b}" ${extra}>${label}</button>`;

  function sectionInspector(s) {
    const l = E.limits(), full = s.items.length >= l.items, sid = esc(s.id), a = f => `data-bs="${f}" data-sid="${sid}"`;
    return `<div class="insp">
      ${inspHead(T('كل السكاشن', 'All sections'), esc(s.name || T('سكشن', 'Section')),
        act('x-up', '↑') + act('x-down', '↓') + act('x-dup', T('كرّر', 'Duplicate')) + act('x-del', T('امسح', 'Delete')))}
      ${fld(T('اسم السكشن (بيظهر هنا بس)', 'Section name (panel only)'), `<input class="ed-in" ${a('name')} value="${esc(s.name)}" maxlength="60">`)}
      ${swc(T('ظاهر في الموقع', 'Visible'), a('on'), s.on)}
      ${sub(T('الأعمدة', 'Columns'))}${seg('cols-' + s.id, [[1, T('عمود', '1')], [2, T('عمودين', '2')], [3, T('3 أعمدة', '3')]], s.cols, a('cols'))}
      ${sub(T('الخلفية', 'Background'))}${seg('bg-' + s.id, [['none', T('بدون', 'None')], ['panel', T('رمادي', 'Soft')], ['accent', T('لون', 'Colour')], ['image', T('صورة', 'Image')]], s.bg, a('bg'))}
      ${s.bg === 'image' ? `<div class="ed-row">${s.bgImg ? `<img class="thumb" src="${esc(BX.media(s.bgImg))}" alt="">` : '<div class="thumb"></div>'}<button class="ed-btn sm" type="button" data-b="bg-img" data-sid="${sid}">${s.bgImg ? T('غيّر الصورة', 'Change image') : T('ارفع صورة', 'Upload image')}</button></div>` : ''}
      ${sub(T('المحاذاة', 'Alignment'))}${seg('al-' + s.id, [['start', T('عادي', 'Start')], ['center', T('في النص', 'Center')]], s.align, a('align'))}
      <h4>${T('العناصر', 'Elements')} <small class="muted">${s.items.length} ${T('من', 'of')} ${l.items}</small></h4>
      <div class="bl-items">${s.items.map((it, i) => `<button type="button" class="bl-it" data-b="sel-it" data-i="${i}"><span class="bl-t">${elName(it.t)}</span><span class="bl-sum">${esc(String(it.text || it.title || it.caption || it.name || '').slice(0, 40))}</span><span aria-hidden="true">⚙</span></button>`).join('') || `<p class="muted">${T('لسه فاضي. اسحب عناصر من تحت أو دوس عليها.', 'Empty. Drag or tap elements below.')}</p>`}</div>
      ${full ? E.limitBox() : `${sub(T('ضيف للسكشن ده:', 'Add to this section:'))}${palette(s.id)}`}
    </div>`;
  }

  function itemInspector(s, i) {
    const it = s.items[i];
    return `<div class="insp">
      ${inspHead(esc(s.name || T('السكشن', 'Section')), elName(it.t),
        act('x-up', '↑', i === 0 ? 'disabled' : '') + act('x-down', '↓', i === s.items.length - 1 ? 'disabled' : '') + act('x-dup', T('كرّر', 'Duplicate')) + act('x-del', T('امسح', 'Delete')))}
      ${itemFields(s, it, i)}
    </div>`;
  }

  function itemFields(s, it, i) {
    const a = f => `data-bi="${f}" data-sid="${esc(s.id)}" data-i="${i}"`;
    const nm = f => `${f}-${s.id}-${i}`;
    const inp = (f, label, attrs = '') => fld(label, `<input class="ed-in" ${a(f)} value="${esc(it[f] ?? '')}" ${attrs}>`);
    const area = (f, label) => fld(label, `<textarea class="ed-in" rows="4" ${a(f)}>${esc(it[f] ?? '')}</textarea>`);
    const img = label => `<div class="insp-img">${it.src ? `<img src="${esc(BX.media(it.src))}" alt="">` : `<div class="ph-mini">${label}</div>`}
      <div class="ed-row"><button class="ed-btn sm pri" type="button" data-b="it-img" data-sid="${esc(s.id)}" data-i="${i}">${it.src ? T('غيّر الصورة', 'Change image') : T('ارفع صورة', 'Upload image')}</button>
      ${it.src ? `<button class="ed-btn sm danger" type="button" data-b="it-img-del" data-sid="${esc(s.id)}" data-i="${i}">${T('شيل الصورة', 'Remove')}</button>` : ''}</div></div>`;
    const align = () => sub(T('المكان', 'Alignment')) + seg(nm('al'), [['', T('زي السكشن', 'Auto')], ['start', ar() ? 'يمين' : 'Left'], ['center', T('النص', 'Center')], ['end', ar() ? 'شمال' : 'Right']], it.al, a('al'));
    const wide = s.cols > 1 && !['divider', 'spacer'].includes(it.t) ? swc(T('بعرض السكشن كله', 'Full width'), a('w'), it.w === 'full') : '';
    let h = '';
    switch (it.t) {
      case 'heading':
        h = inp('text', T('العنوان', 'Title'), 'maxlength="200"') + sub(T('الحجم', 'Size')) + seg(nm('sz'), [['l', T('كبير', 'Large')], ['m', T('متوسط', 'Medium')], ['s', T('صغير', 'Small')]], it.size || 'l', a('size')) + align();
        break;
      case 'text':
        h = area('text', T('الكلام', 'Text')) + sub(T('حجم الخط', 'Size')) + seg(nm('sz'), [['s', T('صغير', 'Small')], ['m', T('عادي', 'Normal')], ['l', T('كبير', 'Large')]], it.size || 'm', a('size')) + align();
        break;
      case 'image':
        h = img(T('مفيش صورة لسه', 'No image yet')) + inp('caption', T('وصف تحت الصورة (اختياري)', 'Caption (optional)'), 'maxlength="140"')
          + sub(T('الشكل', 'Shape')) + seg(nm('sh'), [['r', T('حواف مدورة', 'Rounded')], ['sq', T('مربع', 'Square')], ['c', T('دايرة', 'Circle')]], it.shape || 'r', a('shape'))
          + (it.shape === 'c' ? '' : sub(T('المقاس', 'Ratio')) + seg(nm('ra'), [['auto', T('زي ما هي', 'Original')], ['1', '1:1'], ['43', '4:3'], ['169', '16:9']], it.ratio || 'auto', a('ratio')))
          + align();
        break;
      case 'button': {
        const pages = E.cfg().pages || [];
        const isUrl = !['#booking', '#top', 'wa', 'tel'].includes(it.link) && !String(it.link).startsWith('page:');
        h = inp('text', T('كلام الزرار', 'Label'), 'maxlength="40"')
          + fld(T('لما المريض يدوس عليه يروح على', 'Goes to'), `<select class="ed-in" ${a('link-kind')}>
            <option value="#booking" ${it.link === '#booking' ? 'selected' : ''}>${T('فورم الحجز', 'Booking form')}</option>
            <option value="wa" ${it.link === 'wa' ? 'selected' : ''}>${T('واتساب', 'WhatsApp')}</option>
            <option value="tel" ${it.link === 'tel' ? 'selected' : ''}>${T('اتصال بالعيادة', 'Call the clinic')}</option>
            <option value="#top" ${it.link === '#top' ? 'selected' : ''}>${T('أول الصفحة', 'Top of page')}</option>
            ${pages.map(p => `<option value="page:${esc(p.id)}" ${it.link === 'page:' + p.id ? 'selected' : ''}>${T('صفحة', 'Page')}: ${esc(p.title)}</option>`).join('')}
            <option value="url" ${isUrl ? 'selected' : ''}>${T('لينك تاني', 'Another link')}</option></select>`)
          + (isUrl ? inp('link', T('اللينك (يبدأ بـ https://)', 'Link (https://)'), 'type="url" class="ltr" placeholder="https://"') : '')
          + sub(T('الشكل', 'Style')) + seg(nm('st'), [['pri', T('مليان', 'Solid')], ['ghost', T('شفاف', 'Outline')]], it.style, a('style'))
          + sub(T('الحجم', 'Size')) + seg(nm('bz'), [['m', T('عادي', 'Normal')], ['l', T('كبير', 'Large')]], it.size || 'm', a('size'))
          + swc(T('بعرض المكان كله', 'Stretch'), a('blk'), it.blk) + (it.blk ? '' : align());
        break;
      }
      case 'video': h = inp('yt', T('لينك الفيديو على يوتيوب', 'YouTube link'), 'type="url" class="ltr" placeholder="https://youtu.be/..."') + `<p class="muted">${T('الفيديو مش بياخد من مساحتك، بيشتغل من يوتيوب.', 'Videos play from YouTube and use none of your storage.')}</p>`; break;
      case 'card': h = img(T('صورة الكارت (اختياري)', 'Card image (optional)')) + inp('title', T('العنوان', 'Title'), 'maxlength="100"') + area('text', T('الوصف', 'Text')) + align(); break;
      case 'quote': h = area('text', T('الرأي', 'Review')) + inp('name', T('الاسم', 'Name'), 'maxlength="80"') + swc(T('النجوم', 'Stars'), a('stars'), it.stars !== false) + align(); break;
      case 'spacer': h = fld(`${T('المسافة', 'Height')}: ${it.h}px`, `<input type="range" min="8" max="200" step="8" ${a('h')} value="${it.h}">`); break;
      case 'divider': h = `<p class="muted">${T('خط رفيع بيفصل بين الحاجات.', 'A thin line between things.')}</p>`; break;
    }
    return h + wide;
  }

  // ---------- panel: pages tab ----------
  function pagesTab() {
    const c = E.cfg(), l = E.limits(), pages = c.pages || [], full = pages.length >= l.pages;
    const base = E.siteUrl();
    return `<p class="muted">${T('الصفحة الرئيسية فيها الفيديو. ضيف صفحات تانية للعروض أو الخدمات أو أي حاجة، وكل صفحة بتظهر لوحدها في القايمة الجانبية.', 'The home page has the video. Add more pages for offers, services or anything; each one shows in the side menu.')}</p>
      <div class="item"><div class="ed-row" style="justify-content:space-between"><b>${T('الصفحة الرئيسية', 'Home page')}</b>
        <button class="ed-btn sm${BX.pageId ? '' : ' pri'}" type="button" data-b="edit-page" data-pid="">${BX.pageId ? T('روحلها', 'Go') : T('انت فيها', 'You are here')}</button></div></div>
      ${pages.map(p => `<div class="item">
        <button class="ed-btn danger sm rm" type="button" data-b="del-page" data-pid="${esc(p.id)}" aria-label="${T('امسح', 'Delete')}">✕</button>
        ${fld(T('اسم الصفحة', 'Page name'), `<input class="ed-in" data-bp="title" data-pid="${esc(p.id)}" value="${esc(p.title)}" maxlength="60">`)}
        ${fld(T('الرابط', 'Address'), `<div class="slug sm"><span dir="ltr">/p/</span><input class="ed-in ltr" data-bp="slug" data-pid="${esc(p.id)}" value="${esc(p.slug)}" maxlength="30" autocapitalize="off" spellcheck="false"></div>`)}
        <label class="ed-row" style="justify-content:space-between"><span>${T('ظاهرة في الموقع', 'Visible')}</span><span class="switch"><input type="checkbox" data-bp="on" data-pid="${esc(p.id)}" ${p.on !== false ? 'checked' : ''}><i></i></span></label>
        <div class="ed-row"><button class="ed-btn sm${BX.pageId === p.id ? ' pri' : ''}" type="button" data-b="edit-page" data-pid="${esc(p.id)}">${BX.pageId === p.id ? T('انت فيها', 'You are here') : T('روحلها وعدّلها', 'Go and edit')}</button>
          ${base ? `<a class="ed-btn sm" href="${esc(base)}/p/${esc(p.slug)}" target="_blank" rel="noopener">${T('افتحها', 'Open')}</a>` : ''}
          <span class="muted">${p.sections.length} ${T('سكشن', 'sections')}</span></div>
      </div>`).join('')}
      ${full ? E.limitBox() : `<button class="ed-btn pri" type="button" data-b="add-page">+ ${T('صفحة جديدة', 'New page')}</button>`}
      <p class="muted">${pages.length} ${T('من', 'of')} ${l.pages} ${T('صفحات', 'pages')}</p>`;
  }

  // ---------- actions ----------
  function setPage(id, hash) {
    BX.pageId = id || null;
    selected = null;
    E.changed({ panel: true });
    if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' }), 80);
    else scrollTo({ top: 0 });
  }

  /** Select something and show its settings in the panel. */
  function select(sel, { open = true, reveal = false } = {}) {
    selected = sel;
    markSelected();
    if (open) E.openPanel('sections', { compact: true }); else if (E.isOpen()) E.renderPanel();
    const body = document.getElementById('edBody'); if (body) body.scrollTop = 0;
    if (reveal) setTimeout(() => revealSel(), 60);
  }

  /** Keep the selected thing visible above the phone sheet. */
  function revealSel() {
    const el = selected ? (selected.i == null ? document.getElementById(selected.sec) : itemEl(selected)) : null;
    if (!el) return;
    const r = el.getBoundingClientRect(), bottom = innerHeight - E.coverBottom(), top = 70;
    if (r.top < top || r.top > bottom - 60) scrollBy({ top: r.top - top - 20, behavior: 'smooth' });
  }

  function insertSection(list, at, kind) {
    if (customCount(list) >= E.limits().sections) { E.toast(T('وصلت للحد الأقصى للسكاشن في الصفحة دي.', 'Section limit reached for this page.')); return null; }
    const s = newSection(kind);
    list.splice(Math.max(0, Math.min(at, list.length)), 0, s);
    return s;
  }

  function addSection(kind) {
    const list = curSections();
    // Free sections go above the booking form on the home page.
    const bi = list.findIndex(x => x.id === 'booking');
    const s = insertSection(list, !curPage() && bi >= 0 ? bi : list.length, kind);
    if (!s) return;
    selected = { sec: s.id, i: null };
    E.changed({ panel: true });
    setTimeout(() => { document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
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
    selected = { sec: secId, i: idx };
    E.changed({ panel: true });
    E.openPanel('sections', { compact: true });
    document.getElementById('edBody').scrollTop = 0;
    setTimeout(revealSel, 80);
    return true;
  }

  function moveItem(fromSec, fromI, toSec, toI) {
    const a = findSection(fromSec), b = findSection(toSec); if (!a || !b) return;
    if (a.s !== b.s && b.s.items.length >= E.limits().items) return E.toast(T('السكشن ده مليان.', 'That section is full.'));
    const [it] = a.s.items.splice(fromI, 1);
    if (a.s === b.s && toI > fromI) toI--;
    b.s.items.splice(Math.max(0, Math.min(toI, b.s.items.length)), 0, it);
    selected = { sec: toSec, i: b.s.items.indexOf(it) };
    E.changed({ panel: true });
    setTimeout(revealSel, 80);
  }

  function moveSection(sid, d) {
    const f = findSection(sid); if (!f) return;
    const j = f.i + d; if (j < 0 || j >= f.list.length) return;
    const [x] = f.list.splice(f.i, 1); f.list.splice(j, 0, x);
    E.changed({ panel: true });
    setTimeout(revealSel, 80);
  }

  async function pickImage(secId, i, field) {
    const f = findSection(secId); if (!f) return;
    const [file] = await E.chooseFiles('image/*');
    if (!file) return;
    try {
      const blob = await E.compressImage(file, { maxEdge: 1600, targetKB: E.limits().imageKB });
      if (i == null) f.s[field] = E.addFile(blob); else f.s.items[i][field] = E.addFile(blob);
      E.changed({ panel: true });
    } catch (err) { E.toast(err.message); }
  }

  /** The buttons of the inspector and of the toolbar on the page do the same things. */
  function doAct(a) {
    const f = validSel(); if (!f) return;
    const sid = selected.sec, i = selected.i;
    if (i == null) {
      if (a === 'up') moveSection(sid, -1);
      if (a === 'down') moveSection(sid, 1);
      if (a === 'dup') {
        if (customCount(f.list) >= E.limits().sections) return E.toast(T('وصلت للحد الأقصى للسكاشن.', 'Section limit reached.'));
        const copy = { ...JSON.parse(JSON.stringify(f.s)), id: rid('c') };
        f.list.splice(f.i + 1, 0, copy); selected = { sec: copy.id, i: null }; E.changed({ panel: true }); setTimeout(revealSel, 80);
      }
      if (a === 'del') {
        if (f.s.items.length && !confirm(T('تمسح السكشن ده بكل اللي فيه؟', 'Delete this section and everything in it?'))) return;
        f.list.splice(f.i, 1); selected = null; E.changed({ panel: true });
      }
      return;
    }
    if (a === 'up' && i > 0) moveItem(sid, i, sid, i - 1);
    if (a === 'down' && i < f.s.items.length - 1) moveItem(sid, i, sid, i + 2);
    if (a === 'dup') {
      if (f.s.items.length >= E.limits().items) return E.toast(T('السكشن ده مليان.', 'That section is full.'));
      f.s.items.splice(i + 1, 0, JSON.parse(JSON.stringify(f.s.items[i]))); selected = { sec: sid, i: i + 1 }; E.changed({ panel: true });
    }
    if (a === 'del') { f.s.items.splice(i, 1); selected = { sec: sid, i: null }; E.changed({ panel: true }); }
  }

  // ---------- panel events (called by editor.js) ----------
  function onClick(t) {
    const d = t.dataset;
    if (d.el && !t.dataset.dragged) {
      // Tap on an element: add it to the selected section, or the last free one, or a new section.
      const target = d.sid || selected?.sec || [...curSections()].reverse().find(s => s.kind === 'custom')?.id;
      if (target) addItem(target, d.el);
      else { const s = insertSection(curSections(), curSections().length, 'blank'); if (s) addItem(s.id, d.el); }
      return true;
    }
    if (d.b?.startsWith('x-')) { doAct(d.b.slice(2)); return true; }
    switch (d.b) {
      case 'add-sec': chooseTemplate(); return true;
      case 'sel-sec': select({ sec: d.sid, i: null }, { reveal: true }); return true;
      case 'sel-it': select({ sec: selected.sec, i: +d.i }, { reveal: true }); return true;
      case 'insp-back': selected = selected?.i != null ? { sec: selected.sec, i: null } : null; markSelected(); E.renderPanel(); document.getElementById('edBody').scrollTop = 0; return true;
      case 'bg-img': pickImage(d.sid, null, 'bgImg'); return true;
      case 'it-img': pickImage(d.sid, +d.i, 'src'); return true;
      case 'it-img-del': { const f = findSection(d.sid); if (f?.s.items[+d.i]) { f.s.items[+d.i].src = ''; E.changed({ panel: true }); } return true; }
      case 'go-pages': E.openPanel('pages'); return true;
      case 'edit-page': setPage(d.pid); E.openPanel('sections'); return true;
    }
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
    if (d.bs) {
      const f = findSection(d.sid); if (!f) return true;
      if (t.type === 'radio') return true; // handled on change
      f.s[d.bs] = t.type === 'checkbox' ? t.checked : t.value;
      E.changed({ panel: false }); return true;
    }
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
      if (t.type === 'radio') return true; // handled on change
      if (d.bi === 'w') it.w = t.checked ? 'full' : '';
      else if (t.type === 'checkbox') it[d.bi] = t.checked;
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
    if (d.bp || ((d.bi || d.bs) && t.type === 'checkbox')) { E.renderPanel(); return true; }
    return false;
  }

  // ---------- on the page: select, toolbar, inline text editing ----------
  const tb = document.createElement('div');
  tb.className = 'bl-tb'; tb.hidden = true;

  function itemEl(sel) { return sel && sel.i != null ? document.querySelector(`[data-csec="${CSS.escape(sel.sec)}"] .it[data-i="${sel.i}"]`) : null; }
  function selEl() { return selected ? (selected.i == null ? document.querySelector(`[data-csec="${CSS.escape(selected.sec)}"]`) : itemEl(selected)) : null; }

  function markSelected() {
    document.querySelectorAll('#landing .sel').forEach(x => x.classList.remove('sel'));
    // Text becomes editable once its element is selected: the first tap selects, the next one types.
    document.querySelectorAll('#landing .it [data-edit]').forEach(x => x.removeAttribute('contenteditable'));
    const el = selEl();
    if (!el) { tb.hidden = true; return; }
    el.classList.add('sel');
    if (selected.i != null) el.querySelectorAll('[data-edit]').forEach(makeEditable);
    const isSec = selected.i == null;
    tb.innerHTML = (isSec ? '' : `<button type="button" data-tb="drag" aria-label="${T('اسحب', 'Drag')}" style="touch-action:none">✥</button>`)
      + `<span class="bl-tb-n">${isSec ? T('سكشن', 'Section') : elName(findSection(selected.sec)?.s.items[selected.i]?.t)}</span>`
      + `<button type="button" data-tb="up" aria-label="↑">↑</button><button type="button" data-tb="down" aria-label="↓">↓</button>`
      + `<button type="button" data-tb="dup" aria-label="${T('كرّر', 'Duplicate')}">⧉</button><button type="button" data-tb="set" aria-label="${T('الإعدادات', 'Settings')}">⚙</button>`
      + `<button type="button" data-tb="del" aria-label="${T('امسح', 'Delete')}">✕</button>`;
    placeToolbar();
  }
  function makeEditable(el) {
    el.setAttribute('contenteditable', 'plaintext-only');
    if (el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true');
    el.spellcheck = false;
  }
  function placeToolbar() {
    const el = selEl(); if (!el) { tb.hidden = true; return; }
    if (!tb.isConnected) document.body.appendChild(tb);
    tb.hidden = false;
    const r = el.getBoundingClientRect();
    const top = selected.i == null ? r.top + 10 : r.top - 46;
    tb.style.top = Math.max(8 + scrollY, top + scrollY) + 'px';
    const x = document.documentElement.dir === 'rtl' ? r.right - tb.offsetWidth : r.left;
    tb.style.left = Math.min(innerWidth - tb.offsetWidth - 8, Math.max(8, x + scrollX)) + 'px';
  }
  addEventListener('resize', () => selected && placeToolbar());

  function afterRender() {
    if (!E) return;
    document.querySelectorAll('#landing [data-edit="page-title"]').forEach(makeEditable);
    validSel();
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
  // While typing on the page, the phone sheet steps aside so the keyboard and the text both fit.
  document.addEventListener('focusin', e => { if (E && e.target.closest?.('#landing [data-edit]')) document.documentElement.classList.add('bl-typing'); });
  document.addEventListener('focusout', e => {
    if (!E || !e.target.closest?.('#landing [data-edit]')) return;
    document.documentElement.classList.remove('bl-typing');
    E.renderPanelSoft();
  });

  // Clicks in edit mode: nothing on the page navigates; a tap selects and shows the settings.
  document.addEventListener('click', e => {
    if (!E) return;
    const tbb = e.target.closest('.bl-tb button');
    if (tbb) { e.preventDefault(); if (tbb.dataset.tb === 'set') E.openPanel('sections'); else if (tbb.dataset.tb !== 'drag') doAct(tbb.dataset.tb); return; }
    // Page links (side menu, footer, buttons) switch the page being edited.
    const pageLink = e.target.closest('a[data-page]');
    if (pageLink && !e.target.closest('[data-csec]')) { e.preventDefault(); e.stopPropagation(); setPage(pageLink.dataset.page, pageLink.dataset.hash); return; }
    if (!e.target.closest('#landing')) { if (!e.target.closest('#ed,.mdl,.bl-tb,#pv')) { if (selected) { selected = null; markSelected(); if (E.isOpen()) E.renderPanel(); } } return; }
    const sec = e.target.closest('[data-csec]');
    if (!sec) { if (selected) { selected = null; markSelected(); if (E.isOpen()) E.renderPanel(); } return; }
    const a = e.target.closest('a,button'); if (a) { e.preventDefault(); e.stopPropagation(); }
    const it = e.target.closest('.it');
    const next = { sec: sec.dataset.csec, i: it ? +it.dataset.i : null };
    const same = selected && selected.sec === next.sec && selected.i === next.i;
    if (same) { if (!E.isOpen()) E.openPanel('sections', { compact: true }); return; } // already selected: the tap goes to the text
    select(next, { reveal: true });
  }, true);

  // ---------- drag and drop (pointer events: mouse and touch) ----------
  let drag = null;
  const line = document.createElement('div'); line.className = 'bl-drop';
  const ghost = document.createElement('div'); ghost.className = 'bl-ghost';
  const rtl = () => document.documentElement.dir === 'rtl';

  /** Where a drop at (x, y) would go: into a free section at an index, or a new section between sections. */
  function dropTarget(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el || !el.closest('#landing')) return null;
    const sec = el.closest('[data-csec]');
    if (sec) {
      const grid = sec.querySelector('.cgrid');
      const items = [...grid.children].filter(n => n.classList.contains('it'));
      if (!items.length) return { sec: sec.dataset.csec, at: 0, node: sec, box: grid, mode: 'empty' };
      // The element nearest to the finger decides; whether it sits in a row (columns) or a stack decides
      // if "before / after" means beside it or above / below it. This follows the real layout, so it is
      // right on phones too, where columns stack.
      let best = 0, bd = Infinity;
      items.forEach((n, k) => {
        const r = n.getBoundingClientRect();
        const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom);
        const dist = dx * dx + dy * dy * 4;
        if (dist < bd) { bd = dist; best = k; }
      });
      const r = items[best].getBoundingClientRect();
      const row = items.some((n, k) => { if (k === best) return false; const o = n.getBoundingClientRect(); return o.top < r.bottom - 4 && o.bottom > r.top + 4; });
      const after = row ? (rtl() ? x < r.left + r.width / 2 : x > r.left + r.width / 2) : y > r.top + r.height / 2;
      return { sec: sec.dataset.csec, at: best + (after ? 1 : 0), node: sec, rect: r, after, row };
    }
    // Between sections: a new free section right there.
    const list = curSections();
    const node = el.closest('#landing > section, #landing > footer, #landing > header');
    if (!node) return null;
    let at, r = node.getBoundingClientRect(), after = y > r.top + r.height / 2;
    if (node.tagName === 'FOOTER') { at = list.length; after = false; }
    else if (node.tagName === 'HEADER') { at = 0; after = true; }
    else { const i = list.findIndex(s => s.id === node.id); if (i < 0) return null; at = i + (after ? 1 : 0); }
    return { newAt: at, node, rect: r, after };
  }
  function showLine(tg) {
    document.querySelectorAll('.bl-over').forEach(n => n.classList.remove('bl-over'));
    if (!tg) { line.remove(); return; }
    if (!line.isConnected) document.body.appendChild(line);
    line.className = 'bl-drop';
    let st;
    if (tg.newAt != null) {
      line.classList.add('new');
      line.dataset.label = T('سكشن جديد هنا', 'New section here');
      const y = tg.after ? tg.rect.bottom : tg.rect.top;
      st = `top:${y - 2 + scrollY}px;left:${scrollX + 12}px;width:${document.documentElement.clientWidth - 24}px;height:4px`;
    } else if (tg.mode === 'empty') {
      tg.node.classList.add('bl-over');
      const r = tg.box.getBoundingClientRect();
      st = `top:${r.top + r.height / 2 - 2 + scrollY}px;left:${r.left + scrollX}px;width:${r.width}px;height:4px`;
    } else {
      tg.node.classList.add('bl-over');
      const r = tg.rect;
      if (tg.row) {
        const xEdge = (tg.after !== rtl()) ? r.right + 6 : r.left - 10;
        st = `top:${r.top + scrollY}px;left:${xEdge + scrollX}px;width:4px;height:${r.height}px`;
      } else {
        const y = tg.after ? r.bottom + 6 : r.top - 10;
        st = `top:${y + scrollY}px;left:${r.left + scrollX}px;width:${r.width}px;height:4px`;
      }
    }
    line.style.cssText = st;
  }

  document.addEventListener('pointerdown', e => {
    if (!E) return;
    const chip = e.target.closest('.bl-chip');
    const h = e.target.closest('.bl-tb [data-tb="drag"]');
    if (!chip && !h) return;
    if (h && (!selected || selected.i == null)) return;
    drag = { x0: e.clientX, y0: e.clientY, on: false, el: chip, t: chip?.dataset.el, move: h ? { ...selected } : null, id: e.pointerId };
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
      drag.on = true;
      document.documentElement.classList.add('bl-dragging');
      ghost.textContent = drag.t ? elName(drag.t) : elName(findSection(drag.move.sec)?.s.items[drag.move.i]?.t);
      document.body.appendChild(ghost);
      if (drag.el) drag.el.dataset.dragged = '1';
      tb.hidden = true;
    }
    e.preventDefault();
    // The ghost sits above the finger so you can see where it lands.
    ghost.style.transform = `translate(calc(${e.clientX}px - 50%),${e.clientY - 56}px)`;
    drag.tg = dropTarget(e.clientX, e.clientY);
    showLine(drag.tg);
    // Scroll the page when the finger is near the top or bottom edge.
    const edge = 80, v = e.clientY < edge ? -12 : e.clientY > innerHeight - edge ? 12 : 0;
    drag.scroll = v; drag.lx = e.clientX; drag.ly = e.clientY;
    if (v && !drag.raf) {
      const step = () => {
        if (!drag?.scroll) { if (drag) drag.raf = 0; return; }
        scrollBy(0, drag.scroll);
        drag.tg = dropTarget(drag.lx, drag.ly); showLine(drag.tg);
        drag.raf = requestAnimationFrame(step);
      };
      drag.raf = requestAnimationFrame(step);
    }
  }, { passive: false });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    document.documentElement.classList.remove('bl-dragging');
    ghost.remove(); showLine(null);
    if (!d.on) return;
    setTimeout(() => { if (d.el) delete d.el.dataset.dragged; }, 0);
    if (e.type === 'pointercancel' || !d.tg) { if (d.t) E.toast(T('سيبه جوه الصفحة في المكان اللي عايزه.', 'Drop it on the page where you want it.')); markSelected(); return; }
    let sec = d.tg.sec, at = d.tg.at;
    if (d.tg.newAt != null) {
      const s = insertSection(curSections(), d.tg.newAt, 'blank'); if (!s) { markSelected(); return; }
      sec = s.id; at = 0;
    }
    if (d.t) addItem(sec, d.t, at);
    else if (d.move) moveItem(d.move.sec, d.move.i, sec, at);
  }
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);

  window.BXBuilder = {
    init(api) { E = api; BX.afterRender = afterRender; },
    sectionsTab, pagesTab, onClick, onInput, onChange,
    get selected() { return selected; },
  };
})();
