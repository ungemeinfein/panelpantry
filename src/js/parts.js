// Pieces of screen that several screens share. Everything here returns HTML text, with esc() around whatever a person typed.

const actionButton = (a, v, text, c = '') =>
  `<button id="b-${a}-${esc(v)}" class="${c}"${c === 'on' ? ' aria-pressed="true"' : ''} data-a="${a}" data-v="${esc(v)}">${text}</button>`;
// a location to pick, marked with the same pin as on every piece
const placeButton = (a, l, c) =>
  actionButton(a, l, `<span class="place">${icon('place')}<span>${esc(nameShown(l))}</span></span>`, c);
// what the size filter of My stock asks for
const minSizeText = (l, w) =>
  toNumber(l) && toNumber(w)
    ? `${toNumber(l)}+ × ${toNumber(w)}+ mm`
    : toNumber(l)
      ? tr`${toNumber(l)}+ mm long`
      : toNumber(w)
        ? tr`${toNumber(w)}+ mm wide`
        : '';
// one fact per icon: size as the title, then material, place and how many (only when there is more than one)
const factHtml = (k, t) => `<span class="fact">${icon(k)}<span>${t}</span></span>`;
const reclaimedHtml = (p) => (p.re ? factHtml('reclaimed', tr('Reclaimed')) : '');
// the note of anything that has one: a piece, hardware, paint or a project
const remarkHtml = (p) =>
  p.note ? `<span class="facts note"><span class="fact">${icon('note')}<span>${esc(p.note)}</span></span></span>` : '';
const bigSizeHtml = (p) => `${p.l} × ${p.w}<span class="unit"> mm</span>`;
// sorting the stock: label, usual direction (1 up, -1 down), its two names, and what is compared (it gets the
// direction too, for what has to stay at the end either way)
const SORTS = {
  m: [tr('Material'), 1, tr('A to Z'), tr('Z to A'), (p) => p.m],
  loc: [tr('Location'), 1, tr('A to Z'), tr('Z to A'), (p) => p.loc],
  t: [tr('Thickness'), -1, tr('Thickest first'), tr('Thinnest first'), (p) => p.t],
  l: [tr('Length'), -1, tr('Longest first'), tr('Shortest first'), longSide],
  id: [tr('Recently added'), -1, tr('Newest first'), tr('Oldest first'), (p) => p.id],
  waste: [tr('Least waste'), 1, tr('Least waste first'), tr('Most waste first'), (p) => area(p)], // only in Find, and only for a size
};
// what is open above a list: 'sort' = what to sort by, 'count' = what the number of results means
let listMenu = '';
// What stands on top of every list of what is there, wood, hardware and paint: a chip per filter, [action, value, its name, what is picked],
// then how many there are, the way back to all of them, and the sorting. The filters stay in one row, which is pushed sideways where
// they don't fit, as they get longer with every answer; it fades out at the side where there is more
const filterChips = (chips) =>
  `<div class="filters" role="group" aria-label="${tr('Filter')}">${chips.map(([a, v, name, now]) => actionButton(a, v, now || name, now ? 'on' : '')).join('')}</div>`;
let filtersAt = { list: '', left: 0, tapped: -1 };
const fadeFilters = (row) => {
  row.classList.toggle('fromleft', row.scrollLeft > 2);
  row.classList.toggle('toright', row.scrollLeft + row.clientWidth < row.scrollWidth - 2);
};
// after every change of the screen: where the row was, with the filter tapped last in full view
function placeFilters() {
  const row = document.querySelector('.filters');
  if (!row) {
    if (state.v === 'home') filtersAt.list = '';
    return;
  }
  const list = state.v + state.tab;
  if (filtersAt.list !== list) filtersAt = { list, left: 0, tapped: -1 };
  row.scrollLeft = filtersAt.left;
  const chip = row.children[filtersAt.tapped],
    side = row.firstElementChild?.offsetLeft || 0;
  if (chip) {
    const start = chip.offsetLeft - side,
      end = chip.offsetLeft + chip.offsetWidth + side - row.clientWidth;
    row.scrollLeft = Math.min(start, Math.max(row.scrollLeft, end));
  }
  fadeFilters(row);
  row.addEventListener('scroll', () => ((filtersAt.left = row.scrollLeft), fadeFilters(row)), { passive: true });
  row.addEventListener('click', (e) => {
    filtersAt.tapped = [...row.children].indexOf(e.target.closest('button'));
  }, true); // prettier-ignore
}
// two ways to say the same, the second one for narrow phones
const orShorter = (text, short) => `<span class="roomy">${text}</span><span class="narrow">${short}</span>`;
// How many are in the list: as many as there are to see, so identical pieces count once. Where that isn't the number of pieces, a tap on
// it says so, as both don't fit beside the sorting
const resultsText = (results, pieces) =>
  results === pieces ? piecesText(pieces) : `${trN(results, '1 result', '{0} results')}, ${piecesText(pieces)}`;
