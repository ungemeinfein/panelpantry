// Several alike in one entry share a number, M33, and each has an ending of its own: M33-1, M33-2 and so on. They still count as one
// entry with a quantity; the ending only says which board is meant. No screen involved.
//
//   gone   on a piece: the endings that are used up. The entry has the first q numbers that are not in it, so M33-3 stays M33-3 when
//          M33-2 is used, and no ending is ever given twice. Nothing else is saved, and entries from before 0.94 need no conversion.
//   e      on an entry of a project's plan: which board is reserved. Missing or used up = the first one that nobody else has.
//   ends   on a copy of a piece and in state.uses: the boards it is about, when it isn't the whole entry
//
// A piece that always was the only one has no ending. If more are added later, it counts as -1, whether or not that is written on it.
// Boards of an entry are interchangeable. So where somebody takes another one than the app would, they only swap places, see giveEnds():
// what is reserved stays reserved, on a board that is still there.

const endsOf = (p) => {
  if (p.ends) return [...p.ends];
  const out = [];
  for (let n = 1; out.length < p.q; n++) if (!p.gone?.includes(n)) out.push(n);
  return out;
};
const hasEnds = (p) => !!p.no && (p.ends ? p.ends.length > 0 : p.q > 1 || !!p.gone?.length);
const endLabel = (p, e) => (hasEnds(p) ? `${p.no}-${e}` : p.no || '');
// the same piece, but only about these boards of it
const withEnds = (p, ends) => (hasEnds(p) ? { ...p, ends } : p);
// for a tag in a list: the number that all of them share, or the whole label where it is about one
const shortLabel = (p) => (hasEnds(p) && endsOf(p).length === 1 ? endLabel(p, endsOf(p)[0]) : p.no || '');
// all of them: "M33-1 to M33-3, M33-5"
const endsText = (p) => {
  if (!hasEnds(p)) return p.no || '';
  const rows = [];
  for (const e of endsOf(p)) rows.at(-1)?.at(-1) === e - 1 ? rows.at(-1).push(e) : rows.push([e]);
  return rows
    .flatMap((r) => (r.length > 2 ? [tr`${endLabel(p, r[0])} to ${endLabel(p, r.at(-1))}`] : r.map((e) => endLabel(p, e))))
    .join(', '); // prettier-ignore
};
// the n that were added last: a new one always gets a higher number than those before
const newestEnds = (p, n) => withEnds(p, endsOf(p).slice(-n));
// These boards leave the entry; with none left it is up to the caller to take it out of the stock
function takeEnds(p, ends) {
  p.gone = sortedUnique([...(p.gone || []), ...ends]);
  p.q -= ends.length;
}
// Says for each sheet of sheetsOf() which board it is: e, as reserved, and the others in order
function nameSheets(p, sheets) {
  const free = endsOf(p);
  for (const k of sheets) {
    const at = free.indexOf(k.on.map((o) => o.s.e).find((e) => free.includes(e)));
    if (at >= 0) [k.e] = free.splice(at, 1);
  }
  for (const k of sheets) k.e ??= free.shift();
  return sheets;
}
// What is reserved remembers its board from now on. Only as part of something he does, never while tidying up: two devices that both
// note it on their own would look as if each had reserved one more.
function keepEnds(p, sheets = sheetsOf(p)) {
  if (hasEnds(p)) for (const k of sheets) for (const o of k.on) o.s.e = k.e;
}
// mine, some of all the sheets of a piece, are to be these boards: they swap with whoever had them
function giveEnds(p, all, mine, ends) {
  const wanted = ends.filter((e) => !mine.some((k) => k.e === e));
  for (const k of mine.filter((k) => !ends.includes(k.e))) {
    const other = all.find((o) => o.e === wanted[0]);
    if (!other) break;
    wanted.shift();
    [k.e, other.e] = [other.e, k.e];
  }
  keepEnds(p, all);
}
// The quantity was corrected by hand: the last ones that nobody has reserved are not there any more
function endsToDrop(p, n) {
  const sheets = sheetsOf(p).sort((a, b) => !!a.on.length - !!b.on.length || b.e - a.e);
  return sheets.slice(0, n).map((k) => k.e);
}
const readEnds = (list) =>
  Array.isArray(list) ? sortedUnique(list.filter((e) => Number.isInteger(e) && e > 0 && e < 1e5)).slice(0, 2000) : [];
