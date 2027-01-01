// Paint as a row of containers, see paint-deck.js: how big a bucket, tin or spray can is, and where each one stands. No screen and no
// graphics in here, so all of it can be tested.
//
// Containers are generic on purpose: they differ by kind and size and by nothing else, so nobody looks for one that doesn't exist.
// Two of them never share a spot, also not on the way: what goes back and what comes forward make room and pass beside each other.

// Outside, in mm, measured from what is sold: the volume decides the size, the shape stays the same. Beyond these volumes the pictures
// stop growing or shrinking, or a barrel in the list would leave only dots of all the others
const DRAWN_LEAST = 50,
  DRAWN_MOST = 25000; // ml
function containerSize(k, volume) {
  const ml = Math.max(DRAWN_LEAST, Math.min(DRAWN_MOST, volume));
  if (k === 'can') {
    const f = Math.cbrt(ml / 400);
    return { w: 66 * f, d: 66 * f, h: 190 * f, ears: 0 };
  }
  // of cardboard, 1 to 3 instead of a volume, see boxSize()
  if (k === 'box') {
    const [w, h, d] = [
      [104, 66, 54],
      [126, 80, 64],
      [156, 100, 80],
    ][volume - 1];
    return { w, d, h, ears: 0 };
  }
  if (k === 'bucket') {
    const h = Math.cbrt(ml * 1148); // as the oval ones for 12.5 litres, which are 343 × 258 mm and 243 mm high
    return { w: 1.41 * h, d: 1.06 * h, h, ears: 0.022 * h }; // ears = how far the ends of its handle stick out
  }
  const big = ml >= 2000, // these have a handle and are as wide as high
    ratio = big ? 1 : 1.18,
    d = Math.cbrt((ml * 1120 * 4) / Math.PI / ratio);
  return { w: d, d, h: d * ratio, ears: big ? 3.5 : 0 };
}
// Several alike stand close together as a group: one in front, looking straight ahead, the others behind it, a little turned and not quite in
// line, as nobody puts them down like soldiers. Never on top of each other: a tower would make everything else in the row tiny.
// many = how many are drawn, seed = a number that makes the disorder of this one, always the same. Returns each = where they stand:
// [aside, to the front, turned], in mm, span = how wide they are together, and w and d of an oval around all of them
function containerPile(k, volume, many, seed = 1) {
  const size = containerSize(k, volume),
    { w, d, ears } = size;
  if (many < 2) return { ...size, span: w, each: [[0, 0, 0]] };
  const chance = (n) => (((seed * 7 + n) * 0.61803) % 1) * 2 - 1, // from −1 to 1
    beside = many > 2 ? 0.56 : chance(1) > 0 ? 0.44 : -0.44,
    each = [[0, 0, 0]];
  for (let n = 1; n < many; n++) {
    const x = (n > 1 ? -beside : beside) + chance(n + 2) * 0.03,
      turn = (chance(n + 4) < 0 ? -1 : 1) * (0.1 + 0.14 * Math.abs(chance(n + 6))) * (k === 'bucket' ? 0.8 : 1.8);
    if (k === 'box') {
      // corners reach farther than an oval does, so they stand straighter and farther back
      const lean = turn / 3;
      each.push([x * w * 1.06, -d * (1.1 + 0.05 * Math.abs(chance(n + 8))) - w * Math.sin(Math.abs(lean)) * 0.6, lean]);
      continue;
    }
    each.push([x * w, -d * (Math.sqrt(1 - x * x) + 0.1 + 0.05 * Math.abs(chance(n + 8))) - ears, turn]);
  }
  // around the middle of them all
  const reach = (n, half) => [Math.min(...each.map((e) => e[n])) - half, Math.max(...each.map((e) => e[n])) + half],
    [left, right] = reach(0, w / 2),
    [back, front] = reach(1, d / 2),
    spots = each.map(([x, z, turn]) => [x - (left + right) / 2, z - (back + front) / 2, turn]);
  let round = 1;
  for (const [x, z, turn] of spots)
    for (let i = 0; i < 48; i++) {
      const [c, s] = [(Math.cos((i / 24) * Math.PI) * w) / 2, (Math.sin((i / 24) * Math.PI) * d) / 2],
        at = [x + c * Math.cos(turn) + s * Math.sin(turn), z + s * Math.cos(turn) - c * Math.sin(turn)];
      round = Math.max(round, Math.hypot((at[0] * 2) / (right - left), (at[1] * 2) / (front - back)));
    }
  return { ...size, w: (right - left) * round, d: (front - back) * round, span: right - left, each: spots };
}

const ROW_SIDE = 0.56, // how far those at the sides are turned, so that the card looks out of what is seen of them
  ROW_AIR = 9, // px between two at least
  ROW_GAP = 16, // px more between two
  ROW_STAGE = 30, // px more beside the one in front, so it stands by itself
  ROW_FRONT = 78, // how far forward the one in front reaches
  ROW_NEAR = 12, // so many at each side are worked out
  ROW_WAYS = Array.from({ length: 45 }, (_, i) => [
    Math.cos(((i / 44) * Math.PI) / 2),
    Math.sin(((i / 44) * Math.PI) / 2),
  ]);
