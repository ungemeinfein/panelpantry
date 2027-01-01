// Adding hardware or paint, one question after the other as for a piece of wood, with "Check and save" at the end. Editing starts there:
// each line leads to its question and back (state.sup.fix). What is asked depends on what it is, see stepsOf().
//
//   state.sup   what is being added or edited, see supplies.js; was = as it was when editing started, fix = { v, hist } where one answer is being changed from, old = all of it before that

const PAINT_STEPS = ['u_name', 'u_size', 'u_type', 'u_ral', 'u_loc', 'u_form'];
const stepsOf = (s) =>
  ({
    piece: ['u_kind', 'u_name', 'u_loc', 'u_form'],
    box: ['u_kind', 'u_name', 'u_size', 'u_loc', 'u_form'],
    bucket: PAINT_STEPS,
    tin: PAINT_STEPS,
    can: PAINT_STEPS,
  })[s.k];
const SUPPLY_STEPS = [
  ...SCAN_SCREENS,
  'u_kind',
  'u_name',
  'u_size',
  'u_type',
  'u_ral',
  'u_rals',
  'u_loc',
  'u_locnew',
  'u_form',
  'u_twin',
  'u_more',
];
const stepNow = () => {
  if (['u_twin', 'u_more'].includes(state.v)) return state.sup.saving ? 'u_form' : knownAfter(state.sup);
  return { u_locnew: 'u_loc', u_rals: 'u_ral' }[state.v] || state.v;
};
// for the bar at the top: [which step, of how many], nothing while only one answer is changed
// The colour isn't asked for where he came from it, see addcolour in colour-fan.js
const askedOf = (s) => stepsOf(s).filter((v) => !(s.known && v === 'u_ral'));
const supplyStep = () => {
  const s = state.sup;
  if (!SUPPLY_STEPS.includes(state.v) || s.id || s.fix) return [];
  const all = askedOf(s);
  return [all.indexOf(stepNow()) + 1, all.length];
};
// the next question, with the keyboard already open where there is something to type
const toStep = (v) => {
  go(v);
  const s = state.sup;
  if (v === 'u_name' && !s.name) $('n-sup.name').focus();
  if (v === 'u_size') {
    followSize();
    const first = $(inPaint(s) ? 'n-sup.amt' : 'n-sup.len');
    if (!first.value) first.focus();
  }
};
const supplyAnswered = () => {
  const s = state.sup;
  if (!s.fix) {
    if (!s.id && stepNow() === knownAfter(s) && askTwin(0)) return;
    const all = askedOf(s);
    return toStep(all[all.indexOf(stepNow()) + 1]);
  }
  const { v, hist } = s.fix;
  delete s.fix;
  delete s.old;
  state.hist = hist;
  go(v, 1);
};
const millilitres = (s) => Math.round(toNumber(s.amt) * (s.unit === 'l' ? 1000 : 1));
// Bucket or tin goes by the size until he says otherwise, or the name does. Nearly every spray can has 400 ml
const USUAL_CAN = { amt: '400', unit: 'ml' };
const inSprayCan = (name) => /spray|sprüh|aerosol/i.test(name);
function putInto(s, k) {
  if (s.k === k) return;
  s.k = k;
  if (k === 'can' && !toNumber(s.amt)) Object.assign(s, USUAL_CAN);
  else if (k === 'can' && millilitres(s) > MOST_CAN)
    s.unit = 'ml'; // “400” typed before
  else if (k !== 'can' && s.amt === USUAL_CAN.amt && s.unit === USUAL_CAN.unit)
    Object.assign(s, { amt: '', unit: 'l' });
}
const sizeLabel = (s) => ({ bucket: tr('Bucket size'), tin: tr('Tin size'), can: tr('Spray can size') })[s.k];
// while he types the size of something new, the container above it follows, without drawing the field again
function followSize() {
  const s = state.sup;
  if (s.id || s.named || !['bucket', 'tin'].includes(s.k)) return;
  s.k = millilitres(s) && millilitres(s) <= MOST_TIN ? 'tin' : 'bucket';
  for (const k in CONTAINERS) {
    $('is-' + k)?.classList.toggle('on', k === s.k);
    $('is-' + k)?.setAttribute('aria-pressed', k === s.k);
  }
  if ($('n-sup.amt')) $('n-sup.amt').previousSibling.data = sizeLabel(s);
}
// what is wrong with the size, if anything
const sizeError = (s) => {
  if (s.k === 'can' && millilitres(s) > MOST_CAN) return tr('A spray can holds 1 litre at most.');
  if (inPaint(s)) return millilitres(s) > MOST_ML ? tr('1000 litres is the most.') : '';
  const len = Math.round(toNumber(s.len)),
    d = oneDecimal(s.d);
  if (s.k !== 'box') return '';
  if (len > MOST_LEN) return tr('2000 mm is the longest.');
  if (d > MOST_D) return tr('30 mm is the thickest. Are length and thickness mixed up?');
  return len && d && d >= len ? tr('Are length and thickness mixed up?') : '';
};
const typedSize = (s) =>
  inPaint(s)
    ? millilitres(s) && paintSize({ k: s.k, ml: millilitres(s) })
    : screwText({ len: Math.round(toNumber(s.len)), d: oneDecimal(s.d) });
