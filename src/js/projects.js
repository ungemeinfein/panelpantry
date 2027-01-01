// Projects: the parts one build needs, which sheets they are cut from, and what has to be bought.
//
//   state.projects  id, name, client, date as 2026-12-31 (the day it was created, until someone changes it), pic = key of its picture in
//                   state.pics, due = promised delivery, a day or empty, note = missing or empty for none, on 1 = in progress, 0 = planning, done 1 = done and in the archive,
//                   parts, plan,
//                   used = what was taken from the stock for it, skip = ids of pieces he doesn't want to use for it
//                   let = the letters its cuts are labelled with, see "Labels" below
//                   loose 1 = no project at all: it only holds what is on the shopping list for nothing in particular
//   a part          id, name, m, t, l, w, q as for pieces, l the longer side; cut = how many are cut from stock, got = how many
//                   are bought (at, tk = when and how many were ticked last, see extras.js), buy = how many are on the shopping list. What is left over was not checked against the stock yet.
//   plan            one entry per sheet: p = id of the piece, cuts = [x, y, length along it, width across it, id of the part, its
//                   number in the label]. The last one is missing until tidyProjects() has seen the cut.
//                   Only the cuts are reserved, the rest of the sheet stays free for others.
//                   whole 1 = reserved by hand, with or without cuts: all of the sheet that nobody else has reserved
//                   tight 1 = didn't seem to fit beside what others have reserved, and he wanted it anyway
//
// "Reserved" is never a state of a piece, only this link to it. So 2 of 5 alike can be reserved, and nothing has to be kept in step.
// A reservation holds a size, not a place: where it is drawn is an example, found by layOut(). That tries one simple arrangement, not
// every way to turn and shift things, and knows nothing of the grain. He may well cut elsewhere, so it warns and never refuses.

const projectById = (id) => state.projects.find((pr) => pr.id === id);
// today, or another moment, as the phone's own calendar has it
const dayOf = (at = new Date()) =>
  [at.getFullYear(), at.getMonth() + 1, at.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const isDay = (x) => /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x));
const dayText = (day) =>
  new Date(day + 'T12:00').toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });
// where there is little room
const dayTextShort = (day) =>
  new Date(day + 'T12:00').toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
const newestFirst = (list) => [...list].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
// those in progress first
const activeProjects = () =>
    newestFirst(state.projects.filter((pr) => !pr.done && !pr.loose)).sort((a, b) => b.on - a.on),
  archivedProjects = () => newestFirst(state.projects.filter((pr) => pr.done));
// projects from earlier versions had less, at first only a name
function completeProjects() {
  for (const pr of state.projects) {
    pr.client ??= '';
    pr.pic ??= '';
    pr.done ??= 0;
    pr.on ??= 0;
    pr.due ??= '';
    pr.used ??= [];
    pr.date ??= dayOf();
  }
}
// the one picked last: "Reserve" goes to it until another one is picked
const workProject = () => projectById(state.work);
const currentProject = () => projectById(state.pr);
const sum = (list, value) => list.reduce((n, x) => n + value(x), 0);
const plannedCount = (pr, id) => sum(pr.plan, (s) => s.cuts.filter((c) => c[4] === id).length);
const partStatus = (pr, x) => {
  const planned = plannedCount(pr, x.id);
  return { planned, cut: x.cut, got: x.got, buy: x.buy, open: x.q - x.cut - x.got - x.buy - planned };
};
const projectStatus = (pr) => {
  const all = pr.parts.map((x) => partStatus(pr, x));
  return Object.fromEntries(
    ['planned', 'cut', 'got', 'buy', 'open']
      .map((k) => [k, sum(all, (s) => s[k])])
      .concat([['q', countPieces(pr.parts)]]),
  );
};
// which projects a piece is reserved for, and how many of it
const plannedFor = (id, except) =>
  isGuest()
    ? plannedByOthers(pieceById(id))
    : state.projects
        .filter((pr) => pr.id !== except)
        .map((pr) => ({ pr, n: pr.plan.filter((s) => s.p === id).length }))
        .filter((x) => x.n);

const overlap = ([a, b, l, w], [x, y, k, h]) =>
  a < x + k + sawWidth() - ROUNDING &&
  x < a + l + sawWidth() - ROUNDING &&
  b < y + h + sawWidth() - ROUNDING &&
  y < b + w + sawWidth() - ROUNDING;
const inside = (p, cuts) =>
  cuts.every(([x, y, l, w]) => x + l <= longSide(p) + ROUNDING && y + w <= shortSide(p) + ROUNDING);
// cuts of one sheet with less than the saw takes between them: planned for a thinner blade, and there is no room to move them apart
const crowded = (cuts) => cuts.some((c, i) => cuts.slice(i + 1).some((t) => overlap(c, t)));
const moveCuts = (cuts, dx, dy) => cuts.map(([x, y, ...more]) => [x + dx, y + dy, ...more]);
const reach = (cuts, k) => Math.max(0, ...cuts.map((c) => c[k] + c[k + 2])); // k 0 = along the sheet, 1 = across
const toOrigin = (cuts) => moveCuts(cuts, -Math.min(...cuts.map((c) => c[0])), -Math.min(...cuts.map((c) => c[1])));
const toFarCorner = (p, cuts) => moveCuts(cuts, longSide(p) - reach(cuts, 0), shortSide(p) - reach(cuts, 1));
const wantOf = (cuts) => {
  const out = [];
  for (const [, , a, b, id] of cuts) {
    const same = out.find((x) => x.id === id);
    same ? same.n++ : out.push({ id, l: Math.max(a, b), w: Math.min(a, b), n: 1 });
  }
  return out;
};
// Labels. Every reserved cut has one, so it can be told apart on the drawing and found in a list: MB3 = the third cut of "Murphy bed".
// It stays the same when other cuts are used or released, and is never given again: state.given remembers the last number for each pair
// of letters, also of projects that are deleted. Which kinds of names there are: see numbers.js.
// The letters are taken from the project's name and can be changed in its details. No two projects at work have the same.
const lettersTaken = (pr, letters) => state.projects.some((o) => o !== pr && !o.done && o.let === letters);
const freeLetters = (pr, letters) =>
  !sheetPair(letters) &&
  !lettersTaken(pr, letters) &&
  Math.max(state.given[letters] || 0, givenOnline(letters)) < MOST_NUMBER - MOST;
