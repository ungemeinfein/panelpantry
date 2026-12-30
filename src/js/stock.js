// Questions about the stock and its presets.

const allows = (a, x) => !a.length || a.includes(x),
  suitsFilter = (f) => (p) => allows(f.m, p.m) && allows(f.t, p.t);
const pieceById = (id) => state.stock.find((p) => p.id === id);
const materialNames = () => state.mats.map((m) => m.n),
  materialByName = (n) => state.mats.find((m) => m.n === n);
// at least that long and wide, whichever way round it was asked; either may be empty
const atLeast = (l, w) => (p) =>
  l && w
    ? longSide(p) >= Math.max(l, w) && shortSide(p) >= Math.min(l, w)
    : longSide(p) >= (l || 0) && shortSide(p) >= (w || 0);
// saved pieces always have the longer side in l; sizes still being typed may not
const longSide = (p) => Math.max(p.l, p.w),
  shortSide = (p) => Math.min(p.l, p.w);
// identical pieces share one entry, with their number in q
const countPieces = (list) => list.reduce((n, p) => n + p.q, 0);
// Own pieces added or edited since the last backup: what a lost phone would take with it. Samples don't count.
const notBackedUp = () => {
  const last = state.backedAt || Date.parse(state.backed) || 0;
  return state.stock.filter((p) => !isSample(p) && (!last || Math.max(p.on || 0, p.ed || 0) > last));
};
const receiptsNotBackedUp = () => state.receipts.filter((r) => r.on > (state.backedAt || 0));
const suppliesNotBackedUp = () =>
  state.supplies.filter((s) => !isSampleSupply(s) && Math.max(s.on || 0, s.ed || 0) > (state.backedAt || 0));
// a few pieces, supplies and receipts, or one that has waited for a week, are worth a dot on the menu icon
const backupIsDue = (list = [...notBackedUp(), ...suppliesNotBackedUp(), ...receiptsNotBackedUp()]) =>
  list.length >= 5 || list.some((p) => Date.now() - Math.max(p.on || 0, p.ed || 0) > 7 * 864e5);
const sizeText = (p) => `${longSide(p)} × ${shortSide(p)} mm`,
  pieceName = (p) => `${p.m}, ${p.t} mm`;
// Whatever is new on a saved piece becomes a preset; returns what was learned.
// A typed thickness first stays with its piece only, as it may be a one-off, such as a board sanded thin. Typed a second time, it joins the list.
// typed: undefined learns at once (stock from early versions), true counts, false changes nothing. The first thickness of a new material is always learned.
function learnPresets(p, typed) {
  const out = [];
  let m = materialByName(p.m);
  if (!m) {
    state.mats.push((m = { n: p.m, t: [], full: [] }));
    out.push(p.m);
  }
  if (!m.t.includes(p.t) && m.t.length && typed !== undefined && !(typed && m.odd?.includes(p.t))) {
    if (typed) m.odd = [...(m.odd || []), p.t];
  } else if (!m.t.includes(p.t)) {
    m.odd = m.odd?.filter((t) => t !== p.t);
    m.t = sortedUnique([...m.t, p.t]);
    if (!out.length) out.push(p.t + ' mm');
  }
  if (!state.locs.includes(p.loc)) {
    state.locs.push(p.loc);
    out.push(p.loc);
  }
  return out;
}
// An entry just like this new piece, which can then simply count one more. The location is part of it, or he looks in the wrong place.
// A note or a photo belongs to one piece, so a piece that has one always stays an entry of its own.
const twinOf = (p) =>
  p.note || p.photos.length
    ? undefined
    : state.stock.find(
        (x) =>
          ['m', 't', 'l', 'w', 'loc'].every((k) => x[k] === p[k]) &&
          !x.g === !p.g &&
          (x.re === 1) === (p.re === 1) &&
          x.q + p.q <= MOST &&
          x.id !== p.id,
      );
function addToTwin(x, p) {
  if (!(isSample(x) && isSample(p))) {
    const n = samplesIn(x) + samplesIn(p);
    delete x.s;
    if (n) x.sq = n;
  }
  if (p.off) passDay(x, p.q);
  mergeOrigin(x, p);
  x.q += p.q;
  x.ed = Date.now();
}
const hasFullSheet = (m, l, w) => m.full.some((f) => f[0] === Math.max(l, w) && f[1] === Math.min(l, w));
// long side against long side, so turning a piece is allowed
const neededSize = () => {
  const a = toNumber(state.find.l),
    b = toNumber(state.find.w);
  return [Math.max(a, b), Math.min(a, b)];
};
const slack = (p, [a, b]) => Math.min(longSide(p) - a, b ? shortSide(p) - b : 1e9);
const area = (p) => p.l * p.w;
// The filter "Status" of My stock. A piece can be two at once: partly reserved, or one of several alike.
// What is used isn't in the stock any more, so it is only shown when asked for.
const STATES = { free: 'Free', reserved: 'Reserved', used: 'Used' };
const suitsStatus = (st) => (p) =>
  !st.length || (st.includes('free') && freeCount(p) > 0) || (st.includes('reserved') && plannedFor(p.id).length > 0);
