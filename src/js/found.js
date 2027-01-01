// How a search in Find ends. Once what was looked for is reserved or used there is nothing left to confirm and no reason to walk back
// through the questions: the message with Undo stays, and below it is one button that says where it leads. The phone's back button
// does the same, and there is no other way out at the top.
//
// state.find.end = it was just reserved: pr for which project, id the piece whose page shows it (0 = it was done in the results),
// left = how many of a job are still missing. state.find.from = the project whose page the search started from,
// state.find.held = the projects that parts of a job were reserved for, which count as done.

// still inside a search, also by way of a new project
const inSearch = () => [state.v, ...state.hist].includes('results');
// the ending on show here, unless that reservation is gone again
const searchEnd = () => {
  const { end } = state.find,
    here = end && (end.id ? state.v === 'piece' && end.id === state.id && !state.cut : state.v === 'results');
  return here && projectById(end.pr)?.plan.some((s) => end.on.includes(s.p)) ? end : null;
};
// how many of a job are missing after one was used
const stillToFind = () => (state.job ? Math.max(0, state.find.q - state.find.got) : 0);
// left = how many are still to be found
const endButton = (left, action) => {
  const from = projectById(state.find.from);
  return actionButton(
    action,
    '',
    `<span>${
      left
        ? trN(left, 'Find one more', 'Find {0} more')
        : from
          ? tr`Back to ${`<small>${esc(from.name)}</small>`}`
          : tr('Back to the home screen')
    }</span>`,
    'main',
  );
};
// from forproject(), before the cuts are noted as reserved. n = how many of the size that was asked for, 0 = the whole piece
function endSearch(pr, p, n, inResults) {
  const f = state.find,
    size = neededSize()[1],
    job = size && f.q > 1;
  if (job && !n) return; // another piece as a whole, which says nothing about the job
  const left = job ? Math.max(0, f.q - f.got - n) : 0;
  f.end = { pr: pr.id, id: inResults ? 0 : p.id, left, on: unique([...(f.end?.on || []), p.id]) };
  if (!job) return;
  f.held = unique([...(f.held || []), pr.id]);
  if (!f.got) f.lock = { m: p.m, t: p.t };
  f.got = f.q - left;
}
// a reservation made during this search is taken back
function countBack(lines) {
  const f = state.find,
    [l, w] = neededSize(),
    same = lines.filter((x) => x.c && f.held?.includes(x.pr.id) && sizeText(sizeOfLine(x)) === sizeText({ l, w }));
  f.got = Math.max(0, (f.got || 0) - same.length);
}

Object.assign(actions, {
  // to where the search was started
  searchdone() {
    const from = projectById(state.find.from);
    state.find.end = null;
    state.job = 0;
    state.form = state.used = null;
    if (!from) return actions.home();
    state.flow = 'projects';
    openProject(from.id);
  },
  // on with the job, straight from the results
  searchon() {
    state.find.end = null;
    state.job = 0;
    state.form = state.used = null;
    state.hist = state.find.from ? ['home', 'projects', 'project'] : ['home'];
    go('results', 1);
  },
});