function lettersFor(pr) {
  const words = pr.name.normalize('NFD').replace(/[^a-z\s-]/gi, '').toUpperCase().split(/[\s-]+/).filter(Boolean), // prettier-ignore
    all = words.join('') || 'A',
    abc = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],
    tries = [
      words.length > 1 ? words[0][0] + words[1][0] : all.slice(0, 2),
      ...[...all.slice(1)].map((c) => all[0] + c),
      ...abc.flatMap((a) => abc.map((b) => a + b)),
    ];
  return tries.find((x) => freeLetters(pr, x)) || 'AA';
}
const readLetters = (x) => String(x ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2); // prettier-ignore
const cutLabel = (pr, c) => `${pr.let || ''}${c[5] || ''}`;
// what one cut is called behind the scenes
const cutKeyOf = (pr, c) => `${pr.id}-${c[4]}-${c[5]}`;
const cutsOf = (pr) => pr.plan.flatMap((s) => s.cuts);
// with other letters the numbers start again after the last one that was given with those
function setLetters(pr, letters) {
  if (pr.let === letters) return;
  pr.let = letters;
  if (state.given[letters] || countedOnline(letters)) for (const c of cutsOf(pr)) c.splice(5);
}
// Returns how many labels were given. While syncing, letters that other devices know, too, have numbers in blocks, see sync.js.
function labelCuts() {
  let labelled = 0;
  for (const pr of state.projects) {
    if (pr.loose || pr.done) continue;
    const at = (c) => pr.parts.findIndex((x) => x.id === c[4]),
      cuts = cutsOf(pr).sort((a, b) => at(a) - at(b)), // the same size gets numbers in a row
      seen = new Set();
    if (!pr.let || lettersTaken(pr, pr.let)) setLetters(pr, lettersFor(pr));
    if ((state.given[pr.let] || 0) + cuts.filter((c) => !c[5]).length > MOST_NUMBER || usedUpOnline(pr.let))
      setLetters(pr, lettersFor(pr));
    for (const c of cuts) seen.has(c[5]) ? c.splice(5) : c[5] && seen.add(c[5]);
    let last = Math.max(state.given[pr.let] || 0, ...seen);
    for (const c of cuts) {
      if (c[5]) continue;
      const n = countedOnline(pr.let) ? takeNumber(pr.let) : last + 1;
      if (!n) break;
      c[5] = n;
      last = Math.max(last, n);
      labelled++;
    }
    if (last) state.given[pr.let] = last;
  }
  return labelled;
}
// the same cuts arranged anew keep their labels
const keepLabels = (cuts, old) => {
  const left = [...old];
  return cuts.map((c) => {
    const at = left.findIndex((o) => o[4] === c[4]),
      [o] = at < 0 ? [] : left.splice(at, 1);
    return o?.[5] ? [...c.slice(0, 5), o[5]] : c;
  });
};
// what is reserved on one sheet: [x, y, length, width, its label, its key]
const takenOn = (sheet) =>
  sheet.on.flatMap(({ pr, cuts }) => cuts.map((c) => [...c.slice(0, 4), cutLabel(pr, c), cutKeyOf(pr, c)]));
const isWhole = (sheet) => sheet.on.some((o) => o.s.whole);
// Spreads the plan entries of one piece over its sheets, several projects on one where they fit. entries = [{ pr, s }].
// Returns the sheets, each with on = [{ pr, s, cuts, tight }]. An entry that finds no sheet is in none of them.
function layOut(p, entries) {
  const sheets = Array.from({ length: p.q }, () => ({ on: [] }));
  for (const { pr, s } of [...entries].sort((a, b) => (a.s.whole || 0) - (b.s.whole || 0))) {
    const open = sheets.filter((k) => !k.on.some((o) => o.pr === pr || o.s.whole)),
      empty = open.find((k) => !k.on.length),
      started = open.filter((k) => k.on.length),
      put = (k, cuts, tight) => k.on.push({ pr, s, cuts, tight });
    if (s.cuts.length) {
      const ok = inside(p, s.cuts),
        as = ok && started.find((k) => !s.cuts.some((c) => takenOn(k).some((t) => overlap(c, t))));
      if (as) {
        put(as, s.cuts);
        continue;
      }
      const cuts = empty && (ok ? s.cuts : keepLabels(fillSheet(p, wantOf(s.cuts)).cuts, s.cuts));
      if (cuts?.length) {
        put(empty, cuts);
        continue;
      }
      const beside = started
        .map((k) => ({ k, cuts: fillSheet(p, wantOf(s.cuts), takenOn(k)).cuts }))
        .find((x) => x.cuts.length === s.cuts.length);
      if (beside) {
        put(beside.k, keepLabels(beside.cuts, s.cuts));
        continue;
      }
      if (
        s.tight &&
        started.length &&
        reach(toOrigin(s.cuts), 0) <= longSide(p) &&
        reach(toOrigin(s.cuts), 1) <= shortSide(p)
      ) {
        put(started[0], toFarCorner(p, toOrigin(s.cuts)), 1);
        continue;
      }
    }
    if (s.whole && open.length) put(empty || open[0], []);
  }
  for (const { on } of sheets) if (on.length === 1 && on[0].cuts.length) on[0].cuts = toOrigin(on[0].cuts);
  return nameSheets(p, sheets);
}
const sheetsOf = (p, except) =>
  p.held
    ? nameSheets(p, sheetsHeld(p))
    : layOut(
        p,
        state.projects
          .filter((pr) => pr.id !== except)
          .flatMap((pr) => pr.plan.filter((s) => s.p === p.id).map((s) => ({ pr, s }))),
      );
