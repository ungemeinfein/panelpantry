// Adding hardware or paint, one question after the other as for a piece of wood, with "Check and save" at the end. Editing starts there:
// each line leads to its question and back (state.sup.fix). What is asked depends on what it is, see stepsOf(). The name comes last, below
// all that is known by then, so that nobody types the size or “spray can” into it. Single pieces are named right after their kind, as nothing else is asked.
//
//   state.sup   what is being added or edited, see supplies.js; was = as it was when editing started, fix = { v, hist } where one answer is being changed from, old = all of it before that,
//               had = the colour and sheen that the type now chosen can't have, see setPaintType()

const PAINT_STEPS = ['u_type', 'u_size', 'u_ral', 'u_base', 'u_loc', 'u_name', 'u_form'];
const paintSteps = (s) => (typeOf(s).clear === 2 ? PAINT_STEPS.filter((v) => v !== 'u_ral') : PAINT_STEPS);
const stepsOf = (s) =>
  ({
    piece: ['u_kind', 'u_name', 'u_loc', 'u_form'],
    box: ['u_kind', 'u_size', ...(hasHead(s) ? ['u_head'] : []), 'u_loc', 'u_name', 'u_form'],
  })[s.k] || paintSteps(s);
const SUPPLY_STEPS = [
  ...SCAN_SCREENS,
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
  'u_twin',
  'u_more',
];
const stepNow = () => {
  if (['u_twin', 'u_more'].includes(state.v)) return state.sup.saving ? 'u_form' : 'u_name';
  return { u_locnew: 'u_loc', u_col: 'u_ral' }[state.v] || state.v;
};
// for the bar at the top: [which step, of how many], nothing while only one answer is changed
const supplyStep = () => {
  const s = state.sup;
  if (!SUPPLY_STEPS.includes(state.v) || s.id || s.fix) return [];
  const all = stepsOf(s);
  return [all.indexOf(stepNow()) + 1, all.length];
};
// the next question, with the keyboard already open where there is something to type
const toStep = (v) => {
  const s = state.sup;
  // which colours are on offer first; the other ones are a tap away
  if (v === 'u_ral') s.tones = isRal(readRal(s.ral)) ? 0 : +(isTone(s.tone) || !!typeOf(s).tint);
  go(v);
  if (v === 'u_name' && !s.name) $('n-sup.name').focus();
  if (v === 'u_size') {
    followSize();
    const first = $(inPaint(s) ? 'n-sup.amt' : 'n-sup.len');
    if (!first.value) first.focus();
  }
};
const supplyAnswered = () => {
  const s = state.sup;
  delete s.tones;
  if (!s.fix) {
    if (!s.id && stepNow() === 'u_name' && askTwin(0)) return;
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
// Bucket or tin goes by the size until he says otherwise, or the name does.
// The sizes that each is mostly sold in, in millilitres, one tap each. The one in USUAL is filled in (s.usual) until he picks or types another
const SOLD_IN = { bucket: [2500, 5000, 10000, 12500], tin: [125, 375, 750, 2500], can: [150, 400, 600] };
const USUAL = { bucket: 10000, tin: 750, can: 400 };
const MOST_IN = { bucket: MOST_ML, tin: 30000, can: MOST_CAN };
const sizeTyped = (ml) => (ml < 1000 ? { amt: String(ml), unit: 'ml' } : { amt: String(ml / 1000), unit: 'l' });
const inSprayCan = (name) => /spray|sprüh|aerosol/i.test(name);
function putInto(s, k) {
  if (s.k === k) return;
  s.k = k;
  const n = toNumber(s.amt);
  if (s.usual || !n) Object.assign(s, sizeTyped(USUAL[k]), { usual: 1 });
  else if (millilitres(s) > MOST_IN[k]) {
    if (n >= 50)
      s.unit = 'ml'; // “400” typed before, which can't be litres
    else Object.assign(s, sizeTyped(USUAL[k]), { usual: 1 });
  }
}
const soldIn = (s) =>
  SOLD_IN[s.k]
    .map((ml) => {
      const now = ml === millilitres(s);
      return `<button id="ml-${ml}" data-a="soldin" data-v="${ml}" class="${now ? 'on' : ''}" aria-pressed="${now}">${ml < 1000 ? `${ml} ml` : `${decimal(ml / 1000)} l`}</button>`;
    })
    .join('');
const sizeLabel = (s) => ({ bucket: tr('Bucket size'), tin: tr('Tin size'), can: tr('Spray can size') })[s.k];
// while he types the size of something new, the container above it follows, without drawing the field again
function followSize() {
  const s = state.sup,
    sold = () => $('soldin') && ($('soldin').innerHTML = soldIn(s));
  if (s.id || s.named || !['bucket', 'tin'].includes(s.k) || !millilitres(s)) return sold();
  s.k = millilitres(s) <= MOST_TIN ? 'tin' : 'bucket';
  sold();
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
  if (Math.round(toNumber(s.per)) > MOST_PER) return tr('9999 in one box is the most.');
  if (toNumber(s.pitch) > MOST_PITCH && isBolts(s)) return tr('6 mm is the largest pitch.');
  return len && d && (isBolts(s) ? d > len : d >= len) ? tr('Are length and thickness mixed up?') : '';
};
// boxes are called “Screws”, “Bolts” or “Nails” until he says otherwise
const nameByKind = (s) => {
  if (['', HARDWARE.screws.name, HARDWARE.bolts.name, HARDWARE.nails.name].includes(s.name.trim()))
    s.name = s.k === 'box' ? kindName(s) : '';
};
const typedSize = (s) =>
  inPaint(s)
    ? millilitres(s) && paintSize({ k: s.k, ml: millilitres(s) })
    : screwText({ kind: s.kind, len: Math.round(toNumber(s.len)), d: oneDecimal(s.d) });
// what it could be called where there is nothing more to say
const nameOnOffer = (s) =>
  readRal(s.ral)
    ? ralName(readRal(s.ral))
    : toneName(s.tone) || typeName(s) || (hardwareKind(s) === 'other' ? '' : kindName(s));
// with what it comes in, which “Spray can 400 ml” says already
const sizeAnswer = (s) =>
  s.k !== 'can' && inPaint(s) && typedSize(s) ? `${CONTAINERS[s.k]}, ${typedSize(s)}` : typedSize(s);
// on each answer for the sheen: how it looks in the colour he has picked, or in a red where there is none
const sheenSample = (s, sheen) => {
  const x = { ...s, sheen, ral: readColour(s.ral) };
  return colourDot(x) || colourDot({ sheen, ral: '3003' });
};
const sheenAndBase = (s) =>
  [sheenName(s), BASES[s.base]]
    .filter(Boolean)
    .map((x, i) => (i ? midSentence(x) : x))
    .join(', ');
// what has been answered before this question, each a way back to its own
const supplyPills = (v) => {
  const s = state.sup,
    steps = stepsOf(s),
    all = [
      [v !== 'u_size' && kindName(s), 'u_kind'], // there the switch says it
      [typeName(s), 'u_type'],
      [sizeAnswer(s), 'u_size'],
      [headAndDrive(s), 'u_head'],
      [s.ral === CLEAR ? tr('Colourless') : colourShort({ ...s, ral: readRal(s.ral) }), 'u_ral'],
      [sheenAndBase(s), 'u_base'],
      [nameShown(s.loc), 'u_loc'],
      [s.name.trim(), 'u_name'],
    ].filter(([, step]) => steps.includes(step) && steps.indexOf(step) < steps.indexOf(v));
  return s.fix ? '' : answerPills(...all);
};
const supplyField = (k, label, value, go, more = '') =>
  `<label class="lab">${label}<input type="text" autocomplete="off" maxlength="${['no', 'col'].includes(k) ? 40 : 60}" enterkeyhint="next" id="n-sup.${k}" data-in="sup.${k}" data-go="${go}" value="${esc(value ?? '')}"${more}></label>`;
// Below the field, as cards: the colour he has, then all to browse, or the ones that fit what is typed so far. Transparent comes first,
// wide, as it isn't one of RAL's and nobody should have to look for it
const clearFits = (text) => {
  const words = plainWords(`${tr('Colourless')} ${tr('Varnish, wax, oil')} clear transparent`);
  return text.trim().length > 1 && plainWords(text).every((w) => words.some((x) => x.startsWith(w)));
};
// for what tints: wood tones instead of RAL's colours, with his own words on top if he has some
const tonesShown = (s) =>
  `${s.col ? `<button id="owncolour" data-a="noral">“${esc(s.col)}”<small>${tr('Change the description')}</small></button>` : ''}<div class="fan">${mayBeClear(s) ? ralCard(CLEAR, 'pickral', { on: s.ral === CLEAR }) : ''}${Object.keys(
    TONES,
  )
    .map((k) => toneCard(k, k === s.tone))
    .join('')}</div>`;
const ralShown = (typed) => {
  const now = readColour(typed),
    searching = !now && !!typed.trim(),
    found = searching ? findRal(typed) : Object.keys(RAL),
    clear = mayBeClear(state.sup) && (!searching || clearFits(typed)),
    title = !searching
      ? tr('Browse colours')
      : found.length || clear
        ? coloursText(found.length + clear)
        : typed.trim().length > 1
          ? tr('No RAL colour like that.')
          : tr('Keep typing to find it.'),
    own = !searching ? !now && state.sup.col : !found.length && !clear && typed.trim().length > 1 && typed.trim();
  return {
    title,
    cards: state.sup.tones
      ? tonesShown(state.sup)
      : `${isRal(now) ? `<div class="fan">${ralCard(now, 'showcolour', { more: ralOther(now), id: 'showcolour' })}</div>` : ''}${own ? `<button id="owncolour" data-a="noral">“${esc(own)}”<small>${searching ? tr('Use this as a description') : tr('Change the description')}</small></button>` : ''}<h2>${title}</h2><div class="fan">${clear ? ralCard(CLEAR, 'pickral', { more: !state.sup.type && tr('Varnish, wax, oil'), on: now === CLEAR }) : ''}${found
          .map((c) => ralCard(c, 'pickral', { more: searching && ralOther(c), on: c === now }))
          .join('')}</div>`,
  };
};
const paintRal = () => {
  if (!$('ralnow')) return;
  const { title, cards } = ralShown(state.sup.ral || '');
  $('ralnow').innerHTML = cards;
  $('view').scrollTop = 0; // the best ones are on top
  $('ralsaid').textContent = title; // read out, without the cards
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
  // screws, bolts and nails are one answer, as they are sold alike; which of them it is stands above their size
  u_kind() {
    const s = state.sup,
      now = s.k === 'box' ? 'screws' : hardwareKind(s);
    return {
      h: `<h1>${tr('What is it?')}</h1>${hardwareMetals()}<div class="col2 kinds drawn">${Object.entries(HARDWARE)
        .filter(([v]) => !['nails', 'bolts'].includes(v))
        .map(([v, { name, hint }]) =>
          actionButton(
            'kind',
            v,
            hardwarePicture(v) +
              (v === 'screws'
                ? `<span>${tr('Screws, bolts, nails')}<small>${tr('By the box')}</small></span>`
                : `<span>${name}${hint ? `<small>${hint}</small>` : ''}</span>`),
            now === v && (s.named || s.id) ? 'on' : '',
          ),
        )
        .join('')}</div>${scanButton()}`,
    };
  },
  // both can be left open, and a tap on the answer takes it back
  u_head() {
    const s = state.sup,
      pick = (k, title, all) =>
        `<section class="field"><h2>${title}</h2><div class="col3 fasteners">${Object.entries(all)
          .map(([v, [name, path]]) =>
            actionButton(k, v, `${fastenerMark(path)}<span>${name}</span>`, s[k] === v ? 'on' : ''),
          )
          .join('')}</div></section>`;
    return {
      h: `${supplyPills('u_head')}<h1>${tr('Specify head and drive')}</h1>${pick('head', tr('Head'), HEADS)}${pick('drive', tr('Drive'), DRIVES)}`,
      b: nextButton(),
    };
  },
  u_name() {
    const s = state.sup,
      call = !s.name.trim() && nameOnOffer(s);
    return {
      h: `${supplyPills('u_name')}<h1>${tr('Specify name')}</h1>${textInput('sup.name', s.name, inPaint(s) ? tr('Such as Radiator paint') : s.k === 'box' ? tr('Such as Screws') : HARDWARE[hardwareKind(s) || 'hinges'].eg)}`,
      b: (call ? actionButton('namebycolour', '', tr`Call it ${call}`, 'link') : '') + nextButton(),
    };
  },
  u_size() {
    const s = state.sup;
    return {
      h: `${supplyPills('u_size')}<h1>${tr('Specify size')}</h1><div class="partin details">${
        inPaint(s)
          ? `${waysHtml(tr('Container'), 'putinto', s.k, Object.entries(CONTAINERS))}<div class="volume">${supplyField('amt', sizeLabel(s), s.amt, 'next', ' inputmode="decimal"')}${waysHtml(tr('Unit'), 'unit', s.unit, [['l', tr('Litres')], ['ml', 'ml']])}</div><div id="soldin" role="group" aria-label="${tr('Common sizes')}">${soldIn(s)}</div>` // prettier-ignore
          : `${waysHtml(tr('Kind'), 'fastener', hardwareKind(s), [['screws', tr('Screws')], ['nails', tr('Nails')], ['bolts', tr('Bolts|button')]])}<div class="col2">${supplyField('len', tr('Length in mm'), s.len, 'tothickness', ' inputmode="decimal"')}${supplyField('d', isBolts(s) ? tr('Thread M') : tr('Thickness in mm'), s.d, 'toperbox', ' inputmode="decimal"')}</div>${supplyField('per', tr('How many in one box (optional)'), s.per, isBolts(s) ? 'topitch' : 'next', ' inputmode="numeric"')}${isBolts(s) ? supplyField('pitch', tr('Thread pitch in mm (optional)'), s.pitch, 'next', ' inputmode="decimal"') : ''}` // prettier-ignore
      }</div>`,
      b: (inPaint(s) ? '' : actionButton('nosize', '', tr("Doesn't matter"), 'link')) + nextButton(),
    };
  },
  u_type() {
    return {
      h: `${supplyPills('u_type')}<h1>${tr('Specify type')}</h1><div class="col2 kinds">${Object.entries(PAINT_TYPES)
        .map(([v, { name, hint }]) =>
          actionButton(
            'painttype',
            v,
            `<span>${name}${hint ? `<small>${hint}</small>` : ''}</span>`,
            state.sup.type === v ? 'on' : '',
          ),
        )
        .join('')}</div>${scanButton()}`,
      b: actionButton('painttype', '', tr('Not sure'), 'link'),
    };
  },
  // two short questions on one screen, and both can be left open. A tap on the answer takes it back
  u_base() {
    const s = state.sup,
      pick = (k, title, all) =>
        `<section class="field">${hasSheen(s) ? `<h2>${title}</h2>` : ''}<div class="col2 pairs">${Object.entries(all)
          .map(([v, t]) =>
            actionButton(k, v, k === 'sheen' ? `<span>${t}</span>${sheenSample(s, v)}` : t, s[k] === v ? 'on' : ''),
          )
          .join('')}</div></section>`;
    return {
      h: `${supplyPills('u_base')}<h1>${hasSheen(s) ? tr('Specify sheen and base') : tr('Specify base')}</h1>${hasSheen(s) ? pick('sheen', tr('Sheen'), SHEENS) : ''}${pick('base', tr('Base'), BASES)}`,
      b: nextButton(),
    };
  },
  u_ral() {
    const typed = state.sup.ral || '',
      others = (t) => actionButton('tones', '', t, 'link');
    if (state.sup.tones)
      return {
        h: `${supplyPills('u_ral')}<h1>${tr('Specify colour')}</h1><div id="ralnow">${tonesShown(state.sup)}</div>`,
        b: actionButton('noral', '', tr('Another tone'), 'link') + others(tr('It has a RAL code')),
      };
    return {
      h: `${supplyPills('u_ral')}<h1>${tr('Specify colour')}</h1><div class="partin details">${supplyField('ral', tr('RAL number or name'), typed === CLEAR ? '' : typed, 'next', ` autocapitalize="off" spellcheck="false" placeholder="${tr('Such as 9010 or white')}"`)}<p class="vh" id="ralsaid" aria-live="polite"></p></div>${!state.sup.type || state.sup.type === 'other' || typeOf(state.sup).tint ? `<div class="links">${others(tr('Wood tones'))}</div>` : ''}<div id="ralnow">${ralShown(typed).cards}</div>`,
      b: actionButton('noral', '', tr('No RAL code'), 'link') + nextButton(),
    };
  },
  u_col() {
    return {
      h: `${supplyPills('u_ral')}<h1>${tr('Describe the colour')}</h1><div class="partin details">${supplyField('col', tr('Colour in your own words'), state.sup.col, 'next', ` placeholder="${typeOf(state.sup).tint ? tr('Such as Osmo 3166 walnut') : tr('Such as dark green')}"`)}</div>`,
      b: actionButton('nocolour', '', tr('Not sure'), 'link') + nextButton(),
    };
  },
  u_loc() {
    const s = state.sup;
    return {
      h: `${supplyPills('u_loc')}<h1>${tr('Specify storage location')}</h1><div class="col1">${state.locs.map((l) => placeButton('supplyloc', l, s.loc === l ? 'on' : '')).join('')}</div><div class="links">${actionButton('supplylocnew', '', tr('+ New location'), 'link')}</div>`,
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
      lost = [...lostWithType(s), ...lostWithKind(s)].map((x, i) =>
        (i ? midSentence(x) : x).replace('RAL ', 'RAL\u00a0'),
      ),
      row = (v, k, t, mark = '') =>
        steps.includes(v)
          ? `<button id="r-${v}" data-a="supplyfix" data-v="${v}" aria-label="${tr`Change ${k}: ${esc(t || tr('nothing entered'))}`}"><small>${k}</small><span>${mark}${esc(t || '–')}</span>${icon('more')}</button>`
          : '';
    return {
      h: `${s.id ? `<h1 class="vh">${inPaint(s) ? tr('Edit paint') : tr('Edit hardware')}</h1>` : `<h1>${tr('Check and save')}</h1>`}<div class="check">${row('u_kind', tr('Kind'), kindName(s))}${row('u_name', tr('Name'), s.name.trim())}${row('u_type', tr('Type'), typeName(s))}${row('u_size', tr('Size'), sizeAnswer(s))}${row('u_head', tr('Head and drive'), headAndDrive(s))}${row('u_ral', tr('Colour'), colourText({ ...s, ral: readColour(s.ral) }), colourDot({ ...s, ral: readColour(s.ral) }))}${row('u_base', hasSheen(s) ? tr('Sheen and base') : tr('Base'), sheenAndBase(s))}${row('u_loc', tr('Location'), nameShown(s.loc))}</div>${lost.length ? `<p class="lost">${tr`Removed when you save: ${esc(lost.join(', '))}`}</p>` : ''}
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
    state.sup = { id: 0, k: paint ? 'bucket' : 'piece', kind: '', name: '', q: 1, o: 0, amt: '', unit: 'l', len: '', d: '', loc: '', no: '', note: '', pics: [], eans: [] }; // prettier-ignore
    if (paint) Object.assign(state.sup, sizeTyped(USUAL.bucket), { usual: 1 });
    if (d === 1) return; // from a barcode, which says where to go on
    toStep(stepsOf(state.sup)[0]);
  },
  editsupply(d) {
    leaveOverlays();
    const s = supplyById(+d.v),
      {
        id,
        k,
        name,
        q,
        o,
        ml,
        len,
        d: thick,
        base = '',
        type = '',
        sheen = '',
        tone = '',
        kind = '',
        head = '',
        drive = '',
        per = '',
        pitch = '',
        ral = '',
        col = '',
        loc,
        no,
        note = '',
        pics,
        eans = [],
      } = s,
      unit = ml && ml < 1000 ? 'ml' : 'l';
    state.sup = { id, k, name, q: q + o, o, amt: ml ? String(unit === 'l' ? ml / 1000 : ml) : '', unit, len: len || '', d: thick || '', base, type, sheen, tone, kind, head, drive, per, pitch, ral, col, loc, no, note, pics: [...pics], eans: [...eans], named: 1 }; // prettier-ignore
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
  kind(d) {
    const s = state.sup,
      box = d.v === 'screws';
    if (!box) Object.assign(s, { k: 'piece', kind: d.v });
    else if (s.k !== 'box') Object.assign(s, { k: 'box', kind: '' });
    s.named = 1; // from now on the choice is marked
    nameByKind(s);
    // changed afterwards it goes on to the size, where the switch to bolts and nails is
    if (box && s.fix) return toStep('u_size');
    supplyAnswered();
  },
  fastener(d) {
    state.sup.kind = d.v === 'screws' ? '' : d.v;
    nameByKind(state.sup);
    render();
  },
  head(d) {
    state.sup.head = state.sup.head === d.v ? '' : d.v;
    render();
  },
  drive(d) {
    state.sup.drive = state.sup.drive === d.v ? '' : d.v;
    render();
  },
  tothickness() {
    $('n-sup.d').focus();
  },
  toperbox() {
    $('n-sup.per').focus();
  },
  topitch() {
    $('n-sup.pitch').focus();
  },
  putinto(d) {
    putInto(state.sup, d.v);
    state.sup.named = 1;
    render();
  },
  unit(d) {
    state.sup.unit = d.v;
    delete state.sup.usual;
    followSize();
    render();
  },
  soldin(d) {
    Object.assign(state.sup, sizeTyped(+d.v), { named: 1 });
    delete state.sup.usual;
    render();
  },
  nosize() {
    state.sup.len = state.sup.d = state.sup.per = state.sup.pitch = '';
    supplyAnswered();
  },
  // nothing more to say about it than its colour, or what it is
  namebycolour() {
    state.sup.name = nameOnOffer(state.sup);
    supplyAnswered();
  },
  painttype(d) {
    const s = state.sup;
    setPaintType(s, d.v);
    // wall paint mostly comes in buckets and everything for wood in tins, until he says otherwise
    if (s.usual && !s.named && d.v) putInto(s, ['wall', 'other'].includes(d.v) ? 'bucket' : 'tin');
    supplyAnswered();
  },
  sheen(d) {
    state.sup.sheen = state.sup.sheen === d.v ? '' : d.v;
    render();
  },
  base(d) {
    state.sup.base = state.sup.base === d.v ? '' : d.v;
    render();
  },
  // from RAL's colours to the wood tones and back
  tones() {
    state.sup.tones = state.sup.tones ? 0 : 1;
    render();
  },
  picktone(d) {
    Object.assign(state.sup, { tone: d.v, ral: '', col: '' });
    supplyAnswered();
  },
  pickral(d) {
    Object.assign(state.sup, { ral: d.v, tone: '', col: '' });
    supplyAnswered();
  },
  // without a code he says it in his own words. What he typed and isn't a colour of RAL's is taken along
  noral() {
    const s = state.sup,
      typed = (s.ral || '').trim();
    if (typed.length > 1 && !readColour(typed) && !findRal(typed).length) s.col = typed.slice(0, 40);
    go('u_col');
    if (!s.col) $('n-sup.col').focus();
  },
  nocolour() {
    state.sup.ral = state.sup.tone = state.sup.col = '';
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
      if (inPaint(s) && !s.col && !s.tone) s.ral ||= ralInName(s.name);
      if (inPaint(s) && !s.named && inSprayCan(s.name) && millilitres(s) <= MOST_CAN) putInto(s, 'can');
      if (s.k === 'box' && !toNumber(s.len) && !toNumber(s.d)) Object.assign(s, sizeOutOfName(s.name));
    }
    if (state.v === 'u_size') {
      if (inPaint(s) && !millilitres(s)) return showError(tr('Enter the size first.'));
      if (sizeError(s)) return showError(sizeError(s));
    }
    if (state.v === 'u_ral') {
      const found = findRal(s.ral),
        clear = s.ral === CLEAR || (!readRal(s.ral) && clearFits(s.ral || '')),
        code = clear ? CLEAR : found[0] || '';
      if (found.length + clear > 1) return showError(tr('Pick one of the colours first.'));
      if (!code && s.ral?.trim()) return showError(tr('There is no RAL colour like that.'));
      s.ral = code;
      if (code) s.col = s.tone = '';
    }
    if (state.v === 'u_col') {
      s.col = (s.col || '').trim();
      if (!s.col) return showError(tr('Describe the colour first.'));
      s.tone = '';
      s.ral = readRal(s.col);
      if (s.ral) s.col = '';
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
      for (const k of ['base', 'type', 'sheen', 'tone', 'kind', 'head', 'drive', 'per', 'pitch']) delete s[k];
      delete s.ral;
      delete s.col;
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
