// "You already have something like this": while hardware or paint is added, or changed so that it looks like another one. What counts
// as similar is in similar.js. It is asked as soon as name and size are known, so that he doesn't fill in the rest for nothing, and
// once more on saving, for what was only said after that. He decides; what he called different isn't asked about again.
//
//   state.sup   twins = the similar ones, pick = the one that is ticked, apart = the ones he said are something else,
//               saving = 1 while it is asked on saving, when the numbers are typed already

// the last question before it is known what it is
const knownAfter = (s) => (s.k === 'piece' ? 'u_name' : 'u_size');
// what is being added or edited, as it will be saved
const supplyTyped = (x) => {
  const paint = inPaint(x),
    ral = readColour(x.ral);
  return {
    k: x.k,
    name: x.name.trim(),
    q: pieceCount(x.q, MOST_SUPPLY, 0),
    o: x.k === 'piece' ? 0 : pieceCount(x.o, MOST_SUPPLY, 0),
    ml: paint ? millilitres(x) : 0,
    len: x.k === 'box' ? Math.round(toNumber(x.len)) : 0,
    d: x.k === 'box' ? oneDecimal(x.d) : 0,
    ...(paint && x.base && { base: x.base }),
    ...(paint && ral && { ral }),
    loc: x.loc,
    no: x.no.trim(),
    pics: x.pics,
    ...(x.eans?.length && { eans: readEans(x.eans) }),
  };
};
// asks if there is something to ask, and says whether it did
function askTwin(saving) {
  const x = state.sup,
    now = supplyTyped(x),
    was = supplyById(x.id);
  if (was && ['k', 'name', 'ml', 'len', 'd', 'base', 'ral', 'no'].every((f) => (was[f] || '') === (now[f] || '')))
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
// Counts it to the one that is there. That one keeps what it says, and only gets what it lacked.
function addToSupply(s, x, id) {
  const before = supplyTotal(s),
    old = supplyById(id),
    n = x.q + x.o;
  rememberUndo(old ? `${old.name} is now part of ${s.name}.` : `Added ${plural(n, s.k)} to ${s.name}.`);
  s.q = Math.min(MOST_SUPPLY, s.q + x.q);
  s.o = Math.min(MOST_SUPPLY, s.o + x.o);
  for (const f of ['base', 'ral', 'loc', 'no', 'len', 'd']) if (!s[f] && x[f]) s[f] = x[f];
  s.pics = [...new Set([...s.pics, ...x.pics])].slice(0, MAXPICS);
  if (x.eans) s.eans = readEans([...(s.eans || []), ...x.eans]);
  if (s.loc && !state.locs.includes(s.loc)) state.locs.push(s.loc);
  delete s.s; // his own is in it now, so it doesn't leave with the samples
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
      h: `<div><h1>${one ? 'Is it this one?' : 'Is it one of these?'}</h1><p class="soft">${esc(name.trim())} looks a lot like what you already have.</p></div>${listHtml(
        list.map((s) => twinCard(s, !one && { a: 'picktwin', v: s.id, on: s.id === pick })),
      )}`,
      b: `${actionButton('nottwin', '', "No, it's different", 'link')}<button class="main" id="next" data-a="istwin">Yes, ${id ? 'make them one' : 'add to it'}</button>`,
    };
  },
  u_more() {
    const x = state.sup,
      s = supplyById(x.pick),
      scan = byBarcode(x),
      many = { piece: 'pieces', box: 'boxes', bucket: 'buckets' }[s.k];
    return {
      h: `<h1>${scan ? 'You have this one' : 'How many are you adding?'}</h1>${listHtml([scan ? twinCard(s) : listItem({ name: 1, title: nameHtml(s), what: amountText(s) })])}<section class="field"><h2>${s.k === 'piece' ? 'Quantity' : `New ${many}`}</h2>${countInput('sup.q', x.q, 'typed')}</section>${
        s.k === 'piece'
          ? ''
          : `<section class="field"><h2>Opened ${many}</h2>${countInput('sup.o', x.o, 'typed')}</section>`
      }${scan ? `<div class="links">${actionButton('scandifferent', '', inPaint(s) ? 'Same barcode, other colour' : 'It is something else', 'link')}</div>` : ''}`,
      b: `${scan ? actionButton('addtwin', 'more', 'Add and scan the next', 'link') : ''}<button class="main" id="next" data-a="addtwin">Add</button>`,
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
    if (!(more.q + more.o)) return showError('Add at least one.');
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
