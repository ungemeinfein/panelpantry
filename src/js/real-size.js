// One screw or nail as large as it really is, filling the screen: to hold one against it, or just to see what 4 × 50 is. Only where length
// and thickness are known. Those two are true, and how wide the head is goes by what is usual for the thickness.
//
// How large a millimetre is on this screen stands in screen-scale.js. A screw that is longer than the screen is moved with a finger, never made smaller.

const CARD_WIDE = 53.98, // mm, ISO 7810 ID-1, upright
  CARD_ROUND = 3.18;

// ---- the screw

const hasRealSize = (s) => s.k === 'box' && toNumber(s.len) > 0 && toNumber(s.d) > 0;
// How much of the head lies above where its length begins, in thicknesses: screws that sink in are measured with their head, all others below it
const ABOVE = { raised: 0.27, round: 0.78, washer: 0.6, hex: 0.78, cylinder: 0.9 };
let realScale = 0, // of the one on show
  realAbove = null; // its head from above, which the scene draws
const realButton = (s) =>
  hasRealSize(s)
    ? `<button id="realsize" class="quiet withicon" data-a="realsize" data-v="${s.id}">${icon('enlarge')}<span>${tr('Real size')}</span></button>`
    : '';

function paintReal() {
  const s = supplyById(state.sid),
    cv = $('realscrew');
  if (!cv || !s) return;
  const m = realScale,
    W = cv.parentNode.clientWidth,
    len = toNumber(s.len),
    d = toNumber(s.d),
    nail = hardwareKind(s) === 'nails',
    shape = nail ? 'nail' : headName(s) ? s.head : 'sunk',
    above = (ABOVE[shape] || 0) * d,
    top = 24 + above * m,
    H = Math.max(cv.parentNode.clientHeight, top + len * m + 40),
    // a phone has no room for a picture of any height
    sharp = Math.min(devicePixelRatio || 1, 3, 12000 / H),
    g = cv.getContext('2d'),
    font = getComputedStyle($('phone')).fontFamily,
    ink = '#2a0606';
  cv.width = Math.round(W * sharp);
  cv.height = Math.round(H * sharp);
  cv.style.height = `${H}px`;
  g.scale(sharp, sharp);
  // the ruler at the edge, as long as the screw: every mm, the tens with their number
  g.fillStyle = ink;
  g.textBaseline = 'middle';
  for (let i = 0; i <= len; i++) {
    const long = i % 10 ? (i % 5 ? 9 : 14) : 20;
    g.globalAlpha = i % 10 ? 0.55 : 0.9;
    g.fillRect(0, top + i * m - 0.5, long, 1);
    if (i % 10) continue;
    g.font = `500 13px ${font}`;
    g.fillText(i, 26, top + i * m);
  }
  const middle = Math.max(W * 0.33, 58 + 1.5 * d * m),
    beside = middle + Math.max(1.45 * d * m, 20) + 22;
  // from where to where it is measured
  g.globalAlpha = 0.35;
  for (const y of [top, top + len * m]) g.fillRect(50, y - 0.5, beside - 50, 1);
  g.globalAlpha = 1;
  drawFastener(g, middle, top - above * m, Math.PI / 2, (len + above) * m, d * m, shape, metalOf(s));
  // what it is, and its head from above, just as large
  g.fillStyle = ink;
  g.font = `700 30px ${font}`;
  const words = screwText(s).replace(/ mm$/, '');
  g.fillText(words, beside, top + 14);
  let y = top + 46;
  g.font = `500 17px ${font}`;
  for (const text of [nail ? kindName(s) : headName(s).replace(/\u00ad/g, ''), driveName(s)].filter(Boolean)) {
    g.fillText(text, beside, y, W - beside - 10);
    y += 25;
  }
  if (realAbove) g.drawImage(realAbove, beside - realAbove.air, y - realAbove.air, realAbove.side, realAbove.side);
}
// both ways lead here: it is measured anew for every screw, as he may have changed something about the screen
function showReal() {
  const s = supplyById(state.sid),
    f = $('full');
  realAbove = driveName(s) ? headFromAbove(s, toNumber(s.d) * realScale) : null;
  f.className = 'real';
  f.setAttribute('aria-label', tr`${nameHtml(s)} in real size`);
  f.innerHTML = `<div class="paperroll"><canvas id="realscrew" role="img" aria-label="${tr`${nameHtml(s)} in real size`}"></canvas></div><div class="foot"><button id="shut" data-a="shut">${tr('Close')}</button><button id="checksize" data-a="checksize">${tr('Size off?')}</button></div>`;
  paintReal();
}

