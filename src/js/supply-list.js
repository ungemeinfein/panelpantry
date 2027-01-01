// My hardware and My paint: the same list as My stock, with the same filters, count and sorting on top (filterChips and listTools in
// parts.js). Whatever changes in one of the three lists changes in all of them, or has its reason in docs/list-items.md.
// My paint can also be looked at as a row of buckets, tins and spray cans, see paint-deck.js.
//
//   state.uf  one entry per list, hardware and paint: c, y, g, b, p, k, st = what is picked of each filter below, empty = everything;
//             by and rev = the sorting, txt = what is searched for, see search.js. The picks of an open question are in state.sf.pick, as in My stock
//   state.uq  which filter is being asked for: c, y, g, b, p, k or st

const SUPPLY_FILTERS = {
  c: {
    name: tr('Colour'),
    title: tr('Filter by colour'),
    all: tr('All colours'),
    values: {
      ...Object.fromEntries(Object.entries(COLOUR_GROUPS).map(([k, [name]]) => [k, name])),
      other: tr('Other colours'), // in words that name none of the groups
      none: tr('Not entered'),
    },
    of(s) {
      if (ralText(s.ral)) return colourGroups(s.ral);
      if (toneOf(s)) return TONES[toneOf(s)][2];
      const named = wordGroups(s.col);
      return named.length ? named : [s.col ? 'other' : 'none'];
    },
    mark: groupDot,
    some: 1, // there are many, so only those he has
  },
  y: {
    name: tr('Type'),
    title: tr('Filter by type'),
    all: tr('All types'),
    values: {
      ...Object.fromEntries(Object.entries(PAINT_TYPES).map(([k, { name }]) => [k, name])),
      none: tr('Not entered'),
    },
    of: (s) => [typeName(s) ? s.type : 'none'],
    some: 1,
  },
  g: {
    name: tr('Sheen'),
    title: tr('Filter by sheen'),
    all: tr('Any sheen'),
    values: { ...SHEENS, none: tr('Not entered') },
    of: (s) => [sheenName(s) ? s.sheen : 'none'],
  },
  b: {
    name: tr('Base'),
    title: tr('Filter by base'),
    all: tr('Any base'),
    values: { ...BASES, none: tr('Not entered') },
    of: (s) => [s.base || 'none'],
  },
  p: {
    name: tr('Container'),
    title: tr('Filter by container'),
    all: tr('All containers'),
    values: CONTAINERS,
    of: (s) => [s.k],
  },
  k: {
    name: tr('Kind'),
    title: tr('Filter by kind'),
    all: tr('All kinds'),
    values: KINDS,
    of: (s) => [s.k],
  },
  st: {
    name: tr('Status'),
    title: tr('Filter by status'),
    all: tr('All of them'),
    values: { full: tr('Unopened'), open: tr('Open|buckets'), low: tr('To buy') },
    of: (s) => [s.q && s.k !== 'piece' && 'full', s.o && 'open', s.low && 'low'],
  },
};
const filtersOf = (tab) => (tab === 'paint' ? ['c', 'y', 'g', 'b', 'p', 'st'] : ['k', 'st']);
const blankSupplyFilter = () => ({ c: [], y: [], g: [], b: [], p: [], k: [], st: [], txt: null });
const supplyFilter = () => {
  const tab = state.tab === 'paint' ? 'paint' : 'hardware';
  state.uf ??= {};
  const f = (state.uf[tab] ??= blankSupplyFilter());
  f.c ??= []; // since 0.61
  f.p ??= []; // since 0.90
  f.y ??= []; // these two since 0.113
  f.g ??= [];
  if (tab === 'paint' && f.by === 'left') f.by = f.rev = undefined; // gone for paint since 0.111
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
  name: [tr('Name'), 1, tr('A to Z'), tr('Z to A'), (s) => s.name],
  c: [tr('Colour'), 1, tr('Rainbow, red first'), tr('Rainbow, black first'), colourPlace], // only paint
  // only hardware: a bucket is new or open, so nobody knows how much paint is left
  left: [tr('Amount left'), 1, tr('Least first'), tr('Most first'), (s) => supplyTotal(s)],
  size: [tr('Size'), -1, tr('Biggest first'), tr('Smallest first'), (s) => s.ml || s.len || 0],
  loc: [tr('Location'), 1, tr('A to Z'), tr('Z to A'), (s) => s.loc],
  id: [tr('Recently added'), -1, tr('Newest first'), tr('Oldest first'), (s) => s.id],
};
const supplySortKeys = () => Object.keys(SUPPLY_SORTS).filter((k) => k !== (state.tab === 'paint' ? 'left' : 'c'));

// for the line below the row of containers: one piece of it for each size, place or band of the rainbow, if it is sorted by that
const supplyGroups = (list, by) => {
  const key = { size: (s) => s.ml, loc: (s) => s.loc, c: paintBand }[by];
  return key ? unique(list.map(key)).map((x) => list.filter((s) => key(s) === x)) : [list];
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
      head = `<h1 class="vh">${paint ? tr('My paint') : tr('My hardware')}</h1>`;
    if (!all.length)
      return {
        h: `${head}<h2>${paint ? tr('No paint yet.') : tr('No hardware yet.')}</h2>`,
        b: `<button class="main" id="next" data-a="newsupply">${paint ? tr('Add your first paint') : tr('Add your first hardware')}</button>`,
      };
    return {
      h: `${head}${searchHtml()}${filterChips(filtersOf(state.tab).map((x) => ['spick', x, SUPPLY_FILTERS[x].name, filterNames(x, f[x])]))}
${listTools(any ? orShorter(tr`${list.length} of ${all.length}`, `${list.length}/${all.length}`) : plural(all.length, 'item'), any, all.length > 1, paint && all.length > 1 ? deckSwitch() : '')}
<div id="hits">${
        !list.length
          ? `<h2>${tr('Nothing like that on the list.')}</h2>`
          : deckOn() && all.length > 1
            ? deckHtml(supplyGroups(list, by))
            : by === 'loc'
              ? unique(list.map((s) => s.loc))
                  .sort(cmp)
                  .map(
                    (l) =>
                      `<section class="field"><h2>${esc(nameShown(l)) || tr('No location')}</h2>${listHtml(list.filter((s) => s.loc === l).map((s) => supplyRow(s, { place: false })))}</section>`,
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
      b: nextButton(pick.length ? (state.tab === 'paint' ? tr('Show paint') : tr('Show hardware')) : all),
    };
  },
});
