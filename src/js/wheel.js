// The row of pills on the home screen: which stock it is about. The chosen one always sits in the middle and the others beside it,
// so the row goes round: after the last comes the first again. A swipe turns it, and so does a tap on a pill at the side.
// The big buttons below change along with it, one page for each pill, and can be swiped just the same.
//
// Every pill is there twice, or one would have to jump from one end to the other in plain sight. All of them lie on top of each other
// in the middle, and paintWheel() pushes each to its place.

const TAB_KEYS = Object.keys(TABS);
const WHEEL_GAP = 3, // on top of what the smaller size leaves
  WHEEL_SMALLER = 0.12, // how much smaller the ones at the side are
  WHEEL_MS = 380;
const wheelHtml = () =>
  `<div id="wheel" role="group" aria-label="${tr('What to look at')}">${[0, 1]
    .flatMap((copy) =>
      TAB_KEYS.map(
        (k) =>
          `<button id="kind-${k}-${copy}" data-a="pickkind" data-v="${k}">${icon(TABS[k].pic)}${TABS[k].name}</button>`,
      ),
    )
    .join('')}</div>`;
// Where the row stands: a whole number is a pill in the middle, and it counts on endlessly in both directions.
let wheelAt = 0,
  wheelFrame = 0;
const wrap = (n, length) => ((n % length) + length) % length;
const wheelIndex = () => TAB_KEYS.indexOf(tabNow());
// the middle of pill n, in pixels from the middle of pill 0; they are as wide as their icon and words
const pillPlaces = (row) => {
  const width = TAB_KEYS.map((k, i) => row.children[i].offsetWidth),
    n = width.length,
    step = width.map((w, i) => (w + width[(i + 1) % n]) / 2 + WHEEL_GAP),
    round = sum(step, (x) => x);
  return (i) => Math.floor(i / n) * round + sum(step.slice(0, wrap(i, n)), (x) => x);
};
function paintWheel() {
  const row = $('wheel');
  if (!row) return;
  if (!wheelFrame && !wheelDrag && wrap(Math.round(wheelAt), TAB_KEYS.length) !== wheelIndex()) wheelAt = wheelIndex();
  const place = pillPlaces(row),
    low = Math.floor(wheelAt),
    middle = place(low) + (place(low + 1) - place(low)) * (wheelAt - low),
    all = [...row.children],
    half = all.length / 2;
  all.forEach((b, i) => {
    const away = wrap(i - wheelAt + half, all.length) - half, // in pills, to the nearer side
      far = Math.abs(away),
      seen = Math.max(0, Math.min(1, (1.7 - far) / 0.5)),
      on = far < 0.5;
    b.style.transform = `translateX(calc(-50% + ${place(Math.round(wheelAt + away)) - middle}px)) scale(${1 - WHEEL_SMALLER * Math.min(1, far)})`;
    b.style.opacity = seen;
    b.style.visibility = seen ? '' : 'hidden';
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  });
  paintPages();
}
// The pages lie on top of each other too. The one that was on show leaves with the finger, and the next one doesn't come in from the
// side but appears where it stays, once most of the first is gone: side by side they looked like a board being pushed around.
let wheelRest = 0; // the pill in the middle before all this
function paintPages() {
  const n = TAB_KEYS.length,
    box = $('pages');
  if (!wheelFrame && !wheelDrag) wheelRest = Math.round(wheelAt);
  while (Math.abs(wheelAt - wheelRest) >= 1) wheelRest += Math.sign(wheelAt - wheelRest);
  const gone = wheelAt - wheelRest,
    far = Math.abs(gone),
    leaving = wrap(wheelRest, n),
    coming = wrap(wheelRest + Math.sign(gone), n);
  [...box.children].forEach((page, i) => {
    const shown = Math.max(0, i === leaving ? 1 - far / 0.65 : i === coming ? (far - 0.4) / 0.6 : 0);
    page.style.transform = !far
      ? ''
      : i === leaving
        ? `translateX(${-gone * box.clientWidth}px)`
        : `scale(${0.96 + 0.04 * shown})`;
    page.style.opacity = shown;
    page.style.visibility = shown ? '' : 'hidden';
  });
}
function turnWheel(to) {
  cancelAnimationFrame(wheelFrame);
  wheelFrame = 0;
  const from = wheelAt,
    began = performance.now(),
    move = (now) => {
      const t = reducedMotion() ? 1 : Math.max(0, Math.min(1, (now - began) / WHEEL_MS));
      wheelAt = from + (to - from) * (1 - (1 - t) ** 3);
      wheelFrame = t < 1 ? requestAnimationFrame(move) : 0;
      if (t === 1) wheelAt = to;
      paintWheel();
    };
  const tab = TAB_KEYS[wrap(to, TAB_KEYS.length)];
  wheelFrame = requestAnimationFrame(move); // before render(), which would otherwise put the row there at once
  if (tab === tabNow()) return;
  state.tab = tab;
  vibrate(10);
  render();
}
let wheelDrag = null, // from = where the row stood, x, y = where the finger went down, going 1 = it is a swipe, page 1 = on the big buttons
  wheelLetGo = 0;
