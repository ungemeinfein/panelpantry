// The question for "Reserved" and "Used": how many, and for which project. It opens over whatever is open, the page of a piece or a
// list, and never leads away from it.
//   Asked by the switch with the three states, it stands above the bar at the bottom, so the switch stays in view and shows already what
//   was tapped; closing it without an answer puts it back.
//   Asked by a menu behind three dots, it stays in the sheet where the menu was, over the bar. The same goes for "Buy more".
//
// All of it is in state.take: then = 'reserve', 'use' or 'move', q = how many, pick = the project that is ticked (0 = none),
// ends = which of several alike he picked himself, seen = the one he had on top of the pile, cuts = what Find was asked for, key = the reservation to move, step = 'cuts' while it asks which reserved cuts were made.

const asking = () => (sheet.open && state.take?.ask ? state.take.then : '');
const askProjects = () => activeProjects().filter((pr) => !pr.loose);

// Only what isn't clear already is asked. Nothing at all to ask: it is done right away, and Undo is there.
function openAsk(take) {
  const p = pieceById(state.id),
    { then } = take,
    above = state.take?.above,
    active = askProjects(),
    any = active.length || (then !== 'use' && archivedProjects().length),
    most = then === 'reserve' ? freeCount(p) : p.q;
  state.part = null;
  state.take = { q: 1, pick: 0, ...take, count: then !== 'move' && !take.enough && most > 1 };
  const t = state.take;
  if (!any && !t.count && !t.step) return then === 'use' ? actions.take(1) : actions.newproject({ v: 'keep' });
  // ticked at the start: whose piece it is, or else the project picked last, or the only one there is
  const own = then === 'use' && plannedFor(p.id).find(({ pr }) => !pr.done)?.pr,
    last = then === 'use' && state.nopr ? null : active.find((pr) => pr.id === state.work);
  if (then !== 'move') t.pick = (own || last || (then === 'reserve' && active.length === 1 && active[0]))?.id || 0;
  // the board he went to on the page of the piece is the first one suggested, see pile.js
  if (state.v === 'piece' && onTop.id === p.id && boardsToAsk().some((k) => k.e === onTop.e)) t.seen = onTop.e;
  t.ask = 1;
  t.above = ['reserve', 'use'].includes(tappedId) || (tappedId === 'b-useother-' && above);
  openSheet(askTitle(), '', t.above ? 'above' : 'low');
  if (t.above) placeAsk();
  render(); // the switch; it paints the dialog too
}
// above the bar at the bottom, not over it
function placeAsk() {
  const box = $('phone').getBoundingClientRect(),
    bar = $('bar').offsetHeight;
  sheet.style.setProperty('--clear', `${bar}px`);
  Object.assign(sheet.style, {
    left: `${box.left + 12}px`,
    width: `${box.width - 24}px`,
    bottom: `${Math.max(0, innerHeight - box.bottom) + bar + 10}px`,
  });
}
const askTitle = () => {
  const { then, step } = state.take;
  if (step === 'cuts') return tr('Which did you cut?');
  if (then === 'use' && !askProjects().length) return tr('How many did you use?');
  return {
    reserve: tr('Reserve for which project?'),
    use: tr('Used for which project?'),
    move: tr('Move to which project?'),
  }[then];
};
function paintAsk() {
  if (!asking()) return;
  const { then, step, q, pick, count, key } = state.take,
    p = pieceById(state.id),
    along = sheet.querySelector('.boards')?.scrollTop || 0,
    list = sheet.querySelector('.choices')?.scrollTop, // missing while the dialog opens
    focused = sheet.contains(document.activeElement) && document.activeElement.id,
    size = neededSize();
  const boards = boardsHtml();
  let main;
  if (step === 'cuts') {
    const all = onPiece(p.id).filter((x) => x.c),
      lines = all.filter((x) => state.picked.includes(x.key));
    main = `<div class="choices">${listHtml(all.map((x) => lineRow(x, 'ask')))}</div>${actionButton('useother', '', state.cut && size[1] ? tr`Something else, ${size.join(' × ')} mm` : p.q > 1 ? tr('I used a whole one') : tr('I used the whole piece'), 'link')}<button class="main" id="askgo" data-a="usepicked"${lines.length ? '' : ' disabled'}>${pickedText(lines)}</button>`;
  } else {
    const from = then === 'move' && linesOf([key])[0]?.pr,
      ticked = projectById(pick),
      choice = (id, name, small) =>
        `<button role="radio" aria-checked="${pick === id}" id="ask-${id}" data-a="askpick" data-v="${id}"><i class="radio"></i><span>${name}${small ? `<small>${small}</small>` : ''}</span></button>`,
      active = askProjects(),
      projects = active.filter((pr) => pr !== from), // always in the order of My projects: a tap only moves the tick
      done = then === 'use' ? [] : archivedProjects().filter((pr) => pr !== from).slice(0, 5), // prettier-ignore
      most = mostOf('take.q');
    main = `${count ? `<div class="howmany"><span>${tr('How many')}<small>${then === 'reserve' && most < p.q ? tr`${most} of ${p.q} are free` : tr`of ${p.q}`}</small></span><button id="asklessq" data-a="askq" data-v="-1" aria-label="${tr('One fewer')}"${q < 2 ? ' disabled' : ''}>−</button><output id="askcount">${q}</output><button id="askmoreq" data-a="askq" data-v="1" aria-label="${tr('One more')}"${q >= most ? ' disabled' : ''}>+</button></div>${boards}` : ''}<div class="choices" role="radiogroup" aria-label="${tr('Project')}">${then === 'use' && active.length ? choice(0, tr('No project')) : ''}${projects.map((pr) => choice(pr.id, projectHtml(pr))).join('')}${done.map((pr) => choice(pr.id, projectHtml(pr), tr('Goes back to in progress'))).join('')}<button id="asknew" data-a="asknew">${icon('add')}<span>${tr('New project')}</span></button></div><button class="main" id="askgo" data-a="askgo"${then !== 'use' && !ticked ? ' disabled' : ''}>${{ reserve: tr('Reserve'), use: tr('Mark as used'), move: tr('Move') }[then]}</button>`;
  }
  sheet.setAttribute('aria-label', askTitle());
  sheet.innerHTML = `<div><h2>${askTitle()}</h2>${main}<button class="vh" data-a="shutsheet">${tr('Close')}</button></div>`;
  const choices = sheet.querySelector('.choices');
  if (boards) sheet.querySelector('.boards').scrollTop = along;
  const on = choices.querySelector('[role=radio][aria-checked=true]'),
    below = on && on.offsetTop + on.offsetHeight - choices.offsetTop - choices.clientHeight;
  choices.scrollTop = list ?? (below > 0 ? below + on.offsetHeight / 2 : 0); // what is ticked at the start is in view
  if (focused) $(focused)?.focus({ preventScroll: true });
}
// Which of several alike: the app suggests the first ones, and whoever doesn't care leaves it at that
const boardsToAsk = () => {
  const { then, pick } = state.take,
    p = pieceById(state.id),
    all = sheetsOf(p);
  return then === 'use'
    ? sheetsToUse(p, p.q, projectById(pick), all)
    : all.filter((k) => isUsable(p, k)).sort((a, b) => a.on.length - b.on.length || a.e - b.e);
};
const pickedBoards = () => {
  const { q, ends = [], seen } = state.take;
  return unique([...ends, ...(seen ? [seen] : []), ...boardsToAsk().map((k) => k.e)]).slice(0, q);
};
const boardsHtml = () => {
  const p = pieceById(state.id),
    { count, cuts, then } = state.take;
  if (!count || cuts || then === 'move' || !hasEnds(p)) return '';
  const now = pickedBoards();
  return `<div class="boards" role="group" aria-label="${tr('Which ones')}">${boardsToAsk()
    .sort((a, b) => a.e - b.e)
    .map(
      (k) =>
        `<button id="board-${k.e}" data-a="askboard" data-v="${k.e}" aria-pressed="${now.includes(k.e)}"><span class="plate">${endLabel(p, k.e)}</span>${k.on.length ? `<small>${tr('Reserved')}</small>` : ''}</button>`,
    )
    .join('')}</div>`;
};
// answered: the dialog goes, and state.take stays for what comes next
const askDone = () => {
  state.take.ask = 0;
  leaveSheet();
};
sheet.addEventListener('close', () => {
  if (sheet.open || !state.take?.ask) return;
  state.take = null;
  state.picked = [];
  render();
});

