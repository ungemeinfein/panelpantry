// Photos and the drawing: swiping, dots, full screen.

const currentSlide = (w) => {
  if (w.scrollLeft >= w.scrollWidth - w.clientWidth - 4) return w.children.length - 1;
  const c = [...w.children],
    x = w.scrollLeft + c[0].offsetLeft;
  return c.reduce((b, e, i) => (Math.abs(e.offsetLeft - x) < Math.abs(c[b].offsetLeft - x) ? i : b), 0);
};
const updateDots = (t) => {
  const n = currentSlide(t);
  [...t.nextElementSibling.children].forEach((d, i) => (d.className = i === n ? 'on' : 'off'));
};
document.addEventListener(
  'scroll',
  (e) => {
    const t = e.target;
    if (t.classList?.contains('swipe') || t.classList?.contains('reel')) updateDots(t);
  },
  true,
);
// The drawing in full screen, taken from the page behind it with everything marked on it. The switch comes along, and the flat
// drawing can also be swiped away to the right. In 3D a finger turns the piece, so there it is the switch that takes the swipe.
let changedInFull = false; // the page behind is only drawn anew once full screen is closed
// The saw blade counts where there are cuts. Going through a pile the line keeps its place, so that nothing moves
const sawInFull = (c, pile) =>
  c.dataset.sawn || pile?.marked ? `<p class="saw${c.dataset.sawn ? '' : ' unseen'}">${sawText()}</p>` : '';
const showDrawing = (from) => {
  const f = $('full'),
    c = from.cloneNode(),
    pile = state.v === 'piece' && from.dataset.big ? pileOnPage() : null;
  c.classList.add('big');
  c.dataset.big = 1;
  f.className = 'draw';
  f.setAttribute('aria-label', tr('Drawing'));
  f.innerHTML = `${sawInFull(c, pile)}${pile ? pileHtml(pieceById(state.id), pile, 'fullpile') : ''}<div class="foot"><button id="shut" data-a="shut">${tr('Close')}</button>${c.dataset.plan ? planSwitch('fullflat') : ''}</div>`;
  f.prepend(c);
  f.showModal();
  $('shut').focus();
  historyForOverlay();
  yaw = YAW_BIG;
  lean = 0;
  paintBox(c);
};
const switchInFull = (flat) => {
  const c = document.querySelector('#full canvas[data-plan]');
  if (!c || flat === +!!state.flat) return;
  state.flat = flat;
  save();
  changedInFull = true;
  c.dataset.plan = flat ? 'flat' : '3d';
  c.classList.toggle('flat', !!flat);
  c.areas = [];
  $('fullflat').outerHTML = planSwitch('fullflat');
  paintBox(c);
  if (!reducedMotion())
    c.animate(
      [
        { opacity: 0, translate: `${flat ? 40 : -40}px 0` },
        { opacity: 1, translate: '0 0' },
      ],
      {
        duration: 200,
        easing: 'ease-out',
      },
    );
};
$('full').addEventListener('pointerdown', (e) => {
  const c = document.querySelector('#full canvas[data-plan]');
  if (!c || !e.target.closest('canvas.flat')) return;
  const up = (m) => {
    if (m.pointerId !== e.pointerId) return;
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    if (m.type === 'pointercancel') return;
    const dx = m.clientX - e.clientX,
      dy = m.clientY - e.clientY,
      // a plan that is turned is read with the phone on its side, where a swipe to the right runs down the screen
      far = c.turned && e.target === c && Math.abs(dy) > Math.abs(dx) ? dy : Math.abs(dx) > Math.abs(dy) ? dx : 0;
    if (Math.abs(far) < 50) return;
    lastTurnAt = Date.now(); // so it is no tap on a grey area
    switchInFull(far < 0 ? 1 : 0);
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
});
Object.assign(actions, {
  fullflat(d) {
    if (Date.now() - lastTurnAt > 400) switchInFull(+d.v); // the end of a swipe is not a tap
  },
  // from a card in a list
  enlarge(d, e) {
    showDrawing(e.target.closest('li').querySelector('canvas.box'));
  },
});
$('full').addEventListener('close', () => {
  $('full').innerHTML = '';
  historyAfterOverlay();
  if (changedInFull) {
    changedInFull = false;
    render();
  }
  const b = document.querySelector('#view canvas.box[data-big]');
  if (b) {
    yaw = YAW_BIG;
    lean = 0;
    paintBox(b);
  }
});
