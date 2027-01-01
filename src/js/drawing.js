let webgl = null;
function getWebgl() {
  if (webgl && !webgl.gl.isContextLost()) return webgl;
  if (webgl === 0) return 0;
  const cv = document.createElement('canvas'),
    gl = cv.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) return (webgl = 0);
  const pr = gl.createProgram();
  for (const [t, src] of [
    [gl.VERTEX_SHADER, 'attribute vec4 p;attribute vec2 u;varying vec2 v;void main(){gl_Position=p;v=u;}'],
    [
      gl.FRAGMENT_SHADER,
      'precision mediump float;varying vec2 v;uniform sampler2D s;uniform float k;void main(){gl_FragColor=vec4(texture2D(s,v).rgb*k,1.);}',
    ],
  ]) {
    const h = gl.createShader(t);
    gl.shaderSource(h, src);
    gl.compileShader(h);
    gl.attachShader(pr, h);
  }
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return (webgl = 0);
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  [
    ['p', 4, 0],
    ['u', 2, 16],
  ].forEach(([n, c, o]) => {
    const l = gl.getAttribLocation(pr, n);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, c, gl.FLOAT, false, 24, o);
  });
  return (webgl = {
    cv,
    gl,
    k: gl.getUniformLocation(pr, 'k'),
    tx: new Map(),
    an: gl.getExtension('EXT_texture_filter_anisotropic'),
  });
}
function useTexture(t) {
  let x = webgl.tx.get(t);
  const gl = webgl.gl;
  if (x) {
    gl.bindTexture(gl.TEXTURE_2D, x);
    return;
  }
  x = gl.createTexture();
  webgl.tx.set(t, x);
  gl.bindTexture(gl.TEXTURE_2D, x);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, t.c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (webgl.an) gl.texParameterf(gl.TEXTURE_2D, webgl.an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
}
const YAW = 0.52,
  PITCH = 0.66;
// how high the big drawing floats above the floor, as a share of its longer side. Real pieces would
// float about 500 mm high; a share looks the same for a sheet and for a small offcut
const FLOAT = 0.3;
// Several alike: the big drawing shows every sheet, up to this many and then "+40". The small ones only say "a stack"
// with two lines under the piece, the same for any count, so nobody counts sheets there.
const STACK = 10;
// Real edges would be about a pixel high on a big sheet. Every edge gets a height from its thickness alone, so pieces can be compared.
// With "Realistic" in App settings it is only kept from getting thinner than a fine line.
const FINE_LINE = 1.5,
  edgeHeight = (p) => (state.real ? FINE_LINE : FINE_LINE + p.t * 0.42),
  gapIn = (n) => (n > 5 ? 5 : 7),
  LINES = 2,
  LINE_GAP = 6;
// the drawing gets this much taller for a stack, so the piece itself stays as big as a single one
const stackStyle = (p, big) => {
  const n = Math.min(STACK, p.q || 1);
  return n > 1 ? ` style="--stack:${Math.round(big ? (n - 1) * (edgeHeight(p) + gapIn(n)) : LINES * LINE_GAP)}px"` : '';
};
// The big drawing lies as the sheet would after falling over backwards from the stack: the long side leads away from the viewer, so the
// number stands upright in the far right corner, whatever the shape of the piece
const YAW_BIG = 1.14;
let yaw = YAW_BIG,
  lean = 0; // the way the big drawing is turned, and how far it is tipped from its usual tilt
const fraction = (v, a) => Math.max(0, Math.min(1, v / a)); // 0 to 1, for fading
// The surfaces, in perspective. Each: name, corners top left, top right, bottom right, bottom left (x, y, distance), brightness,
// size in percent of the longer side, and whether it is seen from behind. turn: the grain runs across the long side.
function paintFaces(g, w, h, faces, m, t, turn) {
  if (getWebgl()) {
    const { cv: c, gl } = webgl,
      pw = g.canvas.width,
      ph2 = g.canvas.height;
    if (c.width < pw) c.width = pw;
    if (c.height < ph2) c.height = ph2;
    gl.viewport(0, c.height - ph2, pw, ph2);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const [f0, q, s, w0, h0, back] of faces) {
      const top = f0 === 'top',
        f = turn && !top ? (f0 === 'long' ? 'end' : 'long') : f0,
        [tw, th] = turn && top ? [h0, w0] : [w0, h0],
        tex = paintTexture(m, t, f, tw, th),
        [su, sv] = [tw / tex.w, tex.top ? th / tex.h : 1], // the share of the picture this face shows
        // the first board lies at the front, or at the left when the grain runs across
        uv = (
          turn && top
            ? [
                [0, 0],
                [0, 1],
                [1, 1],
                [1, 0],
              ]
            : top
              ? [
                  [0, 1],
                  [1, 1],
                  [1, 0],
                  [0, 0],
                ]
              : back
                ? [
                    [1, 0],
                    [0, 0],
                    [0, 1],
                    [1, 1],
                  ]
                : [
                    [0, 0],
                    [1, 0],
                    [1, 1],
                    [0, 1],
                  ]
        ).map(([u, v]) => [u * su, v * sv]),
        o = [];
      for (const i of [0, 1, 3, 2]) {
        const [x, y, z] = q[i];
        o.push(((x * 2) / w - 1) * z, (1 - (y * 2) / h) * z, 0, z, ...uv[i]);
      }
      useTexture(tex);
      gl.uniform1f(webgl.k, s);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(o), gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    g.drawImage(c, 0, 0, pw, ph2, 0, 0, w, h);
  } else
    for (const [f, q, s, tw, th] of faces) {
      path(q);
      g.fillStyle = paintTexture(m, t, f, tw, th).avg;
      g.fill();
      g.fillStyle = `rgba(0,0,0,${1 - s})`;
      g.fill();
    }
}
const LETTERING = '650 100px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
// A canvas takes the shape of its figures (all equally wide, as everywhere in the app) from the page, so one that isn't part of it has to
// lie here while it is written on
const desk = document.createElement('div');
desk.hidden = true;
document.body.append(desk);
// Writes on a surface letter by letter, each one leaning the way the wood leans at that spot.
// spot(u, v): where a point lands on the screen; u along the line, v up from the middle of the letters, in a 100 px font
function writeLetters(g, s, spot, colour, outline) {
  const loose = !g.canvas.isConnected;
  if (loose) desk.append(g.canvas);
  g.save();
  g.font = LETTERING;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = colour;
  g.strokeStyle = '#fff';
  g.lineJoin = 'round';
  g.lineWidth = outline || 0; // a good pixel showing on each side
  const start = -g.measureText(s).width / 2;
  const each = (put) =>
    [...s].forEach((letter, i) => {
      const w = g.measureText(letter).width,
        u = start + g.measureText(s.slice(0, i)).width + w / 2,
        o = spot(u, 0),
        e = spot(u + 50, 0),
        up = spot(u, 50);
      g.save();
      g.transform((e[0] - o[0]) / 50, (e[1] - o[1]) / 50, (o[0] - up[0]) / 50, (o[1] - up[1]) / 50, o[0], o[1]);
      put(letter, -w / 2, 36);
      g.restore();
    });
  if (outline) each((...a) => g.strokeText(...a)); // all outlines first, so none covers the letter before it
  each((...a) => g.fillText(...a));
  g.restore();
  if (loose) g.canvas.remove();
}
// The number in the top right corner of a piece that stands upright: how high the letters are, how far from the edges, and what it covers,
// as x and y from, x and y to, along and across from there. The same for every drawing, whatever the unit of W and L, one of which is 1 / k px.
// Left out (0) where it can't be read, or where a cut would run through it
const NUMBER_SIZE = 20, // px, in lists and in the stack
  NUMBER_SIZE_BIG = 26; // on the page of a piece
const ruled = desk.appendChild(document.createElement('canvas')).getContext('2d');
function numberOnWood(no, W, L, k, most) {
  ruled.font = LETTERING;
  const wide = ruled.measureText(no).width / 100,
    high = Math.min(most / k, (W * 0.55) / wide, L * 0.16),
    m = Math.min(high * 0.55, W * 0.12),
    box = [L - m - high * 0.75, m, L - m, m + wide * high];
  return no && high * k >= 10 ? { high, m, box, middle: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] } : 0;
}
const onNumber = ({ box, m }, [x1, y1, x2, y2]) =>
  x1 < box[2] + m / 2 && x2 > box[0] - m / 2 && y1 < box[3] + m / 2 && y2 > box[1] - m / 2;
