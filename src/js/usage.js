// What was taken from the stock and when, so that a year can later be summed up: how much of the wood was reclaimed.
//
//   state.uses  one entry per "I used it" or cut sheet: on = when, in ms, m, t, l, w, q as for pieces, pr = id of the project, if any,
//               re and off as they were on the piece, back = mm² that came back into the stock as offcuts.
//
// What was really used is l * w * q - back; an offcut has an entry of its own once it is used too. Samples are left out.
// A piece's re: 1 = reclaimed, 0 = not, missing = never asked, as on everything from before 0.24. Missing never counts as new.
// off 1 = an offcut that this app saw being cut. It keeps the re of its sheet, so an offcut of new material is not reclaimed.

const originOf = (p) => ({ ...(p.re !== undefined && { re: p.re }), ...(p.off && { off: 1 }) });
// call it before the stock changes; returns what logOffcut() needs to find the entry again
function logUse(p, n, pr) {
  const own = Math.min(n, p.q - samplesIn(p));
  if (own < 1) return 0;
  const { m, t, l, w } = p,
    on = Math.max(Date.now(), (state.uses.at(-1)?.on || 0) + 1);
  state.uses.push({ on, m, t, l, w, q: own, ...originOf(p), ...(pr && { pr: pr.id }) });
  return on;
}
function logOffcut(on, p) {
  const u = on && state.uses.find((u) => u.on === on);
  if (u) u.back = Math.min(area(u) * u.q, (u.back || 0) + area(p) * p.q);
}
// a project's number can be given again, so its entries must not point to it once it is deleted
const forgetProject = (id) => {
  for (const u of state.uses) if (u.pr === id) delete u.pr;
};
// two alike counted as one entry: it only says what is true of both
function mergeOrigin(x, p) {
  if (x.re !== p.re) delete x.re;
  if (!p.off) delete x.off;
}
// from a backup file: only what the app knows
const readOrigin = (p) => ({ ...([0, 1].includes(p.re) && { re: p.re }), ...(p.off && { off: 1 }) });
function readUses(list, projectIds) {
  return (Array.isArray(list) ? list : [])
    .filter(Boolean)
    .map((u) => {
      const size = { l: toNumber(u.l), w: toNumber(u.w), q: Math.min(MOST, Math.floor(toNumber(u.q))) },
        back = Math.min(area(size) * size.q, toNumber(u.back));
      return {
        on: Math.min(toNumber(u.on), 8e15),
        m: String(u.m ?? '').slice(0, 80),
        t: toNumber(u.t),
        ...size,
        ...readOrigin(u),
        ...(projectIds.has(u.pr) && { pr: projectIds.get(u.pr) }),
        ...(back && { back }),
      };
    })
    .filter((u) => u.on && u.m && u.t && u.l && u.w && u.q);
}
