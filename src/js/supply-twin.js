// "You already have something like this": while hardware or paint is added, or changed so that it looks like another one. What counts
// as similar is in similar.js. It is asked as soon as the name is known, which is the last question (see supply-form.js), and
// once more on saving, for what was only said after that. He decides; what he called different isn't asked about again.
//
//   state.sup   twins = the similar ones, pick = the one that is ticked, apart = the ones he said are something else,
//               q = how many in all while it is typed, the open ones (o) included; supplyTyped() tells them apart
//               saving = 1 while it is asked on saving, when the numbers are typed already

// what is being added or edited, as it will be saved
const supplyTyped = (x) => {
  const paint = inPaint(x),
    ral = readColour(x.ral),
    all = pieceCount(x.q, MOST_SUPPLY, 0),
    open = x.k === 'piece' ? 0 : pieceCount(x.o, all, 0);
  return {
    k: x.k,
    name: x.name.trim(),
    q: all - open,
    o: open,
    ml: paint ? millilitres(x) : 0,
    len: x.k === 'box' ? Math.round(toNumber(x.len)) : 0,
    d: x.k === 'box' ? oneDecimal(x.d) : 0,
    ...(paint && x.base && { base: x.base }),
    ...(paint ? readPaintType(x) : readHardware(x)),
    ...(paint && ral && { ral }),
    ...(paint && !ral && !x.tone && x.col?.trim() && { col: x.col.trim() }),
    loc: x.loc,
    no: x.no.trim(),
    ...(x.note?.trim() && { note: x.note.trim() }),
    pics: x.pics,
    ...(x.eans?.length && { eans: readEans(x.eans) }),
  };
};
// asks if there is something to ask, and says whether it did
function askTwin(saving) {
  const x = state.sup,
    now = supplyTyped(x),
    was = supplyById(x.id);
  if (
    was &&
    [
      'k',
      'name',
      'ml',
      'len',
      'd',
      'type',
      'sheen',
      'base',
      'ral',
      'tone',
      'col',
      'kind',
      'head',
      'drive',
      'pitch',
      'no',
    ].every((f) => (was[f] || '') === (now[f] || ''))
  )
    return false; // only its number, place or pictures were changed
  const found = similarSupplies(
    now,
    state.supplies.filter((s) => s.id !== x.id && !x.apart?.includes(s.id)),
  );
  if (!found.length) return false;
  Object.assign(x, { twins: found.map((s) => s.id), pick: found[0].id, saving });
  go('u_twin');
  return true;
}
// Counts it to the one that is there. That one keeps what it says, and only gets what it lacked. Of two notes none is lost.
function addToSupply(s, x, id) {
  const before = supplyTotal(s),
    old = supplyById(id),
    n = x.q + x.o;
  rememberUndo(old ? tr`${old.name} is now part of ${s.name}.` : tr`Added ${plural(n, s.k)} to ${s.name}.`);
  s.q = Math.min(MOST_SUPPLY, s.q + x.q);
  s.o = Math.min(MOST_SUPPLY, s.o + x.o);
  for (const f of ['type', 'sheen', 'base', 'ral', 'loc', 'no', 'len', 'd', 'kind', 'head', 'drive', 'per', 'pitch'])
    if (!s[f] && x[f]) s[f] = x[f];
  if (!s.ral && !s.tone && x.tone) s.tone = x.tone;
  if (s.ral) delete s.tone;
  if (s.ral || s.tone) delete s.col;
  else if (!s.col && x.col) s.col = x.col;
  if (x.note) s.note = unique([s.note, x.note].filter(Boolean)).join(', ').slice(0, 300);
  s.pics = [...new Set([...s.pics, ...x.pics])].slice(0, MAXPICS);
  if (x.eans) s.eans = readEans([...(s.eans || []), ...x.eans]);
  if (s.loc && !state.locs.includes(s.loc)) state.locs.push(s.loc);
  if (old) {
    forgetDay(); // nothing new came in
    if (old.low && !s.low) Object.assign(s, { low: old.low, ...(old.want && { want: old.want }) });
    state.supplies = state.supplies.filter((y) => y !== old);
  }
  supplyChanged(s, before);
  state.sup = null;
  state.tab = inPaint(s) ? 'paint' : 'hardware';
}
// straight to "How many are you adding?" for one that is known already, by its barcode for example; state.sup has to be there
function openTwin(id, replace) {
  Object.assign(state.sup, { pick: id, k: supplyById(id).k });
  go('u_more', replace);
}
// state.scan is kept while a scanned one is looked at, see scan.js
const byBarcode = (x) => !x.id && state.scan?.id === x.pick;

const twinCard = (s, tick) => listItem({ ...supplyItem(s), id: `twin-${s.id}`, kind: 'supply', apart: true, tick });
Object.assign(screens, {
  u_twin() {
    const { twins, pick, name, id } = state.sup,
      list = twins.map(supplyById).filter(Boolean),
      one = list.length === 1;
    return {
      h: `<div><h1>${one ? tr('Is it this one?') : tr('Is it one of these?')}</h1><p class="soft">${tr`${esc(name.trim())} looks a lot like what you already have.`}</p></div>${listHtml(
        list.map((s) => twinCard(s, !one && { a: 'picktwin', v: s.id, on: s.id === pick })),
      )}`,
      b: `${actionButton('nottwin', '', tr("No, it's different"), 'link')}<button class="main" id="next" data-a="istwin">${id ? tr('Yes, make them one') : tr('Yes, add to it')}</button>`,
    };
  },
  u_more() {
    const x = state.sup,
      s = supplyById(x.pick),
      scan = byBarcode(x);
    return {
      h: `<h1>${scan ? tr('You have this one') : tr('How many are you adding?')}</h1>${listHtml([scan ? twinCard(s) : listItem({ name: 1, title: nameHtml(s), what: amountText(s) })])}${countSupply(x)}${scan ? `<div class="col1">${actionButton('scanbuy', '', `${icon('cart')}<span>${wanted(s) ? tr`${wanted(s)} on the shopping list, change` : tr('Put on the shopping list')}</span>`)}</div><div class="links">${actionButton('scandifferent', '', inPaint(s) ? tr('Same barcode, other colour') : tr('It is something else'), 'link')}</div>` : ''}`,
      b: `${scan ? actionButton('addtwin', 'more', tr('Add and scan the next'), 'link') : ''}<button class="main" id="next" data-a="addtwin">${tr('Add')}</button>`,
    };
  },
});
Object.assign(actions, {
  picktwin(d) {
    state.sup.pick = +d.v;
    render();
  },
  istwin() {
    const x = state.sup;
    if (!x.saving) return openTwin(x.pick);
    const s = supplyById(x.pick);
    addToSupply(s, supplyTyped(x), x.id);
    showSupply(s);
  },
  addtwin(d) {
    const x = state.sup,
      code = byBarcode(x) && state.scan.code,
      s = supplyById(x.pick),
      typed = supplyTyped(x),
      more = { ...typed, eans: code ? [code] : typed.eans };
    if (!(more.q + more.o)) return showError(tr('Add at least one.'));
    addToSupply(s, more);
    state.scan = null;
    if (d?.v === 'more') return scanNext(code, state.undo.text);
    showSupply(s);
  },
  // on with the questions, or with saving
  nottwin() {
    const x = state.sup;
    x.apart = [...(x.apart || []), ...x.twins];
    state.v = state.hist.pop();
    if (x.saving) actions.savesupply();
    else supplyAnswered();
  },
});
