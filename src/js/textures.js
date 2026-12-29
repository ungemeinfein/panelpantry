// What wood looks like: surfaces and edges, painted by hand onto small canvases.

/* A piece in 3D.
   WebGL draws the textured board, a normal canvas adds shadow, red cuts and sizes on top, so text stays sharp.
   All drawings share one WebGL canvas. Without WebGL the board gets plain colours instead. */
const nameHas = (n, ...w) => w.some((x) => n.toLowerCase().includes(x));
// guessed from the name, so own materials get a fitting look too; unknown ones stay plain
const woodKind = (n) =>
  nameHas(n, 'mdf', 'hdf', 'fibre')
    ? 'mdf'
    : nameHas(n, 'osb')
      ? 'osb'
      : nameHas(n, 'white', 'melamin')
        ? 'white'
        : nameHas(n, 'chip', 'particle', 'spanplatte')
          ? 'chip'
          : nameHas(n, '3-ply', '3 ply', 'three', 'dreischicht')
            ? 'ply3'
            : nameHas(n, 'ply', 'multiplex', 'sperrholz')
              ? 'ply'
              : nameHas(
                    n,
                    'oak',
                    'beech',
                    'ash',
                    'pine',
                    'spruce',
                    'larch',
                    'walnut',
                    'maple',
                    'solid',
                    'panel',
                    'teak',
                    'cherry',
                    'birch',
                    'mahogany',
                    'douglas',
                    'cedar',
                    'poplar',
                    'timber',
                    'eiche',
                    'esche',
                    'ahorn',
                    'kirsch',
                    'birke',
                    'lärche',
                    'buche',
                    'kiefer',
                    'fichte',
                    'lärche',
                    'nuss',
                    'leimholz',
                  )
                ? 'solid'
                : 'plain';
// Grain: normally along the longer side; g=1 means across. Only for materials where it shows.
const showsGrain = (n) => ['ply', 'ply3', 'solid'].includes(woodKind(n));
const grainLength = (p) => {
  const a = toNumber(p.l),
    b = toNumber(p.w);
  return p.g ? Math.min(a, b) : Math.max(a, b);
};
const woodTone = (n) =>
  nameHas(n, 'walnut', 'nuss')
    ? [104, 72, 48]
    : nameHas(n, 'spruce', 'pine', 'maple', 'fichte', 'kiefer', '3-ply')
      ? [228, 196, 138]
      : nameHas(n, 'beech', 'buche')
        ? [217, 170, 124]
        : nameHas(n, 'larch', 'lärche')
          ? [206, 142, 88]
          : [199, 157, 98];
