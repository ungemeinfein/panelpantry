// What a tap does in projects and shopping lists, see projects.js.

const blankPart = (from) => ({ id: 0, name: '', m: from?.m || '', t: from?.t || 0, l: '', w: '', n: '', added: '' });
// anything that Undo doesn't know about ends it, or it would bring back an older list
const dropUndo = () => {
  if (state.undo && !state.undo.draft) state.undo = null;
};
const openProject = (id) => {
  state.pr = id;
  state.hist = ['home', 'projects'];
  go('project', 1);
};
const addPart = (pr, x) => {
  pr.parts.push({ cut: 0, got: 0, buy: 0, ...x, id: Math.max(0, ...pr.parts.map((y) => y.id)) + 1 });
};
// the parts behind one line of the shopping list
const partsOnLine = (key) => {
  const [m, t, l, w] = key.split('|');
  return shoppingScope().flatMap((pr) => pr.parts.filter((x) => x.m === m && x.t === +t && x.l === +l && x.w === +w));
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
  // d.v = keep: a part from Find is waiting for its project
  newproject(d) {
    if (!d.v) state.part = null;
    state.np = { id: 0, name: '' };
    go('p_name');
    $('n-np.name').focus();
  },
  renameproject() {
    const pr = currentProject();
    state.np = { id: pr.id, name: pr.name };
    go('p_name');
  },
  nameproject() {
    const name = state.np.name.trim();
    if (!name) return $('n-np.name').focus();
    if (state.projects.some((pr) => pr.id !== state.np.id && pr.name.toLowerCase() === name.toLowerCase()))
      return showError('That name is already taken.');
    dropUndo();
    if (state.np.id) {
      projectById(state.np.id).name = name;
      return openProject(state.np.id);
    }
    const id = Math.max(0, ...state.projects.map((pr) => pr.id)) + 1;
    state.projects.push({ id, name, parts: [], plan: [], skip: [] });
    if (state.part?.buy) return actions.pickproject({ v: id });
    state.pr = id;
    state.hist = ['home', 'projects'];
    state.v = 'project';
    actions.addparts();
  },
  dropproject() {
    const pr = currentProject();
    rememberUndo(`Deleted ${pr.name}.`);
    state.projects = state.projects.filter((x) => x !== pr);
    state.hist = ['home'];
    go('projects', 1);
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
    next ? next.focus() : actions.savepart();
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
      { sheets, missing } = checkProject(pr);
    rememberUndo(
      [
        sheets.length && `${piecesText(sheets.length)} planned.`,
        Object.keys(missing).length && `${sum(Object.values(missing), (n) => n)} on the shopping list.`,
      ]
        .filter(Boolean)
        .join(' '),
    );
    pr.plan = sheets.map((s) => ({ p: s.p.id, cuts: s.cuts }));
    for (const x of pr.parts) x.buy = missing[x.id] || 0;
    openProject(pr.id);
  },
  // a planned sheet is cut: its parts are done, the piece leaves the stock, and offcuts are asked for as after "I used it"
  sawn(d) {
    const pr = currentProject(),
      [s] = pr.plan.slice(+d.v, +d.v + 1),
      p = pieceById(s.p);
    state.used = state.form = null;
    rememberUndo(`Cut: ${partsText(s.cuts.length)} from ${pieceName(p)}, ${sizeText(p)}.`);
    for (const c of s.cuts) pr.parts.find((x) => x.id === c[4]).cut++;
    pr.plan.splice(+d.v, 1);
    state.used = { ...p, n: 1, pr: pr.id };
    state.job = 0;
    if (p.q > 1) p.q--;
    else state.stock.splice(state.stock.indexOf(p), 1);
    state.hist = [];
    go('used', 1);
  },
  shop(d) {
    state.shop = +d.v;
    go('shop');
  },
  shopas(d) {
    state.shopFull = d.v ? 1 : 0;
    render();
  },
  bought(d) {
    dropUndo();
    for (const x of partsOnLine(d.v)) {
      x.got += x.buy;
      x.buy = 0;
    }
    render();
  },
  unbought(d) {
    dropUndo();
    for (const x of partsOnLine(d.v)) {
      x.buy += x.got;
      x.got = 0;
    }
    render();
  },
  async copylist() {
    const text = shoppingText(shoppingList(shoppingScope()), !!state.shopFull);
    if (!(await copyText(text))) return showError('Copying did not work here.');
    copiedText = text;
    render();
  },
  async sharelist() {
    try {
      await navigator.share({ text: shoppingText(shoppingList(shoppingScope()), !!state.shopFull) });
    } catch (e) {
      if (e.name !== 'AbortError') actions.copylist();
    }
  },
  // from Find: what the stock doesn't cover
  tolist() {
    const f = state.find,
      [l, w] = neededSize(),
      n = missingInSearch();
    state.part = { ...blankPart(), m: f.m[0], t: f.t[0], l, w, q: n, buy: n };
    if (state.projects.length) go('p_pick');
    else actions.newproject({ v: 'keep' });
  },
  pickproject(d) {
    const { name, m, t, l, w, q, buy } = state.part;
    dropUndo();
    addPart(projectById(+d.v), { name, m, t, l, w, q, buy });
    state.part = null;
    state.flow = 'projects';
    openProject(+d.v);
  },
});
