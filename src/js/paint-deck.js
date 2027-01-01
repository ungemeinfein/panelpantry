// My paint as a row of buckets, tins and spray cans to push through, the other way to look at it beside the cards. All that the finger, the
// keyboard and a screen reader do is the same as for sheet wood and stands in deck.js, this is only what is different. Where each one
// stands is in paint-row.js, how it looks in paint-scene.js. Hardware has no such view: boxes of screws
// only differ by what is written on them, and a drawn hinge would not be his. A box of screws is only drawn on its page (screw-box.js).
//
// Like in a shelf that runs back at both sides: the one in front is seen in full, each of the others stands behind the one before. All
// are true to scale with each other. Several alike are one group, see containerPile().

const PAINT_FLOOR = 84; // px from the lower edge of the picture to the front of the row

const PAINT_DIM = 0.42; // what is left of the light for the others. They are things, so they never get see-through
const inPaintView = (x, wide, W) => Math.abs(x) < W / 2 + wide / 2 + 60;
// What the scene has to know about some items, all in the same scale: what there is room for, wide and high, in px. Of several alike up to
// three are drawn, but only two big buckets, or all the others would have to be tiny. It is the same number on the page of each
function pileUp(items, wide, high) {
  const sizeIn = (p) => (p.k === 'box' ? boxSize(p) : p.ml),
    flap = (p, d) => (p.k === 'box' && p.o ? d * 0.95 : 0), // the lid of an open box stands up
    piles = items.map(({ p }) => containerPile(p.k, sizeIn(p), Math.max(1, Math.min(p.k === 'bucket' ? 2 : 3, supplyTotal(p))), p.id)), // prettier-ignore
    scale = Math.min(
      ...piles.map(({ h, span, each }, i) => {
        const { p } = items[i];
        return Math.min(
          (each.length > 1 ? wide * 1.3 : wide) / span,
          high / (h + flap(p, containerSize(p.k, sizeIn(p)).d)),
        );
      }),
    );
  items.forEach((e, i) => {
    const { w, d, h, span, ears, each } = piles[i],
      { k, ral, o } = e.p,
      ml = sizeIn(e.p),
      // the open ones are in front; as long as there are others too, one of those is among those drawn
      open = supplyTotal(e.p) > o ? Math.min(o, each.length - 1) : supplyTotal(e.p);
    Object.assign(e, {
      k,
      ml,
      ral,
      scale,
      each: each.map((spot, n) => [...spot, n < open]),
      wide: span * scale,
      deep: d * scale,
      high: (h + flap(e.p, containerSize(k, ml).d)) * scale,
    });
    e.foot = { w: w * scale, d: d * scale, ears: ears * scale };
  });
}
function measureContainers(W, H) {
  pileUp(deckRow, W * 0.69, H - PAINT_FLOOR - 34);
  liftFloor(Math.min(...deckRow.map((e) => sceneSpot(deckCamera, [0, e.high, -e.deep / 2])[1])));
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
  if (e.k === 'box') {
    const font = getComputedStyle($('phone')).fontFamily;
    e.card = boxFront(e.p, font);
    e.note = e.each.some((one) => one[3]) ? boxFront(e.p, font, 1) : null;
    return;
  }
  e.card = containerCard(e.p, part.place, getComputedStyle($('phone')).fontFamily);
  e.note = e.each.some((one) => one[3]) ? openCard(e.card) : null;
}
function dropCard(e) {
  for (const c of [e.card, e.note]) if (c) dropPicture(c);
}
function drawContainerRow(at, over, sharp) {
  if (!paintShop()) return;
  const spots = containerRow(deckRow.map((e) => e.foot), at), // prettier-ignore
    seen = [];
  deckRow.forEach((e, i) => {
    e.spot = null;
    if (!spots[i]) {
      dropCard(e);
      return (e.card = e.note = null);
    }
    [e.x, e.z, e.a] = spots[i];
    e.light = PAINT_DIM + (1 - PAINT_DIM) * smooth(Math.max(0, 1 - Math.abs(i - at))); // the light is on the one in front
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
      [tr('Type'), typeName(s) || '–'],
      [tr('Size'), s.ml < 1000 ? `${s.ml} ml` : `${decimal(s.ml / 1000)} l`],
      [tr('Quantity'), supplyTotal(s) + (s.o ? tr`, ${s.o} open` : '')],
      [tr('Colour'), colourText(s) ? `${colourDot(s)} ${esc(colourText(s))}` : '–'],
      ...(isGuest() ? [] : [[tr('Location'), esc(nameShown(s.loc)) || '–']]),
    ],
  ],
  dots: ({ p }) => dotsButton('supplymenu', p.id, nameHtml(p), { id: 'deckmenu' }),
  words: ({ p }) => [supplyName(p), isRal(p.ral) && ralName(p.ral), p.ral === CLEAR && tr('Colourless'), amountText(p)].filter(Boolean).join(', '), // prettier-ignore
  tap: 'opensupply',
  hold: 'supplymenu',
  row: 'supply-',
};
