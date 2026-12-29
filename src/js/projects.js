// Projects: the parts one build needs, which sheets they are cut from, and what has to be bought.
//
//   state.projects  id, name, client, date as 2026-12-31 (the day it was created, until someone changes it), pic = key of its picture in
//                   state.pics, due = promised delivery, a day or empty, on 1 = in progress, 0 = planning, done 1 = done and in the archive,
//                   s = still a sample, see presets.js, parts, plan,
//                   used = what was taken from the stock for it, skip = ids of pieces he doesn't want to use for it
//                   loose 1 = no project at all: it only holds what is on the shopping list for nothing in particular
//   a part          id, name, m, t, l, w, q as for pieces, l the longer side; cut = how many are cut from stock, got = how many
//                   are bought, buy = how many are on the shopping list. What is left over was not checked against the stock yet.
//   plan            one entry per sheet: p = id of the piece, cuts = [x, y, length along it, width across it, id of the part].
//                   whole 1 = reserved by hand: stays in the plan with or without cuts
//
// "Reserved" is never a state of a piece, only this link to it. So 2 of 5 alike can be reserved, and nothing has to be kept in step.

const projectById = (id) => state.projects.find((pr) => pr.id === id);
// today, or another moment, as the phone's own calendar has it
const dayOf = (at = new Date()) =>
  [at.getFullYear(), at.getMonth() + 1, at.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const isDay = (x) => /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x));