const KINDS = { piece: tr('Single pieces'), box: tr('Boxes of screws') };
// what has been answered so far, each a way back to its question
const supplyPills = (n) => {
  const s = state.sup,
    all = [
      [s.name.trim(), 'u_name'],
      [stepsOf(s).includes('u_size') && typedSize(s), 'u_size'],
      [BASES[s.base], 'u_type'],
      [s.ral === CLEAR ? tr('Transparent') : readRal(s.ral) && `RAL ${readRal(s.ral)}`, 'u_ral'],
    ];
  return s.fix ? '' : answerPills(...all.slice(0, s.known ? 3 : n).slice(0, n), ...(s.known ? [all[3]] : []));
};
const supplyField = (k, label, value, go, more = '') =>
  `<label class="lab">${label}<input type="text" autocomplete="off" maxlength="${k === 'no' ? 40 : 60}" enterkeyhint="next" id="n-sup.${k}" data-in="sup.${k}" data-go="${go}" value="${esc(value ?? '')}"${more}></label>`;
// what the text typed so far stands for, below the field while he types: one colour, or the ones to pick from
// without a word typed, every colour there is, by groups that open as a page of their own (u_rals)
// by number, but in a group the row of RAL's own that most of them are from comes first, so "Red" doesn't begin with the oranges
function ralsIn(group) {
  if (group === 'all') return Object.keys(RAL);
  const all = Object.keys(RAL).filter((c) => colourGroups(c).includes(group)),
    row = (c) => all.filter((x) => x[0] === c[0]).length;
  return all.sort((a, b) => row(b) - row(a) || a - b);
}
const coloursText = (n) => trN(n, '1 colour', '{0} colours');
const ralGroups = () =>
  `<h2>${tr`All ${ralsIn('all').length} RAL Classic colours`}</h2><div class="col2">${Object.entries(COLOUR_GROUPS)
    .filter(([k]) => k !== CLEAR)
    .map(([k, [name]]) => [k, `${groupDot(k)}<span>${name}<small>${coloursText(ralsIn(k).length)}</small></span>`])
    .concat([
      ['all', `<i class="ral all"></i><span>${tr('All')}<small>${coloursText(ralsIn('all').length)}</small></span>`],
    ])
    .map(([k, text]) => actionButton('ralgroup', k, text))
    .join('')}</div>`;
