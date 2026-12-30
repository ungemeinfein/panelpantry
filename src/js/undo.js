// The bar with Undo.

// the undo bar leaves by itself, or with a swipe to either side or down
const UNDO_MS = 8000;
let undoTimer = 0,
  undoTimerFor = null,
  undoPull = null;
function startUndoTimer() {
  const u = $('undo');
  if (u.hidden || state.undo.stays || ['used', 'rests'].includes(state.v)) {
    clearTimeout(undoTimer);
    undoTimerFor = null;
    return;
  }
  if (undoTimerFor === state.undo) return;
  clearTimeout(undoTimer);
  undoTimerFor = state.undo;
  undoTimer = setTimeout(() => dismissUndo('translateY(40%)'), UNDO_MS);
}
function dismissUndo(way) {
  const u = $('undo'),
    was = state.undo;
  clearTimeout(undoTimer);
  u.className = 'slide';
  u.style.transform = way;
  u.style.opacity = 0;
  setTimeout(() => {
    if (state.undo !== was) return;
    state.undo = undoTimerFor = null;
    u.hidden = true;
    u.innerHTML = u.className = u.style.cssText = '';
    save();
  }, 200);
}
document.addEventListener('pointerdown', (e) => {
  const u = e.target.closest?.('#undo');
  if (!u || u.className) return;
  undoPull = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
  clearTimeout(undoTimer);
});
document.addEventListener('pointermove', (e) => {
  if (!undoPull) return;
  undoPull.dx = e.clientX - undoPull.x;
  undoPull.dy = Math.max(0, e.clientY - undoPull.y);
  const u = $('undo'),
    side = Math.abs(undoPull.dx) > undoPull.dy;
  u.style.transform = side ? `translateX(${undoPull.dx}px)` : `translateY(${undoPull.dy}px)`;
  u.style.opacity = Math.max(0.3, 1 - Math.max(Math.abs(undoPull.dx) / 300, undoPull.dy / 120));
});
for (const t of ['pointerup', 'pointercancel'])
  document.addEventListener(t, () => {
    if (!undoPull) return;
    const { dx, dy } = undoPull,
      side = Math.abs(dx) > dy,
      u = $('undo');
    undoPull = null;
    if (!state.undo || u.hidden) return;
    if (side ? Math.abs(dx) > 60 : dy > 30) {
      undoPulledAt = Date.now();
      return dismissUndo(side ? `translateX(${dx > 0 ? 110 : -110}%)` : 'translateY(100%)');
    }
    if (Math.max(Math.abs(dx), dy) > 10) undoPulledAt = Date.now();
    u.style.cssText = '';
    undoTimerFor = null;
    startUndoTimer();
  });
document.addEventListener('focusin', (e) => {
  if (e.target.closest('#undo')) clearTimeout(undoTimer);
});
document.addEventListener('focusout', (e) => {
  if (e.target.closest('#undo')) {
    undoTimerFor = null;
    startUndoTimer();
  }
});
let undoPulledAt = 0; // a swipe that ends on the Undo button is not a tap on it
// call before any change that a mis-tap could cause
// While offcuts are being added, each step remembers the one before, so Undo takes them back one at a time and the used piece last.
// undo.buy: an item that has just run out, so the message offers to buy more of it
// listed: it put something on the shopping list, so the message leads there too
const rememberUndo = (t, listed) => {
  state.undo = {
    text: t,
    ...(listed && { listed: 1 }),
    data: JSON.stringify([
      state.stock,
      state.mats,
      state.locs,
      state.lastLoc,
      state.find.got || 0,
      state.projects,
      state.receipts,
      state.uses,
      state.supplies,
      state.extras,
      state.tasks,
    ]),
    ...(state.form?.left && state.used && { used: JSON.stringify(state.used), prev: state.undo }),
  };
};
