// My hardware and My paint: the same list as My stock, with the same filters, count and sorting on top (filterChips and listTools in
// parts.js). Whatever changes in one of the three lists changes in all of them, or has its reason in docs/list-items.md.
// My paint can also be looked at as a row of buckets, tins and spray cans, see paint-deck.js.
//
//   state.uf  one entry per list, hardware and paint: c, y, g, b, p, k, h, d, st = what is picked of each filter below, empty = everything;
//             by and rev = the sorting, txt = what is searched for, see search.js. The picks of an open question are in state.sf.pick, as in My stock
//   state.uq  which filter is being asked for: c, y, g, b, p, k, h, d or st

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
    values: {
      ...Object.fromEntries(Object.entries(HARDWARE).map(([k, { name }]) => [k, name])),
      none: tr('Not entered'),
    },
    of: (s) => [hardwareKind(s) || 'none'],
    some: 1,
  },
  h: {
    name: tr('Head'),
    title: tr('Filter by head'),
    all: tr('All heads'),
    values: { ...Object.fromEntries(Object.entries(HEADS).map(([k, [name]]) => [k, name])), none: tr('Not entered') },
    of: (s) => (hasHead(s) ? [headName(s) ? s.head : 'none'] : []),
    mark: (v) => (HEADS[v] ? fastenerMark(HEADS[v][1]) : ''),
    some: 1,
  },
  d: {
    name: tr('Drive'),
    title: tr('Filter by drive'),
    all: tr('All drives'),
    values: { ...Object.fromEntries(Object.entries(DRIVES).map(([k, [name]]) => [k, name])), none: tr('Not entered') },
    of: (s) => (hasHead(s) ? [driveName(s) ? s.drive : 'none'] : []),
    mark: (v) => (DRIVES[v] ? fastenerMark(DRIVES[v][1]) : ''),
    some: 1,
  },
  st: {
    name: tr('Status'),
    title: tr('Filter by status'),
    all: tr('All of them'),
    values: { full: tr('Unopened'), open: tr('Open|buckets'), low: tr('To buy') },
    of: (s) => [s.q && s.k !== 'piece' && 'full', s.o && 'open', s.low && 'low'],
  },
};
// Head and drive only count as long as there can be screws or bolts on the list: not with “Nails” or “Hinges” picked, and not without any
const filtersOf = (tab, f) => {
  if (tab === 'paint') return ['c', 'y', 'g', 'b', 'p', 'st'];
  const screws = (!f.k.length || ['screws', 'bolts'].some((k) => f.k.includes(k))) && state.supplies.some(hasHead);
  return screws ? ['k', 'h', 'd', 'st'] : ['k', 'st'];
};
const blankSupplyFilter = () => ({ c: [], y: [], g: [], b: [], p: [], k: [], h: [], d: [], st: [], txt: null });
const supplyFilter = () => {
  const tab = state.tab === 'paint' ? 'paint' : 'hardware';
  state.uf ??= {};
  const f = (state.uf[tab] ??= blankSupplyFilter());
  f.c ??= []; // since 0.61
  f.p ??= []; // since 0.90
  f.y ??= []; // these two since 0.113
  f.g ??= [];
  f.h ??= []; // these two since 0.120, when the kinds were no longer piece and box
  f.d ??= [];
  f.k = f.k.filter((k) => k === 'none' || Object.hasOwn(HARDWARE, k));
  if (tab === 'paint' && f.by === 'left') f.by = f.rev = undefined; // gone for paint since 0.111
  if (tab === 'hardware' && f.by === 'size') f.by = 'len'; // it always was the length, and is called so since 0.124
  return f;
};
const suitsSupplyFilter = (f) => (s) =>
  filtersOf(inPaint(s) ? 'paint' : 'hardware', f).every(
    (x) => !f[x].length || SUPPLY_FILTERS[x].of(s).some((v) => f[x].includes(v)),
  );
const filterNames = (x, picked) =>
  orList(
    Object.keys(SUPPLY_FILTERS[x].values)
      .filter((v) => picked.includes(v))
      .map((v) => SUPPLY_FILTERS[x].values[v]),
  );
// for screws of the same length the thickness decides, and the other way round. What has neither, such as hinges, stays last both ways
const byMeasure = (main, other) => (s, dir) => (s[main] ? s[main] + (s[other] || 0) / 1e5 : dir * 1e6);
const SUPPLY_SORTS = {
  name: [tr('Name'), 1, tr('A to Z'), tr('Z to A'), (s) => s.name],
  c: [tr('Colour'), 1, tr('Rainbow, red first'), tr('Rainbow, black first'), colourPlace], // only paint
  // only hardware: a bucket is new or open, so nobody knows how much paint is left
  left: [tr('Amount left'), 1, tr('Least first'), tr('Most first'), (s) => supplyTotal(s)],
  size: [tr('Size'), -1, tr('Biggest first'), tr('Smallest first'), (s) => s.ml], // only paint, where it can only mean one thing
  len: [tr('Length'), -1, tr('Longest first'), tr('Shortest first'), byMeasure('len', 'd')],
  d: [tr('Thickness'), -1, tr('Thickest first'), tr('Thinnest first'), byMeasure('d', 'len')],
  loc: [tr('Location'), 1, tr('A to Z'), tr('Z to A'), (s) => s.loc],
  id: [tr('Recently added'), -1, tr('Newest first'), tr('Oldest first'), (s) => s.id],
};
// length and thickness are only offered once something on the list has one
const supplySortKeys = () =>
  Object.keys(SUPPLY_SORTS).filter((k) =>
    state.tab === 'paint'
      ? !['left', 'len', 'd'].includes(k)
      : ['len', 'd'].includes(k)
        ? suppliesIn('hardware').some((s) => s[k])
        : !['c', 'size'].includes(k),
  );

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
      any = filtersOf(state.tab, f).some((x) => f[x].length) || !!f.txt?.trim(),
      head = `<h1 class="vh">${paint ? tr('My paint') : tr('My hardware')}</h1>`;
    if (!all.length)
      return {
        h:
          head +
          blankHtml(TABS[paint ? 'paint' : 'hardware'].pic, paint ? tr('No paint yet.') : tr('No hardware yet.')),
        b: `<button class="main" id="next" data-a="newsupply">${paint ? tr('Add your first paint') : tr('Add your first hardware')}</button>`,
      };
    return {
      h: `${head}${searchHtml()}${filterChips(filtersOf(state.tab, f).map((x) => ['spick', x, SUPPLY_FILTERS[x].name, filterNames(x, f[x])]))}
${listTools(any ? orShorter(tr`${list.length} of ${all.length}`, `${list.length}/${all.length}`) : plural(all.length, 'item'), any, all.length > 1, paint && all.length > 1 ? deckSwitch() : '')}
<div id="hits">${
        !list.length
          ? blankHtml('find', tr('Nothing like that on the list.'))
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
