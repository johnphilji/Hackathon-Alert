// Runs before the page is drawn, so a chosen theme never flashes the other one first.
(() => {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const read = () => { try { return JSON.parse(localStorage.getItem('theme')) || 'auto'; } catch { return 'auto'; } };
  let now = read();
  const show = () => {
    const isDark = now === 'dark' || (now === 'auto' && dark.matches);
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]').content = isDark ? '#0f0f12' : '#ffffff';
  };
  dark.addEventListener('change', show);
  window.theme = { get: () => now, isDark: () => document.documentElement.dataset.theme === 'dark', set(v) { now = v; try { localStorage.setItem('theme', JSON.stringify(v)); } catch {} show(); } };
  show();
})();
