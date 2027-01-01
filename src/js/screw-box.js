// A cardboard box of screws or nails, in the same room as buckets and tins (paint-scene.js): on its page, where a finger turns it, and as
// a small still picture on its card. Only these have one: a made-up hinge or handle would look different from his.
//
// The box is built like those in the DIY shop: a printed front with a white label and a window in which the screws are seen. No maker's name
// or logo is on it. Spax is green, as everybody knows it from the shelf, all others are plain cardboard. Three sizes, see boxSize().

const BOX_BROWN = '#b3895c',
  BOX_GREEN = '#1c7447',
  BOX_WINDOW = [0.645, 0.13, 0.95, 0.87]; // left, top, right, bottom as shares of the front
const boxPaper = (s) => (/\bspax\b/i.test(s.name || '') ? BOX_GREEN : BOX_BROWN);
// all that changes how it looks, for the small pictures
const boxLook = (s) =>
  JSON.stringify({ k: 'box', kind: hardwareKind(s), name: `${boxPaper(s) === BOX_GREEN ? 'Spax ' : ''}${METALS[metalOf(s)][1]}`, len: s.len, d: s.d, per: perBox(s), head: s.head, drive: s.drive }); // prettier-ignore

// A box with edges that are a little round, as light catches them. print = where on the front the picture is: 1 = all of it
function boxMesh(w, h, d, round, print) {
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
    const [us, vs] = [steps(u), steps(v)];
    for (let i = 1; i < 6; i++)
      for (let j = 1; j < 6; j++) {
        const [p, q, r, s] = [corner(us[i - 1], vs[j - 1]), corner(us[i], vs[j - 1]), corner(us[i], vs[j]), corner(us[i - 1], vs[j])]; // prettier-ignore
        out.push(...p, ...q, ...r, ...p, ...r, ...s);
      }
  }
  return out;
}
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
function boxParts(size, open) {
  const { w, d, h } = containerSize('box', size),
    body = (mesh, more) => ({ mesh, colour: BOX_BROWN, paper: 1, metal: 0, gloss: 0.18, ...more }),
    parts = [body(boxMesh(w, h, d, 1.1, 1), { card: [0, h] })];
  if (!open) {
    // the lid is one more layer that is tucked in at the front
    return [...parts, body(boxMesh(w - 1.5, 1.2, d - 1.2, 0.5).map((v, i) => (i % 8 === 1 ? v + h - 0.5 : v)))];
  }
  // Open: the lid stands up behind, with the flap that is tucked in bent forward, and the screws lie up to the edge. They are the same
  // ones as in the window
  const [x0, y0, x1, y1] = BOX_WINDOW,
    lid = d * 0.94,
    lean = -Math.PI / 2 - 0.28,
    edge = -d / 2 + 0.8,
    flat = boxMesh(w - 2, 1.2, lid, 0.5).map((v, i) => (i % 8 === 1 ? v + h : i % 8 === 2 ? v + edge + lid / 2 : v)),
    flap = tipped(
      boxMesh(w - 8, 1.2, d * 0.22, 0.5).map((v, i) =>
        i % 8 === 1 ? v + h : i % 8 === 2 ? v + edge + lid + d * 0.11 : v,
      ),
      0.9,
      [h, edge + lid],
    ),
    // three by two pieces of the window below the tape, each the mirror of the one beside it, so that none is stretched and no seam shows
    lower = 1 - (y0 + (y1 - y0) * 0.38),
    corner = (i, j) => [(i / 3 - 0.5) * (w - 4.8), h + 0.35, (j / 2 - 0.5) * (d - 4.8), 0, 1, 0, i % 2 ? x1 - 0.01 : x0 + 0.01, j % 2 ? 1 - y1 + 0.01 : lower], // prettier-ignore
    two = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]], // prettier-ignore
    top = [0, 1, 2].flatMap((i) => [0, 1].flatMap((j) => two.flatMap(([a, b]) => corner(i + a, j + b))));
  return [
    ...parts,
    body(top, { card: [0, 1] }),
    body(tipped(flat, lean, [h, edge])),
    body(tipped(flap, lean, [h, edge])),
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
// one lying from x, y to the right, turned by a. len and d in px
function drawFastener(g, x, y, a, len, d, shape, metal, light = 1) {
  const head = headShape(shape),
    nail = shape === 'nail',
    core = nail ? 0.5 : 0.38, // half as thick; what a screw is called by is its thread
    tone = (v) => `rgb(${METALS[metal][0].map((c) => Math.round(Math.min(255, v * c * light))).join()})`,
    shade = g.createLinearGradient(0, -d, 0, d),
    from = head.at(-1)[0] * d,
    tip = len - d * (nail ? 1.1 : 1.7),
    at = [...head.map(([p, r]) => [p * d, r * d]), [tip, core * d], [len, 0]];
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
    g.lineWidth = Math.max(0.8, d * 0.13);
    for (let p = from + d * 0.5; p < len - d * 0.4; p += d * 0.5) {
      const r = (p < tip ? 0.5 : 0.5 * (1 - (p - tip) / (len - tip))) * d;
      for (const [off, v] of [
        [0, 78],
        [d * 0.13, 236],
      ]) {
        g.strokeStyle = tone(v);
        g.beginPath();
        g.moveTo(p + off - d * 0.1, -r); // right-handed, as in the close-up
        g.lineTo(p + off + d * 0.1, r);
        g.stroke();
      }
    }
  }
  g.restore();
}
// s = the box of screws, open = with the strip of tape that says so. Returns a canvas
function boxFront(s, font, open) {
  const { w, h } = containerSize('box', boxSize(s)),
    W = 1100,
    H = Math.round((W * h) / w),
    px = W / w,
    c = document.createElement('canvas'),
    g = c.getContext('2d'),
    shape = hardwareKind(s) === 'nails' ? 'nail' : headName(s) ? s.head : 'sunk',
    [len, d] = [toNumber(s.len) || 40, toNumber(s.d) || 4],
    ink = '#1b1817',
    panel = (x, y, x1, y1, r) => (g.beginPath(), g.roundRect(x, y, x1 - x, y1 - y, r));
  c.width = W;
  c.height = H;
  g.fillStyle = boxPaper(s);
  g.fillRect(0, 0, W, H);
  // the window, with as many as fit, lying as they fell
  const [x0, y0, x1, y1] = BOX_WINDOW.map((v, i) => v * (i % 2 ? H : W)),
    R = chance(7);
  g.save();
  panel(x0, y0, x1, y1, 14);
  g.fillStyle = '#26211e';
  g.fill();
  g.clip();
  const [l, t] = [Math.min(len * px, W * 0.5), Math.max(d * px, W * 0.02)],
    many = Math.min(260, Math.round((((x1 - x0) * (y1 - y0)) / (l * t)) * 4.5));
  for (let i = 0; i < many; i++) {
    const a = (R(2) > 1 ? Math.PI : 0) + (R(2) - 1) * 0.75,
      [mx, my] = [x0 + R(x1 - x0), y0 + R(y1 - y0)];
    drawFastener(
      g,
      mx - (Math.cos(a) * l) / 2,
      my - (Math.sin(a) * l) / 2,
      a,
      l,
      t,
      shape,
      metalOf(s),
      0.42 + (0.6 * i) / many,
    );
  }
  // the film over it
  const film = g.createLinearGradient(x0, y0, x1, y1);
  for (const [p, v] of [
    [0, 0.24],
    [0.36, 0.05],
    [0.37, 0],
    [1, 0.05],
  ])
    film.addColorStop(p, `rgba(255,255,255,${v})`);
  g.fillStyle = film;
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.restore();
  g.strokeStyle = '#0005';
  g.lineWidth = 4;
  panel(x0, y0, x1, y1, 14);
  g.stroke();
  // the label: one of them from the side, its size, then what it is
  const [a, top, b, low] = [W * 0.05, H * 0.13, W * 0.605, H * 0.87],
    m = W * 0.032,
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
  drawFastener(g, a + m, top + high * 0.19, 0, inner, thick, shape, metalOf(s));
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
  if (open) tapeOn(g, (x0 + x1) / 2, y0 + (y1 - y0) * 0.2, (x1 - x0) * 0.98); // on the window, where it hides nothing that is written
  return c;
}
