// What a fresh app starts with.

// Starting presets: thicknesses (mm) and full sheets (mm) from the Holz Possling online price list.
// They are copied into the saved state, where the user adds, renames and removes them.
const startMaterials = () => [
  { n: 'MDF', t: [3, 4, 5, 6, 8, 10, 12, 16, 19, 22, 25], full: [[2800, 2070]] },
  {
    n: 'Birch ply',
    t: [4, 6.5, 9, 12, 15, 18, 21, 24, 27, 30],
    full: [
      [2500, 1250],
      [3000, 1500],
    ],
  },
  { n: 'Chipboard', t: [8, 10, 13, 16, 19, 22, 25], full: [[2800, 2070]] },
  { n: 'White chipboard', t: [12, 16, 19, 22, 25], full: [[2800, 2070]] },
  { n: 'OSB', t: [12, 15, 18, 22], full: [[2500, 1250]] },
  { n: 'Spruce 3-ply', t: [19, 22, 27], full: [[5000, 2050]] },
  { n: 'Oak panel', t: [19, 26, 27, 38], full: [] },
];
const startLocations = () => ['Rack 1', 'Rack 2', 'Storage across town'];
const sampleRows = () =>
  [
    ['MDF', 6, 2070, 1400, 1, 'Rack 2'],
    ['MDF', 6, 2800, 2070, 2, 'Rack 1'],
    ['MDF', 6, 1990, 1020, 1, 'Rack 1'],
    ['MDF', 6, 1200, 600, 3, 'Rack 2'],
    ['MDF', 12, 1400, 1000, 1, 'Rack 2'],
    ['MDF', 19, 2800, 2070, 1, 'Rack 1'],
    ['MDF', 19, 900, 450, 2, 'Storage across town'],
    ['Birch ply', 18, 2500, 1250, 1, 'Rack 1'],
    ['Birch ply', 18, 1250, 800, 1, 'Rack 2'],
    ['Birch ply', 12, 1600, 1250, 1, 'Rack 2'],
    ['Birch ply', 6.5, 1250, 600, 2, 'Storage across town'],
    ['White chipboard', 19, 2800, 600, 2, 'Rack 1'],
    ['Spruce 3-ply', 19, 1800, 1250, 1, 'Rack 2'],
    ['Oak panel', 27, 1100, 620, 1, 'Storage across town'],
  ].map((a, i) => ({ id: i + 1, m: a[0], t: a[1], l: a[2], w: a[3], q: a[4], loc: a[5], photo: '' }));
const addLookalike = (S) => {
  const a = S.stock.find((p) => p.id === 1);
  if (a) {
    a.note ??= 'One corner is missing';
  }
  S.stock.push({
    id: Math.max(0, ...S.stock.map((p) => p.id)) + 1,
    m: 'MDF',
    t: 6,
    l: 2100,
    w: 1320,
    q: 1,
    loc: 'Rack 2',
    photo: '',
  });
  S.r2 = 1;
  return S;
};
// Sample pieces carry s, with the note they came with. Once someone edits one or changes its note, it counts as their own.
const samplePieces = () => {
  const a = addLookalike({ stock: sampleRows() }).stock;
  for (const p of a) {
    p.s = [p.note || ''];
    if (HOSTED) p.loc = p.loc.startsWith('Rack') ? 'Workshop' : 'Storage shed';
  }
  return a;
};
const isSample = (p) => !!p.s && p.s[0] === (p.note || '');
// Sample projects: a title and a few made-up parts, [name, material, thickness, length, width, pieces]
const sampleProjects = () =>
  [
    ['Murphy bed wall', 1, ['Side panel', 'Birch ply', 18, 2200, 400, 2], ['Shelf', 'Birch ply', 18, 860, 380, 4], ['Bed front', 'Birch ply', 18, 2050, 700, 2], ['Back panel', 'MDF', 6, 1100, 900, 2]], // prettier-ignore
    ['Exhibition stands', 0, ['Plinth side', 'MDF', 19, 900, 400, 8], ['Plinth top', 'MDF', 19, 400, 400, 2], ['Sign', 'MDF', 12, 1200, 300, 3]], // prettier-ignore
    ['Oak kitchen cupboard', 0, ['Door', 'Oak panel', 19, 720, 450, 2], ['Worktop', 'Oak panel', 27, 1000, 600, 1], ['Side', 'White chipboard', 19, 720, 560, 2], ['Shelf', 'White chipboard', 19, 860, 520, 2]], // prettier-ignore
    ['Startup bits and pieces', 1, ['Desk top', 'Birch ply', 18, 1200, 700, 1], ['Monitor stand', 'Birch ply', 12, 600, 250, 4], ['Shelf', 'Spruce 3-ply', 19, 800, 300, 3]], // prettier-ignore
  ].map(([name, on, ...parts]) => ({
    name,
    on,
    parts: parts.map(([name, m, t, l, w, q], i) => ({ id: i + 1, name, m, t, l, w, q, cut: 0, got: 0, buy: 0 })),
  }));