document.addEventListener('pointerdown', (e) => {
  if (wheelDrag || e.button || !e.isPrimary || !e.target.closest?.('#wheel, #pages')) return;
  const page = !!e.target.closest('#pages');
  if (page && e.clientX - $('phone').getBoundingClientRect().left < 24) return; // from the edge it is the phone's way back
  wheelDrag = { page, from: wheelAt, x: e.clientX, y: e.clientY, going: 0, last: e.clientX, at: e.timeStamp, speed: 0 };
});
document.addEventListener('pointermove', (e) => {
  const d = wheelDrag,
    row = $('wheel');
  if (!d || !e.isPrimary || !row) return;
  if (!d.going) {
    const across = Math.abs(e.clientX - d.x);
    if (across < 8 || across < Math.abs(e.clientY - d.y)) return;
    d.going = 1;
    $('pages').classList.add('sliding');
    cancelAnimationFrame(wheelFrame); // caught while it was still turning
    wheelFrame = 0;
    d.from = wheelAt;
    d.x = d.last = e.clientX;
  }
  const place = pillPlaces(row),
    pitch = d.page ? $('pages').clientWidth : place(TAB_KEYS.length) / TAB_KEYS.length, // what is under the finger stays there
    ms = e.timeStamp - d.at;
  if (ms > 0) d.speed = (e.clientX - d.last) / ms;
  d.last = e.clientX;
  d.at = e.timeStamp;
  wheelAt = d.from - (e.clientX - d.x) / pitch;
  paintWheel();
});
// Otherwise the browser takes the swipe for a scroll that is still running out, and now and then swallows the next tap
document.addEventListener('touchmove', (e) => wheelDrag?.going && e.cancelable && e.preventDefault(), {
  passive: false,
});
for (const end of ['pointerup', 'pointercancel'])
  document.addEventListener(end, (e) => {
    const d = wheelDrag;
    if (!d || !e.isPrimary) return;
    wheelDrag = null;
    if (!d.going) return;
    $('pages')?.classList.remove('sliding');
    wheelLetGo = Date.now();
    const start = Math.round(d.from),
      moved = wheelAt - start,
      flick = e.timeStamp - d.at < 60 && Math.abs(d.speed) > 0.3 && Math.sign(d.speed) === -Math.sign(moved);
    let to = Math.round(wheelAt);
    if (to === start && end === 'pointerup' && (flick || Math.abs(moved) > (d.page ? 0.2 : 0.25)))
      to += Math.sign(moved); // a short swipe is enough
    turnWheel(to);
  });
// the end of a swipe is not a tap on what is under the finger
document.addEventListener(
  'click',
  (e) => {
    if (Date.now() - wheelLetGo < 400 && e.target.closest('#wheel, #pages')) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true,
);
Object.assign(actions, {
  // the shorter way round
  pickkind(d) {
    const n = TAB_KEYS.length,
      half = Math.floor(n / 2);
    turnWheel(Math.round(wheelAt) + wrap(TAB_KEYS.indexOf(d.v) - wrap(Math.round(wheelAt), n) + half, n) - half);
  },
});
