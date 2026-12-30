// Supplies: hardware, screws and paint. Unlike wood they are only counted, never measured.
//
//   state.supplies  id, k = how it is counted: piece (hinges), box (screws) or bucket (paint, varnish and everything else liquid),
//                   name, q = how many are there, of boxes and buckets the unopened ones, o = how many are open. On the
//                   screen it is always both together, “3 buckets, 1 open”, see supplyTotal() and allOf(),
//                   ml = size of a bucket in millilitres, len and d = length and thickness of screws in millimetres, 0 = not said,
//                   base = water or solvent for paint, missing = not said, ral = its RAL code or clear, missing = not said, see ral.js
//                   loc = place or empty, no = the supplier's product number, pics = keys of its pictures in state.pics, low 1 = on the shopping list, only ever by his own hand; 2 = until 0.62 it
//                   went there by itself when none was left, and leaves when there is some again, on and ed as for pieces, s = still a sample, see presets.js
//                   eans = the barcodes on its packaging, missing = none, see scan.js
//   state.tab       which stock the home screen is about: wood, hardware or paint. It starts on wood whenever the app is opened
//   state.sid       the one whose page is open
//   state.sup       the one being added or edited; amt and unit = its bucket size as typed, len and d as typed too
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
  'u_type',
  'u_ral',
  'u_loc',
  'u_locnew',
  'u_form',
  ...SCAN_SCREENS,
  'u_twin',
  'u_more',
];
const TABS = {
  wood: { name: 'Sheet wood', pic: 'stock' },
  hardware: { name: 'Hardware', pic: 'nut' },
  paint: { name: 'Paint', pic: 'bucket' },
};
const BASES = { water: 'Water-based', solvent: 'Solvent-based' };
const tabNow = () => (Object.hasOwn(TABS, state.tab || '') ? state.tab : 'wood');
const suppliesIn = (tab) => state.supplies.filter((s) => inPaint(s) === (tab === 'paint'));
const supplyById = (id) => state.supplies.find((s) => s.id === id);
const inPaint = (s) => s.k === 'bucket';
const suppliesText = (n) => (n === 1 ? '1 supply' : n + ' supplies');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : word === 'box' ? 'es' : 's'}`;
const volumeText = (ml) => (ml >= 1000 ? plural(ml / 1000, 'litre') : `${ml} ml`);
// as on the box: 4 × 50 mm, the thickness first
const screwText = (s) =>
  s.len && s.d ? `${s.d} × ${s.len} mm` : s.len ? `${s.len} mm long` : s.d ? `${s.d} mm thick` : '';
const screwName = (s) => [s.name, screwText(s)].filter(Boolean).join(' ');
const supplyName = (s) =>
  screwName(s) + (inPaint(s) ? `, ${volumeText(s.ml)}` : '') + (isRal(s.ral) ? `, RAL ${s.ral}` : '');
// a size typed into the name, such as “Screws 4x50”, belongs into the fields for it
function sizeOutOfName(name) {
  const [, rest, d, len] = /^(|.*\s)(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+)(?:\s*mm)?\s*$/i.exec(name) || [];
  if (!len || toNumber(d) > MOST_D || toNumber(len) > MOST_LEN || toNumber(len) <= toNumber(d)) return null;
  return { name: rest.trim() || 'Screws', d: oneDecimal(d), len: toNumber(len) };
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
  if (!n) return 'None left';
  return (
    plural(n, s.k) + (!s.o ? '' : s.o < n ? `, ${s.o} open` : n > 2 ? ', all open' : n > 1 ? ', both open' : ', open')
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
// for the end of the copied shopping list
const suppliesToBuy = (list) =>
  list.map((s) => (wanted(s) ? `${wanted(s)}x  ` : '') + supplyName(s) + (s.no ? `  (${s.no})` : '')).join('\n');

// A sample that is there already keeps its counts and only gets what it lacks: samples had no pictures, types or places up to 0.47
function addSampleSupplies() {
  for (const { pic, place, ...x } of sampleSupplies()) {
    const there = state.supplies.find(
      (y) => isSampleSupply(y) && ['k', 'name', 'ml', 'len', 'd'].every((f) => y[f] === x[f]),
    );
    if (there?.pics.length) continue;
    const s = there || { ...x, id: newId(), on: Date.now() };
    s.loc ||= state.locs[place] || '';
    s.no ||= x.no;
    if (x.base) s.base ??= x.base;
    s.pics = pic ? [addPic(drawSample(pic))] : [];
    s.s = supplyLook(s);
    if (!there) state.supplies.push(s);
  }
}
// This one came with the RAL codes. Two devices that share their stock both add it, so it has the same id on both and stays one
const NEW_SAMPLE = { name: 'Capacryl PU-Satin', id: 1798640000000000 };
function addNewSample({ pic, place, ...x }) {
  if (supplyById(NEW_SAMPLE.id)) return;
  const s = { ...x, id: NEW_SAMPLE.id, on: Date.now(), loc: state.locs[place] || '', pics: [addPic(drawSample(pic))] };
  s.s = supplyLook(s);
  state.supplies.push(s);
}
// up to 0.60 there were no RAL codes: samples nobody has changed get theirs
function addSampleColours() {
  if (!hasSamples()) return;
  for (const x of sampleSupplies().filter((x) => x.ral)) {
    const s = state.supplies.find((y) => isSampleSupply(y) && y.k === x.k && y.name === x.name && y.ml === x.ml);
    if (!s && x.name === NEW_SAMPLE.name) addNewSample(x);
    if (!s || s.ral) continue;
    s.ral = x.ral;
    s.s = supplyLook(s);
  }
}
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
  return (Array.isArray(list) ? list : [])
    .map((s) => ({
      k: ['piece', 'box', 'bucket'].includes(s?.k) ? s.k : '',
      name: text(s?.name).trim(),
      q: count(s?.q),
      o: s?.k === 'piece' ? 0 : count(s?.o),
      ml: s?.k === 'bucket' ? Math.min(MOST_ML, Math.round(toNumber(s.ml))) : 0,
      len: s?.k === 'box' ? Math.min(MOST_LEN, Math.round(toNumber(s.len))) : 0,
      d: s?.k === 'box' ? Math.min(MOST_D, oneDecimal(s.d)) : 0,
      ...(s?.k === 'bucket' && Object.hasOwn(BASES, s.base ?? '') && { base: s.base }),
      ...(s?.k === 'bucket' && readColour(s.ral) && { ral: readColour(s.ral) }),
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
      ...(readEans(s?.eans).length && { eans: readEans(s.eans) }),
      ...(typeof s?.s === 'string' && { s: s.s.slice(0, 1000) }),
    }))
    .filter((s) => s.k && s.name && (s.k !== 'bucket' || s.ml))
    .map((s) => ({ id: newId(), ...s }));
}

function paintBought() {
  const { id, q } = state.bought,
    focused = sheet.contains(document.activeElement) && document.activeElement.id;
  sheet.innerHTML = `<div><h2>How many did you buy?</h2><p>${nameHtml(supplyById(id))}</p><div class="howmany spread"><button id="asklessq" data-a="boughtq" data-v="-1" aria-label="One fewer"${q < 2 ? ' disabled' : ''}>−</button><output id="askcount">${q}</output><button id="askmoreq" data-a="boughtq" data-v="1" aria-label="One more"${q >= mostOf('bought.q') ? ' disabled' : ''}>+</button></div><button class="main" id="askgo" data-a="addbought" data-v="1">Bought, add ${q} to my stock</button><button id="asknostock" data-a="addbought">Bought, don’t add to stock</button><button class="vh" data-a="shutsheet">Close</button></div>`;
  if (focused) $(focused)?.focus({ preventScroll: true });
}

// ---- the screens

const nameHtml = (s) =>
  esc(screwName(s))
    .replace(/ (?=(mm|cm|ml|l)\b)/g, '\u00a0')
    .replace(/ × /g, '\u00a0×\u00a0'); // no line break inside a size
// beside its picture the round sample of its colour, or that alone and bigger
const supplyPicture = (s) => {
  const pic = state.pics[s.pics[0]];
  return ralDot(s.ral, 1) + (pic ? `<img src="${esc(pic)}" alt="">` : '');
};
// Only to read, like every list: name, how many, and what helps to find it. A tap opens its page, and what changes something without
// opening it is behind the three dots.
const supplyItem = (s, { place = true } = {}) => ({
  name: 1,
  title: nameHtml(s),
  what: amountText(s),
  facts: [
    sideBySide(inPaint(s) && volumeText(s.ml), BASES[s.base]),
    esc(ralText(s.ral)),
    sideBySide(place && s.loc && factHtml('place', esc(s.loc)), isSampleSupply(s) && 'Sample'),
  ],
  extra: s.low ? tagsHtml([wanted(s) ? `${wanted(s)} to buy` : 'To buy'], 'tobuy') : '',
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
  return `<div class="num"><button data-a="step" data-k="${path}" data-v="-1" id="less" aria-label="One fewer"${n ? '' : ' disabled'}>−1</button><div class="tally"><span>In stock</span><output id="n-${path}" data-in="${path}">${n}</output><span>${unit}</span></div><button data-a="step" data-k="${path}" data-v="1" id="plus" aria-label="One more"${n < MOST_SUPPLY ? '' : ' disabled'}>+1</button></div>`;
};
const openText = (s) => `Open a new ${s.k}`;
const emptyText = (s) => `${s.o > 1 ? 'An' : 'The'} open ${s.k} is empty`;
const picturesIn = (s) => s.pics.map((k) => state.pics[k]).filter(Boolean);
const optionHtml = (s, go, i, t, small) =>
  `<li><button data-a="${go}" data-v="${s.id}" id="u-${go}">${icon(i)}<span>${t}${small ? `<small>${small}</small>` : ''}</span></button></li>`;
// the same in both menus. On its page the shopping list has a button of its own as well
const buyOptions = (s) =>
  optionHtml(
    s,
    'buysupply',
    'cart',
    'Buy more',
    wanted(s) ? `${wanted(s)} on the shopping list` : s.low ? 'On the shopping list' : '',
  ) + (s.low ? optionHtml(s, 'offlist', 'clear', 'Take it off the shopping list') : '');
// The options in a list: counting on top, as that is what he comes for, and it stays open for it. Anything else closes it.
const supplyOptions = (s) =>
  `<p class="about"><b>${nameHtml(s)}</b> ${amountText(s)}</p>
