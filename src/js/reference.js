// The size reference: something everybody knows the size of, lying on the small drawings in lists. Every one of those drawings fills
// its space, so a strip and a full sheet look equally big; a banana on top, always in its real size, says which is which.
// Bigger drawings have sizes written on them and do without. Which thing it is can be chosen in App settings (state.ref).
// To add one: an entry in REFERENCES. To take it all out again: remove this file, its name in build.mjs, its page and row in settings.js,
// and the lines with "thing" in drawing.js.

// A colour at t, from stops [t, red, green, blue]
const shadeAt = (stops, t) => {
  const i = Math.max(
      1,
      stops.findIndex(([u]) => u >= t),
    ),
    [a, b] = [stops[i - 1], stops[i]],
    f = (t - a[0]) / (b[0] - a[0] || 1);
  return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * f);
};
// A radius at t, from stops [t, radius]
const widthAt = (stops, t) => {
  const i = Math.max(
    1,
    stops.findIndex(([u]) => u >= t),
  );
  return stops[i - 1][1] + ((stops[i][1] - stops[i - 1][1]) * (t - stops[i - 1][0])) / (stops[i][0] - stops[i - 1][0]);
};

// Everything in mm. u runs along the thing and v across it, both from its middle; up is the height above what it lies on.
// Two kinds of parts, painted in this order:
// - round: line(t) gives u, v, the direction across it (du, dv), its height and its radius, with t from 0 to 1; colour(t)
// - flat: a rim of points with a lower and an upper height, and one colour
const REFERENCES = {
  banana: {
    name: tr('Banana'),
    long: 180,
    wide: 62,
    high: 36,
    parts: [
      {
        line: (t) => {
          const bend = 98,
            a = (t * 2 - 1) * 0.99,
            body = t < 0.86 ? Math.sqrt(Math.max(0, 1 - Math.abs(t / 0.43 - 1) ** 2.6)) : 0;
          return [
            bend * Math.sin(a),
            bend * 0.77 - bend * Math.cos(a),
            Math.sin(a),
            -Math.cos(a),
            18,
            Math.max(t < 0.43 ? 3.5 : 4.2, 18 * body),
          ];
        },
        edges: 5, // softly
        // dark at the tip, greenish towards the stem, brown where it was cut
        colour: (t) =>
          shadeAt(
            [
              [0, 62, 44, 26],
              [0.035, 92, 66, 30],
              [0.08, 226, 184, 54],
              [0.2, 255, 216, 58],
              [0.72, 255, 216, 58],
              [0.86, 206, 188, 74],
              [0.96, 156, 138, 66],
              [1, 88, 66, 38],
            ],
            t,
          ),
      },
    ],
  },
  bat: {
    name: tr('Ping-pong bat'),
    long: 260,
    wide: 150,
    high: 24,
    parts: (() => {
      const blade = (cut, r) => {
        const rim = [];
        for (let i = 0; i <= 40; i++) {
          const a = cut + ((2 * Math.PI - 2 * cut) * i) / 40;
          rim.push([-52 + (r + 3) * Math.cos(a), r * Math.sin(a)]);
        }
        return rim;
      };
      return [
        { rim: [...blade(0.62, 75), [34, -15], [34, 15]], from: 8, to: 14, colour: [222, 184, 128] },
        { rim: blade(0.52, 74), from: 14, to: 18, colour: [206, 34, 32] },
        {
          line: (t) => [28 + 102 * t, 0, 0, -1, 12, 11.5 + 3 * t * t],
          colour: (t) => (t > 0.04 && Math.abs(t - 0.5) > 0.06 ? [120, 74, 42] : [232, 206, 160]),
        },
      ];
    })(),
  },
  bottle: {
    name: tr('Beer bottle'),
    long: 260,
    wide: 68,
    high: 68,
    parts: [
      {
        line: (t) => [
          260 * (t - 0.5),
          0,
          0,
          -1,
          34,
          widthAt(
            [
              [0, 31],
              [0.02, 34],
              [0.56, 34],
              [0.62, 31],
              [0.72, 18],
              [0.8, 14.5],
              [0.93, 13],
              [0.94, 15],
              [1, 14.5],
            ],
            t,
          ),
        ],
        shiny: 1,
        colour: (t) =>
          t > 0.94
            ? [226, 190, 92]
            : (t > 0.14 && t < 0.48) || (t > 0.78 && t < 0.88)
              ? [240, 232, 208]
              : [112, 58, 22],
      },
    ],
  },
  hammer: {
    name: tr('Hammer'),
    long: 300,
    wide: 112,
    high: 30,
    parts: [
      {
        line: (t) => [
          -136 + 286 * t,
          0,
          0,
          -1,
          15,
          widthAt(
            [
              [0, 9],
              [0.3, 9],
              [0.75, 13.5],
              [1, 12],
            ],
            t,
          ),
        ],
        colour: (t) => (t > 0.93 ? [150, 30, 26] : [150, 92, 48]),
      },
      {
        line: (t) => [
          -124,
          56 - 112 * t,
          -1,
          0,
          15,
          widthAt(
            [
              [0, 5],
              [0.34, 17],
              [0.62, 17],
              [0.68, 14],
              [0.8, 14],
              [0.82, 17],
              [1, 17],
            ],
            t,
          ),
        ],
        around: 8,
        shiny: 1,
        colour: (t) => (t > 0.98 ? [196, 200, 206] : [92, 97, 106]),
      },
    ],
  },
};
const referenceKey = () => (Object.hasOwn(REFERENCES, state.ref || '') ? state.ref : 'banana'),
  reference = (key = referenceKey()) => REFERENCES[key];

