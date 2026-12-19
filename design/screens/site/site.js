(function () {
  'use strict';

  const scenes = [
    '../../assets/placeholders/scene-reception.svg',
    '../../assets/placeholders/scene-chair.svg',
    '../../assets/placeholders/scene-imaging.svg',
    '../../assets/placeholders/scene-lounge.svg'
  ];

  const backdrop = document.getElementById('scrollSceneImg');
  let activeIdx = 0;

  function onScroll() {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(1, Math.max(0, window.scrollY / max));
    document.documentElement.style.setProperty('--scroll-pct', (pct * 100).toFixed(1) + '%');

    if (backdrop) {
      const idx = Math.min(scenes.length - 1, Math.floor(pct * scenes.length));
      if (idx !== activeIdx) {
        activeIdx = idx;
        backdrop.src = scenes[idx];
      }
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Booking form state switcher */
  document.querySelectorAll('[data-booking-state]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const st = btn.getAttribute('data-booking-state');
      document.querySelectorAll('[data-booking-state]').forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      ['b-form', 'b-ok', 'b-err', 'b-limit'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.hidden = id !== ('b-' + st);
      });
    });
  });
})();
