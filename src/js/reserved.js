// Everything that is reserved, cut by cut: marked as cut, changed, given to another project or released. The same few options show up
// wherever a cut does: on the page of its piece, after a tap on its grey area in the drawing, and in the list of all of them.

// One line per cut, and one per piece that is reserved as a whole (c missing). key stays the same until the plan changes.
const reservedLines = (fits = () => true) =>
  [...activeProjects(), ...archivedProjects()].flatMap((pr) =>
    pr.plan
      .flatMap((s, i) => {
        const p = pieceById(s.p);
        return s.cuts.length
          ? s.cuts.map((c) => ({ key: cutKeyOf(pr, c), pr, p, s, c, label: cutLabel(pr, c) }))
          : [{ key: `${pr.id}-w${i}`, pr, p, s, label: pr.let || '' }];
      })
      .filter((x) => x.p && fits(x))
      .sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true })),
  );
const linesOf = (keys) => reservedLines((x) => keys.includes(x.key));
const onPiece = (id) => reservedLines((x) => x.p.id === id);
const sizeOfLine = (x) => (x.c ? { l: Math.max(x.c[2], x.c[3]), w: Math.min(x.c[2], x.c[3]) } : x.p);
// a small filled tag, never a frame: that is how the numbers on the wood look
const markHtml = (label) => (label ? `<span class="mark"><span class="vh">Cut </span>${label}</span>` : '');
// a project's name with its letters behind it, wherever it stands as text: that is how he learns what MB1 belongs to
const projectHtml = (pr) => {
  if (!pr.let || pr.done || pr.loose) return esc(pr.name);
  const [, start, end] = pr.name.match(/^(.*?)(\S{0,14})$/s); // the end of the name keeps the letters company
  return `${esc(start)}<span class="letters">${esc(end)} <span class="mark">${pr.let}</span></span>`;
};
const nameOfPart = (x) => x.c && x.pr.parts.find((y) => y.id === x.c[4])?.name;
// tick = to pick several, otherwise a tap shows the options and the project stands above the line; where = the list of everything
// reserved: it says which piece a cut is on, a tap opens that piece as in every list, and only the box at the left picks
const lineRow = (x, tick, where) => {
  const on = state.picked?.includes(x.key),
    name = nameOfPart(x),
    size = sizeOfLine(x),
    picks = `data-a="pickline" data-v="${x.key}" role="checkbox" aria-checked="${!!on}"`,
    box = `<i class="tickbox">${on ? icon('tick') : ''}</i>`;
  // the list of everything reserved: the same lines as a piece in My stock, only with the cut's label beside the piece's number
  if (where)
    return `<li><button class="tick" id="tick-${x.key}" ${picks} aria-label="Pick ${x.label}, ${sizeText(size)}">${box}</button><button class="piece where" id="line-${x.key}" data-a="open" data-v="${x.p.id}"><span><b>${bigSizeHtml(size)}</b><span class="what">${esc(pieceName(x.p))}</span><span class="facts">${markHtml(x.label)}${plateHtml(x.p)}${factHtml('place', esc(x.p.loc))}</span>${x.c ? (name ? `<span class="facts">${esc(name)}</span>` : '') : `<span class="facts">Whole ${isFullSheet(x.p) ? 'sheet' : 'piece'}</span>`}</span></button><button class="more" data-a="cutmenu" data-v="${x.key}" aria-label="Options for ${x.label}, ${sizeText(size)}">${icon('menu')}</button></li>`;
  return `<li><button class="piece plain line${tick ? ' pick' : ''}" id="line-${x.key}" ${tick ? picks : `data-a="cutmenu" data-v="${x.key}"`}>${tick ? box : ''}<span><span class="lead">${markHtml(x.label)}<b>${bigSizeHtml(size)}</b></span>${tick ? `<span class="what">${esc(x.pr.name)}${name ? `, ${esc(name)}` : ''}</span>` : name ? `<span class="what">${esc(name)}</span>` : ''}${x.c ? '' : `<span class="what">Whole ${isFullSheet(x.p) ? 'sheet' : 'piece'}</span>`}</span>${tick ? '' : icon('more')}</button></li>`;
};
// one card on the page of a piece, by project; held = what is grey in the drawing above it
const linesHtml = (p, held) => {
  const all = onPiece(p.id);
  return all.length
    ? `<section class="field"><div class="grouphead"><h2>Reserved</h2>${heldNote(held, 'Cut them where you like')}</div><ul class="rows">${unique(
        all.map((x) => x.pr),
      )
        .map(
          (pr) =>
            `<li class="whose">${projectHtml(pr)}</li>${all
              .filter((x) => x.pr === pr)
              .map((x) => lineRow(x))
              .join('')}`,
        )
        .join('')}</ul></section>`
    : '';
};
// My stock has two views: every piece, or everything that is reserved
const stockViews = () => {
  const n = reservedLines().length;
  return n || state.v === 'reserved'
    ? `<div class="seg" role="group" aria-label="Show">${[
        ['stock', 'All pieces'],
        ['reserved', `Reserved <small>${n}</small>`],
      ]
        .map(
          ([v, t]) =>
            `<button id="view-${v}" data-a="stockview" data-v="${v}" class="${state.v === v ? 'on' : ''}" aria-pressed="${state.v === v}">${t}</button>`,
        )
        .join('')}</div>`
    : '';
};
const cutWord = (lines) => (lines.every((x) => !x.c) ? 'used' : 'cut');
const pickedText = (lines) =>
  lines.length > 1 ? `I ${cutWord(lines)} these ${lines.length}` : lines.length ? `I ${cutWord(lines)} ${lines[0].c ? lines[0].label : 'it'}` : 'I cut these'; // prettier-ignore

