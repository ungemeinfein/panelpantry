// What is reserved is marked the way it would be in a workshop: an outline drawn by hand and loose diagonal lines, in pencil on light wood
// and in chalk on dark. It is only an example of where, so nothing about it has to look exact.
// Only where it has to be cut: nobody draws along the edge of the sheet, or a second time beside the line of the area next to it.
// area = [x, y, along, across] on the sheet [length, width]; all: every area on it; spot(x, y): where a point of the sheet is in the picture;
// small: on a list's little drawing, with fewer and thinner lines. The same area always gets the same lines, so they stay on the wood
// while it turns, and are the same on every drawing. d = pixels of the picture for one on the screen
const PENCIL = '58,52,54',
  CHALK = '246,240,232';
function pencilArea(g, area, all, [length, width], spot, { small, dark, d = 1 }) {
  const [x, y, l, b] = area,
    step = Math.max(length, width) / (small ? 12 : 27),
    colour = dark ? CHALK : PENCIL;
  let seed = Math.round(x * 7 + y * 13 + l * 3 + b * 5) | 1;
  const hand = (by = 1) => {
      seed = (seed * 48271) % 2147483647;
      return ((seed / 2147483647) * 2 - 1) * by;
    },
    // one stroke of the hand, a little bent, and not equally strong everywhere
    stroke = ([x1, y1], [x2, y2], strength, width) => {
      const long = Math.hypot(x2 - x1, y2 - y1),
        bend = hand(Math.min(step * 0.16, long * 0.012)),
        middle = [(x1 + x2) / 2 - ((y2 - y1) / long) * bend, (y1 + y2) / 2 + ((x2 - x1) / long) * bend],
        [from, over, to] = [[x1, y1], middle, [x2, y2]].map((p) => spot(...p));
      g.lineWidth = width * d;
      g.strokeStyle = `rgba(${colour},${strength})`;
      g.beginPath();
      g.moveTo(from[0], from[1]);
      g.quadraticCurveTo(2 * over[0] - (from[0] + to[0]) / 2, 2 * over[1] - (from[1] + to[1]) / 2, to[0], to[1]);
      g.stroke();
    };
  g.save();
  g.lineCap = 'round';
  // a trace of graphite where the hand has rubbed over it
  g.fillStyle = `rgba(${colour},${dark ? 0.1 : 0.13})`;
  g.beginPath();
  for (const p of [[x, y], [x + l, y], [x + l, y + b], [x, y + b]]) g.lineTo(...spot(...p).slice(0, 2)); // prettier-ignore
  g.fill();
  for (let at = step * 0.6; at < l + b; at += step * (1 + hand(0.13))) {
    // from the side it starts at to the one it ends at, neither of them met exactly
    const from = Math.max(0, at - l) + step * (0.16 + hand(0.16)),
      to = Math.min(b, at) - step * (0.16 + hand(0.16));
    if (to - from < step * 0.3) continue;
    const slip = hand(step * 0.16); // no two lines are quite parallel
    stroke(
      [x + at - from, y + from],
      [Math.max(x, x + at - to + slip), y + to],
      0.5 + hand(0.16),
      (small ? 0.8 : 1.1) + hand(0.25),
    );
  }
  const inset = step * 0.1,
    [x1, y1, x2, y2] = [x + inset, y + inset, x + l - inset, y + b - inset],
    past = () => step * (0.24 + hand(0.1)), // lines cross at the corners
    near = (gap) => gap > -1 && gap < 12, // no more than a saw blade between them
    sides = [
      y > 1 && !all.some((o) => near(y - o[1] - o[3]) && o[0] <= x + 1 && o[0] + o[2] >= x + l - 1) && [x1, y1, x2, y1],
      x + l < length - 1 && [x2, y1, x2, y2],
      y + b < width - 1 && [x2, y2, x1, y2],
      x > 1 && !all.some((o) => near(x - o[0] - o[2]) && o[1] <= y + 1 && o[1] + o[3] >= y + b - 1) && [x1, y2, x1, y1],
    ].filter(Boolean);
  for (const pass of small ? [0] : [0, 1])
    for (const [ax, ay, ex, ey] of sides) {
      const long = Math.hypot(ex - ax, ey - ay),
        [u, v] = [(ex - ax) / long, (ey - ay) / long],
        [p, q, off] = [past(), past(), pass * hand(step * 0.09)];
      stroke(
        [ax - u * p + v * off, ay - v * p + u * off],
        [ex + u * q + v * off, ey + v * q - u * off],
        pass ? 0.45 : 0.85,
        small ? 1 : 1.5 - pass * 0.4,
      );
    }
  g.restore();
}
