// Supplies: hardware, screws and paint. Unlike wood they are only counted, never measured.
//
//   state.supplies  id, k = how it is counted: piece (hinges), box (screws) or bucket (paint, varnish and everything else liquid),
//                   name, q = how many are there, of boxes and buckets the unopened ones, o = how many are opened,
//                   ml = size of a bucket in millilitres, len and d = length and thickness of screws in millimetres, 0 = not said,
//                   base = water or solvent for paint, missing = not said,
//                   loc = place or empty, no = the supplier's product number, pics = keys of its pictures in state.pics, low 1 = running low, so it is on the shopping list; 2 = the same, but set by
//                   itself because none was left, on and ed as for pieces, s = still a sample, see presets.js
//   state.tab       which stock the home screen is about: wood, hardware or paint. It starts on wood whenever the app is opened
//   state.sid       the one whose page is open
//   state.sup       the one being added or edited; amt and unit = its bucket size as typed, len and d as typed too
//                   at, n = when it was ticked off on the shopping list and how many were bought, see extras.js
//   state.bought    while the shopping list asks how many were bought: id, q
//
// Whether a box is nearly empty is not kept: new or opened is all that anyone keeps up to date.

const SUPPLY_SCREENS = ['supplies', 'supply', 'u_filter', 'u_form'];
const MOST_ML = 1e6;
const MOST_LEN = 2000;
const MOST_D = 30;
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
const supplyTotal = (s) => s.q + s.o;
const suppliesText = (n) => (n === 1 ? '1 supply' : n + ' supplies');
const oneDecimal = (x) => Math.round(toNumber(x) * 10) / 10;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : word === 'box' ? 'es' : 's'}`;
const volumeText = (ml) => (ml >= 1000 ? plural(ml / 1000, 'litre') : `${ml} ml`);
// as on the box: 4 × 50 mm, the thickness first
const screwText = (s) =>
  s.len && s.d ? `${s.d} × ${s.len} mm` : s.len ? `${s.len} mm long` : s.d ? `${s.d} mm thick` : '';
const screwName = (s) => [s.name, screwText(s)].filter(Boolean).join(' ');
const supplyName = (s) => screwName(s) + (inPaint(s) ? `, ${volumeText(s.ml)}` : '');
// a size typed into the name, such as “Screws 4x50”, belongs into the fields for it
function sizeOutOfName(name) {
  const [, rest, d, len] = /^(|.*\s)(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+)(?:\s*mm)?\s*$/i.exec(name) || [];
  if (!len || toNumber(d) > MOST_D || toNumber(len) > MOST_LEN || toNumber(len) <= toNumber(d)) return null;
  return { name: rest.trim() || 'Screws', d: oneDecimal(d), len: toNumber(len) };
}
// what is there, in words: “5 buckets, 1 opened”. The opened ones are among them
const amountText = (s) => {
  const n = supplyTotal(s);
  if (!n) return 'None left';
  return plural(n, s.k) + (!s.o ? '' : s.o < n ? `, ${s.o} opened` : n > 1 ? ', all opened' : ', opened');
};
const lowSupplies = () => state.supplies.filter((s) => s.low).sort(bySupplyName);
const bySupplyName = (a, b) => a.name.localeCompare(b.name) || a.ml - b.ml || a.len - b.len || a.d - b.d || a.id - b.id;
// The last one gone puts it on the shopping list, and a new one takes it off again, unless he marked it himself
const supplyChanged = (s, before) => {
  s.ed = Date.now();
  if (!supplyTotal(s) && !s.low) s.low = 2;
  else if (!before && supplyTotal(s) && s.low === 2) s.low = 0;
};
// for the end of the copied shopping list
const suppliesToBuy = (list) => list.map((s) => supplyName(s) + (s.no ? `  (${s.no})` : '')).join('\n');

// what came later is only added where there is some, so the samples on a phone are still recognised
const supplyLook = (s) =>
  JSON.stringify([
    ...[s.k, s.name, s.ml, s.loc, s.no, s.pics[0] || ''],
    ...(s.len || s.d || s.pics[1] ? [s.len, s.d, s.pics.slice(1)] : []),
    ...(s.base ? [s.base] : []),
  ]);
const isSampleSupply = (s) => !!s.s && s.s === supplyLook(s);
function addSampleSupplies() {
  for (const x of sampleSupplies()) {
    const s = { ...x, id: newId(), on: Date.now() };
    s.s = supplyLook(s);
    if (!state.supplies.some((y) => y.s === s.s && isSampleSupply(y))) state.supplies.push(s);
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
      loc: locs.includes(s?.loc) ? s.loc : '',
      no: text(s?.no).slice(0, 40),
      pics: [...new Set(Array.isArray(s?.pics) ? s.pics : [s?.pic])]
        .filter((k) => typeof k === 'string' && Object.hasOwn(photos, k))
        .slice(0, MAXPICS),
      low: [1, 2].includes(s?.low) ? s.low : 0,
      ...(toNumber(s?.on) > 0 && { on: toNumber(s.on) }),
      ...(toNumber(s?.ed) > 0 && { ed: toNumber(s.ed) }),
      ...(toNumber(s?.at) > 0 && { at: toNumber(s.at), n: count(s.n) }),
      ...(typeof s?.s === 'string' && { s: s.s.slice(0, 1000) }),
    }))
    .filter((s) => s.k && s.name && (s.k !== 'bucket' || s.ml))
    .map((s) => ({ id: newId(), ...s }));
}

function paintBought() {
  const { id, q } = state.bought,
    focused = sheet.contains(document.activeElement) && document.activeElement.id;
  sheet.innerHTML = `<div><h2>How many did you buy?</h2><p>${nameHtml(supplyById(id))}</p><div class="howmany spread"><button id="asklessq" data-a="boughtq" data-v="-1" aria-label="One fewer"${q < 2 ? ' disabled' : ''}>−</button><output id="askcount">${q}</output><button id="askmoreq" data-a="boughtq" data-v="1" aria-label="One more"${q >= mostOf('bought.q') ? ' disabled' : ''}>+</button></div><button class="main" id="askgo" data-a="addbought">Tick off</button><button class="vh" data-a="shutsheet">Close</button></div>`;
  if (focused) $(focused)?.focus({ preventScroll: true });
}

// ---- the screens

const nameHtml = (s) =>
  esc(screwName(s))
    .replace(/ (?=(mm|cm|ml|l)\b)/g, '\u00a0')
    .replace(/ × /g, '\u00a0×\u00a0'); // no line break inside a size
// Only to read, like every list: name, how many, and what helps to find it. A tap opens its page, and what changes something without
// opening it is behind the three dots.
const supplyRow = (s, { place = true } = {}) => {
  const pic = state.pics[s.pics[0]];
  return listItem({
    id: `supply-${s.id}`,
    kind: 'supply',
    open: ['opensupply', s.id],
    name: 1,
    title: nameHtml(s),
    what: amountText(s) + (s.low ? ` <span class="tag tobuy">${supplyTotal(s) ? 'Running low' : 'To buy'}</span>` : ''),
    facts: [
      inPaint(s) && volumeText(s.ml),
      BASES[s.base],
      place && s.loc && factHtml('place', esc(s.loc)),
      isSampleSupply(s) && 'Sample',
    ],
    pic: pic && `<img src="${esc(pic)}" alt="">`,
    dots: dotsButton('supplymenu', s.id, nameHtml(s), { id: `more-${s.id}` }),
  });
};
// how many are there, boxes and buckets only the new ones, between −1 and +1
const supplyCounter = (s) => {
  const path = `supply-${s.id}.q`;
  return `<div class="num"><button data-a="step" data-k="${path}" data-v="-1" id="less" aria-label="One fewer"${s.q ? '' : ' disabled'}>−1</button><div class="tally"><output id="n-${path}" data-in="${path}">${s.q}</output><span>${s.k === 'piece' ? (s.q === 1 ? 'piece' : 'pieces') : 'new'}</span></div><button data-a="step" data-k="${path}" data-v="1" id="plus" aria-label="One more"${s.q < MOST_SUPPLY ? '' : ' disabled'}>+1</button></div>`;
};
const openText = (s) => `Open a new ${s.k}`;
const emptyText = (s) => `${s.o > 1 ? 'An' : 'The'} opened ${s.k} is empty`;
const picturesIn = (s) => s.pics.map((k) => state.pics[k]).filter(Boolean);
const optionHtml = (s, go, i, t, small) =>
  `<li><button data-a="${go}" data-v="${s.id}" id="u-${go}">${icon(i)}<span>${t}${small ? `<small>${small}</small>` : ''}</span></button></li>`;
// The options in a list: counting on top, as that is what he comes for, and it stays open for it. Anything else closes it.
const supplyOptions = (s) =>
  `<p class="about"><b>${nameHtml(s)}</b> ${amountText(s)}</p>