const countButton = (text) =>
  `<button class="link" id="howmany" data-a="countinfo" aria-expanded="${listMenu === 'count'}">${text}${icon('info')}<span class="vh">${tr('What is counted here')}</span></button>`;
// what that tap opens, for the end of the line. all = the same two numbers without any filter
const countNote = (results, pieces, all) =>
  results !== pieces && listMenu === 'count'
    ? `<div class="menu" id="countinfo" role="status"><p><b>${resultsText(results, pieces)}</b></p><p>${tr('Identical pieces count as one result.')}</p>${all ? `<p>${tr`Without the filters: ${resultsText(...all)}.`}</p>` : ''}</div>`
    : '';
// view = the button for another way to look at the list, see deckSwitch(). note = what the number means, see countNote()
const listTools = (count, any, sort, view = '', note = '') =>
  `<div class="links sort">${count ? `<p id="count">${count}</p>` : ''}${any ? actionButton('sall', '', orShorter(tr('Show all'), `<span aria-hidden="true">${tr('All|pieces')}</span><span class="vh">${tr('Show all')}</span>`), 'link') : ''}${sort ? sortButtons(any || (view && language === 'de')) : ''}${view}${note}</div>`;
// My stock remembers its sorting in state, hardware and paint beside their filters, and Find in the search itself, so each new search
// starts with the least waste
const sorting = () => {
  const inFind = state.v === 'results',
    supplies = state.v === 'supplies',
    saved = state.v === 'bookmarks',
    sorts = supplies ? SUPPLY_SORTS : saved ? SAVED_SORTS : SORTS,
    at = inFind ? state.find : supplies ? supplyFilter() : saved ? (fanState().sort ??= {}) : state,
    keys = (supplies ? supplySortKeys() : Object.keys(sorts)).filter(
      (k) => k !== 'waste' && !(k === 'loc' && isGuest()),
    );
  if (inFind && toNumber(state.find.l)) keys.unshift('waste');
  const by = keys.includes(at.by) ? at.by : keys[0],
    [, usual, , , value] = sorts[by],
    dir = usual * (at.rev ? -1 : 1),
    cmp = (a, b) => dir * (typeof a === 'string' ? a.localeCompare(b) : a - b);
  return { at, sorts, keys, by, dir, cmp, compare: (p, q) => cmp(value(p, dir), value(q, dir)) };
};
// one button picks what to sort by, the arrow turns the order around; short: where space is tight
const sortButtons = (short) => {
  const { at, sorts, keys, by, dir } = sorting(),
    name = by === 'id' ? tr('Recent') : sorts[by][0],
    menu = keys.map(
      (k) =>
        `<button id="by-${k}" data-a="by" data-v="${k}" class="${k === by ? 'on' : ''}" aria-pressed="${k === by}">${sorts[k][0]}</button>`,
    );
  return `<div class="sortby"><button class="link" id="sort" data-a="menu" aria-expanded="${listMenu === 'sort'}">${short ? orShorter(tr`By ${midSentence(name)}`, name) : orShorter(tr`Sort by: ${name}`, tr`By ${midSentence(name)}`)}</button><button id="flip" data-a="flip" aria-label="${tr`${sorts[by][at.rev ? 3 : 2]}, tap to turn around`}">${icon(dir > 0 ? 'up' : 'down')}</button></div>${
    listMenu === 'sort' ? `<div class="menu" role="group" aria-label="${tr('Sort by')}">${menu.join('')}</div>` : ''
  }`;
};
// The text of a piece, wherever it is in a list: its number and size, then what it is, where, for whom it is reserved, and its note
const pieceText = (p, what, { place = true, tags = [] } = {}) => ({
  labels: plateHtml(p),
  title: bigSizeHtml(p),
  what: what ? esc(what) : '',
  amount: p.q,
  facts: [place && p.loc && factHtml('place', esc(nameShown(p.loc))), reclaimedHtml(p)],
  extra: plannedHtml(p) + remarkHtml(p) + tagsHtml(tags),
});
// one piece of the stock in a list; what = its second line, count = how many cuts were asked for
const stockRow = (p, what, { place, tags, count } = {}) =>
  listItem({
    id: `p-${p.id}`,
    open: ['open', p.id, count],
    ...pieceText(p, what, { place, tags }),
    pic: miniDrawing(p),
    dots: moreButton(p, count),
  });
