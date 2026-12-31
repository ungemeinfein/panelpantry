// What wood looks like: surfaces and edges, painted by hand onto small canvases.

/* A piece in 3D.
   WebGL draws the textured board, a normal canvas adds shadow, red cuts and sizes on top, so text stays sharp.
   All drawings share one WebGL canvas. Without WebGL the board gets plain colours instead. */
// Does a word in the name start like one of these? "oak" finds "Oaks" but not "cloak"; with a ! the word must be exactly that.
const nameHas = (n, ...w) => {
  const name = n.toLowerCase();
  return w.some((x) => new RegExp(`(^|[^\\p{L}])${x.replace('!', '(?!\\p{L})')}`, 'u').test(name));
};
/* The look comes from the name, so nobody has to pick one: "Walnut panel" gets walnut, "Beech ply" gets layers.
   A name that doesn't clearly say what it is stays a plain, neutral board. */
const woodKind = (n) => {
  if (nameHas(n, 'mdf', 'hdf', 'fibreboard', 'fiberboard')) return 'mdf';
  if (nameHas(n, 'osb')) return 'osb';
  if (nameHas(n, '3-ply', '3 ply', 'three-', 'three ply', 'dreischicht')) return 'ply3';
  if (nameHas(n, 'ply!', 'plywood', 'multiplex', 'sperrholz')) return 'ply';
  if (nameHas(n, 'melamin')) return 'white';
  if (nameHas(n, 'chipboard', 'chip board', 'particle', 'spanplatte'))
    return nameHas(n, 'white', 'weiß') ? 'white' : 'chip';
  if (SPECIES.some(([words]) => nameHas(n, ...words)) || nameHas(n, 'solid wood', 'hardwood', 'timber', 'leimholz'))
    return 'solid';
  return nameHas(n, 'white', 'weiß') ? 'white' : 'plain';
};
// Grain: normally along the longer side; g=1 means across. Only for materials where it shows.
const showsGrain = (n) => ['ply', 'ply3', 'solid'].includes(woodKind(n));
const grainLength = (p) => {
  const a = toNumber(p.l),
    b = toNumber(p.w);
  return p.g ? Math.min(a, b) : Math.max(a, b);
};
// in words, for thin strips and small pieces where the drawing doesn't show it. Always the real size of the side;
// on an exact square both are the same, so there it is the side entered first (length) or second (width)
const isSquare = (p) => toNumber(p.l) === toNumber(p.w);
const grainSide = (p) =>
  isSquare(p)
    ? p.g
      ? tr('along the width')
      : tr('along the length')
    : tr`along the ${toNumber(grainLength(p))} mm side`;
// the same with a small arrow for squares, sloping like that side in the drawing
const grainHtml = (p) =>
  grainSide(p) + (isSquare(p) ? `<span class="along${p.g ? ' across' : ''}">${icon('along')}</span>` : '');
/* Species: colour, then how the grain is drawn.
   ring: distance between growth rings, late: how dark the late wood is, sharp: how suddenly a ring ends,
   pore: short dark pores (oak, ash, walnut), fleck: tiny flecks (beech), cloud: slow changes of colour, knot: knots per board */
const SPECIES = [
  [['walnut', 'walnuss', 'nuss'], { rgb: [112, 80, 57], ring: 1.5, late: 0.17, sharp: 2, pore: 0.2, cloud: 0.09 }],
  [['oak', 'eiche'], { rgb: [201, 164, 115], ring: 1.3, late: 0.13, sharp: 2, pore: 0.3, cloud: 0.06 }],
  [['ash!', 'esche'], { rgb: [222, 199, 160], ring: 1.6, late: 0.17, sharp: 2, pore: 0.24, cloud: 0.05 }],
  [['beech', 'buche'], { rgb: [217, 176, 137], ring: 2, late: 0.05, sharp: 1.5, fleck: 0.17, cloud: 0.05 }],
  [['larch', 'lärche', 'douglas'], { rgb: [207, 150, 100], ring: 1.3, late: 0.27, sharp: 3, cloud: 0.05, knot: 0.5 }],
  [
    ['spruce', 'pine', 'fichte', 'kiefer', '3-ply', '3 ply', 'three', 'dreischicht'],
    { rgb: [231, 203, 152], ring: 1.35, late: 0.17, sharp: 3, cloud: 0.04, knot: 0.6 },
  ],
  [['cherry', 'kirsch'], { rgb: [190, 126, 84], ring: 1.7, late: 0.1, sharp: 2, cloud: 0.09 }],
  [['mahogany', 'teak', 'cedar'], { rgb: [158, 96, 62], ring: 1.8, late: 0.11, sharp: 2, pore: 0.18, cloud: 0.09 }],
  [
    ['maple', 'ahorn', 'birch', 'birke', 'poplar'],
    { rgb: [231, 208, 170], ring: 2, late: 0.06, sharp: 2, cloud: 0.05 },
  ],
];
const speciesOf = (n) => (SPECIES.find(([words]) => nameHas(n, ...words)) || SPECIES[1])[1];
const BASE_COLOURS = {
  mdf: [188, 156, 120],
  osb: [211, 175, 125],
  white: [247, 246, 242],
  chip: [207, 183, 145],
  ply: [234, 214, 176],
  plain: [205, 194, 178],
};
const rgb = (c, k = 1, a = 1) => `rgba(${c.map((v) => Math.min(255, v * k) | 0)},${a})`;

