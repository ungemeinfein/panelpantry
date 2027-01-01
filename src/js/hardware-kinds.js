// What a piece of hardware is, and the head and drive of screws: what hardware shops sort by, kept to what helps to find it again. All of
// it can be left open. Sizes stay in the name, except for what comes in boxes.
//
//   kind    on hardware in state.supplies: a key of HARDWARE. For what is counted by the piece missing = not said (all from before
//           0.120). A box holds screws unless it says nails or bolts. Bolts are those with a metric thread and no point: M6 × 30
//   per     how many are in one box, missing = not said. Together with their size it says how big the box is, see boxSize()
//   head    a key of HEADS, drive a key of DRIVES: only on screws and bolts, missing = not said
//   pitch   only on bolts: how many mm from one turn of the thread to the next. Missing = not said, mostly the usual one, see usualPitch()

// eg = what such a name could look like
const HARDWARE = {
  screws: { name: tr('Screws'), box: 1 },
  nails: { name: tr('Nails'), box: 1 },
  bolts: { name: tr('Bolts'), box: 1 },
  hinges: { name: tr('Hinges'), hint: tr('For doors and flaps'), eg: tr('Such as Hinge 35 mm') },
  handles: { name: tr('Handles'), hint: tr('Knobs too'), eg: tr('Such as Bar handle 128 mm') },
  runners: { name: tr('Drawer runners'), hint: tr('Sold in pairs'), eg: tr('Such as Runner 450 mm') },
  magnets: { name: tr('Magnets'), hint: tr('Catches and locks too'), eg: tr('Such as Magnet 10 mm') },
  wheels: { name: tr('Wheels'), hint: tr('Feet and gliders too'), eg: tr('Such as Castor 50 mm') },
  brackets: { name: tr('Brackets'), hint: tr('Connectors, shelf supports'), eg: tr('Such as Angle bracket 40 mm') },
  other: { name: tr('Something else'), eg: tr('Such as Felt pads') },
};
// [name, its outline seen from the side, in a field of 24 × 24]
const HEADS = {
  sunk: [tr('Counter\u00adsunk'), 'M4 5h16l-6.5 7v10h-3V12z'],
  raised: [tr('Raised counter\u00adsunk'), 'M4 7q8-6.5 16 0l-6.5 6v9h-3v-9z'],
  round: [tr('Round head'), 'M4.5 11.5a7.5 7.5 0 0 1 15 0h-6V22h-3V11.5z'],
  washer: [tr('Washer head'), 'M2 9.5h3.5Q7 4.5 12 4.5t6.5 5H22V12h-8.5v10h-3V12H2z'],
  hex: [tr('Hex head'), 'M5 4h3.4v7.5H5zM9.4 4h5.2v7.5H9.4zM15.6 4H19v7.5h-3.4zM10.5 12.3h3V22h-3z'],
  cylinder: [tr('Cylinder head'), 'M7 3h10v8.5h-3.5V22h-3V11.5H7z'],
};
const SCREW_TOP = 'M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21z';
const starPath = (n, out, into) => {
  const at = (r, i) =>
      [12 + r * Math.sin((i * Math.PI) / n), 12 - r * Math.cos((i * Math.PI) / n)].map((x) => x.toFixed(1)),
    all = Array.from(
      { length: 2 * n },
      (_, i) => `${i ? 'L' : 'M'}${at(i % 2 ? into : out, i - 0.35)}L${at(i % 2 ? into : out, i + 0.35)}`,
    );
  return `${all.join('')}z`;
};
// [name, seen from above, other words for it]
const DRIVES = {
  torx: [tr('Torx TX'), `${SCREW_TOP}${starPath(6, 6.8, 4.1)}`],
  pozi: [
    tr('Pozidriv PZ'),
    `${SCREW_TOP}M10.6 5.5h2.8v3.9l2.4-2.1.9.9-2.1 2.4h3.9v2.8h-3.9l2.1 2.4-.9.9-2.4-2.1v3.9h-2.8v-3.9l-2.4 2.1-.9-.9 2.1-2.4H5.5v-2.8h3.9L7.3 8.2l.9-.9 2.4 2.1z`,
  ],
  phillips: [tr('Phillips PH'), `${SCREW_TOP}M10.5 5.5h3v5h5v3h-5v5h-3v-5h-5v-3h5z`],
  inbus: [tr('Hex socket'), `${SCREW_TOP}M12 5.5l5.6 3.250v6.5L12 18.5l-5.6-3.250v-6.5z`, 'Inbus Allen'],
  slot: [tr('Slotted'), `${SCREW_TOP}M4.5 10.4h15v3.2h-15z`],
  square: [tr('Square drive'), `${SCREW_TOP}M7.5 7.5h9v9h-9z`, 'Robertson'],
};
const hardwareKind = (s) => {
  if (s.k === 'box') return ['nails', 'bolts'].includes(s.kind) ? s.kind : 'screws';
  return s.k === 'piece' && Object.hasOwn(HARDWARE, s.kind ?? '') && !HARDWARE[s.kind].box ? s.kind : '';
};
const kindName = (s) => HARDWARE[hardwareKind(s)]?.name || '';
const isBolts = (s) => hardwareKind(s) === 'bolts';
const hasHead = (s) => ['screws', 'bolts'].includes(hardwareKind(s));
const pitchOf = (s) => (isBolts(s) ? Math.min(MOST_PITCH, Math.round(toNumber(s.pitch) * 100) / 100) : 0);
// of a metric thread as it is mostly sold (ISO 261, coarse)
const usualPitch = (d) =>
  [[24, 3], [20, 2.5], [14, 2], [12, 1.75], [10, 1.5], [8, 1.25], [6, 1], [5, 0.8], [4, 0.7], [3, 0.5]].find(([m]) => d >= m)?.[1] || 0.4; // prettier-ignore
