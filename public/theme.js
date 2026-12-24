/* Set the day or night theme before the first paint. */
(() => {
  let scene = '';
  try { scene = window.localStorage.getItem('lot-scene') || ''; } catch { /* storage blocked */ }
  const hash = window.location.hash;
  document.documentElement.dataset.tab = !hash || hash === '#home' ? 'home' : 'devlog';
  document.documentElement.dataset.theme = scene === 'night' ? 'dark' : 'light';
})();