// Where to go on after using or releasing something. A piece that is gone has no page any more, so it is the screen before that.
const whence = () => {
  const { v, id, only, flow } = state,
    hist = [...state.hist],
    from = v === 'whatused' ? hist.pop() : v;
  return {
    v: from || 'home',
    hist,
    id,
    only,
    flow,
    top: v === 'whatused' ? state.take?.top || 0 : $('view').scrollTop,
  };
};
const returnTo = ({ v, hist, id, only, flow, top, gone }) => {
  Object.assign(state, { hist: [...hist], id, only, flow, form: null, used: null, rests: null, picked: [] });
  while (v === 'piece' && (gone || !pieceById(id))) v = state.hist.pop() || 'home';
  if (v === 'reserved' && !reservedLines((x) => !only || x.pr.id === only).length)
    v = only ? state.hist.pop() : 'stock';
  go(v || 'home', 1);
  $('view').scrollTop = top;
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
    [{ p: first }] = jobs;
  state.used = state.form = null;
  rememberUndo(
    `${cuts ? `Cut: ${partsText(cuts)}` : 'Used'}${jobs.length > 1 ? `${cuts ? ' from' : ':'} ${piecesText(jobs.length)}` : `${cuts ? ' from' : ':'} ${pieceName(first)}, ${sizeText(first)}`}.`,
  );
  const list = jobs.map(({ p, k, mine }) => {
    const owners = unique(mine.map((x) => x.pr)),
      took = (o, c) => mine.some((x) => x.s === o.s && (!c || !x.c || x.key === cutKeyOf(o.pr, c))),
      was = { ...p, n: 1 },
      { taken, waiting, lost } = useSheets(p, [k], owners[0], took);
    for (const pr of owners.slice(1)) noteUsed(pr, p, 1);
    if (lost.length) state.undo.text += ` It was reserved for ${lost.join(' and ')}.`;
    const log = logUse(p, 1, owners[0]);
    if (p.q > 1) p.q--;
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
    `${lines.length > 1 ? `${lines.length} reservations` : cuts.length ? `Reservation ${lines[0].label}` : 'Reservation'} removed.${cuts.length ? ` ${cuts.length > 1 ? 'The parts are' : 'The part is'} off the project’s list too.` : ''}`,
  );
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
      h: `${only ? `<div><h1>Reserved</h1><p class="soft">${projectHtml(projectById(only))}</p></div>` : `<h1 class="vh">Reserved</h1>${stockViews()}`}${
        unique(all.map((x) => x.pr))
          .map((pr) => {
            const own = all.filter((x) => x.pr === pr),
              full = own.every((x) => picked.includes(x.key));
            return `<section class="field"><div class="grouphead"><h2>${only ? partsText(own.length).replace('part', 'cut') : projectHtml(pr)}</h2>${own.length > 1 ? actionButton('pickall', pr.id, full ? 'None' : 'Select all', 'link') : ''}</div><ul class="rows">${own.map((x) => lineRow(x, 1, 1)).join('')}</ul></section>`;
          })
          .join('') || '<h2>Nothing is reserved.</h2>'
      }`,
      b: lines.length
        ? `${actionButton('droppicked', '', lines.length > 1 ? 'Remove reservations' : 'Remove reservation', 'link')}<button class="main" id="next" data-a="usepicked">${pickedText(lines)}</button>`
        : '',
    };
  },
  // "I used it" on a piece with reserved cuts: those, or something else
  whatused() {
    const p = pieceById(state.id),
      all = onPiece(p.id).filter((x) => x.c),
      lines = all.filter((x) => state.picked.includes(x.key)),
      size = neededSize();
    return {
      h: `${answerPills(`${pieceName(p)}, ${sizeText(p)}`)}<h1>Which did you cut?</h1><ul class="rows">${all.map((x) => lineRow(x, 1)).join('')}</ul>`,
      b: `${actionButton('useother', '', state.cut && size[1] ? `Something else, ${size.join(' × ')} mm` : p.q > 1 ? 'I used a whole one' : 'I used the whole piece', 'link')}<button class="main" id="next" data-a="usepicked"${lines.length ? '' : ' disabled'}>${pickedText(lines)}</button>`,
    };
  },
  // another size for one cut
  recut() {
    const x = linesOf([state.recut.key])[0],
      field = (k, label, go) =>
        `<label class="lab">${label}<input type="text" autocomplete="off" inputmode="numeric" maxlength="6" enterkeyhint="${go === 'saverecut' ? 'done' : 'next'}" id="n-recut.${k}" data-in="recut.${k}" data-go="${go}" value="${esc(state.recut[k])}"></label>`;
    return {
      h: `${answerPills(x.pr.name)}<h1>Change size</h1><div class="lead">${markHtml(x.label)}<span>on ${esc(pieceName(x.p))}, ${sizeText(x.p)}</span></div><div class="partin"><div class="sizes two">${field('l', 'Length, mm', 'recutwidth')}${field('w', 'Width, mm', 'saverecut')}</div></div>`,
      b: '<button class="main" id="next" data-a="saverecut">Save</button>',
    };
  },
  // several sheets were cut: what is left of each, in one go
  rests() {
    return {
      h: `<div><h1>What is left?</h1><p class="soft">Calculated sizes</p></div>${state.rests.list
        .map((u, i) =>
          u.rest.length
            ? `<section class="field"><h2>From ${u.no ? u.no + ', ' : ''}${esc(pieceName(u))}</h2><ul class="rows">${u.rest
                .map(
                  ([l, w], j) =>
                    `<li><button class="piece plain line pick" id="rest-${i}-${j}" data-a="keeprest" data-v="${i}-${j}" role="checkbox" aria-checked="${!!u.keep[j]}"><i class="tickbox">${u.keep[j] ? icon('tick') : ''}</i><span><b>${bigSizeHtml({ l, w })}</b></span></button></li>`,
                )
                .join('')}</ul></section>`
            : '',
        )
        .join('')}`,
      b: '<button class="main" id="next" data-a="restsdone">Done</button>',
      nobar: 1,
    };
  },
  marks() {
    return {
      h: `<h1>Write these on the offcuts</h1><ul class="rows">${state.marks.list
        .map(([id, n]) => [pieceById(id), n])
        .map(
          ([p, n]) =>
            `<li><div class="piece plain newno"><span><b>${bigSizeHtml(p)}</b><span class="what">${esc(pieceName(p))}${n > 1 ? `, ${n} pieces` : ''}</span></span><strong>${p.no}</strong></div></li>`,
        )
        .join('')}</ul>`,
      b: '<button class="main" id="next" data-a="marksdone">Done</button>',
      nobar: 1,
    };
  },
});