// The same item with nothing in it, for when nothing fits: a bar where each line of text would be.
// It never moves, or it would look like loading.
// a list with nothing in it, or nothing left of it: what it is about, and one line
const blankHtml = (pic, text) => `<div class="blank">${icon(pic)}<h2>${text}</h2></div>`;
const emptyCard = () => {
  const bar = (em) => `<i style="width:${em}em">&nbsp;</i>`,
    item = listItem({
      labels: `<span class="plate">${bar(1.4)}</span>`,
      title: bar(5.6),
      what: bar(7.6),
      facts: [`<span class="fact">${bar(6.2)}</span>`],
      extra: tagsHtml([bar(6.6)]),
      pic: '<svg viewBox="0 0 92 76"><path d="M3 34 65 15l25 25v5L27 64 3 40z"/></svg>',
      apart: true,
    });
  return `<ul class="rows skeleton" aria-hidden="true">${item}</ul>`;
};
// "Added 3 months ago, edited last week", "Last done yesterday", only where the date is known. Counts calendar days, never hours.
const timeAgo = (t) => {
  const a = new Date(t),
    b = new Date(),
    d = Math.round(
      (new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) /
        864e5,
    ),
    m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0);
  return d < 1
    ? tr('today')
    : d < 2
      ? tr('yesterday')
      : d < 7
        ? tr`${d} days ago`
        : d < 14
          ? tr('last week')
          : m < 1 || d < 45
            ? tr`${Math.floor(d / 7)} weeks ago`
            : m < 12
              ? m < 2
                ? tr('last month')
                : tr`${m} months ago`
              : m < 24
                ? tr('over a year ago')
                : tr`${Math.floor(m / 12)} years ago`;
};
// The top of a piece's page: what it takes to find the wood, always in the same places. The number and the size share the first line,
// then two columns. planned = a last line when something is reserved, for where the switch at the bottom doesn't say it.
// used = so many of them were just used
// The page of hardware or paint has the same card: first = the line with the name, cells = [name, value], a dash where there is none
// cells: [label, text, 1 = takes the whole line], two to a line, see inPairs(); look = even makes both columns as wide
const summaryCard = (first, cells, more = '', look = '') => {
  const places = inPairs(cells.map(([, , whole]) => !!whole)),
    cell = ([k, t], i) => `<div class="${places[i]}"><dt>${k}</dt>${t || t === 0 ? `<dd>${t}</dd>` : NOTHING}</div>`;
  return `<section class="summary ${look}"><div class="first">${first}</div><dl>${cells.map(cell).join('')}</dl>${more}</section>`;
};
const NOTHING = `<dd class="none"><span class="vh">${tr('Nothing entered')}</span><span aria-hidden="true">–</span></dd>`;
// pile = the boards can be gone through, so below their labels is a button for the next one, see pile.js
// Wood has the drawing right below, so what he rarely needs is behind "Show all" (lessNeeded), and only what was entered is there at all.
// A note always shows: he wrote it to see it. Only to read: "Edit" changes all of it
let allShown = 0; // the piece whose card is open; it stays open while he edits it, and the next piece starts closed
const lessNeeded = (p) =>
  [
    showsGrain(p.m) && [tr('Grain'), upperFirst(grainHtml(p)), 1],
    p.re && [tr('Origin'), tr('Reclaimed'), 1],
    ...(isGuest() ? [] : datesOf(p)),
  ].filter((x) => x?.[1]);
