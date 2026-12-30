// Supplies: hardware, screws and paint. Unlike wood they are only counted, never measured.
//
//   state.supplies  id, k = how it is counted: piece (hinges), box (screws) or bucket (paint, varnish and everything else liquid),
//                   name, q = how many are there, of boxes and buckets the unopened ones, o = how many are opened,
//                   ml = size of a bucket in millilitres, loc = place or empty, no = the supplier's product number,
//                   pic = key of its picture in state.pics, low 1 = running low, so it is on the shopping list; 2 = the same, but set by
//                   itself because none was left, on and ed as for pieces, s = still a sample, see presets.js
//   state.tab       which stock the home screen is about: wood, hardware or paint. It starts on wood whenever the app is opened
//   state.sup       the one being added or edited; amt and unit = its bucket size as typed
//   state.bought    after "Got it" on the shopping list, while it asks how many: id, q
//
// Whether a box is nearly empty is not kept: new or opened is all that anyone keeps up to date.

const SUPPLY_SCREENS = ['supplies', 'u_form', 'u_got'];
const MOST_ML = 1e6;
const TABS = {
  wood: { name: 'Sheet wood', pic: 'stock' },
  hardware: { name: 'Hardware', pic: 'nut' },
  paint: { name: 'Paint', pic: 'bucket' },
};
const tabNow = () => (Object.hasOwn(TABS, state.tab || '') ? state.tab : 'wood');
const suppliesIn = (tab) => state.supplies.filter((s) => inPaint(s) === (tab === 'paint'));
const supplyById = (id) => state.supplies.find((s) => s.id === id);
const inPaint = (s) => s.k === 'bucket';
const supplyTotal = (s) => s.q + s.o;
const suppliesText = (n) => (n === 1 ? '1 supply' : n + ' supplies');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : word === 'box' ? 'es' : 's'}`;
const volumeText = (ml) => (ml >= 1000 ? plural(ml / 1000, 'litre') : `${ml} ml`);
const supplyName = (s) => s.name + (inPaint(s) ? `, ${volumeText(s.ml)}` : '');
const leftText = (s) =>
  !supplyTotal(s)
    ? 'None left'
    : s.k === 'piece'
      ? `${plural(s.q, 'piece')} left`
      : [s.q && `${s.q} new`, s.o && `${s.o} opened`].filter(Boolean).join(', ');
const lowSupplies = () => state.supplies.filter((s) => s.low).sort(bySupplyName);
const bySupplyName = (a, b) => a.name.localeCompare(b.name) || a.ml - b.ml || a.id - b.id;
// The last one gone puts it on the shopping list, and a new one takes it off again, unless he marked it himself
const supplyChanged = (s, before) => {
  s.ed = Date.now();
  if (!supplyTotal(s) && !s.low) s.low = 2;
  else if (!before && supplyTotal(s) && s.low === 2) s.low = 0;
};
// for the end of the copied shopping list
const suppliesToBuy = (list) => list.map((s) => supplyName(s) + (s.no ? `  (${s.no})` : '')).join('\n');

const supplyLook = (s) => JSON.stringify([s.k, s.name, s.ml, s.loc, s.no, s.pic]);
const isSampleSupply = (s) => !!s.s && s.s === supplyLook(s);
function addSampleSupplies() {
  for (const x of sampleSupplies()) {
    const s = { ...x, id: nextSupplyId(), on: Date.now() };
    s.s = supplyLook(s);
    if (!state.supplies.some((y) => y.s === s.s && isSampleSupply(y))) state.supplies.push(s);
  }
}
const nextSupplyId = () => Math.max(0, ...state.supplies.map((s) => s.id)) + 1;
// from a backup file: only what the app knows
function readSupplies(list, pics, locs) {
  const count = (x) => Math.min(MOST_SUPPLY, Math.floor(toNumber(x))),
    text = (x) => String(x ?? '').slice(0, 80);
  return (Array.isArray(list) ? list : [])
    .map((s) => ({
      k: ['piece', 'box', 'bucket'].includes(s?.k) ? s.k : '',
      name: text(s?.name).trim(),
      q: count(s?.q),
      o: s?.k === 'piece' ? 0 : count(s?.o),
      ml: s?.k === 'bucket' ? Math.min(MOST_ML, Math.round(toNumber(s.ml))) : 0,
      loc: locs.includes(s?.loc) ? s.loc : '',
      no: text(s?.no).slice(0, 40),
      pic: typeof s?.pic === 'string' && Object.hasOwn(pics, s.pic) ? s.pic : '',
      low: [1, 2].includes(s?.low) ? s.low : 0,
      ...(toNumber(s?.on) > 0 && { on: toNumber(s.on) }),
      ...(toNumber(s?.ed) > 0 && { ed: toNumber(s.ed) }),
      ...(typeof s?.s === 'string' && { s: s.s.slice(0, 1000) }),
    }))
    .filter((s) => s.k && s.name && (s.k !== 'bucket' || s.ml))
    .map((s, i) => ({ id: i + 1, ...s }));
}

// ---- the screens

// The number itself is no field here: typing is for the form, and the list stays free of the keyboard
const nameHtml = (s) => esc(s.name).replace(/ (?=(mm|cm|ml|l)\b)/g, '\u00a0'); // no line break before a unit
const supplyRow = (s) => {
  const packed = s.k !== 'piece',
    facts = [
      isSampleSupply(s) && 'Sample',
      inPaint(s) && volumeText(s.ml),
      s.k === 'box' && 'Boxes',
      esc(s.loc),
    ].filter(Boolean),
    path = `supply-${s.id}.q`,
    name = nameHtml(s);
  return `<li class="supply" id="supply-${s.id}"><div class="what"><button class="open" id="b-editsupply-${s.id}" data-a="editsupply" data-v="${s.id}" aria-label="Edit ${name}">${
    state.pics[s.pic] ? `<img src="${esc(state.pics[s.pic])}" alt="">` : ''
  }<span><b>${name}</b><small>${facts.join('<br>')}</small></span></button><button class="lowmark${s.low ? ' on' : ''}" id="b-low-${s.id}" data-a="low" data-v="${s.id}" aria-pressed="${!!s.low}">Running low</button></div>
