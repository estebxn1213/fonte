/* A new version went online while this page was loading: its files changed names. Load the page again, only once. */
(function () {
  function again() {
    var n = performance.getEntriesByType('navigation')[0];
    if (!navigator.onLine || !n || n.type === 'reload') return false;
    setTimeout(function () { location.reload(); }, 1200); return true;
  }
  addEventListener('error', function (e) { var t = e.target; if (t && (t.tagName === 'SCRIPT' || (t.tagName === 'LINK' && t.rel === 'stylesheet'))) again(); }, true);
  addEventListener('vite:preloadError', function (e) { if (again()) e.preventDefault(); });
})();