// how many of a piece the filter means: 1 of 3 alike may be reserved
const statusCount = (st) => (p) =>
  !st.length || (st.includes('free') && st.includes('reserved'))
    ? p.q
    : st.includes('free')
      ? freeCount(p)
      : Math.min(
          p.q,
          sum(plannedFor(p.id), (x) => x.n),
        );
const materialsInStock = () => materialNames().filter((m) => state.stock.some((p) => p.m === m)),
  thicknessesInStock = (ms) => sortedUnique(state.stock.filter((p) => allows(ms, p.m)).map((p) => p.t)),
  allThicknesses = (ms) =>
    sortedUnique([...state.mats.filter((m) => allows(ms, m.n)).flatMap((m) => m.t), ...thicknessesInStock(ms)]);
// Price per m² and product number differ by thickness and also by sheet size, so each pair has its own entry in m.buy.
// Without a sheet size the second half stays empty.
const buyKey = (t, f) => `${t}|${f ? f.join('x') : ''}`;
// cut to size is an article of its own at the supplier, dearer per m², and only some thicknesses have one
const cutKey = (t) => `${t}|cut`;
// A typed price or product number. The same as in the supplier's list, or nothing, leaves it to the list
function setOwnPrice(m, key, field, value) {
  const own = { ...m.buy?.[key], [field]: value };
  if (value === undefined || value === '' || value === listPrice(m, key)[field]) delete own[field];
  m.buy = { ...m.buy, [key]: own };
  if (!Object.keys(own).length) delete m.buy[key];
}
// the sheet sizes to ask about for one thickness; null = no particular size
const buySizes = (m, t) => (m.full.length && !m.buy?.[buyKey(t)] ? m.full : [...m.full, null]);
const forgetBuy = (m, gone) => {
  for (const k of Object.keys(m.buy || {})) if (gone(...k.split('|'))) delete m.buy[k];
};
// the lowest price per m² of a thickness, for the list: of a full sheet, or cut to size if that is all there is
const priceFrom = (m, t) => {
  const known = (keys) => keys.map((k) => priceOf(m, k).m2).filter((x) => x !== undefined),
    sheets = known(buySizes(m, t).map((f) => buyKey(t, f))),
    a = sheets.length ? sheets : known([cutKey(t)]);
  return a.length ? { low: Math.min(...a), several: new Set(a).size > 1 } : undefined;
};
// up to three pieces much like this one: thickness counts most, then size, then material; the same location only decides between equals
const similarPieces = (p) => {
  const off = (a, b) => Math.abs(a - b) / Math.max(a, b);
  return state.stock
    .filter((x) => x.id !== p.id)
    .map((x) => {
      const t = Math.abs(x.t - p.t),
        d = Math.max(off(longSide(x), longSide(p)), off(shortSide(x), shortSide(p))),
        m = x.m === p.m ? 0 : 1,
        o = x.loc === p.loc ? 0 : 1;
      return { x, k: [t > 0.5 ? (t <= 3 ? 1 : 9) : 0, d <= 0.15 ? 0 : d <= 0.4 ? 1 : t <= 0.5 && !m ? 2 : 9, m, o, d] };
    })
    .filter((a) => !a.k.includes(9))
    .sort((a, b) => {
      const i = a.k.findIndex((v, j) => v !== b.k[j]);
      return i < 0 ? 0 : a.k[i] - b.k[i];
    })
    .slice(0, 3)
    .map((a) => a.x);
};

// Hardware and paint, see supplies.js: how many there are, opened ones included
const supplyTotal = (s) => s.q + s.o;
// what came later is only added where there is some, so the samples on a phone are still recognised
const supplyLook = (s) =>
  JSON.stringify([
    ...[s.k, s.name, s.ml, s.loc, s.no, s.pics[0] || ''],
    ...(s.len || s.d || s.pics[1] ? [s.len, s.d, s.pics.slice(1)] : []),
    ...(s.base ? [s.base] : []),
    ...(s.ral ? [s.ral] : []),
  ]);
const isSampleSupply = (s) => !!s.s && s.s === supplyLook(s);
