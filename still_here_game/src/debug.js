// Query-string debug flags: ?nomodel=1 (capsule only) ?jpg=1 (force JPG textures) ?burdenbase=URL (test load failure)  ?fps=1  ?god=1  ?at=pocket_a|pocket_b|pocket_c|arena  ?safe=1 (fake notch insets)  ?dpr=N  ?shot=1
const qs = new URLSearchParams(location.search);
export const DBG = {
  qs,
  fps: qs.get('fps') === '1' || qs.has('fps') && qs.get('fps') !== '0',
  god: qs.get('god') === '1',
  at: qs.get('at') || '',
  safe: qs.has('safe')
};
window.__errors = [];
addEventListener('error', (e) => window.__errors.push(String(e.message || e)));
addEventListener('unhandledrejection', (e) => window.__errors.push('rej:' + (e.reason && e.reason.message || e.reason)));
export function fatal(e) {
  console.error(e); const b = document.getElementById('err'); b.style.display = 'block'; b.textContent = 'Could not start: ' + (e && e.message || e);
  const l = document.getElementById('load'); if (l) l.style.display = 'none';
}
