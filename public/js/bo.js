// Bo, the BondX helper: a small pose + speech bubble that guides the doctor. Shared by the start page,
// the dashboard and the editor. Dismissals are remembered per key in localStorage.
(() => {
  'use strict';
  const POSES = ['hello', 'thumbs', 'thinking', 'booking', 'messaging', 'growth', 'website'];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = (() => { try { return window.localStorage; } catch { return null; } })();
  const K = k => 'bo-off:' + k;
  const seen = k => !!(k && store && store.getItem(K(k)));
  const hide = k => { if (k && store) try { store.setItem(K(k), '1'); } catch { /* private mode */ } };
  const src = p => `/bo/pose-${POSES.includes(p) ? p : 'hello'}.webp`;

  /**
   * HTML for a Bo card. opts: { pose, title, text, actions: [{ label, href?, attrs?, ghost? }], key, cls }
   * text and title are escaped; actions[].attrs is trusted markup written by our own code.
   * With a key the card has a close button and stays hidden once closed.
   */
  function html(o) {
    if (o.key && seen(o.key)) return '';
    const acts = (o.actions || []).map(a => a.href
      ? `<a class="btn sm${a.ghost ? ' ghost' : ''}" href="${esc(a.href)}"${a.attrs ? ' ' + a.attrs : ''}>${esc(a.label)}</a>`
      : `<button class="btn sm${a.ghost ? ' ghost' : ''}" type="button"${a.attrs ? ' ' + a.attrs : ''}>${esc(a.label)}</button>`).join('');
    return `<div class="bo-card${o.cls ? ' ' + o.cls : ''}"${o.key ? ` data-bo-key="${esc(o.key)}"` : ''} role="note">
      <img class="bo-card__img" src="${src(o.pose)}" alt="" width="60" height="110" loading="lazy" decoding="async">
      <div class="bo-card__say"><span class="bo-card__who">Bo</span>${o.title ? `<b>${esc(o.title)}</b>` : ''}<p>${esc(o.text)}</p>${acts ? `<div class="bo-card__acts">${acts}</div>` : ''}</div>
      ${o.key ? '<button class="bo-card__x" type="button" data-bo-x aria-label="اقفل">×</button>' : ''}
    </div>`;
  }

  /** A floating bubble pinned to the bottom of the screen (shown once per key). Returns the element or null. */
  function float(o) {
    if (o.key && seen(o.key)) return null;
    const el = document.createElement('div');
    el.className = 'bo-float' + (o.cls ? ' ' + o.cls : '');
    el.innerHTML = html({ ...o, key: o.key || 'float' });
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-in'));
    if (o.ms) setTimeout(() => close(el), o.ms);
    return el;
  }

  function close(el) {
    if (!el) return;
    const box = el.closest('.bo-float') || el;
    box.classList.remove('is-in');
    box.classList.add('is-out');
    setTimeout(() => box.remove(), 260);
  }

  document.addEventListener('click', e => {
    const x = e.target.closest('[data-bo-x]');
    if (!x) return;
    const card = x.closest('.bo-card');
    hide(card?.dataset.boKey);
    close(card);
  });

  window.BXBo = { html, float, close, seen, hide, src };
})();
