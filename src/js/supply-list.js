// My hardware and My paint: the same list as My stock, with the same filters, count and sorting on top (filterChips and listTools in
// parts.js). Whatever changes in one of the three lists changes in all of them, or has its reason in docs/list-items.md.
//
//   state.uf  one entry per list, hardware and paint: c, b, k, st = what is picked of each filter below, empty = everything;
//             by and rev = the sorting, txt = what is searched for, see search.js. The picks of an open question are in state.sf.pick, as in My stock
//   state.uq  which filter is being asked for: c, b, k or st

const SUPPLY_FILTERS = {
  c: {
    name: 'Colour',
    title: 'Filter by colour',
    all: 'All colours',
    values: {
      ...Object.fromEntries(Object.entries(COLOUR_GROUPS).map(([k, [name]]) => [k, name])),
      none: 'Not entered',
    },
    of: (s) => (ralText(s.ral) ? colourGroups(s.ral) : ['none']),
    mark: groupDot,
    some: 1, // there are many, so only those he has
  },
  b: {
    name: 'Type',
    title: 'Filter by type',
    all: 'All types',
    values: { ...BASES, none: 'Not entered' },
    of: (s) => [s.base || 'none'],
  },
  k: {
    name: 'Kind',
    title: 'Filter by kind',
    all: 'All kinds',
    values: KINDS,
    of: (s) => [s.k],
  },
  st: {
    name: 'Status',
    title: 'Filter by status',
    all: 'All of them',
    values: { full: 'Unopened', open: 'Open', low: 'To buy' },
    of: (s) => [s.q && s.k !== 'piece' && 'full', s.o && 'open', s.low && 'low'],
  },
};
const filtersOf = (tab) => (tab === 'paint' ? ['c', 'b', 'st'] : ['k', 'st']);
const blankSupplyFilter = () => ({ c: [], b: [], k: [], st: [], txt: null });
const supplyFilter = () => {
  const tab = state.tab === 'paint' ? 'paint' : 'hardware';
  state.uf ??= {};
  const f = (state.uf[tab] ??= blankSupplyFilter());
  f.c ??= []; // since 0.61
  return f;
};
const suitsSupplyFilter = (f) => (s) =>
  filtersOf(inPaint(s) ? 'paint' : 'hardware').every(
    (x) => !f[x].length || SUPPLY_FILTERS[x].of(s).some((v) => f[x].includes(v)),
  );
const filterNames = (x, picked) =>
  orList(
    Object.keys(SUPPLY_FILTERS[x].values)
      .filter((v) => picked.includes(v))
      .map((v) => SUPPLY_FILTERS[x].values[v]),
  );
const SUPPLY_SORTS = {
  name: ['Name', 1, 'A to Z', 'Z to A', (s) => s.name],
  left: ['Amount left', 1, 'Least first', 'Most first', (s) => supplyTotal(s)],
  size: ['Size', -1, 'Biggest first', 'Smallest first', (s) => s.ml || s.len || 0],
  loc: ['Location', 1, 'A to Z', 'Z to A', (s) => s.loc],
  id: ['Recently added', -1, 'Newest first', 'Oldest first', (s) => s.id],
};

Object.assign(screens, {
  supplies() {
    const paint = state.tab === 'paint',
      f = supplyFilter(),
      { by, cmp, compare } = sorting(),
      all = suppliesIn(state.tab),
      list = searchIn(all.filter(suitsSupplyFilter(f)), supplyWords, f.txt).sort(
        (a, b) => compare(a, b) || bySupplyName(a, b),
      ),
      any = filtersOf(state.tab).some((x) => f[x].length) || !!f.txt?.trim(),
      head = `<h1 class="vh">${paint ? 'My paint' : 'My hardware'}</h1>`;
    if (!all.length)
      return {
        h: `${head}<h2>${paint ? 'No paint yet.' : 'No hardware yet.'}</h2>`,
        b: `<button class="main" id="next" data-a="newsupply">Add your first ${paint ? 'paint' : 'hardware'}</button>`,
      };
    return {
      h: `${head}${searchHtml()}${filterChips(filtersOf(state.tab).map((x) => ['spick', x, SUPPLY_FILTERS[x].name, filterNames(x, f[x])]))}
${listTools(any ? `${list.length} of ${all.length}` : plural(all.length, 'item'), any, all.length > 1)}
<div id="hits">${
        !list.length
          ? `<h2>Nothing like that on the list.</h2>`
          : by === 'loc'
            ? unique(list.map((s) => s.loc))
                .sort(cmp)
                .map(
                  (l) =>
                    `<section class="field"><h2>${esc(l) || 'No location'}</h2>${listHtml(list.filter((s) => s.loc === l).map((s) => supplyRow(s, { place: false })))}</section>`,
                )
                .join('')
            : listHtml(list.map((s) => supplyRow(s)))
      }</div>`,
    };
  },
  u_filter() {
    const { title, all, values, of, mark, some } = SUPPLY_FILTERS[state.uq],
      { pick } = state.sf,
      list = suppliesIn(state.tab),
      count = (v) => list.filter((s) => of(s).includes(v)).length,
      shown = Object.keys(values).filter(
        (v) => (v !== 'none' && !some && !(v === 'low' && isGuest())) || count(v) || pick.includes(v),
      );
    return {
      h: `<h1>${title}</h1>${tickButtons('sf.pick', shown, pick, (v) => `<span>${values[v]}<small>${mark ? mark(v) : ''}${plural(count(v), 'item')}</small></span>`)}`,
      b: nextButton(pick.length ? `Show ${state.tab === 'paint' ? 'paint' : 'hardware'}` : all),
    };
  },
});