const ralShown = (typed) => {
  const found = findRal(typed),
    [code] = found;
  if (readRal(typed))
    return `<button class="now" id="showcolour" data-a="showcolour" data-v="${code}">${ralDot(code)}<span>${ralName(code)}<small>${ralOther(code)}</small></span>${icon('more')}</button>${ralGroups()}`;
  if (!typed || typed === CLEAR)
    return `<p>${tr('What the label says, in English or German.')}</p><button id="ral-clear" data-a="pickral" data-v="${CLEAR}" class="${typed ? 'on' : ''}" aria-pressed="${!!typed}">${ralDot(CLEAR)}<span>${tr('Transparent')}<small>${tr('Varnish, wax, oil')}</small></span></button>${ralGroups()}`;
  if (!found.length)
    return `<p>${typed.trim().length > 1 ? tr('No RAL colour like that.') : tr('Keep typing to find it.')}</p>`;
  return `<p>${coloursText(found.length)}</p><ul>${found
    .map(
      (c) =>
        `<li><button id="ral-${c}" data-a="pickral" data-v="${c}">${ralDot(c)}<span>${c} ${ralName(c)}<small>${ralOther(c)}</small></span></button></li>`,
    )
    .join('')}</ul>`;
};
const paintRal = () => {
  if ($('ralnow')) $('ralnow').innerHTML = ralShown(state.sup.ral || '');
};
// at the end of "Check and save": the barcodes it has, or a way to scan the first
const eanLinks = (s) =>
  s.eans?.length
    ? `<section class="field"><h2>${tr('Barcode')}</h2>${s.eans.map((x) => `<div class="links"><span>${x}</span>${actionButton('forgetean', x, tr('Remove'), 'link')}</div>`).join('')}</section>`
    : SCANNER
      ? `<section class="field"><h2>${tr('Barcode')}</h2>${actionButton('supplyfix', 'u_scan', `${icon('barcode')}<span>${tr('Scan the barcode')}</span>`)}</section>`
      : '';
const waysHtml = (label, action, now, choices) =>
  `<div class="seg${choices.length > 2 ? ' holds' : ''}" role="group" aria-label="${label}">${choices.map(([v, t]) => `<button id="is-${v}" data-a="${action}" data-v="${v}" class="${v === now ? 'on' : ''}" aria-pressed="${v === now}">${t}</button>`).join('')}</div>`;

// how many there are, and how many of them are open, as in “3 buckets, 1 open”; also for adding to one that is there, see supply-twin.js
const countSupply = (x) =>
  `<section class="field"><h2>${tr('Quantity')}</h2>${countInput('sup.q', x.q, 'typed')}</section>${x.k === 'piece' ? '' : `<section class="field"><h2>${tr('How many of them are open?')}</h2>${countInput('sup.o', x.o, 'typed')}</section>`}`;

