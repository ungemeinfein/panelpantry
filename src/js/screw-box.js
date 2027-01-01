// A cardboard box of screws, bolts or nails, in the same room as buckets and tins (paint-scene.js): on its page, where a finger turns it, and as
// a small still picture on its card. Only these have one: a made-up hinge or handle would look different from his.
//
// The box is built like those in the DIY shop: a printed front with a white label and a window in which the screws are seen. No maker's name
// or logo is on it. The window is a hole with clear film on it, and behind that lie real ones, see loosePile(). Spax is green, as everybody knows it from the shelf, all others are plain cardboard. Three sizes, see boxSize().

const BOX_BROWN = '#b3895c',
  BOX_GREEN = '#1c7447',
  // left, top, right, bottom as shares of the front
  BOX_WINDOW = [0.645, 0.13, 0.95, 0.87],
  END_WINDOW = [0.1, 0.57, 0.9, 0.95]; // of one that stands on end
const boxPaper = (s) => (/\bspax\b/i.test(s.name || '') ? BOX_GREEN : BOX_BROWN);
// all that changes how it looks, for the small pictures
const boxLook = (s) =>
  JSON.stringify({ k: 'box', kind: hardwareKind(s), name: `${boxPaper(s) === BOX_GREEN ? 'Spax ' : ''}${METALS[metalOf(s)][1]}`, len: s.len, d: s.d, per: perBox(s), head: s.head, drive: s.drive, pitch: s.pitch }); // prettier-ignore

