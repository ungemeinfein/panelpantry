// Several alike on the page of their piece: a tap brings the next board to the top of the pile, with what is reserved on it in the 3D view
// and on the cutting plan. The number on the wood says which one it is, the dots in the card at the top where it is in the row.
//
// The row never changes while he goes through it: first what the cuts of a search go on, then the boards with reserved cuts, then the
// free ones, and last those that are reserved as a whole. After the last one comes the first again.

let onTop = { id: 0, e: 0 }; // the board he went to, until he leaves the page. Not saved
const forgetTop = () => (onTop = { id: 0, e: 0 });
const PILE_DOTS = 10; // more than that are counted in words
// A guest isn't told which board is reserved, so there is nothing to go through
const pileOf = (p, n, count) => {
  if (!hasEnds(p) || p.q < 2 || p.held) return null;
  const first = count && n?.[1] ? placeWanted(p, n, count, workProject()).sheet.e : 0,
    rank = (k) => (k.e === first ? 0 : isWhole(k) ? 3 : k.on.length ? 1 : 2),
    row = sheetsOf(p).sort((a, b) => rank(a) - rank(b) || a.e - b.e),
    at =
      onTop.id === p.id
        ? Math.max(
            0,
            row.findIndex((k) => k.e === onTop.e),
          )
        : 0;
  return {
    row,
    at,
    e: row[at].e,
    searched: row[at].e === first, // the cuts of the search are drawn on this one
    sheet: row[at].e === first ? undefined : row[at],
    marked: !!first || row.some((k) => k.on.length && !isWhole(k)),
  };
};
const pileOnPage = () => pileOf(pieceById(state.id), state.cut ? neededSize() : 0, state.cut);
// action = pile, or fullpile in full screen
const pileHtml = (p, pile, action = 'pile') => {
  const { row, at, e } = pile,
    label = endLabel(p, e);
  return `<button id="${action}" class="nextboard" data-a="${action}" aria-label="${tr`${label} is on top, ${at + 1} of ${row.length}. Show the next one`}"><span class="plate">${label}</span>${
    row.length > PILE_DOTS
      ? `<span>${tr`${at + 1} of ${row.length}`}</span>`
      : `<span class="dots">${row.map((_, i) => `<i class="${i === at ? 'on' : 'off'}"></i>`).join('')}</span>`
  }${icon('nextboard')}</button>`;
};

const SHUFFLE = 680; // ms
const smooth = (t) => t * t * (3 - 2 * t);
// Where everything is at one moment. The board slides out from the top to the side that faces the viewer, sinks while it is clear of the
// pile, and slides in again below the others, which have moved up meanwhile.
//   from   how far the board is from its place on top, in mm: along the sheet, up, across
//   rise   how far the others have moved up, 0 to 1
//   below  it is under them by now, so it is painted first
//   light  on the board, and on the one that was below it
//   sizes  how much there is to see of the sizes around the pile
function shuffleStep({ t }, { L, W, drop, sheets, cy, sy }) {
  const far = Math.sin(Math.PI * t) * 1.12, // 1 = just beside the pile
    rise = smooth(Math.min(1, Math.max(0, (t - 0.35) / 0.3))),
    // across, unless that leads straight towards the viewer. Of the two ways it is the one that comes nearer
    along = Math.abs(sy) < 0.5,
    away = along ? (-sy >= 0 ? 1 : -1) * L : (cy >= 0 ? -1 : 1) * W,
    down = -rise * (sheets - 1) * drop,
    cover = Math.min(1, far);
  return {
    from: along ? [away * far, down, 0] : [0, down, away * far],
    rise,
    below: t > 0.65,
    light: [t < 0.5 ? 1 : 0.5 + 0.5 * cover, t > 0.5 ? 1 : 0.5 + 0.5 * cover],
    sizes: Math.max(0, 1 - far * 4),
  };
}
const marksOn = (cv) => ({ ...markedOn(cv, pieceById(+cv.dataset.p)), no: cv.dataset.no });
function shufflePile(cv, old) {
  if (!cv || reducedMotion()) return;
  if (cv.dataset.plan === 'flat') {
    cv.animate([{ opacity: 0, translate: '40px 0' }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: 'ease-out' }); // prettier-ignore
    return;
  }
  cv.shuffle = { t: 0, board: old, under: marksOn(cv) };
  cv.classList.add('shuffling');
  let began;
  const step = (now) => {
    if (!cv.isConnected || !cv.shuffle) return;
    began ??= now;
    const t = Math.min(1, (now - began) / SHUFFLE);
    if (t < 1) cv.shuffle.t = (t + smooth(t)) / 2;
    else {
      cv.shuffle = null;
      cv.classList.remove('shuffling');
    }
    paintBox(cv);
    if (t < 1) requestAnimationFrame(step);
  };
  paintBox(cv);
  requestAnimationFrame(step);
}
// the big drawing of the page, with the board on top: the cuts of a search are on one board only, the others show what is on them
const drawnOnPage = (pile) => (state.cut && (!pile || pile.searched) ? [neededSize(), state.cut] : [0, 0]);
const goToNext = () => {
  const { row, at } = pileOnPage();
  onTop = { id: state.id, e: row[(at + 1) % row.length].e };
};
Object.assign(actions, {
  pile() {
    const cv = document.querySelector('#view canvas.box[data-big]');
    if (!cv || !pileOnPage()) return;
    const old = marksOn(cv);
    goToNext();
    render();
    shufflePile(document.querySelector('#view canvas.box[data-big]'), old);
  },
  // the same in full screen; the page behind it follows once that is closed
  fullpile() {
    const cv = document.querySelector('#full canvas.box');
    if (!cv || !pileOnPage()) return;
    const old = marksOn(cv),
      p = pieceById(state.id),
      box = document.createElement('div');
    goToNext();
    const pile = pileOnPage();
    box.innerHTML = drawingHtml(p, ...drawnOnPage(pile), 1, pile);
    const next = box.firstElementChild;
    cv.replaceWith(next);
    document.querySelector('#full > .saw')?.classList.toggle('unseen', !next.dataset.sawn);
    $('fullpile').outerHTML = pileHtml(p, pile, 'fullpile');
    $('fullpile').focus();
    changedInFull = true;
    paintBox(next);
    shufflePile(next, old);
  },
});