// how far an oval, turned by a, reaches in direction [x, z]
const ovalReach = ({ w, d, ears = 0 }, a, x, z) =>
  Math.hypot(
    (w / 2 + ears) * (x * Math.cos(a) - z * Math.sin(a)),
    (d / 2 + ears) * (x * Math.sin(a) + z * Math.cos(a)),
  );
// Two ovals are apart as soon as there is one direction in which they don't reach each other. So how far does q have to go back (or
// aside) to be apart from p, when it is so far aside (or back) already? dir = at which side of p it stands
function ovalSpace(p, a, q, b, dir, aside, back) {
  let best = Infinity;
  for (const [x, z] of ROW_WAYS) {
    const left =
        ovalReach(p, a, dir * x, -z) + ovalReach(q, b, dir * x, -z) + ROW_AIR - (aside ?? 0) * x - (back ?? 0) * z,
      along = back === undefined ? z : x;
    if (left <= 0) return 0;
    if (along > 1e-6) best = Math.min(best, left / along);
  }
  return best;
}
const spaceBehind = (p, a, q, b, dir, aside) => Math.max(6, ovalSpace(p, a, q, b, dir, aside) + 2),
  spaceBeside = (p, a, q, b, dir, back) => ovalSpace(p, a, q, b, dir, undefined, back);

// Seen from above, in px: [x, z, angle] of each, with place at in front, between two whole numbers on the way.
// The others stand at both sides, each farther back than the one before
function containerRow(sizes, at) {
  const from = Math.max(0, Math.floor(at) - ROW_NEAR),
    shown = sizes.slice(from, Math.floor(at) + ROW_NEAR + 2),
    out = sizes.map(() => null);
  placeContainers(shown, at - from).forEach((spot, i) => (out[from + i] = spot));
  return out;
}
function placeContainers(all, at) {
  const last = all.length - 1,
    front = (e) => ROW_FRONT - e.d / 2;
  if (!last) return [[0, front(all[0]), 0]];
  const low = Math.min(Math.floor(at), last - 1),
    high = low + 1,
    along = at - low,
    t = along * along * (3 - 2 * along), // gently out of the row and gently back into it, without a jolt where one takes over from the other
    mix = (a, b) => a + (b - a) * t,
    half = (e) => e.w / 2 + e.ears,
    // beside the one in front, and never past the middle, where those of the other side begin
    nextToFront = (p, q) => Math.max((p.w + q.w) * 0.47, half(q) + ROW_AIR),
    inRow = (p, q) => Math.max((p.w + q.w) * 0.42, p.w / 2 + q.w * 0.2),
    out = [],
    // the one that goes back and the one that comes forward
    [p, q] = [all[low], all[high]],
    [before, after] = [nextToFront(p, q), nextToFront(q, p)],
    zp = mix(front(p), front(q) - spaceBehind(q, 0, p, -ROW_SIDE, -1, after)),
    zq = mix(front(p) - spaceBehind(p, 0, q, ROW_SIDE, 1, before), front(q)),
    [ap, aq] = [-ROW_SIDE * t, ROW_SIDE * (1 - t)],
    beside = zp >= zq ? spaceBeside(p, ap, q, aq, 1, zp - zq) : spaceBeside(q, aq, p, ap, -1, zq - zp),
    apart = Math.max(mix(before, after), beside);
  out[low] = [-t * apart, zp, ap];
  out[high] = [(1 - t) * apart, zq, aq];
  for (const [dir, start, share] of [
    [1, high, t], // share = how much the first of them is the one in front
    [-1, low, 1 - t],
  ])
    for (let i = start + dir; all[i]; i += dir) {
      const near = all[i - dir],
        e = all[i],
        [nx, nz, na] = out[i - dir],
        usual = inRow(near, e),
        step = i === start + dir ? usual + (nextToFront(near, e) - usual) * share : usual,
        z = nz - spaceBehind(near, na, e, dir * ROW_SIDE, dir, step);
      let x = nx * dir + step;
      // a big one before a small one can reach past it, so all others nearer to the middle count too
      for (let n = i - 2 * dir; out[n] && (n - start) * dir >= 0; n -= dir) {
        const back = out[n][1] - z,
          more =
            back >= 0
              ? spaceBeside(all[n], out[n][2], e, dir * ROW_SIDE, dir, back)
              : spaceBeside(e, dir * ROW_SIDE, all[n], out[n][2], -dir, -back);
        x = Math.max(x, out[n][0] * dir + more);
      }
      out[i] = [x * dir, z, dir * ROW_SIDE];
    }
  // and some more room between all of them, most of it around the one in front, so that each group is one by itself. All the others only move farther out, so they stay apart
  out.forEach(
    (spot, i) =>
      (spot[0] += ROW_GAP * (i - low - t) + ROW_STAGE * (i < low ? -1 : i > high ? 1 : i === low ? -t : 1 - t)),
  );
  return out;
}
