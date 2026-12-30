// Holding down -1 or +1 keeps counting, faster and faster. A tap still counts one, on the click.
// While it counts, only the number changes: a full render() would take the button away from under the finger.

const HOLD_AFTER = 400, // ms until a press is a hold
  HOLD_SLOWEST = 150, // ms between two steps at first
  HOLD_FASTEST = 50; // still slow enough to let go close to the right number
let holding = 0, // the button that is held down
  countedBy = 0, // the button that has counted: letting go of it is not a tap as well
  holdTimer;
function stopHolding() {
  clearTimeout(holdTimer);
  if (holding && holding === countedBy) {
    save();
    if (holding.dataset.k.startsWith('supply-')) setTimeout(render); // the last one gone changes more than the number
  }
  holding = 0;
}
function holdStep(b, wait) {
  const { k } = b.dataset,
    input = $('n-' + k);
  if (!b.isConnected || b.disabled || !input || !countOne(b.dataset)) return stopHolding();
  countedBy = b;
  const [o, field] = fieldAt(k);
  input.value = o[field];
  sayLimits(input);
  syncTape();
  rulerTick(toNumber(o[field]));
  holdTimer = setTimeout(holdStep, wait, b, Math.max(HOLD_FASTEST, wait * 0.93));
}
document.addEventListener('pointerdown', (e) => {
  stopHolding();
  countedBy = 0;
  const b = e.target.closest?.('.num button');
  if (!b || b.disabled || e.button || !e.isPrimary) return;
  holding = b;
  holdTimer = setTimeout(holdStep, HOLD_AFTER, b, HOLD_SLOWEST);
});
// sliding off the button stops it, as letting go does
document.addEventListener('pointermove', (e) => {
  if (holding && e.isPrimary && !holding.contains(document.elementFromPoint(e.clientX, e.clientY))) stopHolding();
});
for (const w of ['pointerup', 'pointercancel', 'visibilitychange']) document.addEventListener(w, stopHolding);
for (const w of ['blur', 'pagehide']) addEventListener(w, stopHolding);
document.addEventListener('contextmenu', (e) => {
  if (e.target.closest?.('.num button')) e.preventDefault(); // a long press on Android
});
document.addEventListener(
  'click',
  (e) => {
    if (!countedBy || !e.detail || !countedBy.contains(e.target)) return;
    countedBy = 0;
    e.stopImmediatePropagation();
  },
  true,
);
