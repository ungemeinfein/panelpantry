// Adding hardware or paint, one question after the other as for a piece of wood, with "Check and save" at the end. Editing starts there:
// each line leads to its question and back (state.sup.fix). What is asked depends on what it is, see stepsOf().
//
//   state.sup   what is being added or edited, see supplies.js; was = as it was when editing started, fix = { v, hist } where one answer is being changed from, old = all of it before that

const stepsOf = (s) =>
  ({
    piece: ['u_kind', 'u_name', 'u_loc', 'u_form'],
    box: ['u_kind', 'u_name', 'u_size', 'u_loc', 'u_form'],
    bucket: ['u_name', 'u_size', 'u_type', 'u_ral', 'u_loc', 'u_form'],
  })[s.k];
const SUPPLY_STEPS = [...SCAN_SCREENS, 'u_kind', 'u_name', 'u_size', 'u_type', 'u_ral', 'u_loc', 'u_locnew', 'u_form'];
const stepNow = () => (state.v === 'u_locnew' ? 'u_loc' : state.v);
// for the bar at the top: [which step, of how many], nothing while only one answer is changed
const supplyStep = () => {
  const s = state.sup;
  if (!SUPPLY_STEPS.includes(state.v) || s.id || s.fix) return [];
  const all = stepsOf(s);
  return [all.indexOf(stepNow()) + 1, all.length];
};
// the next question, with the keyboard already open where there is something to type
const toStep = (v) => {
  go(v);
  const s = state.sup;
  if (v === 'u_name' && !s.name) $('n-sup.name').focus();
  if (v === 'u_size') {
    const first = $(inPaint(s) ? 'n-sup.amt' : 'n-sup.len');
    if (!first.value) first.focus();
  }
};
const supplyAnswered = () => {
  const s = state.sup;
  if (!s.fix) {
    const all = stepsOf(s);
    return toStep(all[all.indexOf(stepNow()) + 1]);
  }
  const { v, hist } = s.fix;
  delete s.fix;
  delete s.old;
  state.hist = hist;
  go(v, 1);
};
const millilitres = (s) => Math.round(toNumber(s.amt) * (s.unit === 'l' ? 1000 : 1));
// what is wrong with the size, if anything
const sizeError = (s) => {
  if (inPaint(s)) return millilitres(s) > MOST_ML ? '1000 litres is the most.' : '';
  const len = Math.round(toNumber(s.len)),
    d = oneDecimal(s.d);
  if (s.k !== 'box') return '';
  if (len > MOST_LEN) return '2000 mm is the longest.';
  if (d > MOST_D) return '30 mm is the thickest. Are length and thickness mixed up?';
  return len && d && d >= len ? 'Are length and thickness mixed up?' : '';
};
const typedSize = (s) =>
  inPaint(s)
    ? millilitres(s) && volumeText(millilitres(s))
    : screwText({ len: Math.round(toNumber(s.len)), d: oneDecimal(s.d) });
const KINDS = { piece: 'Single pieces', box: 'Boxes of screws' };
// what has been answered so far, each a way back to its question
const supplyPills = (n) => {
  const s = state.sup,
    all = [
      [s.name.trim(), 'u_name'],
      [stepsOf(s).includes('u_size') && typedSize(s), 'u_size'],
      [BASES[s.base], 'u_type'],
      [s.ral === CLEAR ? 'Transparent' : readRal(s.ral) && `RAL ${readRal(s.ral)}`, 'u_ral'],
    ];
  return s.fix ? '' : answerPills(...all.slice(0, n));
};
const supplyField = (k, label, value, go, more = '') =>
  `<label class="lab">${label}<input type="text" autocomplete="off" maxlength="${k === 'no' ? 40 : 60}" enterkeyhint="next" id="n-sup.${k}" data-in="sup.${k}" data-go="${go}" value="${esc(value ?? '')}"${more}></label>`;