// A box with edges that are a little round, as light catches them. print = 1: its front carries a
// picture, hole = the window in it
function boxMesh(w, h, d, round, print, hole) {
  const half = [w / 2, h / 2, d / 2],
    out = [],
    steps = (i) => {
      const a = half[i];
      return [-a, -a + round * 0.3, -a + round, a - round, a - round * 0.3, a];
    };
  for (const [n, side] of [
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [2, 1],
    [2, -1],
  ]) {
    const [u, v] = [(n + 1) % 3, (n + 2) % 3],
      corner = (a, b) => {
        const p = [0, 0, 0];
        p[n] = side * half[n];
        p[u] = a;
        p[v] = b;
        const inner = p.map((x, i) => Math.max(-half[i] + round, Math.min(half[i] - round, x))),
          normal = unit(p.map((x, i) => x - inner[i])),
          at = inner.map((x, i) => x + normal[i] * round),
          front = print && n === 2 && side > 0;
        return [at[0], at[1] + h / 2, at[2], ...normal, front ? at[0] / w + 0.5 : -1, front ? at[1] / h + 0.5 : 0];
      };
    const cut = hole && n === 2 && side > 0 ? windowIn(w, h, hole) : null,
      [us, vs] = [u, v].map((axis, i) => [...steps(axis), ...(cut ? [cut[i], cut[i + 2]] : [])].sort((a, b) => a - b)),
      inside = (i, j) => cut && us[i - 1] >= cut[0] && us[i] <= cut[2] && vs[j - 1] >= cut[1] && vs[j] <= cut[3];
    for (let i = 1; i < us.length; i++)
      for (let j = 1; j < vs.length; j++) {
        if (inside(i, j)) continue;
        const [p, q, r, s] = [corner(us[i - 1], vs[j - 1]), corner(us[i], vs[j - 1]), corner(us[i], vs[j]), corner(us[i - 1], vs[j])]; // prettier-ignore
        out.push(...p, ...q, ...r, ...p, ...r, ...s);
      }
  }
  return out;
}
// shares of the front as mm from its middle: [left, lower, right, upper]
const windowIn = (w, h, [l, t, r, b]) => [(l - 0.5) * w, (0.5 - b) * h, (r - 0.5) * w, (0.5 - t) * h];
// tipped back around the line at height y and depth z, then moved
function tipped(corners, turn, [y0, z0], move = [0, 0]) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)],
    made = corners.slice(),
    about = (y, z) => [y * c - z * s, y * s + z * c];
  for (let i = 0; i < made.length; i += 8) {
    const [y, z] = about(made[i + 1] - y0, made[i + 2] - z0),
      [ny, nz] = about(made[i + 4], made[i + 5]);
    made.splice(i + 1, 2, y + y0 + move[0], z + z0 + move[1]);
    made.splice(i + 4, 2, ny, nz);
  }
  return made;
}
// An open one stands on end, as its hatch is at the short side: that way nothing falls out. So it is as wide as the others are high
const boxOnEnd = (size) => {
  const { w, d, h } = containerSize('box', size);
  return { w: h, d, h: w };
};
// a piece of cardboard or the like with four corners, as thin as paper
function sheetMesh(a, b, c, e) {
  const [u, v] = [b, e].map((p) => p.map((x, i) => x - a[i])),
    normal = unit(cross(u, v));
  return [a, b, c, a, c, e].flatMap((p) => [...p, ...normal, -1, 0]);
}
const HATCH_LEAN = 0.95; // how far back it is folded, from upright
// how high the open hatch reaches above its box, in mm
const hatchHigh = (size) => boxOnEnd(size).d * Math.cos(HATCH_LEAN) + 9;
// What is seen through the window: some of them close behind it, and the film. y0 = where the floor of the box is from its middle
function windowParts(s, { w, d, h }, hole) {
  const [l, low, r, up] = windowIn(w, h, hole),
    z = d / 2,
    y = (v) => v + h / 2,
    // wider than the window, as they lie behind the cardboard too, but never through the walls
    room = [Math.max(l - 14, 2 - w / 2), Math.max(low - 14, 2 - h / 2), Math.min(r + 14, w / 2 - 2), Math.min(up + 14, h / 2 - 2)], // prettier-ignore
    [mx, my] = [(room[0] + room[2]) / 2, (room[1] + room[3]) / 2],
    pile = loosePile(s, room[2] - room[0], room[3] - room[1], 4, 0.12, (a, b, out) => [
      mx + a,
      y(my + b),
      z - 1.6 + out,
    ]),
    at = (front) => [[l, low], [r, low], [r, up], [l, up]].map(([a, b]) => [a, y(b), z + front]), // prettier-ignore
    film = sheetMesh(...at(0.1));
  // where on the film each corner is, for what it mirrors
  [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].forEach((t, n) => film.splice(n * 8 + 6, 2, ...t)); // prettier-ignore
  return [
    // dark behind and below them
    {
      mesh: [
        ...sheetMesh(
          [2 - w / 2, 1.8, z - 30],
          [w / 2 - 2, 1.8, z - 30],
          [w / 2 - 2, h - 2 - (hole === END_WINDOW ? 24 : 0), z - 30],
          [2 - w / 2, h - 2 - (hole === END_WINDOW ? 24 : 0), z - 30],
        ),
        ...sheetMesh(
          [2 - w / 2, 1.8, z - 1.5],
          [w / 2 - 2, 1.8, z - 1.5],
          [w / 2 - 2, 1.8, z - 30],
          [2 - w / 2, 1.8, z - 30],
        ),
      ],
      colour: '#15110f',
      metal: 0,
      gloss: 0,
    },
    ...pile,
    { mesh: film, colour: '#ffffff', metal: 0, gloss: 0, film: 1 },
  ];
}
// s = what is in it
function boxParts(size, open, s) {
  const body = (mesh, more) => ({ mesh, colour: BOX_BROWN, paper: 1, metal: 0, gloss: 0.18, ...more });
  if (!open) {
    // the lid is one more layer that is tucked in at the front
    const all = containerSize('box', size),
      { w, d, h } = all;
    return [
      body(boxMesh(w, h, d, 1.1, 1, BOX_WINDOW), { card: [0, h] }),
      body(boxMesh(w - 1.5, 1.2, d - 1.2, 0.5).map((v, i) => (i % 8 === 1 ? v + h - 0.5 : v))),
      ...windowParts(s, all, BOX_WINDOW),
    ];
  }
  const all = boxOnEnd(size),
    { w, d, h } = all,
    [x, z] = [w / 2 - 1.4, d / 2 - 1.4],
    // the four corners of a ring, and the walls from one ring to the next
    ring = (a, y, b) => [[-a, y, b], [a, y, b], [a, y, -b], [-a, y, -b]], // prettier-ignore
    walls = (p, q) => p.flatMap((_, i) => sheetMesh(p[i], p[(i + 1) % 4], q[(i + 1) % 4], q[i])),
    // the hatch is hinged at the back, and bent where it is tucked in; at both sides a small flap
    lid = d - 1.5,
    edge = -d / 2 + 0.8,
    lean = -Math.PI / 2 - HATCH_LEAN,
    flat = boxMesh(w - 2, 1.2, lid, 0.5).map((v, i) => (i % 8 === 1 ? v + h : i % 8 === 2 ? v + edge + lid / 2 : v)),
    tongue = tipped(
      boxMesh(w - 9, 1.2, d * 0.22, 0.5).map((v, i) =>
        i % 8 === 1 ? v + h : i % 8 === 2 ? v + edge + lid + d * 0.11 : v,
      ),
      0.9,
      [h, edge + lid],
    ),
    side = (to) => {
      const [out, up] = [to * w * 0.34 * Math.sin(1.05), w * 0.34 * Math.cos(1.05)],
        at = (to * w) / 2;
      return sheetMesh([at, h, z - 1], [at, h, -z + 1], [at + out, h + up, -z + 7], [at + out, h + up, z - 7]);
    },
    // the strip of tape across the window, see boxFront(): it is part of the picture, and where that is see-through there is nothing
    [l, low, r, up] = windowIn(w, h, END_WINDOW),
    tape = [[l, low], [r, low], [r, up], [l, up]].map(([a, b]) => [a, b + h / 2, d / 2 + 0.5]), // prettier-ignore
    strip = sheetMesh(...tape);
  [0, 1, 2, 0, 2, 3].forEach((c, n) => strip.splice(n * 8 + 6, 2, tape[c][0] / w + 0.5, tape[c][1] / h));
  return [
    // without its top, which is the only side that looks up
    body(openTop(boxMesh(w, h, d, 1.1, 1, END_WINDOW)), { card: [0, h] }),
    body([...walls(ring(w / 2 - 0.4, h - 0.2, d / 2 - 0.4), ring(x, h - 0.2, z)), ...walls(ring(x, h, z), ring(x, h * 0.5, z))]), // prettier-ignore
    { mesh: sheetMesh(...ring(x, h - 24, z)), colour: '#15110f', metal: 0, gloss: 0 },
    body([...side(1), ...side(-1)]),
    body(tipped(flat, lean, [h, edge])),
    body(tipped(tongue, lean, [h, edge])),
    ...loosePile(s, 2 * x, 2 * z, 4, 0.3, (a, b, out) => [a, h - 1 + out, b]),
    ...windowParts(s, all, END_WINDOW),
    body(strip, { card: [0, h], film: 2 }),
  ];
}
// all triangles but those that look straight up
function openTop(mesh) {
  const out = [];
  for (let i = 0; i < mesh.length; i += 24)
    if (![0, 8, 16].every((n) => mesh[i + n + 4] > 0.99)) for (let n = 0; n < 24; n++) out.push(mesh[i + n]);
  return out;
}

