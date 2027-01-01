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
// It is a picture of a real room, see deck-scene.js. A picture says nothing to a screen reader and can't be reached with the keyboard, so
// all it offers is there a second time: the slider below names each piece and moves the row, the text under the picture is a
// button that opens the piece, and the dots beside it lead to the menu that holding a sheet opens.
// A browser without WebGL 2 has no stack and no button for it.
//
// My paint has it too, with containers instead of sheets, see paint-deck.js. What the finger, the keyboard and the card do is the same and
// stands here. What is in the row, where it stands, how it is drawn and what the card says is different and stands in DECK_KINDS:
//   floor    px from the lower edge of the picture to the front of the row
//   slide    what the slider is called
//   find     the item behind an id
//   measure  sizes of all in deckRow, px for the screen
//   draw     everything, with place at in front (between two whole numbers on the way), pulled aside by over where there is no more
//   hit      which one is at that spot of the picture, −1 = none
//   card     [title, facts] for frontCard(), dots = the button for its menu, words = the same for a screen reader
//   tap, hold  the actions that open its page and its menu; row = how the id of its card in the list begins

const DECK_TURN = (56 * Math.PI) / 180, // how far those in the rack are turned away
  DECK_REST = (17 * Math.PI) / 180, // and the one in front, so that it still shows its edge
  DECK_STRIP = 24, // px that each one in the rack shows of its face at least, more where the number needs it
  DECK_APART = 16, // more where another material (or location, or thickness) begins
  DECK_GAP = 16, // beside the one in front
  DECK_FLOOR = 54, // px from the lower edge of the picture to the front of the rack
  DECK_TOP = 16, // px that stay free above the highest
  DECK_WIDEST = 0.74, // share of the width that the widest has in front
  DECK_NEAR = 8, // how many at each side are in view
  DECK_HOLD = 500, // ms until a press is a hold
  SLAB_GAP = 2.5, // px between several alike
  BAR_GAP = 4; // px between two groups in the bar below
const DECK_KINDS = {};
const deckKind = () => DECK_KINDS[state.v === 'supplies' ? 'paint' : 'wood'];
let deckRow = [], // the sheets, from left to right
  deckAt = 0, // what is in front; between two whole numbers while it moves
  deckId = 0, // the piece that is or will be in front, which finds it again after the list has changed
  deckOrder = '', // what it was sorted by
  deckSpread = 1, // 0 = farther apart, while it opens
  deckFrame = 0,
  deckFront = -1, // the one the text below is about
  deckDrag = null,
  deckLetGo = 0,
  deckHold = 0, // the timer
  deckHeld = false, // the press that is going on has opened the menu, so letting go is no tap
  deckTap = null, // where the last click was
  deckCamera = null,
  deckSharp = 3; // at most so many dots for a px while it moves, fewer on a phone that can't keep up

const deckCan = () => scene !== 0 && !!window.WebGL2RenderingContext;
const deckKey = () => ({ results: 'deckFind', supplies: 'deckPaint' })[state.v] || 'deck';
const deckOn = () => !!state[deckKey()] && deckCan() && !(state.v === 'supplies' && state.tab !== 'paint');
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
// hit(p) = what Find says about a piece: how many cuts to show on it, a warning, and a remark
const deckHtml = (groups, hit = () => ({})) => {
  const row = groups.flatMap((list, n) =>
    list.map((p) => {
      const { count = 0, tag, extra } = hit(p);
      return [p.id, n, count, tag || '', extra || ''];
    }),
  );
  return `<div id="deck" data-a="decktap" data-row="${esc(JSON.stringify(row))}"></div>
<div id="deckbelow"><button id="deckcard"${state.v === 'supplies' ? ' class="named"' : ''} data-a="${deckKind().tap}"></button><div id="deckdots"></div></div>
<div id="deckbar"${row.length < 2 ? ' hidden' : ''}><input type="range" id="deckslide" min="1" max="${row.length}" step="1" aria-label="${deckKind().slide}">${groups.map((list) => `<i style="flex:${list.length}"></i>`).join('')}<b></b></div>
<p id="decksaid" class="vh" aria-live="polite"></p>`;
};
// beside the sorting: small, as it is not what the screen is about, and it shows where it leads
const deckSwitch = () =>
  deckCan()
    ? `<button id="deckswitch" class="viewswitch" data-a="deck" aria-label="${deckOn() ? tr('Show as cards') : tr('Show as a stack')}">${icon(deckOn() ? 'cards' : 'deck')}</button>`
    : '';