// too little left to count as free: less than this share of the sheet, in one block
const SCRAP = 0.05;
const isUsable = (p, sheet) => !isWhole(sheet) && Math.max(...roomBeside(p, takenOn(sheet)).flat().map((r) => r[2] * r[3])) >= SCRAP * area(p); // prettier-ignore
// how many of a piece still have something free
// how many of them are reserved completely, and how many in part
const reservedCount = (p, except) => {
  const sheets = sheetsOf(p, except),
    full = sheets.filter((k) => !isUsable(p, k)).length;
  return { full, partly: sheets.filter((k) => k.on.length).length - full };
};
const freeCount = (p, except) => sheetsOf(p, except).filter((k) => isUsable(p, k)).length;
// Where c cuts of one size could go, on a sheet that is started already if possible. Returns the sheet, the cuts, and tight when
// they don't seem to fit beside what is reserved. pr = whose own reserved sheets are fine, too.
function placeWanted(p, n, c, pr) {
  const all = sheetsOf(p),
    mine = (k) => k.on.some((o) => o.pr === pr),
    open = all.filter((k) => !k.on.some((o) => o.s.whole && o.pr !== pr)),
    order = [...open.filter(mine), ...open.filter((k) => k.on.length && !mine(k)), ...open.filter((k) => !k.on.length)],
    alone = cutPlaces(cutLayout(p, n), c);
  for (const k of order) {
    const taken = takenOn(k),
      cuts = taken.length ? fillSheet(p, [{ id: 0, l: n[0], w: n[1], n: c }], taken).cuts : alone;
    if (cuts.length === c) return { sheet: k, cuts };
  }
  if (order.length) return { sheet: order[0], cuts: toFarCorner(p, alone), tight: 1 };
  return { sheet: all[0], cuts: alone, gone: 1 };
}
// The sheets of a piece for a search, those that are alike together: q of them hold cap cuts each. Reserved ones come last.
function roomsOf(p, n) {
  const most = cutLayout(p, n).cap,
    rooms = sheetsOf(p).map((k) => {
      const taken = takenOn(k),
        cap = isWhole(k)
          ? 0
          : taken.length
            ? fillSheet(p, [{ id: 0, l: n[0], w: n[1], n: most }], taken).cuts.length
            : most;
      return { p, q: 1, cap: cap || most, tier: cap ? sheetTier(p, taken) : 3 };
    }),
    out = [];
  for (const r of rooms) {
    const same = out.find((o) => o.cap === r.cap && o.tier === r.tier);
    same ? same.q++ : out.push(r);
  }
  return out.sort((a, b) => a.tier - b.tier);
}
const heldCount = (pr, id) => pr.plan.filter((s) => s.p === id).length;
// ends = which boards, if he said so
function reservePiece(pr, p, n, ends = []) {
  const mine = [];
  keepEnds(p);
  for (let i = 0; i < n; i++) {
    // untouched ones first; if there are cuts for this very project on the last one, it now has the rest as well
    const free = sheetsOf(p).filter((k) => isUsable(p, k)),
      own = free.every((k) => k.on.some((o) => o.pr === pr)) && free[0]?.on.find((o) => o.pr === pr).s;
    if (own) own.whole = 1;
    else pr.plan.push({ p: p.id, cuts: [], whole: 1 });
    mine.push(own || pr.plan.at(-1));
  }
  chooseEnds(p, mine, ends);
  pr.skip = pr.skip.filter((id) => id !== p.id);
}
// These entries of the plan are on exactly these boards, or without any given they stay where they are
function chooseEnds(p, entries, ends = []) {
  const all = sheetsOf(p),
    mine = all.filter((k) => k.on.some((o) => entries.includes(o.s)));
  giveEnds(p, all, mine, ends.length === mine.length ? ends : mine.map((k) => k.e));
}
// which board an entry of the plan is on
const endOf = (p, s) => sheetsOf(p).find((k) => k.on.some((o) => o.s === s))?.e;
// the part of a project that n more cuts of this size on p belong to: one it has and still needs, or else a new one
function partFor(pr, p, [l, w], n) {
  let part = pr.parts.find((x) => kindOf(x) === kindOf(p) && x.l === l && x.w === w);
  if (!part) part = addPart(pr, { name: '', m: p.m, t: p.t, l, w, q: 0 });
  const { open, buy } = partStatus(pr, part);
  part.q += Math.max(0, n - open - buy);
  return part;
}
// Only cuts of a known size, c on each of q sheets. They become a part of the project, see partFor().
// Returns whether it may be tight.
function reserveCuts(pr, p, [l, w], c, q) {
  const part = partFor(pr, p, [l, w], c * q);
  keepEnds(p);
  let tight = false;
  for (let i = 0; i < q; i++) {
    const place = placeWanted(p, [l, w], c, pr);
    if (place.gone) break;
    let s = place.sheet.on.find((o) => o.pr === pr)?.s;
    if (!s) pr.plan.push((s = { p: p.id, cuts: [] }));
    s.cuts.push(...place.cuts.map((x) => [...x.slice(0, 4), part.id]));
    if (place.tight) {
      tight = !!(s.tight = 1);
      for (const o of place.sheet.on) o.s.tight = 1; // or the others would find no place any more and be dropped
    }
  }
  keepEnds(p);
  pr.skip = pr.skip.filter((id) => id !== p.id);
  return tight;
}
const addPart = (pr, x) => {
  const part = { cut: 0, got: 0, buy: 0, ...x, id: newId() };
  pr.parts.push(part);
  return part;
};
// for the record: the same size again counts up
function noteUsed(pr, { m, t, l, w }, n) {
  const same = pr.used.find((x) => x.m === m && x.t === t && x.l === l && x.w === w);
  if (same) same.q += n;
  else pr.used.push({ m, t, l, w, q: n });
}
// Which n sheets of a piece are gone when he used some: those the project had reserved, then untouched ones, then those of others
const sheetsToUse = (p, n, pr, all = sheetsOf(p)) => {
  const rank = ({ on }) => {
    const own = on.find((o) => o.pr === pr);
    return own ? [0, own.cuts.length] : [!on.length ? 1 : on.some((o) => o.s.whole) ? 3 : 2, 0];
  };
  return all
    .map((k) => ({ k, r: rank(k) }))
    .sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.k.e - b.k.e)
    .slice(0, n)
    .map((x) => x.k);
};
// These sheets were used. took(o, c) = was this cut taken from them, or without c: did o have the sheet. Usually it is all that project
// pr had planned on them. What else is reserved needs a new place: waiting = [{ pr, cuts }], for an offcut, see moveWaiting.
// lost = projects that had a whole one of them. taken = the cuts that were made.
function useSheets(p, sheets, pr, took = (o) => o.pr === pr) {
  const all = sheets.flatMap((k) => k.on),
    waiting = [],
    taken = [];
  for (const o of all) {
    const made = o.cuts.filter((c) => took(o, c)),
      rest = o.cuts.filter((c) => !made.includes(c));
    for (const c of made) {
      const x = o.pr.parts.find((x) => x.id === c[4]);
      x.cut++;
    }
    taken.push(...made);
    if (rest.length) waiting.push({ pr: o.pr.id, cuts: rest });
    o.pr.plan = o.pr.plan.filter((s) => s !== o.s);
  }
  if (pr) noteUsed(pr, p, sheets.length);
  return {
    cut: taken.length,
    taken,
    lost: unique(all.filter((o) => o.s.whole && !took(o)).map((o) => o.pr.name)),
    waiting,
  };
}
// What is probably left of a sheet after these cuts, at most two blocks worth keeping, [length, width, turned], the bigger one first. Of the
// ways to divide it, one that still holds what others have reserved comes first.
const KEEP_FROM = 80; // mm, narrower than that nobody keeps it
function restsOf(p, cuts, waiting = []) {
  if (!cuts.length) return [];
  const again = fillSheet(p, wantOf(cuts)).cuts,
    want = wantOf(waiting.flatMap((x, i) => x.cuts.map((c) => [...c.slice(0, 4), `${i}-${c[4]}`]))),
    ways = [toOrigin(cuts), ...(again.length === cuts.length ? [again] : [])]
      .flatMap((c) => roomBeside(p, c))
      .map((way) =>
        way
          // the last one says that its longer side runs across the sheet
          .map((r) => [
            Math.floor(Math.max(r[2], r[3]) + ROUNDING),
            Math.floor(Math.min(r[2], r[3]) + ROUNDING),
            r[3] > r[2] ? 1 : 0,
          ])
          .filter(([l, w]) => w >= KEEP_FROM && l * w >= SCRAP * area(p))
          .sort((a, b) => b[0] * b[1] - a[0] * a[1]),
      )
      .filter((way) => way.length)
      .map((way) => ({
        way,
        holds: sum(
          want.filter((x) => x.l <= way[0][0] && x.w <= way[0][1]),
          (x) => x.n,
        ),
        fits: fillSheet({ l: way[0][0], w: way[0][1] }, want).cuts.length,
      }));
  return (
    ways.sort(
      (a, b) => b.holds - a.holds || b.fits - a.fits || b.way[0][0] * b.way[0][1] - a.way[0][0] * a.way[0][1],
    )[0]?.way || []
  );
}
// The same after a search in Find: cuts = what he searched for, taken = what the project had reserved there and was cut with it.
// The cut may be one of those already; otherwise both have to find a place on the sheet.
function restsBeside(p, taken, cuts, waiting) {
  const [{ l, w }] = wantOf(cuts),
    same = taken.filter((c) => Math.max(c[2], c[3]) === l && Math.min(c[2], c[3]) === w).length,
    more = cuts.slice(same).map((c) => [...c.slice(0, 4), 'found']);
  if (!taken.length || !more.length) return restsOf(p, taken.length ? taken : cuts, waiting);
  const all = [...taken, ...more],
    placed = fillSheet(p, wantOf(all)).cuts;
  return placed.length === all.length ? restsOf(p, placed, waiting) : [];
}
// The offcut p takes over what was reserved on the sheet it comes from, as much as fits. Returns what still waits, and for whom it did fit.
function moveWaiting(p, waiting) {
  const moved = [],
    rest = [];
  // all of them at once, which finds room where one project after the other may not
  const every = waiting.filter((x) => projectById(x.pr)).flatMap((x) => x.cuts.map((c) => [...c.slice(0, 4), `${x.pr}|${c[4]}`, c[5]])), // prettier-ignore
    joint = sheetsOf(p).some((k) => !k.on.length) ? keepLabels(fillSheet(p, wantOf(every)).cuts, every) : [];
  if (every.length > 1 && joint.length === every.length) {
    for (const { pr: id } of waiting) {
      const pr = projectById(id),
        cuts = joint
          .filter((c) => c[4].startsWith(id + '|'))
          .map(([x, y, l, w, k, ...no]) => [x, y, l, w, +k.split('|')[1], ...no]);
      if (!cuts.length) continue;
      pr.plan.push({ p: p.id, cuts });
      moved.push(pr.name);
    }
    return { moved: unique(moved), rest };
  }
  for (const { pr: id, cuts } of waiting) {
    const pr = projectById(id);
    if (!pr) continue;
    let left = cuts;
    for (const k of sheetsOf(p)) {
      if (!left.length || isWhole(k)) continue;
      const taken = takenOn(k);
      let fit = fillSheet(p, wantOf(left), taken).cuts;
      // cut to just this size, it is the part itself
      if (!fit.length && !taken.length && left.length === 1) {
        const [{ l, w, id }] = wantOf(left);
        if (l <= longSide(p) && w <= shortSide(p)) fit = [[0, 0, l, w, id]];
      }
      if (!fit.length) continue;
      fit = keepLabels(fit, left);
      const own = k.on.find((o) => o.pr === pr);
      own ? own.s.cuts.push(...fit) : pr.plan.push({ p: p.id, cuts: fit });
      moved.push(pr.name);
      left = [...left];
      for (const c of fit) left.splice(left.findIndex((x) => x[4] === c[4] && x[5] === c[5]), 1); // prettier-ignore
    }
    // By its area there is enough left, only this simple way to arrange things finds no place. Rather a warning than a lost reservation.
    for (const c of left) {
      const size = wantOf([c])[0],
        k = sheetsOf(p).find((k) => !isWhole(k) && sum([...takenOn(k), c], (x) => x[2] * x[3]) < 0.9 * area(p));
      if (!k || size.l > longSide(p) || size.w > shortSide(p)) continue;
      const cut = toFarCorner(p, [[0, 0, size.l, size.w, ...c.slice(4)]]),
        own = k.on.find((o) => o.pr === pr);
      own ? own.s.cuts.push(...cut) : pr.plan.push({ p: p.id, cuts: cut, tight: 1 });
      for (const o of k.on) o.s.tight = 1;
      moved.push(pr.name);
      left = left.filter((x) => x !== c);
    }
    if (left.length) rest.push({ pr: id, cuts: left });
  }
  return { moved: unique(moved), rest };
}
const waitingText = ({ pr, cuts }) =>
  tr`${wantOf(cuts).map((x) => (x.n > 1 ? `${x.n} × ` : '') + sizeText(x)).join(', ')} for ${projectById(pr)?.name}`; // prettier-ignore

