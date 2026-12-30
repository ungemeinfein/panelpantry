// What happens on a tap: a button with data-a="name" calls actions.name with its other data attributes.

// after answering: on to the next question, or back to the check screen when fixing one answer
// Fixing one answer: fix remembers the screen it started from, and answerGiven() returns there once the answer is given.
const answerGiven = (o, v) => {
  let x = o.fix;
  if (!x) return go(v);
  if (lostThickness(o) && !/_thick$/.test(x.v)) return go(o === state.form ? 'a_thick' : 'f_thick');
  if (!x.v) x = { v: 'a_done', hist: state.hist.slice(0, state.hist.lastIndexOf('a_done')) };
  o.fix = 0;
  state.hist = x.hist;
  if (x.v === state.v) {
    shownScreen = state.v;
    go(v);
  } else go(x.v, 1);
};
// after editing it from its own page: there again, one step before the change
const backToPiece = (p) => {
  const at = state.hist.lastIndexOf('piece');
  state.hist = at < 0 ? ['home'] : state.hist.slice(0, at);
  // the cuts from Find, as far as they still come out of it
  if (state.id !== p.id || !suitsFilter(state.find)(p)) state.cut = 0;
  if (state.cut) state.cut = Math.min(state.cut, cutLayout(p, neededSize()).cap);
  state.id = p.id;
  state.form = null;
  go('piece', 1);
};
// one after another from the same pile: the place is known, and can still be changed on "Check and save"
const afterSize = () => (state.form.more ? 'a_done' : 'a_loc');
const formAnswered = (v) => answerGiven(state.form, v),
  searchAnswered = () => {
    const f = state.find,
      x = f.fix;
    if (x && lostThickness(f)) return go('f_thick');
    if (x) {
      f.fix = 0;
      state.hist = x.hist;
      if (x.v !== 'results') state.hist.push(x.v);
      go('results', 1);
    } else go('results');
  };
