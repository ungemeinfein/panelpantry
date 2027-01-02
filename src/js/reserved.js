// Everything that is reserved, cut by cut: marked as cut, changed, given to another project or released. The same few options show up
// wherever a cut does: on the page of its piece, after a tap on its grey area in the drawing, and in the list of all of them.

// One line per cut, and one per piece that is reserved as a whole (c missing; it has no label but its own number, P17). key stays the same until the plan changes.
const reservedLines = (fits = () => true) =>
  [...activeProjects(), ...archivedProjects()].flatMap((pr) =>
    pr.plan
      .flatMap((s, i) => {
        const p = pieceById(s.p);
        return s.cuts.length
          ? s.cuts.map((c) => ({ key: cutKeyOf(pr, c), pr, p, s, c, label: cutLabel(pr, c) }))
          : [{ key: `${pr.id}-w${i}`, pr, p, s, label: '' }];
      })
      .filter((x) => x.p && fits(x))
      .sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true })),
  );
const linesOf = (keys) => reservedLines((x) => keys.includes(x.key));
const onPiece = (id) => reservedLines((x) => x.p.id === id);
const sizeOfLine = (x) => (x.c ? { l: Math.max(x.c[2], x.c[3]), w: Math.min(x.c[2], x.c[3]) } : x.p);
// a small filled tag, never a frame: that is how the numbers on the wood look
const markHtml = (label) => (label ? `<span class="mark"><span class="vh">${tr('Cut')} </span>${label}</span>` : '');
// a project's name with its letters behind it, wherever it stands as text: that is how he learns what MB1 belongs to.
// Only where the labels of its cuts stand right next to it they are left out, or the same tag is there twice: lines = what is listed there.
const projectHtml = (pr, lines = []) => {
  if (!pr.let || pr.done || pr.loose || lines.some((x) => x.pr === pr && x.c)) return esc(pr.name);
  const [, start, end] = pr.name.match(/^(.*?)(\S{0,14})$/s); // the end of the name keeps the letters company
  return `${esc(start)}<span class="letters">${esc(end)} <span class="mark">${pr.let}</span></span>`;
};
// the piece it is on, and which of several alike
const boardOf = (x) => withEnds(x.p, [endOf(x.p, x.s)]);
const nameOfPart = (x) => x.c && x.pr.parts.find((y) => y.id === x.c[4])?.name;
const wholeText = (x) => (isFullSheet(x.p) ? tr('Whole sheet') : tr('Whole piece'));
// One reserved cut in a list. The label in front of the size is its own; the number of the sheet it is on is one of the facts.
//   'piece'  on the page of its sheet: a tap shows the options, as a cut has no page
//   'all'    in the list of everything reserved: a tap opens the sheet, the box picks
//   'ask'    under "Which did you cut?": the whole row picks
const lineRow = (x, where) => {
  const name = nameOfPart(x),
    size = sizeOfLine(x),
    called = `${x.label || wholeText(x)}, ${sizeText(size)}`,
    tick = { a: 'pickline', v: x.key, on: state.picked?.includes(x.key), id: `tick-${x.key}`, label: tr`Pick ${called}` }, // prettier-ignore
    dots = dotsButton('cutmenu', x.key, called),
    head = { id: `line-${x.key}`, kind: 'line', labels: markHtml(x.label), title: bigSizeHtml(size) },
    board = hasEnds(x.p) && where !== 'all' ? [plateHtml(boardOf(x))] : [], // which of them, or there is nothing to tell apart
    part = x.c ? esc(name || '') : wholeText(x);
  if (where === 'all')
    return listItem({
      ...head,
      open: ['open', x.p.id],
      tick,
      what: esc(pieceName(x.p)),
      facts: [`<span class="from">${plateHtml(boardOf(x))}${factHtml('place', esc(x.p.loc))}</span>`, part],
      dots,
    });
  if (where === 'ask') return listItem({ ...head, tick, what: part, facts: [...board, projectHtml(x.pr, [x])] });
  return listItem({ ...head, open: ['cutmenu', x.key], what: part, facts: board, dots, apart: false });
};
// one card on the page of a piece, by project; held = what is grey in the drawing above it
const linesHtml = (p, held) => {
  const all = onPiece(p.id);
  return all.length
    ? `<section class="field"><div class="grouphead"><h2>${tr('Reserved')}</h2>${heldNote(held, tr('Cut them where you like'))}</div><ul class="rows">${unique(
        all.map((x) => x.pr),
      )
        .map(
          (pr) =>
            `<li class="whose">${projectHtml(pr, all)}</li>${all
              .filter((x) => x.pr === pr)
              .map((x) => lineRow(x, 'piece'))
              .join('')}`,
        )
        .join('')}</ul></section>`
    : '';
};
const pickedText = (lines) =>
  !lines.length
    ? tr('I cut these')
    : lines.length > 1
      ? lines.some((x) => x.c)
        ? tr`I cut these ${lines.length}`
        : tr`I used these ${lines.length}`
      : lines[0].c
        ? tr`I cut ${lines[0].label}`
        : tr('I used it');

