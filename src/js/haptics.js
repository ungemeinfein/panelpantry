// Feeling it. Android: a short tick for every tap, and on the ruler for every centimetre, a stronger one every ten. A fast pull skips some instead of buzzing.
const vibrate = (ms) => {
  try {
    navigator.vibrate?.(ms);
  } catch {}
};
let lastTickAt = 0,
  lastNotch = 0;
const rulerTick = (v) => {
  const n = Date.now(),
    ten = (Math.floor(v / 10) !== Math.floor(lastNotch / 10) && Math.abs(v - lastNotch) < 10) || v % 10 === 0;
  lastNotch = v;
  if (!ten && n - lastTickAt < 45) return;
  lastTickAt = n;
  vibrate(ten ? 22 : 10);
};
document.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('button,.pick')) vibrate(14);
  },
  true,
);
// iPhones don't let web apps do this, there the pressed look has to do.
document.addEventListener('touchstart', () => {}, { passive: true }); // without this, Safari doesn't show a button as pressed