// what the text typed so far stands for, below the field while he types: one colour, or the ones to pick from
const MOST_RAL = 8;
const ralShown = (typed) => {
  const found = findRal(typed),
    [code] = found,
    more = found.length - MOST_RAL;
  if (readRal(typed))
    return `<button class="now" id="showcolour" data-a="showcolour" data-v="${code}">${ralDot(code)}<span>${ralName(code)}<small>${ralGerman(code)}</small></span>${icon('more')}</button>`;
  if (!typed || typed === CLEAR)
    return `<p>What the label says, in English or German.</p><button id="ral-clear" data-a="pickral" data-v="${CLEAR}" class="${typed ? 'on' : ''}" aria-pressed="${!!typed}">${ralDot(CLEAR)}<span>Transparent<small>Varnish, wax, oil</small></span></button>`;
  if (!found.length)
    return `<p>${typed.trim().length > 1 ? 'No RAL colour like that.' : 'Keep typing to find it.'}</p>`;
  return `<ul>${found
    .slice(0, MOST_RAL)
    .map(
      (c) =>
        `<li><button id="ral-${c}" data-a="pickral" data-v="${c}">${ralDot(c)}<span>${c} ${ralName(c)}<small>${ralGerman(c)}</small></span></button></li>`,
    )
    .join('')}</ul>${more > 0 ? `<p>${more} more. Keep typing to find them.</p>` : ''}`;
};
const paintRal = () => {
  if ($('ralnow')) $('ralnow').innerHTML = ralShown(state.sup.ral || '');
};
// at the end of "Check and save": the barcodes it has, or a way to scan the first
const eanLinks = (s) =>
  s.eans?.length
    ? `<section class="field"><h2>Barcode</h2>${s.eans.map((x) => `<div class="links"><span>${x}</span>${actionButton('forgetean', x, 'Remove', 'link')}</div>`).join('')}</section>`
    : SCANNER
      ? `<section class="field"><h2>Barcode</h2>${actionButton('supplyfix', 'u_scan', `${icon('barcode')}<span>Scan the barcode</span>`)}</section>`
      : '';
const twoWays = (label, action, now, choices) =>
  `<div class="seg" role="group" aria-label="${label}">${choices.map(([v, t]) => `<button id="is-${v}" data-a="${action}" data-v="${v}" class="${v === now ? 'on' : ''}" aria-pressed="${v === now}">${t}</button>`).join('')}</div>`;