const summaryFoot = (p, any) => {
  const open = allShown === p.id,
    all = any
      ? `<button id="showall" class="link withicon" data-a="showall" aria-expanded="${open}">${open ? tr('Show less') : tr('Show all|details')}${icon('unfold')}</button>`
      : '';
  return all || !isGuest() ? `<div class="foot">${all}${editLink('edit', '')}</div>` : '';
};
const summaryHtml = (p, planned, used, pile) => {
  const note = !used && !isGuest() && esc((p.note || '').trim()),
    less = used ? [] : lessNeeded(p);
  return summaryCard(
    `${plateHtml(p)}<h1 class="dim">${bigSizeHtml(p)}</h1>${used ? '' : pieceMenuButton()}`,
    [
      [tr('Material'), esc(nameShown(p.m))],
      [tr('Thickness'), mmText(p.t)],
      ...(isGuest() ? [] : [[tr('Location'), esc(nameShown(p.loc))]]),
      [tr('Quantity'), used ? tr`${p.q - used} left` : p.q],
      ...(hasEnds(p) && endsOf(p).length > 1
        ? [
            pile
              ? [tr('Sheets in this stack'), pileHtml(p, pile), 1]
              : [used ? tr('Used') : tr('Sheets in this stack'), endsText(p), 1],
          ]
        : []),
      ...(note ? [[tr('Note'), note, 1]] : []),
      ...(allShown === p.id ? less : []),
    ],
    (planned ? plannedHtml(p, 1) : '') + (used ? '' : summaryFoot(p, less.length)),
  );
};
// Free, reserved or used: the switch at the bottom of a piece's page. It shows how things are, and a tap changes it. "Reserved" always
// asks for the project, also when Find has one picked: nothing here says which one that is. The project then stands on the switch. With
// only some of it reserved it is lit too, and a tap reserves more; with all of it, a tap shows what can be done with the reservation. "Used" asks what it
// needs to know and takes the piece out of the stock. Undo brings everything back.
const stateSwitch = (p, used) => {
  const { full, partly } = used ? { full: 0, partly: 0 } : reservedCount(p),
    any = full + partly > 0,
    now = used ? 'use' : asking() || (any ? 'reserve' : 'free'), // while the dialog asks, what was tapped
    more = !used && reservable(p, 0).can,
    names = plannedFor(p.id).map(({ pr }) => esc(pr.name)),
    small = !any
      ? ''
      : full === p.q
        ? tr`for ${names.length > 1 ? projectsText(names.length) : names[0]}`
        : p.q === 1
          ? tr('partly')
          : full && partly
            ? tr`${full} of ${p.q}, ${partly} partly`
            : full
              ? tr`${full} of ${p.q}`
              : tr`${partly} of ${p.q} partly`,
    part = (id, a, v, t, on, note) =>
      `<button id="${id}" data-a="${a}"${v ? ` data-v="${v}"` : ''} class="${on ? 'on' : ''}" aria-pressed="${on}"><span>${t}${note ? `<small>${note}</small>` : ''}</span></button>`;
  return `<div class="seg state" role="group" aria-label="${tr('Status')}">${part('free', used ? 'unuse' : 'free', used ? 'free' : '', tr('Free'), now === 'free')}${part(more || used ? 'reserve' : 'held', used ? 'unuse' : more ? 'reserve' : 'toreserved', used ? 'reserve' : more ? 'ask' : '', tr('Reserved'), ['reserve', 'move'].includes(now), small)}${part('use', used ? 'stay' : 'use', '', tr('Used'), now === 'use')}</div>`;
};
const datesOf = (p) => {
  const added = p.on ? timeAgo(p.on) : '',
    edited = p.ed ? timeAgo(p.ed) : '';
  return [
    [tr('Added|when'), added && upperFirst(added)],
    edited && edited !== added && [tr('Edited'), upperFirst(edited)],
  ];
};
const editLink = (a, v) => actionButton(a, v, icon('edit') + tr('Edit'), 'link withicon');
const similarHtml = (p) => {
  const a = similarPieces(p);
  return a.length
    ? `<section class="alike"><h2>${tr('Similar pieces')}</h2>${listHtml(a.map((x) => stockRow(x, pieceName(x))))}</section>`
    : '';
};
// under a drawing with cuts: what the saw takes is counted in, and a warning when hardly anything stays beside the cuts
const TIGHT_FIT = 30; // mm
const heldNote = (held, text = tr('Reserved, cut it where you like')) =>
  held?.length && !held.whole ? `<span class="saw key"><i></i>${text}</span>` : '';
