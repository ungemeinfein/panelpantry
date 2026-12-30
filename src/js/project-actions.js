// What a tap does in projects and shopping lists, see projects.js.

const blankPart = (from) => ({ id: 0, name: '', m: from?.m || '', t: from?.t || 0, l: '', w: '', n: '', added: '' });
// something new for a project that was done: it is in progress again
const reopen = (pr) => {
  if (pr?.done) Object.assign(pr, { done: 0, on: 1 });
};
// from a project's own list of the stock: how many is settled, and the project is known
const askProject = (n) => {
  state.take.q = n;
  state.part = null;
  actions.forproject({ v: state.take.pr });
};
// anything that Undo doesn't know about ends it, or it would bring back an older list
const dropUndo = () => {
  if (state.undo && !state.undo.draft) state.undo = null;
};
const openProject = (id) => {
  state.pr = id;
  const older = projectById(id).done && [state.v, ...state.hist].includes('archive');
  state.hist = ['home', 'projects', ...(older ? ['archive'] : [])];
  go('project', 1);
};
// for what is on the shopping list without belonging to a project
const looseProject = () => {
  let pr = state.projects.find((x) => x.loose);
  if (!pr) state.projects.push((pr = { ...blankProject(), name: 'No project', loose: 1 }));
  return pr;
};
// What finishing a project took away, in case he picked "Done" by mistake and goes straight back to another status.
// Only as long as nobody else can have taken those pieces: world = the stock and what the other projects have reserved.
let finished = null;
const world = (pr) => JSON.stringify([state.stock, state.projects.filter((x) => x !== pr).map((x) => [x.id, x.plan])]);
const blankProject = () => ({
  id: newId(),
  name: '',
  client: '',
  date: dayOf(),
  due: '',
  pic: '',
  on: 0,
  done: 0,
  parts: [],
  plan: [],
  used: [],
  skip: [],
});
// the parts behind one line of the shopping list
const partsOnLine = (key) => {
  const [m, t, l, w, id] = key.split('|');
  return shoppingScope()
    .filter((pr) => !id || pr.id === +id)
    .flatMap((pr) => pr.parts.filter((x) => x.m === m && x.t === +t && x.l === +l && x.w === +w));
};
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // a framed page may not use the clipboard directly
    const t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;opacity:0';
    document.body.append(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}

