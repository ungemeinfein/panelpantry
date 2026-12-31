// Setting a size: the tape measure, -1 and +1, or typing.

const PX_PER_MM = 1,
  TAPE_MM = 6000, // the longest size on the tape
  TAPE_STEP = 10; // dragging counts in these, the last few millimetres come from -1 and +1 or typing
const numberInput = (path, val, unit) =>
  `<div class="num"><button data-a="bump" data-k="${path}" data-v="-1" id="minus" aria-label="${tr`1 ${unit} less`}">−1</button><label><input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next" id="n-${path}" data-in="${path}" data-go="next" value="${esc(val || '')}" placeholder="0" aria-label="${path === 'form.t' ? tr('Thickness in mm') : tr('Size in mm')}"><span>${unit}</span></label><button data-a="bump" data-k="${path}" data-v="1" id="more" aria-label="${tr`1 ${unit} more`}">+1</button></div>`;
// sizes are kept in full millimetres
const roundedText = (v) => (v % 1 && Math.round(v) ? tr`Will be rounded to ${Math.round(v)} mm` : '');
// drag the tape for the rough size, tap -1 and +1 for the last millimetres
const sizeInput = (path, val) =>
  (path.startsWith('form.') ? '<canvas class="box live" data-live="1" aria-hidden="true"></canvas>' : '') +
  numberInput(path, val, 'mm') +
  `<p class="limit" id="limit" role="status"${roundedText(toNumber(val)) ? '' : ' hidden'}>${roundedText(toNumber(val))}</p>` +
  `<div class="tapebox" aria-hidden="true"><div class="tape" id="tape" data-k="${path}" tabindex="-1"><div>${Array.from({ length: TAPE_MM / 100 + 1 }, (_, i) => `<i style="left:calc(50cqw + ${i * 100 * PX_PER_MM}px)">${i * 100}</i>`).join('')}</div></div></div>`;
const syncTape = () => {
  paintLive();
  const t = $('tape');
  if (!t) return;
  const [o, k] = fieldAt(t.dataset.k);
  if (!o) return;
  gliding = 0;
  t.scrollLeft = toNumber(o[k]) * PX_PER_MM;
  t.at = t.scrollLeft;
};
// moves the ruler by itself, which never changes the number
let gliding = 0;
function glide(t, from, end, ms) {
  const me = (gliding = Date.now() + Math.random());
  let t0;
  const step = (n) => {
    if (gliding !== me || !t.isConnected) return;
    t0 ??= n;
    const q = reducedMotion() ? 1 : Math.min(1, (n - t0) / ms);
    t.scrollLeft = end - (end - from) * (1 - q) ** 3;
    t.at = t.scrollLeft;
    if (q < 1) requestAnimationFrame(step);
    else gliding = 0;
  };
  step(performance.now());
}
// on arrival it glides the last 50 mm into place, to show that it can be moved
function glideTape() {
  const t = $('tape');
  if (t) glide(t, t.scrollLeft - 50 * PX_PER_MM, t.scrollLeft, 900);
}
// let go between two steps, it settles on the one the number shows
let held = 0,
  settling;
function settleSoon(t) {
  clearTimeout(settling);
  settling = setTimeout(() => {
    if (held || t.at !== -9 || !t.isConnected) return;
    const [o, k] = fieldAt(t.dataset.k);
    if (o) glide(t, t.scrollLeft, toNumber(o[k]) * PX_PER_MM, 160);
  }, 90);
}
for (const w of ['touchstart', 'touchend', 'touchcancel'])
  document.addEventListener(
    w,
    (e) => {
      const t = e.target.closest?.('#tape');
      if (!t) return;
      held = e.touches.length;
      if (!held) settleSoon(t);
    },
    { capture: true, passive: true },
  );
for (const w of ['pointerdown', 'wheel'])
  document.addEventListener(
    w,
    (e) => {
      if (gliding && e.target.closest?.('#tape')) syncTape();
    },
    { capture: true, passive: true },
  );
document.addEventListener(
  'scroll',
  (e) => {
    const t = e.target;
    // hidden while the keyboard is open, it reports 0: that is nobody moving it
    if (t.id !== 'tape' || !t.clientWidth || Math.abs(t.scrollLeft - t.at) < 1) return;
    t.at = -9; // moved by hand
    settleSoon(t);
    const [o, k] = fieldAt(t.dataset.k),
      v = String(Math.max(1, Math.round(t.scrollLeft / PX_PER_MM / TAPE_STEP)) * TAPE_STEP);
    if (o[k] === v) return;
    o[k] = v;
    rulerTick(+v / TAPE_STEP);
    $('n-' + t.dataset.k).value = v;
    sayLimits($('n-' + t.dataset.k));
    paintLive();
    save();
  },
  true,
);
// touch drags the tape natively; a mouse needs help
document.addEventListener('pointerdown', (e) => {
  const t = e.target.closest?.('#tape');
  if (!t || e.pointerType !== 'mouse') return;
  e.preventDefault();
  const x = e.clientX,
    l = t.scrollLeft,
    mv = (m) => (t.scrollLeft = l + x - m.clientX);
  held = 1;
  addEventListener('pointermove', mv);
  addEventListener(
    'pointerup',
    () => {
      held = 0;
      settleSoon(t);
      removeEventListener('pointermove', mv);
    },
    { once: true },
  );
});