// For the drawings: its shape from the side, where a bolt mostly has a hex head and a screw sinks in, and how far apart the turns of the
// thread of a bolt are, in thicknesses. 0 = the coarse thread of a wood screw
const fastenerShape = (s) =>
  hardwareKind(s) === 'nails' ? 'nail' : headName(s) ? s.head : isBolts(s) ? 'hex' : 'sunk';
const boltThread = (s) => {
  const d = toNumber(s.d) || 6;
  return isBolts(s) ? (pitchOf(s) || usualPitch(d)) / d : 0;
};
const headName = (s) => (hasHead(s) && Object.hasOwn(HEADS, s.head ?? '') ? HEADS[s.head][0] : '');
const driveName = (s) => (hasHead(s) && Object.hasOwn(DRIVES, s.drive ?? '') ? DRIVES[s.drive][0] : '');
// the kind beside a name, unless that says it already: “Hinge 35 mm” needs no “Hinges”. Plurals count as the same word
const kindBeside = (s) => {
  const words = nameParts(s).words,
    kind = nameParts({ name: kindName(s), k: '' }).words;
  return hardwareKind(s) !== 'other' && !kind.every((w) => words.some((x) => sameWord(x, w))) ? kindName(s) : '';
};
// Most longer wood screws have no thread below the head, so that they pull the two pieces together. How much of it that is, as a share of its
// length. Short ones are threaded all the way, and so are the bolts that DIY shops mostly have (DIN 933). len and d in any one unit
const SMOOTH = 0.36;
const smoothPart = (len, d, bolt) => (!bolt && len / d >= 9 ? SMOOTH : 0);
const pitchText = (s) => (pitchOf(s) ? tr`${decimal(pitchOf(s))} mm pitch` : '');
const headAndDrive = (s) => [headName(s), driveName(s)].filter(Boolean).join(', ');
const perBox = (s) => (s.k === 'box' ? Math.min(MOST_PER, Math.round(toNumber(s.per))) : 0);
// Three sizes of boxes, as by far not every box has its own. Shops fill about the same box with 200 short ones or 50 long ones, so it goes by how
// much room they take and not by their number alone. Without a number it is the one in the middle
const boxSize = (s) => {
  const room = perBox(s) * (toNumber(s.len) || 40) * (toNumber(s.d) || 4) ** 2;
  return !room ? 2 : room < 90000 ? 1 : room < 300000 ? 2 : 3;
};
// What they are made of is not asked, only seen in the drawings where the name says it, as it is printed on many boxes. Most wood screws are
// yellow zinc-plated, so that is what one without a word is; bolts are plain zinc, nails are bare steel. [colour as shares of red, green and blue, how it is called,
// what is read as it], the first that fits counts: “gelb verzinkt” is yellow
const METALS = {
  yellow: [[1.2, 0.87, 0.48], 'yellow', /gelb|yellow|\bgold/i],
  copper: [[1.02, 0.6, 0.42], 'copper', /kupfer|copper/i],
  brass: [[1.15, 1.0, 0.5], 'brass', /messing|brass/i],
  black: [[0.3, 0.3, 0.32], 'black', /schwarz|black|phosphat|br(ü|ue)niert/i],
  stainless: [[1.1, 1.09, 1.07], 'stainless', /edelstahl|stainless|rostfrei|inox|nirosta|\b[av][24]a?\b/i],
  zinc: [[1.0, 1.02, 1.05], 'zinc', /verzinkt|galvani[sz]ed|zinc|wirox|silber|silver/i],
  steel: [[0.9, 0.89, 0.87], '', null],
};
const metalOf = (s) =>
  Object.keys(METALS).find((k) => METALS[k][2]?.test(s.name || '')) ||
  { nails: 'steel', bolts: 'zinc' }[hardwareKind(s)] ||
  'yellow';