// Made up as well, until there are real names. Every filter finds some, and a few have no picture, place or type, as in real life.
// place = the first or second location there is; pic = which drawing in which colours, see sample-pictures.js
const sampleSupplies = () =>
  [
    { k: 'piece', name: 'Concealed hinge 35 mm', q: 14, place: 0, no: '10-235', pic: ['concealed'] },
    { k: 'piece', name: 'Piano hinge, brass', q: 2, place: 1, pic: ['piano', BRASS] },
    { k: 'piece', name: 'Butt hinge 60 mm', q: 6, place: 0, no: '10-060', pic: ['butt', STEEL] },
    { k: 'piece', name: 'Drawer runner 450 mm', q: 3, place: 1, no: '22-450', pic: ['runner'] },
    { k: 'piece', name: 'Shelf pin 5 mm', q: 40, place: 0, pic: ['pins', BRASS] },
    { k: 'piece', name: 'Handle, black', q: 5, pic: ['handle', ['#5a5557', '#2a2527']] },
    { k: 'piece', name: 'Magnetic catch', q: 8, place: 0 },
    { k: 'piece', name: 'Furniture leg 100 mm', q: 0, low: 2 },
    { k: 'box', name: 'Screws', q: 4, d: 4, len: 50, place: 0, no: '30-450', pic: ['box', STEEL] },
    { k: 'box', name: 'Screws', q: 0, o: 1, d: 3.5, len: 30, low: 1, place: 0, pic: ['box', STEEL] },
    { k: 'box', name: 'Screws', q: 2, o: 1, d: 5, len: 80, place: 1, pic: ['box', STEEL] },
    { k: 'box', name: 'Brass screws', q: 0, o: 1, d: 3, len: 20, pic: ['box', BRASS] },
    {
      k: 'bucket',
      name: 'White paint',
      ral: '9010',
      q: 2,
      ml: 10000,
      base: 'water',
      place: 1,
      no: '50-010',
      pic: ['bucket', '#f6f5ef'],
    },
    {
      k: 'bucket',
      name: 'Grey primer',
      ral: '7001',
      q: 1,
      ml: 5000,
      base: 'water',
      place: 1,
      pic: ['bucket', '#8d9496'],
    },
    {
      k: 'bucket',
      name: 'Clear varnish',
      ral: 'clear',
      q: 1,
      o: 1,
      ml: 2500,
      base: 'water',
      place: 0,
      no: '51-025',
      pic: ['tin', '#e9c98f'],
    },
    { k: 'bucket', name: 'Oak stain', q: 1, ml: 750, base: 'water', place: 0, pic: ['tin', '#a86b32'] },
    {
      k: 'bucket',
      name: 'Hard wax oil',
      ral: 'clear',
      q: 1,
      o: 1,
      ml: 2500,
      base: 'solvent',
      place: 0,
      pic: ['tin', '#d3a03f'],
    },
    {
      k: 'bucket',
      name: 'Black lacquer',
      ral: '9005',
      q: 0,
      o: 1,
      ml: 750,
      base: 'solvent',
      low: 1,
      place: 0,
      pic: ['tin', '#262325'],
    },
    {
      k: 'bucket',
      name: 'White spirit',
      q: 0,
      o: 1,
      ml: 1000,
      base: 'solvent',
      place: 1,
      pic: ['canister', '#4d7fa8'],
    },
    { k: 'bucket', name: 'Blue paint', ral: '5010', q: 0, o: 1, ml: 375, base: 'water' },
    {
      k: 'bucket',
      name: 'Capacryl PU-Satin',
      ral: '1016',
      q: 0,
      o: 1,
      ml: 750,
      base: 'water',
      place: 0,
      pic: ['tin', '#f1dd38'],
    },
    { k: 'bucket', name: 'Linseed oil', ral: 'clear', q: 2, ml: 1000 },
  ].map((s) => ({ o: 0, ml: 0, len: 0, d: 0, no: '', low: 0, ...s }));
// They carry s, what they looked like. With other details or parts, or once own pieces went into it, a project counts as their own.
const projectLook = (pr) =>
  JSON.stringify([pr.name, pr.client, pr.due, pr.pic, pr.parts.map((x) => [x.name, x.m, x.t, x.l, x.w, x.q])]);
const isSampleProject = (pr) =>
  !!pr.s && pr.s === projectLook(pr) && !pr.used.length && pr.plan.every((s) => isSample(pieceById(s.p) || {}));
// how many of these came with the samples; own ones can have been added to them, see addToTwin()
const samplesIn = (p) => (isSample(p) ? p.q : Math.min(p.sq || 0, p.q));