const tightNote = () => `<span class="saw"><b>${`${icon('warn')}${tr('May be tight')}`}</b></span>`;
// whether the cuts only just fit, in words, or nothing
const tightFit = (p, n, count, { held, at, tight } = drawnAreas(p, n, count)) => {
  if (tight) return tr('May be tight');
  const left = at
    ? Math.floor(
        Math.min(longSide(p) - reach([...at, ...held], 0), shortSide(p) - reach([...at, ...held], 1)) + ROUNDING,
      )
    : Math.floor(spareBeside(p, n, count) + ROUNDING);
  return left < TIGHT_FIT ? tr`Tight fit, ${left} mm to spare` : '';
};
// what the plan reckons with; also in full screen
const sawText = () => tr`Saw blade ${sawWidth()} mm, included`;
const sawNote = (p, n, count, chosen) => {
  const areas = drawnAreas(p, n, count, chosen),
    { held, tight } = areas,
    key = state.v === 'piece' ? '' : heldNote(held); // there it stands beside the list of what is reserved
  if (!count)
    return held.length && !held.whole
      ? `${crowded(held) ? tightNote() : ''}<span class="saw">${sawText()}</span>${key}`
      : '';
  if (tight) return tightNote() + key;
  const close = tightFit(p, n, count, areas),
    warning = close ? `<b>${icon('warn')}${close}</b>` : '';
  return `<span class="saw">${warning}${sawText()}</span>${key}`;
};
// one card per piece: the 3D drawing first, its photos a swipe further, the next one peeking in at the edge
const resultCard = (p, n, count, tag, extra, red) => {
  const a = photosOf(p),
    k = a.length + 1;
  return `${bigCard(pieceText(p, state.find.m.length === 1 ? (state.find.t.length === 1 ? '' : mmText(p.t)) : pieceName(p)), `id="p-${p.id}-${count}" data-a="open" data-v="${p.id}" data-n="${count}"`, tag || extra || count ? `<span class="cuts">${tag ? `<span class="tag${red ? ' red' : ''}">${tag}</span>` : ''}${count ? `<span class="extra cutsize" hidden>${n[0]} × ${n[1]} mm</span>` : ''}${extra ? `<span class="extra">${extra}</span>` : ''}</span>` : '')}</button>${a.length ? `<div class="swipe">${drawingHtml(p, n, count)}${a.map((d, i) => `<img src="${esc(d)}" alt="${tr`Photo ${i + 1} of this piece`}">`).join('')}</div><div class="dots" aria-hidden="true">${'<i></i>'.repeat(k)}</div>` : drawingHtml(p, n, count)}${sawNote(p, n, count)}</div>${moreButton(p, count)}</li>`;
};
// label = what it is called, where the example in the empty field doesn't say so
const textInput = (path, val, ph, label = ph) =>
  `<input type="text" autocomplete="off" enterkeyhint="next" id="n-${path}" data-in="${path}" data-go="next" value="${esc(val || '')}" placeholder="${ph}" aria-label="${label}">`;