// repeatable chance, so a piece looks the same every time
const chance =
  (s = 7) =>
  (a = 1) =>
    ((s = (s * 16807) % 2147483647) / 2147483647) * a;
const NOISE = Float32Array.from({ length: 65536 }, chance(11).bind(null, 1));
// smooth noise from -1 to 1, one bump per unit
function noise(x, y) {
  const xi = Math.floor(x),
    yi = Math.floor(y);
  let a = x - xi,
    b = y - yi;
  a = a * a * (3 - 2 * a);
  b = b * b * (3 - 2 * b);
  const r = (yi & 255) << 8,
    r2 = ((yi + 1) & 255) << 8,
    i = xi & 255,
    j = (xi + 1) & 255;
  const p = NOISE[r | i],
    q = NOISE[r2 | i];
  return (p + (NOISE[r | j] - p) * a + (q + (NOISE[r2 | j] - q) * a - p - (NOISE[r | j] - p) * a) * b) * 2 - 1;
}

/* Brightness of a board at one spot, as if it were sawn out of a log: x along the grain, y across, z down into it.
   The same rule gives the arches on the face, the lines on the long edge and the curved rings on the end. */
function sawn(o, seed, middle, depth, x, y, z, end) {
  let v = y - middle,
    hot = 0;
  if (o.knot && !end) {
    // the grain flows around a knot
    const kx = ((seed * 37.7) % 80) + 10,
      dx = (x - kx) / 2.2,
      dy = v - ((seed * 3.1) % 3) + 1.5,
      d = dx * dx + dy * dy;
    if (seed % 10 < o.knot * 10 && d < 60) {
      v += (dy * 1.5 * Math.exp(-d / 5)) / (0.35 + d);
      hot = Math.max(0, 1 - d / 0.62);
    }
  }
  const a = v + noise(x * 0.03, seed) * 1.3,
    b = depth + z + noise(x * 0.021, seed + 40) * 2.6 + (x - 50) * 0.035,
    r = Math.sqrt(a * a * 1.4 + b * b) / o.ring + noise(x * 0.05, y * 0.6 + seed) * 0.22,
    late = (r - Math.floor(r)) ** o.sharp * (0.75 + 0.5 * NOISE[(Math.floor(r) * 31 + seed * 7) & 65535]);
  let k = 1 + o.cloud * noise(x * 0.035, y * 0.35 + seed) - o.late * late;
  k += 0.025 * (end ? noise(y * 6, z * 6) : noise(x * 0.35, y * 7 + z * 7));
  if (o.pore)
    k -=
      o.pore * Math.max(0, (end ? noise(y * 5, z * 5 + 9) : noise(x * 0.55, (y + z) * 5.5 + 9)) - 0.38) * (1.3 - late);
  if (o.fleck) k -= o.fleck * Math.max(0, (end ? noise(y * 4, z * 5) : noise(x * 1.1, (y + z) * 5 + 5)) - 0.5);
  return k * (1 - 0.5 * hot);
}

const tiles = {}; // painted once per look
/* The picture for one face. top: a square for 100 × 100 units, of which a piece shows its share (100 units are its longer side).
   long, end: w × h units, long along the grain, end across it. */
