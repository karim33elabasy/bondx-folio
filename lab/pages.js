// Shared behaviour for About / Services.
// Inside the video page's sheet: links back to the video close the sheet instead of reloading it
// (reloading would throw away the frames). Opened on their own: they behave like normal links.
(() => {
  const inSheet = window.parent !== window;
  if (inSheet) document.body.classList.add('in-sheet');
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-home]');
    if (!a || !inSheet) return;
    e.preventDefault();
    const id = a.dataset.home;
    window.parent.postMessage(id ? { type: 'goto', id } : { type: 'close' }, location.origin);
  });
})();