Object.assign(screens, {
  u_kind() {
    return {
      h: `<h1>How do you count it?</h1><div class="col1">${Object.entries(KINDS)
        .map(
          ([v, t]) =>
          actionButton('countby', v, `<span>${t}<small>${v === 'box' ? 'By length and thickness' : 'Hinges, handles, brackets'}</small></span>`, state.sup.named && state.sup.k === v ? 'on' : ''), // prettier-ignore
        )
        .join('')}</div>${scanButton()}`,
    };
  },
  u_name() {
    const { name, k } = state.sup;
    return {
      h: `<h1>Specify name</h1>${textInput('sup.name', name, k === 'bucket' ? 'Such as White paint' : k === 'box' ? 'Such as Screws' : 'Such as Hinge 35 mm')}${k === 'bucket' ? scanButton() : ''}`,
      b: nextButton(),
    };
  },
  u_size() {
    const s = state.sup;
    return {
      h: `${supplyPills(1)}<h1>${inPaint(s) ? 'Specify bucket size' : 'Specify screw size'}</h1><div class="partin details">${
        inPaint(s)
          ? `<div class="volume">${supplyField('amt', 'Bucket size', s.amt, 'next', ' inputmode="decimal"')}${twoWays('Unit', 'unit', s.unit, [['l', 'Litres'], ['ml', 'ml']])}</div>` // prettier-ignore
          : `<div class="col2">${supplyField('len', 'Length in mm', s.len, 'tothickness', ' inputmode="decimal"')}${supplyField('d', 'Thickness in mm', s.d, 'next', ' inputmode="decimal"')}</div>` // prettier-ignore
      }</div>`,
      b: (inPaint(s) ? '' : actionButton('nosize', '', "Doesn't matter", 'link')) + nextButton(),
    };
  },
  u_type() {
    return {
      h: `${supplyPills(2)}<h1>Specify type</h1><div class="col1">${Object.entries(BASES)
        .map(([v, t]) => actionButton('base', v, t, state.sup.base === v ? 'on' : ''))
        .join('')}</div>`,
      b: actionButton('base', '', 'Not sure', 'link'),
    };
  },
  u_ral() {
    const typed = state.sup.ral || '';
    return {
      h: `${supplyPills(3)}<h1>Specify colour</h1><div class="partin details">${supplyField('ral', 'RAL number or name', typed === CLEAR ? '' : typed, 'next', ' autocapitalize="off" spellcheck="false" placeholder="Such as 9010 or white"')}<div id="ralnow" aria-live="polite">${ralShown(typed)}</div></div>`,
      b: actionButton('noral', '', 'No RAL code', 'link') + nextButton(),
    };
  },
  u_loc() {
    const s = state.sup;
    return {
      h: `${supplyPills(4)}<h1>Specify storage location</h1><div class="col1">${state.locs.map((l) => placeButton('supplyloc', l, s.loc === l ? 'on' : '')).join('')}</div><div class="links">${actionButton('supplylocnew', '', '+ New location', 'link')}</div>`,
      b: actionButton('supplyloc', '', 'No fixed place', 'link'),
    };
  },
  u_locnew() {
    return { h: `<h1>New location</h1>${textInput('sup.newloc', state.sup.newloc, 'New location')}`, b: nextButton() };
  },
  u_form() {
    const s = state.sup,
      pics = s.pics.filter((k) => state.pics[k]),
      steps = stepsOf(s),
      row = (v, k, t, mark = '') =>
        steps.includes(v)
          ? `<button id="r-${v}" data-a="supplyfix" data-v="${v}" aria-label="Change ${k}: ${esc(t || 'nothing entered')}"><small>${k}</small><span>${mark}${esc(t || '–')}</span>${icon('more')}</button>`
          : '';
    return {
      h: `${s.id ? `<h1 class="vh">Edit ${inPaint(s) ? 'paint' : 'hardware'}</h1>` : '<h1>Check and save</h1>'}<div class="check">${row('u_kind', 'Counted as', KINDS[s.k])}${row('u_name', 'Name', s.name.trim())}${row('u_size', 'Size', typedSize(s))}${row('u_type', 'Type', BASES[s.base])}${row('u_ral', 'Colour', ralText(readColour(s.ral)), ralDot(readColour(s.ral)))}${row('u_loc', 'Location', s.loc)}</div>
<section class="field"><h2>${s.k === 'piece' ? 'Quantity' : `New ${s.k === 'box' ? 'boxes' : 'buckets'}`}</h2>${countInput('sup.q', s.q, 'typed')}</section>${
        s.k === 'piece'
          ? ''
          : `<section class="field"><h2>Opened ${s.k === 'box' ? 'boxes' : 'buckets'}</h2>${countInput('sup.o', s.o, 'typed')}</section>`
      }
<section class="field"><h2>Pictures</h2>${
        pics.length
          ? `<div class="col2 pics">${pics.map((k, i) => `<div><button data-a="look" data-v="${i}" aria-label="Show picture ${i + 1} full screen"><img src="${esc(state.pics[k])}" alt=""></button><button data-a="nosupplypicture" data-v="${i}" aria-label="Remove picture ${i + 1}">Remove</button></div>`).join('')}</div>` // prettier-ignore
          : ''
      }${
        pics.length < MAXPICS
          ? `<div class="col2"><label class="pick">${icon('camera')}Photo<input type="file" accept="image/*" capture="environment" id="camera"></label><label class="pick">Gallery<input type="file" accept="image/*" multiple id="gallery"></label></div>` // prettier-ignore
          : ''
      }</section><div class="partin details">${supplyField('no', 'Item number (optional)', s.no, 'typed')}</div>${eanLinks(s)}${s.id ? `<div class="links">${actionButton('dropsupply', s.id, 'Remove from the list', 'link')}</div>` : ''}`,
      b: '<button class="main" id="next" data-a="savesupply">Save</button>',
    };
  },
});

// back to the list, at this one
function showSupply(s) {
  state.tab = inPaint(s) ? 'paint' : 'hardware';
  state.hist = ['home'];
  if (supplyFilter().txt || !suitsSupplyFilter(supplyFilter())(s)) Object.assign(supplyFilter(), blankSupplyFilter());
  go('supplies', 1);
  $('supply-' + s.id).scrollIntoView({ block: 'center' });
}

