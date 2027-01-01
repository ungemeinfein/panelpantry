// The second way to look through My stock and through what Find has found: every piece as a sheet in its own wood, standing in one row like in a rack, to be pushed
// through with a finger. The cards stay the usual way. A small button beside the sorting changes between the two,
// and each keeps to the piece that was in view. It is remembered per device, for My stock and for Find by itself: browsing and looking
// for something are different things to do (state.deck, state.deckFind).
//
// The sheets are true to scale with each other, longer side upright, and stand on the same floor. Filters, search, status and sorting are
// those of the list. The row has a beginning and an end on purpose: going round, nobody would know whether he has seen everything.
//
// All of them lean the same way, and each stands behind the one to its left. So every one shows its right edge, and with it the top right
// corner, where the number is written. The one in front is pulled out of the row and turned towards the viewer, and goes back in on the
// other side without ever changing corners.
//
// Only CSS turns the sheets; the wood on them comes from textures.js. However many pieces there are, only those near the front are
// painted and placed.

const DECK_TURN = 56, // degrees, how far those in the rack are turned away
  DECK_REST = 17, // and the one in front, so that it still shows its edge
  DECK_TIP = 11, // seen a little from above, for the edge on top and the floor
  DECK_STRIP = 22, // px that each one in the rack shows of its face at least, more where the number needs it
  DECK_APART = 14, // more where another material (or location, or thickness) begins
  DECK_GAP = 12, // beside the one in front
  DECK_NEAR = 8, // how many at each side are placed
  SLAB_GAP = 3, // px between several alike
  BAR_GAP = 4; // px between two groups in the bar below
let deckAt = 0, // what is in front; between two whole numbers while it moves
  deckId = 0, // the piece that is or will be in front, which finds it again after the list has changed
  deckOrder = '', // what it was sorted by
  deckSpread = 1, // 0 = all in one pile, while it opens
  deckFrame = 0,
  deckFront = -1, // the one the text below is about
  deckDrag = null,
  deckLetGo = 0;

const deckKey = () => (state.v === 'results' ? 'deckFind' : 'deck');
const deckOn = () => !!state[deckKey()];
// what decides where the row begins: another order, or another search, starts at the beginning
const deckOrderNow = () => {
  const { by, dir } = sorting(),
    { m, t, l, w } = state.find || {};
  return by + dir + (state.v === 'results' ? JSON.stringify([m, t, l, w]) : '');
};
// The list in groups, as the headings of the cards do it. Within one the biggest comes first, so the row falls off evenly.
// inOrder: it is sorted already and stays like that, as in Find, where the order says what fits best
const deckGroups = (found, inOrder) => {
  const { by, cmp, compare } = sorting(),
    key = { m: (p) => p.m, loc: (p) => p.loc, t: (p) => p.t }[by];
  if (inOrder) return key ? unique(found.map(key)).map((x) => found.filter((p) => key(p) === x)) : [found];
  if (!key) return found.length ? [[...found].sort((a, b) => compare(a, b) || area(b) - area(a))] : [];
  return unique(found.map(key))
    .sort(cmp)
    .map((x) => found.filter((p) => key(p) === x).sort((a, b) => area(b) - area(a) || a.t - b.t));
};
// one board without its face, which only the first of several alike needs
const slab = '<div class="slab"><i></i><canvas class="upper"></canvas><canvas class="side"></canvas></div>';
// hit(p) = what Find says about a piece: how many cuts to show on it, a warning, and a remark
const deckHtml = (groups, hit = () => ({})) =>
  `<div id="deck">${groups
    .flatMap((list, n) =>
      list.map((p) => {
        const { count = 0, tag, extra } = hit(p);
        return `<div class="sheet" data-a="decktap" data-v="${p.id}" data-n="${count}" data-tag="${esc(tag || '')}" data-extra="${esc(extra || '')}" data-group="${n}" aria-hidden="true"><div class="ground"></div>${slab.repeat(Math.min(3, p.q))}<div class="face"><canvas></canvas><canvas class="shade"></canvas></div></div>`;
      }),
    )
    .join('')}</div>
<button id="deckcard" data-a="open"></button>
<div id="deckbar" role="slider" tabindex="0" aria-label="${tr('Piece in front')}" aria-valuemin="1"${groups.flat().length < 2 ? ' hidden' : ''}>${groups.map((list) => `<i style="flex:${list.length}"></i>`).join('')}<b></b></div>`;
// beside the sorting: small, as it is not what the screen is about, and it shows where it leads
const deckSwitch = () =>
  `<button id="deckswitch" data-a="deck" aria-label="${deckOn() ? tr('Show as cards') : tr('Show as a stack')}">${icon(deckOn() ? 'cards' : 'deck')}</button>`;

