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
// Two pictures of it lie on top of each other: the sheet of the stack in its light, and over it, coming in on the way, the very drawing of
// the page, painted by paintBox with the corners where they are at that moment. So it arrives as what stays there, and only its sizes appear.

const FLIGHT = 560, // ms
  FLIGHT_BACK = 460,
  FLIGHT_FADE = 200, // for the sizes around it
  FLIGHT_SHADOW = [0, 0.25, 0.6], // on this part of the way its shadow lies in the rack, has come off the floor, is gone
  FLIGHT_DRAWN = 0.75; // on this part of the way it turns into the drawing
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

// The rack as it stands, without one of them. Its shadow goes with it: it lies there as long as the sheet does, comes off the floor and
// gets fainter as that is lifted out, and then there is none. Painted once for each of the three, and mixed on the way.
// shade(near): 0 = the sheet is in the rack, 1 = on the page
function rackWithout(e) {
  const seen = deckRow.filter((x) => x.spot),
    lifted = { ...e, lift: e.high * 0.18, z: e.z + 60 },
    sharp = Math.min(devicePixelRatio || 1, 2),
    wall = document.querySelector('#deck .wall'),
    picture = () => Object.assign(document.createElement('canvas'), { width: scene.cv.width, height: scene.cv.height }),
    pictures = [e, lifted, null].map((shadow) => {
      drawScene(deckCamera, seen.flatMap((x) => (x === e ? shadow || [] : x)), sharp, shadow); // prettier-ignore
      const c = picture();
      for (const from of [wall, scene.cv]) c.getContext('2d').drawImage(from, 0, 0, c.width, c.height);
      return c;
    }),
    canvas = picture(),
    g = canvas.getContext('2d');
  const shade = (near) => {
    const [lies, off, gone] = FLIGHT_SHADOW,
      a = Math.min(1, Math.max(0, (near - lies) / (off - lies))),
      b = Math.min(1, Math.max(0, (near - off) / (gone - off)));
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.globalCompositeOperation = 'lighter'; // the shares add up to one whole picture
    [1 - a, a - b, b].forEach((share, i) => {
      g.globalAlpha = share;
      if (share) g.drawImage(pictures[i], 0, 0);
    });
  };
  return { canvas, shade };
}
// where a point of the sheets is in such a pose: x along, y across (0 to 1, as on the cutting plan), and how far down from the top of the
// first one, in thicknesses, as is step, from one to the next
function pointInPose({ turn, middle, axis, scale, depth, deep, slabs }, e, x, y, down, step) {
  const n = Math.min(slabs.length - 1, Math.floor(down / step + 1e-6)),
    p = [(0.5 - y) * e.wide, (x - 0.5) * e.high, -(slabs[n] + (down - n * step) * deep)],
    [X, Y, Z] = [0, 1, 2].map((i) => (turn[0][i] * p[0] + turn[1][i] * p[1] + turn[2][i] * p[2]) * scale),
    w = 1 - Z * depth;
  return [axis[0] + (middle[0] - axis[0] + X) / w, axis[1] + (middle[1] - axis[1] - Y) / w, w];
}
const bigDrawing = () => document.querySelector('#view canvas.box[data-big]:not([data-plan="flat"])');
// Before the screen changes: what is there to start from, if this is a way from the stack to its piece or back
function beforeFlight() {
  flying?.();
  if (reducedMotion() || state.v === shownScreen) return null;
  const paint = beforePaintFlight();
  if (paint) return paint;
  const c = bigDrawing(),
    front = deckRow[deckFront];
  if (state.v === 'piece' && $('deck') && front?.id === state.id && front.spot)
    return { to: 'page', e: front, others: rackWithout(front), room: $('deck').getBoundingClientRect() };
  if (shownScreen === 'piece' && ['stock', 'results'].includes(state.v) && c?.view && +c.dataset.p === state.id)
    return { to: 'rack', drawing: c, room: c.getBoundingClientRect() };
  return null;
}
// and once the new one is there
function takeOff(start) {
  if (start.paint) return paintTakeOff(start);
  const v = $('view'),
    home = v.getBoundingClientRect(),
    there = start.to === 'page',
    drawing = there ? bigDrawing() : start.drawing,
    deck = $('deck'),
    e = there ? start.e : deckRow[deckFront];
  if (there ? !drawing?.view : !deck || e?.id !== state.id || v.scrollTop) return;
  if (!getScene()) return;
  const size = e.high / longSide(e.p),
    room = there ? drawing.getBoundingClientRect() : start.room,
    page = poseOnPage({ view: drawing.view, room }, size),
    rack = poseInRack(e, there ? start.room : deck.getBoundingClientRect()),
    { canvas: others, shade } = there ? start.others : rackWithout(e),
    layer = document.createElement('div'),
    [drawn, sizes] = [0, 1].map(() => document.createElement('canvas')),
    { cv } = scene;
  paintSheet(e);
  layer.className = 'flight';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = `width:${home.width}px;height:${home.height}px`;
  const where = there ? start.room : deck.getBoundingClientRect();
  others.style.cssText = `left:${where.left - home.left}px;top:${where.top - home.top}px;width:${where.width}px;height:${where.height}px`;
  // only the part of the page it passes through, whole steps of 8 px away from the drawing, so their pixels fall on each other
  const out = (v) => Math.ceil(v / 8) * 8,
    up = out(room.top - Math.max(home.top, Math.min(where.top, room.top) - 30)),
    aside = out(room.left - home.left),
    area = {
      left: room.left - aside,
      top: room.top - up,
      width: aside + out(home.right - room.left),
      height: up + out(Math.min(home.bottom, Math.max(where.bottom, room.bottom) + 30) - room.top),
    };
  cv.style.cssText = `left:${area.left - home.left}px;top:${area.top - home.top}px;width:${area.width}px;height:${area.height}px`;
  for (const c of [drawn, sizes]) c.style.cssText = cv.style.cssText;
  layer.append(others, cv, drawn, sizes);
  // the drawing that was left is still needed to paint from, at its size
  if (!there) {
    drawing.style.cssText = `width:${room.width}px;height:${room.height}px;visibility:hidden`;
    layer.append(drawing);
  }
  v.append(layer);
  v.classList.add('flying', there ? 'landing' : 'returning');
  $('bar').classList.add('flying');
  if (there) drawing.style.opacity = 0;
  const ms = there ? FLIGHT : FLIGHT_BACK;
  others.animate([{ opacity: +there }, { opacity: +!there }], { duration: ms * 0.6, delay: there ? 0 : ms * 0.4, fill: 'both', easing: 'ease-out' }); // prettier-ignore
  // the number on the wood is a little larger on the page than in the stack, so it grows on the way
  const written = e.number && numberOnWood(e.areas.no, shortSide(e.p), longSide(e.p), drawing.view.k, NUMBER_SIZE_BIG),
    numberAt = (far) => {
      const mix = (a, b) => a + (b * size - a) * far;
      return written && { high: mix(e.number.high, written.high), middle: e.number.middle.map((v, i) => mix(v, written.middle[i])) }; // prettier-ignore
    },
    // for paintBox: that part of the page, and where the drawing has its place on it
    way = { width: area.width, height: area.height, left: aside, top: up },
    sharp = Math.min(devicePixelRatio || 1, 2),
    fade = (c, from, ms) => c.animate([{ opacity: from }, { opacity: 1 - from }], { duration: ms, fill: 'both' });
  paintBox(drawing, { ...way, canvas: sizes, sizes: true });
  sizes.style.opacity = 0;
  if (!there) fade(sizes, 1, FLIGHT_FADE / 2);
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
      at[0] -= area.left;
      at[1] -= area.top;
    }
    const near = there ? far : 1 - far, // 0 in the stack, 1 on the page
      come = Math.min(1, near / FLIGHT_DRAWN),
      number = numberAt(near);
    shade(near);
    cv.style.visibility = come < 1 ? '' : 'hidden';
    if (come < 1) {
      if (number) {
        forgetSheet(e);
        paintSheet(e, number, Math.max(1, page.scale));
      }
      drawLoose(area.width, area.height, sharp, e, pose);
    }
    drawn.style.opacity = come;
    if (come)
      paintBox(drawing, {
        ...way,
        canvas: drawn,
        sharp: near < 1 && sharp, // where it stays it is as sharp as the drawing
        number: number && { high: number.high / size, middle: number.middle.map((v) => v / size) },
        at: (...a) => pointInPose(pose, e, ...a),
      });
    if (t < 1) return (frame = requestAnimationFrame(draw));
    if (!there) return end();
    fade(sizes, 0, FLIGHT_FADE).finished.then(end, end);
  };
  flying = end;
  draw(performance.now());
}
// a finger doesn't have to wait for it
document.addEventListener('pointerdown', () => flying?.(), true);
addEventListener('resize', () => flying?.());
