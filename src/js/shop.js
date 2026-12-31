// Where the lines of the shopping list lead, how a material is bought, and what can be done with all of it. The list itself is screens.shop in project-screens.js.
//
//   A tap leads back to where it came from: hardware and paint to their page, a part to its project, more of a piece to that piece
//   (src = its id). Without a way back, as the piece is gone or it was only ever a size, it can be changed or removed right here. The
//   same goes for the other items, which are only words. The dots of a line are in shop-line.js: how many, bought, off the list.
//   The three dots beside a material ask how it is bought, cut to size or as full sheets, lead to its price, and mark all of it as bought.
//   Those on top are for the whole list: sharing it is one of them, as it isn't done every time.

const groupKey = (g) => `${g.m}|${g.t}`;
// bought as full sheets, which he cuts himself. Only where they are big enough
const asSheets = (g) => !!state.asSheets?.includes(groupKey(g)) && !!fullSheetsFor(g);
const capital = (t) => t[0].toUpperCase() + t.slice(1);

// every part behind one line or several of them, with its project: material|thickness|length|width, one below the other
const partsBehind = (keys) =>
  keys.split('\n').flatMap((key) => {
    const [m, t, l, w] = key.split('|');
    return shoppingScope()
      .flatMap((pr) => pr.parts.filter((x) => x.m === m && x.t === +t && x.l === +l && x.w === +w).map((x) => [pr, x]))
      .filter(([, x]) => x.buy || tickedCount(x));
  });
// where they came from, each only once: a project, a piece that is still there, or only the size
function originsOf(keys) {
  const all = partsBehind(keys).map(([pr, x]) =>
    !pr.loose
      ? { a: 'toproject', v: `${pr.id}|${x.id}`, same: pr.id, name: projectHtml(pr), i: 'list' }
      : pieceById(x.src)
        ? { a: 'topiece', v: x.src, same: x.src, name: `${sizeText(pieceById(x.src))} ${plateHtml(pieceById(x.src))}`, i: 'stock' } // prettier-ignore
        : { a: 'editline', v: x.id, same: `${x.l}|${x.w}`, name: tr`${sizeText(x)}, no project`, i: 'edit' },
  );
  return all.filter((o, k) => all.findIndex((x) => x.a === o.a && x.same === o.same) === k);
}
// from the list to somewhere else, and Back leads to the same place in it
const leaveList = () => {
  leaveOverlays();
  openedFrom = { v: 'shop', top: $('view').scrollTop };
};
const looseById = (id) => looseParts().find((x) => x.id === id);
// the same size for no project is one line of the list, even if it was put there twice
const sameSize = (x) => looseParts().filter((y) => ['m', 't', 'l', 'w'].every((k) => y[k] === x[k]) && (y.buy || tickedCount(y))); // prettier-ignore
const keepOnly = (x) => {
  const others = sameSize(x).filter((y) => y !== x),
    pr = looseProject();
  pr.parts = pr.parts.filter((y) => !others.includes(y));
};

// the projects that have something on the list, and 0 for what belongs to none
const shopSources = () => [
  ...activeProjects()
    .filter((pr) => shopOf().includes(pr.id) || pr.parts.some((x) => x.buy || justTicked(x)))
    .map((pr) => pr.id),
  ...(othersToBuy() || looseParts().length ? [0] : []),
];

Object.assign(screens, {
  shopfilter() {
    const { pick } = state.sf,
      all = unique([...shopSources(), ...pick.map(Number)]).map(String);
    return {
      h: `<h1>${tr('Filter by project')}</h1>${tickButtons('sf.pick', all, pick, (id) => (+id ? projectHtml(projectById(+id)) : tr('No project')))}`,
      b: `<button class="main" id="next" data-a="shopfiltered">${pick.length ? tr('Show these') : tr('All projects')}</button>`,
    };
  },
  // a size on the list that belongs to no project
  shopsize() {
    const x = state.part;
    return {
      h: `<h1>${esc(pieceName(x))}</h1><div class="partin"><div class="sizes">${partField('l', tr('Length, mm'), x.l, 'onward', 1)}${partField('w', tr('Width, mm'), x.w, 'onward', 1)}${partField('n', tr('Pieces'), x.n, 'onward', 1)}</div></div><div class="links">${actionButton('droploose', '', tr('Take it off the list'), 'link')}</div>`,
      b: `<button class="main" id="next" data-a="saveline">${tr('Save')}</button>`,
    };
  },
  // one of the other items
  shopitem() {
    return {
      h: `<div class="partin">${partField('text', tr('Item'), state.part.text, 'saveitem')}</div><div class="links">${actionButton('dropitem', '', tr('Take it off the list'), 'link')}</div>`,
      b: `<button class="main" id="next" data-a="saveitem">${tr('Save')}</button>`,
    };
  },
});