const deckSheets = () => [...($('deck')?.children || [])];
// The sheet to its left stands in front of it and takes the light away, as high as it reaches. A small soft picture, stretched over the
// face; how much of it shows depends on how far the sheet is turned
function paintShade(e) {
  const cv = e.querySelector('.shade'),
    w = (cv.width = 24),
    h = (cv.height = 48),
    g = cv.getContext('2d'),
    reach = e.before / e.high, // 1 = as high as this one
    data = g.createImageData(w, h);
  for (let y = 0, i = 3; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const u = (x + 0.5) / w,
        up = 1 - (y + 0.5) / h + u * 0.1, // from the floor; the shadow falls off towards the right
        high = Math.max(0, Math.min(1, (reach * 1.05 - up) / Math.max(0.12, reach * 0.45)));
      data.data[i] = 255 * (0.08 + 0.62 * (1 - u) ** 1.1) * (high * high * (3 - 2 * high));
    }
  g.putImageData(data, 0, 0);
}
// The number on a sheet: how high, how wide, and how far from the corner; 0 = can't be read
const ruled = document.createElement('canvas').getContext('2d');
const deckNumber = (e, no) => {
  ruled.font = LETTERING;
  const wide = ruled.measureText(no || '').width / 100,
    high = Math.min(23, (e.wide * 0.6) / (wide || 1), e.high * 0.16);
  return no && high >= 9 ? { high, room: wide * high, m: Math.min(high * 0.5, e.wide * 0.12) } : { high: 0, room: 0, m: 0 }; // prettier-ignore
};
// how big each sheet is on the screen; all by the same measure
function measureDeck() {
  const box = $('deck'),
    all = deckSheets().map((e) => [e, pieceById(+e.dataset.v)]),
    k = Math.min(
      (box.clientHeight - 84) / Math.max(...all.map(([, p]) => longSide(p))),
      (box.clientWidth * 0.6) / Math.max(...all.map(([, p]) => shortSide(p))),
    );
  all.forEach(([e, p], i) => {
    e.wide = Math.max(3, shortSide(p) * k);
    e.high = Math.max(3, longSide(p) * k);
    // thicker than it is, by the same rule for all, unless App settings say "Realistic"
    e.deep = state.real ? Math.max(FINE_LINE, p.t * k) : 3 + p.t * 0.7;
    const slabs = [...e.querySelectorAll('.slab')];
    e.depth = slabs.length * (e.deep + SLAB_GAP) - SLAB_GAP;
    e.number = deckNumber(e, drawnAreas(p, neededSize(), +e.dataset.n).no);
    e.strip = Math.max(DECK_STRIP, (e.number.room + e.number.m + 7) * Math.cos((DECK_TURN * Math.PI) / 180));
    e.painted = 0;
    e.style.width = `${e.wide}px`;
    e.style.height = `${e.high}px`;
    slabs.forEach((x, n) => (x.style.transform = `translateZ(${-n * (e.deep + SLAB_GAP)}px)`));
    e.before = all[i - 1]?.[0].high || 0;
    e.style.setProperty('--ground', `${Math.round(e.depth + Math.min(70, e.high * 0.35))}px`);
  });
}
function paintSheet(e) {
  if (e.painted) return;
  e.painted = 1;
  paintShade(e);
  const p = pieceById(+e.dataset.v),
    d = Math.min(devicePixelRatio || 1, 2),
    face = e.querySelector('.face canvas'),
    across = showsGrain(p.m) && !!p.g,
    L = longSide(p),
    W = shortSide(p);
  // upright: the pictures have the grain from left to right
  const put = (cv, w, h, c, turned, sw, sh) => {
    cv.width = Math.max(1, Math.round(w * d));
    cv.height = Math.max(1, Math.round(h * d));
    const g = cv.getContext('2d');
    g.save();
    if (turned) {
      g.translate(cv.width, 0);
      g.rotate(Math.PI / 2);
      g.drawImage(c, 0, 0, c.width * sw, c.height * sh, 0, 0, cv.height, cv.width);
    } else g.drawImage(c, 0, 0, c.width * sw, c.height * sh, 0, 0, cv.width, cv.height);
    g.restore();
    return g;
  };
  // light or shadow over a whole picture, from one side to the other
  const wash = (g, [x, y], ...stops) => {
    const { width, height } = g.canvas,
      fade = g.createLinearGradient(0, 0, x * width, y * height);
    stops.forEach((c, i) => fade.addColorStop(i / (stops.length - 1), c));
    g.fillStyle = fade;
    g.fillRect(0, 0, width, height);
  };
  const top = paintTexture(p.m, p.t, 'top', 100, 100).c,
    edge = (along, long) => paintTexture(p.m, p.t, along ? 'long' : 'end', 100, (100 * e.deep) / long).c,
    g = across ? put(face, e.wide, e.high, top, 0, W / L, 1) : put(face, e.wide, e.high, top, 1, 1, W / L);
  // the light comes from above, a little from the left: the upper edge is the brightest, the one at the right lies in the shade
  for (const cv of e.querySelectorAll('.side')) {
    const s = put(cv, e.deep, e.high, edge(!across, e.high), 1, 1, 1);
    wash(s, [0, 1], 'rgba(20,8,6,.2)', 'rgba(20,8,6,.48)');
    s.fillStyle = 'rgba(255,246,230,.35)'; // the corner catches the light
    s.fillRect(0, 0, d, cv.height);
    cv.style.width = `${e.deep}px`;
  }
  for (const cv of e.querySelectorAll('.upper')) {
    const u = put(cv, e.wide, e.deep, edge(across, e.wide), 0, 1, 1);
    wash(u, [0, 1], 'rgba(255,250,240,.34)', 'rgba(255,250,240,.16)');
    cv.style.height = `${e.deep}px`;
  }
  // what is reserved, grey as on every other drawing
  const k = face.height / L,
    n = neededSize(),
    count = +e.dataset.n,
    { held, at, no } = drawnAreas(p, n, count);
  for (const [x, y, l, b] of held) {
    g.fillStyle = 'rgba(39,20,19,.55)';
    g.fillRect(y * k, x * k, b * k, l * k);
    g.strokeStyle = 'rgba(224,237,228,.9)';
    g.lineWidth = d;
    g.setLineDash([5 * d, 3 * d]);
    g.strokeRect(y * k + d, x * k + d, b * k - 2 * d, l * k - 2 * d);
  }
  // what Find would cut from it, red as everywhere
  const red = getComputedStyle(e).getPropertyValue('--cut');
  for (const [x, y, l, b] of count ? at || cutPlaces(cutLayout(p, n), count) : []) {
    g.globalAlpha = 0.24;
    g.fillStyle = red;
    g.fillRect(y * k, x * k, b * k, l * k);
    g.globalAlpha = 1;
    g.strokeStyle = red;
    g.setLineDash([]);
    g.lineWidth = 2 * d;
    g.strokeRect(y * k + d, x * k + d, b * k - 2 * d, l * k - 2 * d);
  }
  wash(g, [0.35, 1], 'rgba(255,250,240,.1)', 'rgba(255,250,240,0)', 'rgba(20,8,6,.22)');
  g.fillStyle = 'rgba(255,250,240,.3)';
  g.fillRect(0, 0, face.width, d / 2);
  // the number, written on the wood in the top right corner as on every other drawing, and left out where it can't be read
  if (!no) return;
  const { high, room, m } = e.number;
  if (high)
    writeLetters(g, no, (u, v) => [(e.wide - m - room / 2 + (u * high) / 100) * d, (m + high * 0.4 - (v * high) / 100) * d], penFor(p)); // prettier-ignore
}
const forgetSheet = (e) => {
  if (!e.painted) return;
  e.painted = 0;
  for (const cv of e.querySelectorAll('canvas')) cv.width = cv.height = 0;
};
// What a sheet covers on the screen when it is turned that far: half its face, and its edge at the right
const deckWidth = (e, degrees) => {
  const a = (degrees * Math.PI) / 180;
  return [(e.wide * Math.cos(a)) / 2, e.depth * Math.sin(a)];
};
// Where everything stands with sheet c in front: [the middle of its face in px, by number]. In the rack each one shows its edge and an
// equally wide strip of its face beside it, whatever its size
function deckPlaces(all, c) {
  const out = new Map([[c, 0]]),
    other = (i) => (all[i].dataset.group !== all[i - 1].dataset.group ? DECK_APART : 0),
    [half, edge] = deckWidth(all[c], DECK_REST);
  // to the right, each behind the one before it
  let right = 0;
  for (let i = c + 1; all[i] && i <= c + DECK_NEAR + 1; i++) {
    const [h, e] = deckWidth(all[i], DECK_TURN);
    right = i === c + 1 ? half + edge + DECK_GAP + other(i) + 2 * h + e : right + all[i].strip + e + other(i);
    out.set(i, right - e - h);
  }
  // to the left, each in front of the one after it
  let left = -half - DECK_GAP;
  for (let i = c - 1; i >= 0 && i >= c - DECK_NEAR - 1; i--) {
    const [h, e] = deckWidth(all[i], DECK_TURN);
    if (i === c - 1) left -= other(c);
    out.set(i, left - e - h);
    left -= all[i].strip + e + (i ? other(i) : 0);
  }
  return out;
}
function paintDeck() {
  const box = $('deck'),
    all = deckSheets();
  if (!all.length) return;
  const last = all.length - 1,
    low = Math.max(0, Math.min(last, Math.floor(deckAt))),
    high = Math.min(last, low + 1),
    from = deckPlaces(all, low),
    to = deckPlaces(all, high),
    part = deckAt - low, // below 0 or above 1 only where it is pulled past an end
    share = Math.max(0, Math.min(1, part)),
    pulled = (deckAt - Math.max(0, Math.min(last, deckAt))) * -90;
  const fresh = [];
  all.forEach((e, i) => {
    const away = i - Math.max(0, Math.min(last, deckAt)),
      shown = Math.abs(away) <= DECK_NEAR;
    e.style.display = shown ? '' : 'none';
    if (!shown) return Math.abs(away) > DECK_NEAR + 4 && forgetSheet(e);
    if (!e.painted) fresh.push(e);
    const a = from.get(i) ?? to.get(i),
      b = to.get(i) ?? a,
      x = (a + (b - a) * share) * deckSpread + pulled,
      side = Math.min(1, Math.abs(away));
    e.style.transform = `translateX(calc(-50% + ${x.toFixed(2)}px)) perspective(1100px) rotateX(${-DECK_TIP}deg) translateZ(${(-50 * side).toFixed(1)}px) rotateY(${-(DECK_REST + (DECK_TURN - DECK_REST) * side * deckSpread).toFixed(2)}deg)`;
    e.style.zIndex = 1000 - i;
    e.style.setProperty('--side', side.toFixed(3));
  });
  // racing through a long row, only a few are painted at a time, and the others have the plain colour of their wood until then
  fresh.sort((a, b) => Math.abs(all.indexOf(a) - deckAt) - Math.abs(all.indexOf(b) - deckAt));
  fresh.forEach((e, i) => {
    if (i < 2 || !deckFrame) return paintSheet(e);
    const p = pieceById(+e.dataset.v);
    e.querySelector('.face').style.background = paintTexture(p.m, p.t, 'top', 100, 100).avg;
  });
  const front = Math.max(0, Math.min(last, Math.round(deckAt)));
  if (front !== deckFront) {
    deckFront = front;
    describeDeck(all[front], front, all.length);
  }
  const bar = $('deckbar'),
    groups = bar.children.length - 1,
    one = (bar.clientWidth - 32 - BAR_GAP * (groups - 1)) / all.length, // 16 px of room at each side
    dot = bar.lastElementChild,
    wide = Math.max(one, 18);
  dot.style.width = `${wide}px`;
  dot.style.transform = `translateX(${16 + (Math.max(0, Math.min(last, deckAt)) + 0.5) * one + BAR_GAP * +all[front].dataset.group - wide / 2}px)`;
  box.classList.toggle('moving', !!deckFrame || !!deckDrag?.going);
}
function describeDeck(e, i, of) {
  const p = pieceById(+e.dataset.v),
    card = $('deckcard'),
    bar = $('deckbar'),
    { tag, extra } = e.dataset;
  card.dataset.v = p.id;
  card.dataset.n = e.dataset.n;
  card.innerHTML = `<b>${plateHtml(p)}${bigSizeHtml(p)}${icon('more')}</b><span>${esc(pieceName(p))}</span><span class="facts">${[tag && `<span class="fact tag">${esc(tag)}</span>`, extra && `<span class="fact">${esc(extra)}</span>`, p.q > 1 && `<span class="fact">${piecesText(p.q)}</span>`, p.loc && factHtml('place', esc(nameShown(p.loc))), plannedFor(p.id).length && plannedHtml(p, 1)].filter(Boolean).join('')}</span>`;
  bar.setAttribute('aria-valuemax', of);
  bar.setAttribute('aria-valuenow', i + 1);
  bar.setAttribute('aria-valuetext', [shortLabel(p), pieceName(p), sizeText(p)].filter(Boolean).join(', '));
}
// after every change of the screen; was = the screen before
function placeDeck(was = state.v) {
  cancelAnimationFrame(deckFrame);
  deckFrame = 0;
  deckSpread = 1;
  deckFront = -1;
  const all = deckSheets();
  if (!all.length) return;
  const order = deckOrderNow();
  if (order !== deckOrder || was === 'home') deckId = deckAt = 0; // another order begins at its beginning, as the list does
  deckOrder = order;
  const i = all.findIndex((e) => +e.dataset.v === deckId);
  deckAt = i >= 0 ? i : Math.max(0, Math.min(all.length - 1, Math.round(deckAt))); // gone: its neighbour
  deckId = +all[deckAt].dataset.v;
  measureDeck();
  paintDeck();
}
const showInDeck = (id) => {
  if (!$('deck')) return;
  deckId = id;
  placeDeck();
};
function turnDeck(to, ms) {
  const all = deckSheets(),
    goal = Math.max(0, Math.min(all.length - 1, to)),
    from = deckAt,
    began = performance.now();
  if (!all.length) return;
  cancelAnimationFrame(deckFrame);
  deckId = +all[goal].dataset.v;
  ms ??= Math.min(1100, 320 + 70 * Math.abs(goal - from));
  const move = (now) => {
    const t = reducedMotion() ? 1 : Math.max(0, Math.min(1, (now - began) / ms)),
      before = deckFront;
    deckAt = t < 1 ? from + (goal - from) * (1 - (1 - t) ** 3) : goal;
    deckFrame = t < 1 ? requestAnimationFrame(move) : 0;
    paintDeck();
    if (before !== deckFront) vibrate(8);
  };
  deckFrame = requestAnimationFrame(move);
}
const openDeck = () => {
  if (reducedMotion()) return;
  const began = performance.now(),
    move = (now) => {
      const t = Math.max(0, Math.min(1, (now - began) / 480));
      deckSpread = 1 - (1 - t) ** 3;
      deckFrame = t < 1 ? requestAnimationFrame(move) : 0;
      paintDeck();
    };
  deckSpread = 0;
  paintDeck();
  deckFrame = requestAnimationFrame(move);
};

