// A banana for scale. Every small drawing fills its space, so a strip and a full sheet look equally big; the banana lying on top is
// always drawn in its real size and says which is which. Only on the small drawings in lists, as the bigger ones have sizes on them.
// To take it out again: remove this file, its name in build.mjs, and the lines with "fruit" in drawing.js.
const BANANA = 180; // mm from tip to stem
// The outline as seen from above, in mm around its middle: along a bent line, thick in the middle and thin at both ends
const bananaRim = (() => {
  const bend = 100,
    reach = 0.99, // how far it bends to each side, in radians
    // half as thick as it is, s from -1 (the tip) to 1 (the stem)
    half = (s) => (s > 0 ? 4.5 + 14.5 * Math.max(0, 1 - (s / 0.88) ** 2.8) : 4 + 15 * (1 - (-s) ** 3.2)),
    spot = (s, out) => {
      const a = s * reach,
        r = bend + out;
      return [r * Math.sin(a), bend * 0.77 - r * Math.cos(a)];
    };
  // the part from s1 to s2, between two lines along it: -1 is the inner rim, 1 the outer one
  return (s1, s2, from = -1, to = 1) => {
    const inner = [],
      outer = [];
    for (let i = 0; i <= 16; i++) {
      const s = s1 + ((s2 - s1) * i) / 16;
      inner.push(spot(s, from * half(s)));
      outer.unshift(spot(s, to * half(s)));
    }
    return [...inner, ...outer];
  };
})();
// Where it lies: in the middle, where neither the three dots nor the count are in its way, or towards an end where the middle is
// reserved. Along the piece, a little askew where that fits. On a piece smaller than itself it lies across the middle and hangs over.
function bananaSpot(L, W, held) {
  const askew = W > 200 && L > 260 ? 0.3 : 0,
    long = BANANA / 2 + 8,
    wide = askew ? 62 : 36,
    gap = Math.min(L, W) * 0.2,
    near = (size, half) => Math.min(size / 2, half + gap),
    [x, y] = [near(L, long), near(W, wide)],
    spots = [
      [L / 2, W / 2],
      [L - x, y],
      [L - x, W - y],
      [L / 2, y],
      [L / 2, W - y],
      [x, W - y],
      [x, y],
    ],
    free = ([u, v]) =>
      !held.some(([a, b, l, w]) => a < u + long && a + l > u - long && b < v + wide && b + w > v - wide);
  return [...(spots.find(free) || spots[0]), askew];
}
// put: where a point on the piece, in mm, lands on the screen
function paintBanana(g, [x, y, askew], put) {
  const c = Math.cos(askew),
    s = Math.sin(askew),
    on = ([u, v]) => put(x + u * c - v * s, y + u * s + v * c),
    fill = (points, colour, down = 0) => {
      g.beginPath();
      for (const q of points) {
        const [a, b] = on(q);
        g.lineTo(a, b + down);
      }
      g.closePath();
      g.fillStyle = colour;
      g.fill();
    },
    [a, b] = [on([-BANANA / 2, 0]), on([BANANA / 2, 0])],
    long = Math.hypot(a[0] - b[0], a[1] - b[1]), // in pixels
    rim = bananaRim(-1, 1);
  g.save();
  fill(rim, 'rgba(30,12,4,.45)', Math.min(3, long * 0.05));
  fill(rim, '#4a2c08');
  // the outline goes around it and not over it, or nothing yellow would be left on a big sheet
  g.lineJoin = 'round';
  g.strokeStyle = '#4a2c08';
  g.lineWidth = Math.max(1, Math.min(2, long * 0.06));
  g.stroke();
  fill(rim, '#ffdf2b');
  if (long > 12) {
    fill(bananaRim(-1, 1, 0.25), '#eebc12'); // the side towards us is in the shade
    fill(bananaRim(0.88, 1), '#6b4a1c');
    fill(bananaRim(-1, -0.93), '#4a3015');
  }
  g.restore();
}
