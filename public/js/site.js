// Renders a site config into the clinic template. Used by live sites and by the editor (live preview).
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const boot = JSON.parse($('#boot').textContent);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const I = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    wa: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.8z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2z"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    pin: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
    fb: '<path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V10H6v4h3v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h2z"/>',
    ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6"/>',
    tt: '<path d="M14 3v12a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 3 2.5 5 5.5 5"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    arrow: '<path d="M15 6l-6 6 6 6"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    pages: '<path d="M7 3h8l4 4v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M9 3v4a2 2 0 0 0 2 2h8"/>',
    img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5 3.5-5 3.5z"/>',
  };
  const ico = (n, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

  const STR = {
    ar: {
      hint: 'اسحب لتحت', toVideo: 'ارجع للفيديو', about: 'عن العيادة', services: 'العلاجات', instr: 'التعليمات', book: 'احجز',
      wa: 'واتساب', call: 'اتصل بالعيادة', team: 'الفريق', before: 'قبل', after: 'بعد', all: 'الكل', reviews: 'مرضانا',
      reviewsT: 'ابتسامات بنفتخر بيها.', faq: 'أسئلة بتتسأل كتير', faqT: 'عندك سؤال؟', hours: 'المواعيد والعنوان', hoursT: 'تعالى زورنا',
      ba: 'قبل وبعد', baT: 'شوف الفرق بنفسك.', portfolio: 'شغلنا', portfolioT: 'حالات من العيادة.', servicesE: 'العلاجات والأسعار',
      bookE: 'احجز زيارتك', name: 'الاسم بالكامل', phoneL: 'الموبايل / واتساب', email: 'الإيميل (اختياري)', interest: 'العلاج اللي بتسأل عنه',
      via: 'أنسب وقت نكلمك فيه', viaOpts: ['الصبح', 'بعد الضهر', 'بالليل', 'أي وقت'], noteL: 'في حاجة عايز الدكتور يعرفها؟ (اختياري)',
      send: 'ابعت الطلب', sending: 'بنبعت…', nameErr: 'اكتب اسمك لو سمحت.', phoneErr: 'اكتب رقم الموبايل أرقام بس، مثلًا 01012345678.',
      emailErr: 'الإيميل ده شكله ناقص.', thanks: n => `شكرًا يا ${n}، طلبك وصل.`, thanksSub: 'العيادة هتكلمك تأكد المعاد. عايز تحجز أسرع؟',
      waMore: 'كمّل على واتساب', again: 'احجز لحد تاني', made: 'اتعمل بـ', instrT: 'تعليمات بعد الزيارة', instrSub: 'اختار العلاج اللي عملته علشان تشوف تعليماته.',
      preview: 'ده معاينة بس، الفورم هيشتغل بعد ما تنشر الموقع.', netErr: 'مقدرناش نبعت الطلب، جرّب تاني.', rights: 'كل الحقوق محفوظة',
      waHello: n => `أهلًا ${n}، شفت موقعكم وعايز أحجز.`, home: 'الرئيسية', pagesL: 'الصفحات', dropHere: 'اسحب عناصر هنا أو دوس + تحت',
      addImg: 'دوس علشان ترفع صورة', addVid: 'حط لينك يوتيوب من اللوحة',
    },
    en: {
      hint: 'Scroll down', toVideo: 'Back to the video', about: 'About', services: 'Treatments', instr: 'Instructions', book: 'Book',
      wa: 'WhatsApp', call: 'Call the clinic', team: 'Our team', before: 'Before', after: 'After', all: 'All', reviews: 'Patients',
      reviewsT: 'Smiles we are proud of.', faq: 'FAQ', faqT: 'Questions?', hours: 'Hours and address', hoursT: 'Visit us',
      ba: 'Before and after', baT: 'See the difference.', portfolio: 'Our work', portfolioT: 'Cases from the clinic.', servicesE: 'Treatments and prices',
      bookE: 'Book a visit', name: 'Full name', phoneL: 'Mobile / WhatsApp', email: 'Email (optional)', interest: 'Treatment',
      via: 'Best time to call', viaOpts: ['Morning', 'Afternoon', 'Evening', 'Any time'], noteL: 'Anything the doctor should know? (optional)',
      send: 'Send request', sending: 'Sending…', nameErr: 'Please enter your name.', phoneErr: 'Enter a phone number, digits only.',
      emailErr: 'This email looks incomplete.', thanks: n => `Thanks ${n}, we got it.`, thanksSub: 'The clinic will call you to confirm. Want to book faster?',
      waMore: 'Continue on WhatsApp', again: 'Book for someone else', made: 'Made with', instrT: 'After-visit instructions', instrSub: 'Pick your treatment to read its instructions.',
      preview: 'Preview only: the form works once the site is published.', netErr: 'Could not send. Please try again.', rights: 'All rights reserved',
      waHello: n => `Hi ${n}, I saw your website and want to book.`, home: 'Home', pagesL: 'Pages', dropHere: 'Drag elements here or tap + below',
      addImg: 'Tap to upload an image', addVid: 'Add a YouTube link in the panel',
    },
  };

  // ---------- theme (kept in step with src/render.ts) ----------
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const lum = h => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; const [r, g, b] = rgb(h); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  function themeVars(cfg) {
    const pals = boot.palettes;
    const p = pals.find(x => x.id === cfg?.look?.palette) || pals[0];
    const bg = p.bg, accent = /^#[0-9a-fA-F]{6}$/.test(cfg?.look?.accent || '') ? cfg.look.accent : p.accent;
    const light = lum(bg) > 0.5, ink = light ? '#1A1020' : '#EEF1FF';
    return {
      '--bg': bg, '--panel': mix(bg, ink, light ? 0.05 : 0.07), '--ink': ink, '--mute': mix(ink, bg, 0.38),
      '--line': light ? 'rgba(26,16,32,.14)' : 'rgba(238,241,255,.14)', '--accent': accent, '--cyan': mix(accent, ink, 0.35),
      '--on-accent': lum(accent) > 0.45 ? '#0B0E1A' : '#FFFFFF',
    };
  }
  function applyTheme(cfg) {
    const v = themeVars(cfg);
    let st = $('#theme');
    if (!st) { st = document.createElement('style'); st.id = 'theme'; document.head.appendChild(st); }
    st.textContent = ':root{' + Object.entries(v).map(([k, x]) => `${k}:${x}`).join(';') + '}';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', v['--bg']);
  }

  // ---------- helpers ----------
  const BX = window.BX = {
    boot, esc, ico, themeVars, contrast, lum, mix, STR,
    cfg: boot.config,
    /** Maps a stored media reference to a usable URL. The editor replaces this to show local drafts. */
    media: u => u || '',
    edit: boot.mode === 'edit',
  };
  const media = u => esc(BX.media(u));
  const L = () => STR[BX.cfg?.lang === 'en' ? 'en' : 'ar'];
  const initials = n => String(n || '').replace(/^(د\.|dr\.?)\s*/i, '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join(' ');
  function waNumber(c) {
    let n = String(c.clinic.whatsapp || c.clinic.phone || '').replace(/[^\d]/g, '');
    if (/^01\d{9}$/.test(n)) n = '2' + n;
    return n;
  }
  const waLink = (c, text) => { const n = waNumber(c); return n ? `https://wa.me/${n}?text=${encodeURIComponent(text || L().waHello(c.clinic.name))}` : ''; };
  const sectionOn = (c, id) => (c.sections || []).some(s => s.id === id && s.on);
  function toast(msg, ms = 3200) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), ms);
  }
  BX.toast = toast;

  // ---------- sections ----------
  const S = {
    hero: c => `
      <section class="sec" id="hero"><div class="wrap">
        ${c.hero.eyebrow ? `<p class="eyebrow">${esc(c.hero.eyebrow)}</p>` : ''}
        <h2 class="h2">${esc(c.hero.title || c.clinic.name)}</h2>
        ${c.hero.sub ? `<p class="sub">${esc(c.hero.sub)}</p>` : ''}
        <div class="row">
          ${sectionOn(c, 'booking') ? `<a class="btn" href="#booking">${esc(c.hero.cta || L().book)}</a>` : ''}
          ${waNumber(c) ? `<a class="btn ghost" href="${esc(waLink(c))}" target="_blank" rel="noopener">${ico('wa')} ${L().wa}</a>` : ''}
          ${c.clinic.phone ? `<a class="btn ghost" href="tel:${esc(c.clinic.phone)}">${ico('phone')} ${L().call}</a>` : ''}
        </div>
      </div></section>`,

    about: c => `
      <section class="sec" id="about"><div class="wrap">
        <p class="eyebrow">${L().about}</p>
        <h2 class="h2">${esc(c.about.title || c.clinic.doctor)}</h2>
        ${c.about.text ? `<p class="sub">${esc(c.about.text)}</p>` : ''}
        ${teamHtml(c)}
      </div></section>`,

    services: c => c.services.length ? `
      <section class="sec" id="services"><div class="wrap">
        <p class="eyebrow">${L().servicesE}</p>
        <h2 class="h2">${L().services}</h2>
        ${servicesHtml(c)}
      </div></section>` : '',

    beforeafter: c => c.beforeafter.length ? `
      <section class="sec" id="beforeafter"><div class="wrap">
        <p class="eyebrow">${L().ba}</p><h2 class="h2">${L().baT}</h2>
        <div class="ba-grid">${c.beforeafter.map(b => `
          <figure class="ba"><div class="ba-box">
            <img src="${media(b.before)}" alt="${L().before}" loading="lazy">
            <img class="after" src="${media(b.after)}" alt="${L().after}" loading="lazy">
            <span class="lbl b">${L().before}</span><span class="lbl a">${L().after}</span>
            <div class="bar"></div>
            <input type="range" min="0" max="100" value="50" aria-label="${L().before} / ${L().after}">
          </div>${b.title ? `<figcaption>${esc(b.title)}</figcaption>` : ''}</figure>`).join('')}
        </div>
      </div></section>` : '',

    portfolio: c => {
      if (!c.portfolio.length) return '';
      const cats = [...new Set(c.portfolio.map(p => p.cat).filter(Boolean))];
      return `
      <section class="sec" id="portfolio"><div class="wrap">
        <p class="eyebrow">${L().portfolio}</p><h2 class="h2">${L().portfolioT}</h2>
        ${cats.length > 1 ? `<div class="chips" role="group">${['', ...cats].map((k, i) => `<button class="chip" type="button" data-cat="${esc(k)}" aria-pressed="${i === 0}">${esc(k || L().all)}</button>`).join('')}</div>` : ''}
        <div class="gallery">${c.portfolio.map(p => `<button type="button" data-cat="${esc(p.cat)}" data-full="${media(p.src)}"><img src="${media(p.src)}" alt="${esc(p.cat)}" loading="lazy"></button>`).join('')}</div>
      </div></section>`;
    },

    testimonials: c => c.testimonials.length ? `
      <section class="sec" id="testimonials"><div class="wrap">
        <p class="eyebrow">${L().reviews}</p><h2 class="h2">${L().reviewsT}</h2>
        <div class="quotes">${c.testimonials.map(t => `
          <figure><div class="stars" aria-label="5/5">★★★★★</div><blockquote>«${esc(t.text)}»</blockquote>
          <figcaption>${esc(t.name)}${t.meta ? ` · ${esc(t.meta)}` : ''}</figcaption></figure>`).join('')}
        </div>
      </div></section>` : '',

    faq: c => c.faq.length ? `
      <section class="sec" id="faq"><div class="wrap">
        <p class="eyebrow">${L().faq}</p><h2 class="h2">${L().faqT}</h2>
        <div class="faq">${c.faq.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>
      </div></section>` : '',

    hours: c => `
      <section class="sec" id="hours"><div class="wrap split">
        <div>
          <p class="eyebrow">${L().hours}</p><h2 class="h2">${L().hoursT}</h2>
          <div class="info">
            ${c.hours.text ? `<div>${ico('clock')}<span>${esc(c.hours.text)}</span></div>` : ''}
            ${c.clinic.address ? `<div>${ico('pin')}<span>${esc(c.clinic.address)}</span></div>` : ''}
            ${c.clinic.phone ? `<div>${ico('phone')}<a href="tel:${esc(c.clinic.phone)}" dir="ltr">${esc(c.clinic.phone)}</a></div>` : ''}
          </div>
          ${channelsHtml(c)}
        </div>
        ${c.hours.map && c.clinic.address ? `<iframe class="map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="map" src="https://www.google.com/maps?q=${encodeURIComponent(c.clinic.address)}&output=embed"></iframe>` : ''}
      </div></section>`,

    booking: c => `
      <section class="sec" id="booking"><div class="wrap split">
        <div>
          <p class="eyebrow">${L().bookE}</p>
          <h2 class="h2">${esc(c.booking.title)}</h2>
          ${c.booking.sub ? `<p class="sub">${esc(c.booking.sub)}</p>` : ''}
          ${sectionOn(c, 'hours') ? '' : channelsHtml(c)}
        </div>
        <div>
          <form class="lead" id="lead" novalidate>
            <label class="f">${L().name}<input name="name" autocomplete="name" required maxlength="80"><em></em></label>
            <div class="two">
              <label class="f">${L().phoneL}<input name="phone" type="tel" inputmode="tel" autocomplete="tel" required maxlength="20" placeholder="01x xxxx xxxx"><em></em></label>
              <label class="f">${L().email}<input name="email" type="email" inputmode="email" autocomplete="email" maxlength="120"><em></em></label>
            </div>
            ${c.booking.interests.length ? `<label class="f">${L().interest}<select name="interest">${c.booking.interests.map(i => `<option>${esc(i)}</option>`).join('')}</select></label>` : ''}
            <label class="f">${L().via}<select name="via">${L().viaOpts.map(v => `<option>${v}</option>`).join('')}</select></label>
            <label class="f">${L().noteL}<textarea name="note" maxlength="1000"></textarea></label>
            <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
            <p class="form-err" id="formErr" role="alert"></p>
            <button class="btn" type="submit">${L().send}</button>
          </form>
          <div class="lead done hidden" id="leadDone" role="status" tabindex="-1">
            <h3 id="doneTitle"></h3><p>${L().thanksSub}</p>
            <div class="row" style="margin-top:4px">
              ${waNumber(c) ? `<a class="btn" id="doneWa" href="${esc(waLink(c))}" target="_blank" rel="noopener">${L().waMore}</a>` : ''}
              <button class="btn ghost" type="button" id="leadAgain">${L().again}</button>
            </div>
          </div>
        </div>
      </div></section>`,
  };

  function teamHtml(c) {
    const team = (c.about.team || []).filter(t => t.name);
    if (!team.length) return '';
    return `<div class="team">${team.map(t => `<div class="cardx">${t.photo ? `<img class="av" src="${media(t.photo)}" alt="">` : `<div class="av">${esc(initials(t.name))}</div>`}<h3>${esc(t.name)}</h3><p>${esc(t.role)}</p></div>`).join('')}</div>`;
  }
  function servicesHtml(c) {
    return `<div class="cards">${c.services.filter(s => s.name).map(s => `<div class="cardx"><h3>${esc(s.name)}</h3>${s.desc ? `<p>${esc(s.desc)}</p>` : ''}${s.price ? `<div class="price">${esc(s.price)}</div>` : ''}</div>`).join('')}</div>`;
  }
  function channelsHtml(c) {
    const ch = [];
    if (waNumber(c)) ch.push(`<a class="ch" style="--c:#25D366" href="${esc(waLink(c))}" target="_blank" rel="noopener">${ico('wa')}${L().wa}</a>`);
    if (c.clinic.phone) ch.push(`<a class="ch" style="--c:var(--cyan)" href="tel:${esc(c.clinic.phone)}">${ico('phone')}${L().call}</a>`);
    if (sectionOn(c, 'booking')) ch.push(`<a class="ch" style="--c:var(--accent)" href="#booking">${ico('cal')}${L().book}</a>`);
    if (c.clinic.facebook) ch.push(`<a class="ch" style="--c:#1877F2" href="${esc(c.clinic.facebook)}" target="_blank" rel="noopener">${ico('fb')}Facebook</a>`);
    if (c.clinic.instagram) ch.push(`<a class="ch" style="--c:#E1306C" href="${esc(c.clinic.instagram)}" target="_blank" rel="noopener">${ico('ig')}Instagram</a>`);
    if (c.clinic.tiktok) ch.push(`<a class="ch" style="--c:#FE2C55" href="${esc(c.clinic.tiktok)}" target="_blank" rel="noopener">${ico('tt')}TikTok</a>`);
    return ch.length ? `<div class="channels">${ch.join('')}</div>` : '';
  }
  const showInstr = c => c.instructions.public && c.instructions.items.length > 0;

  // ---------- builder sections (free layout made of elements) ----------
  const pagesOf = c => (c.pages || []).filter(p => p.on !== false || BX.edit);
  BX.pageUrl = p => `${boot.base}/p/${p.slug}`;
  function btnHref(c, l) {
    if (l === 'wa') return { href: waLink(c), ext: true };
    if (l === 'tel') return { href: c.clinic.phone ? `tel:${c.clinic.phone}` : '#' };
    if (l === '#top') return { href: '#', act: 'top' };
    if (l === '#booking') return { href: BX.pageId ? `${boot.base}/#booking` : '#booking' };
    if (l && l.startsWith('page:')) { const p = (c.pages || []).find(x => x.id === l.slice(5)); return p ? { href: BX.pageUrl(p), page: p.id } : { href: '#' }; }
    return l ? { href: l, ext: true } : { href: '#' };
  }
  const ed = f => (BX.edit ? ` data-edit="${f}"` : '');
  function itemHtml(c, it, i) {
    const cls = ['it', 'it-' + it.t];
    if (it.w === 'full') cls.push('full');
    if (it.al) cls.push('ia-' + it.al);
    if (it.size && it.size !== 'l' && it.t === 'heading') cls.push(it.size);
    if (it.t === 'text' && it.size && it.size !== 'm') cls.push('ts-' + it.size);
    if (it.t === 'image') cls.push('sh-' + (it.shape || 'r'), 'ra-' + (it.ratio || 'auto'));
    if (it.t === 'button') { if (it.size === 'l') cls.push('lg'); if (it.blk) cls.push('blk'); }
    const a = `class="${cls.join(' ')}" data-i="${i}"`;
    switch (it.t) {
      case 'heading': return `<div ${a}><h2 class="h2"${ed('text')}>${esc(it.text)}</h2></div>`;
      case 'text': return `<div ${a}><p class="sub"${ed('text')}>${esc(it.text)}</p></div>`;
      case 'image':
        if (!it.src) return BX.edit ? `<div ${a}><div class="ph">${ico('img')}<span>${L().addImg}</span></div></div>` : '';
        return `<figure ${a}><img src="${media(it.src)}" alt="${esc(it.caption)}" loading="lazy">${it.caption || BX.edit ? `<figcaption${ed('caption')}>${esc(it.caption)}</figcaption>` : ''}</figure>`;
      case 'button': {
        const h = btnHref(c, it.link);
        return `<div ${a}><a class="btn${it.style === 'ghost' ? ' ghost' : ''}" href="${esc(h.href)}"${h.ext ? ' target="_blank" rel="noopener"' : ''}${h.act ? ` data-act="${h.act}"` : ''}${h.page ? ` data-page="${esc(h.page)}"` : ''}><span${ed('text')}>${esc(it.text || L().book)}</span></a></div>`;
      }
      case 'divider': return `<div ${a}><hr></div>`;
      case 'spacer': return `<div ${a} style="height:${Number(it.h) || 40}px"></div>`;
      case 'video':
        if (!it.yt) return BX.edit ? `<div ${a}><div class="ph">${ico('play')}<span>${L().addVid}</span></div></div>` : '';
        return `<div ${a}><div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/${esc(it.yt)}?rel=0" title="video" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div></div>`;
      case 'quote': return `<figure ${a}>${it.stars !== false ? '<div class="stars">★★★★★</div>' : ''}<blockquote${ed('text')}>${esc(it.text)}</blockquote><figcaption${ed('name')}>${esc(it.name)}</figcaption></figure>`;
      case 'card': return `<div ${a}><div class="cardx">${it.src ? `<img class="cimg" src="${media(it.src)}" alt="" loading="lazy">` : (BX.edit ? `<div class="ph sm">${ico('img')}</div>` : '')}<h3${ed('title')}>${esc(it.title)}</h3><p${ed('text')}>${esc(it.text)}</p></div></div>`;
    }
    return '';
  }
  function customHtml(c, s) {
    if (!s.on && !BX.edit) return '';
    if (!s.items.length && !BX.edit) return '';
    const bg = s.bg === 'image' && s.bgImg ? ` style="--bgimg:url('${media(s.bgImg)}')"` : '';
    return `<section class="sec csec bg-${esc(s.bg)} al-${esc(s.align)}${s.on ? '' : ' off'}" id="${esc(s.id)}" data-csec="${esc(s.id)}"${bg}><div class="wrap">
      <div class="cgrid cols-${Number(s.cols) || 1}">${s.items.map((it, i) => itemHtml(c, it, i)).join('')}${BX.edit && !s.items.length ? `<div class="cempty full">${L().dropHere}</div>` : ''}</div>
    </div></section>`;
  }
  BX.customHtml = customHtml;
  const sectionHtml = (c, s) => (s.kind === 'custom' ? customHtml(c, s) : (s.on && S[s.id] ? S[s.id](c) : ''));

  function footerHtml(c) {
    const socials = [['facebook', 'fb'], ['instagram', 'ig'], ['tiktok', 'tt']].filter(([k]) => c.clinic[k])
      .map(([k, i]) => `<a href="${esc(c.clinic[k])}" target="_blank" rel="noopener" aria-label="${k}">${ico(i)}</a>`).join('');
    return `
    <footer class="foot"><div class="wrap">
      <div class="frow">
        <div class="brand">${c.clinic.logo ? `<img src="${media(c.clinic.logo)}" alt="">` : ''}<span>${esc(c.clinic.name)}</span></div>
        <nav class="flinks">
          ${sectionOn(c, 'about') ? `<a href="#" data-sheet="about">${L().about}</a>` : ''}
          ${sectionOn(c, 'services') && c.services.length ? `<a href="#" data-sheet="services">${L().services}</a>` : ''}
          ${showInstr(c) ? `<a href="#" data-sheet="instr">${L().instr}</a>` : ''}
          ${sectionOn(c, 'booking') ? `<a href="${BX.pageId ? esc(boot.base) + '/' : ''}#booking">${L().book}</a>` : ''}
          ${pagesOf(c).map(p => `<a href="${esc(BX.pageUrl(p))}" data-page="${esc(p.id)}">${esc(p.title)}</a>`).join('')}
          ${BX.pageId ? `<a href="${esc(boot.base)}/" data-page="">${L().home}</a>` : `<button type="button" data-act="top">${L().toVideo}</button>`}
        </nav>
      </div>
      ${socials || waNumber(c) || c.clinic.phone ? `<div class="socials">${socials}${waNumber(c) ? `<a href="${esc(waLink(c))}" target="_blank" rel="noopener" aria-label="WhatsApp">${ico('wa')}</a>` : ''}${c.clinic.phone ? `<a href="tel:${esc(c.clinic.phone)}" aria-label="phone">${ico('phone')}</a>` : ''}</div>` : ''}
      <div class="copy"><span>© ${new Date().getFullYear()} ${esc(c.clinic.name)}${c.clinic.address ? ` · ${esc(c.clinic.address)}` : ''}</span>
        <a class="made" href="https://bondxtech.com" target="_blank" rel="noopener"><i></i>${L().made} <b>BondX Folio</b></a></div>
    </div></footer>`;
  }

  const initialOf = t => (Array.from(String(t || '').trim())[0] || '•').toUpperCase();
  function railHtml(c) {
    const r = [`<button type="button" class="rtog" data-act="rail" aria-label="${c.lang === 'en' ? 'Menu' : 'القايمة'}" aria-expanded="false">${ico('menu', 'ico i-open')}${ico('x', 'ico i-close')}</button>`];
    // Pages: home and every extra page, each a real page.
    r.push(BX.pageId ? `<a href="${esc(boot.base)}/" data-page="" aria-label="${L().home}">${ico('home')}</a>` : `<a href="#" data-act="top" data-home aria-label="${L().home}">${ico('home')}</a>`);
    for (const p of pagesOf(c)) r.push(`<a class="pg${p.on === false ? ' off' : ''}" href="${esc(BX.pageUrl(p))}" data-page="${esc(p.id)}" aria-label="${esc(p.title)}"><b>${esc(initialOf(p.title))}</b></a>`);
    r.push('<i class="sep" aria-hidden="true"></i>');
    // Sections of the home page.
    if (sectionOn(c, 'about')) r.push(`<a href="#" data-sheet="about" aria-label="${L().about}">${ico('user')}</a>`);
    if (sectionOn(c, 'services') && c.services.length) r.push(`<a href="#" data-sheet="services" aria-label="${L().services}">${ico('grid')}</a>`);
    if (showInstr(c)) r.push(`<a href="#" data-sheet="instr" aria-label="${L().instr}">${ico('note')}</a>`);
    if (sectionOn(c, 'booking')) r.push(`<a href="${BX.pageId ? esc(boot.base) + '/' : ''}#booking" data-mark="booking"${BX.pageId ? ' data-page="" data-hash="booking"' : ''} aria-label="${L().book}">${ico('cal')}</a>`);
    if (waNumber(c)) r.push(`<a class="wa" href="${esc(waLink(c))}" target="_blank" rel="noopener" aria-label="${L().wa}">${ico('wa')}</a>`);
    return r.join('');
  }

  function sheetHtml(kind, c) {
    if (kind === 'about') return `<p class="eyebrow">${L().about}</p><h1>${esc(c.about.title || c.clinic.doctor)}</h1>${c.about.text ? `<p class="lede">${esc(c.about.text)}</p>` : ''}${teamHtml(c)}
      <div class="row">${sectionOn(c, 'booking') ? `<a class="btn" href="#booking" data-close>${esc(c.hero.cta || L().book)}</a>` : ''}<button class="btn ghost" type="button" data-close>${L().toVideo}</button></div>`;
    if (kind === 'services') return `<p class="eyebrow">${L().servicesE}</p><h1>${L().services}</h1>${servicesHtml(c)}
      <div class="row">${sectionOn(c, 'booking') ? `<a class="btn" href="#booking" data-close>${esc(c.hero.cta || L().book)}</a>` : ''}<button class="btn ghost" type="button" data-close>${L().toVideo}</button></div>`;
    if (kind === 'instr') return `<p class="eyebrow">${L().instr}</p><h1>${L().instrT}</h1><p class="lede">${L().instrSub}</p>
      <div class="qlist">${c.instructions.items.map(x => `<a href="${esc(boot.base)}/q/${esc(x.id)}">${esc(x.title)}${ico('arrow')}</a>`).join('')}</div>`;
    return '';
  }

  // ---------- render ----------
  let player = null;
  /** Site layouts, each a class on <html>. Kept in step with src/render.ts. */
  const LAYOUTS = ['clinic', 'editorial', 'atelier'];

  // Cards rise in as they scroll into view. Public site only, and only when motion is allowed.
  let rvObs = null;
  function reveal() {
    if (BX.edit || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    rvObs?.disconnect();
    rvObs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rvObs.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('#landing .cardx, #landing .quotes figure, #landing .ba, #landing .faq details, #landing .lead').forEach(el => { el.classList.add('rv'); rvObs.observe(el); });
  }

  function render(c) {
    BX.cfg = c;
    applyTheme(c);
    document.documentElement.lang = c.lang === 'en' ? 'en' : 'ar';
    document.documentElement.dir = c.lang === 'en' ? 'ltr' : 'rtl';
    document.body.classList.toggle('mode-edit', BX.edit);
    const layout = LAYOUTS.includes(c.template) ? c.template : 'clinic';
    LAYOUTS.forEach(t => document.documentElement.classList.toggle('tpl-' + t, t === layout));
    if (!BX.edit) document.title = c.clinic.name;

    const brand = $('#tbBrand');
    brand.innerHTML = (c.clinic.logo ? `<img src="${media(c.clinic.logo)}" alt="">` : `<span class="mono">${esc(initials(c.clinic.name) || 'B')}</span>`) + `<span>${esc(c.clinic.name)}</span>`;
    $('#hint').textContent = L().hint;
    $('#rail').innerHTML = railHtml(c);
    $('#rail').setAttribute('aria-label', c.clinic.name);
    const page = BX.pageId ? (c.pages || []).find(p => p.id === BX.pageId) : null;
    if (BX.pageId && !page) BX.pageId = null;
    document.documentElement.classList.toggle('on-page', !!page);
    const secs = page ? page.sections : (c.sections || []);
    $('#landing').innerHTML = (page ? `<header class="page-head"><div class="wrap"><h1 class="h2"${ed('page-title')}>${esc(page.title)}</h1></div></header>` : '')
      + secs.map(s => sectionHtml(c, s)).join('') + footerHtml(c);
    reveal();
    if (BX.edit) {
      // In the editor the favicon follows the logo too.
      let fav = document.querySelector('link[rel=icon]');
      if (fav && c.clinic.logo) fav.href = BX.media(c.clinic.logo);
    }

    if (page) { if (!BX.edit) document.title = `${page.title} · ${c.clinic.name}`; markRail(); BX.afterRender?.(); return; }
    if (!player) player = BX.player = new window.BXPlayer({ canvas: $('#cv'), sticky: $('.sticky'), scrub: $('#scrub'), caps: $('#caps'), prog: $('#prog'), hint: $('#hint') });
    player.setOptions({ fit: c.look.fit, smooth: c.look.smooth, speed: c.look.speed });
    player.setCaptions(c.captions);
    player.setVideo(c.video || boot.templateVideo || null, u => BX.media(u));
    markRail();
    BX.afterRender?.();
  }
  BX.render = render;

  // ---------- sheets ----------
  const sheet = $('#sheet');
  let sheetFrom = null;
  function openSheet(kind) {
    sheetFrom = document.activeElement;
    $('#sheetBody').innerHTML = sheetHtml(kind, BX.cfg);
    $('#sheetBody').scrollTop = 0;
    sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('locked');
    $('#sheetX').focus({ preventScroll: true });
  }
  function closeSheet() {
    if (!sheet.classList.contains('open')) return;
    sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('locked');
    sheetFrom?.focus?.({ preventScroll: true });
  }
  BX.closeSheet = closeSheet;
  $('#sheetX').addEventListener('click', closeSheet);
  $('#sheetX').setAttribute('aria-label', 'close');
  sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { closeSheet(); $('#lightbox').classList.add('hidden'); } });

  document.addEventListener('click', e => {
    const sh = e.target.closest('[data-sheet]');
    if (sh) { e.preventDefault(); openSheet(sh.dataset.sheet); return; }
    const cl = e.target.closest('[data-close]');
    if (cl) {
      closeSheet();
      const href = cl.getAttribute('href');
      if (href && href.startsWith('#')) { e.preventDefault(); setTimeout(() => document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' }), 320); }
      return;
    }
    const h = e.target.closest('a[href^="#"]:not([data-act])');
    if (h && h.getAttribute('href').length > 1) {
      const t = document.querySelector(h.getAttribute('href'));
      if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth' }); }
      return;
    }
    if (e.target.closest('#tbBrand')) { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const a = e.target.closest('[data-act]');
    if (a && a.dataset.act === 'top') { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); return; }
    // portfolio filter + lightbox
    const chip = e.target.closest('.chip');
    if (chip) {
      const cat = chip.dataset.cat;
      chip.parentElement.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', String(x === chip)));
      chip.closest('.wrap').querySelectorAll('.gallery button').forEach(b => b.classList.toggle('hidden', !!cat && b.dataset.cat !== cat));
      return;
    }
    const g = e.target.closest('.gallery button');
    if (g) { $('#lbImg').src = g.dataset.full; $('#lightbox').classList.remove('hidden'); $('#lbX').focus(); return; }
    if (e.target.closest('#lbX') || e.target.id === 'lightbox') $('#lightbox').classList.add('hidden');
  });

  // before / after slider
  document.addEventListener('input', e => {
    if (e.target.matches('.ba-box input')) e.target.parentElement.style.setProperty('--pos', e.target.value + '%');
  });

  // ---------- rail: mark where you are ----------
  const rail = $('#rail');
  const narrow = matchMedia('(max-width: 1279px)');
  function markRail() {
    const links = [...document.querySelectorAll('#rail a')];
    if (!links.length) return;
    const line = innerHeight * 0.4;
    const past = el => el && el.offsetParent !== null && el.getBoundingClientRect().top <= line;
    let on = null;
    if (BX.pageId) on = links.find(l => l.dataset.page === BX.pageId);
    else {
      const bookLink = links.find(l => l.dataset.mark === 'booking');
      if (bookLink && past($('#booking'))) on = bookLink;
      else if (!past($('#landing'))) on = links.find(l => 'home' in l.dataset);
    }
    links.forEach(l => l.classList.toggle('on', l === on));
    const pv = !!BX.pageId || past($('#landing'));
    document.documentElement.classList.toggle('past-video', pv);
    // On smaller screens the rail folds into one button once the page content starts, so it never covers text.
    const fold = narrow.matches && pv;
    if (fold !== rail.classList.contains('fold')) { rail.classList.toggle('fold', fold); setRailOpen(false); }
  }
  function setRailOpen(open) {
    rail.classList.toggle('open', open);
    rail.querySelector('.rtog')?.setAttribute('aria-expanded', String(open));
  }
  BX.markRail = markRail;
  document.addEventListener('click', e => {
    const t = e.target.closest('#rail [data-act="rail"]');
    if (t) { e.preventDefault(); setRailOpen(!rail.classList.contains('open')); return; }
    if (rail.classList.contains('open') && (e.target.closest('#rail a') || !e.target.closest('#rail'))) setRailOpen(false);
  });
  addEventListener('scroll', markRail, { passive: true });

  // ---------- booking form ----------
  const fieldErr = (el, msg) => {
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    const em = el.parentElement.querySelector('em'); if (em) em.textContent = msg || '';
  };
  function checkLead(form) {
    const f = form.elements; let first = null;
    const name = f.name.value.trim(), phone = f.phone.value.replace(/[\s\-()]/g, ''), email = f.email.value.trim();
    const nOk = name.length >= 2, pOk = /^\+?\d{8,15}$/.test(phone), eOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    fieldErr(f.name, nOk ? '' : L().nameErr); if (!nOk) first ??= f.name;
    fieldErr(f.phone, pOk ? '' : L().phoneErr); if (!pOk) first ??= f.phone;
    fieldErr(f.email, eOk ? '' : L().emailErr); if (!eOk) first ??= f.email;
    return first;
  }
  document.addEventListener('submit', async e => {
    const form = e.target.closest('#lead'); if (!form) return;
    e.preventDefault();
    const bad = checkLead(form); if (bad) { bad.focus(); return; }
    if (BX.edit || !boot.slug) { toast(L().preview); return; }
    const f = form.elements, btn = form.querySelector('button[type=submit]');
    const body = {
      slug: boot.slug, name: f.name.value.trim(), phone: f.phone.value.replace(/[\s\-()]/g, ''), email: f.email.value.trim(),
      interest: f.interest?.value || '', via: f.via.value, note: f.note.value.trim(), website: f.website.value,
    };
    btn.disabled = true; btn.textContent = L().sending; $('#formErr').textContent = '';
    try {
      const r = await fetch('/api/lead', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.message || L().netErr);
      $('#doneTitle').textContent = L().thanks(body.name.split(' ')[0]);
      const wa = $('#doneWa');
      if (wa) wa.href = waLink(BX.cfg, `${L().waHello(BX.cfg.clinic.name)} (${body.name}${body.interest ? ', ' + body.interest : ''})`);
      form.classList.add('hidden'); $('#leadDone').classList.remove('hidden'); $('#leadDone').focus();
    } catch (err) {
      $('#formErr').textContent = err.message || L().netErr;
    } finally {
      btn.disabled = false; btn.textContent = L().send;
    }
  });
  document.addEventListener('input', e => { const form = e.target.closest('#lead'); if (form && e.target.getAttribute('aria-invalid') === 'true') checkLead(form); });
  document.addEventListener('click', e => {
    if (!e.target.closest('#leadAgain')) return;
    const form = $('#lead'); form.reset();
    form.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    form.querySelectorAll('em').forEach(x => x.textContent = '');
    $('#leadDone').classList.add('hidden'); form.classList.remove('hidden'); form.elements.name.focus();
  });

  if (boot.page && boot.config) BX.pageId = (boot.config.pages || []).find(p => p.slug === boot.page)?.id || null;
  if (boot.config) render(boot.config);
})();