// ---- the finger

const deckStride = () => Math.max(84, $('deck').clientWidth * 0.34); // px of a swipe for one sheet
const deckFromBar = (x) => {
  const r = $('deckbar').getBoundingClientRect();
  return Math.round(((x - r.left - 16) / (r.width - 32)) * deckSheets().length - 0.5);
};
document.addEventListener('pointerdown', (e) => {
  deckDrag = null;
  if (e.button || !e.isPrimary || !$('deck')) return;
  const bar = !!e.target.closest?.('#deckbar');
  if (!bar && !e.target.closest?.('#deck, #deckcard')) return;
  if (!bar && e.clientX - $('phone').getBoundingClientRect().left < 24) return; // from the edge it is the phone's way back
  deckDrag = { bar, from: deckAt, x: e.clientX, y: e.clientY, going: bar, last: e.clientX, at: e.timeStamp, speed: 0 };
  if (bar) turnDeck(deckFromBar(e.clientX));
});
document.addEventListener('pointermove', (e) => {
  const d = deckDrag;
  if (!d || !e.isPrimary || !$('deck')) return;
  if (d.bar) {
    const to = Math.max(0, Math.min(deckSheets().length - 1, deckFromBar(e.clientX)));
    if (+deckSheets()[to].dataset.v !== deckId) turnDeck(to, 220);
    return;
  }
  if (!d.going) {
    const across = Math.abs(e.clientX - d.x);
    if (across < 8 || across < Math.abs(e.clientY - d.y)) return;
    d.going = true;
    cancelAnimationFrame(deckFrame); // caught while it was still moving
    deckFrame = 0;
    deckSpread = 1;
    d.from = deckAt;
    d.x = d.last = e.clientX;
  }
  const ms = e.timeStamp - d.at;
  if (ms > 0) d.speed = d.speed * 0.4 + ((e.clientX - d.last) / ms) * 0.6;
  d.last = e.clientX;
  d.at = e.timeStamp;
  const last = deckSheets().length - 1,
    to = d.from - (e.clientX - d.x) / deckStride(),
    over = to < 0 ? to : to > last ? to - last : 0, // past an end it gives way a little and comes back
    before = deckFront;
  deckAt = over ? to - over + Math.sign(over) * 0.45 * (1 - Math.exp(-Math.abs(over))) : to;
  paintDeck();
  if (before !== deckFront) vibrate(8);
});
document.addEventListener('touchmove', (e) => deckDrag?.going && e.cancelable && e.preventDefault(), {
  passive: false,
});
for (const end of ['pointerup', 'pointercancel'])
  document.addEventListener(end, (e) => {
    const d = deckDrag;
    if (!d || !e.isPrimary) return;
    deckDrag = null;
    if (!d.going || d.bar || !$('deck')) return;
    deckLetGo = Date.now();
    const speed = e.timeStamp - d.at < 60 && end === 'pointerup' ? d.speed : 0,
      start = Math.round(d.from);
    let to = Math.round(deckAt - (speed * 190) / deckStride()); // a quick push runs on over several
    if (to === start && Math.abs(deckAt - start) > 0.18 && Math.sign(-speed) !== -Math.sign(deckAt - start))
      to += Math.sign(deckAt - start); // a short swipe is enough
    turnDeck(to);
  });