<div class="num"><button data-a="step" data-k="${path}" data-v="-1" id="less-${s.id}" aria-label="One fewer, ${name}"${s.q ? '' : ' disabled'}>−1</button><div class="tally"><output id="n-${path}" data-in="${path}">${s.q}</output><span>${packed ? 'new' : s.q === 1 ? 'piece' : 'pieces'}</span></div><button data-a="step" data-k="${path}" data-v="1" id="more-${s.id}" aria-label="One more, ${name}"${s.q < MOST_SUPPLY ? '' : ' disabled'}>+1</button></div>${
    packed && supplyTotal(s)
      ? `<div class="opened"><span>${s.o ? `${s.o} opened` : ''}</span>${s.o ? `<button class="quiet" id="b-emptied-${s.id}" data-a="emptied" data-v="${s.id}">Empty</button>` : ''}${s.q ? `<button class="quiet" id="b-openone-${s.id}" data-a="openone" data-v="${s.id}">Open one</button>` : ''}</div>`
      : ''
  }</li>`;
};
const supplyField = (k, label, value, go, more = '') =>
  `<label class="lab">${label}<input type="text" autocomplete="off" maxlength="${k === 'no' ? 40 : 60}" enterkeyhint="next" id="n-sup.${k}" data-in="sup.${k}" data-go="${go}" value="${esc(value ?? '')}"${more}></label>`;
const twoWays = (label, action, now, choices) =>
  `<div class="seg" role="group" aria-label="${label}">${choices.map(([v, t]) => `<button id="is-${v}" data-a="${action}" data-v="${v}" class="${v === now ? 'on' : ''}" aria-pressed="${v === now}">${t}</button>`).join('')}</div>`;

Object.assign(screens, {
  supplies() {
    const paint = state.tab === 'paint',
      list = suppliesIn(state.tab).sort(bySupplyName),
      buy = toBuyCount();
    return {
      h: `<h1 class="vh">${paint ? 'My paint' : 'My hardware'}</h1>${buy ? shopButton(0, buy) : ''}${
        list.length
          ? `<ul class="rows supplies">${list.map(supplyRow).join('')}</ul>`
          : `<h2>${paint ? 'No paint yet.' : 'No hardware yet.'}</h2>`
      }`,
      b: `<button class="main" id="next" data-a="newsupply">${paint ? 'Add paint' : 'Add hardware'}</button>`,
    };
  },
  u_form() {
    const s = state.sup,
      pic = state.pics[s.pic],
      packed = s.k !== 'piece',
      paint = inPaint(s);
    return {
      h: `<h1>${s.id ? (paint ? 'Edit paint' : 'Edit hardware') : paint ? 'Add paint' : 'Add hardware'}</h1><div class="partin details">${supplyField('name', 'Name', s.name, paint ? 'toamount' : 'typed')}${
        paint
          ? `<div class="volume">${supplyField('amt', 'Bucket size', s.amt, 'typed', ' inputmode="decimal"')}${twoWays('Unit', 'unit', s.unit, [['l', 'Litres'], ['ml', 'ml']])}</div></div>` // prettier-ignore
          : `</div>${twoWays('Count', 'countby', s.k, [['piece', 'By the piece'], ['box', 'By the box']])}` // prettier-ignore
      }<section class="field"><h2>${packed ? 'New' : 'How many'}</h2>${countInput('sup.q', s.q, 'typed')}</section>${
        packed ? `<section class="field"><h2>Opened</h2>${countInput('sup.o', s.o, 'typed')}</section>` : ''
      }<section class="field"><h2>Location (optional)</h2><div class="col2">${state.locs
        .map((l) => placeButton('supplyloc', l, s.loc === l ? 'on' : ''))
        .join(
          '',
        )}</div></section><div class="partin details">${supplyField('no', 'Product number (optional)', s.no, 'typed')}</div>${
        pic
          ? `<div class="pics"><div><img src="${esc(pic)}" alt="Picture of it"><button data-a="nosupplypicture">Remove picture</button></div></div>`
          : ''
      }<label class="pick">${icon('camera')}${pic ? 'Choose another picture' : 'Add a picture'}<input type="file" accept="image/*" id="picture"></label>${s.id ? `<div class="links">${actionButton('dropsupply', '', 'Remove from the list', 'link')}</div>` : ''}`,
      b: '<button class="main" id="next" data-a="savesupply">Save</button>',
    };
  },
  u_got() {
    const s = supplyById(state.bought.id);
    return {
      h: `${answerPills(supplyName(s))}<h1>How many did you buy?</h1>${countInput('bought.q', state.bought.q, 'typed')}`,
      b: '<button class="main" id="next" data-a="addbought">Save</button>',
    };
  },
});

// ---- what a tap does

Object.assign(actions, {
  // the label above the buttons of the home screen: which stock they are for
  kinds() {
    openSheet(
      'What to look at',
      `<ul>${Object.entries(TABS)
        .map(
          ([k, { name, pic }]) =>
            `<li><button data-a="pickkind" data-v="${k}" id="o-${k}" aria-pressed="${k === tabNow()}">${icon(pic)}<span>${name}</span>${k === tabNow() ? icon('tick') : ''}</button></li>`,
        )
        .join('')}</ul>`,
    );
  },
  pickkind(d) {
    leaveSheet();
    state.tab = d.v;
    render();
  },
  startsupply() {
    state.undo = null;
    state.hist = [];
    state.flow = 'supplies';
    actions.newsupply();
  },
  newsupply() {
    const paint = state.tab === 'paint';
    state.sup = { id: 0, k: paint ? 'bucket' : 'piece', name: '', q: 1, o: 0, amt: '', unit: 'l', loc: '', no: '', pic: '' }; // prettier-ignore
    go('u_form');
    $('n-sup.name').focus();
  },
  editsupply(d) {
    const s = supplyById(+d.v),
      { id, k, name, q, o, ml, loc, no, pic } = s,
      unit = ml && ml < 1000 ? 'ml' : 'l';
    state.sup = { id, k, name, q, o, amt: ml ? String(unit === 'l' ? ml / 1000 : ml) : '', unit, loc, no, pic };
    go('u_form');
  },
  toamount() {
    $('n-sup.amt').focus();
  },
  unit(d) {
    state.sup.unit = d.v;
    render();
  },
  countby(d) {
    state.sup.k = d.v;
    render();
  },
  supplyloc(d) {
    state.sup.loc = state.sup.loc === d.v ? '' : d.v;
    render();
  },
  nosupplypicture() {
    state.sup.pic = '';
    render();
  },
  savesupply() {
    const x = state.sup,
      name = x.name.trim(),
      paint = inPaint(x),
      ml = paint ? Math.round(toNumber(x.amt) * (x.unit === 'l' ? 1000 : 1)) : 0;
    if (!name) return $('n-sup.name').focus();
    if (paint && !ml) return $('n-sup.amt').focus();
    if (ml > MOST_ML) return showError('1000 litres is the most.');
    const kept = {
      k: x.k,
      name,
      q: pieceCount(x.q, MOST_SUPPLY, 0),
      o: x.k === 'piece' ? 0 : pieceCount(x.o, MOST_SUPPLY, 0),
      ml,
      loc: x.loc,
      no: x.no.trim(),
      pic: x.pic,
    };
    if (
      state.supplies.some(
        (s) => s.id !== x.id && s.k === kept.k && s.ml === ml && s.name.toLowerCase() === name.toLowerCase(),
      )
    )
      // prettier-ignore
      return showError('That is already on the list.');
    dropUndo();
    let s = supplyById(x.id);
    const before = s ? supplyTotal(s) : 0;
    if (s) Object.assign(s, kept);
    else state.supplies.push((s = { id: nextSupplyId(), ...kept, low: 0, on: Date.now() }));
    supplyChanged(s, before);
    state.sup = null;
    state.tab = paint ? 'paint' : 'hardware';
    state.hist = ['home'];
    go('supplies', 1);
    $('supply-' + s.id).scrollIntoView({ block: 'center' });
  },
  dropsupply() {
    const s = supplyById(state.sup.id);
    rememberUndo(`Removed ${s.name}.`);
    state.supplies = state.supplies.filter((x) => x !== s);
    state.sup = null;
    state.hist = ['home'];
    go('supplies', 1);
  },
  low(d) {
    const s = supplyById(+d.v);
    dropUndo();
    s.low = s.low ? 0 : 1;
    s.ed = Date.now();
    render();
  },
  openone(d) {
    const s = supplyById(+d.v);
    rememberUndo(`Opened: ${supplyName(s)}.`);
    s.q--;
    s.o++;
    s.ed = Date.now();
    render();
  },
  emptied(d) {
    const s = supplyById(+d.v),
      before = supplyTotal(s);
    rememberUndo(`Empty: ${supplyName(s)}.${before === 1 ? ' It is on the shopping list.' : ''}`);
    s.o--;
    supplyChanged(s, before);
    render();
  },
  gotsupply(d) {
    state.bought = { id: +d.v, q: 1 };
    go('u_got');
  },
  addbought() {
    const s = supplyById(state.bought.id),
      n = pieceCount(state.bought.q, mostOf('bought.q'));
    rememberUndo(`Bought: ${n}× ${supplyName(s)}.`);
    s.q += n;
    s.low = 0;
    s.ed = Date.now();
    state.bought = null;
    state.hist.pop();
    go('shop', 1);
  },
});