${supplyCounter(s)}
<ul>${s.k !== 'piece' && s.q ? optionHtml(s, 'openone', s.k === 'bucket' ? 'bucket' : 'stock', openText(s)) : ''}${s.o ? optionHtml(s, 'emptied', 'clear', emptyText(s)) : ''}${
    s.low
      ? optionHtml(s, 'low', 'list', 'Not running low', 'Takes it off the shopping list')
      : optionHtml(s, 'low', 'list', 'Running low', 'Puts it on the shopping list')
  }${picturesIn(s).length ? optionHtml(s, 'supplypics', 'camera', picturesIn(s).length > 1 ? `Show ${picturesIn(s).length} pictures` : 'Show the picture') : ''}${optionHtml(s, 'editsupply', 'edit', 'Edit')}</ul>`;
// after a count, by render(): the numbers in it are out of date
const refreshSupplyOptions = () => {
  const box = sheet.open && sheet.querySelector('[data-supply]'),
    s = box && supplyById(+box.dataset.supply);
  if (s) box.innerHTML = supplyOptions(s);
};
const supplyField = (k, label, value, go, more = '') =>
  `<label class="lab">${label}<input type="text" autocomplete="off" maxlength="${k === 'no' ? 40 : 60}" enterkeyhint="next" id="n-sup.${k}" data-in="sup.${k}" data-go="${go}" value="${esc(value ?? '')}"${more}></label>`;
const twoWays = (label, action, now, choices) =>
  `<div class="seg" role="group" aria-label="${label}">${choices.map(([v, t]) => `<button id="is-${v}" data-a="${action}" data-v="${v}" class="${v === now ? 'on' : ''}" aria-pressed="${v === now}">${t}</button>`).join('')}</div>`;

Object.assign(screens, {
  // The page of one: built like the page of a piece. What changes how many there are is at the bottom, where a piece has its switch.
  supply() {
    const s = supplyById(state.sid),
      pics = picturesIn(s),
      row = (a, t, i) => `<button id="u-${a}" data-a="${a}" data-v="${s.id}"><span>${t}</span>${icon(i)}</button>`;
    return {
      h: `${summaryCard(
        `<h1 class="dim name">${nameHtml(s)}</h1><button id="pieceopts" data-a="supplymore" data-v="${s.id}"><span class="vh">Options</span>${icon('menu')}</button>`,
        [
          ...(inPaint(s) ? [['Type', BASES[s.base]], ['Size', volumeText(s.ml)]] : []), // prettier-ignore
          ['Location', esc(s.loc)],
          ['Quantity', amountText(s)],
        ],
      )}