// the end of a swipe is not a tap on what is under the finger
document.addEventListener(
  'click',
  (e) => {
    if (Date.now() - deckLetGo < 400 && e.target.closest('#deck, #deckcard')) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true,
);
// on a computer: arrow keys, and two fingers sideways on a touchpad
document.addEventListener('keydown', (e) => {
  if (!$('deck') || e.target.matches(TEXT_FIELDS) || document.querySelector('dialog[open]')) return;
  const now = deckSheets().findIndex((x) => +x.dataset.v === deckId),
    to = { ArrowRight: now + 1, ArrowLeft: now - 1, Home: 0, End: 1e9 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  turnDeck(to);
});
let deckWheel = 0;
document.addEventListener(
  'wheel',
  (e) => {
    if (!e.target.closest?.('#deck') || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    deckWheel += e.deltaX;
    if (Math.abs(deckWheel) < 50) return;
    turnDeck(deckSheets().findIndex((x) => +x.dataset.v === deckId) + Math.sign(deckWheel));
    deckWheel = 0;
  },
  { passive: false },
);
addEventListener('resize', () => $('deck') && placeDeck());

Object.assign(actions, {
  // the one in front opens, one at the side comes to the front
  decktap(d) {
    const i = deckSheets().findIndex((e) => e.dataset.v === d.v);
    if (i === Math.round(deckAt)) actions.open(d);
    else turnDeck(i);
  },
  deck() {
    const v = $('view'),
      top = v.getBoundingClientRect().top,
      // the first card in full view, unless the list is still at its beginning
      first = v.scrollTop > 40 && [...document.querySelectorAll('#view [id^=p-]')].find((e) => e.getBoundingClientRect().top >= top); // prettier-ignore
    if (!deckOn()) deckId = first ? +first.dataset.v : 0;
    const id = deckOn() && deckAt ? deckId : 0;
    state[deckKey()] = deckOn() ? 0 : 1;
    sortMenuOpen = 0;
    if (deckOn()) {
      deckOrder = deckOrderNow();
      deckAt = 0;
    }
    render();
    v.scrollTop = 0;
    if (deckOn()) return openDeck();
    if (id) document.querySelector(`#view [id^=p-][data-v="${id}"]`)?.scrollIntoView({ block: 'center' });
    if (!reducedMotion()) $('hits').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  },
});
