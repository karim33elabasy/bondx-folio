// Start page: pick a video (kept in IndexedDB for the editor) or a template.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const { esc, api, modal } = window.BXUI;
  const params = new URLSearchParams(location.search);

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 4000); }

  // An account that already has its one site gets told before it starts a second one.
  let blocked = null;
  async function useFile(f) {
    if (!f) return;
    if (blocked) { window.BXUI.limitModal(); return; }
    if (!f.type.startsWith('video/') && !/\.(mp4|mov|webm|m4v)$/i.test(f.name)) {
      // Photos dropped on the video area go the photo way.
      if (f.type.startsWith('image/')) return usePhotos([f]);
      $('#err').textContent = 'الملف ده مش فيديو. جرّب MP4 أو MOV أو WebM.'; return;
    }
    const maxMB = lim.videoMB || 300;
    if (f.size > maxMB * 1048576) { $('#err').textContent = `الفيديو أكبر من ${maxMB} ميجا. صوّره أقصر أو بجودة أقل وجرّب تاني.`; return; }
    $('#err').textContent = '';
    try {
      await window.BXStore.del('pending-photos').catch(() => {});
      await window.BXStore.set('pending-video', f);
      await window.BXStore.del('draft:new');
      location.href = '/edit?new=upload';
    } catch {
      $('#err').textContent = 'المتصفح ده مش بيسمح نحفظ الفيديو. جرّب كروم أو سفاري عادي (مش خاص).';
    }
  }
  // Photos instead of a video: kept in IndexedDB like the video, the editor turns them into a scroll slideshow.
  let lim = {};
  async function usePhotos(list) {
    if (blocked) { window.BXUI.limitModal(); return; }
    let fs = [...list].filter(f => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|avif)$/i.test(f.name));
    if (!fs.length) { $('#err').textContent = 'اختار صور (JPG أو PNG).'; return; }
    const max = lim.photos || 12;
    if (fs.length > max) fs = fs.slice(0, max);
    $('#err').textContent = '';
    try {
      await window.BXStore.del('pending-video');
      await window.BXStore.set('pending-photos', fs);
      await window.BXStore.del('draft:new');
      location.href = '/edit?new=upload';
    } catch {
      $('#err').textContent = 'المتصفح ده مش بيسمح نحفظ الصور. جرّب كروم أو سفاري عادي (مش خاص).';
    }
  }
  const photos = $('#photos');
  $('#pickPhotos').addEventListener('click', () => photos.click());
  photos.addEventListener('change', () => { const fs = [...photos.files]; photos.value = ''; usePhotos(fs); });

  const file = $('#file');
  $('#drop').addEventListener('click', () => file.click());
  $('#drop').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
  file.addEventListener('change', () => { const f = file.files[0]; file.value = ''; useFile(f); });
  addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
  addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
  addEventListener('drop', e => {
    e.preventDefault(); document.body.classList.remove('dragging');
    const fs = [...e.dataTransfer.files];
    if (fs.length > 1 && fs.every(f => f.type.startsWith('image/'))) usePhotos(fs); else useFile(fs[0]);
  });
  $('#ctaUp').addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => $('#drop').focus({ preventScroll: true }), 400); });

  window.BXStore.get('draft:new').then(d => { if (d?.config) $('#resume').classList.remove('hidden'); }).catch(() => {});

  // A tiny drawing of each layout in the palette it opens with.
  const TPL_COL = { clinic: ['#0B0E1A', '#7C5CFF'], editorial: ['#FFF6F1', '#FF5A47'], atelier: ['#1A0A10', '#D4A94F'] };
  // Real screenshots of each layout (public/img/tpl-*.webp); a template without one gets the drawing.
  const TPL_IMG = ['clinic', 'editorial', 'atelier'];
  function thumb(id, img) {
    if (img || TPL_IMG.includes(id)) return `<img src="${esc(img || `/img/tpl-${id}.webp`)}" alt="" width="800" height="600" loading="lazy" decoding="async">`;
    const k = TPL_COL[id] ? id : 'clinic', [bg, ac] = TPL_COL[k];
    return `<span class="tth tth-${k}" style="--tb:${bg};--ta:${ac}" aria-hidden="true"><i></i><b></b><b></b><b></b></span>`;
  }

  api('/api/public').then(info => {
    lim = info.limits || {};
    $('#photosHint').textContent = `لحد ${lim.photos || 12} ${(lim.photos || 12) > 10 ? 'صورة' : 'صور'}، زي حالات قبل وبعد أو صور العيادة. بتتعرض ورا بعض بحركة مع السكرول.`;
    $('#tpls').innerHTML = info.templates.map(t => `
      <a class="tpl" href="/edit?new=${encodeURIComponent(t.id)}">
        <div class="th">${thumb(t.id, t.thumb)}</div><b>${esc(t.name)}</b></a>`).join('');
    if (info.promo) {
      $('#promo').innerHTML = `<video src="${esc(info.promo)}" controls playsinline preload="metadata"></video>`;
    }
  }).catch(() => {});

  const GOOGLE = '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
  let methods = { google: true, email: false };
  function login(next = '/dashboard') {
    const m = modal(`<h2>ادخل حسابك</h2><p>علشان تعدّل موقعك وتشوف الحجوزات.</p>
      <a class="gbtn" href="/api/auth/google?next=${encodeURIComponent(next)}">${GOOGLE} كمّل بحساب جوجل</a>
      ${methods.email ? `<form class="ed-row" id="mf" style="flex-wrap:nowrap"><input class="in ltr" type="email" required placeholder="you@mail.com" style="flex:1"><button class="ed-btn" type="submit">ابعت رابط</button></form><p class="mute" id="mm"></p>` : ''}`);
    m.el.querySelector('#mf')?.addEventListener('submit', async e => {
      e.preventDefault();
      try { await api('/api/auth/email', { method: 'POST', body: { email: e.target.querySelector('input').value, next } }); m.el.querySelector('#mm').textContent = 'بعتنالك رابط على الإيميل.'; }
      catch (err) { m.el.querySelector('#mm').textContent = err.message; }
    });
  }
  $('#loginBtn').addEventListener('click', () => login());

  api('/api/auth/me').then(r => {
    methods = r.methods || methods;
    window.BXUI.accountMenu($('#acct'), r.user, { onLogin: () => login() });
    if (r.user) {
      const s0 = r.user.sites?.[0];
      if (!r.user.canCreate) {
        blocked = true;
        $('#hasSite').innerHTML = `<span class="badge live">موقعك شغال</span>
          <h2 style="font-size:var(--text-2xl)">أهلًا ${esc(r.user.name || '')}، موقعك المجاني جاهز${s0 ? `: ${esc(s0.name)}` : ''}</h2>
          <p class="mute">كل حساب ليه موقع واحد ببلاش. تقدر تعدّل موقعك في أي وقت، ولو محتاج موقع لفرع تاني أو موقع مخصوص كلّم فريق BondX.</p>
          ${s0 ? `<a class="link" href="${esc(s0.url)}" target="_blank" rel="noopener">${esc(s0.url.replace(/^https?:\/\//, ''))}</a>` : ''}
          <span class="row">${s0 ? `<a class="btn sm" href="/edit/${esc(s0.slug)}">عدّل موقعي</a><a class="btn ghost sm" href="${esc(s0.url)}" target="_blank" rel="noopener">افتح موقعي</a>` : ''}<a class="btn ghost sm" href="/dashboard">لوحة التحكم</a><a class="btn ghost sm" href="${window.BXUI.contactUrl('more_sites')}">كلّم BondX</a></span>`;
        document.body.classList.add('has-site-mode');
        $('#hasSite').classList.remove('hidden');
      }
    } else if (params.get('login') === '1') {
      login(params.get('next') || '/dashboard');
    }
  }).catch(() => {});
  // Templates stay open when the account already has a site: the editor explains the limit and offers a try-out.

  if (params.get('login') === 'failed') toast('الدخول مكملش. جرّب تاني.');
  if (params.get('login') === 'expired') toast('الرابط ده انتهى. اطلب رابط جديد.');

  // Bo explains the first step (and says who he is on the very first visit). Closed once, stays closed.
  const boStart = $('#boStart');
  if (boStart && window.BXBo) boStart.innerHTML = window.BXBo.html({
    pose: 'hello', key: 'start', intro: true, title: 'يلا نعمل موقع عيادتك',
    text: 'ارفع فيديو قصير وانت بتتمشى في العيادة، أو اختار شوية صور. كله بيتجهز على جهازك، ومفيش حاجة بتترفع غير لما تنشر.',
  });
})();
