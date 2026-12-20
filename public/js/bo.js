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

  // Bo introduces himself once per browser: the first card that asks for it in the first visit says hello,
  // and only that card keeps saying it when the page re-renders. Everywhere else he just talks.
  let introKey = null;
  function intro(key) {
    if (introKey) return introKey === key;
    if (store && store.getItem('bo-met')) return false;
    introKey = key;
    try { store && store.setItem('bo-met', '1'); } catch { /* private mode */ }
    return true;
  }

  /** One line from Bo as a chat message: his round avatar beside a bubble (like a messenger app). */
  function msg(text, o = {}) {
    return `<div class="bo-msg${o.cls ? ' ' + o.cls : ''}"><img class="bo-msg__av" src="/bo/avatar.webp" alt="Bo" width="36" height="36"><p class="bo-msg__b"${o.id ? ` id="${esc(o.id)}"` : ''}>${esc(text)}</p></div>`;
  }

  /**
   * HTML for a Bo card. opts: { pose, title, text, actions: [{ label, href?, attrs?, ghost? }], key, cls, intro }
   * intro: true or an id; this card may be where Bo first says who he is (see intro()).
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
      <div class="bo-card__say">${o.intro && intro(typeof o.intro === 'string' ? o.intro : (o.key || o.pose || 'card')) ? '<span class="bo-card__hi">أهلًا، أنا Bo 👋 هكون معاك في كل خطوة.</span>' : ''}${o.title ? `<b>${esc(o.title)}</b>` : ''}<p>${esc(o.text)}</p>${acts ? `<div class="bo-card__acts">${acts}</div>` : ''}</div>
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

  window.BXBo = { html, msg, float, close, seen, hide, src };
})();
