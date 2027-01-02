// Supplies: hardware, screws and paint. Unlike wood they are only counted, never measured.
//
//   state.supplies  id, k = how it is counted: piece (hinges), box (screws), bucket or tin (paint, varnish and everything
//                   else liquid) or can (paint in a spray can),
//                   name, q = how many are there, of all but pieces the unopened ones, o = how many are open. On the
//                   screen it is always both together, “3 buckets, 1 open”, see supplyTotal() and allOf(),
//                   ml = size of a bucket, tin or spray can in millilitres, len and d = length and thickness of screws in millimetres, 0 = not said,
//                   type, sheen and tone = what a paint is, how glossy, and its wood tone, see paint-types.js
//                   base = water or solvent for paint, missing = not said, ral = its RAL code or clear, missing = not said, see ral.js
//                   kind, head and drive = what a piece of hardware is, and what screws look like, see hardware-kinds.js
//                   loc = place or empty, no = the supplier's product number, pics = keys of its pictures in state.pics, low 1 = on the shopping list, only ever by his own hand; 2 = until 0.62 it
//                   went there by itself when none was left, and leaves when there is some again, on and ed as for pieces
//                   note = anything else worth knowing, missing = none
//                   eans = the barcodes on its packaging, missing = none, see scan.js
//   state.tab       which stock the home screen is about: wood, hardware or paint. It starts on wood whenever the app is opened
//   state.sid       the one whose page is open
//   state.sup       the one being added or edited; amt and unit = that size as typed, len and d as typed too
//                   at, n = when it was marked as bought and how many of them were added to the stock, see extras.js
//                   want = how many to buy, from "Buy more", see buy-more.js; counts only while low is set
//   state.bought    while the shopping list asks how many were bought: id, q
//
// Whether a box is nearly empty is not kept: new or open is all that anyone keeps up to date.

const SCAN_SCREENS = ['u_scan', 'u_code', 'u_which', 'u_new', 'u_mine']; // around a barcode, see scan.js
const SUPPLY_SCREENS = [
  'supplies',
  'supply',
  'u_filter',
  'u_kind',
  'u_name',
  'u_size',
  'u_head',
  'u_type',
  'u_base',
  'u_ral',
  'u_col',
  'u_loc',
  'u_locnew',
  'u_form',
  ...SCAN_SCREENS,
  'u_twin',
  'u_more',
];
const TABS = {
  wood: { name: tr('Sheet wood'), pic: 'stock' },
  hardware: { name: tr('Hardware'), pic: 'nut' },
  paint: { name: tr('Paint'), pic: 'bucket' },
};
const BASES = { water: tr('Water-based'), solvent: tr('Solvent-based') };
const tabNow = () => (Object.hasOwn(TABS, state.tab || '') ? state.tab : 'wood');
const suppliesIn = (tab) => state.supplies.filter((s) => inPaint(s) === (tab === 'paint'));
const supplyById = (id) => state.supplies.find((s) => s.id === id);
const suppliesText = (n) => trN(n, '1 supply', '{0} supplies');
const NUMBER_WORDS = {
  piece: (n) => piecesText(n),
  box: (n) => trN(n, '1 box', '{0} boxes'),
  bucket: (n) => trN(n, '1 bucket', '{0} buckets'),
  tin: (n) => trN(n, '1 tin', '{0} tins'),
  can: (n) => trN(n, '1 spray can', '{0} spray cans'),
  item: (n) => trN(n, '1 item', '{0} items'),
  litre: (n) => trN(n, '1 litre', '{0} litres'),
  sheet: (n) => trN(n, '1 sheet', '{0} sheets'),
  'full sheet': (n) => trN(n, '1 full sheet', '{0} full sheets'),
};
const plural = (n, word) => NUMBER_WORDS[word](n);
const volumeText = (ml) => (ml >= 1000 ? plural(ml / 1000, 'litre') : `${ml} ml`);
// the size of a paint, and that it is a spray can, as that is another product. Bucket or tin says nothing about the paint
const paintSize = (s) => (s.k === 'can' ? tr`Spray can ${volumeText(s.ml)}` : volumeText(s.ml));
// the same beside amountText(), which says “2 spray cans” already as long as there are any
const sizeBeside = (s) => (supplyTotal(s) ? volumeText(s.ml) : paintSize(s));
// as on the box: 4 × 50 mm, the thickness first
// 4 × 50 mm, and for bolts as everybody writes them: M6 × 30
const screwText = (s) =>
  s.d && s.kind === 'bolts'
    ? `M${decimal(s.d)}${s.len ? ` × ${s.len}` : ''}`
    : s.len && s.d
      ? `${decimal(s.d)} × ${s.len} mm`
      : s.len
        ? tr`${s.len} mm long`
        : s.d
          ? tr`${decimal(s.d)} mm thick`
          : '';