// what has been answered so far; [text, screen, being changed] is a pill that jumps back to that question
const answerPills = (...a) => {
  a = a.filter((x) => (Array.isArray(x) ? x[0] : x));
  if (!a.length) return '';
  const f = (x) =>
    esc(x)
      .replace(/ (×|mm|pieces|Stück) ?/g, (m) => m.replace(/ /g, '\u00a0'))
      .replace(/\u00a0$/, '');
  return a.some(Array.isArray)
    ? `<div class="chosen">${a.map(([t, v, now]) => `<button id="j-${v}" data-a="jump" data-v="${v}" ${now ? 'class="now" aria-current="step"' : `aria-label="${tr`Change ${esc(t)}`}"`}>${f(t)}</button>`).join('')}</div>`
    : `<p class="sum">${a.map(f).join(' · ')}</p>`;
};
// While one answer is being changed, all the others stay in view, and the one being changed stands out.
// k = how many questions were answered to get to this one; a changed answer counts from where the change started.
const STEP_ORDER = ['mat', 'thick', 'len', 'wid', 'qty', 'loc'],
  stepOf = (v) => STEP_ORDER.indexOf(v.replace(/^[af]_|new$/g, '').replace('size', 'len')),
  answeredBefore = (o, k) => {
    if (!o.fix) return k;
    const n = stepOf(o.fix.v || 'a_done');
    return Math.max(k, n < 0 || n > 4 ? 9 : n);
  };
const sizePill = (o) => {
  const l = toNumber(o.l),
    w = toNumber(o.w);
  return l ? (w ? sizeText({ l, w }) : tr`${l} mm long`) : '';
};
// three or more would take a line of their own
const several = (a, what) => a.length > 2 && what(a.length);
const searchPills = (k) => {
  const f = state.find,
    now = f.fix && state.v,
    n = answeredBefore(f, k),
    long = !f.fix && state.v === 'f_wid',
    a = [
      [
        several(f.m, (n) => tr`${n} materials`) || (now === 'f_mat' && !f.m.length ? tr('Material') : materialsText(f)),
        'f_mat',
        now === 'f_mat',
      ],
      [
        several(f.t, (n) => tr`${n} thicknesses`) ||
          thicknessesText(f) ||
          (now === 'f_thick' ? tr('Thickness') : tr('Any thickness')),
        'f_thick',
        now === 'f_thick',
      ],
      [long ? tr`${toNumber(f.l)} mm long` : sizePill(f) || tr('Any size'), 'f_len', /_(len|wid)$/.test(now)],
      [(f.q > 1 || now === 'f_qty') && piecesText(f.q), 'f_qty', now === 'f_qty'],
    ].slice(0, n);
  return answerPills(...(f.got ? a.map((x) => x[0]) : a));
};
const formPills = (k) => {
  const f = state.form,
    now = f.fix ? stepOf(state.v) : -1,
    long = !f.fix && state.v === 'a_wid',
    a = [
      [nameShown(f.m) || tr('Material'), 'a_mat', now === 0],
      [(!lostThickness(f) && mmText(f.t)) || tr('Thickness'), 'a_thick', now === 1],
      long
        ? [tr`${toNumber(f.l)} mm long`, 'a_len']
        : [sizePill(f) || tr('Size'), f.fix ? 'a_len' : 'a_size', now === 2 || now === 3],
    ].slice(0, answeredBefore(f, k));
  return answerPills(...(f.left ? a.map((x) => x[0]) : a));
};
// a new material can rule out the thickness picked before, and only that; then it is asked for again
const lostThickness = (o) =>
  o === state.find
    ? !!o.was && !o.t.length
    : !!o.t && !thicknessChoices(o).includes(toNumber(o.t)) && !!materialByName(o.m)?.t.length;
const lostThicknessHtml = (o) =>
  lostThickness(o)
    ? `<p class="soft">${
        o === state.find
          ? tr`No ${thicknessesText({ t: o.was })} in ${esc(orList(o.m.map(nameShown)))}`
          : tr`No ${mmText(o.t)} in ${esc(nameShown(o.m))}`
      }</p>`
    : '';