// what is in the row, and how big each sheet is on the screen; all by the same measure
function measureDeck() {
  const box = $('deck'),
    W = box.clientWidth,
    H = box.clientHeight;
  for (const e of deckRow) forgetSheet(e);
  deckRow = JSON.parse(box.dataset.row).map(([id, group, count, tag, extra]) => {
    return { id, group, count, tag, extra, p: deckKind().find(id) };
  });
  deckCamera = sceneCamera(W, H, deckKind().floor);
  deckKind().measure(W, H);
}
// how big a sheet is in px, with k px for a mm
function sizeSheet(e, k) {
  const { p } = e;
  e.wide = Math.max(4, shortSide(p) * k);
  e.high = Math.max(4, longSide(p) * k);
  // thicker than it is, by the same rule for all, unless App settings say "Realistic"
  e.deep = state.real ? Math.max(FINE_LINE, p.t * k) : 3 + p.t * 0.6;
  e.slabs = Array.from({ length: Math.min(3, p.q) }, (_, i) => i * (e.deep + SLAB_GAP));
  e.depth = e.slabs.at(-1) + e.deep;
}
// The largest scale at which each of what is in the row now, so after every filter anew, has room: upwards, in front as well as in the rack,
// where it stands farther back and so higher up in the picture, and to the sides in front, where the next ones have to be seen beside it
function deckScale(W) {
  const fits = (k) =>
    deckRow.every((e) => {
      sizeSheet(e, k);
      const front = deckFrontZ(e),
        half = (e.wide * Math.cos(DECK_REST) + e.depth * Math.sin(DECK_REST)) / 2,
        top = (z) => sceneSpot(deckCamera, [0, e.high, z])[1];
      return (
        Math.min(top(front), top(-e.wide * Math.sin(DECK_TURN))) >= DECK_TOP &&
        sceneSpot(deckCamera, [half, 0, front])[0] <= (W * (1 + DECK_WIDEST)) / 2
      );
    });
  let low = 0,
    high = W / Math.max(...deckRow.map(({ p }) => shortSide(p)));
  for (let i = 0; i < 12; i++) {
    const k = (low + high) / 2;
    if (fits(k)) low = k;
    else high = k;
  }
  return low;
}
// Where all are so wide that there is no room to make them any higher, the floor comes up by a part of what is left above the highest. Then
// it is as if they were put into the middle, not as if something was missing above them. top = px that are free there
const liftFloor = (top) => (deckCamera.floor += Math.max(0, top - DECK_TOP) * 0.25);
function measureSheets(W, H) {
  const k = deckScale(W);
  deckRow.forEach((e) => sizeSheet(e, k));
  liftFloor(Math.min(...deckRow.map((e) => sceneSpot(deckCamera, [0, e.high, -e.wide * Math.sin(DECK_TURN)])[1])));
  for (const e of deckRow) {
    const { p } = e;
    e.areas = drawnAreas(p, neededSize(), e.count);
    const [[, upper], [, lower]] = [0, 10].map((y) => sceneSpot(deckCamera, [0, e.high - y, deckFrontZ(e)])),
      near = (lower - upper) / 10 / Math.cos(SCENE_TILT);
    e.cuts = e.count ? e.areas.at || cutPlaces(cutLayout(p, neededSize()), e.count) : [];
    // the number has the size it has on the cards once the sheet is in front, where it is nearer and so looks bigger than it is. It is
    // left out where it is there
    e.number = numberOnWood(e.areas.no || '', e.wide, e.high, 1, NUMBER_SIZE / near);
    if (e.number && e.cuts.map((c) => c.map((v) => v * k)).some((c) => !aroundNumber(e.number, c) && onNumber(e.number, [c[0], c[1], c[0] + c[2], c[1] + c[3]]))) e.number = 0; // prettier-ignore
    e.strip = Math.max(DECK_STRIP, e.number && (e.number.box[3] + 7) * Math.cos(DECK_TURN));
    // the wood of its edges and of those behind it, shared by all of the same kind: [picture, share of it, turned]
    const across = showsGrain(p.m) && !!p.g,
      edge = (along, long) => {
        const { c, w } = paintTexture(p.m, p.t, along ? 'long' : 'end', 100, (100 * e.deep) / long);
        return [c, 100 / w, 1, 0];
      },
      top = paintTexture(p.m, p.t, 'top', 100, 100).c,
      share = shortSide(p) / longSide(p);
    e.side = edge(!across, e.high);
    e.top = edge(across, e.wide);
    e.plain = e.face = across ? [top, share, 1, 2] : [top, 1, share, 1];
  }
  const sharp = Math.min(devicePixelRatio || 1, 3),
    wall = document.createElement('canvas');
  wall.width = W * sharp;
  wall.height = H * sharp;
  wall.className = 'wall';
  wall.setAttribute('aria-hidden', 'true'); // the sizes are said with every piece
  // half a metre behind the widest, though not out of the lamp's reach; the sheets cast their shadows on it
  deckCamera.wall = [
    Math.max(-320, -500 * k - Math.max(...deckRow.map((e) => e.wide)) * Math.sin(DECK_TURN)),
    W * 1.15,
  ];
  paintWall(wall.getContext('2d'), sharp, k);
  $('deck').querySelector('.wall')?.remove();
  $('deck').prepend(wall);
}
// Something for the eye to tell how big it all is without reading: behind the rack, as if on the curved back of a stage that itself can't
// be seen, a faint line for each metre, or closer together where there are only small pieces, as then all is drawn larger.
// The wall stands still while the row moves. Seen from a little above, a line so far back would not be as high as the same height on the
// sheet in front, so each is moved to where it is right for that one. k: px for a mm
// None is above the longest piece, and none below the shortest, where there is nothing to compare; but there is always one.
function wallLines(lengths) {
  const longest = Math.max(...lengths),
    step = [1000, 500, 200, 100].find((v) => v <= longest) || 50,
    all = Array.from({ length: Math.floor(longest / step) }, (_, i) => (i + 1) * step);
  return all.filter((v, i) => v >= Math.min(...lengths) || i === all.length - 1);
}
function paintWall(g, sharp, k) {
  const { width, height } = deckCamera,
    heights = wallLines(deckRow.map(({ p }) => longSide(p))),
    fronts = deckRow.map(deckFrontZ),
    front = (Math.min(...fronts) + Math.max(...fronts)) / 2,
    [wall, round] = deckCamera.wall,
    { color } = getComputedStyle($('deck'));
  g.save();
  g.scale(sharp, sharp);
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.font = `400 10px ${getComputedStyle($('deck')).fontFamily}`;
  const labels = [];
  g.globalAlpha = 0.13;
  for (const high of heights) {
    const spot = (x) => sceneSpot(deckCamera, [x, high * k, wall + round - Math.sqrt(round * round - x * x)]),
      shift = sceneSpot(deckCamera, [0, high * k, front])[1] - spot(0)[1],
      left = spot(-width * 0.55)[1] + shift;
    g.beginPath();
    for (let x = -0.7; x <= 0.7; x += 0.02) {
      const [u, v] = spot(x * width);
      g.lineTo(u, v + shift);
    }
    g.stroke();
    labels.push([high < 1000 ? `${high} mm` : `${high / 1000} m`, left - 5]);
  }
  // the lines fade out to both sides, what is written beside them doesn't
  const fade = g.createLinearGradient(0, 0, width, 0);
  for (const [at, rest] of [[0, 0], [0.35, 1], [0.65, 1], [1, 0]]) fade.addColorStop(at, `rgba(0,0,0,${rest})`); // prettier-ignore
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = fade;
  g.fillRect(0, 0, width, height);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 0.3;
  g.fillStyle = color;
  for (const [text, y] of labels) g.fillText(text, 16, y);
  g.restore();
}
// The face with all that is on it: wood, reserved areas, cuts and the number. Until then it is plain wood
// number: where and how large, fine: how much sharper than it is needed in the stack (both for flight.js)
function paintSheet(e, number = e.number, fine = 1) {
  if (e.face !== e.plain) return;
  const { p, areas } = e,
    d = Math.min(devicePixelRatio || 1, 2) * fine,
    face = document.createElement('canvas'),
    g = face.getContext('2d'),
    [wood, sx, sy, turned] = e.plain;
  face.width = Math.max(1, Math.round(e.wide * d));
  face.height = Math.max(1, Math.round(e.high * d));
  // upright: the pictures have the grain from left to right
  g.save();
  // and the number lies on the same spot of the grain as on the other drawings
  if (turned === 1) g.transform(0, -1, -1, 0, face.width, face.height);
  else g.transform(1, 0, 0, -1, 0, face.height);
  g.drawImage(wood, 0, 0, wood.width * sx, wood.height * sy, 0, 0, ...(turned === 1 ? [face.height, face.width] : [face.width, face.height])); // prettier-ignore
  g.restore();
  const k = face.height / longSide(p),
    // measured from the lower right corner, so they lie to the number as on the other drawings
    area = ([x, y, l, b]) => [face.width - (y + b) * k, face.height - (x + l) * k, b * k, l * k],
    outline = ([x, y, w, h]) => g.strokeRect(x + d, y + d, w - 2 * d, h - 2 * d);
  // what is reserved, in pencil as on every other drawing
  for (const held of areas.held)
    pencilArea(g, held, areas.held, [longSide(p), shortSide(p)], (u, v) => [face.width - v * k, face.height - u * k], { dark: isDarkWood(p), d: d / fine }); // prettier-ignore
  // what Find would cut from it, red as everywhere
  const red = getComputedStyle($('phone')).getPropertyValue('--cut');
  for (const cut of e.cuts) {
    g.globalAlpha = 0.24;
    g.fillStyle = red;
    g.fillRect(...area(cut));
    g.globalAlpha = 1;
    g.strokeStyle = red;
    g.lineWidth = 2 * d;
    outline(area(cut));
  }
  // the number, written on the wood in the top right corner as on every other drawing, and left out where it can't be read
  if (number) {
    const { high, middle } = number;
    writeLetters(g, areas.no, (u, v) => [(e.wide - middle[1] + (u * high) / 100) * d, (e.high - middle[0] - (v * high) / 100) * d], penFor(p)); // prettier-ignore
  }
  e.face = [face, 1, 1, 0];
}
function forgetSheet(e) {
  if (e.face === e.plain) return;
  dropPicture(e.face[0]);
  e.face = e.plain;
}
const deckFrontZ = (e) => e.wide * Math.sin(DECK_REST) + e.depth * Math.cos(DECK_REST) + 14;
// Where everything stands with sheet c in front, by number: its near right corner [x, z] and its angle
function deckPlaces(all, c) {
  const out = new Map(),
    front = all[c],
    sin = Math.sin(DECK_TURN),
    cos = Math.cos(DECK_TURN),
    half = (front.wide * Math.cos(DECK_REST)) / 2,
    edge = front.depth * Math.sin(DECK_REST),
    // from the corner of sheet i - 1 to that of sheet i: past the edge of the one, and so much that the number of the other can be read.
    // The camera stands in the middle, so those at the left show less of their faces
    step = (i, x) => {
      const seen = Math.max(0.6, 1 + (x / deckCamera.far) * (sin / cos)),
        apart = all[i].group !== all[i - 1].group ? DECK_APART : 0;
      return all[i - 1].depth * sin + Math.max(all[i].strip / seen, all[i - 1].depth * 0.45 + 8) + apart;
    };
  // pulled out far enough to stand in front of all the others
  out.set(c, [half - edge / 2, deckFrontZ(front), DECK_REST]);
  for (let i = c + 1, x = half + edge / 2 + DECK_GAP; all[i] && i <= c + DECK_NEAR + 1; i++) {
    x += i === c + 1 ? all[i].wide * cos * 1.06 + (all[i].group !== front.group ? DECK_APART : 0) : step(i, x);
    out.set(i, [x, 0, DECK_TURN]);
  }
  for (let i = c - 1, x = -half - edge / 2 - DECK_GAP; i >= 0 && i >= c - DECK_NEAR - 1; i--) {
    x -= i === c - 1 ? all[i].depth * sin + (all[i].group !== front.group ? DECK_APART : 0) : step(i + 1, x);
    out.set(i, [x, 0, DECK_TURN]);
  }
  return out;
}
function paintDeck() {
  const box = $('deck'),
    all = deckRow;
  if (!box || !all.length || !getScene()) return;
  const last = all.length - 1,
    at = Math.max(0, Math.min(last, deckAt)), // beyond it only where it is pulled past an end
    moving = !!deckFrame || !!deckDrag?.going;
  deckKind().draw(at, at - deckAt, Math.min(devicePixelRatio || 1, moving ? deckSharp : 3)); // at rest always as sharp as it gets
  const front = Math.round(at);
  if (front !== deckFront) {
    deckFront = front;
    describeDeck(all[front], front, all.length);
  }
  const bar = $('deckbar'),
    groups = bar.querySelectorAll('i').length,
    one = (bar.clientWidth - 32 - BAR_GAP * (groups - 1)) / all.length, // 16 px of room at each side
    mark = bar.lastElementChild,
    wide = Math.max(one, 18);
  mark.style.width = `${wide}px`;
  mark.style.transform = `translateX(${16 + (at + 0.5) * one + BAR_GAP * all[front].group - wide / 2}px)`;
  box.classList.toggle('moving', moving);
}
function drawSheets(at, over, sharp) {
  const all = deckRow,
    last = all.length - 1,
    low = Math.floor(at),
    from = deckPlaces(all, low),
    to = low < last ? deckPlaces(all, low + 1) : from,
    share = at - low,
    shift = over * 90,
    seen = [],
    fresh = [];
  all.forEach((e, i) => {
    const away = Math.abs(i - at);
    e.spot = null;
    if (away > DECK_NEAR) return away > DECK_NEAR + 4 && forgetSheet(e);
    const a = from.get(i) || to.get(i),
      b = to.get(i) || a;
    [e.x, e.z, e.a] = a.map((v, n) => v + (b[n] - v) * share);
    e.x += shift + (1 - deckSpread) * (i - at) * 34;
    e.spot = [e.x, e.z];
    if (e.face === e.plain) fresh.push([away, e]);
    seen.push(e);
  });
  // racing through a long row, only a few are painted at a time, and the others are plain wood until then
  fresh.sort(([a], [b]) => a - b).forEach(([, e], i) => (i < 2 || !deckFrame) && paintSheet(e));
  drawScene(deckCamera, seen, sharp);
}
// Which sheet is at that spot of the screen: the one in front first, then from the left, as each stands in front of the next.
// A small offcut is a small target, so the nearest within a finger's width counts too
const deckHit = (x, y) => {
  const r = $('deck').getBoundingClientRect();
  return deckKind().hit(x - r.left, y - r.top);
};
function sheetAt(x, y) {
  const front = Math.round(Math.max(0, Math.min(deckRow.length - 1, deckAt))),
    order = [front, ...deckRow.keys()].filter((i) => deckRow[i].spot);
  let near = -1,
    best = 26;
  for (const i of order) {
    const e = deckRow[i],
      u = [Math.cos(e.a), Math.sin(e.a)],
      left = [e.x - e.wide * u[0], e.z - e.wide * u[1]],
      back = [e.x + e.depth * u[1], e.z - e.depth * u[0]],
      spot = ([px, pz], py) => sceneSpot(deckCamera, [px, py, pz]),
      outline = [spot(left, 0), spot([e.x, e.z], 0), spot(back, 0), spot(back, e.high), spot(left, e.high)];
    if (inPolygon(outline, x, y)) return i;
    const xs = outline.map((q) => q[0]),
      ys = outline.map((q) => q[1]),
      off = (v, all) => Math.max(0, Math.min(...all) - v, v - Math.max(...all)),
      far = Math.hypot(off(x, xs), off(y, ys));
    if (far < best) [best, near] = [far, i];
  }
  return near;
}
// What is in front, on the card that stands at the top of its page, in spans as all of it is one button. Knows nothing about wood.
// facts: [name, text, is a sentence and needs two lines], three in the first line and up to two in the second
const frontCard = (title, facts) =>
  `<b>${title}</b>${facts.map(([name, text, long]) => `<span${long ? ' class="long"' : ''}><small>${name}</small><em>${text}</em></span>`).join('')}`;
