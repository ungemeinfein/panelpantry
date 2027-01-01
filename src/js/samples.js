// Up to version 0.78 the app came with made-up stock, projects, hardware, paint and dates in the checklist. New ones are never made any
// more; this takes away what is left of them, wherever it turns up: on this device, in the shared list, in an old backup, in what comes
// back when he signs out, or through Undo. Own things have to stay, so whatever somebody has edited or put something of his own into
// counts as his own. Can go once no device and no backup from before 0.79 is around.
//
// How they are marked in saved data:
//   pieces    s = [the note they came with]; editing one took the mark off. sq = how many of several are samples, the rest was added.
//             An offcut of a sample is marked too
//   supplies  s = what they looked like, see supplyLook()
//   projects  s = the same, see projectLook()
//   tasks     s = the made-up time in last or was
// state.smp = the locations and materials that came along with them

// an offcut with a photo or a note of its own was a real piece of wood, whatever it was cut from
const SAMPLE_NOTE = 'One corner is missing';
const isSample = (p) =>
  !!p.s && p.s[0] === (p.note || '') && !(p.off && (p.photos?.length || (p.note && p.note !== SAMPLE_NOTE)));
const samplesIn = (p) => (isSample(p) ? p.q : Math.min(p.sq || 0, p.q));

const supplyLook = (s) =>
  JSON.stringify([
    ...[s.k, s.name, s.ml, s.loc, s.no, s.pics[0] || ''],
    ...(s.len || s.d || s.pics[1] ? [s.len, s.d, s.pics.slice(1)] : []),
    ...(s.type || s.sheen || s.tone ? [s.type, s.sheen, s.tone] : []),
    ...(s.base ? [s.base] : []),
    ...(s.kind || s.head || s.drive ? [s.kind, s.head, s.drive] : []),
    ...(s.ral || s.col ? [s.ral || s.col] : []),
  ]);
const lookOf = (x) => {
  try {
    return JSON.parse(x.s);
  } catch {
    return [];
  }
};
// Renaming a location changed how they look, too, and then the name of the picture was that on another device. Only editing or
// counting one leaves the time of it in ed. With a barcode it stands for something real
const isSampleSupply = (s) => {
  if (!s.s || s.eans?.length || s.note) return false;
  if (s.s === supplyLook(s)) return true;
  const rough = (look) => JSON.stringify(look.map((x, i) => (i === 3 ? '' : i === 5 ? !!x : x)));
  return !s.ed && rough(lookOf(s)) === rough(JSON.parse(supplyLook(s)));
};

const projectLook = (pr) =>
  JSON.stringify([pr.name, pr.client, pr.due, pr.pic, pr.parts.map((x) => [x.name, x.m, x.t, x.l, x.w, x.q])]);
// without the materials, as renaming one changed them here as well
const looksLikeSample = (pr) => {
  const rough = ([name, client, due, pic, parts = []]) =>
    JSON.stringify([name, client, due, pic, parts.map(([part, , ...sizes]) => [part, ...sizes])]);
  return !!pr.s && !pr.note && rough(lookOf(pr)) === rough(JSON.parse(projectLook(pr)));
};
// own wood that is reserved for it or was used for it makes a project his own; what was used of samples is not in state.uses
const isSampleProject = (pr) =>
  looksLikeSample(pr) &&
  !state.uses.some((u) => u.pr === pr.id) &&
  !pr.plan.some((s) => {
    const p = pieceById(s.p);
    return p && samplesIn(p) < p.q;
  });

// One shared entry without what is made up in it, null if nothing is left. For merge.js: two devices take the samples out of the same
// entry at the same time, and that must not count twice. What stays loses its mark, so it can't be taken for a sample later on. A project needs the rest of the stock to tell, so it stays as it is
function withoutSample(kind, x) {
  if (!x) return x;
  if (kind === 's' && (x.s || x.sq)) {
    const { s, sq, ...own } = x,
      q = x.q - samplesIn(x);
    return q > 0 ? { ...own, q } : null;
  }
  if (kind === 'u' && x.s) {
    const { s, ...own } = x;
    return isSampleSupply(x) ? null : own;
  }
  if (kind === 't' && x.s) {
    const { s, ...own } = x,
      real = (ms) => (ms === s ? 0 : ms);
    return { ...own, last: real(x.last), was: real(x.was) };
  }
  return x;
}

// takes them all out of state. Nothing happens where there are none
function removeSamples() {
  const { stock, projects, supplies } = state;
  state.projects = projects.filter((pr) => !isSampleProject(pr)); // first, while its pieces are still known
  for (const pr of state.projects) delete pr.s;
  // a real project that counted on made-up wood has to find other wood, and he should know
  const gone = new Map(stock.filter((p) => samplesIn(p) === p.q).map((p) => [p.id, p])),
    lost = unique(
      state.projects.flatMap((pr) =>
        pr.plan
          .filter((s) => gone.has(s.p))
          .map((s) => {
            const p = gone.get(s.p);
            return tr`${`${pieceName(p)}${p.no ? ` (${p.no})` : ''}`} for ${pr.name}`;
          }),
      ),
    );
  if (lost.length)
    state.news = tr`The sample pieces are gone for good. No longer reserved, as it was one of them: ${lost.join('; ')}.`;
  const clean = (kind, list) => list.map((x) => withoutSample(kind, x)).filter(Boolean);
  state.stock = clean('s', stock);
  state.supplies = clean('u', supplies);
  state.tasks = clean('t', state.tasks);
  if (state.used && isSample(state.used)) Object.assign(state, freshNavigation()); // its offcuts were being added
  // nobody wrote those numbers on anything, so the first real piece gets number 1
  if (gone.size && !state.stock.length && !state.ownNo && !state.sync) state.lastNo = 0;
  if (state.smp) {
    const { locs, mats } = state.smp,
      usedAt = (l) => [...state.stock, ...state.supplies].some((p) => p.loc === l),
      left = state.locs.filter((l) => !locs.includes(l) || usedAt(l)),
      wood = [...state.stock, ...state.projects.flatMap((pr) => pr.parts)];
    if (left.length) state.locs = left;
    if (!state.locs.includes(state.lastLoc)) state.lastLoc = state.locs[0];
    state.mats = state.mats.filter((m) => !mats.includes(m.n) || wood.some((p) => p.m === m.n));
  }
  delete state.smp;
}