// what the material comes in, plus an odd thickness of its own
const thicknessChoices = (f) => {
  const was = pieceById(f.id),
    mine = f.t && (f.own === f.t || (was?.m === f.m && was.t === f.t));
  return sortedUnique([...(materialByName(f.m)?.t || []), ...(mine ? [f.t] : [])]);
};
const orList = (a, none = '') =>
    a.length ? a.slice(0, -1).join(', ') + (a.length > 1 ? ` ${tr('or')} ` : '') + a.at(-1) : none,
  materialsText = (f) => orList(f.m.map(nameShown), tr('Any material')),
  thicknessesText = (f) => (f.t.length ? orList(sortedUnique(f.t).map(decimal)) + ' mm' : '');
// Tap as many as will do; only the picked ones carry a check mark. What isn't in stock can be picked too, to end up on a shopping list.
const tickButtons = (path, all, on, label, has = all) =>
  `<div class="col2 ticks">${[...all]
    .sort((a, b) => has.includes(b) - has.includes(a))
    .map(
      (x) =>
        `<button id="k-${esc(x)}" data-a="tick" data-k="${path}" data-v="${esc(x)}" class="${on.includes(x) ? 'on' : has.includes(x) ? '' : 'none'}" role="checkbox" aria-checked="${on.includes(x)}">${has.includes(x) ? label(x) : `<span>${label(x)}<small>${tr('none in stock')}</small></span>`}${on.includes(x) ? icon('tick') : ''}</button>`,
    )
    .join('')}</div>`;
// on whatever is planned but can't be used yet
const SOON = `<span class="badge">${tr('Soon')}</span>`;
const nextButton = (t = tr('Next'), on = 1) =>
  `<button class="main" id="next" data-a="next"${on ? '' : ' disabled'}>${t}</button>`;
// the bottom of every question in Find: Next once there is an answer, and above it a quiet way past the question.
// Something picked and "Doesn't matter" contradict each other, so then it clears the choice instead. The ruler always has a value and passes nothing.
const nextOrSkip = (picked) =>
  (picked
    ? actionButton('unpick', '', tr('Clear selection'), 'link')
    : actionButton('skip', '', tr("Doesn't matter"), 'link')) + nextButton(tr('Next'), picked !== 0);
const priceInput = (k, v, label, price) =>
  `<label class="lab">${label}<input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="${k === 'cut' ? 'done' : 'next'}" maxlength="12" id="${k}-${v}" data-re="${k}" data-v="${v}" value="${priceText(price)}">${icon('edit')}</label>`;
const dotsHtml = (k) => `<div class="dots" aria-hidden="true">${'<i></i>'.repeat(k)}</div>`;
// how many: at least one, so an empty field counts as one. Tap the number to type it.
// The most is what the app allows, or for "How many did you use?" what is there.
const mostOf = (path) => {
  if (path === 'sup.o') return pieceCount(state.sup.q, MOST_SUPPLY, 0); // the open ones are among them
  if (leastOf(path) === 0) return MOST_SUPPLY;
  if (path === 'bought.q') return Math.max(1, MOST_SUPPLY - (supplyById(state.bought?.id)?.q || 0));
  if (path !== 'take.q') return MOST;
  const p = pieceById(state.id);
  return (p && (state.take?.then === 'reserve' ? freeCount(p) : p.q)) || 1;
};
const leastOf = (path) => (/^(sup\.|supply-)/.test(path) ? 0 : 1); // of supplies there can be none left
const pieceCount = (v, most = MOST, least = 1) => Math.min(most, Math.max(least, Math.round(toNumber(v))));
const countInput = (path, q, go) => {
  const most = mostOf(path),
    least = leastOf(path),
    n = pieceCount(q, most, least);
  return `<div class="num count"><button data-a="step" data-k="${path}" data-v="-1" id="less" aria-label="${tr('One fewer')}"${n <= least ? ' disabled' : ''}>−1</button><label><input type="text" inputmode="numeric" autocomplete="off" enterkeyhint="done" maxlength="6" id="n-${path}" data-in="${path}" data-go="${go}" value="${n}" aria-label="${tr('Number of pieces')}"></label><button data-a="step" data-k="${path}" data-v="1" id="plus" aria-label="${tr('One more')}"${n >= most ? ' disabled' : ''}>+1</button></div><p class="limit" id="limit" role="status"${n < most || !most ? ' hidden' : ''}>${path === 'sup.o' ? tr('That’s all of them') : path === 'take.q' ? (most < pieceById(state.id).q ? tr('The others are reserved') : tr('That’s all of them')) : most === MOST ? MOST_TEXT : tr`${most} is the most`}</p>`;
};
// ---- The form in which something is added or edited: cards of rows, each with its small caption, see docs/forms.md
const formCard = (...rows) => `<div class="formcard">${rows.join('')}</div>`;
// one line of text in such a card; more = further attributes
const textRow = (label, id, value, go, more = '') =>
  `<label class="lab">${label}<input type="text" autocomplete="off" enterkeyhint="next" id="n-${id}" data-in="${id}" data-go="${go}" value="${esc(value ?? '')}"${more}>${icon('edit')}</label>`;