// Where it lies on a piece: in the middle, where neither the three dots nor the count are in its way, or on a free spot where the middle
// is reserved. Along the piece, a little askew where that fits. Where it would hide most of the wood it lies in front of the piece.
function referenceSpot(L, W, held, key) {
  const { long, wide, high, parts } = reference(key),
    askew = W > wide * 3.2 && L > long * 1.45 ? 0.3 : 0,
    c = Math.cos(askew),
    s = Math.sin(askew),
    halfL = (long * c + wide * s) / 2,
    halfW = (long * s + wide * c) / 2;
  if (Math.min(long, L) * Math.min(wide, W) > L * W * 0.4)
    return { x: L / 2, y: -halfW - 14 - high * 0.6, askew: 0, halfL, halfW, high, long, parts, beside: 1 };
  const gap = Math.min(L, W) * 0.2,
    near = (size, half) => Math.min(size / 2, half + gap),
    [x, y] = [near(L, halfL), near(W, halfW)],
    spots = [
      [L / 2, W / 2],
      [L * 0.7, W / 2],
      [L * 0.3, W / 2],
      [L - x, y],
      [L - x, W - y],
      [L / 2, y],
      [L / 2, W - y],
      [x, W - y],
      [x, y],
    ],
    free = ([u, v]) =>
      !held.some(([a, b, l, w]) => a < u + halfL && a + l > u - halfL && b < v + halfW && b + w > v - halfW),
    [u, v] = spots.find(free) || spots[0];
  return { x: u, y: v, askew, halfL, halfW, high, long, parts };
}
// put: where a point lands on the screen, x and y in mm on the piece and up above what the thing lies on.
// wood: the corners of the piece's upper side on the screen, or nothing when the thing lies in front of it
function paintReference(g, { x, y, askew, long, parts }, put, wood) {
  const c = Math.cos(askew),
    s = Math.sin(askew),
    on = (u, v, up) => put(x + u * c - v * s, y + u * s + v * c, up),
    path = (points) => {
      g.beginPath();
      for (const [a, b] of points) g.lineTo(a, b);
      g.closePath();
    },
    towardsUs = (q) =>
      q.reduce((n, v, i) => n + v[0] * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * v[1], 0) > 0,
    // how much light a side gets that faces du, dv, up: from above, a little from the front left
    lightOn = (du, dv, up) => Math.max(0, up * 0.86 - (du * s + dv * c) * 0.42 - (du * c - dv * s) * 0.28),
    [a, b] = [on(-long / 2, 0, 0), on(long / 2, 0, 0)],
    size = Math.hypot(a[0] - b[0], a[1] - b[1]), // in pixels
    faces = [],
    feet = []; // what touches the ground, for the shadow
  const face = (q, light, colour, shiny) => {
    if (!towardsUs(q)) return;
    const shine = Math.max(0, light - 0.86) * (shiny ? 3.4 : 1.6);
    // in the shade colours turn a little warmer, not grey
    faces.push([
      q,
      `rgb(${colour.map((n, i) => Math.round(Math.min(255, n * (0.5 + [0.52, 0.56, 0.5][i] * light - [0, 0.05, 0][i]) + (255 - n) * shine)))})`,
    ]);
  };
  for (const part of parts) {
    if (part.rim) {
      const { rim, from, to, colour } = part;
      rim.forEach(([u, v], i) => {
        const [u2, v2] = rim[(i + 1) % rim.length],
          far = Math.hypot(u2 - u, v2 - v) || 1;
        face(
          [on(u, v, to), on(u, v, from), on(u2, v2, from), on(u2, v2, to)].reverse(),
          lightOn((v2 - v) / far, (u - u2) / far, 0),
          colour,
        );
      });
      face(rim.map(([u, v]) => on(u, v, to)).reverse(), 0.86, colour);
      feet.push(rim.map(([u, v]) => on(u, v, 0)));
      continue;
    }
    const along = size < 14 ? 12 : size < 40 ? 28 : 56,
      around = part.around || (size < 14 ? 8 : size < 40 ? 18 : 32),
      rows = [];
    for (let i = 0; i <= along; i++) {
      const [u, v, du, dv, up, r] = part.line(i / along),
        ring = [];
      for (let k = 0; k <= around; k++) {
        const w = ((k + (part.around ? 0.5 : 0)) / around) * 2 * Math.PI,
          out = Math.cos(w),
          high = Math.sin(w),
          edge = r * (part.edges ? 1 + 0.035 * Math.cos(part.edges * w) : 1);
        ring.push([on(u + du * edge * out, v + dv * edge * out, up + edge * high), lightOn(du * out, dv * out, high)]);
      }
      rows.push({ ring, sides: [1, -1].map((m) => on(u + m * du * r, v + m * dv * r, 0)) });
    }
    for (let i = 0; i < along; i++)
      for (let k = 0; k < around; k++) {
        const q = [rows[i].ring[k], rows[i].ring[k + 1], rows[i + 1].ring[k + 1], rows[i + 1].ring[k]];
        face(q.map((e) => e[0]), q.reduce((n, e) => n + e[1], 0) / 4, part.colour((i + 0.5) / along), part.shiny); // prettier-ignore
      }
    // both ends
    const end = (row) => row.ring.slice(0, -1).map((e) => e[0]),
      [first, last] = [end(rows[0]), end(rows[along])];
    face(first.reverse(), 0.5, part.colour(0));
    face(last, 0.5, part.colour(1));
    feet.push([...rows.map((r) => r.sides[0]), ...rows.map((r) => r.sides[1]).reverse()]);
  }
  g.save();
  // the shadow falls on the wood only: a dark, narrow one where it touches, and a wide, soft one around that
  g.save();
  if (wood) {
    path(wood);
    g.clip();
  }
  const FAR = 4000,
    px = g.getTransform().a; // shadows are measured in real pixels
  g.fillStyle = '#000';
  for (const [dark, blur, dx, dy] of [
    [0.62, 0.1, 0.05, 0.075],
    [0.55, 0.03, 0.01, 0.02],
  ]) {
    g.shadowColor = `rgba(38,18,6,${dark})`;
    g.shadowBlur = Math.max(1, size * blur) * px;
    g.shadowOffsetX = (FAR + size * dx) * px;
    g.shadowOffsetY = Math.max(0.5, size * dy) * px;
    for (const foot of feet) {
      path(foot.map(([a, b]) => [a - FAR, b]));
      g.fill();
    }
  }
  g.restore();
  g.lineJoin = 'round';
  g.lineWidth = 0.35; // closes the hairlines between the faces
  for (const [q, colour] of faces) {
    path(q);
    g.fillStyle = g.strokeStyle = colour;
    g.fill();
    g.stroke();
  }
  g.restore();
}
