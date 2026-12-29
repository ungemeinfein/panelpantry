// Projects: the parts one build needs, which sheets they are cut from, and what has to be bought.
//
//   state.projects  id, name, parts, plan, skip = ids of pieces he doesn't want to use for it
//   a part          id, name, m, t, l, w, q as for pieces, l the longer side; cut = how many are cut from stock, got = how many
//                   are bought, buy = how many are on the shopping list. What is left over was not checked against the stock yet.
//   plan            one entry per sheet: p = id of the piece, cuts = [x, y, length along it, width across it, id of the part]
//
// "Planned" is never a state of a piece, only this link to it. So 2 of 5 alike can be planned, and nothing has to be kept in step.

const projectById = (id) => state.projects.find((pr) => pr.id === id);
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
// which projects a piece is planned for, and how many of it
const plannedFor = (id, except) =>
  state.projects
    .filter((pr) => pr.id !== except)
    .map((pr) => ({ pr, n: pr.plan.filter((s) => s.p === id).length }))
    .filter((x) => x.n);

// Pieces get used, edited and removed, and parts change. Whatever no longer holds leaves the plan, and its parts have to be checked again.
function tidyProjects() {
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
      if (!s.cuts.length) return false;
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
// everything that isn't cut or bought yet, checked against what no other project has planned
function checkProject(pr) {
  const sheets = [],
    missing = {};
  let elsewhere = 0;
  for (const kind of unique(pr.parts.map(kindOf))) {
    const parts = pr.parts.filter((x) => kindOf(x) === kind),
      pool = state.stock
        .filter((p) => kindOf(p) === kind && !pr.skip.includes(p.id))
        .map((p) => {
          const other = sum(plannedFor(p.id, pr.id), (x) => x.n);
          elsewhere += other;
          return { p, q: p.q - other };
        }),
      plan = planParts(pool, parts.map((x) => ({ id: x.id, l: x.l, w: x.w, n: x.q - x.cut - x.got }))); // prettier-ignore
    sheets.push(...plan.sheets);
    Object.assign(missing, plan.missing);
  }
  return { sheets, missing, elsewhere };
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
    const key = (s.p.id ?? s.p) + JSON.stringify(s.cuts),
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
// To paste into an email. Almost no words, so it reads the same in any language. full: whole sheets instead of cut parts
const shoppingText = (groups, full) =>
  groups
    .map((g) => {
      const s = full && fullSheetsFor(g);
      return [
        pieceName(g),
        ...(s
          ? [`${s.n}x  ${s.f.join(' × ')} mm${s.no ? `  (${s.no})` : ''}`]
          : g.rows.map((r) => `${r.n}x  ${r.l} × ${r.w} mm`)),
      ].join('\n');
    })
    .join('\n\n');

// from a backup file: only what the app knows. ids = the new id of each piece in that file
function readProjects(list, ids) {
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
      parts,
      plan: (pr.plan || [])
        .filter((s) => ids.has(s.p) && Array.isArray(s.cuts))
        .map((s) => ({
          p: ids.get(s.p),
          cuts: s.cuts.filter(
            (c) => Array.isArray(c) && c.length === 5 && c.every((v) => Number.isFinite(v) && v >= 0),
          ),
        })),
      skip: (pr.skip || []).map((id) => ids.get(id)).filter(Boolean),
    };
  });
}