// Pieces get used, edited and removed, and parts change. Whatever no longer holds leaves the plan, and its parts have to be checked again.
function tidyProjects() {
  if (workProject()?.done ?? 1) state.work = 0;
  state.projects = state.projects.filter((pr) => !pr.loose || pr.parts.length);
  for (const pr of state.projects) {
    for (const x of pr.parts) {
      x.cut = Math.min(x.cut, x.q);
      x.got = Math.min(x.got, x.q - x.cut);
    }
    const room = Object.fromEntries(pr.parts.map((x) => [x.id, x.q - x.cut - x.got]));
    pr.plan = pr.plan.filter((s) => {
      const p = pieceById(s.p);
      if (!p) return false;
      s.cuts = s.cuts.filter(([, , l, w, id]) => {
        const part = pr.parts.find((a) => a.id === id);
        return (
          part &&
          part.m === p.m &&
          part.t === p.t &&
          part.l === Math.max(l, w) &&
          part.w === Math.min(l, w) &&
          part.l <= longSide(p) &&
          part.w <= shortSide(p) &&
          room[id]-- > 0
        );
      });
      return s.cuts.length || s.whole;
    });
  }
  const placed = new Set();
  for (const p of state.stock)
    for (const { s, cuts, tight } of sheetsOf(p).flatMap((k) => k.on)) {
      placed.add(s);
      s.cuts = cuts;
      delete s.tight;
      if (tight) s.tight = 1;
    }
  for (const pr of state.projects) {
    pr.plan = pr.plan.filter((s) => placed.has(s));
    for (const x of pr.parts) x.buy = Math.max(0, Math.min(x.buy, x.q - x.cut - x.got - plannedCount(pr, x.id)));
    pr.skip = pr.skip.filter(pieceById);
  }
  labelCuts();
}

