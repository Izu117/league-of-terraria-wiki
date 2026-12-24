/* Set the day or night theme before the first paint. */
(() => {
  let scene = '';
  try { scene = window.localStorage.getItem('lot-scene') || ''; } catch { /* storage blocked */ }
  document.documentElement.dataset.theme = scene === 'night' ? 'dark' : 'light';
})();
