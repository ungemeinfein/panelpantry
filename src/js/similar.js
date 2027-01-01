// Is this new hardware or paint something he already has, only written a little differently? Names are typed freely, so the same tin
// can come as "White paint", "Paint, white" or "Whitepaint 10 l". This only finds what is worth asking about, see supply-twin.js:
// nothing is ever put together without his yes.
//
// A real difference is never asked about: another size, a spray can, another colour, type, sheen, kind, head, drive, item number, or another number in the name (35 and 60 mm).
// What one of the two doesn't say is no difference. Then all words of the shorter name have to be in the other, in any order,
// where a typo or a plural doesn't count. So "White paint" is like "White wall paint", but not like "Blue paint".

// what paint comes in; everything that is counted in one of these is paint
const CONTAINERS = { bucket: tr('Bucket'), tin: tr('Tin'), can: tr('Spray can') };
const inPaint = (s) => Object.hasOwn(CONTAINERS, s.k);
// a tin and a bucket of the same size are the same paint, one of them just ticked differently
const countedAs = (s) => (s.k === 'tin' ? 'bucket' : s.k);

// Until 0.99 there were no tins, so whatever is small was entered as a bucket. Those become tins, unless they were changed after that:
// whoever makes a bucket of one again means it. Nothing has to be remembered for it, and every device and backup comes to the same result.
// Samples from before 0.79 are left alone: they go as soon as they are recognised, see samples.js
const TINS_SINCE = Date.UTC(2027, 0, 1, 12, 30);
function bucketsToTins(list) {
  for (const s of list)
    if (s.k === 'bucket' && s.ml <= MOST_TIN && Math.max(s.on || 0, s.ed || 0) < TINS_SINCE && !isSampleSupply(s))
      s.k = 'tin';
  return list;
}

const MOST_SIMILAR = 3;
const NO_MATTER = ['and', 'und', 'with', 'mit', 'for', 'fur', 'of', 'the', 'mm', 'ral'];
// how many letters are different, missing or too many
function lettersOff(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, k) => k);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let k = 1; k <= b.length; k++)
      next[k] = Math.min(next[k - 1] + 1, row[k] + 1, row[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const sameWord = (a, b) => {
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  if (short === long || (short.length > 2 && long.startsWith(short) && long.length - short.length < 3)) return true;
  return short.length > 3 && lettersOff(short, long) <= (short.length > 7 ? 2 : 1);
};
// the words and the numbers in a name, without the size that has a field of its own
function nameParts({ name, k }) {
  let t = name
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/([aou])e/g, '$1') // ue and ü are the same
    .replace(/\bral\s*\d{4}\b/g, ' ');
  if (inPaint({ k })) t = t.replace(/\d+(?:[.,]\d+)?\s*(?:ml|ltr|l|lit(?:er|re)s?)\b/g, ' ');
  if (k === 'box') t = t.replace(/(?:\bm)?\d+(?:[.,]\d+)?\s*[x×*]\s*\d+/g, ' ');
  return {
    words: (t.match(/\p{L}+/gu) || []).filter((w) => !NO_MATTER.includes(w)),
    numbers: (t.match(/\d+(?:[.,]\d+)?/g) || []).map((n) => n.replace(',', '.')),
  };
}
// how far apart two names are: 0 = the same, more = more words that only one of them has, Infinity = something else
function nameDistance(a, b) {
  const [x, y] = [nameParts(a), nameParts(b)],
    within = (p, q) => p.every((n) => q.includes(n));
  if (x.numbers.length && y.numbers.length && !within(x.numbers, y.numbers) && !within(y.numbers, x.numbers))
    return Infinity;
  const [short, long] = [x.words, y.words].sort((p, q) => p.length - q.length);
  if (!short.length) return long.length || a.name.trim().toLowerCase() !== b.name.trim().toLowerCase() ? Infinity : 0;
  const left = [...long],
    all = short.every((w) => {
      const exact = left.indexOf(w),
        at = exact < 0 ? left.findIndex((v) => sameWord(v, w)) : exact;
      if (at >= 0) left.splice(at, 1);
      return at >= 0;
    });
  if (all) return left.length;
  // written as one word, or as two
  const [p, q] = [x.words.join(''), y.words.join('')].sort((m, n) => m.length - n.length);
  if (sameWord(p, q)) return 0;
  return p.length > 5 && q.includes(p) ? 1 : Infinity;
}
// x = the new one, as it would be saved; the closest first
function similarSupplies(x, list) {
  const differ = (s, f) => s[f] && x[f] && s[f] !== x[f],
    sameKind = (s) => !hardwareKind(s) || !hardwareKind(x) || hardwareKind(s) === hardwareKind(x);
  return list
    .filter(
      (s) =>
        countedAs(s) === countedAs(x) &&
        (!inPaint(x) || s.ml === x.ml) &&
        sameKind(s) &&
        !['len', 'd', 'type', 'sheen', 'base', 'ral', 'tone', 'head', 'drive', 'pitch', 'no'].some((f) =>
          differ(s, f),
        ) &&
        !((s.ral && x.tone) || (s.tone && x.ral)) &&
        !(s.col && x.col && plainWords(s.col).join() !== plainWords(x.col).join()),
    )
    .map((s) => [x.no && s.no === x.no ? 0 : nameDistance(x, s), s])
    .filter(([far]) => far < Infinity)
    .sort((a, b) => a[0] - b[0])
    .slice(0, MOST_SIMILAR)
    .map(([, s]) => s);
}