Object.assign(actions, {
  openline(d) {
    const all = originsOf(d.v);
    if (!all.length) return;
    if (all.length === 1) return actions[all[0].a]({ v: all[0].v });
    openSheet(
      tr('Where it is from'),
      `<ul>${all.map((o, i) => `<li><button data-a="${o.a}" data-v="${o.v}" id="from-${i}">${icon(o.i)}<span>${o.name}</span></button></li>`).join('')}</ul>`,
    );
  },
  toproject(d) {
    const [id, part] = String(d.v).split('|');
    leaveList();
    state.pr = +id;
    state.flow = 'projects';
    if (state.hist.at(-1) === 'project') return actions.editpart({ v: part }); // that page is what the list was opened from
    go('project');
    $('part-' + part)?.scrollIntoView({ block: 'center' });
  },
  topiece(d) {
    leaveOverlays();
    actions.open({ v: d.v });
  },
  editline(d) {
    const x = looseById(+d.v);
    leaveList();
    state.part = { ...x, n: sum(sameSize(x), (y) => y.buy || tickedCount(y)) };
    go('shopsize');
  },
  saveline() {
    const x = looseById(state.part.id),
      { l, w, n } = state.part,
      a = Math.round(toNumber(l)),
      b = Math.round(toNumber(w));
    if (!a || !b) return $(a ? 'n-part.w' : 'n-part.l').focus();
    if (toNumber(n) > MOST) return showError(`${MOST_TEXT}.`);
    if (x) {
      dropUndo();
      keepOnly(x);
      const buy = pieceCount(n);
      Object.assign(x, { l: Math.max(a, b), w: Math.min(a, b), buy, got: 0, q: buy + x.cut });
      delete x.at; // changed, so it is needed again
      delete x.tk;
    }
    actions.back();
    state.part = null;
  },
  droploose() {
    const pr = looseProject(),
      x = looseById(state.part.id);
    if (x) {
      rememberUndo(tr`Off the shopping list: ${pieceName(x)}, ${sizeText(x)}.`);
      keepOnly(x);
      pr.parts = pr.parts.filter((y) => y !== x);
    }
    actions.back();
    state.part = null;
  },
  edititem(d) {
    const x = state.extras.find((x) => x.id === +d.v);
    leaveList();
    state.part = { id: x.id, text: x.text };
    go('shopitem');
  },
  saveitem() {
    const text = state.part.text.trim().replace(/\s+/g, ' '),
      x = state.extras.find((x) => x.id === state.part.id);
    if (!text) return $('n-part.text').focus();
    if (state.extras.some((y) => y !== x && !y.at && y.text.toLowerCase() === text.toLowerCase()))
      return showError(tr('That is already on the list.'));
    dropUndo();
    if (x) x.text = text;
    actions.back();
    state.part = null;
  },
  dropitem() {
    const x = state.extras.find((x) => x.id === state.part.id);
    if (x) {
      rememberUndo(tr`Off the shopping list: ${x.text}.`);
      state.extras = state.extras.filter((y) => y !== x);
    }
    actions.back();
    state.part = null;
  },
  // how one material is bought, and its price
  groupmenu(d) {
    const g = shoppingList(shoppingScope()).find((g) => groupKey(g) === d.v),
      keys = g.rows.map((r) => [g.m, g.t, r.l, r.w].join('|')).join('\n'),
      cut = g.rows.some((r) => !isWholeSheet(g.m, r)),
      sheets = fullSheetsFor(g),
      full = asSheets(g),
      about = (e) => (e ? capital(aboutPrice(e.sum)) : ''),
      choice = (v, on, name, small, off) =>
        `<li><button role="radio" aria-checked="${on}" id="as-${v}" data-a="buyas" data-v="${v}|${esc(d.v)}"${off ? ' disabled' : ''}><i class="radio"></i><span>${name}${small ? `<small>${small}</small>` : ''}</span></button></li>`;
    openSheet(
      tr`Options for ${esc(pieceName(g))}`,
      `<p class="about"><b>${esc(pieceName(g))}</b></p><ul>${
        cut
          ? choice('cut', !full, tr('Cut to size'), about(estimate(g))) +
            choice(
              'full',
              full,
              tr('Full sheets'),
              sheets
                ? [plural(sum(sheets, (x) => x.n), 'sheet'), lowerFirst(about(estimate(g, true)))].filter(Boolean).join(', ') // prettier-ignore
                : materialByName(g.m)?.full.length
                  ? tr('Too big for a full sheet')
                  : tr('No full sheet size entered'),
              !sheets,
            )
          : ''
      }${materialByName(g.m) ? `<li><button data-a="setprice" data-v="${esc(d.v)}" id="s-price">${icon('edit')}<span>${tr('Price and product number')}</span></button></li>` : ''}<li><button data-a="groupbought" data-v="${esc(keys)}" id="l-groupbought">${icon('tick')}<span>${tr('Mark all as bought')}</span></button></li></ul>`,
    );
  },
  // the filter by project, built like those of My stock
  shopfilter() {
    state.sf.pick = shopOf().map(String);
    go('shopfilter');
  },
  shopfiltered() {
    state.shopOf = state.sf.pick.map(Number);
    actions.back();
  },
  shopall() {
    state.shopOf = [];
    render();
  },
  // the whole list
  listmenu() {
    const text = listText(),
      some = shopOf().length, // filtered, so it is only about what is on show
      others = withOthers(),
      option = (go, i, t, v = '') => `<li><button data-a="${go}" data-v="${v}" id="a-${go}">${icon(i)}<span>${t}</span></button></li>`; // prettier-ignore
    openSheet(
      tr('Options for the shopping list'),
      `<ul>${text ? option('sharelist', 'share', text === copiedText ? tr('Copied') : tr('Share')) : ''}${shoppingList(shoppingScope()).length || (others && state.extras.some((x) => !x.at)) ? option('allbought', 'tick', others && lowSupplies().length ? (some ? tr('Mark all of these as bought, except hardware and paint') : tr('Mark everything as bought, except hardware and paint')) : some ? tr('Mark all of these as bought') : tr('Mark everything as bought')) : ''}${option('emptylist', 'clear', some ? tr('Take all of these off the list') : tr('Empty the list'))}</ul>`,
    );
  },
  // not hardware and paint: each of them asks what goes into the stock
  allbought() {
    leaveOverlays();
    rememberUndo(tr('Everything marked as bought.'));
    markBought(shoppingScope().flatMap((pr) => pr.parts));
    if (withOthers()) for (const x of state.extras) x.at ||= Date.now();
    render();
  },
  emptylist() {
    leaveOverlays();
    rememberUndo(shopOf().length ? tr('Off the shopping list.') : tr('The shopping list is empty.'));
    for (const pr of shoppingScope())
      for (const x of pr.parts) {
        x.buy = 0;
        if (pr.loose) x.q = x.got + x.cut;
        if (pr.loose || !shopOf().length) delete x.at; // what is struck through goes too
      }
    if (withOthers()) {
      state.extras = [];
      for (const s of state.supplies) {
        if (!s.low && !s.at) continue;
        s.low = 0;
        s.ed = Date.now();
        for (const k of ['want', 'at', 'n']) delete s[k];
      }
    }
    render();
  },
  buyas(d) {
    const [how, ...key] = d.v.split('|');
    leaveOverlays();
    state.asSheets = (state.asSheets || []).filter((k) => k !== key.join('|'));
    if (how === 'full') state.asSheets.push(key.join('|'));
    render();
  },
});