// Another saw blade: every sheet that is planned already gets its cuts arranged anew with the right gaps. Where they don't fit any more
// they stay as they were, see crowded(). Nothing loses its reservation: what found room beside another project's cuts may be tight now.
// Devices that share this have to use the same width, or each would arrange the cuts its own way, so it is synced, see sync.js.
function setSawWidth(mm) {
  if (mm === sawWidth()) return;
  state.saw = mm;
  for (const pr of state.projects)
    for (const s of pr.plan) {
      const p = pieceById(s.p);
      if (!p || !s.cuts.length) continue;
      const again = fillSheet(p, wantOf(s.cuts)).cuts;
      if (again.length === s.cuts.length) s.cuts = keepLabels(again, s.cuts);
      s.tight = 1; // tidyProjects() takes it off again where it isn't
    }
  tidyProjects();
}
// as typed or read from a file; 0 = no width a saw blade can have
const readSawWidth = (x) => {
  const mm = Math.round(toNumber(x) * 100) / 100;
  return mm >= 1 && mm <= 10 ? mm : 0;
};

// What stays free beside the cuts on a sheet, if they are taken off as one block: two ways to divide it, each into two rectangles.
const roomBeside = (p, taken, m = 0) => {
  const L = longSide(p) - m,
    W = shortSide(p) - m;
  if (!taken.length) return [[[0, 0, L, W]]];
  const x = reach(taken, 0),
    y = reach(taken, 1),
    right = L - x - sawWidth(),
    below = W - y - sawWidth();
  return [
    [[x + sawWidth(), 0, right, W], [0, y + sawWidth(), x, below]], // prettier-ignore
    [[x + sawWidth(), 0, right, y], [0, y + sawWidth(), L, below]], // prettier-ignore
  ].map((way) => way.map(([a, b, l, w]) => [a, b, Math.max(0, l), Math.max(0, w)]));
};
// Different parts on one sheet, with straight cuts from edge to edge as on a table saw. want = [{ id, l, w, n }].
// It tries a few orders and keeps the fullest sheet, or of equals the one that leaves the biggest offcut. Good, not a proven best.
// taken = cuts that others have reserved on it.
function fillSheet(p, want, taken = []) {
  let best = { cuts: [], area: 0, offcut: 0 };
  const keep = (cuts, offcut) => {
    const a = sum(cuts, (c) => c[2] * c[3]);
    if (a > best.area || (a === best.area && offcut > best.offcut)) best = { cuts, area: a, offcut };
  };
  const tries = roomBeside(p, taken, MARGIN).flatMap((room) => [false, true].map((flip) => [room, flip]));
  for (const order of [(x) => x.l * x.w, (x) => x.l, (x) => x.w])
    for (const [room, flip] of tries) {
      let free = room;
      const cuts = [];
      for (const x of [...want].sort((a, b) => order(b) - order(a) || b.l * b.w - a.l * a.w))
        for (let i = 0; i < x.n; i++) {
          let spot = null;
          for (const f of free)
            for (const [l, w] of [
              [x.l, x.w],
              [x.w, x.l],
            ]) {
              const rest = Math.min(f[2] - l, f[3] - w);
              if (rest >= 0 && (!spot || rest < spot.rest)) spot = { f, l, w, rest };
            }
          if (!spot) break; // the next one alike doesn't fit either
          const { f, l, w } = spot,
            [X, Y, L, W] = f,
            right = L - l - sawWidth(),
            below = W - w - sawWidth(),
            across = right > below !== flip; // which of the two cuts goes all the way through
          cuts.push([X, Y, l, w, x.id]);
          free = free
            .filter((a) => a !== f)
            .concat([
              [X + l + sawWidth(), Y, right, across ? W : w],
              [X, Y + w + sawWidth(), across ? l : L, below],
            ])
            .filter((a) => a[2] > 0 && a[3] > 0);
        }
      keep(cuts, Math.max(0, ...free.map((a) => a[2] * a[3])));
    }
  // all alike: the layouts that Find uses may hold more
  if (want.length === 1 && !taken.length) {
    const [x] = want;
    keep(
      cutPlaces(cutLayout(p, [x.l, x.w]), x.n).map((c) => [...c, x.id]),
      0,
    );
  }
  return best;
}
// As in Find: offcuts first, and of those the smallest one that covers all that is left, otherwise the one that takes most of it.
// pool = [{ p, q, taken }], taken as in fillSheet.
function planParts(pool, want) {
  want = want.filter((x) => x.n > 0).map((x) => ({ ...x }));
  pool = pool.map((x) => ({ ...x, tier: sheetTier(x.p, x.taken) }));
  const sheets = [],
    tiers = sortedUnique(pool.map((x) => x.tier));
  while (want.length && tiers.length) {
    const left = sum(want, (x) => x.n),
      filled = pool
        .filter((x) => x.q > 0 && x.tier === tiers[0])
        .map((x) => ({ x, ...fillSheet(x.p, want, x.taken) }))
        .filter((x) => x.cuts.length)
        .sort((a, b) => area(a.x.p) - area(b.x.p)),
      best = filled.find((f) => f.cuts.length === left) || filled.sort((a, b) => b.area - a.area)[0];
    if (!best) {
      tiers.shift();
      continue;
    }
    // the same layout again, as long as there are sheets and parts for it
    const uses = want.map((x) => best.cuts.filter((c) => c[4] === x.id).length);
    do {
      sheets.push({ p: best.x.p, cuts: best.cuts, ...(best.x.taken && { taken: best.x.taken }) });
      best.x.q--;
      want.forEach((x, i) => (x.n -= uses[i]));
    } while (best.x.q > 0 && want.every((x, i) => x.n >= uses[i]));
    want = want.filter((x) => x.n > 0);
  }
  return { sheets, missing: Object.fromEntries(want.map((x) => [x.id, x.n])) };
}
const kindOf = (x) => `${x.m}|${x.t}`;
// Everything that isn't cut or bought yet, checked against what no other project has reserved. What this one has reserved by hand is
// cut first; kept = those of them that nothing is cut from.
function checkProject(pr) {
  const sheets = [],
    missing = {},
    held = {};
  for (const s of pr.plan) if (s.whole) held[s.p] = (held[s.p] || 0) + 1;
  let elsewhere = 0;
  for (const kind of unique(pr.parts.map(kindOf))) {
    const parts = pr.parts.filter((x) => kindOf(x) === kind),
      pool = [],
      ownPool = [];
    for (const p of state.stock.filter((p) => kindOf(p) === kind && !pr.skip.includes(p.id))) {
      const all = sheetsOf(p, pr.id),
        empty = all.filter((k) => !k.on.length),
        own = [...empty, ...all.filter((k) => k.on.length && !isWhole(k))].slice(0, held[p.id] || 0),
        add = (to, list) => {
          const fresh = list.filter((k) => !k.on.length).length;
          to.push(...list.filter((k) => k.on.length).map((k) => ({ p, q: 1, taken: takenOn(k) })));
          if (fresh) to.push({ p, q: fresh });
        };
      elsewhere += all.filter((k) => !isUsable(p, k)).length;
      add(ownPool, own);
      add(pool, all.filter((k) => !own.includes(k) && isUsable(p, k))); // prettier-ignore
    }
    const want = parts.map((x) => ({ id: x.id, l: x.l, w: x.w, n: x.q - x.cut - x.got })),
      own = planParts(ownPool, want),
      plan = planParts(pool, want.map((x) => ({ ...x, n: own.missing[x.id] || 0 }))); // prettier-ignore
    for (const s of own.sheets) held[s.p.id]--;
    sheets.push(...own.sheets.map((s) => ({ ...s, whole: 1 })), ...plan.sheets);
    Object.assign(missing, plan.missing);
  }
  const kept = Object.entries(held).flatMap(([id, n]) => Array.from({ length: n }, () => ({ p: +id, cuts: [], whole: 1 }))); // prettier-ignore
  return { sheets, missing, elsewhere, kept };
}
// a piece without the spare room that a plan asks for, which may still do
const nearFit = (pr, x) =>
  state.stock.find((p) => {
    const s = slack(p, [x.l, x.w]);
    return kindOf(p) === kindOf(x) && s >= 0 && s < MARGIN && !plannedFor(p.id).length && !pr.skip.includes(p.id);
  });