const dayText = (day) =>
  new Date(day + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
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
// the one he is working on, and the same only while he is in Find: elsewhere "Reserve" asks
const workProject = () => projectById(state.work);
const findProject = () => (state.flow === 'find' ? workProject() : undefined);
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
  state.projects
    .filter((pr) => pr.id !== except)
    .map((pr) => ({ pr, n: pr.plan.filter((s) => s.p === id).length }))
    .filter((x) => x.n);

// how many of a piece no project has reserved
const freeCount = (p) => p.q - sum(plannedFor(p.id), (x) => x.n);
const heldCount = (pr, id) => pr.plan.filter((s) => s.p === id).length;
function reservePiece(pr, p, n) {
  for (let i = 0; i < n; i++) pr.plan.push({ p: p.id, cuts: [], whole: 1 });
  pr.skip = pr.skip.filter((id) => id !== p.id);
}
// for the record: the same size again counts up
function noteUsed(pr, { m, t, l, w }, n) {
  const same = pr.used.find((x) => x.m === m && x.t === t && x.l === l && x.w === w);
  if (same) same.q += n;
  else pr.used.push({ m, t, l, w, q: n });
}
// n of a piece were used for the project: those it had reserved go first, and parts planned on them are cut. Returns how many parts.
function useForProject(pr, p, n) {
  const own = pr.plan.filter((s) => s.p === p.id).sort((a, b) => a.cuts.length - b.cuts.length).slice(0, n), // prettier-ignore
    cuts = own.flatMap((s) => s.cuts);
  for (const c of cuts) pr.parts.find((x) => x.id === c[4]).cut++;
  pr.plan = pr.plan.filter((s) => !own.includes(s));
  noteUsed(pr, p, n);
  return cuts.length;
}

// Pieces get used, edited and removed, and parts change. Whatever no longer holds leaves the plan, and its parts have to be checked again.
function tidyProjects() {
  if (workProject()?.done ?? 1) state.work = 0;
  state.projects = state.projects.filter((pr) => !pr.loose || pr.parts.length);
  const taken = {};
  for (const pr of state.projects) {
    for (const x of pr.parts) {
      x.cut = Math.min(x.cut, x.q);
      x.got = Math.min(x.got, x.q - x.cut);
    }
    const room = Object.fromEntries(pr.parts.map((x) => [x.id, x.q - x.cut - x.got]));
    pr.plan = pr.plan.filter((s) => {
      const p = pieceById(s.p);
      if (!p || (taken[p.id] || 0) >= p.q) return false;
      s.cuts = s.cuts.filter(([x, y, l, w, id]) => {
        const part = pr.parts.find((a) => a.id === id);
        return (
          part &&
          part.m === p.m &&
          part.t === p.t &&
          part.l === Math.max(l, w) &&
          part.w === Math.min(l, w) &&
          x + l <= longSide(p) &&
          y + w <= shortSide(p) &&
          room[id]-- > 0
        );
      });
      if (!s.cuts.length && !s.whole) return false;
      taken[p.id] = (taken[p.id] || 0) + 1;
      return true;
    });
    for (const x of pr.parts) x.buy = Math.max(0, Math.min(x.buy, x.q - x.cut - x.got - plannedCount(pr, x.id)));
    pr.skip = pr.skip.filter(pieceById);
  }
}

// Different parts on one sheet, with straight cuts from edge to edge as on a table saw. want = [{ id, l, w, n }].
// It tries a few orders and keeps the fullest sheet, or of equals the one that leaves the biggest offcut. Good, not a proven best.
function fillSheet(p, want) {
  let best = { cuts: [], area: 0, offcut: 0 };
  const keep = (cuts, offcut) => {
    const a = sum(cuts, (c) => c[2] * c[3]);
    if (a > best.area || (a === best.area && offcut > best.offcut)) best = { cuts, area: a, offcut };
  };
  for (const order of [(x) => x.l * x.w, (x) => x.l, (x) => x.w])
    for (const flip of [false, true]) {
      let free = [[0, 0, longSide(p) - MARGIN, shortSide(p) - MARGIN]];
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
            right = L - l - KERF,
            below = W - w - KERF,
            across = right > below !== flip; // which of the two cuts goes all the way through
          cuts.push([X, Y, l, w, x.id]);
          free = free
            .filter((a) => a !== f)
            .concat([
              [X + l + KERF, Y, right, across ? W : w],
              [X, Y + w + KERF, across ? l : L, below],
            ])
            .filter((a) => a[2] > 0 && a[3] > 0);
        }
      keep(cuts, Math.max(0, ...free.map((a) => a[2] * a[3])));
    }
  // all alike: the layouts that Find uses may hold more
  if (want.length === 1) {
    const [x] = want;
    keep(
      cutPlaces(cutLayout(p, [x.l, x.w]), x.n).map((c) => [...c, x.id]),
      0,
    );
  }
  return best;
}
// As in Find: the smallest sheet that covers all that is left, otherwise the one that takes most of it. pool = [{ p, q }].
function planParts(pool, want) {
  want = want.filter((x) => x.n > 0).map((x) => ({ ...x }));
  pool = pool.map((x) => ({ ...x }));
  const sheets = [];
  while (want.length) {
    const left = sum(want, (x) => x.n),
      filled = pool
        .filter((x) => x.q > 0)
        .map((x) => ({ x, ...fillSheet(x.p, want) }))
        .filter((x) => x.cuts.length)
        .sort((a, b) => area(a.x.p) - area(b.x.p)),
      best = filled.find((f) => f.cuts.length === left) || filled.sort((a, b) => b.area - a.area)[0];
    if (!best) break;
    // the same layout again, as long as there are sheets and parts for it
    const uses = want.map((x) => best.cuts.filter((c) => c[4] === x.id).length);
    do {
      sheets.push({ p: best.x.p, cuts: best.cuts });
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
      pool = state.stock
        .filter((p) => kindOf(p) === kind && !pr.skip.includes(p.id))
        .map((p) => {
          const other = sum(plannedFor(p.id, pr.id), (x) => x.n);
          elsewhere += other;
          return { p, q: p.q - other - (held[p.id] || 0) };
        }),
      want = parts.map((x) => ({ id: x.id, l: x.l, w: x.w, n: x.q - x.cut - x.got })),
      own = planParts(pool.filter(({ p }) => held[p.id]).map(({ p }) => ({ p, q: held[p.id] })), want), // prettier-ignore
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
// sheets that are cut the very same way share a card; at = place of the first one in the list
const groupSheets = (sheets) => {
  const out = [];
  sheets.forEach((s, at) => {
    const key = (s.p.id ?? s.p) + JSON.stringify(s.cuts) + (s.whole || ''),
      same = out.find((o) => o.key === key);
    if (same) same.times++;
    else out.push({ ...s, at, key, times: 1 });
  });
  return out;
};

// The shopping list of some projects: per material and thickness, the same size from several projects as one line. field: buy or got
function shoppingList(projects, field = 'buy') {
  const groups = [];
  for (const pr of projects)
    for (const x of pr.parts) {
      if (!x[field]) continue;
      let g = groups.find((g) => g.m === x.m && g.t === x.t);
      if (!g) groups.push((g = { m: x.m, t: x.t, rows: [] }));
      let r = g.rows.find((r) => r.l === x.l && r.w === x.w);
      if (!r) g.rows.push((r = { l: x.l, w: x.w, n: 0, from: [] }));
      r.n += x[field];
      r.from.push([pr, x]);
    }
  groups.sort((a, b) => a.m.localeCompare(b.m) || a.t - b.t);
  groups.forEach((g) => g.rows.sort((a, b) => area(b) - area(a)));
  return groups;
}
// how many full sheets hold all of it, in the size that takes the least wood; undefined when no size is known or one part is too big
function fullSheetsFor({ m, t, rows }) {
  const mat = materialByName(m),
    want = rows.map((r, i) => ({ id: i, l: r.l, w: r.w, n: r.n }));
  return (mat?.full || [])
    .map((f) => {
      const plan = planParts([{ p: { id: 0, l: f[0], w: f[1] }, q: Infinity }], want);
      return { f, n: plan.sheets.length, no: mat.buy?.[buyKey(t, f)]?.no, all: !Object.keys(plan.missing).length };
    })
    .filter((x) => x.all)
    .sort((a, b) => a.n * a.f[0] * a.f[1] - b.n * b.f[0] * b.f[1])[0];
}
// Roughly what one material of the list costs. full = as whole sheets, which he cuts himself.
// Cut to size without a price of its own counts as whole sheets: where the supplier has no such article, the whole sheet is probably paid.
// Undefined without a price. cutting = false where cuts are ordered, but no price per cut metre is known.
function estimate(g, full) {
  const m = materialByName(g.m),
    s = fullSheetsFor(g),
    perSheet = s && m.buy?.[buyKey(g.t, s.f)]?.m2,
    sheets = perSheet === undefined ? undefined : (s.n * s.f[0] * s.f[1] * perSheet) / 1e6;
  if (full) return sheets === undefined ? undefined : { sum: sheets, sheets: s.n, cutting: true };
  const m2 = m?.buy?.[cutKey(g.t)]?.m2,
    wood = m2 === undefined ? sheets : (sum(g.rows, (r) => r.n * r.l * r.w) * m2) / 1e6;
  if (wood === undefined) return undefined;
  // laid out side by side, each part takes one cut along and one across
  const cuts = (sum(g.rows, (r) => r.n * (r.l + r.w)) * (m.cut || 0)) / 1000,
    total = wood + cuts;
  return {
    sum: total,
    sheets: m2 === undefined ? s.n : 0,
    cutting: m.cut !== undefined,
    ...(m2 !== undefined && sheets < total && { cheaper: sheets }),
  };
}
// rounded up, never to the cent: it is a rough figure
const aboutPrice = (n) => {
  const step = n < 100 ? 5 : 10;
  return `about €${Math.ceil(n / step - 1e-9) * step}`;
};
function estimateAll(groups, full) {
  const all = groups.map((g) => estimate(g, full)),
    known = all.filter(Boolean);
  return {
    all,
    sum: known.length ? sum(known, (e) => e.sum) : undefined,
    unpriced: sum(groups.filter((g, i) => !all[i]), (g) => countPieces(g.rows.map((r) => ({ q: r.n })))), // prettier-ignore
    cutting: known.every((e) => e.cutting),
  };
}
// To paste into an email. Almost no words, so it reads the same in any language. full: whole sheets instead of cut parts
const cutNumber = (g) => materialByName(g.m)?.buy?.[cutKey(g.t)]?.no || '';
const shoppingText = (groups, full) =>
  groups
    .map((g) => {
      const s = full && fullSheetsFor(g);
      return [
        pieceName(g) + (!full && cutNumber(g) ? `  (${cutNumber(g)})` : ''),
        ...(s
          ? [`${s.n}x  ${s.f.join(' × ')} mm${s.no ? `  (${s.no})` : ''}`]
          : g.rows.map((r) => `${r.n}x  ${r.l} × ${r.w} mm`)),
      ].join('\n');
    })
    .join('\n\n');

// from a backup file: only what the app knows. ids = the new id of each piece in that file, pics = its photos
function readProjects(list, ids, pics) {
  const count = (x, most = MOST) => Math.min(most, Math.floor(toNumber(x))),
    text = (x) => String(x ?? '').slice(0, 80);
  return (Array.isArray(list) ? list : []).map((pr, i) => {
    const parts = (pr.parts || [])
      .map((x) => {
        const l = Math.round(toNumber(x.l)),
          w = Math.round(toNumber(x.w));
        return {
          id: count(x.id, 1e9),
          name: text(x.name),
          m: text(x.m),
          t: toNumber(x.t),
          l: Math.max(l, w),
          w: Math.min(l, w),
          q: pieceCount(x.q),
          cut: count(x.cut),
          got: count(x.got),
          buy: count(x.buy),
        };
      })
      .filter((x, k, all) => x.id && x.m && x.t && x.w && all.findIndex((y) => y.id === x.id) === k);
    return {
      id: i + 1,
      name: text(pr.name) || 'Project',
      client: text(pr.client),
      date: isDay(pr.date) ? pr.date : dayOf(),
      pic: typeof pr.pic === 'string' && Object.hasOwn(pics, pr.pic) ? pr.pic : '',
      on: pr.on ? 1 : 0,
      done: pr.done ? 1 : 0,
      ...(typeof pr.s === 'string' && { s: pr.s.slice(0, 4000) }),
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
            (c) => Array.isArray(c) && c.length === 5 && c.every((v) => Number.isFinite(v) && v >= 0),
          ),
          ...(s.whole && { whole: 1 }),
        })),
      skip: (pr.skip || []).map((id) => ids.get(id)).filter(Boolean),
    };
  });
}
