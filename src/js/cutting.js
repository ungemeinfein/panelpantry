// How many identical pieces come out of a sheet, and which sheets to take.

const TIGHT = 10; // mm; sizes are often measured roughly, so 10 mm short may still do
// Cautious on purpose: better to promise one piece too few than one too many.
const KERF = 5; // mm lost per saw cut, as long as he hasn't set the width of his own saw blade in App settings
const sawWidth = () => state.saw || KERF;
const ROUNDING = 1e-6; // a blade of 3.2 mm leaves sums like 806.4000000000001, which must not count as too much
const MARGIN = 10; // mm kept free on each sheet, for rough edges, sanding and rounded sizes
const fitCount = (len, a) => Math.max(0, Math.floor((len + sawWidth() + 1e-6) / (a + sawWidth())));
// One grid, or two grids side by side with the second one turned. Straight cuts only.
// It finds a good layout, not a proven maximum. cap = pieces per sheet, blocks = grids in drawing order.
function cutLayout(p, [a, b], m = MARGIN) {
  const L = longSide(p) - m,
    W = shortSide(p) - m;
  let best = { cap: 0, blocks: [] };
  if (!a || !b) return best;
  const grid = (x, y, l, w, pl, pw) => ({ x, y, pl, pw, c: fitCount(l, pl), r: fitCount(w, pw) });
  const test = (...g) => {
    g = g.filter((q) => q.c * q.r);
    const cap = g.reduce((n, q) => n + q.c * q.r, 0);
    if (cap > best.cap) best = { cap, blocks: g };
  };
  for (const [pl, pw] of [
    [a, b],
    [b, a],
  ]) {
    const g = grid(0, 0, L, W, pl, pw);
    test(g);
    for (let c = g.c; c > 0; c--) {
      const x = c * (pl + sawWidth());
      test({ ...g, c }, grid(x, 0, L - x, W, pw, pl));
    }
    for (let n = g.r; n > 0; n--) {
      const y = n * (pw + sawWidth());
      test({ ...g, r: n }, grid(0, y, L, W - y, pw, pl));
    }
  }
  return best;
}
// the first n pieces, column by column, so what is left stays in one block
function cutPlaces(lay, n) {
  const out = [];
  for (const g of lay.blocks)
    for (let c = 0; c < g.c; c++)
      for (let i = 0; i < g.r; i++) {
        if (out.length >= n) return out;
        out.push([g.x + c * (g.pl + sawWidth()), g.y + i * (g.pw + sawWidth()), g.pl, g.pw]);
      }
  return out;
}
// mm left over beside the first n cuts, on the side where it is tightest
const spareBeside = (p, n, count) => {
  const cuts = cutPlaces(cutLayout(p, n), count);
  if (!cuts.length) return Infinity;
  const usedL = Math.max(...cuts.map(([x, , l]) => x + l)),
    usedW = Math.max(...cuts.map(([, y, , w]) => y + w));
  return Math.min(Math.max(p.l, p.w) - usedL, Math.min(p.l, p.w) - usedW);
};
// Offcuts are used up before a full sheet is cut, and a full sheet that is reserved in part before a new one
const isFullSheet = (p) => !p.off && !!materialByName(p.m) && hasFullSheet(materialByName(p.m), p.l, p.w);
const sheetTier = (p, taken) => (!isFullSheet(p) ? 0 : taken?.length ? 1 : 2);
// Then as few sheets as possible: the smallest one that covers the rest, otherwise the one that gives most
function planCuts(pool, n, want) {
  const left = pool.flatMap((p) => roomsOf(p, n)).filter((x) => x.cap),
    out = [];
  while (want > 0) {
    const some = left.filter((x) => x.q > 0),
      tier = Math.min(...some.map((x) => x.tier)),
      a = some.filter((x) => x.tier === tier);
    if (!a.length) break;
    const x =
      a.filter((x) => x.cap >= want).sort((x, y) => area(x.p) - area(y.p))[0] ||
      a.sort((x, y) => y.cap - x.cap || area(x.p) - area(y.p))[0];
    const take = Math.min(want, x.cap),
      same = out.find((o) => o.p === x.p && o.n === take);
    if (same) same.times++;
    else out.push({ p: x.p, n: take, cap: x.cap, times: 1 });
    x.q--;
    want -= take;
  }
  return { cuts: out, missing: want, sheets: out.reduce((s, o) => s + o.times, 0) };
}