Object.assign(actions, {
  askpick(d) {
    state.take.pick = +d.v;
    paintAsk();
  },
  askq(d) {
    state.take.q = Math.max(1, Math.min(mostOf('take.q'), state.take.q + +d.v));
    state.take.ends = state.take.ends?.slice(0, state.take.q);
    paintAsk();
  },
  // another board: it takes the place of one the app had suggested, and one more than asked for counts up
  askboard(d) {
    const t = state.take,
      now = pickedBoards(),
      e = +d.v;
    if (!now.includes(e)) t.ends = [...(t.ends || []), e];
    else if (now.length > 1) t.ends = now.filter((x) => x !== e);
    else return;
    t.q = now.includes(e) ? t.ends.length : Math.max(t.q, t.ends.length);
    paintAsk();
  },
  asknew() {
    askDone();
    actions.newproject({ v: 'keep' });
  },
  askgo() {
    const { pick, then } = state.take;
    if (boardsHtml() && state.take.seen) state.take.ends = pickedBoards();
    if (then === 'use' && askProjects().length) state.nopr = pick ? 0 : 1;
    askDone();
    actions.forproject({ v: pick });
  },
  // the switch on a piece that was just marked as used: everything back, and then on to the other state
  unuse(d) {
    const { id } = state.used;
    while (state.v === 'used' && state.undo) actions.undo();
    if (state.v !== 'piece' || !pieceById(id)) return;
    state.id = id;
    if (d.v === 'free') actions.free();
    else if (freeCount(pieceById(id))) actions.reserve({ v: 'ask' });
  },
  stay() {}, // it is on "Used" already
});