const BASE_COLOURS = {
  mdf: [190, 155, 115],
  osb: [210, 168, 102],
  white: [247, 246, 242],
  chip: [206, 178, 134],
  ply: [235, 214, 172],
  plain: [205, 194, 178],
};
const rgb = (c, k = 1, a = 1) => `rgba(${c.map((v) => Math.min(255, v * k) | 0)},${a})`;
const textures = {}; // painted once per look
function paintTexture(m, t, face, w, h) {
  // face: top, long or end; w and h in units where 100 is about the length of the board
  const K = woodKind(m),
    b = BASE_COLOURS[K] || woodTone(m),
    key = [K, b, face, K === 'ply' ? t : 0, Math.round(w / 8), Math.round(h / (face === 'top' ? 8 : 1))].join();
  if (textures[key]) return textures[key];
  if (Object.keys(textures).length > 40) {
    for (const k in textures) delete textures[k];
    if (webgl) {
      webgl.tx.forEach((x) => webgl.gl.deleteTexture(x));
      webgl.tx.clear();
    }
  }
  const c = document.createElement('canvas'),
    top = face === 'top',
    end = face === 'end';
  c.width = 512;
  c.height = top ? 512 : 128;
  const g = c.getContext('2d');
  let s = 7;
  const R = (a = 1) => {
    s = (s * 16807) % 2147483647;
    return (s / 2147483647) * a;
  };
  g.scale(c.width / w, c.height / h);
  g.fillStyle = rgb(b);
  g.fillRect(0, 0, w, h);
  const specks = (n, l, d, y0, y1, lo, hi) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = rgb(b, lo + R(hi - lo), 0.75);
      g.fillRect(R(w) - l / 2, y0 + R(y1 - y0), l * (0.4 + R()), d * (0.4 + R()));
    }
  };
  const grain = (y, H, c0, n, a) => {
    for (let i = 0; i < n; i++) {
      const q = y + R(H),
        z = R(0.9) - 0.45;
      g.strokeStyle = rgb(c0, 0.68, a * (0.4 + R()));
      g.lineWidth = 0.12 + R(0.22);
      g.beginPath();
      g.moveTo(0, q);
      g.bezierCurveTo(w * 0.3, q + z, w * 0.6, q - z, w, q + z / 2);
      g.stroke();
    }
  };
  const endgrain = (x, y, W, H, c0) => {
    g.save();
    g.beginPath();
    g.rect(x, y, W, H);
    g.clip();
    g.fillStyle = rgb(c0, 0.8);
    g.fillRect(x, y, W, H);
    const cx = x + R(W),
      up = R() > 0.5 ? 1 : -1,
      cy = y + H / 2 + up * (H * 0.6 + R(3));
    for (let r = 0.4; r < W + H + 6; r += 0.75) {
      g.strokeStyle = rgb(c0, 0.52, 0.75);
      g.lineWidth = 0.28;
      g.beginPath();
      g.arc(cx, cy, r, 0, 7);
      g.stroke();
    }
    g.restore();
  };
  const pores = (y, H, c0) => {
    g.fillStyle = rgb(c0, 0.66);
    g.fillRect(0, y, w, H);
    for (let i = 0; i < w * 3; i++) {
      g.fillStyle = rgb(c0, 0.45, 0.6);
      g.fillRect(R(w), y + R(H), 0.22, H * 0.4);
    }
  };
  if (K === 'mdf') {
    specks(700, 0.7, top ? 0.7 : 0.3, 0, h, 0.93, 1.06);
    if (!top) {
      const q = g.createLinearGradient(0, 0, 0, h);
      q.addColorStop(0, 'rgba(70,40,15,.4)');
      q.addColorStop(0.25, 'rgba(70,40,15,.08)');
      q.addColorStop(0.75, 'rgba(70,40,15,.08)');
      q.addColorStop(1, 'rgba(70,40,15,.4)');
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
    }
  }
  if (K === 'osb') {
    if (top)
      for (let i = 0; i < (w * h) / 6; i++) {
        g.save();
        g.translate(R(w), R(h));
        g.rotate(R(3.14));
        g.fillStyle = rgb(b, 0.68 + R(0.5), 0.85);
        g.fillRect(-3.5, -0.8, 4 + R(5), 1 + R(1.4));
        g.restore();
      }
    else {
      g.fillStyle = rgb(b, 0.75);
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < w * 4; i++) {
        g.fillStyle = rgb(b, R() < 0.25 ? 0.38 : 0.7 + R(0.5));
        g.fillRect(R(w) - 3, R(h), 2 + R(6), h * (0.05 + R(0.08)));
      }
    }
  }
  if (K === 'chip' || (K === 'white' && !top)) {
    const d = BASE_COLOURS.chip;
    if (K === 'white') {
      g.fillStyle = rgb(d);
      g.fillRect(0, 0, w, h);
    }
    const sp = (n, l, q, y0, y1) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = rgb(d, 0.6 + R(0.6), 0.8);
        g.fillRect(R(w) - l / 2, y0 + R(y1 - y0), l * (0.4 + R()), q * (0.4 + R()));
      }
    };
    if (top) sp(2200, 1.1, 0.8, 0, h);
    else {
      sp(900, 1.8, h * 0.13, h * 0.16, h * 0.78);
      sp(500, 0.8, h * 0.05, 0, h * 0.96);
    }
    if (K === 'white') {
      g.fillStyle = rgb(b);
      g.fillRect(0, 0, w, h * 0.1);
      g.fillRect(0, h * 0.9, w, h * 0.1);
    }
  }
  if (K === 'ply') {
    if (top) {
      grain(0, h, b, h * 1.1, 0.5);
      for (let j = 0; j < 3; j++) {
        const y = h * (0.2 + j * 0.3),
          x = R(w * 0.4);
        for (let i = 1; i < 6; i++) {
          g.strokeStyle = rgb(b, 0.72, 0.4);
          g.lineWidth = 0.3;
          g.beginPath();
          g.ellipse(x, y, w * (0.1 + i * 0.11), h * 0.018 * i, 0, -1.6, 1.6);
          g.stroke();
        }
      }
    } else {
      let n = Math.round(t / 1.4);
      n = Math.max(3, n + (n % 2 ? 0 : 1));
      for (let i = 0; i < n; i++) {
        const y = (i * h) / n;
        if ((i % 2 === 1) !== end) pores(y, h / n, b);
        else {
          g.fillStyle = rgb(b, 1.03);
          g.fillRect(0, y, w, h / n);
        }
        g.fillStyle = rgb(b, 0.42, 0.7);
        g.fillRect(0, y, w, (h / n) * 0.1);
      }
    }
  }
  if (K === 'ply3') {
    if (top) {
      const n = Math.max(2, Math.round(h / 11)),
        q = h / n;
      for (let i = 0; i < n; i++) {
        const z = 0.93 + R(0.12),
          c0 = b.map((v) => v * z);
        g.fillStyle = rgb(c0);
        g.fillRect(0, i * q, w, q);
        grain(i * q, q, c0, 9, 0.7);
        const x = R(w),
          y = i * q + q * (0.3 + R(0.4));
        g.fillStyle = rgb(b, 0.5);
        g.beginPath();
        g.ellipse(x, y, 1.5, 0.9, 0, 0, 7);
        g.fill();
        g.fillStyle = rgb(b, 0.5, 0.5);
        g.fillRect(0, i * q, w, 0.35);
      }
    } else
      for (let i = 0; i < 3; i++) {
        const y = [0, 0.3, 0.7][i] * h,
          H = [0.3, 0.4, 0.3][i] * h;
        if ((i === 1) !== end) for (let x = 0; x < w; x += 10) endgrain(x, y, 10, H, b);
        else {
          g.fillStyle = rgb(b);
          g.fillRect(0, y, w, H);
          grain(y, H, b, 5, 0.7);
        }
        g.fillStyle = rgb(b, 0.4, 0.8);
        if (i) g.fillRect(0, y, w, h * 0.035);
      }
  }
  if (K === 'solid') {
    const q = 5.5;
    if (top)
      for (let y = 0; y < h; y += q) {
        const z = 0.84 + R(0.26),
          c0 = b.map((v) => v * z);
        g.fillStyle = rgb(c0);
        g.fillRect(0, y, w, q);
        grain(y, q, c0, 7, 0.8);
        g.fillStyle = rgb(b, 0.5, 0.5);
        g.fillRect(0, y, w, 0.25);
      }
    else if (end)
      for (let x = 0; x < w; x += q * 1.6) {
        const z = 0.95 + R(0.24);
        endgrain(
          x,
          0,
          q * 1.6,
          h,
          b.map((v) => v * z),
        );
        g.fillStyle = rgb(b, 0.4, 0.7);
        g.fillRect(x, 0, 0.3, h);
      }
    else grain(0, h, b, 14, 0.9);
  }
  return (textures[key] = { c, avg: rgb(face === 'top' || K !== 'white' ? b : BASE_COLOURS.chip) });
}