// Where to go on after using or releasing something. A piece that is gone has no page any more, so it is the screen before that.
const whence = () => {
  const { v, id, only, flow } = state,
    hist = [...state.hist];
  return {
    v,
    hist,
    id,
    only,
    flow,
    top: $('view').scrollTop,
  };
};
const returnTo = ({ v, hist, id, only, flow, top, gone }) => {
  Object.assign(state, { hist: [...hist], id, only, flow, form: null, used: null, rests: null, picked: [] });
  while (v === 'piece' && (gone || !pieceById(id))) v = state.hist.pop() || 'home';
  if (v === 'reserved' && !reservedLines((x) => !only || x.pr.id === only).length) v = state.hist.pop() || 'stock';
  go(v || 'home', 1);
  $('view').scrollTop = gone && v === openedFrom?.v ? openedFrom.top : top;
};
// The options may have been opened from the full screen drawing: that closes too, or the message with Undo would be behind it
const leaveOverlays = () => {
  if (sheet.open) leaveSheet();
  if ($('full').open) $('full').close();
};
// the offcut of a sheet that was cut, straight into the stock
function addOffcut(u, [l, w, turned]) {
  const p = {
      id: newId(),
      m: u.m,
      t: u.t,
      l,
      w,
      g: showsGrain(u.m) && !u.g !== !turned ? 1 : 0,
      q: 1,
      loc: u.loc,
      photos: [],
      note: '',
      ...originOf({ re: u.re, off: 1 }),
      on: Date.now(),
      ...(u.s && { s: [''] }),
    },
    twin = twinOf(p);
  if (twin) addToTwin(twin, p);
  else {
    p.no = newNumber(p.m);
    state.stock.push(p);
  }
  logOffcut(u.log, p);
  u.waiting = moveWaiting(twin || p, u.waiting).rest;
  return (twin || p).id;
}
// These cuts are made and these pieces used, on as many sheets as it takes. Each sheet leaves the stock; what else was reserved on it
// waits for its offcut. One sheet: asked for offcuts as always. Several: one question for all of them, with calculated sizes.
function useLines(keys) {
  const lines = linesOf(keys);
  if (!lines.length) return render();
  const back = whence(),
    jobs = unique(lines.map((x) => x.p)).flatMap((p) =>
      sheetsOf(p)
        .map((k) => ({ p, k, mine: lines.filter((x) => k.on.some((o) => o.s === x.s)) }))
        .filter((j) => j.mine.length),
    ),
    cuts = lines.filter((x) => x.c).length,
    [{ p: first }] = jobs,
    from = jobs.length > 1 ? piecesText(jobs.length) : `${pieceName(first)}, ${sizeText(first)}`;
  state.used = state.form = null;
  rememberUndo(cuts ? tr`Cut: ${partsText(cuts)} from ${from}.` : tr`Used: ${from}.`);
  for (const p of unique(jobs.map((j) => j.p))) keepEnds(p);
  const list = jobs.map(({ p, k, mine }) => {
    const owners = unique(mine.map((x) => x.pr)),
      took = (o, c) => mine.some((x) => x.s === o.s && (!c || !x.c || x.key === cutKeyOf(o.pr, c))),
      was = { ...withEnds(p, [k.e]), n: 1 },
      { taken, waiting, lost } = useSheets(p, [k], owners[0], took);
    for (const pr of owners.slice(1)) noteUsed(pr, p, 1);
    if (lost.length) state.undo.text += tr` It was reserved for ${andList(lost)}.`;
    const log = logUse(p, 1, owners[0], [k.e]);
    if (p.q > 1) takeEnds(p, [k.e]);
    else state.stock.splice(state.stock.indexOf(p), 1);
    return { ...was, log, waiting, rest: restsOf(was, taken, waiting), made: mine.map((x) => x.label) };
  });
  // checked now: an offcut may get the id of the piece it comes from
  back.gone = !pieceById(back.id);
  state.hist = [];
  state.picked = [];
  state.take = null;
  if (list.length === 1) {
    state.used = { ...list[0], back };
    return go('used', 1);
  }
  state.rests = { list: list.map((u) => ({ ...u, keep: u.rest.map(() => 1) })), back };
  list.some((u) => u.rest.length) ? go('rests', 1) : actions.restsdone();
}
const splitPart = (pr, x) => {
  if (--x.q < 1) pr.parts = pr.parts.filter((y) => y !== x);
};
// takes a line out of the plan, and the part with it: he doesn't need it any more, or gets it another way
function dropLine({ pr, s, c }) {
  if (c) {
    s.cuts = s.cuts.filter((x) => x[4] !== c[4] || x[5] !== c[5]);
    splitPart(pr, pr.parts.find((x) => x.id === c[4])); // prettier-ignore
  }
  if (!s.cuts.length && (!c || !s.whole)) pr.plan = pr.plan.filter((x) => x !== s);
}
const releaseLines = (keys) => {
  const lines = linesOf(keys),
    cuts = lines.filter((x) => x.c);
  if (!lines.length) return render();
  rememberUndo(
    [
      lines.length > 1
        ? tr`${lines.length} reservations removed.`
        : cuts.length
          ? tr`Reservation ${lines[0].label} removed.`
          : tr('Reservation removed.'),
      cuts.length > 1
        ? tr('The parts are off the project’s list too.')
        : cuts.length && tr('The part is off the project’s list too.'),
    ]
      .filter(Boolean)
      .join(' '),
  );
  countBack(lines);
  lines.forEach(dropLine);
  state.picked = [];
  render();
};