// what is saved of these
const readHardware = (x) => {
  const kind = hardwareKind(x);
  return {
    ...(kind && kind !== 'screws' && { kind }),
    ...(headName(x) && { head: x.head }),
    ...(driveName(x) && { drive: x.drive }),
    ...(pitchOf(x) && { pitch: pitchOf(x) }),
    ...(perBox(x) && { per: perBox(x) }),
  };
};
// what a name on a box says about them, for one found by its barcode: “Spax Senkkopf TX 4 x 40”
const SAID_ON_BOX = {
  head: {
    raised: /linsensenk|raised/i,
    sunk: /senkkopf|senkk|countersunk/i,
    washer: /tellerkopf|washer head/i,
    round: /rundkopf|pan ?head|round head/i,
    hex: /sechskantkopf|hex head/i,
    cylinder: /zylinderkopf|cylinder head/i,
  },
  drive: {
    torx: /torx|t-?star|\btx ?\d*\b/i,
    pozi: /pozi|\bpz ?\d?\b/i,
    phillips: /phillips|\bph ?\d?\b/i,
    inbus: /inbus|innensechskant|hex socket/i,
    slot: /schlitz|slotted/i,
  },
};
const hardwareInName = (name) => {
  if (/\bn[aä]gel|\bnails?\b/i.test(name)) return { kind: 'nails' };
  const said = (all) => Object.keys(all).find((k) => all[k].test(name)),
    bolts = /\bbolts?\b|maschinenschraube|gewindeschraube|schlo(ss|ß)schraube|\bM ?\d+(?:[.,]\d)? ?[x×*]/i.test(name);
  return Object.fromEntries([
    ...(bolts ? [['kind', 'bolts']] : []),
    ...Object.entries(SAID_ON_BOX).flatMap(([f, all]) => (said(all) ? [[f, said(all)]] : [])),
  ]);
};
// Changed to something that has none of it: what goes for good on saving, in words. Until then it stays in state.sup
const lostWithKind = (s) => {
  if (inPaint(s)) return [];
  const before = { ...s, k: 'box', kind: 'bolts' };
  return [
    s.k !== 'box' && typedSize({ ...before, kind: '' }),
    ...(hasHead(s) ? [] : [headName(before), driveName(before)]),
    !isBolts(s) && pitchText(before),
  ].filter(Boolean);
};
const fastenerMark = (path) => `<svg class="fastener" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${path}"/></svg>`; // prettier-ignore