${supplyCounter(s)}
<ul>${s.k !== 'piece' && s.q ? optionHtml(s, 'openone', s.k === 'bucket' ? 'bucket' : 'stock', openText(s)) : ''}${s.o ? optionHtml(s, 'emptied', 'clear', emptyText(s)) : ''}${buyOptions(s)}${picturesIn(s).length ? optionHtml(s, 'supplypics', 'camera', picturesIn(s).length > 1 ? `Show ${picturesIn(s).length} pictures` : 'Show the picture') : ''}${optionHtml(s, 'editsupply', 'edit', 'Edit')}${optionHtml(s, 'sharesupply', 'share', 'Share')}</ul>`;
// after a count, by render(): the numbers in it are out of date
const refreshSupplyOptions = () => {
  const box = sheet.open && sheet.querySelector('[data-supply]'),
    s = box && supplyById(+box.dataset.supply);
  if (s) box.innerHTML = supplyOptions(s);
};

Object.assign(screens, {
  // The page of one: all that is known on one card, as it is short, with the pictures below. What to buy is on the card, what is in
  // stock at the bottom, where a piece has its switch: see docs/buttons.md
  supply() {
    const s = supplyById(state.sid),
      pics = picturesIn(s),
      [[, added], edited] = datesOf(s),
      button = (a, t, i = '') =>
        `<button id="u-${a}" class="quiet withicon" data-a="${a}" data-v="${s.id}">${i && icon(i)}<span>${t}</span></button>`,
      toOpen = s.k !== 'piece' && s.q,
      both = toOpen && s.o;
    return {
      h: `${summaryCard(
        `<h1 class="dim name">${nameHtml(s)}</h1><button id="pieceopts" data-a="supplymore" data-v="${s.id}"><span class="vh">Options</span>${icon('menu')}</button>`,
        [
          ...(inPaint(s) ? [['Type', BASES[s.base]], ['Size', volumeText(s.ml)]] : []), // prettier-ignore
          ['Location', esc(s.loc)],
          ['Quantity', amountText(s)],
          ...(inPaint(s) && s.ral ? [['Colour', colourButton(s.ral), 1]] : []),
          ['Item no.', esc(s.no)],
          ['Added', added + (edited ? `<small>Edited ${timeAgo(s.ed)}</small>` : '')],
          ...(s.eans?.length ? [['Barcode', s.eans.join('<br>'), 1]] : []),
        ],
        s.low
          ? `<div class="tolist two"><p>${icon('cart')}${wanted(s)} on the shopping list</p>${button('buysupply', 'Change')}${button('offlist', 'Take it off')}</div>`
          : `<div class="tolist">${button('buysupply', 'Put on the shopping list', 'cart')}</div>`,
      )}