const screwName = (s) => [s.name, screwText(s)].filter(Boolean).join(' ');
const supplyName = (s) =>
  screwName(s) + (inPaint(s) ? `, ${midSentence(paintSize(s))}` : '') + (colourShort(s) ? `, ${colourShort(s)}` : '');
// a size typed into the name, such as “Screws 4x50”, belongs into the fields for it
function sizeOutOfName(name) {
  const [, rest, m, d, len] = /^(|.*\s)(M?)(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+)(?:\s*mm)?\s*$/i.exec(name) || [];
  if (!len || toNumber(d) > MOST_D || toNumber(len) > MOST_LEN || toNumber(len) <= toNumber(d)) return null;
  return {
    name: rest.trim() || (m ? tr('Bolts') : tr('Screws')),
    d: oneDecimal(d),
    len: toNumber(len),
    ...(m && { kind: 'bolts' }),
  };
}
// The number between −1 and +1 is all there are, the same as in words. One more is a new one. One fewer is an unopened one as long as there
// is any, so the open one stays what it is: that it is empty has a button of its own
const allOf = (s) => ({
  get all() {
    return supplyTotal(s);
  },
  set all(n) {
    s.o = Math.min(s.o, n);
    s.q = n - s.o;
  },
});
// what is there, in words: “5 buckets, 1 open”. The open ones are among them
const amountText = (s) => {
  const n = supplyTotal(s);
  if (!n) return tr('None left');
  return (
    plural(n, s.k) +
    (!s.o ? '' : s.o < n ? tr`, ${s.o} open` : n > 2 ? tr(', all open') : n > 1 ? tr(', both open') : tr(', open'))
  );
};
const lowSupplies = () => state.supplies.filter((s) => s.low).sort(bySupplyName);
const bySupplyName = (a, b) => a.name.localeCompare(b.name) || a.ml - b.ml || a.len - b.len || a.d - b.d || a.id - b.id;
// so many are to be bought. The number stays while it is ticked off, in case the tick is taken back
const wanted = (s) => (s.low && (s.want || 1)) || 0;
// None left does not mean that he wants more of it: the job may be done. So nothing goes on the shopping list by itself
const supplyChanged = (s, before) => {
  s.ed = Date.now();
  if (before && !supplyTotal(s)) askWhenSettled(s.id); // see ran-out.js
  if (!before && supplyTotal(s) && s.low === 2) s.low = 0;
};
// what to ask for in a shop, unless the name says it already: “Clear lacquer, satin”
const supplyKind = (s, name = '') =>
  inPaint(s) ? paintKind(s, name) : [kindBeside(s), headAndDrive(s)].filter(Boolean).join(', ');
const paintKind = (s, name = '') =>
  [typeName(s), sheenName(s)]
    .filter((x) => x && !name.toLowerCase().includes(x.toLowerCase()))
    .map((x, i) => (i ? midSentence(x) : x))
    .join(', ');
