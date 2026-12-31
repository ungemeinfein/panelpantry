// The last one of an item is gone: does he want to keep it, with none left, or is it done with? Asked every time, and only once the
// number has settled: not while −1 is held down or tapped on. Closing it without an answer keeps the item.
//
// Only for hardware and paint. A sheet that is used up leaves My stock anyway, stays under "Used", and no row with a zero is left behind.

const SETTLED_AFTER = 700; // ms without a tap
let ranOut = null, // what the question is about: id, undo = what brings back the last one, if there is something. Never saved
  ranOutTimer,
  pressed = false, // a finger is down: what opens now would be under it
  pressedAt = 0;
for (const w of ['pointerdown', 'pointerup', 'pointercancel'])
  document.addEventListener(
    w,
    () => {
      pressed = w === 'pointerdown';
      pressedAt = Date.now();
    },
    true,
  );

// called whenever the last one goes, see supplyChanged()
function askWhenSettled(id) {
  clearTimeout(ranOutTimer);
  ranOutTimer = setTimeout(() => {
    const s = supplyById(id);
    if (!s || supplyTotal(s) || !['supplies', 'supply'].includes(state.v) || $('full').open) return;
    if (sheet.open && !sheet.querySelector(`[data-supply="${id}"]`)) return; // he went on to something else
    if (pressed || Date.now() - pressedAt < SETTLED_AFTER) return askWhenSettled(id);
    openRanOut(s);
  }, SETTLED_AFTER);
}
function openRanOut(s, undo) {
  clearTimeout(ranOutTimer);
  leaveOverlays();
  ranOut = { id: s.id, undo };
  const listed = wanted(s) ? tr`${wanted(s)} on the shopping list` : tr('On the shopping list');
  openSheet(
    tr('None left'),
    `<p class="about"><b>${nameHtml(s)}</b> ${tr('None left')}</p><ul>${s.low ? '' : optionHtml(s, 'keeptobuy', 'cart', tr('Keep and add to shopping list'))}${optionHtml(s, 'keepsupply', 'tick', tr('Keep'), s.low ? listed : '')}${optionHtml(s, 'removesupply', 'clear', tr('Remove'))}</ul>`,
  );
  if (undo) sheet.dataset.stay = true;
}
// one Undo for both: the answer, and the last one that went before it
const rememberAnswer = (text, listed) => {
  rememberUndo(text, listed);
  if (ranOut?.undo) state.undo.data = ranOut.undo;
};

Object.assign(actions, {
  keepsupply() {
    leaveOverlays();
  },
  keeptobuy(d) {
    leaveOverlays();
    const s = supplyById(+d.v);
    if (!s) return;
    rememberAnswer(tr`1× ${supplyName(s)} on the shopping list.`, 1);
    s.low = s.want = 1;
    s.ed = Date.now();
    render();
  },
  removesupply(d) {
    leaveOverlays();
    const s = supplyById(+d.v);
    if (!s) return;
    rememberAnswer(tr`Removed: ${supplyName(s)}.`);
    state.supplies = state.supplies.filter((x) => x !== s);
    if (state.v === 'supply') actions.back();
    else render();
  },
});