// the plan of a project, each sheet with what others have reserved on it
const planSheets = (pr) =>
  pr.plan.map((s) => {
    const k = sheetsOf(pieceById(s.p)).find((k) => k.on.some((o) => o.s === s));
    return { ...s, e: k?.e, taken: k ? takenOn({ on: k.on.filter((o) => o.s !== s) }) : [] };
  });
const sheetKey = (s) =>
  [s.p.id ?? s.p, JSON.stringify(s.cuts.map((c) => c.slice(0, 5))), JSON.stringify(s.taken || []), s.whole || ''].join(
    '|',
  );
// sheets that are cut the very same way share a card; at = place of the first one in the list
const groupSheets = (sheets) => {
  const out = [];
  sheets.forEach((s, at) => {
    const key = sheetKey(s),
      same = out.find((o) => o.key === key);
    if (same) {
      same.times++;
      same.ends.push(s.e);
    } else out.push({ ...s, at, key, times: 1, ends: [s.e] });
  });
  return out;
};

// The shopping list of some projects: per material and thickness, the same size from several projects as one line. field: buy or got
// many = how many of a part count: those to buy, or those that are ticked off
function shoppingList(projects, many = (x) => x.buy) {
  const groups = [];
  for (const pr of projects)
    for (const x of pr.parts) {
      if (!many(x)) continue;
      let g = groups.find((g) => g.m === x.m && g.t === x.t);
      if (!g) groups.push((g = { m: x.m, t: x.t, rows: [] }));
      let r = g.rows.find((r) => r.l === x.l && r.w === x.w);
      if (!r) g.rows.push((r = { l: x.l, w: x.w, n: 0, from: [] }));
      r.n += many(x);
      r.from.push([pr, x]);
    }
  groups.sort((a, b) => a.m.localeCompare(b.m) || a.t - b.t);
  groups.forEach((g) => g.rows.sort((a, b) => area(b) - area(a)));
  return groups;
}
// as big as a full sheet: it is bought as one, with nothing to cut
const isWholeSheet = (m, r) => !!materialByName(m) && hasFullSheet(materialByName(m), r.l, r.w);
const sheetNumber = (m, t, r) => priceOf(materialByName(m), buyKey(t, [r.l, r.w])).no;
// The full sheets that hold all of it, one entry { f, n, no, rows } per size, rows = what it is for: those that are wanted as they are, and for everything else the
// size that takes the least wood. Undefined when no size is known or one part is too big
function fullSheetsFor({ m, t, rows }) {
  const whole = rows.filter((r) => isWholeSheet(m, r)),
    rest = rows.filter((r) => !isWholeSheet(m, r)),
    cut = rest.length ? sheetsToCut({ m, t, rows: rest }) : null;
  if (rest.length && !cut) return undefined;
  const all = whole.map((r) => ({ f: [r.l, r.w], n: r.n, no: sheetNumber(m, t, r), rows: [r] })),
    same = cut && all.find((s) => s.f[0] === cut.f[0] && s.f[1] === cut.f[1]);
  if (same) Object.assign(same, { n: same.n + cut.n, rows: [...same.rows, ...rest] });
  else if (cut) all.push({ ...cut, rows: rest });
  return all;
}
function sheetsToCut({ m, t, rows }) {
  const mat = materialByName(m),
    want = rows.map((r, i) => ({ id: i, l: r.l, w: r.w, n: r.n }));
  return (mat?.full || [])
    .map((f) => {
      const plan = planParts([{ p: { id: 0, l: f[0], w: f[1] }, q: Infinity }], want);
      return { f, n: plan.sheets.length, no: priceOf(mat, buyKey(t, f)).no, all: !Object.keys(plan.missing).length };
    })
    .filter((x) => x.all)
    .sort((a, b) => a.n * a.f[0] * a.f[1] - b.n * b.f[0] * b.f[1])[0];
}
// Roughly what one material of the list costs. full = as whole sheets, which he cuts himself.
// Cut to size without a price of its own counts as whole sheets: where the supplier has no such article, the whole sheet is probably paid.
// Undefined without a price. m2 = how much wood is paid, metres = how much there is to saw, sawing = what that costs. All of it is in the sum.
function estimate(g, full) {
  const m = materialByName(g.m),
    s = fullSheetsFor(g),
    n = s && sum(s, (x) => x.n),
    perSheet = (l, w) => priceOf(m, buyKey(g.t, [l, w])).m2,
    sheets = s?.every((x) => perSheet(...x.f) !== undefined) ? sum(s, (x) => (x.n * x.f[0] * x.f[1] * perSheet(...x.f)) / 1e6) : undefined; // prettier-ignore
  const asWhole = () => ({ sum: sheets, m2: sum(s, (x) => x.n * x.f[0] * x.f[1]) / 1e6, metres: 0, sawing: 0 });
  if (full) return sheets === undefined ? undefined : { ...asWhole(), sheets: n };
  const cut = g.rows.filter((r) => !isWholeSheet(g.m, r));
  if (!cut.length) return sheets === undefined ? undefined : { ...asWhole(), sheets: 0 };
  const m2 = m && priceOf(m, cutKey(g.t)).m2,
    wood = m2 === undefined ? sheets : sum(g.rows, (r) => (r.n * r.l * r.w * ((!cut.includes(r) && perSheet(r.l, r.w)) || m2)) / 1e6); // prettier-ignore
  if (wood === undefined) return undefined;
  // laid out side by side, each part takes one cut along and one across
  const metres = sum(cut, (r) => r.n * (r.l + r.w)) / 1000,
    sawing = metres * cutPrice(m),
    total = wood + sawing;
  return {
    sum: total,
    m2: m2 === undefined ? asWhole().m2 : sum(g.rows, (r) => r.n * r.l * r.w) / 1e6,
    sheets: m2 === undefined ? n : 0,
    metres,
    sawing,
    ...(m2 !== undefined && sheets < total && { cheaper: sheets }),
  };
}
// rounded up to whole euros, never to the cent: it is a rough figure, but what stands below each other has to add up
const euros = (n) => Math.ceil(n - 1e-9);
const euroText = (n) => (language === 'de' ? `${thousands(n)}\u00a0€` : `€${thousands(n)}`);
const aboutPrice = (n) => tr`about ${euroText(euros(n))}`;
// full can differ from one material to the next, then it is a function
const isFull = (full, g) => (typeof full === 'function' ? full(g) : !!full);
function estimateAll(groups, full) {
  const all = groups.map((g) => estimate(g, isFull(full, g))),
    known = all.filter(Boolean);
  return {
    all,
    sum: known.length ? sum(known, (e) => e.sum) : undefined,
    unpriced: sum(groups.filter((g, i) => !all[i]), (g) => countPieces(g.rows.map((r) => ({ q: r.n })))), // prettier-ignore
    m2: sum(known, (e) => e.m2),
    metres: sum(known, (e) => e.metres),
    sawing: sum(known, (e) => e.sawing),
  };
}
// To paste into an email. Almost no words, so it reads the same in any language. full: whole sheets instead of cut parts
const cutNumber = (g) =>
  materialByName(g.m) && g.rows.some((r) => !isWholeSheet(g.m, r))
    ? priceOf(materialByName(g.m), cutKey(g.t)).no || ''
    : '';
