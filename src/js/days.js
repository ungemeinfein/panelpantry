// What went on in the workshop, day by day: a quiet record beside the stock, for the statistics page (statistics.js) and nothing else.
//
//   state.days  one entry per day on which something changed: d = the day, and what changed on it, each with how much it came to in the end:
//               w   pieces by id, in mm²: added, or corrected. What was used is in state.uses, with its own time
//               s   hardware and paint by id|size: size = ml of a bucket or spray can, or piece or box; +2 = two more, -1 = one fewer
//               l   what was put on the shopping list, taken off or bought: u<id> supply, x<id> other item, p<id> project
//
// Nobody calls this when something changes. noteDay() compares with what was there the last time the app saved, so no way of adding or
// using something can be forgotten, and a slip that is put right the same day leaves nothing behind. It must not see what comes from
// elsewhere, as another device has noted that already: forgetDay() after anything that replaces the stock.
// All numbers, so what two devices noted on the same day is simply added up, see mergeDay().

let dayBase = null;
const forgetDay = () => (dayBase = null);
const ownLook = () => ({
  w: new Map(state.stock.map((p) => [p.id, area(p) * p.q])),
  s: new Map(state.supplies.map((s) => [s.id, supplyTotal(s)])),
  l: new Map([
    ...state.supplies.filter((s) => s.low).map((s) => ['u' + s.id, s.want || 1]),
    ...state.extras.map((x) => ['x' + x.id, x.at ? 0 : 1]),
    ...state.projects
      .filter((pr) => pr.parts.some((x) => x.buy || x.got))
      .map((pr) => ['p' + pr.id, pr.parts.map((x) => [x.buy || 0, x.got || 0]).join()]),
  ]),
});
function noteDay() {
  if (isGuest()) return;
  const now = ownLook(),
    was = dayBase;
  dayBase = now;
  if (!was) return;
  const day = { w: {}, s: {}, l: {} };
  for (const p of state.stock) {
    const known = was.w.has(p.id);
    if (!known && p.off) continue; // an offcut was here all along
    if (now.w.get(p.id) !== was.w.get(p.id)) day.w[p.id] = now.w.get(p.id) - (was.w.get(p.id) || 0);
  }
  for (const s of state.supplies)
    if (now.s.get(s.id) !== (was.s.get(s.id) || 0))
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

// Deleted, so it was never there: what these pieces brought into the record goes. What was used of them before really was there and stays.
function forgetPiece(p) {
  const days = state.days.filter((x) => x.w[p.id]),
    gone = area(p) * p.q,
    since = state.days.map((x) => x.d).sort()[0] || '9999';
  let left = sum(days, (x) => x.w[p.id]) - gone; // came in, but was used: that much has to stay
  for (const x of days) {
    const stays = Math.max(0, Math.min(left, x.w[p.id]));
    left -= stays;
    if (stays) x.w[p.id] = stays;
    else delete x.w[p.id];
  }
  // An offcut was never noted as new, so it leaves as a correction of today. Older than the record: nothing in there is about it
  if (left >= 0 || !(p.off || (p.on > 0 && dayOf(new Date(p.on)) >= since))) return;
  const d = dayOf(),
    today = state.days.find((x) => x.d === d) || { d, w: {}, s: {}, l: {} };
  if (!state.days.includes(today)) state.days.push(today);
  today.w[p.id] = left;
}
const forgetSupply = (s) => {
  for (const x of state.days) for (const k in x.s) if (k.startsWith(`${s.id}|`) && x.s[k] > 0) delete x.s[k];
};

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
    if (added(p) && !p.off) {
      const x = at(dayOf(new Date(p.on)));
      x.n++;
      x.in += area(p) * p.q;
      x.net += area(p) * p.q;
    }
  for (const s of state.supplies) if (added(s)) at(dayOf(new Date(s.on))).n++;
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
  return { days, from: since === '9999' ? dayNo(dayOf()) : dayNo(since) };
}