// ---- the loose ones

// what makes them look different from each other, for the shapes that are kept
const pileLook = (s) => [fastenerShape(s), toNumber(s.len), toNumber(s.d), metalOf(s), boltThread(s), s.drive].join();
// Each is a thing of its own, as they fell: layer on layer, all ways round, and none through the cardboard. wide, deep = the room there is
// for them, lean = how far they tip out of their layer. place = from [aside, along, out of the pile] to where that is in the box: the same
// is used for what lies in an open one and for what leans against the window. Returns parts
function loosePile(s, wide, deep, layers, lean, place) {
  const shape = fastenerShape(s),
    nail = shape === 'nail',
    bolt = boltThread(s),
    d = Math.max(2, Math.min(9, toNumber(s.d) || 4)),
    len = Math.max(3 * d, Math.min(Math.max(wide, deep) - 2.5 * d, toNumber(s.len) || 40)),
    head = headShape(shape).map(([p, r]) => [p * d, r * d]),
    broad = Math.max(...head.map((x) => x[1])),
    smooth = nail ? 0 : len * smoothPart(len, d, bolt),
    neck = Math.max(head.at(-1)[0], smooth),
    tip = len - d * (nail ? 1.1 : bolt ? 0.12 : 1.7),
    turns = nail ? 0 : Math.max(1, Math.min(10, Math.round((tip - neck) / (d * 0.5)))),
    step = (tip - neck) / (turns || 1),
    // from its top to its point: [how far along, half as wide]
    line = [
      [0, 0],
      ...head,
      ...(smooth
        ? [
            [head.at(-1)[0] + 0.1 * d, 0.37 * d],
            [neck, 0.37 * d],
          ]
        : []),
      ...Array.from({ length: turns }, (_, i) => [[neck + (i + 0.5) * step, 0.5 * d], [neck + (i + 1) * step, (bolt ? 0.43 : 0.34) * d]]).flat(), // prettier-ignore
      ...(nail ? [[tip, 0.5 * d]] : []),
      ...(bolt ? [[len, 0.36 * d]] : []),
      [len, 0],
    ],
    R = chance(11),
    found = Array.from({ length: layers }, () => []), // the corners of each layer, 0 = the uppermost
    drives = [],
    sides = 8,
    each = Math.max(5, Math.min(14, Math.round(((wide * deep) / (len * d)) * 0.8)));
  for (let n = 0; n < layers * each; n++) {
    const tilt = (R(2) - 1) * lean,
      level = Math.floor(n / each),
      screws = found[level],
      reach = (v) => (Math.abs(v) * Math.cos(tilt) * len) / 2 + broad;
    let a = R(Math.PI * 2);
    // turned until both ends have room
    for (let i = 0; i < 40 && (reach(Math.cos(a)) > wide / 2 || reach(Math.sin(a)) > deep / 2); i++) a += 0.16;
    const along = [Math.cos(a) * Math.cos(tilt), Math.sin(a) * Math.cos(tilt), Math.sin(tilt)],
      u = unit(cross(along, [0, 0, 1])),
      v = cross(along, u),
      free = (room, dir) => (R(2) - 1) * Math.max(0, room / 2 - reach(dir)),
      deepest = -broad - (Math.abs(along[2]) * len * (lean > 0.2 ? 0.25 : 0.5)) - level * d * 1.15 - R(d * 0.5),
      from = [free(wide, Math.cos(a)), free(deep, Math.sin(a)), deepest].map((c, i) => c - (along[i] * len) / 2),
      zero = place(0, 0, 0),
      way = (x) => place(...x).map((c, i) => c - zero[i]), // a direction
      ring = (p, r, turn) => from.map((c, i) => c + along[i] * p + r * (u[i] * Math.cos(turn) + v[i] * Math.sin(turn))); // prettier-ignore
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]],
        [np, nr] = unit([p[1] - q[1], q[0] - p[0], 0]),
        corner = (one, k) => {
          const turn = (k / sides) * Math.PI * 2;
          return [...place(...ring(...one, turn)), ...way(along.map((x, m) => x * np + nr * (u[m] * Math.cos(turn) + v[m] * Math.sin(turn)))), -1, 0]; // prettier-ignore
        };
      for (let k = 0; k < sides; k++) {
        const [e, f, g, h] = [corner(p, k), corner(p, k + 1), corner(q, k + 1), corner(q, k)];
        if (p[1]) screws.push(...e, ...f, ...g);
        if (q[1]) screws.push(...e, ...g, ...h);
      }
    }
    // the drive as a dark spot, more of it nobody sees at this size
    if (!level && !nail && (driveName(s) || shape !== 'hex') && !(isBolts(s) && !driveName(s)))
      for (let k = 0; k < 6; k++)
        for (const [r, n] of [
          [0, 0],
          [broad * 0.45, k],
          [broad * 0.45, k + 1],
        ])
          // prettier-ignore
          drives.push(...place(...ring(-0.08 * d, r, (n / 6) * Math.PI * 2)), ...way(along.map((x) => -x)), -1, 0);
  }
  // the farther down, the less light
  const colour = (light) => `#${METALS[metalOf(s)][0].map((c) => Math.round(Math.min(255, light * c)).toString(16).padStart(2, '0')).join('')}`; // prettier-ignore
  return [
    ...found.map((mesh, level) => ({ mesh, colour: colour(158 * 0.74 ** level), metal: 1, gloss: 0.55 })),
    ...(drives.length ? [{ mesh: drives, colour: '#1d1815', metal: 0, gloss: 0.1 }] : []),
  ];
}