// for the end of the copied shopping list
const suppliesToBuy = (list) =>
  list
    .map(
      (s) =>
        (wanted(s) ? `${wanted(s)}x  ` : '') +
        [supplyName(s), supplyKind(s, s.name)].filter(Boolean).join(', ') +
        (s.no ? `  (${s.no})` : ''),
    )
    .join('\n')
    .replace(/\u00ad/g, '');

// Up to 0.33 each had one picture, and the size of screws was part of the name
function migrateSupplies() {
  for (const s of [...state.supplies, state.sup]) {
    if (!s || s.pics) continue;
    s.pics = s.pic ? [s.pic] : [];
    delete s.pic;
    const sample = s !== state.sup && isSampleSupply({ len: 0, d: 0, ...s }),
      size = sample && s.k === 'box' && sizeOutOfName(s.name);
    Object.assign(s, { len: s === state.sup ? '' : 0, d: s === state.sup ? '' : 0 }, size);
    if (size) s.s = supplyLook(s);
  }
}
// from a backup file: only what the app knows
function readSupplies(list, photos, locs) {
  const count = (x) => Math.min(MOST_SUPPLY, Math.floor(toNumber(x))),
    text = (x) => String(x ?? '').slice(0, 80);
  const all = (Array.isArray(list) ? list : [])
    .map((s) => ({
      k: ['piece', 'box', ...Object.keys(CONTAINERS)].includes(s?.k) ? s.k : '',
      name: text(s?.name).trim(),
      q: count(s?.q),
      o: s?.k === 'piece' ? 0 : count(s?.o),
      ml: s && inPaint(s) ? Math.min(MOST_ML, Math.round(toNumber(s.ml))) : 0,
      len: s?.k === 'box' ? Math.min(MOST_LEN, Math.round(toNumber(s.len))) : 0,
      d: s?.k === 'box' ? Math.min(MOST_D, oneDecimal(s.d)) : 0,
      ...(s && inPaint(s) && Object.hasOwn(BASES, s.base ?? '') && { base: s.base }),
      ...(s && (inPaint(s) ? readPaintType(s) : readHardware(s))),
      ...(s && inPaint(s) && readColour(s.ral) && { ral: readColour(s.ral) }),
      ...(s &&
        inPaint(s) &&
        !readColour(s.ral) &&
        !isTone(s.tone) &&
        text(s.col).trim() && { col: text(s.col).slice(0, 40).trim() }),
      loc: locs.includes(s?.loc) ? s.loc : '',
      no: text(s?.no).slice(0, 40),
      pics: [...new Set(Array.isArray(s?.pics) ? s.pics : [s?.pic])]
        .filter((k) => typeof k === 'string' && Object.hasOwn(photos, k))
        .slice(0, MAXPICS),
      low: [1, 2].includes(s?.low) ? s.low : 0,
      ...(count(s?.want) && { want: count(s.want) }),
      ...(toNumber(s?.on) > 0 && { on: toNumber(s.on) }),
      ...(toNumber(s?.ed) > 0 && { ed: toNumber(s.ed) }),
      ...(toNumber(s?.at) > 0 && { at: toNumber(s.at), n: count(s.n) }),
      ...(s?.note && { note: String(s.note).slice(0, 300) }),
      ...(readEans(s?.eans).length && { eans: readEans(s.eans) }),
      ...(typeof s?.s === 'string' && { s: s.s.slice(0, 1000) }),
    }))
    .filter((s) => s.k && s.name && (!inPaint(s) || s.ml))
    .map((s) => ({ id: newId(), ...s }));
  return bucketsToTins(all);
}

function paintBought() {
  const { id, q } = state.bought,
    focused = sheet.contains(document.activeElement) && document.activeElement.id;
  sheet.innerHTML = `<div><h2>${tr('How many did you buy?')}</h2><p>${nameHtml(supplyById(id))}</p><div class="howmany spread"><button id="asklessq" data-a="boughtq" data-v="-1" aria-label="${tr('One fewer')}"${q < 2 ? ' disabled' : ''}>−</button><output id="askcount">${q}</output><button id="askmoreq" data-a="boughtq" data-v="1" aria-label="${tr('One more')}"${q >= mostOf('bought.q') ? ' disabled' : ''}>+</button></div><button class="main" id="askgo" data-a="addbought" data-v="1">${tr`Bought, add ${q} to my stock`}</button><button id="asknostock" data-a="addbought">${tr('Bought, don’t add to stock')}</button><button class="vh" data-a="shutsheet">${tr('Close')}</button></div>`;
  if (focused) $(focused)?.focus({ preventScroll: true });
}