const fieldAt = (k) => {
  const [o, p] = k.split('.');
  if (o.startsWith('supply-')) return [allOf(supplyById(+o.slice(7))), p]; // how many of it there are
  return [state[o], p];
};
// one more or one fewer, of pieces or millimetres; false when it can't go any further
const countOne = (d) => {
  const [o, k] = fieldAt(d.k),
    was = String(o[k]);
  o[k] =
    d.a === 'step'
      ? pieceCount(pieceCount(o[k], mostOf(d.k), leastOf(d.k)) + +d.v, mostOf(d.k), leastOf(d.k))
      : String(Math.max(0, Math.round((toNumber(o[k]) + +d.v) * 10) / 10) || '');
  if (d.k.startsWith('supply-') && String(o[k]) !== was) {
    supplyChanged(supplyById(+d.k.slice(7).split('.')[0]), +was);
    dropUndo();
  }
  return String(o[k]) !== was;
};
// a misheard word, put right once with a pill, is known the next time; the newest thirty are kept
const learnMishearing = () => {
  const f = state.find,
    x = f.odd,
    v = f[x?.k];
  if (!x || !v?.length) return;
  if ((x.k === 'm' && v.length === 1) || x.k === 't') {
    state.words = Object.fromEntries(
      [...Object.entries(state.words || {}).filter((e) => e[0] !== x.w), [x.w, x.k === 'm' ? v[0] : 'mm']].slice(-30),
    );
  }
  f.odd = null;
};
const roundSize = (o, k) => {
  o[k] = String(Math.round(toNumber(o[k])) || '');
}; // typed sizes are rounded to the millimetre
const actions = {
  start(d) {
    if (!state.undo?.stays || d.v === 'add') state.undo = null;
    const used = new Set(
      [...state.stock, ...(state.undo ? [state.undo.draft.form || { photos: state.undo.draft.sup.pics }] : [])].flatMap(
        (p) => p.photos,
      ),
    );
    for (const pr of state.projects) used.add(pr.pic);
    for (const s of state.supplies) s.pics.forEach((k) => used.add(k));
    if (state.sync) for (const k of picturesBefore()) used.add(k);
    for (const k in state.pics) if (!used.has(k)) delete state.pics[k];
    emptyReceiptBin();
    state.sf = freshNavigation().sf; // filters never outlive a visit, so no piece seems to have vanished
    for (const f of Object.values(state.uf || {})) Object.assign(f, blankSupplyFilter()); // the sorting stays, as in My stock
    state.job = 0;
    state.find.got = 0;
    state.hist = [];
    state.v = 'home';
    state.flow = d.v;
    if (d.v === 'find') {
      state.find = blankSearch();
      go('f_mat');
    } else if (d.v === 'add') {
      state.form = blankForm();
      go('a_mat');
    } else go(d.v);
  },
  changes() {
    openChangelog();
    go('news');
  },
  home() {
    if (SUPPLY_STEPS.includes(state.v)) {
      // Cancel, while adding hardware or paint
      const list = state.hist.includes('supplies'),
        draft = unsavedSupply();
      if (draft) state.undo = { text: 'Not saved.', draft };
      state.sup = null;
      state.hist = list ? ['home'] : [];
      return go(list ? 'supplies' : 'home', 1);
    }
    const f = state.form;
    const draft = unsavedPiece();
    if (draft) state.undo = { text: 'Not saved.', draft };
    const list = f?.list;
    state.hist = list ? ['home'] : [];
    state.job = 0;
    state.form = state.used = null;
    go(list ? (list.top === undefined ? 'stock' : 'results') : 'home', 1);
  },
  back() {
    if (sortMenuOpen) {
      sortMenuOpen = 0;
      return render();
    }
    if (state.v === 'label') return actions.written();
    if (state.v === 'used') return actions.finish();
    if (SUPPLY_STEPS.includes(state.v)) actions.supplyback();
    const f = state.form;
    for (const o of [f, state.find])
      if (
        o?.fix &&
        o.old &&
        state.hist.at(-1) === (o.fix.v || 'a_done') &&
        state.hist.length === (o.fix.hist?.length ?? -2) + 1
      ) {
        Object.assign(o, JSON.parse(o.old));
        o.fix = 0;
      }
    const was = state.v;
    state.v = state.hist.pop() || 'home';
    if (was === 'piece' && state.v === 'piece') {
      const x = state.trail?.pop();
      if (x) {
        [state.id, state.cut] = x;
        shownScreen = 'next';
      }
    }
    state.err = '';
    if (![state.v, ...state.hist].some((v) => v.startsWith('a_'))) state.form = null;
    render();
    // back from the page of a piece: the list is where he left it
    if (['piece', 'supply', 'project', 'p_part', 'shopsize', 'shopitem'].includes(was) && state.v === openedFrom?.v)
      $('view').scrollTop = openedFrom.top;
    if (was === 'howmany' && state.v === 'p_stock') $('hold-' + state.id)?.scrollIntoView({ block: 'center' });
  },
  go(d) {
    state.add = {};
    go(d.v);
  },
  notes() {
    document.body.classList.toggle('shownotes');
  },
  tick(d) {
    const [o, k] = fieldAt(d.k),
      v = state.v.endsWith('_thick') ? +d.v : d.v;
    o[k] = o[k].includes(v) ? o[k].filter((x) => x !== v) : [...o[k], v];
    render();
  },
  // "Clear selection": stays on the question
  unpick() {
    state.find[state.v === 'f_mat' ? 'm' : 't'] = [];
    render();
  },
  // "Doesn't matter", offered while nothing is picked: without a length there is no point in asking for the width or how many
  skip() {
    const f = state.find;
    if (!/_(len|wid)$/.test(state.v)) return actions.next();
    if (state.v === 'f_len') f.l = '';
    f.w = '';
    f.q = 1;
    searchAnswered();
  },
  spick(d) {
    if (state.v === 'supplies') {
      state.uq = d.v;
      state.sf.pick = [...supplyFilter()[d.v]];
      return go('u_filter');
    }
    state.sf.pick = [...state.sf[d.v]];
    go({ m: 's_mat', t: 's_thick', st: 's_state' }[d.v]);
  },
  ssize() {
    state.sf.tmp = state.sf.l;
    state.sf.tmpw = state.sf.w;
    go('s_long');
  },
  // "Any length" or "Any width": one of the two is enough
  sany() {
    state.sf[state.v === 's_long' ? 'tmp' : 'tmpw'] = '';
    if (state.v === 's_long') go('s_wide');
    else actions.filterSize();
  },
  filterSize() {
    const f = state.sf;
    f.l = f.tmp;
    f.w = f.tmpw;
    state.hist.pop(); // past the length, straight back to the list
    actions.back();
  },
  sall() {
    if (state.v === 'supplies') Object.assign(supplyFilter(), blankSupplyFilter());
    else state.sf = freshNavigation().sf;
    render();
  },
  open(d) {
    if (state.v === 'piece') {
      (state.trail ??= []).push([state.id, state.cut]);
      state.hist.push('piece');
      shownScreen = 'next';
    } else {
      state.trail = [];
      openedFrom = { v: state.v, top: $('view').scrollTop };
    }
    state.id = +d.v;
    state.cut = +d.n || 0;
    go('piece');
  },
  // added straight from the list: back to the list, at the new piece
  addhere() {
    state.undo = null;
    state.form = { ...blankForm(), list: 1 };
    go('a_mat');
  },
  // several pieces are one job: after each sheet, go back to what is still needed
  finish() {
    // no offcut was big enough for these
    if (state.used?.waiting?.length && state.undo)
      state.undo.text += ` No longer reserved: ${state.used.waiting.map(waitingText).join('; ')}.`;
    if (state.used?.back) return returnTo(state.used.back);
    // a sheet cut for a project: back to it
    if (state.used?.pr) {
      const { pr } = state.used;
      state.form = state.used = null;
      return openProject(pr);
    }
    if (state.used?.list) {
      const t = state.used.top;
      state.form = state.used = null;
      state.job = 0;
      state.hist = ['home'];
      go('stock', 1);
      $('view').scrollTop = t;
      return;
    }
    if (state.form?.list?.top !== undefined) {
      const { top } = state.form.list;
      state.form = state.used = null;
      state.hist = ['home'];
      go('results', 1);
      $('view').scrollTop = top;
      return;
    }
    if (state.form?.list) {
      const n = state.form.id || state.form.at || state.stock.at(-1).id;
      if (!state.form.id) state.sf = freshNavigation().sf;
      state.form = state.used = null;
      state.job = 0;
      state.hist = ['home'];
      go('stock', 1);
      $('p-' + n)?.scrollIntoView({ block: 'center' });
      return;
    }
    if (state.job && state.find.got < state.find.q) {
      state.form = state.used = null;
      state.hist = ['home'];
      go('results', 1);
    } else {
      state.job = 0;
      state.form = null;
      actions.home();
    }
  },
  // the menu slides up from the bottom, over whatever is open
  opts() {
    if (sortMenuOpen) {
      sortMenuOpen = 0;
      render();
    }
    const n = state.stock.reduce((s, p) => s + samplesIn(p), 0),
      unsaved = notBackedUp(),
      loose = receiptsNotBackedUp().length,
      own = suppliesNotBackedUp().length,
      waiting = [
        unsaved.length && piecesText(countPieces(unsaved)),
        own && suppliesText(own),
        loose && receiptsText(loose),
      ].filter(Boolean),
      active = activeProjects().length,
      sp = state.projects.filter(isSampleProject).length,
      su = state.supplies.filter(isSampleSupply).length,
      sd = state.tasks.filter(isSampleTime).length,
      it = (v, i, t, small, due) =>
        `<li><button${due ? ' class="due"' : ''} data-a="pickopt" data-v="${v}" id="o-${v}">${icon(i)}<span>${t}${small ? `<small>${small}</small>` : ''}</span></button></li>`,
      soon = (i, t) => `<li><button disabled class="soon">${icon(i)}<span>${t}</span>${SOON}</button></li>`;
    openSheet(
      'Menu',
      `<ul>${it('projects', 'list', 'My projects', active ? projectsText(active) : '')}${it('receipts', 'receipt', 'Receipts', state.receipts.length ? receiptsText(state.receipts.length) : '')}${it('tasks', 'wrench', 'Maintenance checklist', doneTasks() ? tasksText() : '')}${it('statistics', 'chart', 'Statistics')}${it('presets', 'edit', 'Edit materials and locations')}${it('settings', 'tune', 'App settings')}${it('files', 'down', 'Backup and export', waiting.length ? `${waiting.join(', ')} not backed up` : '', backupIsDue())}${n || sp || su || sd ? it('nosamples', 'stock', 'Remove samples', [n && piecesText(n), sp && projectsText(sp), su && suppliesText(su), (n || sp || su) && 'made-up statistics', sd && (sd === 1 ? '1 maintenance date' : `${sd} maintenance dates`)].filter(Boolean).join(', ')) : it('samples', 'stock', 'Load samples')}${SYNC ? it('sync', 'sync', 'Sync between devices', state.sync ? esc(state.sync.stop ? 'Signed out' : state.sync.name) : '') : soon('sync', 'Sync between devices')}${soon('check', 'Stocktake')}</ul>`,
    );
  },
  shutsheet() {
    const d = $('sheet');
    if (!d.open || d.style.transform) return;
    if (reducedMotion() || (d.dataset.kind && !d.dataset.low)) return d.close();
    d.className = 'out';
    d.style.transform = 'translateY(100%)';
    setTimeout(() => d.close(), 180);
  },
  pickopt(d) {
    leaveSheet();
    if (['projects', 'receipts'].includes(d.v)) return actions.start(d);
    screens[d.v] ? go(d.v) : actions[d.v]();
  },
  menu() {
    sortMenuOpen = !sortMenuOpen;
    render();
  },
  by(d) {
    sortMenuOpen = 0;
    const { at, by } = sorting();
    if (by !== d.v) at.rev = false;
    at.by = d.v;
    render();
    $('sort')?.focus({ preventScroll: true });
  },
  flip() {
    sortMenuOpen = 0;
    const { at } = sorting();
    at.rev = !at.rev;
    render();
    $('flip')?.focus({ preventScroll: true });
  },
  bump(d) {
    countOne(d);
    state.err = '';
    render();
  },
  am(d) {
    const f = state.form,
      ch = f.m !== d.v;
    f.m = d.v;
    if (ch) f.own = 0;
    formAnswered('a_thick');
  },
  anew(d) {
    const f = state.form;
    if (d.v === 'a_matnew' && materialByName(f.m)) f.m = '';
    if (d.v === 'a_locnew' && state.locs.includes(f.loc)) f.loc = '';
    if (d.v === 'a_thicknew') f.t = '';
    go(d.v);
    const e = document.querySelector('#view input');
    if (e && d.v !== 'a_thicknew') e.focus();
  },
  at(d) {
    state.form.t = +d.v;
    formAnswered('a_size');
  },
  full(d) {
    [state.form.l, state.form.w] = d.v.split('x');
    formAnswered(afterSize());
  },
  cut() {
    if (!state.form.fix) state.form.l = state.form.w = '';
    go('a_len');
  },
  al(d) {
    state.form.loc = d.v;
    formAnswered('a_done');
  },
  fix(d) {
    const f = state.form;
    if (!f.fix) f.old = JSON.stringify({ g: f.g || 0, m: f.m, t: f.t, l: f.l, w: f.w, loc: f.loc });
    f.fix = f.fix || { v: state.v, hist: [...state.hist] };
    go(d.v);
  },
  jump(d) {
    if (d.v === state.v) return;
    if (d.v[0] === 'a') return actions.fix(d);
    if (d.v[0] === 'u') return actions.supplyfix(d);
    const f = state.find;
    f.heard = 0;
    if (!f.fix) {
      f.old = JSON.stringify({ was: null, m: f.m, t: f.t, l: f.l, w: f.w, q: f.q });
      f.fix = { v: state.v, hist: [...state.hist] };
    }
    go(d.v);
  },
  swap() {
    state.form.g = state.form.g ? 0 : 1;
    render();
  },
  reclaimed() {
    state.form.re = state.form.re ? 0 : 1;
    render();
  },
  step(d) {
    countOne(d);
    render();
  },
  nophoto(d) {
    state.form.photos.splice(+d.v, 1);
    render();
  },
  // full screen: photos to swipe through, or the drawing, where dragging turns the piece
  look(d) {
    if (+d.v < 0) return showDrawing(document.querySelector('#view canvas[data-big]'));
    const f = $('full'),
      p =
        state.v === 'a_done'
          ? state.form
          : state.v === 'project'
            ? { photos: [currentProject().pic] }
            : SUPPLY_SCREENS.includes(state.v)
              ? { photos: (d.s ? supplyById(+d.s) : state.sup).pics }
              : pieceById(state.id),
      a = photosOf(p),
      shut = '<button id="shut" data-a="shut">Close</button>';
    f.className = '';
    f.setAttribute('aria-label', 'Photos');
    f.innerHTML = `<div class="reel" tabindex="0">${a.map((x, i) => `<img src="${esc(x)}" data-a="nextpic" alt="Photo ${i + 1} of ${a.length}">`).join('')}</div>${a.length > 1 ? dotsHtml(a.length) : '<div class="dots"></div>'}${shut}`;
    f.showModal();
    $('shut').focus();
    historyForOverlay();
    const t = f.firstChild;
    t.scrollLeft = +d.v * t.clientWidth;
    updateDots(t);
  },
  shut() {
    $('full').close();
  },
  nextpic() {
    const t = document.querySelector('.reel'),
      n = t.children.length;
    t.scrollTo({ left: ((currentSlide(t) + 1) % n) * t.clientWidth, behavior: 'smooth' });
  },
  rem() {
    state.form.rem = !state.form.rem;
    render();
  },
  next() {
    if (SUPPLY_STEPS.includes(state.v)) return actions.supplynext();
    const f = state.form,
      s = state.find,
      c = state.v.startsWith('f_') ? s : f;
    if (state.v.endsWith('_len')) roundSize(c, 'l');
    if (state.v.endsWith('_wid')) roundSize(c, 'w');
    (
      ({
        // a thickness that the chosen materials don't come in is dropped, but comes back with a material that has it
        f_mat: () => {
          s.heard = 0;
          learnMishearing();
          const all = s.was || s.t;
          s.t = all.filter((t) => allThicknesses(s.m).includes(t));
          s.was = s.t.length < all.length ? all : null;
          answerGiven(s, 'f_thick');
        },
        f_thick: () => {
          learnMishearing();
          s.was = null;
          answerGiven(s, 'f_len');
        },
        s_mat: () => {
          const o = state.sf;
          o.m = o.pick;
          o.t = o.t.filter((t) => thicknessesInStock(o.m).includes(t));
          actions.back();
        },
        s_thick: () => {
          state.sf.t = state.sf.pick;
          actions.back();
        },
        u_filter: () => {
          supplyFilter()[state.uq] = state.sf.pick;
          actions.back();
        },
        s_state: () => {
          state.sf.st = state.sf.pick;
          actions.back();
        },
        s_long: () => {
          roundSize(state.sf, 'tmp');
          go('s_wide');
        },
        s_wide: () => {
          roundSize(state.sf, 'tmpw');
          actions.filterSize();
        },
        f_len: () => (toNumber(s.l) ? go('f_wid') : showError('Pick a length first.')),
        f_wid: () => (toNumber(s.w) ? answerGiven(s, 'f_qty') : showError('Pick a width first.')),
        howmany: () => askProject(pieceCount(state.take.q, mostOf('take.q'))),
        f_qty: () => {
          s.q = pieceCount(s.q);
          s.got = 0;
          searchAnswered();
        },
        a_matnew: () => {
          f.m = matchName(materialNames(), f.m.trim());
          if (!f.m) return showError('Give it a name first.');
          if (f.fix && materialByName(f.m)?.t.length) return formAnswered();
          go(materialByName(f.m)?.t.length ? 'a_thick' : 'a_thicknew');
        },
        a_thicknew: () => {
          f.own = f.t = toNumber(f.t);
          f.t ? formAnswered('a_size') : showError('Enter the thickness first.');
        },
        a_len: () => (toNumber(f.l) ? go('a_wid') : showError('Pick a length first.')),
        a_wid: () =>
          toNumber(f.w) ? (f.left ? go('a_done') : formAnswered(afterSize())) : showError('Pick a width first.'),
        a_locnew: () => {
          f.loc = matchName(state.locs, f.loc.trim());
          f.loc ? formAnswered('a_done') : showError('Give it a name first.');
        },
        a_done: actions.save,
      })[state.v] || (() => {})
    )();
  },
  // one sentence fills in the answers; the pills above the results show what was understood
  ask() {
    if (recogniser?.quit) return recogniser.quit();
    if (recogniser) stopListening();
    const f = state.find,
      say1 = (f.say || '').trim();
    if (!say1) {
      if ($('phone').classList.contains('typing')) document.activeElement.blur();
      return;
    }
    const r = parseSearch(say1);
    if (!r.got) {
      micMessage =
        'I got \u201c' +
        (say1.length > 60 ? say1.slice(0, 60) + '\u2026' : say1) +
        '\u201d. Try it like \u201c12 mil ply, 1200 by 600\u201d.';
      updateMic();
      return;
    }
    document.activeElement?.blur();
    micMessage = '';
    state.find = {
      ...blankSearch(),
      say: say1,
      heard: 1,
      m: r.m,
      t: r.t,
      l: r.l,
      w: r.w,
      q: r.q,
      open: r.open,
      odd: r.odd,
    };
    state.err = '';
    go('results');
  },
  mic(d) {
    listen(d.k);
  },
  typed() {
    document.activeElement.blur();
  },
  keep(d) {
    const f = state.form;
    f.asked = 1;
    if (d.v) f.note = [state.used.note, (f.note || '').trim()].filter(Boolean).join(', ').slice(0, 300);
    actions.save();
  },
  save() {
    const f = state.form;
    if (f.left && state.used?.note && !f.asked) return go('a_note');
    const l = toNumber(f.l),
      w = toNumber(f.w),
      p = {
        id: f.id || newId(),
        m: f.m,
        t: toNumber(f.t),
        l: Math.max(l, w),
        w: Math.min(l, w),
        g: f.g && showsGrain(f.m) ? 1 : 0,
        q: pieceCount(f.q),
        loc: f.loc,
        photos: f.photos,
        note: (f.note || '').trim(),
        ...originOf({ re: f.re, off: f.left || f.off }),
        ...(f.id ? { ...(f.on && { on: f.on }), ed: Date.now() } : { on: Date.now() }),
      };
    if (f.left && state.used?.s) p.s = [p.note]; // what is left of a sample is a sample too
    const twin = !f.id && !f.apart && twinOf(p);
    if (twin && !f.join) return go('a_twin');
    rememberUndo(
      f.id
        ? 'Changes saved.'
        : `${twin ? 'Added' : 'Saved'}: ${p.q > 1 ? p.q + ' × ' : ''}${pieceName(p)}, ${sizeText(p)}, ${p.loc}.`,
    );
    learnPresets(p, f.own === p.t);
    if (f.rem && !hasFullSheet(materialByName(p.m), l, w)) materialByName(p.m).full.push([p.l, p.w]);
    if (!twin) p.no = pieceById(f.id)?.no || newNumber(p.m);
    const at = state.stock.findIndex((s) => s.id === f.id);
    if (twin) addToTwin(twin, p);
    else if (at >= 0) state.stock[at] = p;
    else state.stock.push(p);
    state.lastLoc = p.loc;
    if (!p.s) state.ownNo = 1;
    if (at >= 0) return f.list ? actions.finish() : backToPiece(p);
    const left = !!(f.left && state.used),
      id = (twin || p).id;
    if (left) {
      logOffcut(state.used.log, p);
      state.used.kept = [...(state.used.kept || []), [id, p.q]];
      const { moved, rest } = moveWaiting(twin || p, state.used.waiting || []);
      state.used.waiting = rest;
      if (moved.length) state.undo.text += ` Reserved for ${moved.join(' and ')}.`;
      state.hist = state.job ? ['home'] : [];
    }
    state.label = { id, n: p.q, left, old: left ? state.used.no : '' };
    state.form = f.list ? { id: 0, list: 1, at: id } : null; // all that finish() still needs to know
    if (!(twin || p).no) return actions.written(); // no number left until the next connection
    go('label', 1);
  },
  // the number is on the wood, or not: on to where saving leads
  written() {
    const { left } = state.label;
    state.label = null;
    left && state.used ? go('used', 1) : actions.finish();
  },
  // the next one from the same pile: only its size is asked. After a cut piece it starts right at the length
  another() {
    const p = pieceById(state.label.id),
      list = state.form?.list,
      m = materialByName(p.m),
      cut = !m.full.length || !hasFullSheet(m, p.l, p.w);
    state.label = null;
    state.form = { ...blankForm(), m: p.m, t: p.t, loc: p.loc, more: 1, ...(list && { list: 1 }) };
    state.hist = ['home', ...(list ? ['stock'] : []), 'a_mat', 'a_thick', ...(cut ? ['a_size'] : [])];
    go(cut ? 'a_len' : 'a_size', 1);
  },
  // "You already have 2 of these": count them together, or keep the new one apart
  twin(d) {
    state.form[d.v] = 1;
    actions.save();
  },
  edit() {
    state.form = { ...pieceById(state.id), photos: [...pieceById(state.id).photos] };
    go('a_done');
  },
  // see ask.js. Some of it may be reserved cut by cut: then the first question is whether it is one of those
  use(d) {
    const cuts = d?.v === 'other' ? [] : onPiece(state.id).filter((x) => x.c);
    state.picked = cuts.length === 1 && !state.cut ? [cuts[0].key] : [];
    openAsk({
      then: 'use',
      ...(cuts.length && { step: 'cuts' }),
      ...(state.v === 'stock' && { top: $('view').scrollTop }),
    });
  },
  takeall() {
    askProject(mostOf('take.q'));
  },
  // pr = the project it was used for, if any
  take(n, pr) {
    const p = pieceById(state.id),
      top = state.take?.top,
      // where it goes on: the page of the piece or the results, also by way of a new project. Jobs, projects and My stock have their own ways
      at = state.hist.lastIndexOf('piece'),
      job = state.cut && state.find.q > 1,
      back =
        top !== undefined || job || (pr && state.flow === 'projects' && pr.id === state.pr)
          ? null
          : ['piece', 'results'].includes(state.v)
            ? whence()
            : at >= 0 && { ...whence(), v: 'piece', hist: state.hist.slice(0, at), top: 0 };
    if (pr && !pr.loose) state.work = pr.id; // the one picked last is ticked the next time
    state.take = null;
    state.used = state.form = null;
    rememberUndo(`Used: ${n > 1 ? n + ' × ' : ''}${pieceName(p)}, ${sizeText(p)}.`);
    // found with a size: what was cut is known, and so is what should be left
    const need = neededSize(),
      cuts = state.cut && need[1] ? cutPlaces(cutLayout(p, need), state.cut) : [],
      was = { ...p },
      { cut, lost, waiting, taken } = useSheets(p, sheetsToUse(p, n, pr), pr);
    if (lost.length) state.undo.text += ` It was reserved for ${lost.join(' and ')}.`;
    if (cut) state.undo.text += ` ${partsText(cut)} marked as cut.`;
    state.used = {
      ...p,
      n,
      log: logUse(p, n, pr),
      waiting,
      ...(cuts.length && { rest: restsBeside(was, taken, cuts, waiting) }),
      ...(top !== undefined && { list: 1, top }),
      ...(pr && state.flow === 'projects' && pr.id === state.pr && { pr: pr.id }), // it started on the project's page
    };
    if (job) {
      state.job = 1;
      if (!state.find.got) state.find.lock = { m: p.m, t: p.t };
      state.find.got = Math.min(state.find.q, state.find.got + state.cut * n); // the last sheet may give more than needed
    }
    if (p.q > n) p.q -= n;
    else state.stock.splice(state.stock.indexOf(p), 1);
    if (back) state.used.back = { ...back, gone: !pieceById(p.id) };
    state.hist = state.job ? ['home'] : [];
    go('used', 1);
  },
  left() {
    const p = state.used;
    state.form = { ...blankForm(), m: p.m, t: p.t, loc: p.loc, re: p.re, left: 1, max: p.l };
    go('a_len');
  },
  undo() {
    if (state.undo.draft) {
      Object.assign(state, state.undo.draft);
      state.undo = null;
      return render();
    }
    let g, projects, receipts, uses, supplies, extras, tasks, days;
    const u = state.undo;
    [state.stock, state.mats, state.locs, state.lastLoc, g, projects, receipts, uses, supplies, extras, tasks, days] =
      JSON.parse(u.data);
    if (projects) state.projects = projects;
    if (receipts) state.receipts = receipts;
    if (supplies) state.supplies = supplies;
    migrateSupplies();
    if (extras) state.extras = extras;
    if (tasks) state.tasks = tasks;
    if (uses) state.uses = uses;
    if (days) restoreDays(days);
    forgetDay();
    state.find.got = g || 0;
    numberStock(); // in case it goes back to before there were numbers
    if (state.v === 'used' && u.used) {
      state.used = JSON.parse(u.used);
      state.undo = u.prev;
      return render();
    }
    const back = state.v === 'used' ? state.used?.back : state.v === 'rests' && state.rests.back;
    if (back) {
      state.undo = null;
      return returnTo({ ...back, gone: 0 });
    }
    if (state.job && state.v === 'used') state.v = 'results';
    if (state.v === 'used' && state.used?.pr) {
      state.v = 'project';
      state.hist = ['home', 'projects'];
    }
    const top = state.v === 'used' && state.used?.list ? state.used.top : null;
    if (top !== null) {
      state.v = 'stock';
      state.hist = ['home'];
    }
    state.undo = null;
    state.used = null;
    render();
    if (top !== null) $('view').scrollTop = top;
  },
  samples() {
    rememberUndo('Samples added.');
    addSamples();
    addSampleProjects();
    addSampleSupplies();
    addSampleTimes();
    forgetDay();
    render();
  },
  // takes out only what the samples brought: own and edited pieces stay, and so does every material and location in use
  nosamples() {
    rememberUndo('Samples removed.');
    removeSampleTimes();
    state.projects = state.projects.filter((pr) => !isSampleProject(pr)); // first, while its pieces are still known
    state.supplies = state.supplies.filter((s) => !isSampleSupply(s));
    state.stock = state.stock.filter((p) => samplesIn(p) < p.q);
    for (const p of state.stock) {
      p.q -= samplesIn(p);
      delete p.sq;
    }
    if (!state.ownNo) state.lastNo = 0; // nobody wrote those on anything, so the first real piece gets number 1
    const x = state.smp || { locs: [], mats: [] };
    state.smp = null;
    forgetDay();
    homeFact = null; // it may have been about them
    const locs = state.locs.filter(
      (l) => !x.locs.includes(l) || [...state.stock, ...state.supplies].some((p) => p.loc === l),
    );
    if (locs.length) state.locs = locs;
    if (!state.locs.includes(state.lastLoc)) state.lastLoc = state.locs[0];
    state.mats = state.mats.filter(
      (m) =>
        !x.mats.includes(m.n) || [state, ...state.projects].some((x) => (x.stock || x.parts).some((p) => p.m === m.n)),
    );
    render();
  },
  async backup() {
    const at = Date.now(); // what changes while the file is being saved is not in it
    const done = () => {
      state.backedAt = at;
      state.backed = new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
      render();
    };
    const { receipts, files } = await receiptsForBackup();
    const f = new File(
      [
        JSON.stringify({
          app: 'sheet-stock',
          mm: 1,
          at: new Date().toLocaleDateString('en-GB'),
          stock: state.stock,
          mats: state.mats,
          locs: state.locs,
          lastLoc: state.lastLoc,
          lastNo: state.lastNo,
          projects: state.projects,
          supplies: state.supplies,
          extras: state.extras,
          tasks: state.tasks,
          given: state.given,
          saw: state.saw,
          uses: state.uses,
          days: state.days,
          pics: state.pics,
          receipts,
        }).slice(0, -1),
        ...files,
        '}',
      ],
      fileName('json'),
      { type: 'application/json' },
    );
    if (await saveFile(f)) done();
  },
  csv() {
    saveFile(new File([stockCsv()], fileName('csv'), { type: 'text/csv' }));
  },
  async doload() {
    const before = state,
      { files, ...d } = pendingBackup;
    if (!(await writeReceipts('files', files))) return showError('No room for this backup in this browser.');
    state = {
      ...before,
      ...freshNavigation(),
      ...d,
      picNo: Object.keys(d.pics).reduce((n, k) => Math.max(n, +k.slice(1) || 0), 0),
    };
    delete state.at;
    forgetDay();
    if (!d.saw) state.saw = before.saw;
    state.backedAt = Date.now(); // all of it is in that file
    state.lastNo = Math.max(before.lastNo || 0, d.lastNo);
    state.given = { ...d.given };
    for (const k in before.given) state.given[k] = Math.max(state.given[k] || 0, before.given[k]);
    state.ownNo = 1;
    numberStock();
    state.stock.forEach((p) => learnPresets(p)); // a piece in an unlisted material or location would not show up anywhere
    if (!save() || !(await savePhotos())) {
      state = before;
      forgetDay();
      save();
      deleteReceiptFiles(files.map(([id]) => id).filter((id) => !receiptById(id)));
      return showError('No room for this backup in this browser.');
    }
    pendingBackup = null;
    state.binned = [...(before.binned || []), ...before.receipts.map((r) => r.id)];
    emptyReceiptBin(); // except those that are in the backup too
    render();
  },
  mat(d) {
    state.mat = d.v;
    state.add = {};
    go('mat');
  },
  thickness(d) {
    state.matT = +d.v;
    go('thickness');
  },
  // a price or product number was typed; an empty field goes back to the price list
  setBuying(input) {
    const m = materialByName(state.mat),
      { re, v: key } = input.dataset,
      text = input.value.trim(),
      value = re === 'no' ? text : text ? readPrice(text) : undefined;
    if (Number.isNaN(value)) {
      state.err = `“${text}” is not a clear price. Type it like 42.50.`;
      return setTimeout(render, 200); // as in rename()
    }
    if (re === 'cut') {
      m.cut = value;
      if (value === undefined || value === CUT_PRICE) delete m.cut;
      input.value = priceText(cutPrice(m));
    } else {
      setOwnPrice(m, key, re, value);
      const now = priceOf(m, key)[re];
      input.value = re === 'no' ? now || '' : priceText(now);
    }
    // Undo would bring back the materials as they were before this
    if (state.undo && !state.undo.draft) {
      state.undo = null;
      $('undo').hidden = true;
    }
    if (state.err) {
      state.err = '';
      setTimeout(render, 200);
    }
    if (!save()) warnNoRoom();
  },
  addloc() {
    const v = (state.add.loc || '').trim();
    if (!v) return $('add-loc').focus();
    if (state.locs.includes(matchName(state.locs, v))) return showError('You already have that location.');
    rememberUndo(`Added ${v}.`);
    state.locs.push(v);
    state.add.loc = '';
    state.err = '';
    render();
  },
  addmat() {
    const v = (state.add.mat || '').trim();
    if (!v) return $('add-mat').focus();
    if (materialByName(matchName(materialNames(), v))) return showError('You already have that material.');
    rememberUndo(`Added ${v}.`);
    state.mats.push({ n: v, t: [], full: [] });
    actions.mat({ v });
  },
  addt() {
    const v = toNumber(state.add.t),
      m = materialByName(state.mat);
    if (!v) return $('add-t').focus();
    rememberUndo(`Added ${v} mm.`);
    m.t = sortedUnique([...m.t, v]);
    state.add.t = '';
    state.err = '';
    render();
  },
  addfull() {
    const l = toNumber(state.add.l),
      w = toNumber(state.add.w),
      m = materialByName(state.mat);
    if (!(l && w)) return $(l ? 'add-w' : 'add-l').focus();
    if (!hasFullSheet(m, l, w)) {
      rememberUndo(`Added ${l} × ${w} mm.`);
      m.full.push([Math.max(l, w), Math.min(l, w)]);
    }
    state.add.l = state.add.w = '';
    state.err = '';
    render();
  },
  del(d) {
    const m = materialByName(state.mat),
      v = d.v;
    state.err = '';
    if (d.k === 't' && state.stock.some((p) => p.m === m.n && p.t === +v))
      return showError(`You have ${v} mm in stock, so it stays.`);
    const n = (k) => countPieces(state.stock.filter((p) => p[k] === v));
    if (d.k === 'mat' && n('m'))
      return showError(`You still have ${n('m') === 1 ? 'a piece' : n('m') + ' pieces'} of ${v}, so it stays.`);
    if (d.k === 'loc' && (n('loc') || state.supplies.some((s) => s.loc === v))) {
      if (state.locs.length < 2) return showError('Add another location first, so what is there has somewhere to go.');
      state.from = v;
      return go('moveto');
    }
    const needs = d.k === 'mat' && activeProjects().find((pr) => pr.parts.some((x) => x.m === v));
    if (needs) return showError(`${needs.name} needs ${v}, so it stays.`);
    rememberUndo(`Removed ${d.k === 't' ? v + ' mm' : d.k === 'full' ? m.full[+v].join(' × ') + ' mm' : v}.`);
    if (d.k === 'loc') state.locs = state.locs.filter((l) => l !== v);
    if (d.k === 't') {
      m.t = m.t.filter((t) => t !== +v);
      forgetBuy(m, (t) => t === v);
      state.v = state.hist.pop() || 'home';
    }
    if (d.k === 'full') {
      const [f] = m.full.splice(+v, 1);
      forgetBuy(m, (t, size) => size === f.join('x'));
    }
    if (d.k === 'mat') {
      state.mats = state.mats.filter((x) => x.n !== v);
      state.v = state.hist.pop() || 'home';
    }
    render();
  },
  moveto(d) {
    rememberUndo(`Removed ${state.from}. What was there is in ${d.v} now.`);
    [...state.stock, ...state.supplies].forEach((p) => {
      if (p.loc === state.from) p.loc = d.v;
    });
    state.locs = state.locs.filter((l) => l !== state.from);
    if (state.lastLoc === state.from) state.lastLoc = d.v;
    if (state.form?.loc === state.from) state.form.loc = d.v;
    actions.back();
  },
  rename(k, old, v) {
    v = v.trim();
    const list = k === 'loc' ? state.locs : materialNames(),
      hit = matchName(list, v);
    if (v && v !== old) {
      if (list.includes(hit) && hit !== old) state.err = 'That name is already taken.';
      else {
        rememberUndo(`Renamed ${old} to ${v}.`);
        state.err = '';
        if (k === 'loc') {
          state.locs[state.locs.indexOf(old)] = v;
          if (state.form?.loc === old) state.form.loc = v;
          if (state.lastLoc === old) state.lastLoc = v;
          [...state.stock, ...state.supplies].forEach((p) => {
            if (p.loc === old) p.loc = v;
          });
        } else {
          const m = materialByName(old);
          if (Object.hasOwn(LIST_PRICES, old)) m.as ??= old; // so it keeps its prices
          m.n = v;
          if (state.form?.m === old) state.form.m = v;
          for (const o of [state.sf, state.find]) o.m = o.m.map((x) => (x === old ? v : x));
          if (state.mat === old) state.mat = v;
          for (const x of [state.part, ...state.projects.flatMap((pr) => pr.parts), ...state.uses])
            if (x?.m === old) x.m = v;
          state.stock.forEach((p) => {
            if (p.m === old) p.m = v;
          });
        }
      }
    }
    // let the tap that ended the edit land before the screen is redrawn
    setTimeout(() => {
      if (state.v === 'presets' || state.v === 'mat') render();
    }, 200);
  },
  reset() {
    deleteReceiptFiles(state.receipts.map((r) => r.id));
    state = freshState();
    migratePhotos();
    addDemoPhotos();
    document.body.classList.remove('shownotes');
    shownScreen = '';
    render();
  },
};