Object.assign(actions, {
  stockview(d) {
    state.only = 0;
    state.picked = [];
    go(d.v, 1);
  },
  // from the project's page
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
    useLines(state.picked);
  },
  droppicked() {
    releaseLines(state.picked);
  },
  useother() {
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
      `Options for ${x.label}, ${sizeText(size)}`,
      `<div class="about cut"><p class="lead">${markHtml(x.label)}<b>${bigSizeHtml(size)}</b></p><p>For ${projectHtml(x.pr)}${name ? `, ${esc(name)}` : ''}</p><p>${x.c ? 'On' : `Whole ${isFullSheet(x.p) ? 'sheet' : 'piece'},`} ${esc(pieceName(x.p))} ${plateHtml(x.p)}</p></div><ul>${it('useline', 'tick', x.c ? 'I cut this' : 'I used it')}${x.c ? it('recut', 'edit', 'Change size') : ''}${it('moveline', 'list', 'Move to another project')}${it('dropline', 'clear', 'Remove reservation', x.c ? 'Free again, and off the project’s list' : 'Free again for other projects')}</ul>`,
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
      'Make it free?',
      `<div class="about"><b>Remove all ${all.length} reservations?</b><p>For ${names.join(', ')}.${all.some((x) => x.c) ? ` The parts go off the ${names.length > 1 ? 'projects’ lists' : 'project’s list'} too.` : ''}</p></div><ul><li><button data-a="freeall" id="x-freeall">${icon('clear')}<span>Remove all ${all.length}</span></button></li></ul>`,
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
    if (l > longSide(x.p) || w > shortSide(x.p)) return showError(`The piece is only ${sizeText(x.p)}.`);
    const was = sizeOfLine(x);
    if (was.l !== l || was.w !== w) {
      const name = nameOfPart(x);
      rememberUndo(`${sizeText({ l, w })} instead of ${sizeText(was)}.`);
      dropLine(x);
      const known = new Set(x.pr.parts);
      if (reserveCuts(x.pr, x.p, [l, w], 1, 1)) state.undo.text += ' It may be tight.';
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
    state.take = { q: 1, then: 'move', key: d.v };
    state.part = null;
    state.projects.some((pr) => !pr.loose && pr !== x.pr) ? go('whichproject') : actions.newproject({ v: 'keep' });
  },
  // from forproject(): the project was picked
  moveto2(pr) {
    const [x] = linesOf([state.take.key]),
      name = nameOfPart(x),
      size = sizeOfLine(x);
    rememberUndo(`Reserved for ${pr.name} now, not for ${x.pr.name}.`);
    reopen(pr);
    if (x.c) {
      // the same place on the same sheet
      const own = sheetsOf(x.p).find((k) => k.on.some((o) => o.s === x.s))?.on.find((o) => o.pr === pr)?.s; // prettier-ignore
      dropLine(x);
      delete x.s.whole; // nobody can share a sheet that is reserved as a whole
      const known = new Set(pr.parts),
        part = partFor(pr, x.p, [size.l, size.w], 1),
        cut = [...x.c.slice(0, 4), part.id];
      if (!known.has(part) && name) part.name = name;
      own ? own.cuts.push(cut) : pr.plan.push({ p: x.p.id, cuts: [cut], ...(x.s.tight && { tight: 1 }) });
      pr.skip = pr.skip.filter((id) => id !== x.p.id);
    } else {
      dropLine(x);
      reservePiece(pr, x.p, 1);
    }
    state.take = null;
    while (['whichproject', 'p_name'].includes(state.hist.at(-1))) state.hist.pop();
    actions.back();
  },
  // the calculated offcut of one sheet: straight to the check screen, where every value can still be changed
  suggested(d) {
    const u = state.used,
      [l, w, turned] = u.rest[+d.v];
    actions.left();
    Object.assign(state.form, { l: String(l), w: String(w), g: !u.g !== !turned ? 1 : 0 });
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
    if (open.length) state.undo.text += ` No longer reserved: ${open.map(waitingText).join('; ')}.`;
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