Object.assign(actions, {
  openproject(d) {
    openProject(+d.v);
  },
  // d.v = keep: a part from Find or a piece is waiting for its project
  newproject(d) {
    if (!d.v) state.part = state.take = null;
    state.np = { id: 0, name: '', client: '', date: dayOf(), due: '', pic: '' };
    go('p_name');
    $('n-np.name').focus();
  },
  editproject() {
    const { id, name, client, date, due, pic, let: letters } = currentProject();
    state.np = { id, name, client, date, due, pic, let: letters || '' };
    go('p_name');
  },
  nextdetail() {
    $('n-np.client').focus();
  },
  nextletters() {
    $('n-np.let').focus();
  },
  nopicture() {
    state.np.pic = '';
    render();
  },
  saveproject() {
    const np = state.np,
      details = { name: np.name.trim(), client: np.client.trim(), due: isDay(np.due) ? np.due : '', pic: np.pic };
    if (!details.name) return $('n-np.name').focus();
    const letters = readLetters(np.let),
      other = letters && state.projects.find((pr) => pr.id !== np.id && !pr.done && pr.let === letters);
    if (other) return showError(`${other.name} already has the letters ${letters}.`);
    if (sheetPair(letters)) return showError(`${letters} stands for pieces in stock. Take other letters.`);
    if (isDay(np.date)) details.date = np.date; // an emptied field keeps the date there was
    dropUndo();
    if (np.id) {
      const pr = projectById(np.id);
      Object.assign(pr, details);
      setLetters(pr, letters); // emptied: they come from the name again
      return openProject(np.id);
    }
    const pr = { ...blankProject(), ...details },
      { id } = pr;
    state.projects.push(pr);
    if (state.part?.buy) return actions.pickproject({ v: id });
    if (state.take?.then) return actions.forproject({ v: id });
    openProject(id);
  },
  // its reserved pieces are free again, and nothing of it is on the shopping list any more. The page stays open.
  finishproject() {
    const pr = currentProject(),
      free = pr.plan.length;
    rememberUndo(`Done: ${pr.name}.${free ? ` ${piecesText(free)} no longer reserved.` : ''}`);
    finished = { id: pr.id, plan: pr.plan, buy: new Map(pr.parts.map((x) => [x.id, x.buy])), world: world(pr) };
    pr.done = 1;
    pr.plan = [];
    for (const x of pr.parts) x.buy = 0;
    render();
  },
  // 0 planning, 1 in progress, or done
  setstatus(d) {
    const pr = currentProject();
    if (d.v === 'done') return pr.done || actions.finishproject();
    dropUndo();
    if (pr.done && finished?.id === pr.id && finished.world === world(pr)) {
      pr.plan = finished.plan;
      for (const x of pr.parts) x.buy = finished.buy.get(x.id) || 0;
    }
    finished = null;
    const back = pr.done;
    pr.done = 0;
    pr.on = +d.v;
    back ? openProject(pr.id) : render();
  },
  dropproject() {
    const pr = currentProject();
    rememberUndo(`Deleted ${pr.name}.`);
    state.projects = state.projects.filter((x) => x !== pr);
    forgetProject(pr.id);
    const inArchive = pr.done && archivedProjects().length && state.hist.includes('archive');
    state.hist = ['home', ...(inArchive ? ['projects'] : [])];
    go(inArchive ? 'archive' : 'projects', 1);
  },
  // goes on with the material of the last part
  addparts() {
    const last = currentProject().parts.at(-1);
    state.part = blankPart(last);
    go(last ? 'p_part' : 'p_mat');
  },
  editpart(d) {
    const x = currentProject().parts.find((x) => x.id === +d.v);
    state.part = { ...x, n: x.q, added: '' };
    if (state.v === 'p_part') {
      shownScreen = '';
      render();
    } else go('p_part');
  },
  partmat(d) {
    if (state.part.m !== d.v) state.part.t = 0;
    state.part.m = d.v;
    go('p_thick');
  },
  partthick(d) {
    state.part.t = +d.v;
    state.hist = ['home', 'projects', 'project'];
    go('p_part', 1);
    if (!state.part.id) $('n-part.l').focus();
  },
  // Enter goes from field to field, and after the number of pieces the part is complete
  onward() {
    const all = [...document.querySelectorAll('.sizes input')],
      next = all[all.indexOf(document.activeElement) + 1];
    next ? next.focus() : state.v === 'buysize' ? actions.buysize() : actions.savepart();
  },
  savepart() {
    const x = state.part,
      pr = currentProject(),
      a = Math.round(toNumber(x.l)),
      b = Math.round(toNumber(x.w));
    if (!a || !b) return $(a ? 'n-part.w' : 'n-part.l').focus();
    if (toNumber(x.n) > MOST) return showError(`${MOST_TEXT}.`);
    const part = {
      name: x.name.trim(),
      m: x.m,
      t: x.t,
      l: Math.max(a, b),
      w: Math.min(a, b),
      q: pieceCount(x.n),
    };
    dropUndo();
    if (x.id) {
      const old = pr.parts.find((y) => y.id === x.id);
      if (['m', 't', 'l', 'w'].some((k) => old[k] !== part[k])) old.buy = 0; // another size may well be in stock
      Object.assign(old, part);
      return openProject(pr.id);
    }
    addPart(pr, part);
    state.part = {
      ...blankPart(part),
      added: `${part.q}× ${sizeText(part)}${part.name ? `, ${part.name}` : ''}`,
    };
    render();
    $('n-part.l').focus();
  },
  // leaving with a complete part still in the fields adds it first
  partsdone() {
    const x = state.part;
    if (!x.id && toNumber(x.l) && toNumber(x.w)) {
      actions.savepart();
      if (state.err) return;
    }
    openProject(state.pr);
  },
  droppart() {
    const pr = currentProject();
    rememberUndo('Part removed.');
    pr.parts = pr.parts.filter((x) => x.id !== state.part.id);
    openProject(pr.id);
  },
  check() {
    go('check');
  },
  skippiece(d) {
    currentProject().skip.push(+d.v);
    render();
  },
  unskip() {
    currentProject().skip = [];
    render();
  },
  plan() {
    const pr = currentProject(),
      { sheets, missing, kept } = checkProject(pr);
    rememberUndo(
      [
        sheets.length && `${piecesText(sheets.length)} reserved.`,
        Object.keys(missing).length && `${sum(Object.values(missing), (n) => n)} on the shopping list.`,
      ]
        .filter(Boolean)
        .join(' '),
      Object.keys(missing).length,
    );
    // a part that was planned before keeps its label
    let old = pr.plan.flatMap((s) => s.cuts);
    const labelled = (cuts) => {
      const out = keepLabels(cuts, old);
      old = old.filter((o) => !out.some((c) => c[4] === o[4] && c[5] === o[5]));
      return out;
    };
    pr.plan = sheets.map((s) => ({ p: s.p.id, cuts: labelled(s.cuts), ...(s.whole && { whole: 1 }) })).concat(kept); // prettier-ignore
    for (const x of pr.parts) x.buy = missing[x.id] || 0;
    openProject(pr.id);
  },
  // a planned sheet is cut: its parts are done, the piece leaves the stock, and offcuts are asked for as after "I used it"
  sawn(d) {
    const pr = currentProject(),
      s = pr.plan[+d.v];
    useLines(reservedLines((x) => x.s === s).map((x) => x.key));
  },
  // a search that starts on a project's page is for that project, and Back leads there again
  findfor() {
    state.work = state.pr;
    actions.start({ v: 'find' });
    state.hist = ['home', 'projects', 'project'];
  },
  fromstock() {
    go('p_stock');
  },
  held() {
    openProject(state.pr);
  },
  hold(d) {
    const pr = currentProject(),
      p = pieceById(+d.v);
    if (heldCount(pr, p.id)) return actions.releasefrom({ v: pr.id, id: p.id });
    state.id = p.id;
    state.take = { q: 1, then: 'reserve', pr: pr.id };
    freeCount(p) > 1 ? go('howmany') : askProject(1);
  },
  // ask = for another project than the one picked last, whose name is on the button
  reserve(d) {
    // from Find with a size: only the cuts, and how many sheets is a question only if one isn't enough
    const n = freeCount(pieceById(state.id)),
      size = neededSize(),
      cuts = state.cut && size[1] ? { size, n: state.cut } : null,
      enough = cuts && (state.find.q || 1) - (state.find.got || 0) <= cuts.n;
    const pr = d.v !== 'ask' && workProject(),
      count = n > 1 && !enough,
      top = ['stock', 'results'].includes(state.v) ? { top: $('view').scrollTop } : {};
    // named on the button, and only one: no question. Otherwise see ask.js
    if (pr && !count) {
      state.take = { q: 1, then: 'reserve', pr: pr.id, cuts, ...top };
      return actions.forproject({ v: pr.id });
    }
    openAsk({ then: 'reserve', cuts, enough, ...top });
  },
  // the project was picked, 0 = none
  forproject(d) {
    const { q, then, cuts, pr: given, top } = state.take;
    if (then === 'move') return actions.moveto2(projectById(+d.v));
    if (then !== 'reserve') return actions.take(q, projectById(+d.v));
    const pr = projectById(+d.v),
      p = pieceById(state.id),
      from =
        top === undefined
          ? Math.max(state.hist.lastIndexOf('piece'), state.hist.lastIndexOf('p_stock'))
          : Math.max(state.hist.lastIndexOf('results'), state.hist.lastIndexOf('stock'));
    const what = cuts
      ? `${cuts.n * q > 1 ? `${cuts.n * q} × ` : ''}${cuts.size.join(' × ')} mm`
      : q > 1
        ? piecesText(q)
        : 'Piece';
    rememberUndo(`${what} reserved for ${pr.name}.${pr.done ? ' It is in progress again.' : ''}`);
    reopen(pr);
    if (!given) state.work = pr.id; // it stays picked until he picks another one
    if (!cuts) reservePiece(pr, p, q);
    else if (reserveCuts(pr, p, cuts.size, cuts.n, q)) state.undo.text += ' It may be tight.';
    state.cut = 0; // the drawing shows it as reserved now
    state.take = null;
    if (from >= 0) {
      const v = state.hist[from];
      state.hist = state.hist.slice(0, from);
      if (v !== state.v) {
        go(v, 1);
        $('hold-' + p.id)?.scrollIntoView({ block: 'center' });
        if (top !== undefined) $('view').scrollTop = top;
        return;
      }
    }
    render();
  },
  release(d) {
    const pr = currentProject(),
      all = planSheets(pr),
      { key, times } = groupSheets(all).find((s) => s.at === +d.v);
    rememberUndo(`${times > 1 ? piecesText(times) : 'Piece'} no longer reserved.`);
    pr.plan = pr.plan.filter((s, i) => sheetKey(all[i]) !== key);
    render();
  },
  releasefrom(d) {
    const pr = projectById(+d.v),
      id = d.id || state.id,
      n = heldCount(pr, id);
    rememberUndo(`${n > 1 ? piecesText(n) : 'Piece'} no longer reserved for ${pr.name}.`);
    pr.plan = pr.plan.filter((s) => s.p !== id);
    render();
  },
  useheld(d) {
    const pr = currentProject();
    state.id = pr.plan[+d.v].p;
    state.cut = 0;
    state.flow = 'projects';
    actions.take(1, pr);
  },
  shop(d) {
    forgetTicked();
    state.shop = +d.v;
    go('shop');
  },
  // straight to where the price of this material and thickness is entered
  setprice(d) {
    const [m, t] = d.v.split('|');
    state.mat = m;
    state.matT = +t;
    state.add = {};
    go(materialByName(m).t.includes(+t) ? 'thickness' : 'mat');
  },
  shopby(d) {
    state.shopBy = d.v ? 1 : 0;
    render();
  },
  shopas(d) {
    state.shopFull = d.v ? 1 : 0;
    render();
  },
  // one line of the shopping list, on or off
  bought(d) {
    dropUndo();
    for (const x of partsOnLine(d.v)) {
      if (!x.buy) continue;
      x.tk = (justTicked(x) ? x.tk || 0 : 0) + x.buy;
      x.at = Date.now();
      x.got += x.buy;
      x.buy = 0;
    }
    render();
  },
  unbought(d) {
    dropUndo();
    for (const x of partsOnLine(d.v)) {
      const n = tickedCount(x);
      if (!n) continue;
      x.buy += n;
      x.got -= n;
      delete x.at;
      delete x.tk;
    }
    render();
  },
  // the phone offers where to send it, or to copy it. A browser that can't share copies it right away
  async sharelist() {
    const text = listText();
    try {
      if (navigator.share) return await navigator.share({ text });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
    if (!(await copyText(text))) return showError('Copying did not work here.');
    copiedText = text;
    render();
  },
  // from Find: what the stock doesn't cover
  tolist(d) {
    const f = state.find,
      one = (a) => (a.length === 1 ? a[0] : 0);
    f.buy = { m: one(f.m), t: one(f.t), ask: d.v === 'ask' };
    actions.buynext();
  },
  buymat(d) {
    Object.assign(state.find.buy, { m: d.v, t: 0 });
    actions.buynext();
  },
  buythick(d) {
    state.find.buy.t = +d.v;
    actions.buynext();
  },
  // whatever the search left open is asked first
  buynext() {
    const { buy, q } = state.find,
      [l, w] = neededSize();
    if (!buy.m) return go('b_mat');
    const ts = toBuyThicknesses(buy.m);
    if (!buy.t && ts.length > 1) return go('b_thick');
    const t = buy.t || ts[0],
      n = missingInSearch() || q || 1;
    state.take = null;
    state.part = { ...blankPart(), m: buy.m, t, l, w, q: n, buy: n };
    if (workProject() && !buy.ask) actions.pickproject({ v: state.work });
    else {
      go('p_pick');
      $('view').querySelector('.col1 .on')?.scrollIntoView({ block: 'nearest' }); // the one picked last
    }
  },
  // on the list without a project
  noproject() {
    const { name, m, t, l, w, q, buy } = state.part;
    rememberUndo(`${partsText(q)} on the shopping list.`);
    addPart(looseProject(), { name, m, t, l, w, q, buy });
    state.part = null;
    state.flow = 'projects';
    state.hist = ['home'];
    state.shop = 0;
    go('shop', 1);
  },
  pickproject(d) {
    const { name, m, t, l, w, q, buy } = state.part;
    rememberUndo(`${partsText(q)} on the shopping list.`, 1);
    reopen(projectById(+d.v));
    state.work = +d.v;
    addPart(projectById(+d.v), { name, m, t, l, w, q, buy });
    state.part = null;
    state.flow = 'projects';
    openProject(+d.v);
  },
});