const aroundNumber = ({ box }, [x, y, l, b]) => x <= box[0] && y <= box[1] && x + l >= box[2] && y + b >= box[3];
const isDarkWood = (p) => {
  const [r, g, b] = paintTexture(p.m, p.t, 'top', 100, 100)
    .avg.match(/[\d.]+/g)
    .map(Number);
  return 0.299 * r + 0.587 * g + 0.114 * b <= 110;
};
// a dark pen, or chalk where the wood itself is dark
const penFor = (p) => (isDarkWood(p) ? '#fff' : '#2b211b');
// On its page the big drawing floats behind the card at the top: while the page scrolls it slips under that card a little faster than
// the page moves, and tips flatter, as if one looked past it. In full screen it stays as it is.
const scrollTip = (cv) =>
  cv.closest('#view') && !reducedMotion() ? 0.34 * Math.min(1, Math.max(0, $('view').scrollTop) / 320) : 0;
const floatDrawing = () => {
  const c = document.querySelector('#view canvas.box[data-big]');
  if (!c || c.dataset.plan === 'flat' || reducedMotion()) return;
  const y = $('view').scrollTop; // below 0 while an iPhone bounces
  c.style.translate = `0 ${-0.22 * Math.max(0, y)}px`;
  c.style.scale = 1 + Math.max(0, -y) / 900;
  if (c.getBoundingClientRect().bottom > 0) paintBox(c);
};
let floatFrame = 0;
$('view').addEventListener(
  'scroll',
  () => {
    cancelAnimationFrame(floatFrame);
    floatFrame = requestAnimationFrame(floatDrawing);
  },
  { passive: true },
);
const PLAIN_SCALE = 2.5;
// What is marked on a drawing, each as [x, y, length, width, label, key]: held = reserved, cuts = to be cut, all of size n unless they
// are mixed, the different parts of a project, see projects.js
const markedOn = ({ dataset: d }, p) => {
  const n = d.need ? d.need.split(',').map(Number) : [0, 0],
    mixed = d.cuts && JSON.parse(d.cuts);
  return {
    held: d.held ? JSON.parse(d.held) : [],
    cuts: mixed || (d.at ? JSON.parse(d.at) : cutPlaces(cutLayout(p, n), +d.n || 0)),
    n,
    mixed,
  };
};
// way: for a drawing that is on its way from or to the stack (flight.js). Then it is painted on way.canvas, which is larger and starts
// way.left and way.top before it; way.at puts a point of the sheets on the screen, and sizes: true paints nothing but the sizes around it
function paintBox(cv, way) {
  if (cv.dataset.corner) return paintCorner(cv);
  const live = cv.dataset.live,
    p = live
      ? state.form && {
          m: state.form.m,
          g: state.form.g,
          t: toNumber(state.form.t),
          l: toNumber(state.form.l) || 10,
          w: toNumber(state.form.w) || 500,
        }
      : cv.dataset.example
        ? EXAMPLE // in App settings
        : pieceById(+cv.dataset.p) || (state.used?.id === +cv.dataset.p && state.used); // just used: it is not in the stock any more
  if (!p || !cv.clientWidth) return;
  if (cv.dataset.plan === 'flat') return paintPlan(cv, p); // seen from above, see plan.js
  const w = cv.clientWidth,
    h = cv.clientHeight,
    plain = cv.dataset.plain, // for a picture to share: sharp on any screen, without the size reference
    d = way?.sharp || (plain ? PLAIN_SCALE : Math.min(devicePixelRatio || 1, 2.5)),
    mini = cv.dataset.mini,
    big = cv.dataset.big,
    reach = cv.closest('#full') ? 0.32 : 0.26;
  let ph = big ? yaw : YAW,
    tip = big ? PITCH + reach * Math.tanh((lean - scrollTip(cv)) / reach) : PITCH; // tipping gets heavier towards its limit
  const out = way ? way.canvas : cv,
    [fullW, fullH] = way ? [way.width, way.height] : [w, h];
  out.width = fullW * d;
  out.height = fullH * d;
  const g = out.getContext('2d');
  g.scale(d, d);
  const L = live ? p.l : longSide(p),
    W = live ? p.w : shortSide(p),
    { held, cuts: P, n, mixed } = markedOn(cv, p),
    thing = mini && !plain && referenceSpot(L, W, held, cv.dataset.thing || undefined), // see reference.js
    D = Math.max(L, W, thing ? thing.halfL * 2 : 0) * 3.2,
    pad = mini ? [3, 3, 3, 3] : [34, 8, 66, cv.dataset.big || live ? 40 : 24]; // left, top, right, bottom: room for the sizes
  const turn = showsGrain(p.m) && !!p.g === L >= W; // grain runs across L
  let cy, sy, cp, sp;
  const pose = (a, b) => {
    cy = Math.cos(a);
    sy = Math.sin(a);
    cp = Math.cos(b);
    sp = Math.sin(b);
  };
  pose(ph, tip);
  const raw = (X, Y, Z) => {
    const x = X * cy + Z * sy,
      z = Z * cy - X * sy,
      q = D - (Y * sp + z * cp);
    return [(x * D) / q, (-(Y * cp - z * sp) * D) / q, q];
  };
  const fit1 = (T, a = [1e9, 1e9, -1e9, -1e9]) => {
    const include = (X, Y, Z) => {
      const [x, y] = raw(X, Y, Z);
      a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)];
    };
    for (const X of [-L / 2, L / 2])
      for (const Z of [-W / 2, W / 2]) for (const Y of big ? [-FLOAT * Math.max(L, W), 0, T] : [0, T]) include(X, Y, Z);
    if (thing)
      for (const u of [-thing.halfL, thing.halfL])
        for (const v of [-thing.halfW, thing.halfW]) {
          const base = thing.beside ? 0 : T;
          include(thing.x - L / 2 + u, v < 0 ? base : base + thing.high, W / 2 - thing.y - v);
        }
    return a;
  };
  // The big drawing can be turned, so it gets one size and one centre that suit every angle. Fitting each angle anew made it grow and jump.
  const fit = (T) => {
    if (!big) return fit1(T);
    let a;
    for (const b of [PITCH - reach, PITCH + reach])
      for (let i = 0; i < 24; i++) {
        pose((i * Math.PI) / 12, b);
        a = fit1(T, a);
      }
    pose(ph, PITCH);
    return a;
  };
  const sheets = big ? Math.min(STACK, p.q || 1) : 1,
    gap = gapIn(sheets),
    lines = !big && !live && p.q > 1 ? LINES : 0,
    lineGap = LINE_GAP * (mini ? 0.7 : 1);
  let below = 0; // pixels taken by the sheets under the top one
  const size = (a) => Math.min((w - pad[0] - pad[2]) / (a[2] - a[0]), (h - below - pad[1] - pad[3]) / (a[3] - a[1]));
  const edge = state.real
    ? FINE_LINE
    : mini && cv.dataset.example !== 'big'
      ? 1 + p.t * 0.18
      : edgeHeight(p) * (live ? 0.8 : 1);
  const key = [L, W, p.t, w, h, state.real, sheets, lines].join();
  let T = 0,
    k,
    a;
  if (big && cv.fits?.key === key) ({ T, k, a, below } = cv.fits);
  else {
    k = size(fit(0));
    for (let i = 0; i < 4; i++) {
      T = Math.max(p.t, edge / k / cp);
      below = (sheets - 1) * (T * k * cp + gap) + lines * lineGap;
      k = size(fit(T));
    }
    a = fit(T);
    cv.fits = { key, T, k, a, below };
  }
  pose(ph, tip);
  if (way) ({ cy, sy, cp, sp } = cv.view); // as it was seen last
  const ox = (way ? way.left : 0) + pad[0] + (w - pad[0] - pad[2] - (a[2] - a[0]) * k) / 2 - a[0] * k,
    oy = (way ? way.top : 0) + pad[1] + (h - below - pad[1] - pad[3] - (a[3] - a[1]) * k) / 2 - a[1] * k;
  const inPlace = (x, Y, y) => {
      const r = raw(x - L / 2, Y, W / 2 - y);
      return [r[0] * k + ox, r[1] * k + oy, r[2] / D];
    }, // x, y as on the cutting plan
    spotAt = way?.at ? (x, Y, y) => way.at(x / L, y / W, (T - Y) / T, drop / T) : inPlace;
  const font = (s, weight = 500) => `${weight} ${s}px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;
  let moved = [0, 0, 0]; // while the pile is shuffled: how far the board being painted is from the place on top, in mm
  const at = (x, Y, y) => spotAt(x + moved[0], Y + moved[1], y + moved[2]);
  const path = (q) => {
    g.beginPath();
    q.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])));
    g.closePath();
  };
  const seen = (q) =>
    q.reduce((s, v, i) => {
      const n = q[(i + 1) % q.length];
      return s + v[0] * n[1] - n[0] * v[1];
    }, 0) > 0;
  // each side: corners top left, top right, bottom right, bottom left as seen from outside
  const side = (x1, y1, x2, y2, Y = 0) => [at(x1, Y + T, y1), at(x2, Y + T, y2), at(x2, Y, y2), at(x1, Y, y1)];
  const U = Math.max(L, W),
    Tu = (T / U) * 100,
    drop = T + gap / k / Math.cos(PITCH), // from one sheet of a stack to the next
    bottom = lines ? (-lines * lineGap) / k / Math.cos(PITCH) : -(sheets - 1) * drop,
    facesAt = (Y, light = Y ? 0.5 : 1) =>
      // in the shade of the sheet above
      [
        // the last value: seen from behind, so the picture runs the other way
        [
          'top',
          [at(0, Y + T, W), at(L, Y + T, W), at(L, Y + T, 0), at(0, Y + T, 0)],
          light,
          (L / U) * 100,
          (W / U) * 100,
        ],
        ['long', side(0, 0, L, 0, Y), 0.88, (L / U) * 100, Tu],
        ['end', side(0, W, 0, 0, Y), 0.76, (W / U) * 100, Tu, !turn],
        ['long', side(L, W, 0, W, Y), 0.88, (L / U) * 100, Tu, turn],
        ['end', side(L, 0, L, W, Y), 0.76, (W / U) * 100, Tu],
      ].filter((f) => seen(f[1]));
  if (big && !way) cv.view = { cy, sy, cp, sp, k, D, T, ox, oy, sheets, drop }; // for the way from and to the stack, see flight.js
  const look = getComputedStyle(cv),
    shuffle = !way && sheets > 1 && cv.shuffle && shuffleStep(cv.shuffle, { L, W, drop, sheets, cy, sy });
  if (!way?.sizes) paintSheets();
  function paintSheets() {
    g.save();
    if (big) {
      // The big drawing floats above a floor and its shadow lies down there, so it follows every turn and tip.
      // On a dark background a shadow only shows where there is a little light around it.
      const u = U * k,
        floor = bottom - FLOAT * U,
        [mx, my] = inPlace(L / 2, floor, W / 2),
        rx = Math.min(w / 2, u * 1.1),
        ry = Math.min(h + (way ? way.top : 0) - my, rx * 0.6),
        glow = +look.getPropertyValue('--glow');
      if (glow) {
        g.save();
        g.translate(mx, my);
        g.scale(1, ry / rx);
        const light = g.createRadialGradient(0, 0, 0, 0, 0, rx);
        for (let i = 0; i <= 8; i++)
          light.addColorStop(i / 8, `rgba(255,226,214,${(glow * (1 + Math.cos((Math.PI * i) / 8))) / 2})`);
        g.fillStyle = light;
        g.fillRect(-rx, -rx, rx * 2, rx * 2);
        g.restore();
      }
      // only the blurred shadow is wanted, so what casts it is drawn far outside
      const FAR = 4000;
      g.shadowColor = look.getPropertyValue('--cast');
      g.shadowBlur = (0.025 * U + 0.3 * Math.min(L, W)) * k * d; // sharper for thin strips, or nothing is left of it
      g.shadowOffsetX = (FAR + 0.03 * u) * d;
      g.shadowOffsetY = 0;
      g.fillStyle = '#000';
      g.beginPath();
      // the board that is on its way around the pile has its shadow too; as one shape, so nothing gets darker where they meet
      for (const [dx, , dy] of shuffle ? [[0, 0, 0], shuffle.from] : [[0, 0, 0]]) {
        for (const [i, [x, y]] of [[0, W], [L, W], [L, 0], [0, 0]].entries()) {
          const [sx, sy] = inPlace(x + dx, floor, y + dy);
          i ? g.lineTo(sx - FAR, sy) : g.moveTo(sx - FAR, sy);
        } // prettier-ignore
        g.closePath();
      }
      g.fill();
      g.shadowColor = 'transparent';
    } else {
      g.shadowColor = look.getPropertyValue('--shade');
      g.shadowBlur = (mini ? 5 : 14) * d;
      g.shadowOffsetY = (mini ? 2 : 7) * d;
    }
    if (!shuffle) {
      g.fillStyle = '#8a7a6a';
      path([at(0, bottom, W), at(L, bottom, W), at(L, bottom, 0), at(0, bottom, 0)]);
      g.fill();
    }
    g.restore();
    if (shuffle) return paintShuffle();
    // from the lowest sheet up, so each one covers what it hides
    const faces = [];
    for (let n = sheets - 1; n >= 0; n--) faces.push(...facesAt(-n * drop));
    paintWood(faces);
    g.strokeStyle = look.getPropertyValue('--soft');
    g.lineWidth = mini ? 1.5 : 2;
    for (let n = 1; n <= lines; n++) {
      const Y = (bottom * n) / lines;
      g.beginPath();
      for (const e of [at(0, Y, W), at(0, Y, 0), at(L, Y, 0)]) g.lineTo(e[0], e[1]);
      g.stroke();
    }
  }
  function paintWood(faces) {
    paintFaces(g, fullW, fullH, faces, p.m, p.t, turn);
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(42,6,6,.55)';
    g.lineWidth = mini ? 0.8 : 1.2;
    for (const f of faces) {
      if (f[0] === 'top' && f[2] <= 0.5) continue; // half hidden, and its front edges belong to the sides
      g.globalAlpha = f[0] === 'top' ? f[2] * 2 - 1 : 1;
      path(f[1]);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  // One board goes around the pile, the others move up. Each of the two that change places has its own marks on it
  function paintShuffle() {
    const { from, rise, below, light } = shuffle,
      pile = () => {
        const faces = [];
        for (let n = sheets - 1; n > 0; n--) faces.push(...facesAt((rise - n) * drop, n === 1 ? light[1] : 0.5));
        paintWood(faces);
        moved = [0, (rise - 1) * drop, 0];
        paintMarks(cv.shuffle.under);
        moved = [0, 0, 0];
      },
      board = () => {
        moved = from;
        paintWood(facesAt(0, light[0]));
        paintMarks(cv.shuffle.board);
        moved = [0, 0, 0];
      };
    for (const paint of below ? [board, pile] : [pile, board]) paint();
  }
  // the pieces to cut, in red, also down the edges they touch
  const css = getComputedStyle(cv),
    red = css.getPropertyValue('--cut'),
    ink = css.getPropertyValue('--ink'),
    bg = css.getPropertyValue('--card');
  // what is reserved, in pencil on the wood
  if (big && !way) cv.areas = [];
  const own = { held, cuts: P, n, mixed, no: cv.dataset.no };
  if (!way?.sizes && !shuffle) paintAreas(own);
  function paintMarks(marks) {
    paintAreas(marks);
    writeMarks(marks);
  }
  function paintAreas({ held, cuts: P }) {
    for (const [x, y, l, b, , key] of held) {
      const top = [at(x, T, y + b), at(x + l, T, y + b), at(x + l, T, y), at(x, T, y)];
      if (big && !way && !shuffle) cv.areas.unshift({ q: top, key });
      g.save();
      path([at(0, T, W), at(L, T, W), at(L, T, 0), at(0, T, 0)]);
      g.clip();
      pencilArea(g, [x, y, l, b], held, [L, W], (u, v) => at(u, T, v), { small: !big, dark: isDarkWood(p) });
      g.restore();
    }
    for (const [x, y, l, b] of P)
      for (const [q, o] of [
        [[at(x, T, y + b), at(x + l, T, y + b), at(x + l, T, y), at(x, T, y)], 0.24],
        ...(y === 0 ? [[side(x, 0, x + l, 0), 0.42]] : []),
        ...(x === 0 ? [[side(0, y + b, 0, y), 0.42]] : []),
      ]) {
        if (!seen(q)) continue;
        path(q);
        g.globalAlpha = o;
        g.fillStyle = red;
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = red;
        g.lineWidth = 2;
        g.stroke();
      }
  }
  if (thing)
    paintReference(
      g,
      thing,
      (x, y, up) => at(x, thing.beside ? up : T + up, y),
      !thing.beside && [at(0, T, W), at(L, T, W), at(L, T, 0), at(0, T, 0)],
    );
  if (mini) return;
  const shown = shuffle ? shuffle.sizes : 1; // the sizes around the pile fade while a board passes through them
  if ((!way || way.sizes) && shown) paintSizes();
  if (!way?.sizes && !shuffle) writeMarks(own);
  function paintSizes() {
    const F = 16,
      text = (s, x, y, r = 0, c = ink) => {
        g.save();
        g.translate(x, y);
        g.rotate(r);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 4;
        g.strokeStyle = cv.closest('.card') ? bg : css.getPropertyValue('--bg');
        g.strokeText(s, 0, 0);
        g.fillStyle = c;
        g.fillText(s, 0, 0);
        g.restore();
      };
    // a size line outside an edge, with the text along it
    const measure = (q, s, full) => {
      let [a, b] = [q[3], q[2]],
        dx = b[0] - a[0],
        dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 34) return;
      if (big) {
        const area =
          Math.abs(
            q.reduce((n, v, i) => {
              const m = q[(i + 1) % 4];
              return n + v[0] * m[1] - m[0] * v[1];
            }, 0),
          ) / 2;
        g.globalAlpha = shown * fraction(area / (full * k * T * k * cp) - 0.06, 0.22) * fraction(len - 34, 16);
      }
      const nx = -dy / len,
        ny = dx / len,
        o = 11;
      const A = [a[0] + nx * o, a[1] + ny * o],
        B = [b[0] + nx * o, b[1] + ny * o];
      g.strokeStyle = ink;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(...A);
      g.lineTo(...B);
      for (const e of [A, B]) {
        g.moveTo(e[0] - nx * 4, e[1] - ny * 4);
        g.lineTo(e[0] + nx * 4, e[1] + ny * 4);
      }
      g.stroke();
      let r = Math.atan2(dy, dx);
      if (r > 1.6) r -= Math.PI;
      if (r < -1.6) r += Math.PI;
      text(s, (A[0] + B[0]) / 2 + nx * 14, (A[1] + B[1]) / 2 + ny * 14, r);
      g.globalAlpha = 1;
    };
    g.font = font(F);
    for (const f of facesAt(bottom))
      if (f[0] !== 'top' && !(live && f[0] === 'end' && !toNumber(state.form.w)))
        measure(f[1], (f[0] === 'long' ? L : W) + ' mm', f[0] === 'long' ? L : W);
    g.globalAlpha = shown;
    // thickness, at the corner furthest right
    const c = [
        [0, 0],
        [L, 0],
        [L, W],
        [0, W],
      ]
        .map(([x, y]) => [at(x, T, y), at(x, 0, y)])
        .sort((a, b) => b[0][0] - a[0][0])[0],
      x = c[0][0] + 7;
    if (big) {
      let n = 0,
        u = 0,
        v = 0;
      for (const [X, Y] of [
        [0, 0],
        [L, 0],
        [L, W],
        [0, W],
      ]) {
        const e = at(X, T, Y),
          q = Math.exp((e[0] - c[0][0]) / 5);
        n += q;
        u += q * e[1];
        v += q * at(X, 0, Y)[1];
      }
      c[0][1] = u / n;
      c[1][1] = v / n;
    } // glides from corner to corner
    g.strokeStyle = ink;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, c[0][1]);
    g.lineTo(x, c[1][1]);
    g.moveTo(x - 4, c[0][1]);
    g.lineTo(x + 4, c[0][1]);
    g.moveTo(x - 4, c[1][1]);
    g.lineTo(x + 4, c[1][1]);
    g.stroke();
    g.font = font(F);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = ink;
    const tt = decimal(p.t),
      ty = (c[0][1] + c[1][1]) / 2;
    g.fillText(tt, x + 8, ty);
    const tw = g.measureText(tt).width;
    g.font = font(12);
    g.fillText('mm', x + 10 + tw, ty + 1);
    // more than are drawn
    if (big && p.q > sheets) {
      const more = '+' + (p.q - sheets),
        my = ty + below;
      g.font = font(F, 700);
      const mw = g.measureText(more).width + 18;
      g.fillStyle = look.getPropertyValue('--accent');
      g.beginPath();
      g.roundRect(x + 1, my - 14, mw, 28, 14);
      g.fill();
      g.fillStyle = look.getPropertyValue('--on-accent');
      g.fillText(more, x + 10, my + 1);
    }
    g.globalAlpha = 1;
  }
  function writeMarks({ held, cuts: P, n, mixed, no: written }) {
    // The size of the cuts, written on the wood along the longer side. All cuts are the same, so either all get it or,
    // where it would be too small to read, none: then the card says it next to the count.
    let sizeAt;
    if (mixed)
      for (const [x, y, l, b, label] of P) {
        const s = `${Math.max(l, b)} × ${Math.min(l, b)}`;
        g.font = font(100, 650);
        const high = Math.min(21 / k, (Math.max(l, b) * 0.84) / (g.measureText(s).width / 100), Math.min(l, b) * 0.62);
        // with a label above it, or only the label where both don't fit: the list below has the size too
        if (high * k < 11 || (label && Math.min(l, b) * k < 58)) continue;
        const down = label ? 13 / k : 0;
        writeOnTop(s, l >= b ? [x + l / 2, y + b / 2 + down] : [x + l / 2 - down, y + b / 2], l >= b ? [1, 0] : [0, 1], high, red, 240 / (high * k)); // prettier-ignore
      }
    else if (P[0]) {
      const s = `${n[0]} × ${n[1]}`,
        long = Math.max(...n),
        short = Math.min(...n);
      g.font = font(100, 650);
      const wide = g.measureText(s).width / 100, // in font sizes
        high = Math.min((big ? 27 : 21) / k, (long * 0.84) / wide, short * 0.62),
        fits = high * k >= 13;
      if (fits)
        for (const [x, y, l, b] of P)
          writeOnTop(
            s,
            [x + l / 2, y + b / 2],
            l >= b ? [1, 0] : [0, 1],
            high,
            red,
            ((big ? 3 : 2.4) * 100) / (high * k),
          );
      sizeAt = fits && [wide * high, high];
      const beside = cv.closest('.card')?.querySelector('.cutsize');
      if (beside) beside.hidden = fits;
    }
    // The number, where it belongs on the wood: with the long side upright like a book, in the top right corner. Like
    // handwriting it stays there and turns with the wood. Left out where it can't be read or a cut would run through it.
    const no = (!mini && written) || (p.no ? shortLabel(p) : ''); // in a list, several alike show what they share
    if (!live && no) {
      const spot = numberOnWood(no, W, L, k, big ? NUMBER_SIZE_BIG : NUMBER_SIZE),
        hits = (area) => onNumber(spot, area),
        crossed = P.some(([x, y, l, b]) => {
          if (!spot || !aroundNumber(spot, [x, y, l, b]) || mixed) return spot && hits([x, y, x + l, y + b]);
          const [sl, sb] = !sizeAt ? [0, 0] : l >= b ? sizeAt : [sizeAt[1], sizeAt[0]];
          return hits([x + (l - sl) / 2, y + (b - sb) / 2, x + (l + sl) / 2, y + (b + sb) / 2]);
        });
      const { middle, high } = way?.number || spot;
      if (spot && !crossed) writeOnTop(no, middle, [0, -1], high, penFor(p));
    }
    // Labels, see projects.js: a small tag that lies flat on the screen, so nobody takes it for the number written on the wood
    const tags = [];
    for (const [x, y, l, b, label] of held)
      if (label && !P.some((c) => overlap(c, [x, y, l, b]))) tag(label, [x, y, l, b], 0, '#fff', '#2a0606');
    if (mixed)
      for (const [x, y, l, b, label] of P)
        if (label) tag(label, [x, y, l, b], Math.min(l, b) * k < 58 ? 0 : -15 / k, red, '#fff');
    function tag(label, [x, y, l, b], up, colour, on) {
      const mid = l >= b ? [x + l / 2, y + b / 2 + up] : [x + l / 2 - up, y + b / 2],
        [mx, my] = at(mid[0], T, mid[1]),
        far = (u, v) => {
          const [c, d] = at(u, T, v);
          return Math.hypot(c - mx, d - my) * 2;
        },
        long = Math.max(far(x, mid[1]), far(mid[0], y)),
        thin = Math.min(far(x, mid[1]), far(mid[0], y));
      if (thin < 9) return;
      // where the cuts are narrow, the tags get smaller, step aside along the cut, and at last show only the number: a tap says it all
      for (const [text, size, any] of [
        [label, big ? 16 : 14],
        [label, 12],
        [label, 10],
        [label.replace(/\D/g, '') || label, 11],
        [label.replace(/\D/g, '') || label, 9, 1],
      ]) {
        g.font = font(size, 700);
        const wide = g.measureText(text).width + size * 0.8,
          high = size * 1.4;
        if (!any && (wide > long * 1.3 || high > thin * 1.5)) continue;
        for (const aside of any ? [0] : [0, 0.26, -0.26]) {
          const [cx, cy] = l >= b ? at(mid[0] + aside * l, T, mid[1]) : at(mid[0], T, mid[1] + aside * b);
          if (!any && tags.some(([a, c, w, h]) => Math.abs(a - cx) < (w + wide) / 2 && Math.abs(c - cy) < (h + high) / 2)) continue; // prettier-ignore
          tags.push([cx, cy, wide, high]);
          g.fillStyle = colour;
          g.beginPath();
          g.roundRect(cx - wide / 2, cy - high / 2, wide, high, size * 0.36);
          g.fill();
          g.fillStyle = on;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(text, cx, cy + size * 0.05);
          g.textAlign = 'left';
          return;
        }
      }
    }
    // cut sizes are red like the cuts, with a thin white outline as on a map, so they read on any wood
    function writeOnTop(s, [mx, my], [rx, ry], high, colour, outline) {
      // rx, ry: reading direction on the sheet; without an outline it is handwriting, which stays as it is
      const from = at(mx - rx, T, my - ry),
        to = at(mx + rx, T, my + ry),
        slant = (to[0] - from[0]) / Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (outline && slant < 0) [rx, ry] = [-rx, -ry]; // never upside down
      const f = high / 100;
      g.save();
      if (big && outline) g.globalAlpha = fraction(Math.abs(slant) - 0.05, 0.2); // gone for the moment in which it turns around
      writeLetters(g, s, (u, v) => at(mx + (rx * u - ry * v) * f, T, my + (ry * u + rx * v) * f), colour, outline);
      g.restore();
    }
  }
}
let lastTurnAt = 0;
// drawings are painted when they come into view
const paintWhenSeen = new IntersectionObserver(
  (es) =>
    es.forEach((e) => {
      if (e.isIntersecting) {
        paintWhenSeen.unobserve(e.target);
        paintBox(e.target);
      }
    }),
  { rootMargin: '200px' },
);
// Runs once from 1 to 0, slowing down into place; with reduced motion it is there at once.
function easeIn(cv, ms, put) {
  if (reducedMotion()) return put(0);
  let t0;
  const step = (t) => {
    if (!cv.isConnected || cv.held) return;
    t0 ??= t;
    const q = Math.min(1, (t - t0) / ms);
    put((1 - q) ** 3);
    if (q < 1) requestAnimationFrame(step);
  };
  put(1);
  requestAnimationFrame(step);
}
// still: a piece that wasn't there before lies as every one does, however the last one was turned by hand, but it doesn't turn in
function paintDrawings(fresh, still) {
  paintWhenSeen.disconnect();
  document.querySelectorAll('canvas.box:not([data-big], [data-corner])').forEach((c) => paintWhenSeen.observe(c));
  const corner = document.querySelector('canvas.box[data-corner]'),
    b = document.querySelector('canvas.box[data-big]');
  if (corner) {
    if (fresh) easeIn(corner, 1600, (e) => paintCorner(corner, e));
    else paintCorner(corner);
  }
  if (!b) return;
  floatDrawing();
  if (still) [yaw, lean] = [YAW_BIG, 0];
  if (!fresh || b.dataset.plan === 'flat') return paintBox(b);
  // one turn in one direction; it stays on one side, so no measurement jumps
  easeIn(b, 1500, (e) => {
    yaw = YAW_BIG - 0.7 * e;
    lean = 0.14 * e;
    paintBox(b);
  });
}
document.addEventListener('pointerdown', (e) => {
  const c = e.target;
  if (!c.matches?.('canvas.box[data-big]:not([data-plan="flat"])')) return;
  const me = (c.held = (c.held || 0) + 1);
  let x = e.clientX,
    y = e.clientY,
    at = e.timeStamp,
    far = 0,
    vx = 0,
    vy = 0;
  const mv = (m) => {
    if (m.pointerId !== e.pointerId) return;
    const dx = (m.clientX - x) * 0.009,
      dy = (m.clientY - y) * 0.005,
      dt = Math.max(1, m.timeStamp - at);
    far += Math.abs(m.clientX - x) + Math.abs(m.clientY - y);
    x = m.clientX;
    y = m.clientY;
    at = m.timeStamp;
    yaw += dx;
    lean = Math.max(-0.6, Math.min(0.6, lean + dy));
    vx = vx * 0.6 + (dx / dt) * 0.4;
    vy = vy * 0.6 + (dy / dt) * 0.4;
    paintBox(c);
  };
  const up = (m) => {
    if (m.pointerId !== e.pointerId) return;
    if (far > 6) lastTurnAt = Date.now();
    removeEventListener('pointermove', mv);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    // let go while moving: it rolls on a little and slows down
    if (m.type === 'pointercancel' || m.timeStamp - at > 60 || reducedMotion()) return;
    let t0 = performance.now();
    const roll = (t) => {
      const dt = Math.min(40, Math.max(0, t - t0));
      t0 = t;
      if (!c.isConnected || c.held !== me || Math.abs(vx) + Math.abs(vy) < 2e-5) return;
      yaw += vx * dt;
      lean = Math.max(-0.6, Math.min(0.6, lean + vy * dt));
      const f = Math.exp(-dt / 150);
      vx *= f;
      vy *= f;
      paintBox(c);
      requestAnimationFrame(roll);
    };
    requestAnimationFrame(roll);
  };
  addEventListener('pointermove', mv);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
});
addEventListener('resize', () => document.querySelectorAll('canvas.box').forEach((cv) => paintBox(cv)));
// What to grey out, and where the cuts go beside it. Of several alike it is the sheet that the cuts would come from,
// or else the first that is reserved in part; a whole one only when nothing else is left.
// no = what is written on that one
// chosen = one of the sheets that is to be shown whatever is on it, see pile.js
const drawnAreas = (p, n, count, chosen) => {
  const place = !chosen && count && n?.[1] ? placeWanted(p, n, count, workProject()) : null,
    all = place || chosen ? [] : sheetsOf(p),
    sheet = chosen ||
      place?.sheet ||
      all.find((k) => k.on.length && !isWhole(k)) ||
      (all.every(isWhole) && all[0]) || { on: [] },
    whole = sheet.on.find((o) => o.s.whole),
    free = sheet.e ?? all.find((k) => !k.on.length)?.e,
    held = [
      ...(whole
        ? [[0, 0, longSide(p), shortSide(p), whole.pr.let || '', `${whole.pr.id}-w${whole.pr.plan.indexOf(whole.s)}`]]
        : []),
      ...takenOn(sheet),
    ];
  if (whole) held.whole = 1; // nothing to explain
  return {
    held,
    at: held.length && place ? place.cuts : null,
    tight: place?.tight,
    no: p.held ? shortLabel(p) : endLabel(p, p.ends?.[0] ?? free),
  }; // held: a guest isn't told which
};
const areaData = ({ held, at, no }) =>
  (no ? ` data-no="${no}"` : '') +
  (held?.length ? ` data-held="${esc(JSON.stringify(held))}"` : '') +
  (at ? ` data-at="${esc(JSON.stringify(at))}"` : '');
// Class, shape and mark of a drawing. On the page of a piece he can always switch to the flat drawing, see plan.js, in the lists where it
// shows cuts or reserved areas; of those, one that is reserved as a whole has nothing to measure.
// data-sawn: there are cuts on it, so the saw blade counts
const drawingLook = (p, marked, big) => {
  const plan = marked || big,
    flat = plan && state.flat;
  return `class="box${big ? ' big' : ''}${flat ? ' flat' : ''}"${plan ? ` data-plan="${flat ? 'flat' : '3d'}"` : ''}${flat ? ` style="${planShape(p)}"` : stackStyle(p, big)}`;
};
const isMarked = (held) => held.length > 0 && !held.whole;
// pile: for the page of a piece, which of several alike is on top and whether any of them has something to measure, see pile.js
const drawingHtml = (p, n, count, big, pile) => {
  const areas = drawnAreas(p, n, count, pile?.sheet),
    marked = (count && n?.[1]) || isMarked(areas.held);
  return `<canvas ${drawingLook(p, marked, big)} data-p="${p.id}"${areaData(areas)} data-n="${count || 0}" data-need="${n || ''}"${marked ? ' data-sawn="1"' : ''}${big ? ' data-big="1"' : ''} role="img" aria-label="${esc(count ? tr`Drawing of the piece, ${sizeText(p)}, ${decimal(p.t)} mm thick, with ${count} of ${n[0]} × ${n[1]} mm marked in red` : tr`Drawing of the piece, ${sizeText(p)}, ${decimal(p.t)} mm thick`)}"></canvas>`;
};
const cutsDrawing = (p, cuts, held, no) =>
  `<canvas ${drawingLook(p, cuts.length)} data-p="${p.id}"${areaData({ held, no })} data-cuts="${esc(JSON.stringify(cuts))}" data-sawn="1" role="img" aria-label="${esc(tr`Drawing of the piece, ${sizeText(p)}, with ${cuts.length} cuts marked in red`)}"></canvas>`;
// while a size is being set, the piece changes with it
const paintLive = () => {
  const c = document.querySelector('canvas.box[data-live]');
  if (c && !c.closest('.hid')) paintBox(c);
  if ($('grainside')) $('grainside').innerHTML = grainHtml(state.form);
};
const miniDrawing = (p) =>
  `<canvas class="box mini" data-mini="1" data-p="${p.id}"${areaData(drawnAreas(p))} aria-hidden="true"></canvas>`;
// Paints the surfaces of everything in stock ahead of time, one per pause, so no list has to wait for them
function paintAhead() {
  const p = state.stock.find((p) => !paintAhead.done.has(p.m));
  if (!p) return;
  paintAhead.done.add(p.m);
  paintTexture(p.m, p.t, 'top', 100, 100);
  setTimeout(paintAhead, 120);
}
paintAhead.done = new Set();
