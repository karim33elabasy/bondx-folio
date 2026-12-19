(function () {
  'use strict';

  const inspector = document.getElementById('edInspector');
  const titleEl = document.getElementById('edInspectorTitle');
  const crumbEl = document.getElementById('edBreadcrumb');
  const canvasFrame = document.getElementById('edCanvasFrame');

  function openPanel(panelName, label, crumb) {
    document.querySelectorAll('.ed-dock__btn').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-panel') === panelName);
    });
    document.querySelectorAll('[data-ed-pane]').forEach(function (p) {
      p.hidden = p.getAttribute('data-ed-pane') !== panelName;
    });
    if (titleEl && label) titleEl.textContent = label;
    if (crumbEl && crumb) crumbEl.textContent = crumb;
    if (inspector) inspector.classList.remove('is-collapsed');
  }

  document.querySelectorAll('.ed-dock__btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const panel = btn.getAttribute('data-panel');
      const label = btn.getAttribute('data-title') || panel;
      const crumb = btn.getAttribute('data-crumb') || 'الرئيسية';
      openPanel(panel, label, crumb);
    });
  });

  /* Collapse / Expand Inspector */
  document.getElementById('edCloseInspector')?.addEventListener('click', function () {
    inspector?.classList.add('is-collapsed');
    document.querySelectorAll('.ed-dock__btn').forEach(function (b) { b.classList.remove('is-active'); });
  });

  /* Mobile Sheet Expand Detent */
  document.getElementById('edSheetToggle')?.addEventListener('click', function () {
    inspector?.classList.toggle('is-expanded');
  });

  /* Direct Canvas Selection */
  document.querySelectorAll('.ed-selectable').forEach(function (el) {
    el.addEventListener('click', function (e) {
      if (e.target.closest('.ed-microbar')) return;
      e.stopPropagation();
      document.querySelectorAll('.ed-selectable').forEach(function (n) { n.classList.remove('is-selected'); });
      el.classList.add('is-selected');
      const kind = el.getAttribute('data-select-kind') || 'sections';
      const label = el.getAttribute('data-select-label') || 'تعديل القسم';
      const crumb = el.getAttribute('data-select-crumb') || 'الرئيسية › قسم محدد';
      openPanel(kind, label, crumb);
    });
  });

  /* Viewport Preview Toggle (Desktop / Mobile) */
  document.querySelectorAll('[data-viewport]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const mode = btn.getAttribute('data-viewport');
      document.querySelectorAll('[data-viewport]').forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      canvasFrame?.classList.toggle('is-mobile', mode === 'mobile');
    });
  });

  /* Custom accent contrast warning demo */
  const customColor = document.getElementById('edCustomAccent');
  const contrastWarn = document.getElementById('edContrastWarn');
  if (customColor && contrastWarn) {
    customColor.addEventListener('input', function () {
      const hex = customColor.value.toLowerCase();
      // Simple brightness check to demonstrate live warning
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      contrastWarn.hidden = lum < 0.72;
      canvasFrame?.style.setProperty('--accent', hex);
      canvasFrame?.style.setProperty('--accent-bright', hex);
    });
  }

  /* Live clinic name binding inside editor preview */
  const clinicInput = document.getElementById('edClinicName');
  const clinicPreview = document.getElementById('edPreviewClinicName');
  if (clinicInput && clinicPreview) {
    clinicInput.addEventListener('input', function () {
      clinicPreview.textContent = clinicInput.value || 'اسم عيادتك';
    });
  }
})();
