// What went on in the workshop, day by day: a quiet record beside the stock, for the statistics page (statistics.js) and nothing else.
//
//   state.days  one entry per day on which something changed: d = the day, and what changed on it, each with how much it came to in the end:
//               w   pieces by id, in mm²: added, or corrected. What was used is in state.uses, with its own time
//               s   hardware and paint by id|size: size = ml of a bucket, or piece or box; +2 = two more, -1 = one fewer
//               l   what was put on the shopping list, taken off or bought: u<id> supply, x<id> other item, p<id> project
//
// Nobody calls this when something changes. noteDay() compares with what was there the last time the app saved, so no way of adding or
// using something can be forgotten, and a slip that is put right the same day leaves nothing behind. It must not see what comes from
// elsewhere, as another device has noted that already: forgetDay() after anything that replaces the stock.
// All numbers, so what two devices noted on the same day is simply added up, see mergeDay(). Samples are left out.

let dayBase = null;
const forgetDay = () => (dayBase = null);
const ownLook = () => ({
  w: new Map(state.stock.map((p) => [p.id, area(p) * p.q])),
  s: new Map(state.supplies.map((s) => [s.id, supplyTotal(s)])),
  l: new Map([
    ...state.supplies.filter((s) => s.low && !isSampleSupply(s)).map((s) => ['u' + s.id, s.want || 1]),
    ...state.extras.map((x) => ['x' + x.id, x.at ? 0 : 1]),
    ...state.projects
      .filter((pr) => !isSampleProject(pr) && pr.parts.some((x) => x.buy || x.got))
      .map((pr) => ['p' + pr.id, pr.parts.map((x) => [x.buy || 0, x.got || 0]).join()]),
  ]),
});
function noteDay() {
  const now = ownLook(),
    was = dayBase;
  dayBase = now;
  if (!was) return;
  const day = { w: {}, s: {}, l: {} };
  for (const p of state.stock) {
    const known = was.w.has(p.id);
    if (!known && (p.off || isSample(p))) continue; // an offcut was here all along
    if (now.w.get(p.id) !== was.w.get(p.id)) day.w[p.id] = now.w.get(p.id) - (was.w.get(p.id) || 0);
  }
  for (const s of state.supplies)
    if (now.s.get(s.id) !== (was.s.get(s.id) || 0) && !isSampleSupply(s))
      day.s[`${s.id}|${s.ml || s.k}`] = now.s.get(s.id) - (was.s.get(s.id) || 0);
  for (const k of new Set([...now.l.keys(), ...was.l.keys()])) if (now.l.get(k) !== was.l.get(k)) day.l[k] = 1;
  if (!['w', 's', 'l'].some((k) => Object.keys(day[k]).length)) return;
  const d = dayOf(),
    at = state.days.findIndex((x) => x.d === d);
  if (at < 0) state.days.push({ d, ...day });
  else state.days[at] = mergeDay(d, null, state.days[at], day);
}
// n pieces are about to be used, which goes into state.uses, or an offcut is about to join others like it: neither is something new
const passDay = (p, n) => dayBase?.w.has(p.id) && dayBase.w.set(p.id, dayBase.w.get(p.id) + area(p) * n);

// what mine and theirs both add to what they had in common
function mergeDay(d, base, mine, theirs) {
  const out = { d };
  for (const k of ['w', 's', 'l']) {
    out[k] = {};
    for (const id of unique([base, mine, theirs].flatMap((x) => Object.keys(x?.[k] || {})))) {
      const n = (mine?.[k]?.[id] || 0) + (theirs?.[k]?.[id] || 0) - (base?.[k]?.[id] || 0);
      if (n) out[k][id] = n;
    }
  }
  return out;
}
// Undo puts back the days as they were. One that was noted since then stays, but empty: the server knows it already
function restoreDays(days) {
  const gone = state.days.filter((x) => !days.some((y) => y.d === x.d));
  state.days = [...days, ...gone.map((x) => mergeDay(x.d, null, null, null))];
}
// from a backup file: only what the app knows
const readDays = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((x) => isDay(x?.d))
    .map((x) => {
      const only = (o, key) =>
        Object.fromEntries(Object.entries(o || {}).filter(([k, n]) => key.test(k) && Number.isFinite(n)));
      return { d: x.d, w: only(x.w, /^\d+$/), s: only(x.s, /^\d+\|(\d+|piece|box)$/), l: only(x.l, /^[uxp]\d+$/) };
    })
    .filter((x, i, all) => all.findIndex((y) => y.d === x.d) === i);