// ---- the screens

const nameHtml = (s) =>
  esc(screwName(s))
    .replace(/ (?=(mm|cm|ml|l)\b)/g, '\u00a0')
    .replace(/ × /g, '\u00a0×\u00a0'); // no line break inside a size
// beside its picture the round sample of its colour. Paint without one has a drawing of its container, with the sample on it
const supplyPicture = (s) => {
  const pic = state.pics[s.pics[0]];
  return (
    colourDot(s, 1) +
    (pic ? `<img src="${esc(pic)}" alt="">` : (inPaint(s) && s.ml) || s.k === 'box' ? thumbHtml(s) : '')
  );
};
// Only to read, like every list: name, how many, and what helps to find it. A tap opens its page, and what changes something without
// opening it is behind the three dots.
const supplyItem = (s, { place = true } = {}) => ({
  name: 1,
  title: nameHtml(s),
  what: amountText(s),
  facts: [
    sideBySide(typeName(s), sheenName(s)),
    sideBySide(headName(s), driveName(s)),
    sideBySide(perBox(s) ? tr`${perBox(s)} in one box` : '', pitchText(s)),
    sideBySide(inPaint(s) && sizeBeside(s), BASES[s.base]),
    esc(colourSaid(s)),
    sideBySide(kindBeside(s), place && s.loc && factHtml('place', esc(nameShown(s.loc)))),
  ],
  extra: remarkHtml(s) + (s.low ? tagsHtml([wanted(s) ? tr`${wanted(s)} to buy` : tr('To buy')], 'tobuy') : ''),
  pic: supplyPicture(s),
});
const supplyRow = (s, more) =>
  listItem({
    ...supplyItem(s, more),
    id: `supply-${s.id}`,
    kind: 'supply',
    open: ['opensupply', s.id],
    dots: dotsButton('supplymenu', s.id, nameHtml(s), { id: `more-${s.id}` }),
  });
const supplyCounter = (s) => {
  const path = `supply-${s.id}.all`,
    n = supplyTotal(s),
    unit = n ? amountText(s).replace(/^\d+ /, '') : plural(0, s.k).replace(/^\d+ /, '');
  return `<div class="num"><button data-a="step" data-k="${path}" data-v="-1" id="less" aria-label="${tr('One fewer')}"${n ? '' : ' disabled'}>−1</button><div class="tally"><span>${tr('In stock')}</span><output id="n-${path}" data-in="${path}">${n}</output><span>${unit}</span></div><button data-a="step" data-k="${path}" data-v="1" id="plus" aria-label="${tr('One more')}"${n < MOST_SUPPLY ? '' : ' disabled'}>+1</button></div>`;
};
const openText = (s) =>
  ({
    box: tr('Open a new box'),
    can: tr('Open a new spray can'),
    tin: tr('Open a new tin'),
    bucket: tr('Open a new bucket'),
  })[s.k];
const emptyText = (s) =>
  ({
    box: [tr('The open box is empty'), tr('An open box is empty')],
    can: [tr('The open spray can is empty'), tr('An open spray can is empty')],
    tin: [tr('The open tin is empty'), tr('An open tin is empty')],
    bucket: [tr('The open bucket is empty'), tr('An open bucket is empty')],
  })[s.k][+(s.o > 1)];
const picturesIn = (s) => s.pics.map((k) => state.pics[k]).filter(Boolean);
const optionHtml = (s, go, i, t, small) =>
  `<li><button data-a="${go}" data-v="${s.id}" id="u-${go}">${icon(i)}<span>${t}${small ? `<small>${small}</small>` : ''}</span></button></li>`;