const countRow = (label, path, q) =>
  `<section class="countrow"><h2>${label}</h2>${countInput(path, q, 'typed')}</section>`;
// keys = of its pictures, some of which may not have arrived yet; remove = what takes one away; most = 1: a new one takes the place of the old
const pictureRow = (keys, remove, most = MAXPICS) => {
  const there = keys.map((k, at) => ({ src: state.pics[k], at })).filter((x) => x.src);
  return `<section class="picrow"><h2>${tr('Pictures')}</h2>${
    there.length
      ? `<div class="pics thumbs">${there.map(({ src, at }, i) => `<div><button data-a="look" data-v="${i}" aria-label="${tr`Show picture ${i + 1} full screen`}"><img src="${esc(src)}" alt=""></button><button data-a="${remove}" data-v="${at}" aria-label="${tr`Remove picture ${i + 1}`}">${icon('clear')}</button></div>`).join('')}</div>` // prettier-ignore
      : ''
  }${
    there.length < most || most === 1
      ? `<div class="ways"><label class="pick">${icon('camera')}${tr('Camera')}<input type="file" accept="image/*" capture="environment" id="camera"></label><label class="pick">${icon('image')}${tr('Gallery')}<input type="file" accept="image/*"${most > 1 ? ' multiple' : ''} id="gallery"></label></div>` // prettier-ignore
      : ''
  }</section>`;
};
// email, password and the like: the same row, but the phone puts its own key where the pencil would be
const accountRow = (label, attrs) => `<label class="lab">${label}<input ${attrs}></label>`;
// takes one line out of a list that is being edited; label = what exactly, for who can't see it
const crossButton = (a, v, label, k = '') =>
  `<button id="b-${a}-${esc(k + v)}" class="cross" data-a="${a}"${k && ` data-k="${k}"`} data-v="${esc(v)}" aria-label="${label}">${icon('clear')}</button>`;
// the last thing on such a screen, for what is there already
const deleteLink = (action, id, text = tr('Delete'), more = '') =>
  `<div class="links dropit"><button id="b-${action}-${esc(id)}" class="link" data-a="${action}" data-v="${esc(id)}"${more}>${text}</button></div>`;
// No number changes without a word: a count stops at the most there can be, and a size says what it is rounded to.
function sayLimits(input) {
  const v = toNumber(input.value),
    box = input.closest('.count, .counting .num');
  if (!box && input.dataset.in?.startsWith('sup.')) return; // litres and screws keep their decimals
  const p = box ? box.parentElement.querySelector('.limit') : $('limit');
  if (box) {
    const most = mostOf(input.dataset.in),
      [less, plus] = box.querySelectorAll('button');
    if (v > most) input.value = most;
    less.disabled = v <= leastOf(input.dataset.in);
    plus.disabled = v >= most;
    if (p) p.hidden = v < most || !most;
    if (input.dataset.in === 'sup.q' && $('n-sup.o')) sayLimits($('n-sup.o'));
  } else if (p) {
    p.textContent = roundedText(v);
    p.hidden = !p.textContent;
  }
}