Object.assign(screens, {
  u_kind() {
    return {
      h: `<h1>${tr('How do you count it?')}</h1><div class="col1">${Object.entries(KINDS)
        .map(
          ([v, t]) =>
          actionButton('countby', v, `<span>${t}<small>${v === 'box' ? tr('By length and thickness') : tr('Hinges, handles, brackets')}</small></span>`, state.sup.named && state.sup.k === v ? 'on' : ''), // prettier-ignore
        )
        .join('')}</div>${scanButton()}`,
    };
  },
  u_name() {
    const { name, k } = state.sup;
    return {
      h: `${state.sup.known ? supplyPills(0) : ''}<h1>${tr('Specify name')}</h1>${textInput('sup.name', name, inPaint(state.sup) ? tr('Such as White paint') : k === 'box' ? tr('Such as Screws') : tr('Such as Hinge 35 mm'))}${inPaint(state.sup) ? scanButton() : ''}`,
      b: nextButton(),
    };
  },
  u_size() {
    const s = state.sup;
    return {
      h: `${supplyPills(1)}<h1>${inPaint(s) ? tr('Specify size') : tr('Specify screw size')}</h1><div class="partin details">${
        inPaint(s)
          ? `${waysHtml(tr('Container'), 'putinto', s.k, Object.entries(CONTAINERS))}<div class="volume">${supplyField('amt', sizeLabel(s), s.amt, 'next', ' inputmode="decimal"')}${waysHtml(tr('Unit'), 'unit', s.unit, [['l', tr('Litres')], ['ml', 'ml']])}</div>` // prettier-ignore
          : `<div class="col2">${supplyField('len', tr('Length in mm'), s.len, 'tothickness', ' inputmode="decimal"')}${supplyField('d', tr('Thickness in mm'), s.d, 'next', ' inputmode="decimal"')}</div>` // prettier-ignore
      }</div>`,
      b: (inPaint(s) ? '' : actionButton('nosize', '', tr("Doesn't matter"), 'link')) + nextButton(),
    };
  },
  u_type() {
    return {
      h: `${supplyPills(2)}<h1>${tr('Specify type')}</h1><div class="col1">${Object.entries(BASES)
        .map(([v, t]) => actionButton('base', v, t, state.sup.base === v ? 'on' : ''))
        .join('')}</div>`,
      b: actionButton('base', '', tr('Not sure'), 'link'),
    };
  },
  u_ral() {
    const typed = state.sup.ral || '';
    return {
      h: `${supplyPills(3)}<h1>${tr('Specify colour')}</h1><div class="partin details">${supplyField('ral', tr('RAL number or name'), typed === CLEAR ? '' : typed, 'next', ` autocapitalize="off" spellcheck="false" placeholder="${tr('Such as 9010 or white')}"`)}<div id="ralnow" aria-live="polite">${ralShown(typed)}</div></div>`,
      b: actionButton('noral', '', tr('No RAL code'), 'link') + nextButton(),
    };
  },
  // the colours of one group, as on a colour fan
  u_rals() {
    const group = COLOUR_GROUPS[state.ralgroup] ? state.ralgroup : 'all',
      now = readRal(state.sup.ral);
    return {
      h: `${supplyPills(3)}<h1>${group === 'all' ? tr('All RAL Classic colours') : COLOUR_GROUPS[group][0]}</h1><div class="fan">${ralsIn(
        group,
      )
        .map(
          (c) =>
            `<button id="ral-${c}" data-a="pickral" data-v="${c}"${c === now ? ' class="on" aria-pressed="true"' : ''}><i style="background:${ralColour(c)}"></i><span>${c}<small>${ralName(c)}</small></span></button>`,
        )
        .join('')}</div>`,
      b: '',
    };
  },
  u_loc() {
    const s = state.sup;
    return {
      h: `${supplyPills(4)}<h1>${tr('Specify storage location')}</h1><div class="col1">${state.locs.map((l) => placeButton('supplyloc', l, s.loc === l ? 'on' : '')).join('')}</div><div class="links">${actionButton('supplylocnew', '', tr('+ New location'), 'link')}</div>`,
      b: actionButton('supplyloc', '', tr('No fixed place'), 'link'),
    };
  },
  u_locnew() {
    return {
      h: `<h1>${tr('New location')}</h1>${textInput('sup.newloc', state.sup.newloc, tr('New location'))}`,
      b: nextButton(),
    };
  },
  u_form() {
    const s = state.sup,
      pics = s.pics.filter((k) => state.pics[k]),
      steps = stepsOf(s),
      row = (v, k, t, mark = '') =>
        steps.includes(v)
          ? `<button id="r-${v}" data-a="supplyfix" data-v="${v}" aria-label="${tr`Change ${k}: ${esc(t || tr('nothing entered'))}`}"><small>${k}</small><span>${mark}${esc(t || '–')}</span>${icon('more')}</button>`
          : '';
    return {
      h: `${s.id ? `<h1 class="vh">${inPaint(s) ? tr('Edit paint') : tr('Edit hardware')}</h1>` : `<h1>${tr('Check and save')}</h1>`}<div class="check">${row('u_kind', tr('Counted as'), KINDS[s.k])}${row('u_name', tr('Name'), s.name.trim())}${row('u_size', tr('Size'), s.k !== 'can' && inPaint(s) && typedSize(s) ? `${CONTAINERS[s.k]}, ${typedSize(s)}` : typedSize(s))}${row('u_type', tr('Type'), BASES[s.base])}${row('u_ral', tr('Colour'), ralText(readColour(s.ral)), ralDot(readColour(s.ral)))}${row('u_loc', tr('Location'), nameShown(s.loc))}</div>
${countSupply(s)}
<section class="field"><h2>${tr('Pictures')}</h2>${
        pics.length
          ? `<div class="col2 pics">${pics.map((k, i) => `<div><button data-a="look" data-v="${i}" aria-label="${tr`Show picture ${i + 1} full screen`}"><img src="${esc(state.pics[k])}" alt=""></button><button data-a="nosupplypicture" data-v="${i}" aria-label="${tr`Remove picture ${i + 1}`}">${tr('Remove')}</button></div>`).join('')}</div>` // prettier-ignore
          : ''
      }${
        pics.length < MAXPICS
          ? `<div class="col2"><label class="pick">${icon('camera')}${tr('Photo')}<input type="file" accept="image/*" capture="environment" id="camera"></label><label class="pick">${tr('Gallery')}<input type="file" accept="image/*" multiple id="gallery"></label></div>` // prettier-ignore
          : ''
      }</section>${noteField('sup.note', s.note, tr('Note'))}<div class="partin details">${supplyField('no', tr('Item number (optional)'), s.no, 'typed')}</div>${eanLinks(s)}${s.id ? `<div class="links">${actionButton('dropsupply', s.id, tr('Delete'), 'link')}</div>` : ''}`,
      b: `<button class="main" id="next" data-a="savesupply">${tr('Save')}</button>`,
    };
  },
});