Object.assign(screens, {
  // everything reserved, by project; state.only = the one project it was opened from
  reserved() {
    const { only } = state,
      all = reservedLines((x) => !only || x.pr.id === only),
      picked = (state.picked = (state.picked || []).filter((k) => all.some((x) => x.key === k))),
      lines = all.filter((x) => picked.includes(x.key));
    return {
      h: `${only ? `<h1><span class="vh">${tr('Reserved for')} </span>${projectHtml(projectById(only), all)}</h1>` : `<h1 class="vh">${tr('Reserved')}</h1>`}${
        unique(all.map((x) => x.pr))
          .map((pr) => {
            const own = all.filter((x) => x.pr === pr),
              full = own.every((x) => picked.includes(x.key));
            return `<section class="field"><div class="grouphead"><h2>${only ? trN(own.length, '1 cut', '{0} cuts') : projectHtml(pr, own)}</h2>${own.length > 1 ? actionButton('pickall', pr.id, full ? tr('None') : tr('Select all'), 'link') : ''}</div>${listHtml(own.map((x) => lineRow(x, 'all')))}</section>`;
          })
          .join('') || blankHtml('mark', tr('Nothing is reserved.'))
      }`,
      b: lines.length
        ? `${actionButton('droppicked', '', lines.length > 1 ? tr('Remove reservations') : tr('Remove reservation'), 'link')}<button class="main" id="next" data-a="usepicked">${pickedText(lines)}</button>`
        : '',
    };
  },
  // another size for one cut
  recut() {
    const x = linesOf([state.recut.key])[0],
      field = (k, label, go) =>
        `<label class="lab">${label}<input type="text" autocomplete="off" inputmode="numeric" maxlength="6" enterkeyhint="${go === 'saverecut' ? 'done' : 'next'}" id="n-recut.${k}" data-in="recut.${k}" data-go="${go}" value="${esc(state.recut[k])}"></label>`;
    return {
      h: `${answerPills(x.pr.name)}<h1>${tr('Change size')}</h1><div class="lead onwhat">${markHtml(x.label)}<span class="soft">${tr`on ${esc(pieceName(x.p))}, ${sizeText(x.p)}`}</span></div><div class="partin"><div class="sizes two">${field('l', tr('Length, mm'), 'recutwidth')}${field('w', tr('Width, mm'), 'saverecut')}</div></div>`,
      b: `<button class="main" id="next" data-a="saverecut">${tr('Save')}</button>`,
    };
  },
  // several sheets were cut: what is left of each, in one go
  rests() {
    return {
      h: `<div><h1>${tr('What is left?')}</h1><p class="soft">${tr('Calculated sizes')}</p></div>${state.rests.list
        .map((u, i) =>
          u.rest.length
            ? `<section class="field"><h2>${tr`From ${(u.no ? shortLabel(u) + ', ' : '') + esc(pieceName(u))}`}</h2>${listHtml(
                u.rest.map(([l, w], j) =>
                  listItem({
                    id: `rest-${i}-${j}`,
                    tick: { a: 'keeprest', v: `${i}-${j}`, on: u.keep[j] },
                    title: bigSizeHtml({ l, w }),
                  }),
                ),
              )}</section>`
            : '',
        )
        .join('')}`,
      b: `<button class="main" id="next" data-a="restsdone">${tr('Done')}</button>`,
      nobar: 1,
    };
  },
  marks() {
    return {
      h: `<h1>${tr('Write these on the offcuts')}</h1>${listHtml(
        state.marks.list
          .map(([id, n]) => [pieceById(id), n])
          // the number is what this screen is about, so here it is big and not in front of the size
          .map(([p, n]) =>
            listItem({
              title: bigSizeHtml(p),
              what: `${esc(pieceName(p))}${n > 1 ? `, ${piecesText(n)}` : ''}`,
              side: `<strong>${endsText(newestEnds(p, n))}</strong>`,
            }),
          ),
      )}`,
      b: `<button class="main" id="next" data-a="marksdone">${tr('Done')}</button>`,
      nobar: 1,
    };
  },
});