// ---- what is printed on the front

// The outline of a head from its top down: [how far along, half as wide], in thicknesses of the screw. The same ones as in the close-up
const headShape = (shape) =>
  shape === 'nail'
    ? [[0, 1.05], [0.16, 1.05], [0.4, 0.5]]
    : shape === 'hex'
      ? [[0, 0.88], [0.06, 0.95], [0.77, 0.95], [0.78, 0.42]]
      : CLOSE_HEADS[shape][0].map(([wide, down]) => [down, wide]); // prettier-ignore
// one lying from x, y to the right, turned by a. len and d in px, bolt = see boltThread(): it ends flat
function drawFastener(g, x, y, a, len, d, shape, metal, light = 1, bolt = 0) {
  const head = headShape(shape),
    nail = shape === 'nail',
    core = nail ? 0.5 : bolt ? 0.43 : 0.38, // half as thick; what a screw is called by is its thread
    tone = (v) => `rgb(${METALS[metal][0].map((c) => Math.round(Math.min(255, v * c * light))).join()})`,
    shade = g.createLinearGradient(0, -d, 0, d),
    from = head.at(-1)[0] * d,
    tip = len - d * (nail ? 1.1 : bolt ? 0.12 : 1.7),
    at = [...head.map(([p, r]) => [p * d, r * d]), [tip, core * d], [len, bolt ? 0.34 * d : 0]];
  for (const [p, v] of [
    [0, 120],
    [0.3, 222],
    [0.45, 250],
    [0.7, 150],
    [1, 84],
  ])
    shade.addColorStop(p, tone(v));
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  at.forEach(([p, r], i) => g[i ? 'lineTo' : 'moveTo'](p, -r));
  at.toReversed().forEach(([p, r]) => g.lineTo(p, r));
  g.closePath();
  g.fillStyle = shade;
  g.fill();
  if (shape === 'hex') {
    // three of its six sides, the one in the middle facing the light
    for (const [from, to, v] of [
      [-0.95, -0.475, 150],
      [-0.475, 0.475, 232],
      [0.475, 0.95, 104],
    ]) {
      g.fillStyle = tone(v);
      g.fillRect(0.05 * d, from * d, 0.72 * d, (to - from) * d);
    }
  }
  // the shank is a round bar of its own, darker towards its edges
  const bar = g.createLinearGradient(0, -core * d, 0, core * d);
  for (const [p, v] of [[0, 96], [0.3, 205], [0.45, 246], [0.7, 150], [1, 70]]) bar.addColorStop(p, tone(v)); // prettier-ignore
  g.save();
  g.clip();
  g.fillStyle = bar;
  g.fillRect(from, -d / 2, len - from, d);
  g.restore();
  if (!nail) {
    // the thread: it stands out a little at both edges
    const step = d * (bolt || 0.5),
      wide = bolt ? step * 0.4 : d * 0.13,
      rise = bolt ? step / 2 : d * 0.1;
    g.lineWidth = Math.max(bolt ? 0.4 : 0.8, wide);
    for (
      let p = Math.max(from + (bolt ? step : d * 0.5), len * smoothPart(len, d, bolt));
      p < len - (bolt ? step * 0.7 : d * 0.4);
      p += Math.max(step, 1.2)
    ) {
      const r = (p < tip ? 0.5 : 0.5 * (1 - (p - tip) / (len - tip))) * d;
      for (const [off, v] of [
        [0, 78],
        [wide, 236],
      ]) {
        g.strokeStyle = tone(v);
        g.beginPath();
        g.moveTo(p + off - rise, -r); // right-handed, as in the close-up
        g.lineTo(p + off + rise, r);
        g.stroke();
      }
    }
  }
  g.restore();
}
// s = the box of screws, open = standing on end, with the strip of tape that says so. Returns a canvas
function boxFront(s, font, open) {
  const { w, h } = open ? boxOnEnd(boxSize(s)) : containerSize('box', boxSize(s)),
    W = open ? 700 : 1100,
    H = Math.round((W * h) / w),
    px = W / w,
    c = document.createElement('canvas'),
    g = c.getContext('2d'),
    shape = fastenerShape(s),
    [len, d] = [toNumber(s.len) || 40, toNumber(s.d) || 4],
    ink = '#1b1817',
    panel = (x, y, x1, y1, r) => (g.beginPath(), g.roundRect(x, y, x1 - x, y1 - y, r));
  c.width = W;
  c.height = H;
  g.fillStyle = boxPaper(s);
  g.fillRect(0, 0, W, H);
  // the window is a hole in the cardboard, so nothing of the picture is there
  const [x0, y0, x1, y1] = (open ? END_WINDOW : BOX_WINDOW).map((v, i) => v * (i % 2 ? H : W));
  g.strokeStyle = '#0005';
  g.lineWidth = 6;
  g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  g.clearRect(x0, y0, x1 - x0, y1 - y0);
  // the label: one of them from the side, its size, then what it is
  const [a, top, b, low] = (open ? [0.06, 0.05, 0.94, 0.53] : [0.05, 0.13, 0.605, 0.87]).map(
      (v, i) => v * (i % 2 ? H : W),
    ),
    m = (b - a) * 0.058,
    inner = b - a - 2 * m,
    high = low - top,
    text = (words, size, weight, y, x = a + m, room = inner) => {
      const set = (v) => (g.font = `${weight} ${v}px ${font}`);
      set(size);
      const long = g.measureText(words).width;
      if (long > room) set((size * room) / long);
      g.fillText(words, x, y);
    };
  panel(a, top, b, low, 10);
  g.fillStyle = '#fbfaf8';
  g.fill();
  const thick = Math.min(high * 0.13, Math.max(high * 0.055, (inner * d) / len));
  drawFastener(g, a + m, top + high * 0.19, 0, inner, thick, shape, metalOf(s), 1, boltThread(s));
  g.fillStyle = ink;
  const size = screwText(s).replace(/ mm$/, '');
  text(size || kindName(s), high * 0.34, 700, top + high * 0.63);
  const mark = high * 0.19,
    drive = driveName(s);
  if (drive) {
    g.save();
    g.translate(b - m - mark, top + high * 0.755);
    g.scale(mark / 24, mark / 24);
    g.fill(new Path2D(DRIVES[s.drive][1]), 'evenodd');
    g.restore();
  }
  // the head is seen in the drawing, so its name only stands there without a number, as both would get too small to read
  const count = perBox(s) ? piecesText(perBox(s)) : '',
    first =
      hardwareKind(s) === 'nails' && size
        ? kindName(s)
        : count
          ? ''
          : headName(s).replace(/\u00ad/g, '') || (size ? kindName(s) : '');
  if (first || count || drive) g.fillRect(a + m, top + high * 0.7, inner, 3);
  text(
    [first, count].filter(Boolean).join(' · '),
    high * 0.15,
    600,
    top + high * 0.9,
    a + m,
    inner - (drive ? mark * 1.25 : 0),
  );
  if (open) tapeOn(g, (x0 + x1) / 2, y0 + (y1 - y0) * 0.32, W * 0.52); // on the window, where it hides nothing that is written
  return c;
}