function describeDeck(e, i, of) {
  const card = $('deckcard'),
    slide = $('deckslide'),
    { dots, words } = deckKind();
  card.dataset.v = e.id;
  card.dataset.n = e.count;
  card.innerHTML = frontCard(...deckKind().card(e));
  $('deckdots').innerHTML = dots(e);
  slide.value = i + 1;
  slide.setAttribute('aria-valuetext', `${words(e)}. ${tr`${i + 1} of ${of}`}`);
}
const sheetFacts = ({ p, tag, extra }) => {
  const planned = plannedText(p);
  return [
    plateHtml(p) + bigSizeHtml(p),
    [
      [tr('Material'), esc(nameShown(p.m))],
      [tr('Thickness'), mmText(p.t)],
      [tr('Quantity'), p.q],
      ...(isGuest() ? [] : [[tr('Location'), esc(nameShown(p.loc))]]),
      [tr('Status'), [tag && esc(tag), extra && esc(extra), (!tag || planned) && (planned || tr('Free'))].filter(Boolean).join(', '), tag || (extra && planned)], // prettier-ignore
    ],
  ];
};
DECK_KINDS.wood = {
  floor: DECK_FLOOR,
  slide: tr('Piece in front'),
  find: (id) => pieceById(id),
  measure: measureSheets,
  draw: drawSheets,
  hit: sheetAt,
  card: sheetFacts,
  dots: ({ p, count }) => dotsButton('cardmenu', p.id, `${esc(pieceName(p))}, ${sizeText(p)}`, { n: count, id: 'deckmenu' }), // prettier-ignore
  words: ({ p, tag }) => [shortLabel(p), pieceName(p), sizeText(p), tag].filter(Boolean).join(', '),
  tap: 'open',
  hold: 'cardmenu',
  row: 'p-',
};
// for a screen reader, once the row has come to rest; the slider says it by itself
function sayDeck() {
  const e = deckRow[deckFront],
    said = $('decksaid');
  if (e && said) said.textContent = document.activeElement === $('deckslide') ? '' : `${deckKind().words(e)}. ${tr`${deckFront + 1} of ${deckRow.length}`}`; // prettier-ignore
}
// after every change of the screen; was = the screen before
function placeDeck(was = state.v) {
  cancelAnimationFrame(deckFrame);
  clearTimeout(deckHold);
  deckFrame = 0;
  deckSpread = 1;
  deckFront = -1;
  const box = $('deck');
  if (!box) {
    for (const e of deckRow) forgetSheet(e);
    deckRow = [];
    return;
  }
  if (!getScene()) return render(); // as cards then, see deckOn()
  if (scene.cv.parentNode !== box) box.append(scene.cv);
  measureDeck();
  const order = deckOrderNow();
  if (order !== deckOrder || was === 'home') deckId = deckAt = 0; // another order begins at its beginning, as the list does
  deckOrder = order;
  const i = deckRow.findIndex((e) => e.id === deckId);
  deckAt = i >= 0 ? i : Math.max(0, Math.min(deckRow.length - 1, Math.round(deckAt))); // gone: its neighbour
  deckId = deckRow[deckAt].id;
  paintDeck();
}
const showInDeck = (id) => {
  if (!$('deck')) return;
  deckId = id;
  placeDeck();
};
function turnDeck(to, ms) {
  const all = deckRow,
    goal = Math.max(0, Math.min(all.length - 1, to)),
    from = deckAt,
    began = performance.now();
  if (!all.length) return;
  cancelAnimationFrame(deckFrame);
  deckId = all[goal].id;
  ms ??= Math.min(1100, 320 + 70 * Math.abs(goal - from));
  const move = (now) => {
    const t = reducedMotion() ? 1 : Math.max(0, Math.min(1, (now - began) / ms)),
      before = deckFront;
    deckAt = t < 1 ? from + (goal - from) * (1 - (1 - t) ** 3) : goal;
    deckFrame = t < 1 ? requestAnimationFrame(move) : 0;
    paintDeck();
    if (before !== deckFront) vibrate(8);
    if (!deckFrame) return sayDeck();
    // a phone that can't keep up gets a slightly coarser picture instead of a jerky one
    if (last && now - last > 30 && ++slow > 8 && deckSharp > 1.25) {
      deckSharp = Math.max(1.25, Math.min(devicePixelRatio || 1, deckSharp) * 0.75);
      slow = 0;
    }
    last = now;
  };
  let last = 0,
    slow = 0;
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
  return Math.round(((x - r.left - 16) / (r.width - 32)) * deckRow.length - 0.5);
};
// Holding a sheet, or the text about it, opens its menu, as the dots do; so does a right click
function holdDeck(target, x, y, byHand) {
  const i = target.closest('#deckcard') ? deckFront : deckHit(x, y),
    e = deckRow[i],
    d = e && { a: deckKind().hold, v: String(e.id), n: String(e.count) };
  if (!d || document.querySelector('dialog[open]') || (isGuest() && !guestMay(d))) return;
  deckDrag = null;
  deckHeld = true;
  vibrate(15);
  $('deckmenu')?.focus({ preventScroll: true }); // where it goes back to when the menu closes
  actions[d.a](d);
  // the menu as a whole, or its first line would look chosen, which is only meant for the keyboard
  if (byHand) {
    sheet.tabIndex = -1;
    sheet.focus();
  }
}
document.addEventListener('pointerdown', (e) => {
  deckDrag = null;
  deckHeld = false;
  clearTimeout(deckHold);
  if (e.button || !e.isPrimary || !$('deck')) return;
  const bar = !!e.target.closest?.('#deckbar');
  if (!bar && !e.target.closest?.('#deck, #deckcard')) return;
  if (!bar && e.clientX - $('phone').getBoundingClientRect().left < 24) return; // from the edge it is the phone's way back
  deckDrag = { bar, from: deckAt, x: e.clientX, y: e.clientY, going: bar, last: e.clientX, at: e.timeStamp, speed: 0 };
  if (bar) return turnDeck(deckFromBar(e.clientX));
  const { target, clientX, clientY } = e;
  deckHold = setTimeout(() => $('deck') && holdDeck(target, clientX, clientY, true), DECK_HOLD);
});
document.addEventListener('contextmenu', (e) => {
  if (!e.target.closest?.('#deck, #deckcard')) return;
  e.preventDefault();
  if (!deckHeld) holdDeck(e.target, e.clientX, e.clientY, !!e.pointerType);
});
document.addEventListener('pointermove', (e) => {
  const d = deckDrag;
  if (!d || !e.isPrimary || !$('deck')) return;
  if (d.bar) {
    const to = Math.max(0, Math.min(deckRow.length - 1, deckFromBar(e.clientX)));
    if (deckRow[to].id !== deckId) turnDeck(to, 220);
    return;
  }
  if (!d.going) {
    const across = Math.abs(e.clientX - d.x);
    if (Math.hypot(across, e.clientY - d.y) > 8) clearTimeout(deckHold);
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
  const last = deckRow.length - 1,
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
    clearTimeout(deckHold);
    if (deckHeld) deckLetGo = Date.now();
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
    if (!$('deck')) return;
    deckTap = [e.clientX, e.clientY];
    if (e.detail && Date.now() - deckLetGo < 400 && (deckHeld || e.target.closest('#deck, #deckcard'))) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true,
);
// a screen reader moves the slider itself
document.addEventListener('input', (e) => e.target.id === 'deckslide' && turnDeck(e.target.value - 1));
// on a computer: arrow keys, and two fingers sideways on a touchpad
document.addEventListener('keydown', (e) => {
  if (!$('deck') || e.target.matches(TEXT_FIELDS) || document.querySelector('dialog[open]')) return;
  const now = deckRow.findIndex((x) => x.id === deckId),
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
    turnDeck(deckRow.findIndex((x) => x.id === deckId) + Math.sign(deckWheel));
    deckWheel = 0;
  },
  { passive: false },
);
addEventListener('resize', () => $('deck') && placeDeck());

Object.assign(actions, {
  // the one in front opens, one at the side comes to the front, and beside them it goes on by one
  decktap() {
    const hit = deckHit(...deckTap),
      front = Math.round(deckAt),
      r = $('deck').getBoundingClientRect(),
      side = (deckTap[0] - r.left) / r.width - 0.5;
    if (hit === front) actions[deckKind().tap]({ v: deckRow[front].id, n: deckRow[front].count });
    else if (hit >= 0) turnDeck(hit);
    else if (Math.abs(side) > 0.15) turnDeck(front + Math.sign(side));
  },
  deck() {
    const v = $('view'),
      top = seenTop(),
      // the first card in full view, unless the list is still at its beginning
      first = v.scrollTop > 40 && [...document.querySelectorAll(`#view [id^=${deckKind().row}]`)].find((e) => e.getBoundingClientRect().top >= top); // prettier-ignore
    if (!deckOn()) deckId = first ? +(first.dataset.v || first.id.slice(deckKind().row.length)) : 0;
    const id = deckOn() && deckAt ? deckId : 0;
    state[deckKey()] = deckOn() || !getScene() ? 0 : 1;
    listMenu = '';
    if (deckOn()) {
      deckOrder = deckOrderNow();
      deckAt = 0;
    }
    render();
    v.scrollTop = 0;
    if (deckOn()) return openDeck();
    if (id)
      document.querySelector(`#view [id^=p-][data-v="${id}"], #supply-${id}`)?.scrollIntoView({ block: 'center' });
    if (!reducedMotion()) $('hits').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  },
});