const shoppingText = (groups, full) =>
  groups
    .map((g) => {
      const whole = isFull(full, g),
        s = whole && fullSheetsFor(g),
        line = (n, l, w, no) => `${n}x  ${l} × ${w} mm${no ? `  (${no})` : ''}`;
      return [
        pieceName(g) + (!whole && cutNumber(g) ? `  (${cutNumber(g)})` : ''),
        ...(s
          ? s.map((x) => line(x.n, ...x.f, x.no))
          : g.rows.map((r) => line(r.n, r.l, r.w, isWholeSheet(g.m, r) && sheetNumber(g.m, g.t, r)))),
      ].join('\n');
    })
    .join('\n\n');

// from a backup file: only what the app knows. ids = the new id of each piece in that file, pics = its photos
function readProjects(list, ids, pics, own = []) {
  const count = (x, most = MOST) => Math.min(most, Math.floor(toNumber(x))),
    text = (x) => String(x ?? '').slice(0, 80);
  return (Array.isArray(list) ? list : []).map((pr, i) => {
    const parts = (pr.parts || [])
      .map((x) => {
        const l = Math.round(toNumber(x.l)),
          w = Math.round(toNumber(x.w));
        return {
          id: count(x.id, Number.MAX_SAFE_INTEGER),
          name: text(x.name),
          m: text(x.m),
          t: toNumber(x.t),
          l: Math.max(l, w),
          w: Math.min(l, w),
          q: pieceCount(x.q),
          cut: count(x.cut),
          got: count(x.got),
          buy: count(x.buy),
          ...(toNumber(x.at) > 0 && { at: toNumber(x.at), tk: count(x.tk) }),
          ...(ids.has(x.src) && { src: ids.get(x.src) }),
        };
      })
      .filter((x, k, all) => x.id && x.m && x.t && x.w && all.findIndex((y) => y.id === x.id) === k);
    return {
      id: own[i]?.[1] || newId(),
      name: text(pr.name) || tr('Project'),
      client: text(pr.client),
      ...(pr.note && { note: String(pr.note).slice(0, 300) }),
      date: isDay(pr.date) ? pr.date : dayOf(),
      pic: typeof pr.pic === 'string' && Object.hasOwn(pics, pr.pic) ? pr.pic : '',
      on: pr.on ? 1 : 0,
      done: pr.done ? 1 : 0,
      ...(typeof pr.s === 'string' && { s: pr.s.slice(0, 4000) }),
      ...(readLetters(pr.let) && { let: readLetters(pr.let) }),
      ...(pr.loose && { loose: 1 }),
      due: isDay(pr.due) ? pr.due : '',
      used: (Array.isArray(pr.used) ? pr.used : [])
        .map((x) => ({ m: text(x.m), t: toNumber(x.t), l: toNumber(x.l), w: toNumber(x.w), q: count(x.q, 1e6) }))
        .filter((x) => x.m && x.t && x.l && x.w && x.q),
      parts,
      plan: (pr.plan || [])
        .filter((s) => ids.has(s.p) && Array.isArray(s.cuts))
        .map((s) => ({
          p: ids.get(s.p),
          cuts: s.cuts.filter(
            (c) => Array.isArray(c) && [5, 6].includes(c.length) && c.every((v) => Number.isFinite(v) && v >= 0),
          ),
          ...(s.whole && { whole: 1 }),
          ...(s.tight && { tight: 1 }),
          ...(readEnds([s.e]).length && { e: s.e }),
        })),
      skip: (pr.skip || []).map((id) => ids.get(id)).filter(Boolean),
    };
  });
}