// ---- what came of it

const DAY_MS = 864e5;
// days as numbers, so that weeks can be counted without tripping over summer time. 0 was a Thursday
const dayNo = (d) => Math.round(Date.parse(d) / DAY_MS),
  dayFrom = (n) => new Date(n * DAY_MS).toISOString().slice(0, 10),
  weekdayOf = (n) => (n + 3) % 7; // 0 = Monday

// Half a year of made-up history, so that the statistics have something to show while the app is tried out. It is worked out here and
// never saved, sent or backed up, so it can't get mixed up with real days, and it is there only as long as the samples are:
// "Remove samples" takes it away. Always the same, as the numbers come from a fixed start.
const MADE_UP = ['2026-07-01', '2026-12-28'];
let madeUp = null;
function madeUpDays() {
  if (madeUp) return madeUp;
  let seed = 20261230,
    store = 46e6; // mm² in the made-up rack, which decides when wood is delivered
  const chance = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    },
    [from, to] = MADE_UP.map(dayNo),
    // how busy he was: holidays in August, a big kitchen in autumn, everything has to be done before Christmas
    mood = (d) =>
      d >= '2026-12-23' ? 0 : d >= '2026-11-30' ? 1.5 : d >= '2026-10-01' && d < '2026-10-24' ? 1.35 : d >= '2026-08-08' && d < '2026-08-24' ? 0 : 0.8; // prettier-ignore
  madeUp = new Map();
  for (let n = from; n <= to; n++) {
    const d = dayFrom(n),
      week = [0.9, 1, 0.75, 1, 1.15, 0.45, 0][weekdayOf(n)],
      busy = mood(d) * week * (0.25 + 1.2 * chance());
    if (busy < 0.32) continue;
    const day = { n: Math.round(1 + busy * 5), in: 0, out: Math.round(busy * (0.5 + chance()) * 17) * 1e5, mlOut: 0 };
    day.out = Math.min(day.out, store);
    store -= day.out;
    if (store < 30e6 && weekdayOf(n) < 5) {
      day.in = [3125000, 5796000, 4500000][n % 3] * 5;
      day.n += 3;
      store += day.in;
    }
    if (chance() < 0.3) day.mlOut = [375, 750, 750, 1000, 2500][Math.floor(chance() * 5)];
    madeUp.set(n, { ...day, net: day.in - day.out });
  }
  return madeUp;
}
// Everything known, by day number: n = how many different things changed, in and out = wood in mm², net = what that did to the stock,
// mlOut = liquids used up. from = since when it can be told how much wood there was
function workshopDays() {
  const days = new Map(),
    at = (d) => {
      const n = dayNo(d);
      if (!days.has(n)) days.set(n, { n: 0, in: 0, out: 0, net: 0, mlOut: 0 });
      return days.get(n);
    },
    since = state.days.map((x) => x.d).sort()[0] || '9999',
    added = (x) => x.on > 0 && dayOf(new Date(x.on)) < since; // before there was a record: only what is still there is known
  for (const p of state.stock)
    if (added(p) && !p.off && !isSample(p)) {
      const x = at(dayOf(new Date(p.on)));
      x.n++;
      x.in += area(p) * p.q;
      x.net += area(p) * p.q;
    }
  for (const s of state.supplies) if (added(s) && !isSampleSupply(s)) at(dayOf(new Date(s.on))).n++;
  for (const { d, w, s, l } of state.days) {
    const wood = Object.values(w),
      things = wood.length + Object.keys(s).length + Object.keys(l).length;
    if (!things) continue;
    const x = at(d);
    x.n += things;
    x.in += sum(wood, (a) => Math.max(0, a));
    x.net += sum(wood, (a) => a);
    x.mlOut += sum(Object.entries(s), ([k, n]) => Math.max(0, -n) * toNumber(k.split('|')[1]));
  }
  for (const u of state.uses) {
    const x = at(dayOf(new Date(u.on))),
      a = area(u) * u.q - (u.back || 0);
    x.n++;
    x.out += a;
    x.net -= a;
  }
  const samples = hasSamples();
  if (samples)
    for (const [n, day] of madeUpDays()) {
      const x = at(dayFrom(n));
      for (const k in day) x[k] += day[k];
    }
  return { days, from: samples ? dayNo(MADE_UP[0]) : since === '9999' ? dayNo(dayOf()) : dayNo(since), samples };
}