${pics.length ? `<div class="still"><div class="swipe gal">${pics.map((x, i) => `<button data-a="look" data-v="${i}" data-s="${s.id}" aria-label="Show picture ${i + 1} of ${pics.length} full screen"><img src="${esc(x)}" alt=""></button>`).join('')}</div>${pics.length > 1 ? dotsHtml(pics.length) : ''}</div>` : ''}
<div class="links still">${editLink('editsupply', s.id)}</div>`,
      b: `${supplyCounter(s)}${toOpen || s.o ? `<div class="opened${both ? ' two' : ''}">${toOpen ? button('openone', both ? 'Open another' : openText(s)) : ''}${s.o ? button('emptied', both ? `${s.o > 1 ? 'An' : 'The'} open one is empty` : emptyText(s)) : ''}</div>` : ''}`,
    };
  },
});

// ---- what a tap does

Object.assign(actions, {
  supplymenu(d) {
    const s = supplyById(+d.v);
    openSheet(`Options for ${nameHtml(s)}`, `<div class="counting" data-supply="${s.id}">${supplyOptions(s)}</div>`);
    prepareShare('supply', s.id);
  },
  opensupply(d) {
    openedFrom = { v: state.v, top: $('view').scrollTop };
    state.sid = +d.v;
    go('supply');
  },
  // the three dots on its page: what isn't on the page itself
  supplymore(d) {
    const s = supplyById(+d.v);
    openSheet(`Options for ${nameHtml(s)}`, `<ul>${buyOptions(s)}${optionHtml(s, 'editsupply', 'edit', 'Edit')}${optionHtml(s, 'sharesupply', 'share', 'Share')}${optionHtml(s, 'dropsupply', 'clear', 'Remove from the list')}</ul>`); // prettier-ignore
    prepareShare('supply', s.id);
  },
  supplypics(d) {
    leaveOverlays();
    actions.look({ v: 0, s: d.v });
  },
  offlist(d) {
    leaveOverlays();
    const s = supplyById(+d.v);
    rememberUndo(`Off the shopping list: ${supplyName(s)}.`);
    s.low = 0;
    delete s.want;
    s.ed = Date.now();
    render();
  },
  openone(d) {
    leaveOverlays();
    const s = supplyById(+d.v);
    rememberUndo(`Opened: ${supplyName(s)}.`);
    s.q--;
    s.o++;
    s.ed = Date.now();
    render();
  },
  emptied(d) {
    leaveOverlays();
    const s = supplyById(+d.v),
      before = supplyTotal(s);
    rememberUndo(`Empty: ${supplyName(s)}.`);
    s.o--;
    supplyChanged(s, before);
    render();
    if (before === 1) openRanOut(s, state.undo.data);
  },
  // marked as bought on the shopping list. The stock has to be right, so nothing is added to it without being asked
  gotsupply(d) {
    state.bought = { id: +d.v, q: Math.min(wanted(supplyById(+d.v)) || 1, MOST_SUPPLY - supplyById(+d.v).q || 1) };
    openSheet('How many did you buy?', '', 'low');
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
    rememberUndo(`Bought: ${q}× ${supplyName(s)}${d.v ? ', added to your stock' : ''}.`);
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