function paintTexture(m, t, face, w, h) {
  const K = woodKind(m),
    top = face === 'top',
    o = K === 'solid' || K === 'ply3' ? speciesOf(m) : null,
    b = o ? o.rgb : BASE_COLOURS[K];
  if (!top) {
    w = Math.ceil(w / 10) * 10; // a few edges serve all sizes
    h = Math.max(1, Math.round(h * 2) / 2);
  }
  const key = [K, b, face, ...(top ? [] : [K === 'ply' ? t : 0, w, h])].join();
  if (tiles[key]) return tiles[key];
  // Edges come in many sizes, so old ones make room. The surfaces stay: one per material, and slower to paint.
  if (Object.keys(tiles).length > 60)
    for (const k in tiles) {
      if (tiles[k].top) continue;
      if (webgl) {
        webgl.gl.deleteTexture(webgl.tx.get(tiles[k]) || null);
        webgl.tx.delete(tiles[k]);
      }
      delete tiles[k];
    }
  if (top) w = h = 100;
  const c = document.createElement('canvas');
  c.width = top ? 512 : 1024;
  c.height = top ? 512 : 64;
  if (K === 'white' || K === 'plain') if (top) c.width = c.height = 4;
  const g = c.getContext('2d'),
    R = chance();
  g.fillStyle = rgb(b);
  g.fillRect(0, 0, c.width, c.height);
  // colours every pixel: f gives the brightness at a spot, or the brightness and a colour
  const each = (f, y0 = 0, H = h, c0 = b) => {
    const W = c.width,
      p0 = Math.round((y0 / h) * c.height),
      n = Math.round(((y0 + H) / h) * c.height) - p0,
      d = g.createImageData(W, n),
      q = d.data;
    for (let j = 0, i = 0; j < n; j++)
      for (let x = 0; x < W; x++, i += 4) {
        const k = f(((x + 0.5) / W) * w, y0 + ((j + 0.5) / n) * H),
          e = k > 1 ? 1 : k; // darker wood is also a little redder
        q[i] = c0[0] * k;
        q[i + 1] = c0[1] * k * (0.94 + 0.06 * e);
        q[i + 2] = c0[2] * k * (0.84 + 0.16 * e);
        q[i + 3] = 255;
      }
    g.putImageData(d, 0, p0);
  };
  // boards glued side by side, each from another log
  const boards = (wide, spread, joint) => {
    const list = [];
    for (let y = 0, i = 0; y < 100; i++) {
      const W = wide * (0.8 + R(0.4));
      list.push({
        y,
        end: y + W,
        seed: i * 13 + 5,
        middle: y + R(W),
        depth: 0.8 + R(R() < 0.4 ? 2 : 9),
        tone: 1 - spread + R(2 * spread),
      });
      y += W;
    }
    let at = list[0];
    return (x, y, z, end) => {
      if (y < at.y || y >= at.end) at = list.find((l) => y < l.end) || list[list.length - 1];
      const k = at.tone * sawn(o, at.seed, at.middle, at.depth, x, y, z, end);
      return y - at.y < joint && at !== list[0] ? k * 0.8 : k;
    };
  };
  if (o) {
    const board = K === 'ply3' ? boards(12, 0.035, 0.16) : boards(7, 0.075, 0.12);
    if (top) each((x, y) => board(x, y, 0));
    else if (K === 'solid') each(face === 'end' ? (x, y) => 0.93 * board(20, x, y, 1) : (x, y) => board(x, 0.5, y));
    else
      for (const [i, y0, H] of [
        [0, 0, 0.29],
        [1, 0.29, 0.42],
        [2, 0.71, 0.29],
      ]) {
        const across = (i === 1) !== (face === 'end');
        each(
          across ? (x, y) => 0.8 * board(20, x, y + i * 5, 1) : (x, y) => 1.02 * board(x, 0.5 + i, y),
          y0 * h,
          H * h,
        );
        if (i) {
          g.fillStyle = rgb(b, 0.45, 0.75);
          g.fillRect(0, y0 * 64 - 1.5, c.width, 3);
        }
      }
  }
  if (K === 'ply') {
    // peeled off the log in one long sheet: broad, soft flames instead of boards
    if (top)
      each((x, y) => {
        const f = noise(x * 0.022, y * 0.075) * 3.2 + noise(x * 0.05, y * 0.24 + 7) * 0.7 + y * 0.03,
          r = f * 2.1 - Math.floor(f * 2.1);
        return (
          1.01 +
          0.03 * noise(x * 0.03, y * 0.1 + 50) -
          0.075 * r * r * r -
          0.025 * noise(x * 0.3, y * 6) -
          0.1 * Math.max(0, noise(x * 0.5, y * 5 + 30) - 0.6)
        );
      });
    else {
      let n = Math.max(3, Math.round(t / 2));
      n += n % 2 ? 0 : 1;
      for (let i = 0; i < n; i++) {
        const dark = (i % 2 === 1) !== (face === 'end');
        each(
          dark ? (x, y) => 0.66 + 0.09 * noise(x * 3, y * 4) : (x, y) => 1 + 0.03 * noise(x * 0.3, y * 6 + i),
          (i * h) / n,
          h / n,
        );
      }
    }
  }
  if (K === 'mdf') {
    if (top)
      each(
        (x, y) => 1 + 0.014 * noise(x * 0.12, y * 0.12) + 0.022 * noise(x * 2.4, y * 2.4) + 0.02 * noise(x * 5, y * 5),
      );
    // pressed harder towards both faces
    else each((x, y) => 0.98 - 0.2 * Math.abs((y / h) * 2 - 1) ** 3 + 0.035 * noise(x * 2.5, (y / h) * 9));
  }
  // Chips and strands: painted on a quarter that joins up with itself, then used four times
  const quarter = (draw, n) => {
    const S = c.width / 2;
    for (let i = 0; i < n; i++) {
      const x = R(S),
        y = R(S),
        paint = draw(),
        near = 30;
      for (const u of x < near ? [x, x + S] : x > S - near ? [x, x - S] : [x])
        for (const v of y < near ? [y, y + S] : y > S - near ? [y, y - S] : [y]) paint(u, v);
    }
    for (const [x, y] of [
      [S, 0],
      [0, S],
      [S, S],
    ])
      g.drawImage(c, 0, 0, S, S, x, y, S, S);
  };
  const chips = (y0, H, long, high, n, lo, hi) => {
    const sx = c.width / w,
      sy = c.height / h;
    for (let i = 0; i < n; i++) {
      const l = long * (0.35 + R()) * sx,
        d = high * (0.35 + R()) * sy,
        x = R(c.width),
        y = (y0 + R(H)) * sy,
        a = R(0.5) - 0.25;
      g.fillStyle = rgb(BASE_COLOURS.chip, lo + R(hi - lo), 0.55);
      g.beginPath();
      g.ellipse(x, y, l / 2, d / 2, a, 0, 7);
      g.fill();
    }
  };
  if (K === 'chip' && top)
    quarter(() => {
      const l = 1 + R(3.4),
        d = 0.7 + R(1.6),
        shade = rgb(b, 0.8 + R(0.33), 0.6);
      return (x, y) => {
        g.fillStyle = shade;
        g.fillRect(x, y, l, d);
      };
    }, 7000);
  if (!top && (K === 'chip' || K === 'white')) {
    g.fillStyle = rgb(BASE_COLOURS.chip, 0.9);
    g.fillRect(0, 0, c.width, c.height);
    chips(h * 0.2, h * 0.6, 1.7, h * 0.13, w * 26, 0.55, 1.15); // coarse in the middle
    chips(0, h * 0.2, 0.6, h * 0.05, w * 22, 0.82, 1.1); // fine near the faces
    chips(h * 0.8, h * 0.2, 0.6, h * 0.05, w * 22, 0.82, 1.1);
    if (K === 'white') {
      g.fillStyle = rgb(b);
      g.fillRect(0, 0, c.width, 6);
      g.fillRect(0, 58, c.width, 6);
    }
  }
  if (K === 'osb') {
    if (top) {
      // long thin strands, mostly lying along the sheet, each with its own shade and a few fibres
      const u = c.width / w;
      quarter(() => {
        const l = (2.5 + R(4.5)) * u,
          d = (0.4 + R(1)) * u,
          k = 0.88 + R(0.22) - (R() < 0.06 ? 0.25 : 0),
          c0 = [b[0], b[1] * (0.93 + R(0.08)), b[2] * (0.88 + R(0.2))], // some redder, some paler
          a = (R() + R() + R() - 1.5) * 1.5,
          [cut, cut2, fibre, light] = [R(d), R(d), R(d * 0.8), 0.88 + R(0.2)];
        return (x, y) => {
          g.save();
          g.translate(x, y);
          g.rotate(a);
          g.fillStyle = rgb(b, 0.55, 0.28);
          g.fillRect(-l / 2, -d / 2 + 0.8, l + 0.8, d);
          g.fillStyle = rgb(c0, k);
          g.beginPath();
          g.moveTo(-l / 2, -d / 2);
          g.lineTo(l / 2 - cut, -d / 2);
          g.lineTo(l / 2, d / 2);
          g.lineTo(-l / 2 + cut2, d / 2);
          g.fill();
          g.fillStyle = rgb(c0, k * light, 0.6);
          g.fillRect(-l / 2 + d * 0.5, -d / 2 + fibre, l - d, 0.8);
          g.restore();
        };
      }, 1300);
    } else {
      g.fillStyle = rgb(b, 0.72);
      g.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < w * 14; i++) {
        g.fillStyle = rgb(b, R() < 0.12 ? 0.45 : 0.72 + R(0.36));
        g.fillRect(R(c.width) - 30, R(64), 15 + R(70), 2 + R(5));
      }
    }
  }
  return (tiles[key] = { c, avg: rgb(top || K !== 'white' ? b : BASE_COLOURS.chip), w, h, top });
}
