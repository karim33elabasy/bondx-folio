/* ==========================================================================
   BondX Folio — Shared Vanilla JS Interactions
   Zero dependencies • CSP-safe local script • Works on file:// and https://
   ========================================================================== */

(function () {
  'use strict';

  /* ── Toast Manager ─────────────────────────────────────────────────────── */
  function ensureToastContainer() {
    let el = document.querySelector('.bx-toasts');
    if (!el) {
      el = document.createElement('div');
      el.className = 'bx-toasts';
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    return el;
  }

  window.bxToast = function (message, variant) {
    const wrap = ensureToastContainer();
    const toast = document.createElement('div');
    toast.className = 'bx-toast' + (variant ? ' bx-toast--' + variant : '');
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    wrap.appendChild(toast);
    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(function () { toast.remove(); }, 200);
    }, 3200);
  };

  /* ── Account Menu Dropdowns ────────────────────────────────────────────── */
  function closeAllMenus() {
    document.querySelectorAll('.bx-menu.is-open').forEach(function (m) {
      m.classList.remove('is-open');
      const trig = m.closest('.bx-account')?.querySelector('[aria-expanded]');
      if (trig) trig.setAttribute('aria-expanded', 'false');
    });
  }

  document.addEventListener('click', function (e) {
    const trigger = e.target.closest('[data-menu-toggle]');
    if (trigger) {
      e.stopPropagation();
      const targetId = trigger.getAttribute('data-menu-toggle');
      const menu = targetId ? document.getElementById(targetId) : trigger.parentElement.querySelector('.bx-menu');
      const wasOpen = menu && menu.classList.contains('is-open');
      closeAllMenus();
      if (menu && !wasOpen) {
        menu.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
      }
      return;
    }
    if (!e.target.closest('.bx-menu')) {
      closeAllMenus();
    }
  });

  /* ── Modals & Bottom Sheets ────────────────────────────────────────────── */
  window.bxOpenModal = function (id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  };

  window.bxCloseModal = function (id) {
    const el = id ? document.getElementById(id) : document.querySelector('.bx-backdrop.is-open, .bx-sheet.is-open');
    if (!el) return;
    el.classList.remove('is-open');
    document.body.style.overflow = '';
  };

  document.addEventListener('click', function (e) {
    const opener = e.target.closest('[data-modal-open]');
    if (opener) {
      e.preventDefault();
      window.bxOpenModal(opener.getAttribute('data-modal-open'));
      return;
    }
    const closer = e.target.closest('[data-modal-close]');
    if (closer) {
      e.preventDefault();
      const target = closer.getAttribute('data-modal-close');
      window.bxCloseModal(target || undefined);
      return;
    }
    if (e.target.classList.contains('bx-backdrop')) {
      e.target.classList.remove('is-open');
      document.body.style.overflow = '';
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeAllMenus();
      document.querySelectorAll('.bx-backdrop.is-open, .bx-sheet.is-open').forEach(function (el) {
        el.classList.remove('is-open');
      });
      document.body.style.overflow = '';
    }
  });

  /* ── Tabs & Panel Switching ────────────────────────────────────────────── */
  document.addEventListener('click', function (e) {
    const tab = e.target.closest('[data-tab-target]');
    if (!tab) return;
    const group = tab.getAttribute('data-tab-group') || '';
    const targetId = tab.getAttribute('data-tab-target');
    const scope = group
      ? document.querySelectorAll('[data-tab-group="' + group + '"]')
      : tab.parentElement.querySelectorAll('[data-tab-target]');

    scope.forEach(function (btn) {
      btn.classList.remove('is-active');
      btn.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('is-active');
    tab.setAttribute('aria-selected', 'true');

    if (group) {
      document.querySelectorAll('[data-tab-panel="' + group + '"]').forEach(function (p) {
        p.hidden = p.id !== targetId;
      });
    } else if (targetId) {
      const target = document.getElementById(targetId);
      if (target && target.parentElement) {
        Array.from(target.parentElement.children).forEach(function (c) {
          c.hidden = c.id !== targetId;
        });
      }
    }
  });

  /* ── Live Palette Switcher ─────────────────────────────────────────────── */
  document.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-set-palette]');
    if (!btn) return;
    const palette = btn.getAttribute('data-set-palette');
    const targetSel = btn.getAttribute('data-palette-target');
    const target = targetSel ? document.querySelector(targetSel) : document.documentElement;
    if (!target) return;
    if (palette === 'brand') {
      target.removeAttribute('data-palette');
    } else {
      target.setAttribute('data-palette', palette);
    }
    btn.closest('[data-palette-group], .bx-palette-grid, .bx-row')?.querySelectorAll('[data-set-palette]').forEach(function (b) {
      b.classList.toggle('is-active', b === btn);
      b.setAttribute('aria-pressed', String(b === btn));
    });
  });

  /* ── Copy to Clipboard ─────────────────────────────────────────────────── */
  document.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-copy]');
    if (!btn) return;
    const text = btn.getAttribute('data-copy');
    const isAr = document.documentElement.dir === 'rtl';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        window.bxToast(isAr ? 'تم نسخ الرابط' : 'Copied to clipboard', 'success');
      }).catch(function () {
        window.bxToast(isAr ? 'النسخ: ' + text : 'Copy: ' + text);
      });
    } else {
      window.bxToast(isAr ? 'تم نسخ: ' + text : 'Copied: ' + text, 'success');
    }
  });

  /* ── Live AR / EN Direction Switcher ───────────────────────────────────── */
  window.bxApplyLang = function (lang) {
    const html = document.documentElement;
    const isAr = lang === 'ar';
    html.lang = isAr ? 'ar' : 'en';
    html.dir = isAr ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-ar][data-en]').forEach(function (el) {
      const val = el.getAttribute(isAr ? 'data-ar' : 'data-en');
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        el.placeholder = val;
      } else {
        el.textContent = val;
      }
    });
    document.querySelectorAll('[data-lang-toggle]').forEach(function (btn) {
      btn.textContent = isAr ? 'EN' : 'AR';
      btn.setAttribute('aria-label', isAr ? 'Switch to English' : 'التبديل للعربية');
    });
  };

  document.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-lang-toggle]');
    if (!btn) return;
    const next = document.documentElement.lang === 'ar' ? 'en' : 'ar';
    window.bxApplyLang(next);
  });

  /* ── Before / After Slider ─────────────────────────────────────────────── */
  document.querySelectorAll('.bx-compare').forEach(function (wrap) {
    const range = wrap.querySelector('.bx-compare__range');
    if (!range) return;
    const update = function () {
      wrap.style.setProperty('--split', range.value + '%');
    };
    range.addEventListener('input', update);
    update();
  });

  /* ── Demo Toast Triggers ───────────────────────────────────────────────── */
  document.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-toast]');
    if (!btn) return;
    const msg = btn.getAttribute('data-toast');
    const variant = btn.getAttribute('data-toast-variant') || '';
    window.bxToast(msg, variant);
  });

  /* ── Offline Status Banner ─────────────────────────────────────────────── */
  function updateOnline() {
    const banner = document.querySelector('.bx-offline-banner');
    if (!banner) return;
    banner.classList.toggle('is-visible', !navigator.onLine);
  }
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
})();
