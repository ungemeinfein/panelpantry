// My paint as a row of buckets, tins and spray cans to push through, the other way to look at it beside the cards. All that the finger, the
// keyboard and a screen reader do is the same as for sheet wood and stands in deck.js, this is only what is different. Where each one
// stands is in paint-row.js, how it looks in paint-scene.js. Hardware has no such view: it has no size or colour to recognise it by.
//
// Like in a shelf that runs back at both sides: the one in front is seen in full, each of the others stands behind the one before. All
// are true to scale with each other. There is no line below to push, unlike for wood, but the slider for the keyboard is there.

const PAINT_FLOOR = 84; // px from the lower edge of the picture to the front of the row

const inPaintView = (x, wide, W) => Math.abs(x) < W / 2 + wide / 2 + 60;
function measureContainers(W, H) {
  for (const e of deckRow) {
    const { k, ml } = e.p,
      size = containerSize(k, ml);
    Object.assign(e, { k, ml, ral: e.p.ral, size });
  }
  const most = (f) => Math.max(...deckRow.map(({ size }) => size[f])),
    scale = Math.min((W * 0.62) / most('w'), (H - PAINT_FLOOR - 46) / most('h'));
  for (const e of deckRow) {
    const { w, d, h, ears } = e.size;
    Object.assign(e, { scale, wide: w * scale, deep: d * scale, high: h * scale });
    e.foot = { w: e.wide, d: e.deep, ears: ears * scale };
  }
  // the wall stands still, so it is behind all that will ever be in view
  const round = W * 1.15,
    feet = deckRow.map((e) => e.foot);
  let wall = -320;
  for (const at of feet.keys())
    containerRow(feet, at).forEach((spot, i) => {
      if (!spot || !inPaintView(spot[0], feet[i].w, W)) return;
      const side = Math.min(round * 0.9, Math.abs(spot[0]) + feet[i].w / 2);
      wall = Math.min(wall, spot[1] - feet[i].w / 2 - 12 - (round - Math.sqrt(round * round - side * side)));
    });
  deckCamera.wall = [wall, round];
}
function paintCard(e) {
  if (e.card) return;
  const part = partsKept(paintShop(), e.k, e.ml).find((x) => x.place);
  e.card = containerCard(e, part.place, getComputedStyle($('deck')).fontFamily);
  e.face = [e.card]; // as for a sheet, so forgetSheet() lets go of it
}
function drawContainerRow(at, over, sharp) {
  if (!paintShop()) return;
  const spots = containerRow(deckRow.map((e) => e.foot), at), // prettier-ignore
    seen = [];
  deckRow.forEach((e, i) => {
    e.spot = null;
    if (!spots[i]) {
      if (e.card) forgetSheet(e);
      return (e.card = null);
    }
    [e.x, e.z, e.a] = spots[i];
    e.x += over * 80 + (1 - deckSpread) * (i - at) * 34;
    if (!inPaintView(e.x, e.wide, deckCamera.width)) return;
    e.spot = [e.x, e.z];
    seen.push(e);
  });
  // from the front to the back, so what is hidden costs nothing, and only a few new cards at a time while it moves
  seen.sort((a, b) => b.z - a.z);
  seen.filter((e) => !e.card).forEach((e, i) => (i < 2 || !deckFrame) && paintCard(e));
  drawContainers(deckCamera, seen, sharp);
}
// the nearest first; a small tin is a small target, so within a finger's width counts too
function containerAt(x, y) {
  let near = -1,
    best = 26;
  const order = [...deckRow.keys()].filter((i) => deckRow[i].spot).sort((a, b) => deckRow[b].z - deckRow[a].z);
  for (const i of order) {
    const e = deckRow[i],
      half = ovalReach(e.foot, e.a, 1, 0),
      [left, low] = sceneSpot(deckCamera, [e.x - half, 0, e.z + e.deep * 0.35]),
      [right] = sceneSpot(deckCamera, [e.x + half, 0, e.z + e.deep * 0.35]),
      [, high] = sceneSpot(deckCamera, [e.x, e.high, e.z - e.deep * 0.35]),
      far = Math.hypot(Math.max(0, left - x, x - right), Math.max(0, high - y, y - low));
    if (!far) return i;
    if (far < best) [best, near] = [far, i];
  }
  return near;
}
DECK_KINDS.paint = {
  floor: PAINT_FLOOR,
  slide: tr('Paint in front'),
  find: (id) => supplyById(id),
  measure: measureContainers,
  draw: drawContainerRow,
  hit: containerAt,
  card: ({ p: s }) => [
    `<strong>${nameHtml(s)}</strong>`,
    [
      [tr('Type'), BASES[s.base] || '–'],
      [tr('Size'), s.ml < 1000 ? `${s.ml} ml` : `${decimal(s.ml / 1000)} l`],
      [tr('Quantity'), supplyTotal(s) + (s.o ? tr`, ${s.o} open` : '')],
      [tr('Colour'), s.ral ? `${ralDot(s.ral)} ${esc(ralText(s.ral))}` : '–'],
      ...(isGuest() ? [] : [[tr('Location'), esc(nameShown(s.loc)) || '–']]),
    ],
  ],
  dots: ({ p }) => dotsButton('supplymenu', p.id, nameHtml(p), { id: 'deckmenu' }),
  words: ({ p }) => [supplyName(p), isRal(p.ral) && ralName(p.ral), p.ral === CLEAR && tr('Transparent'), amountText(p)].filter(Boolean).join(', '), // prettier-ignore
  tap: 'opensupply',
  hold: 'supplymenu',
  row: 'supply-',
};
