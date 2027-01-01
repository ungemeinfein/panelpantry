// From the stack to the page of a piece and back: the sheet in front doesn't disappear and come up again as a drawing, it is lifted out
// of the rack, turns and lies down where the drawing is, while everything else of the new screen appears around it. Going back it
// returns to its place.
//
// Both pictures show the same box, each through a camera of its own (deck-scene.js, drawing.js). So where it is in a picture comes down
// to a few numbers, and every moment in between is a mix of the two:
//   turn    the directions of its width, its length and its face, as seen by the viewer
//   middle  where the middle of its face is, and axis = the point the camera looks at, both in px of the screen
//   scale   px for one px in the stack
//   depth   how strong the perspective is, 0 = none
//   deep, slabs  its thickness, and how far back each of several alike lies
// At the end the picture is the same as the drawing's, which fades in over it with its sizes and its shadow.

const FLIGHT = 560, // ms
  FLIGHT_BACK = 460,
  FLIGHT_FADE = 200; // from the sheet to the drawing
let flying = null; // the one that is going on: a function that ends it at once

// in the stack
function poseInRack(e, room) {
  const { far, width, height, floor } = deckCamera,
    [c, s, cs, sn] = [Math.cos(e.a), Math.sin(e.a), Math.cos(SCENE_TILT), Math.sin(SCENE_TILT)],
    middle = [e.x - (e.wide / 2) * c, e.high / 2, e.z - (e.wide / 2) * s],
    seen = ([x, y, z]) => [x, y * cs - z * sn, y * sn + z * cs],
    [x, y] = sceneSpot(deckCamera, middle);
  return {
    turn: [seen([c, 0, s]), seen([0, 1, 0]), seen([-s, 0, c])],
    middle: [room.left + x, room.top + y],
    axis: [room.left + width / 2, room.top + height - floor],
    scale: far / (far - seen(middle)[2]),
    depth: 1 / far,
    deep: e.deep,
    slabs: e.slabs,
  };
}
// on the page; size = px in the stack for 1 mm
function poseOnPage({ view, room }, size) {
  const { cy, sy, cp, sp, k, D, T, ox, oy, sheets, drop } = view,
    // along the sheet, across it, and up from it
    seen = (X, Y, Z) => [X * cy + Z * sy, Y * cp - (Z * cy - X * sy) * sp, Y * sp + (Z * cy - X * sy) * cp],
    up = seen(0, T, 0),
    scale = (k * D) / (D - up[2]);
  return {
    turn: [seen(0, 0, 1), seen(1, 0, 0), seen(0, 1, 0)],
    middle: [room.left + ox + up[0] * scale, room.top + oy - up[1] * scale],
    axis: [room.left + ox, room.top + oy],
    scale: scale / size,
    depth: 1 / (k * D),
    deep: T * size,
    slabs: Array.from({ length: sheets }, (_, i) => i * drop * size),
  };
}
// three directions as one turn around one axis, which can be divided, and back
function toQuaternion([[a, b, c], [d, e, f], [g, h, i]]) {
  const q = [1 + a + e + i, 1 + a - e - i, 1 - a + e - i, 1 - a - e + i].map((v) => Math.sqrt(Math.max(0, v)) / 2);
  return [q[0], q[1] * Math.sign(f - h || 1), q[2] * Math.sign(g - c || 1), q[3] * Math.sign(b - d || 1)];
}
const fromQuaternion = ([w, x, y, z]) => [
  [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
  [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
  [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
];
function mixPoses(a, b, t) {
  const mix = (u, v) => (Array.isArray(u) ? u.map((x, i) => mix(x, v[i])) : u + (v - u) * t),
    p = toQuaternion(a.turn);
  let q = toQuaternion(b.turn);
  if (p.reduce((sum, v, i) => sum + v * q[i], 0) < 0) q = q.map((v) => -v); // the short way round
  const r = mix(p, q),
    many = Math.max(a.slabs.length, b.slabs.length),
    slabs = ({ slabs }) => Array.from({ length: many }, (_, i) => slabs[i] ?? slabs.at(-1));
  return {
    turn: fromQuaternion(r.map((v) => v / Math.hypot(...r))),
    middle: mix(a.middle, b.middle),
    axis: mix(a.axis, b.axis),
    scale: a.scale * (b.scale / a.scale) ** t,
    depth: mix(a.depth, b.depth),
    deep: mix(a.deep, b.deep),
    slabs: mix(slabs(a), slabs(b)),
  };
}

// the rack as it stands, without one of them but still with its shadow
function rackWithout(e) {
  const c = document.createElement('canvas');
  drawScene(deckCamera, deckRow.filter((x) => x.spot), Math.min(devicePixelRatio || 1, 2), e); // prettier-ignore
  c.width = scene.cv.width;
  c.height = scene.cv.height;
  c.getContext('2d').drawImage(scene.cv, 0, 0);
  return c;
}
const bigDrawing = () => document.querySelector('#view canvas.box[data-big]:not([data-plan="flat"])');
// Before the screen changes: what is there to start from, if this is a way from the stack to its piece or back
function beforeFlight() {
  flying?.();
  if (reducedMotion() || state.v === shownScreen) return null;
  const c = bigDrawing(),
    front = deckRow[deckFront];
  if (state.v === 'piece' && $('deck') && front?.id === state.id && front.spot)
    return { to: 'page', e: front, others: rackWithout(front), room: $('deck').getBoundingClientRect() };
  if (shownScreen === 'piece' && ['stock', 'results'].includes(state.v) && c?.view && +c.dataset.p === state.id)
    return { to: 'rack', view: c.view, room: c.getBoundingClientRect() };
  return null;
}
// and once the new one is there
function takeOff(start) {
  const v = $('view'),
    home = v.getBoundingClientRect(),
    there = start.to === 'page',
    drawing = there && bigDrawing(),
    deck = $('deck'),
    e = there ? start.e : deckRow[deckFront];
  if (there ? !drawing?.view : !deck || e?.id !== state.id || v.scrollTop) return;
  if (!getScene()) return;
  const size = e.high / longSide(e.p),
    page = poseOnPage(there ? { view: drawing.view, room: drawing.getBoundingClientRect() } : start, size),
    rack = poseInRack(e, there ? start.room : deck.getBoundingClientRect()),
    others = there ? start.others : rackWithout(e),
    layer = document.createElement('div'),
    { cv } = scene;
  paintSheet(e);
  layer.className = 'flight';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = `width:${home.width}px;height:${home.height}px`;
  const where = there ? start.room : deck.getBoundingClientRect();
  others.style.cssText = `left:${where.left - home.left}px;top:${where.top - home.top}px;width:${where.width}px;height:${where.height}px`;
  cv.style.cssText = `width:${home.width}px;height:${home.height}px`;
  layer.append(others, cv);
  v.append(layer);
  v.classList.add('flying', there ? 'landing' : 'returning');
  $('bar').classList.add('flying');
  if (there) drawing.style.opacity = 0;
  const ms = there ? FLIGHT : FLIGHT_BACK;
  others.animate([{ opacity: +there }, { opacity: +!there }], { duration: ms * 0.6, delay: there ? 0 : ms * 0.4, fill: 'both', easing: 'ease-out' }); // prettier-ignore
  // the number on the wood is a little larger on the page than in the stack, so it grows on the way
  const { k } = (there ? drawing : start).view,
    written = e.number && numberOnWood(e.areas.no, shortSide(e.p), longSide(e.p), k, NUMBER_SIZE_BIG),
    writeNumber = (far) => {
      if (!written) return;
      const mix = (a, b) => a + (b * size - a) * far;
      forgetSheet(e);
      paintSheet(e, { high: mix(e.number.high, written.high), middle: e.number.middle.map((v, i) => mix(v, written.middle[i])) }, Math.max(1, page.scale)); // prettier-ignore
    };
  let began = 0,
    frame = 0;
  const end = () => {
    if (flying !== end) return;
    flying = null;
    cancelAnimationFrame(frame);
    cv.style.cssText = '';
    layer.remove();
    v.classList.remove('flying', 'landing', 'returning');
    $('bar').classList.remove('flying');
    if (drawing) drawing.style.opacity = '';
    forgetSheet(e);
    if ($('deck')) {
      $('deck').append(cv);
      paintDeck();
    }
  };
  const draw = (now) => {
    if (!layer.isConnected) return end();
    began ||= now;
    const t = Math.min(1, (now - began) / ms),
      far = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, // gently off and gently down
      pose = mixPoses(rack, page, there ? far : 1 - far);
    for (const at of [pose.middle, pose.axis]) {
      at[0] -= home.left;
      at[1] -= home.top;
    }
    writeNumber(there ? far : 1 - far);
    drawLoose(home.width, home.height, Math.min(devicePixelRatio || 1, 2), e, pose, there ? far : 1 - far);
    if (t < 1) return (frame = requestAnimationFrame(draw));
    if (!there) return end();
    drawing.style.opacity = '';
    drawing.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FLIGHT_FADE }).finished.then(end, end);
  };
  flying = end;
  draw(performance.now());
}
// a finger doesn't have to wait for it
document.addEventListener('pointerdown', () => flying?.(), true);
addEventListener('resize', () => flying?.());
