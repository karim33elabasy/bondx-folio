(function () {
  'use strict';
  const card = document.getElementById('qrCard');
  document.getElementById('qrA6')?.addEventListener('click', function () { card?.classList.remove('is-card'); });
  document.getElementById('qrBiz')?.addEventListener('click', function () { card?.classList.add('is-card'); });
  document.getElementById('qrPrint')?.addEventListener('click', function () { window.print(); });
})();
