(function () {
  'use strict';
  document.querySelectorAll('[data-contact-state]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const state = btn.getAttribute('data-contact-state');
      document.querySelectorAll('[data-contact-state]').forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      const formEl = document.getElementById('contactFormFields');
      const okEl = document.getElementById('contactSuccess');
      const errEl = document.getElementById('contactError');
      if (formEl) formEl.hidden = state !== 'form';
      if (okEl) okEl.hidden = state !== 'success';
      if (errEl) errEl.hidden = state !== 'error';
    });
  });

  const soundBtn = document.getElementById('soundToggle');
  if (soundBtn) {
    soundBtn.addEventListener('click', function () {
      const pressed = soundBtn.getAttribute('aria-pressed') === 'true';
      soundBtn.setAttribute('aria-pressed', String(!pressed));
    });
  }
})();