// back to the list, at this one
function showSupply(s) {
  state.tab = inPaint(s) ? 'paint' : 'hardware';
  state.hist = ['home'];
  if (supplyFilter().txt || !suitsSupplyFilter(supplyFilter())(s)) Object.assign(supplyFilter(), blankSupplyFilter());
  go('supplies', 1);
  $('supply-' + s.id)?.scrollIntoView({ block: 'center' });
  showInDeck(s.id);
}

Object.assign(actions, {
  startsupply() {
    state.undo = null;
    state.hist = [];
    state.flow = 'supplies';
    actions.newsupply();
  },
  newsupply(d) {
    state.scan = null;
    const paint = state.tab === 'paint';
    state.sup = { id: 0, k: paint ? 'bucket' : 'piece', name: '', q: 1, o: 0, amt: '', unit: 'l', len: '', d: '', loc: '', no: '', note: '', pics: [], eans: [] }; // prettier-ignore
    if (d === 1) return; // from a barcode, which says where to go on
    toStep(paint ? 'u_name' : 'u_kind');
  },
  editsupply(d) {
    leaveOverlays();
    const s = supplyById(+d.v),
      { id, k, name, q, o, ml, len, d: thick, base = '', ral = '', loc, no, note = '', pics, eans = [] } = s,
      unit = ml && ml < 1000 ? 'ml' : 'l';
    state.sup = { id, k, name, q: q + o, o, amt: ml ? String(unit === 'l' ? ml / 1000 : ml) : '', unit, len: len || '', d: thick || '', base, ral, loc, no, note, pics: [...pics], eans: [...eans], named: 1 }; // prettier-ignore
    if (k === 'box' && !len && !thick) Object.assign(state.sup, sizeOutOfName(name));
    state.sup.was = JSON.stringify(state.sup); // to tell whether anything was changed
    go('u_form');
  },
  // a line of "Check and save", or one of the answers on top of a question
  supplyfix(d) {
    const s = state.sup;
    s.old = JSON.stringify(s);
    s.fix = { v: state.v, hist: [...state.hist] };
    toStep(d.v);
  },
  // back without an answer: as it was before
  supplyback() {
    const s = state.sup;
    if (s?.fix && state.hist.length === s.fix.hist.length + 1) state.sup = JSON.parse(s.old);
  },
  countby(d) {
    const s = state.sup;
    s.k = d.v;
    s.named = 1; // from now on the choice is marked
    if (!s.id && ['', tr('Screws')].includes(s.name.trim())) s.name = d.v === 'box' ? tr('Screws') : '';
    supplyAnswered();
  },
  tothickness() {
    $('n-sup.d').focus();
  },
  putinto(d) {
    putInto(state.sup, d.v);
    state.sup.named = 1;
    render();
  },
  unit(d) {
    state.sup.unit = d.v;
    followSize();
    render();
  },
  nosize() {
    state.sup.len = state.sup.d = '';
    supplyAnswered();
  },
  base(d) {
    state.sup.base = d.v;
    supplyAnswered();
  },
  ralgroup(d) {
    state.ralgroup = d.v;
    go('u_rals');
  },
  pickral(d) {
    state.sup.ral = d.v;
    supplyAnswered();
  },
  noral() {
    state.sup.ral = '';
    supplyAnswered();
  },
  supplyloc(d) {
    state.sup.loc = d.v;
    supplyAnswered();
  },
  supplylocnew() {
    state.sup.newloc = '';
    go('u_locnew');
    $('n-sup.newloc').focus();
  },
  nosupplypicture(d) {
    state.sup.pics.splice(+d.v, 1);
    render();
  },
  // Next on a question that is typed
  supplynext() {
    const s = state.sup;
    if (state.v === 'u_code') return actions.codetyped();
    if (state.v === 'u_name') {
      if (!s.name.trim()) return showError(tr('Give it a name first.'));
      if (inPaint(s)) s.ral ||= ralInName(s.name);
      if (inPaint(s) && !s.named && inSprayCan(s.name)) putInto(s, 'can');
      if (s.k === 'box' && !toNumber(s.len) && !toNumber(s.d)) Object.assign(s, sizeOutOfName(s.name));
    }
    if (state.v === 'u_size') {
      if (inPaint(s) && !millilitres(s)) return showError(tr('Enter the size first.'));
      if (sizeError(s)) return showError(sizeError(s));
    }
    if (state.v === 'u_ral') {
      const found = findRal(s.ral),
        code = s.ral === CLEAR ? CLEAR : found.length === 1 ? found[0] : '';
      if (found.length > 1) return showError(tr('Pick one of the colours first.'));
      if (!code && s.ral?.trim()) return showError(tr('There is no RAL colour like that.'));
      s.ral = code;
    }
    if (state.v === 'u_locnew') {
      const name = matchName(state.locs, s.newloc.trim());
      if (!name) return showError(tr('Give it a name first.'));
      s.loc = name;
    }
    supplyAnswered();
  },
  savesupply() {
    const x = state.sup,
      kept = supplyTyped(x);
    if (!kept.name) return actions.supplyfix({ v: 'u_name' });
    if ((inPaint(x) && !kept.ml) || sizeError(x)) return actions.supplyfix({ v: 'u_size' });
    if (askTwin(1)) return;
    dropUndo();
    if (x.loc && !state.locs.includes(x.loc)) state.locs.push(x.loc);
    let s = supplyById(x.id);
    const before = s ? supplyTotal(s) : 0;
    if (s) {
      delete s.base;
      delete s.ral;
      delete s.eans;
      delete s.note;
      Object.assign(s, kept);
    } else state.supplies.push((s = { id: newId(), ...kept, low: 0, on: Date.now() }));
    supplyChanged(s, before);
    state.sup = null;
    state.tab = inPaint(s) ? 'paint' : 'hardware';
    if (x.id && state.hist.at(-1) === 'supply') return actions.back();
    showSupply(s);
  },
});