Object.assign(actions, {
  startsupply() {
    state.undo = null;
    state.hist = [];
    state.flow = 'supplies';
    actions.newsupply();
  },
  newsupply(d) {
    const paint = state.tab === 'paint';
    state.sup = { id: 0, k: paint ? 'bucket' : 'piece', name: '', q: 1, o: 0, amt: '', unit: 'l', len: '', d: '', loc: '', no: '', pics: [], eans: [] }; // prettier-ignore
    if (d === 1) return; // from a barcode, which says where to go on
    toStep(paint ? 'u_name' : 'u_kind');
  },
  editsupply(d) {
    leaveOverlays();
    const s = supplyById(+d.v),
      { id, k, name, q, o, ml, len, d: thick, base = '', ral = '', loc, no, pics, eans = [] } = s,
      unit = ml && ml < 1000 ? 'ml' : 'l';
    state.sup = { id, k, name, q, o, amt: ml ? String(unit === 'l' ? ml / 1000 : ml) : '', unit, len: len || '', d: thick || '', base, ral, loc, no, pics: [...pics], eans: [...eans], named: 1 }; // prettier-ignore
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
    if (!s.id && ['', 'Screws'].includes(s.name.trim())) s.name = d.v === 'box' ? 'Screws' : '';
    supplyAnswered();
  },
  tothickness() {
    $('n-sup.d').focus();
  },
  unit(d) {
    state.sup.unit = d.v;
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
    if (state.v === 'u_known') return actions.addscanned();
    if (state.v === 'u_name') {
      if (!s.name.trim()) return showError('Give it a name first.');
      if (inPaint(s)) s.ral ||= ralInName(s.name);
      if (s.k === 'box' && !toNumber(s.len) && !toNumber(s.d)) Object.assign(s, sizeOutOfName(s.name));
    }
    if (state.v === 'u_size') {
      if (inPaint(s) && !millilitres(s)) return showError('Enter the bucket size first.');
      if (sizeError(s)) return showError(sizeError(s));
    }
    if (state.v === 'u_ral') {
      const found = findRal(s.ral),
        code = s.ral === CLEAR ? CLEAR : found.length === 1 ? found[0] : '';
      if (found.length > 1) return showError('Pick one of the colours first.');
      if (!code && s.ral?.trim()) return showError('There is no RAL colour like that.');
      s.ral = code;
    }
    if (state.v === 'u_locnew') {
      const name = matchName(state.locs, s.newloc.trim());
      if (!name) return showError('Give it a name first.');
      s.loc = name;
    }
    supplyAnswered();
  },
  savesupply() {
    const x = state.sup;
    const name = x.name.trim(),
      paint = inPaint(x),
      ml = paint ? millilitres(x) : 0;
    if (!name) return actions.supplyfix({ v: 'u_name' });
    if ((paint && !ml) || sizeError(x)) return actions.supplyfix({ v: 'u_size' });
    const kept = {
      k: x.k,
      name,
      q: pieceCount(x.q, MOST_SUPPLY, 0),
      o: x.k === 'piece' ? 0 : pieceCount(x.o, MOST_SUPPLY, 0),
      ml,
      len: x.k === 'box' ? Math.round(toNumber(x.len)) : 0,
      d: x.k === 'box' ? oneDecimal(x.d) : 0,
      ...(paint && x.base && { base: x.base }),
      ...(paint && readColour(x.ral) && { ral: readColour(x.ral) }),
      loc: x.loc,
      no: x.no.trim(),
      pics: x.pics,
      ...(x.eans?.length && { eans: readEans(x.eans) }),
    };
    const twin = state.supplies.find(
      (s) =>
        s.id !== x.id &&
        s.name.toLowerCase() === name.toLowerCase() &&
        ['k', 'ml', 'len', 'd', 'base', 'ral'].every((k) => (s[k] || '') === (kept[k] || '')),
    );
    if (twin && !x.id && kept.eans) {
      // it was on the list all along, only without its barcode
      state.scan = { code: kept.eans[0], q: Math.max(1, kept.q), id: twin.id, look: 'none' };
      return actions.scanpick({ v: twin.id });
    }
    if (twin) return showError('That is already on the list.');
    dropUndo();
    if (x.loc && !state.locs.includes(x.loc)) state.locs.push(x.loc);
    let s = supplyById(x.id);
    const before = s ? supplyTotal(s) : 0;
    if (s) {
      delete s.base;
      delete s.ral;
      delete s.eans;
      Object.assign(s, kept);
    } else state.supplies.push((s = { id: newId(), ...kept, low: 0, on: Date.now() }));
    supplyChanged(s, before);
    state.sup = null;
    state.tab = paint ? 'paint' : 'hardware';
    if (x.id && state.hist.at(-1) === 'supply') return actions.back();
    showSupply(s);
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
});