// on its page the shopping list has a button of its own as well
const buyOptions = (s) =>
  optionHtml(
    s,
    'buysupply',
    'cart',
    tr('Buy more'),
    wanted(s) ? tr`${wanted(s)} on the shopping list` : s.low ? tr('On the shopping list') : '',
  ) + (s.low ? optionHtml(s, 'offlist', 'clear', tr('Take it off the shopping list')) : '');
// The options, the same in a list and on its page: counting on top, and it stays open for it. Anything else closes it.
const supplyOptions = (s) =>
  `<p class="about"><b>${nameHtml(s)}</b> ${amountText(s)}</p>
${supplyCounter(s)}
<ul>${s.k !== 'piece' && s.q ? optionHtml(s, 'openone', inPaint(s) ? s.k : 'stock', openText(s)) : ''}${s.o ? optionHtml(s, 'emptied', 'clear', emptyText(s)) : ''}${buyOptions(s)}${picturesIn(s).length && state.v !== 'supply' ? optionHtml(s, 'supplypics', 'camera', picturesIn(s).length > 1 ? tr`Show ${picturesIn(s).length} pictures` : tr('Show the picture')) : ''}${optionHtml(s, 'editsupply', 'edit', tr('Edit'))}${optionHtml(s, 'sharesupply', 'share', tr('Share'))}${optionHtml(s, 'dropsupply', 'bin', tr('Delete'))}</ul>`;
// after a count, by render(): the numbers in it are out of date
const refreshSupplyOptions = () => {
  const box = sheet.open && sheet.querySelector('[data-supply]'),
    s = box && supplyById(+box.dataset.supply);
  if (s) box.innerHTML = supplyOptions(s);
};

Object.assign(screens, {
  // The page of one: all that is known on one card, as it is short, with the pictures below. Above it stands a paint's container, where
  // the row has it too, and because the card is so long that below it nobody would see it. What to buy is on the card. How many
  // there are changes now and then only, so it is counted behind the three dots or under Edit: see docs/buttons.md
  supply() {
    const s = supplyById(state.sid),
      pics = picturesIn(s),
      [[, added], edited] = datesOf(s),
      button = (a, t, i = '') =>
        `<button id="u-${a}" class="quiet withicon" data-a="${a}" data-v="${s.id}">${i && icon(i)}<span>${t}</span></button>`;
    return {
      h: `${(inPaint(s) || s.k === 'box') && deckCan() ? paintPageHtml(s) : ''}${realButton(s)}${summaryCard(
        `<h1 class="dim name">${nameHtml(s)}</h1><button id="pieceopts" data-a="supplymenu" data-v="${s.id}"><span class="vh">${tr('Options')}</span>${icon('menu')}</button>`,
        [
          ...(inPaint(s) ? [[tr('Type'), typeName(s)], [tr('Size'), sizeBeside(s)], [tr('Base'), BASES[s.base]], ...(hasSheen(s) ? [[tr('Sheen'), sheenName(s)]] : [])] : [[tr('Kind'), isBolts(s) ? tr('Bolts|button') : kindName(s)]]), // prettier-ignore
          ...(hasHead(s) ? [[tr('Head'), headName(s)], [tr('Drive'), driveName(s)]] : []), // prettier-ignore
          ...(isGuest() ? [] : [[tr('Location'), esc(nameShown(s.loc))]]),
          [tr('Quantity'), amountText(s)],
          ...(s.k === 'box' ? [[tr('In one box'), perBox(s) ? piecesText(perBox(s)) : '']] : []),
          ...(pitchOf(s) ? [[tr('Thread pitch'), mmText(pitchOf(s))]] : []),
          ...(inPaint(s) && colourSaid(s)
            ? [[tr('Colour'), s.ral ? colourButton(s.ral, sheenLook(s)) : `${colourDot(s)} ${esc(colourText(s))}`, 1]]
            : []),
          ...(isGuest()
            ? []
            : [
                [tr('Item no.'), esc(s.no)],
                [tr('Added'), added + (edited ? `<small>${tr`Edited ${timeAgo(s.ed)}`}</small>` : '')],
              ]),
          ...(isGuest() ? [] : [[tr('Note'), esc(s.note || ''), 1]]),
          ...(s.eans?.length ? [[tr('Barcode'), s.eans.join('<br>'), 1]] : []),
        ],
        isGuest()
          ? ''
          : s.low
            ? `<div class="tolist two"><p>${icon('cart')}${tr`${wanted(s)} on the shopping list`}</p>${button('buysupply', tr('Change'))}${button('offlist', tr('Take it off'))}</div>`
            : `<div class="tolist">${button('buysupply', tr('Put on the shopping list'), 'cart')}</div>`,
        'near',
      )}
${pics.length ? `<div class="still"><div class="swipe gal">${pics.map((x, i) => `<button data-a="look" data-v="${i}" data-s="${s.id}" aria-label="${tr`Show picture ${i + 1} of ${pics.length} full screen`}"><img src="${esc(x)}" alt=""></button>`).join('')}</div>${pics.length > 1 ? dotsHtml(pics.length) : ''}</div>` : ''}`,
    };
  },
});

