// Bringing together what two devices changed: base = what both last had in common, mine = this device now, theirs = the server now.
// Only one side changed something: that counts. Both changed the same detail: mine, because it arrives last. Numbers of pieces are not
// replaced but counted on, so 5 minus 1 here and minus 2 there makes 2. What one side removed stays removed.
// No screen and no network in here, so all of it can be tested.

// always the same text for the same content, whatever the order of its fields
const canon = (x) =>
  JSON.stringify(x, (k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
const alike = (a, b) => canon(a) === canon(b);
const COUNTED = ['q', 'o', 'cut', 'got', 'buy'];
// what makes an entry of a list the same one on both sides; every other list goes by the whole entry
const ENTRY = { parts: (x) => x.id, used: (x) => [x.m, x.t, x.l, x.w].join('|') };

function mergeValue(name, base, mine, theirs, counts = true) {
  if (alike(mine, base)) return theirs;
  if (alike(theirs, base)) return mine;
  if (mine === undefined || theirs === undefined) return undefined;
  if (counts && COUNTED.includes(name) && [base, mine, theirs].every((x) => typeof x === 'number'))
    return Math.max(0, theirs + mine - base); // also when both are alike: one used here and one there are two
  if (Array.isArray(mine) && Array.isArray(theirs)) return mergeList(name, base || [], mine, theirs, counts);
  if ([mine, theirs].every((x) => x && typeof x === 'object')) return mergeFields(base || {}, mine, theirs, counts);
  return mine;
}
function mergeFields(base, mine, theirs, counts) {
  const out = {};
  for (const k of unique([...Object.keys(theirs), ...Object.keys(mine)])) {
    const v = mergeValue(k, base[k] ?? (k === 'pic' ? '' : undefined), mine[k], theirs[k], counts);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
function mergeList(name, base, mine, theirs, counts) {
  const key = Object.hasOwn(ENTRY, name) && ENTRY[name];
  if (key) {
    const [b, m, t] = [base, mine, theirs].map((list) => new Map(list.map((x) => [key(x), x])));
    return unique([...t.keys(), ...m.keys()])
      .map((k) => mergeValue('', b.get(k), m.get(k), t.get(k), counts))
      .filter(Boolean);
  }
  const without = (list, gone) => {
      const left = gone.map(canon);
      return list.filter((x) => {
        const at = left.indexOf(canon(x));
        if (at >= 0) left.splice(at, 1);
        return at < 0;
      });
    },
    out = without(theirs, without(base, mine));
  for (const x of without(mine, base)) if (name === 'plan' || !out.some((y) => alike(x, y))) out.push(x);
  if (name === 't' || name === 'gone') out.sort((a, b) => a - b);
  return name === 'plan' ? onePlaceEach(out) : out;
}
// Both sides put a cut on the same sheet: the cuts that were there before would now be in the plan twice. The label tells.
const onePlaceEach = (plan) => {
  const seen = new Set();
  return plan
    .map((s) => ({
      ...s,
      cuts: s.cuts.filter((c) => {
        const k = c[5] && `${c[4]}|${c[5]}`;
        if (k && seen.has(k)) return false;
        seen.add(k);
        return true;
      }),
    }))
    .filter((s, i) => s.cuts.length || s.whole || !plan[i].cuts.length);
};
// one item, or null where it doesn't exist (any more). kind = the letter its key starts with, see sync.js
function mergeItem(kind, base, mine, theirs) {
  [base, mine, theirs] = [base, mine, theirs].map((x) => withoutSample(kind, x)); // see samples.js
  // a sample project taken away here, and there somebody has made it his own meanwhile
  if (kind === 'p' && base && (!mine || !theirs) && looksLikeSample(base)) return mine || theirs;
  if (alike(mine, base)) return theirs;
  if (alike(theirs, base)) return mine;
  if (!base && alike(mine, theirs)) return mine;
  if (!mine || !theirs) {
    // one side used the last of it, the other added some: those are still there
    const x = mine || theirs;
    if (!base) return x;
    return kind === 's' && x.q > base.q
      ? { ...x, q: x.q - base.q, gone: sortedUnique([...(x.gone || []), ...endsOf(base)]) }
      : null;
  }
  // a task that is ready-made on both: the later tick counts
  if (kind === 't' && !base) return mine.last > theirs.last ? mine : theirs;
  const out = mergeFields(base || {}, mine, theirs, kind !== 'm');
  return kind === 's' && !out.q ? null : out;
}