Object.assign(actions, {
  // from the project's page, or with 0 from My stock
  reservedof(d) {
    state.only = +d.v;
    state.picked = [];
    go('reserved');
  },
  pickline(d) {
    const a = state.picked;
    state.picked = a.includes(d.v) ? a.filter((k) => k !== d.v) : [...a, d.v];
    render();
  },
  pickall(d) {
    const own = reservedLines((x) => x.pr.id === +d.v).map((x) => x.key),
      full = own.every((k) => state.picked.includes(k));
    state.picked = [...state.picked.filter((k) => !own.includes(k)), ...(full ? [] : own)];
    render();
  },
  usepicked() {
    if (asking()) askDone();
    useLines(state.picked);
  },
  droppicked() {
    releaseLines(state.picked);
  },
  // not one of the reserved cuts: how many whole ones, and for which project
  useother() {
    askDone();
    actions.use({ v: 'other' });
  },
  // what can be done with one cut
  cutmenu(d) {
    const [x] = linesOf([d.v]);
    if (!x) return;
    const name = nameOfPart(x),
      size = sizeOfLine(x),
      it = (go, i, t, small) =>
        `<li><button data-a="${go}" data-v="${x.key}" id="x-${go}">${icon(i)}<span>${t}${small ? `<small>${small}</small>` : ''}</span></button></li>`;
    openSheet(
      tr`Options for ${x.label || wholeText(x)}, ${sizeText(size)}`,
      `<div class="about cut"><p class="lead">${markHtml(x.label)}<b>${bigSizeHtml(size)}</b></p><p>${tr`For ${projectHtml(x.pr, [x]) + (name ? `, ${esc(name)}` : '')}`}</p><p>${x.c ? tr`On ${esc(pieceName(x.p))}` : `${wholeText(x)}, ${esc(pieceName(x.p))}`} ${plateHtml(boardOf(x))}</p></div><ul>${it('useline', 'tick', x.c ? tr('I cut this') : tr('I used it'))}${x.c ? it('recut', 'edit', tr('Change size')) : ''}${it('moveline', 'list', tr('Move to another project'))}${it('dropline', 'clear', tr('Remove reservation'), x.c ? tr('Free again, and off the project’s list') : tr('Free again for other projects'))}</ul>`,
    );
  },
  useline(d) {
    leaveOverlays();
    useLines([d.v]);
  },
  dropline(d) {
    leaveOverlays();
    releaseLines([d.v]);
  },
  // "Free" in the switch on the page of a piece: one reservation goes right away, several only after a look at how many
  free() {
    const all = onPiece(state.id);
    if (!all.length) return;
    if (all.length < 2) return releaseLines(all.map((x) => x.key));
    const names = unique(all.map((x) => esc(x.pr.name)));
    openSheet(
      tr('Make it free?'),
      `<div class="about"><b>${tr`Remove all ${all.length} reservations?`}</b><p>${tr`For ${names.join(', ')}.`}${!all.some((x) => x.c) ? '' : ` ${names.length > 1 ? tr('The parts go off the projects’ lists too.') : tr('The parts go off the project’s list too.')}`}</p></div><ul><li><button data-a="freeall" id="x-freeall">${icon('clear')}<span>${tr`Remove all ${all.length}`}</span></button></li></ul>`,
    );
  },
  freeall() {
    leaveOverlays();
    releaseLines(onPiece(state.id).map((x) => x.key));
  },
  // nothing left to reserve: what can be done with the reservation, or the list of them if there are several
  toreserved() {
    const all = onPiece(state.id);
    if (all.length === 1) return actions.cutmenu({ v: all[0].key });
    $('view').querySelector('.whose')?.closest('section').scrollIntoView({ block: 'start', behavior: 'smooth' });
  },
  recut(d) {
    leaveOverlays();
    const { l, w } = sizeOfLine(linesOf([d.v])[0]);
    state.recut = { key: d.v, l, w };
    go('recut');
  },
  recutwidth() {
    $('n-recut.w').focus();
  },
  saverecut() {
    const [x] = linesOf([state.recut.key]),
      a = Math.round(toNumber(state.recut.l)),
      b = Math.round(toNumber(state.recut.w)),
      l = Math.max(a, b),
      w = Math.min(a, b);
    if (!w) return $(a ? 'n-recut.w' : 'n-recut.l').focus();
    if (l > longSide(x.p) || w > shortSide(x.p)) return showError(tr`The piece is only ${sizeText(x.p)}.`);
    const was = sizeOfLine(x);
    if (was.l !== l || was.w !== w) {
      const name = nameOfPart(x);
      rememberUndo(tr`${sizeText({ l, w })} instead of ${sizeText(was)}.`);
      const e = endOf(x.p, x.s);
      dropLine(x);
      const known = new Set(x.pr.parts);
      if (reserveCuts(x.pr, x.p, [l, w], 1, 1)) state.undo.text += ` ${tr('It may be tight.')}`;
      const fresh0 = x.pr.plan.find((s) => s.p === x.p.id && s.cuts.some((c) => !c[5]));
      if (fresh0?.cuts.length === 1) chooseEnds(x.p, [fresh0], [e]); // on the same board as before
      const fresh = x.pr.parts.find((y) => !known.has(y));
      if (fresh && name) fresh.name = name;
      cutsOf(x.pr)
        .find((c) => !c[5])
        ?.push(x.c[5]); // still the same cut
    }
    actions.back();
  },
  moveline(d) {
    leaveOverlays();
    const [x] = linesOf([d.v]);
    state.id = x.p.id;
    state.part = null;
    if (state.projects.some((pr) => !pr.loose && pr !== x.pr)) return openAsk({ then: 'move', key: d.v });
    state.take = { q: 1, then: 'move', key: d.v };
    actions.newproject({ v: 'keep' });
  },
  // from forproject(): the project was picked
  moveto2(pr) {
    const [x] = linesOf([state.take.key]),
      name = nameOfPart(x),
      size = sizeOfLine(x);
    rememberUndo(tr`Reserved for ${pr.name} now, not for ${x.pr.name}.`);
    reopen(pr);
    keepEnds(x.p);
    const { e } = x.s;
    if (x.c) {
      // the same place on the same sheet
      const own = sheetsOf(x.p).find((k) => k.on.some((o) => o.s === x.s))?.on.find((o) => o.pr === pr)?.s; // prettier-ignore
      dropLine(x);
      delete x.s.whole; // nobody can share a sheet that is reserved as a whole
      const known = new Set(pr.parts),
        part = partFor(pr, x.p, [size.l, size.w], 1),
        cut = [...x.c.slice(0, 4), part.id];
      if (!known.has(part) && name) part.name = name;
      own
        ? own.cuts.push(cut)
        : pr.plan.push({ p: x.p.id, cuts: [cut], ...(x.s.tight && { tight: 1 }), ...(e && { e }) });
      pr.skip = pr.skip.filter((id) => id !== x.p.id);
    } else {
      dropLine(x);
      reservePiece(pr, x.p, 1, e ? [e] : []);
    }
    state.take = null;
    state.v === 'p_name' ? actions.back() : render();
  },
  // the calculated offcut of one sheet: straight to the check screen, where every value can still be changed
  suggested(d) {
    const u = state.used,
      [l, w, turned] = u.rest[+d.v];
    actions.left();
    Object.assign(state.form, { l: String(l), w: String(w), q: u.n || 1, g: !u.g !== !turned ? 1 : 0 });
    state.hist = ['used'];
    go('a_done', 1);
  },
  keeprest(d) {
    const [i, j] = d.v.split('-').map(Number),
      { keep } = state.rests.list[i];
    keep[j] = keep[j] ? 0 : 1;
    render();
  },
  restsdone() {
    const { list, back } = state.rests,
      added = new Map();
    for (const u of list) {
      u.rest.forEach((r, j) => {
        if (!u.keep[j]) return;
        const id = addOffcut(u, r);
        added.set(id, (added.get(id) || 0) + 1);
      });
    }
    const open = list.flatMap((u) => u.waiting);
    if (open.length) state.undo.text += tr` No longer reserved: ${open.map(waitingText).join('; ')}.`;
    if (!added.size) return returnTo(back);
    state.rests = null;
    state.marks = { list: [...added], back };
    go('marks', 1);
  },
  marksdone() {
    const { back } = state.marks;
    state.marks = null;
    returnTo(back);
  },
});

// A tap on a grey area says what it is for. It comes before the tap that opens the drawing full screen, which is still there on
// the free wood and all around it.
const inPolygon = (q, x, y) => {
  let inside = false;
  q.forEach(([a, b], i) => {
    const [c, d] = q[(i + 1) % q.length];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) inside = !inside;
  });
  return inside;
};
document.addEventListener(
  'click',
  (e) => {
    const cv = document.querySelector($('full').open ? '#full canvas[data-big]' : '#view canvas[data-big]');
    if (!cv?.areas?.length || !e.detail || sheet.open || !(e.target === cv || e.target.contains(cv))) return;
    if (Date.now() - lastTurnAt < 400) return;
    const f = cv.getBoundingClientRect(),
      hit = cv.areas.find((a) => inPolygon(a.q, e.clientX - f.left, e.clientY - f.top));
    if (!hit) return;
    e.stopPropagation();
    e.preventDefault();
    actions.cutmenu({ v: hit.key });
  },
  true,
);