// ---- what a tap does

Object.assign(actions, {
  supplymenu(d) {
    const s = supplyById(+d.v);
    openSheet(tr`Options for ${nameHtml(s)}`, `<div class="counting" data-supply="${s.id}">${supplyOptions(s)}</div>`);
    prepareShare('supply', s.id);
  },
  opensupply(d) {
    openedFrom = { v: state.v, top: $('view').scrollTop };
    state.sid = +d.v;
    go('supply');
  },
  supplypics(d) {
    leaveOverlays();
    actions.look({ v: 0, s: d.v });
  },
  offlist(d) {
    leaveOverlays();
    const s = supplyById(+d.v);
    rememberUndo(tr`Off the shopping list: ${supplyName(s)}.`);
    s.low = 0;
    delete s.want;
    s.ed = Date.now();
    render();
  },
  openone(d) {
    leaveOverlays();
    const s = supplyById(+d.v);
    rememberUndo(tr`Opened: ${supplyName(s)}.`);
    s.q--;
    s.o++;
    s.ed = Date.now();
    render();
  },
  emptied(d) {
    leaveOverlays();
    const s = supplyById(+d.v),
      before = supplyTotal(s);
    rememberUndo(tr`Empty: ${supplyName(s)}.`);
    s.o--;
    supplyChanged(s, before);
    render();
    if (before === 1) openRanOut(s, state.undo.data);
  },
  // marked as bought on the shopping list. The stock has to be right, so nothing is added to it without being asked
  gotsupply(d) {
    state.bought = { id: +d.v, q: Math.min(wanted(supplyById(+d.v)) || 1, MOST_SUPPLY - supplyById(+d.v).q || 1) };
    openSheet(tr('How many did you buy?'), '', 'low');
    paintBought();
  },
  boughtq(d) {
    state.bought.q = Math.max(1, Math.min(mostOf('bought.q'), state.bought.q + +d.v));
    paintBought();
  },
  addbought(d) {
    const { id, q } = state.bought,
      s = supplyById(id);
    leaveOverlays();
    rememberUndo(d.v ? tr`Bought: ${q}× ${supplyName(s)}, added to your stock.` : tr`Bought: ${q}× ${supplyName(s)}.`);
    if (d.v) s.q += q;
    s.low = 0;
    s.ed = s.at = Date.now();
    s.n = d.v ? q : 0; // what goes out of the stock again if it was a mistake
    render();
  },
  ungotsupply(d) {
    const s = supplyById(+d.v);
    dropUndo();
    s.q = Math.max(0, s.q - s.n);
    s.low = 1;
    s.ed = Date.now();
    delete s.at;
    delete s.n;
    render();
  },
});