${pics.length ? `<div class="still"><div class="swipe gal">${pics.map((x, i) => `<button data-a="look" data-v="${i}" data-s="${s.id}" aria-label="Show picture ${i + 1} of ${pics.length} full screen"><img src="${esc(x)}" alt=""></button>`).join('')}</div>${pics.length > 1 ? dotsHtml(pics.length) : ''}</div>` : ''}
<div class="check still">${s.k !== 'piece' && s.q ? row('openone', openText(s), s.k === 'bucket' ? 'bucket' : 'stock') : ''}${s.o ? row('emptied', emptyText(s), 'clear') : ''}<button id="u-low" data-a="low" data-v="${s.id}" role="switch" aria-checked="${!!s.low}"><span>Running low</span><i class="switch"></i></button></div>
${detailsCard([['Item no.', esc(s.no)], ...datesOf(s)], editLink('editsupply', s.id))}`,
      b: supplyCounter(s),
    };
  },
  u_form() {
    const s = state.sup,
      pics = s.pics.filter((k) => state.pics[k]),
      packed = s.k !== 'piece',
      paint = inPaint(s);
    return {
      h: `<h1 class="vh">${s.id ? (paint ? 'Edit paint' : 'Edit hardware') : paint ? 'Add paint' : 'Add hardware'}</h1>${
        paint
          ? ''
          : twoWays('Count', 'countby', s.k, [
              ['piece', 'Single pieces'],
              ['box', 'Boxes of screws'],
            ])
      }<div class="partin details">${supplyField('name', 'Name', s.name, paint ? 'toamount' : packed ? 'tolength' : 'typed')}${
        paint
          ? `<div class="volume">${supplyField('amt', 'Bucket size', s.amt, 'typed', ' inputmode="decimal"')}${twoWays('Unit', 'unit', s.unit, [['l', 'Litres'], ['ml', 'ml']])}</div>${twoWays('Type', 'base', s.base, Object.entries(BASES))}` // prettier-ignore
          : packed
            ? `<div class="col2">${supplyField('len', 'Length in mm', s.len, 'tothickness', ' inputmode="decimal"')}${supplyField('d', 'Thickness in mm', s.d, 'typed', ' inputmode="decimal"')}</div>` // prettier-ignore
            : ''
      }</div><section class="field"><h2>Pictures (optional)</h2>${
        pics.length
          ? `<div class="col2 pics">${pics.map((k, i) => `<div><button data-a="look" data-v="${i}" aria-label="Show picture ${i + 1} full screen"><img src="${esc(state.pics[k])}" alt=""></button><button data-a="nosupplypicture" data-v="${i}" aria-label="Remove picture ${i + 1}">Remove</button></div>`).join('')}</div>` // prettier-ignore
          : ''
      }${
        pics.length < MAXPICS
          ? `<div class="col2"><label class="pick">${icon('camera')}Photo<input type="file" accept="image/*" capture="environment" id="camera"></label><label class="pick">Gallery<input type="file" accept="image/*" multiple id="gallery"></label></div>` // prettier-ignore
          : ''
      }</section><section class="field"><h2>${packed ? 'New' : 'How many'}</h2>${countInput('sup.q', s.q, 'typed')}</section>${
        packed ? `<section class="field"><h2>Opened</h2>${countInput('sup.o', s.o, 'typed')}</section>` : ''
      }<section class="field"><h2>Location (optional)</h2><div class="col1">${state.locs
        .map((l) => placeButton('supplyloc', l, s.loc === l ? 'on' : ''))
        .join(
          '',
        )}</div></section><div class="partin details">${supplyField('no', 'Product number (optional)', s.no, 'typed')}</div>${s.id ? `<div class="links">${actionButton('dropsupply', s.id, 'Remove from the list', 'link')}</div>` : ''}`,
      b: '<button class="main" id="next" data-a="savesupply">Save</button>',
    };
  },
});

// ---- what a tap does

Object.assign(actions, {
  supplymenu(d) {
    const s = supplyById(+d.v);
    openSheet(`Options for ${nameHtml(s)}`, `<div class="counting" data-supply="${s.id}">${supplyOptions(s)}</div>`);
  },
  opensupply(d) {
    openedFrom = { v: state.v, top: $('view').scrollTop };
    state.sid = +d.v;
    go('supply');
  },
  // the three dots on its page: what isn't on the page itself
  supplymore(d) {
    const s = supplyById(+d.v);
    openSheet(`Options for ${nameHtml(s)}`, `<ul>${optionHtml(s, 'editsupply', 'edit', 'Edit')}${optionHtml(s, 'dropsupply', 'clear', 'Remove from the list')}</ul>`); // prettier-ignore
  },
  supplypics(d) {
    leaveOverlays();
    actions.look({ v: 0, s: d.v });
  },
  startsupply() {
    state.undo = null;
    state.hist = [];
    state.flow = 'supplies';
    actions.newsupply();
  },
  newsupply() {
    const paint = state.tab === 'paint';
    state.sup = { id: 0, k: paint ? 'bucket' : 'piece', name: '', q: 1, o: 0, amt: '', unit: 'l', len: '', d: '', loc: '', no: '', pics: [] }; // prettier-ignore
    go('u_form');
    if (paint) $('n-sup.name').focus(); // hardware first asks what it is, and the keyboard would hide that
  },
  editsupply(d) {
    leaveOverlays();
    const s = supplyById(+d.v),
      { id, k, name, q, o, ml, len, d: thick, base = '', loc, no, pics } = s,
      unit = ml && ml < 1000 ? 'ml' : 'l';
    state.sup = { id, k, name, q, o, amt: ml ? String(unit === 'l' ? ml / 1000 : ml) : '', unit, len: len || '', d: thick || '', base, loc, no, pics: [...pics] }; // prettier-ignore
    if (k === 'box' && !len && !thick) Object.assign(state.sup, sizeOutOfName(name));
    go('u_form');
  },
  toamount() {
    $('n-sup.amt').focus();
  },
  tolength() {
    $('n-sup.len').focus();
  },
  tothickness() {
    $('n-sup.d').focus();
  },
  unit(d) {
    state.sup.unit = d.v;
    render();
  },
  // both are optional, so a second tap takes it back
  base(d) {
    state.sup.base = state.sup.base === d.v ? '' : d.v;
    render();
  },
  countby(d) {
    const s = state.sup;
    s.k = d.v;
    const unnamed = !s.id && ['', 'Screws'].includes(s.name.trim());
    if (unnamed) s.name = d.v === 'box' ? 'Screws' : '';
    render();
    if (unnamed && d.v === 'box') $('n-sup.len').focus();
  },
  supplyloc(d) {
    state.sup.loc = state.sup.loc === d.v ? '' : d.v;
    render();
  },
  nosupplypicture(d) {
    state.sup.pics.splice(+d.v, 1);
    render();
  },
  savesupply() {
    const x = state.sup;
    if (x.k === 'box' && !toNumber(x.len) && !toNumber(x.d)) Object.assign(x, sizeOutOfName(x.name));
    const name = x.name.trim(),
      paint = inPaint(x),
      len = x.k === 'box' ? Math.round(toNumber(x.len)) : 0,
      thick = x.k === 'box' ? oneDecimal(x.d) : 0,
      ml = paint ? Math.round(toNumber(x.amt) * (x.unit === 'l' ? 1000 : 1)) : 0;
    if (!name) return $('n-sup.name').focus();
    if (paint && !ml) return $('n-sup.amt').focus();
    if (ml > MOST_ML) return showError('1000 litres is the most.');
    if (len > MOST_LEN) return showError('2000 mm is the longest.');
    if (thick > MOST_D) return showError('30 mm is the thickest. Are length and thickness mixed up?');
    if (len && thick >= len) return showError('Are length and thickness mixed up?');
    const kept = {
      k: x.k,
      name,
      q: pieceCount(x.q, MOST_SUPPLY, 0),
      o: x.k === 'piece' ? 0 : pieceCount(x.o, MOST_SUPPLY, 0),
      ml,
      len,
      d: thick,
      ...(paint && x.base && { base: x.base }),
      loc: x.loc,
      no: x.no.trim(),
      pics: x.pics,
    };
    if (
      state.supplies.some(
        (s) =>
          s.id !== x.id &&
          s.name.toLowerCase() === name.toLowerCase() &&
          ['k', 'ml', 'len', 'd', 'base'].every((k) => (s[k] || '') === (kept[k] || '')),
      )
    )
      // prettier-ignore
      return showError('That is already on the list.');
    dropUndo();
    let s = supplyById(x.id);
    const before = s ? supplyTotal(s) : 0;
    if (s) {
      delete s.base;
      Object.assign(s, kept);
    } else state.supplies.push((s = { id: newId(), ...kept, low: 0, on: Date.now() }));
    supplyChanged(s, before);
    state.sup = null;
    state.tab = paint ? 'paint' : 'hardware';
    if (x.id && state.hist.at(-1) === 'supply') return actions.back();
    state.hist = ['home'];
    if (!suitsSupplyFilter(supplyFilter())(s)) Object.assign(supplyFilter(), blankSupplyFilter());
    go('supplies', 1);
    $('supply-' + s.id).scrollIntoView({ block: 'center' });
  },
  dropsupply(d) {
    leaveOverlays();
    const s = supplyById(+d.v);
    rememberUndo(`Removed ${s.name}.`);
    state.supplies = state.supplies.filter((x) => x !== s);
    state.sup = null;
    state.hist = ['home'];
    go('supplies', 1);
  },
  low(d) {
    leaveOverlays();
    const s = supplyById(+d.v);
    dropUndo();
    s.low = s.low ? 0 : 1;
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
    rememberUndo(`Empty: ${supplyName(s)}.${before === 1 ? ' It is on the shopping list.' : ''}`);
    s.o--;
    supplyChanged(s, before);
    render();
  },
  // ticked off on the shopping list: how many there are now is worth a question, as the stock goes by it
  gotsupply(d) {
    state.bought = { id: +d.v, q: 1 };
    sheet.dataset.kind = 'ask';
    openSheet('How many did you buy?', '');
    placeAsk();
    paintBought();
  },
  boughtq(d) {
    state.bought.q = Math.max(1, Math.min(mostOf('bought.q'), state.bought.q + +d.v));
    paintBought();
  },
  addbought() {
    const { id, q } = state.bought,
      s = supplyById(id);
    leaveOverlays();
    dropUndo();
    s.q += q;
    s.low = 0;
    s.ed = s.at = Date.now();
    s.n = q;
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