// ---- the bank card

let cardScale = 0;
function paintCardEdge() {
  const c = $('bankcard');
  if (!c) return;
  c.style.width = `${CARD_WIDE * cardScale}px`;
  c.style.borderTopLeftRadius = c.style.borderTopRightRadius = `${CARD_ROUND * cardScale}px`;
}
const moveCardEdge = (px) => {
  const room = $('full').clientWidth - 8;
  cardScale = Math.max(SCALE_LEAST, Math.min(SCALE_MOST, room / CARD_WIDE, cardScale + px / CARD_WIDE));
  paintCardEdge();
};
function showCardCheck(first) {
  const f = $('full');
  f.className = 'real';
  f.setAttribute('aria-label', tr('Check the size'));
  // near to what most phones and monitors have
  cardScale = realScale || (matchMedia('(pointer: coarse)').matches ? 6 : 3.8);
  // all there is to tap stands above the card, or it would lie on it
  f.innerHTML = `<div class="cardroom"><div class="cardwords"><h1>${tr('Lay a bank card here')}</h1><p>${first ? `${tr('This screen’s size isn’t known yet. It only takes this once.')} ` : ''}${tr('Put its left edge on the left line, then move the right line until the card fits.')}</p></div><div class="foot"><button id="cardless" class="quiet" data-a="cardedge" data-v="-1" aria-label="${tr('Narrower')}">−</button><button id="cardmore" class="quiet" data-a="cardedge" data-v="1" aria-label="${tr('Wider')}">+</button><button id="cardfits" data-a="cardfits">${tr('It fits')}</button></div><div id="bankcard"><i aria-hidden="true">${icon('along')}</i></div></div>`;
  moveCardEdge(0);
}
$('full').addEventListener('pointerdown', (e) => {
  if (!$('bankcard') || !e.isPrimary || e.target.closest('button')) return;
  let x = e.clientX;
  const move = (m) => {
      if (m.pointerId !== e.pointerId) return;
      moveCardEdge(m.clientX - x);
      x = m.clientX;
    },
    up = (m) => {
      if (m.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
    };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
});
addEventListener('resize', () => ($('realscrew') ? paintReal() : $('bankcard') && moveCardEdge(0)));

Object.assign(actions, {
  async realsize(d) {
    const id = +d.v;
    realScale = await screenScale();
    if ($('full').open || state.v !== 'supply' || state.sid !== id) return;
    $('full').className = 'real'; // it has its size before anything is drawn in it
    $('full').showModal();
    if (realScale) showReal();
    else showCardCheck(1);
    historyForOverlay();
    ($('shut') || $('cardfits')).focus();
  },
  checksize() {
    showCardCheck();
    $('cardfits').focus();
  },
  cardedge(d) {
    moveCardEdge(+d.v * 0.5);
  },
  cardfits() {
    realScale = cardScale;
    try {
      localStorage.setItem(SCALE_KEY, JSON.stringify({ dots: +(realScale * devicePixelRatio).toFixed(3), wide: screenNow()[0] })); // prettier-ignore
    } catch {} // no room: then it only counts for this one
    showReal();
    $('shut').focus();
  },
});
