// Shared helpers for the editor, the dashboard and the admin panel: API calls, modals, QR and images.
(() => {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  class ApiError extends Error { constructor(status, body) { super(body?.message || 'حصلت مشكلة، جرّب تاني.'); this.status = status; this.body = body; } }

  async function api(path, { method = 'GET', body, raw, type } = {}) {
    const headers = {};
    let payload;
    if (raw !== undefined) { payload = raw; headers['content-type'] = type || raw.type || 'application/octet-stream'; }
    else if (body !== undefined) { payload = JSON.stringify(body); headers['content-type'] = 'application/json'; }
    let r;
    try { r = await fetch(path, { method, headers, body: payload, credentials: 'same-origin' }); }
    catch { throw new ApiError(0, { message: 'مفيش إنترنت أو السيرفر مش بيرد. جرّب تاني.' }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new ApiError(r.status, j);
    return j;
  }

  /** Opens a modal. Returns {el, close}. */
  function modal(html, { onClose, closable = true } = {}) {
    const el = document.createElement('div');
    el.className = 'mdl'; el.dir = 'rtl';
    el.innerHTML = `<div class="mdl-in" role="dialog" aria-modal="true">${closable ? '<button class="mdl-x" type="button" aria-label="إغلاق">✕</button>' : ''}${html}</div>`;
    document.body.appendChild(el);
    const prev = document.activeElement;
    const close = () => { el.remove(); removeEventListener('keydown', key); onClose?.(); prev?.focus?.({ preventScroll: true }); };
    const key = e => { if (e.key === 'Escape' && closable) close(); };
    addEventListener('keydown', key);
    if (closable) {
      el.querySelector('.mdl-x').addEventListener('click', close);
      el.addEventListener('click', e => { if (e.target === el) close(); });
    }
    setTimeout(() => (el.querySelector('[autofocus]') || el.querySelector('input,button:not(.mdl-x),a'))?.focus(), 30);
    return { el, close };
  }

  const qrUrl = (link, big) => `/qr.svg?d=${encodeURIComponent(link)}${big ? '' : ''}`;
  const waShare = text => `https://wa.me/?text=${encodeURIComponent(text)}`;

  /** QR three ways: big on screen, printable card, WhatsApp share. */
  function qrModal({ link, title, cardUrl }) {
    const m = modal(`
      <h2>${esc(title)}</h2>
      <div class="qrbig"><div class="qrbox"><img src="${esc(qrUrl(link))}" alt="QR"></div></div>
      <div class="ready-link"><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link.replace(/^https?:\/\//, ''))}</a><button class="ed-btn sm" type="button" data-copy>انسخ</button></div>
      <div class="ed-row" style="justify-content:center">
        ${cardUrl ? `<a class="ed-btn" href="${esc(cardUrl)}" target="_blank" rel="noopener">اطبع كارت</a>` : ''}
        <a class="ed-btn" href="${esc(waShare(title + '\n' + link))}" target="_blank" rel="noopener">ابعت على واتساب</a>
        <button class="ed-btn" type="button" data-full>كبّر الكود</button>
      </div>`);
    m.el.querySelector('[data-copy]').addEventListener('click', e => copy(link, e.target));
    m.el.querySelector('[data-full]').addEventListener('click', () => {
      const f = document.createElement('div');
      f.style.cssText = 'position:fixed;inset:0;z-index:90;background:#fff;display:grid;place-items:center;padding:4vmin;cursor:zoom-out';
      f.innerHTML = `<img src="${esc(qrUrl(link))}" alt="QR" style="width:min(92vw,92vh);height:auto">`;
      f.addEventListener('click', () => f.remove());
      document.body.appendChild(f);
    });
    return m;
  }

  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    if (btn) { const o = btn.textContent; btn.textContent = 'اتنسخ ✓'; setTimeout(() => (btn.textContent = o), 1500); }
  }

  /** Compress an image in the browser to about targetKB. SVG under the target is kept as it is. */
  async function compressImage(file, { maxEdge = 1600, targetKB = 300, keepAlpha = false } = {}) {
    if (file.type === 'image/svg+xml') {
      if (file.size <= targetKB * 1024) return file;
      throw new Error('ملف الـ SVG كبير، صغّره أو استعمل PNG.');
    }
    if (!/^image\//.test(file.type)) throw new Error('الملف ده مش صورة.');
    let bmp;
    try { bmp = await createImageBitmap(file); } catch { throw new Error('مقدرناش نقرا الصورة دي. جرّب JPG أو PNG.'); }
    let edge = maxEdge;
    const webp = keepAlpha && document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp');
    const type = keepAlpha ? (webp ? 'image/webp' : 'image/png') : 'image/jpeg';
    for (let attempt = 0; attempt < 6; attempt++) {
      const s = Math.min(1, edge / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bmp.width * s)); c.height = Math.max(1, Math.round(bmp.height * s));
      const x = c.getContext('2d');
      if (!keepAlpha) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
      x.drawImage(bmp, 0, 0, c.width, c.height);
      for (const q of [0.82, 0.72, 0.62, 0.5]) {
        const b = await new Promise(r => c.toBlob(r, type, q));
        if (b && b.size <= targetKB * 1024) { bmp.close?.(); return b; }
        if (type === 'image/png') break;
      }
      edge = Math.round(edge * 0.75);
    }
    bmp.close?.();
    throw new Error('الصورة كبيرة قوي، جرّب صورة أصغر.');
  }

  /** Dominant saturated colour of an image, for the palette suggestion. */
  async function dominantColor(blobOrUrl) {
    try {
      const blob = typeof blobOrUrl === 'string' ? await (await fetch(blobOrUrl)).blob() : blobOrUrl;
      let bmp;
      if (blob.type === 'image/svg+xml') {
        const img = new Image(); img.src = URL.createObjectURL(blob); await img.decode(); bmp = img;
      } else bmp = await createImageBitmap(blob);
      const c = document.createElement('canvas'); c.width = c.height = 40;
      const x = c.getContext('2d'); x.drawImage(bmp, 0, 0, 40, 40);
      const d = x.getImageData(0, 0, 40, 40).data;
      const buckets = new Map();
      for (let i = 0; i < d.length; i += 4) {
        const [r, g, b, a] = [d[i], d[i + 1], d[i + 2], d[i + 3]];
        if (a < 128) continue;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const sat = mx ? (mx - mn) / mx : 0;
        if (sat < 0.25 || mx < 50 || mn > 235) continue;
        const key = `${r >> 5},${g >> 5},${b >> 5}`;
        const e = buckets.get(key) || { w: 0, c: 0, r: 0, g: 0, b: 0 };
        e.w += 1 + sat; e.c++; e.r += r; e.g += g; e.b += b; buckets.set(key, e);
      }
      let best = null;
      for (const e of buckets.values()) if (!best || e.w > best.w) best = e;
      if (!best) return null;
      return '#' + [best.r, best.g, best.b].map(v => Math.round(v / best.c).toString(16).padStart(2, '0')).join('');
    } catch { return null; }
  }

  // ---------- account menu: every app page shows who is signed in ----------
  /** Where people reach BondX: the contact form on the company site. */
  function contactUrl(topic) {
    const host = location.hostname.replace(/^app\./, '');
    const base = /^(localhost|127\.0\.0\.1)$/.test(host) ? `${location.origin}/www` : `https://${host}`;
    return `${base}/${topic ? `?topic=${encodeURIComponent(topic)}` : ''}#contact`;
  }
  /** Explains the one-site limit and offers the contact form. */
  function limitModal(message) {
    return modal(`<h2>موقع واحد لكل حساب</h2><p>${esc(message || 'حسابك فيه موقع واحد، وده الحد المتاح دلوقتي. لو محتاج موقع تاني لعيادة أو فرع تاني كلمنا ونظبطهولك.')}</p>
      <div class="ed-row"><a class="btn" href="${contactUrl('more_sites')}">كلمنا</a><a class="btn ghost" href="/dashboard">موقعي الحالي</a></div>`);
  }
  const initials = n => (String(n || '').trim().split(/\s+/).slice(0, 2).map(w => Array.from(w)[0] || '').join('') || 'B').toUpperCase();
  const LOGIN_G = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="M10 17l5-5-5-5M15 12H3"/></svg>';
  /**
   * Fills `el` with the account chip: a sign-in button for guests; for a signed-in person their photo and name,
   * opening a menu with their website, dashboard, profile, a new site (or the one-site note) and sign out.
   * `onLogin` opens the sign-in dialog of the page, if it has one.
   */
  function accountMenu(el, user, { onLogin, compact = false } = {}) {
    if (!el) return;
    if (!user) {
      el.innerHTML = `<button class="btn ghost sm acct-in" type="button">${LOGIN_G}<span>دخول</span></button>`;
      el.querySelector('button').addEventListener('click', () => (onLogin ? onLogin() : (location.href = '/?login=1&next=' + encodeURIComponent(location.pathname))));
      return;
    }
    const av = user.picture ? `<img class="av" src="${esc(user.picture)}" alt="" referrerpolicy="no-referrer">` : `<span class="av">${esc(initials(user.name || user.email))}</span>`;
    const site = user.sites?.[0];
    el.innerHTML = `<button class="who${compact ? ' compact' : ''}" type="button" aria-haspopup="menu" aria-expanded="false" title="${esc(user.email)}">${av}<b>${esc(user.name || user.email)}</b><i class="dot" aria-label="داخل"></i></button>
      <div class="amenu" role="menu" hidden>
        <div class="mh"><b>${esc(user.name || 'حسابي')}</b><span dir="ltr">${esc(user.email)}</span><span class="ok">● انت داخل بالحساب ده</span></div>
        ${(user.sites || []).map(s => `<a role="menuitem" href="${esc(s.url)}" target="_blank" rel="noopener">موقعي: ${esc(s.name)}</a>`).join('')}
        ${site ? `<a role="menuitem" href="/edit/${esc(site.slug)}">عدّل موقعي</a>` : ''}
        <a role="menuitem" href="/dashboard">لوحة التحكم</a>
        <a role="menuitem" href="/dashboard#profile">حسابي وبياناتي</a>
        ${user.canCreate ? '<a role="menuitem" href="/">اعمل موقع جديد</a>' : `<button role="menuitem" type="button" data-limit>اعمل موقع جديد <small class="lock">موقع واحد لكل حساب</small></button>`}
        ${user.admin ? '<a role="menuitem" href="/admin">الأدمن</a>' : ''}
        <a role="menuitem" href="${contactUrl()}">كلم BondX</a>
        <button role="menuitem" type="button" class="out" data-out>خروج</button>
      </div>`;
    const btn = el.querySelector('.who'), menu = el.querySelector('.amenu');
    const setOpen = o => { menu.hidden = !o; btn.setAttribute('aria-expanded', String(o)); };
    btn.addEventListener('click', e => { e.stopPropagation(); setOpen(menu.hidden); });
    document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('.amenu')) setOpen(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus(); } });
    menu.querySelector('[data-limit]')?.addEventListener('click', () => { setOpen(false); limitModal(); });
    menu.querySelector('[data-out]').addEventListener('click', async () => {
      await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
      location.href = '/';
    });
  }

  window.BXUI = { esc, api, ApiError, modal, qrModal, qrUrl, waShare, copy, compressImage, dominantColor, accountMenu, limitModal, contactUrl };
})();
