// round sizes to tap under the ruler; taken out as too busy. To bring them back: [50,100,150,200,250,280]
const PICKS = [],
  PX_PER_CM = 10,
  TAPE_CM = 600; // px per cm on the tape, longest size in cm
const numberInput = (path, val, unit) =>
  `<div class="num"><button data-a="bump" data-k="${path}" data-v="-1" id="minus" aria-label="1 ${unit} less">−1</button><label><input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next" id="n-${path}" data-in="${path}" data-go="next" value="${esc(val || '')}" placeholder="0" aria-label="${unit === 'mm' ? 'Thickness in mm' : 'Size in cm'}"><span>${unit}</span></label><button data-a="bump" data-k="${path}" data-v="1" id="more" aria-label="1 ${unit} more">+1</button></div>`;
// drag the tape for the rough size, tap -1 and +1 for the last centimetres
const sizeInput = (path, val, max) =>
  (path.startsWith('form.') ? '<canvas class="box live" data-live="1" aria-hidden="true"></canvas>' : '') +
  numberInput(path, val, 'cm') +
  `<div class="tapebox" aria-hidden="true"><div class="tape" id="tape" data-k="${path}" tabindex="-1"><div>${Array.from({ length: TAPE_CM / 10 + 1 }, (_, i) => `<i style="left:calc(50cqw + ${i * 10 * PX_PER_CM}px)">${i * 10}</i>`).join('')}</div></div></div>
${
  PICKS.length
    ? `<div class="col3">${PICKS.filter((n) => !max || n <= max)
        .map(
          (n) =>
            `<button id="q${n}" data-a="put" data-k="${path}" data-v="${n}" class="${toNumber(val) === n ? 'on' : ''}">${n}</button>`,
        )
        .join('')}</div>`
    : ''
}`;
const syncTape = () => {
  paintLive();
  const t = $('tape');
  if (!t) return;
  const [o, k] = fieldAt(t.dataset.k);
  if (!o) return;
  gliding = 0;
  t.scrollLeft = toNumber(o[k]) * PX_PER_CM;
  t.at = t.scrollLeft;
};
// on arrival the ruler glides the last 5 cm into place, to show that it moves; the number stays as it is
let gliding = 0;
function glideTape() {
  const t = $('tape');
  if (!t || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const end = t.scrollLeft,
    me = (gliding = Date.now() + Math.random());
  let t0;
  const step = (n) => {
    if (gliding !== me || !t.isConnected) return;
    t0 ??= n;
    const q = Math.min(1, (n - t0) / 900);
    t.scrollLeft = end - 5 * PX_PER_CM * (1 - q) ** 3;
    t.at = t.scrollLeft;
    if (q < 1) requestAnimationFrame(step);
    else gliding = 0;
  };
  step(performance.now());
}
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
    if (t.id !== 'tape' || Math.abs(t.scrollLeft - t.at) < 1) return;
    t.at = -9;
    const [o, k] = fieldAt(t.dataset.k),
      v = String(Math.max(1, Math.round(t.scrollLeft / PX_PER_CM)));
    if (o[k] === v) return;
    o[k] = v;
    rulerTick(+v);
    $('n-' + t.dataset.k).value = v;
    paintLive();
    document.querySelectorAll('[data-a=put]').forEach((b) => (b.className = b.dataset.v === v ? 'on' : ''));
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
  addEventListener('pointermove', mv);
  addEventListener('pointerup', () => removeEventListener('pointermove', mv), { once: true });
});
