// Where to write the number: a close-up of the piece's top right corner, standing upright, in its own wood. The number is on the
// face and again on the edge beside it. Always the same shape and thickness, because this is about the place, not the size.
const cornerHtml = (p, no) =>
  `<div class="corner"><canvas class="box" data-corner="1" data-p="${p.id}" data-no="${no}" role="img" aria-label="${tr`Write ${no} in the top right corner, with the long side upright, and again on the edge beside it`}"></canvas></div>`;
// away: 1 = seen almost from the front and still invisible, 0 = turned into place, with the edge in view
function paintCorner(cv, away = 0) {
  const p = pieceById(+cv.dataset.p),
    { no } = cv.dataset,
    w = cv.clientWidth,
    h = cv.clientHeight,
    d = Math.min(devicePixelRatio || 1, 2.5);
  if (!p || !w || !h) return;
  cv.style.opacity = 1 - away; // fades in while it turns
  cv.width = w * d;
  cv.height = h * d;
  const g = cv.getContext('2d');
  g.scale(d, d);
  // one unit is one pixel on a normal phone; where there is less room, everything gets smaller
  const k = Math.min(w / 390, h / 290, 1.3),
    FACE = Math.max(620, (1.6 * w) / k, (1.4 * h) / k), // runs off the picture to the left and at the bottom
    EDGE = 84,
    FAR = Math.max(1100, (2.6 * w) / k),
    turned = 0.7 - 0.62 * away,
    tipped = Math.min(0.42, (0.55 * h) / w) - 0.1 * away; // flatter where there is little height
  const [cy, sy, cp, sp] = [Math.cos(turned), Math.sin(turned), Math.cos(tipped), Math.sin(tipped)],
    ox = w * 0.68,
    oy = Math.min(h * 0.5, 164 * k);
  // x to the right, y up, z towards the viewer, all from the front corner
  const at = (x, y, z) => {
    const near = x * sy + z * cy,
      q = 1 - (near * cp + y * sp) / FAR;
    return [ox + ((x * cy - z * sy) * k) / q, oy - ((y * cp - near * sp) * k) / q, q];
  };
  const F = -FACE,
    B = -EDGE,
    thick = (EDGE / FACE) * 100,
    faces = [
      ['top', [at(F, F, 0), at(F, 0, 0), at(0, 0, 0), at(0, F, 0)], 1, 100, 100],
      ['end', [at(0, 0, 0), at(F, 0, 0), at(F, 0, B), at(0, 0, B)], 0.82, 100, thick],
      ['long', [at(0, F, 0), at(0, 0, 0), at(0, 0, B), at(0, F, B)], 0.94, 100, thick],
    ];
  paintFaces(g, w, h, faces, p.m, 18, showsGrain(p.m) && !!p.g);
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(42,6,6,.55)';
  g.lineWidth = 1.2;
  for (const [, q] of faces) {
    g.beginPath();
    q.forEach((v) => g.lineTo(v[0], v[1]));
    g.closePath();
    g.stroke();
  }
  g.font = LETTERING;
  const wide = g.measureText(no).width / 100,
    big = Math.min(96, 235 / wide),
    small = Math.min(64, 235 / wide, ((h - oy) / k - 44) / wide),
    pen = penFor(p);
  const X = -30 - (big * wide) / 2,
    Y = -34 - big * 0.36,
    up = -30 - (small * wide) / 2;
  writeLetters(g, no, (u, v) => at(X + (u * big) / 100, Y + (v * big) / 100, 0), pen);
  // from bottom to top, as on the spine of a book
  writeLetters(g, no, (u, v) => at(0, up + (u * small) / 100, B / 2 + (v * small) / 100), pen);
}
