// The rules behind the screens: what fits, how sheets are cut, what a sentence means. Runs without a browser.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compare, readPage } from '../tools/check-prices.mjs';
import { textsIn } from '../tools/texts.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const files = [
  'platform',
  'language-choice',
  'de',
  'language',
  'helpers',
  'presets',
  'prices',
  'state',
  'stock',
  'blocks',
  'numbers',
  'endings',
  'cutting',
  'usage',
  'projects',
  'samples',
  'sentence',
  'sentence-de',
  'merge',
  'days',
  'similar',
  'ral',
  'paint-types',
  'hardware-kinds',
  'textures',
  'parts',
  'backup',
  'barcode',
  'paint-row',
  'screen-scale',
];
const names =
  'readHardware hardwareInName kindBeside toNumber esc startMaterials freshState allows suitsFilter slack cutLayout cutPlaces planCuts sizeText learnPresets materialByName similarPieces pieceCount readSentence stockCsv notBackedUp backupIsDue woodKind numberStock newNumber twinOf addToTwin KERF MARGIN readPrice priceText priceFrom readBuying toMillimetres fillSheet planParts checkProject tidyProjects projectStatus shoppingList shoppingText fullSheetsFor readProjects reservePiece reserveCuts sheetsOf useSheets sheetsToUse moveWaiting placeWanted freeCount estimate listPrice priceOf setOwnPrice LIST_PRICES estimateAll aboutPrice logUse logOffcut readUses restsOf cutLabel digitsOf mergeItem similarSupplies bucketsToTins containerSize boxSize perBox screenWide metalOf containerPile containerRow ovalReach newId canon timeAgo readRal readSaved readColour colourGroups wordGroups colourValues findRal ralInName ralText ralColour RAL RAINBOW rainbowBand colourPlace TONES toneOf readPaintType setPaintType lostWithType readEan guessFrom setSawWidth readSawWidth crowded noteDay forgetDay mergeDay readDays restoreDays workshopDays forgetPiece forgetSupply endsOf endsText shortLabel withEnds newestEnds takeEnds giveEnds endsToDrop keepEnds endOf';
const load = (language) =>
  new Function(
    'document',
    'navigator',
    'localStorage',
    `'use strict';${files.map((f) => read(`../src/js/${f}.js`)).join('\n')}
  return { ${names.split(' ').join(', ')}, use: (s) => (state = s), now: () => state };`,
  )({ getElementById: () => null, documentElement: {} }, { language }, { getItem: () => null, setItem() {} });
const app = load('en-GB'),
  german = load('de-DE');

const piece = (id, m, t, l, w, q = 1, loc = 'Workshop') => ({ id, m, t, l, w, q, loc, photos: [] });
const fresh = (stock) => app.use({ ...app.freshState(), stock });

test('every text of the app has a German one, and no German one is left over', () => {
  const de = new Function(`${read('../src/js/de.js')}; return DE;`)(),
    own = readdirSync(new URL('../src/js', import.meta.url)).filter((f) => !['de.js', 'language.js'].includes(f)),
    texts = new Set([...own.map((f) => `js/${f}`), 'piece/piece.js'].flatMap((f) => textsIn(read(`../src/${f}`), f))),
    values = (text) => [...new Set(text.match(/\{\d\}/g))].sort().join();
  assert.deepEqual([...texts].filter((x) => !Object.hasOwn(de, x)), []); // prettier-ignore
  assert.deepEqual(Object.keys(de).filter((x) => !texts.has(x)), []); // prettier-ignore
  for (const [en, text] of Object.entries(de)) assert.equal(values(text), values(en), en);
});

test('numbers typed with a comma or as nonsense', () => {
  assert.equal(app.toNumber('6,5'), 6.5);
  for (const x of ['', 'abc', '-3', '0', undefined]) assert.equal(app.toNumber(x), 0);
  assert.equal(app.pieceCount(''), 1);
  assert.equal(app.pieceCount('999'), 200);
});

test('what a person typed cannot become HTML', () => {
  assert.doesNotMatch(app.esc(`<img src=x onerror="a('b')">&`), /[<>"']/);
});

test('another saw blade: every gap has its width, and nothing loses its reservation', () => {
  assert.deepEqual(['3,2', '3.2', '0.5', '11', 'x', undefined].map(app.readSawWidth), [3.2, 3.2, 0, 0, 0, 0]);
  const gaps = (cuts, mm) =>
    cuts.forEach(([x, y, l, w], i) =>
      cuts.slice(i + 1).forEach(([X, Y, L, W]) => assert.ok(Math.max(X - x - l, x - X - L, Y - y - w, y - Y - W) >= mm - 1e-6)),
    ); // prettier-ignore
  for (const mm of [2.2, 3.2, 1.85, 8]) {
    fresh([piece(1, 'MDF', 6, 2500, 1250), piece(2, 'MDF', 6, 1213, 640)]);
    const s = app.now(),
      project = (id) => ({ id, name: `P${id}`, let: `P${'AB'[id - 1]}`, on: 1, done: 0, date: '2026-12-30', parts: [], plan: [], used: [], skip: [] }), // prettier-ignore
      [a, b] = (s.projects = [project(1), project(2)]),
      all = () =>
        s.projects.flatMap((pr) => pr.plan.flatMap((x) => x.cuts.map((c) => [pr.id, x.p, c[4], c[5]].join())));
    app.reserveCuts(a, s.stock[0], [400, 300], 9, 1);
    app.reserveCuts(b, s.stock[0], [350, 210], 6, 1);
    app.reserveCuts(a, s.stock[1], [600, 300], 4, 1); // 1213 = 600 + 5 + 600 and hardly more
    app.tidyProjects();
    const before = all().sort();
    app.setSawWidth(mm);
    assert.deepEqual(all().sort(), before);
    for (const p of s.stock) for (const k of app.sheetsOf(p)) if (!k.on.some((o) => o.tight || app.crowded(o.cuts))) gaps(k.on.flatMap((o) => o.cuts), mm); // prettier-ignore
    if (mm < 5) assert.ok(s.projects.every((pr) => pr.plan.every((x) => !x.tight && !app.crowded(x.cuts))));
    // it stays where it is from now on
    const placed = JSON.stringify(s.projects);
    app.tidyProjects();
    assert.equal(JSON.stringify(s.projects), placed);
    // and Find reckons with it
    const lay = app.cutLayout(s.stock[0], [333, 207]);
    gaps(app.cutPlaces(lay, lay.cap), mm);
  }
});

test('a piece may be turned to fit, and the tighter side counts', () => {
  const p = piece(1, 'MDF', 6, 2070, 1400);
  assert.equal(app.slack(p, [2000, 1030]), 70);
  assert.equal(app.slack(p, [2060, 1390]), 10);
  assert.equal(app.slack(p, [2080, 1000]), -10);
});

test('cuts never overlap, never leave the sheet and keep room for the saw', () => {
  for (const [L, W] of [[2800, 2070], [2500, 1250], [1200, 600], [1990, 1020], [1987, 1013]])
    for (const [a, b] of [[1000, 500], [600, 400], [330, 210], [800, 800], [1190, 590], [333, 207]]) {
      const sheet = piece(1, 'MDF', 6, L, W),
        lay = app.cutLayout(sheet, [a, b]),
        cuts = app.cutPlaces(lay, lay.cap);
      assert.equal(cuts.length, lay.cap);
      for (const [x, y, l, w] of cuts) assert.ok(x + l <= L - app.MARGIN + 1e-6 && y + w <= W - app.MARGIN + 1e-6);
      cuts.forEach(([x, y, l, w], i) =>
        cuts.slice(i + 1).forEach(([X, Y, K, H]) => {
          const apart = Math.max(X - (x + l), x - (X + K), Y - (y + w), y - (Y + H));
          assert.ok(apart >= app.KERF - 1e-6, `${L}x${W}, ${a}x${b}: cuts only ${apart} mm apart`);
        }),
      );
    }
}); // prettier-ignore

test('several pieces come from few sheets, and what is missing is said', () => {
  const pool = [piece(1, 'MDF', 6, 2800, 2070), piece(2, 'MDF', 6, 1200, 600, 3)];
  fresh(pool);
  const few = app.planCuts(pool, [1000, 500], 1);
  assert.equal(few.cuts[0].p.id, 2, 'one piece comes from the smallest sheet');
  const many = app.planCuts(pool, [1000, 500], 500);
  assert.ok(many.missing > 0);
  assert.equal(many.cuts.reduce((n, c) => n + c.n * c.times, 0) + many.missing, 500);
});

test('an odd thickness joins the presets only the second time', () => {
  fresh([]);
  const p = piece(1, 'MDF', 17.5, 1000, 500);
  app.learnPresets(p, true);
  assert.ok(!app.materialByName('MDF').t.includes(17.5));
  app.learnPresets(p, true);
  assert.ok(app.materialByName('MDF').t.includes(17.5));
});

test('sizes saved in cm by earlier versions become mm everywhere, and nothing else changes', () => {
  const p = (l, w) => ({ id: 1, m: 'MDF', t: 6.5, l, w, q: 3, no: 'M12', on: 1766000000000 }),
    mats = (full, key) => [{ n: 'MDF', t: [6.5], odd: [17], full: [full], cut: 1.2, buy: { [key]: { m2: 9 }, '6.5|': { m2: 8 } } }],
    old = (f, key, l, w, typed) => ({
      stock: [p(l, w)],
      mats: mats(f, key),
      lastNo: 12,
      form: { ...p(typed, ''), max: l, old: JSON.stringify({ t: 6.5, l: typed, w: '' }) },
      used: { ...p(l, w), n: 1 },
      find: { m: [], t: [6.5], l: typed, w: '', q: 2, odd: { k: 'm', w: 'plight' } },
      sf: { l: typed, w: '', tmp: typed, tmpw: '' },
      label: { id: 1, n: 1, old: 'M12' },
      undo: {
        text: 'Used',
        data: JSON.stringify([[p(l, w)], mats(f, key), ['Shed'], 'Shed', 0]),
        used: JSON.stringify(p(l, w)),
        prev: { text: 'x', data: JSON.stringify([[p(l, w)], [], [], '', 0]) },
      },
      pics: { p1: 'data:' },
    });
  const state = old([280, 207], '6.5|280x207', 199, 102, '62.5');
  app.toMillimetres(state);
  assert.deepEqual(state, { ...old([2800, 2070], '6.5|2800x2070', 1990, 1020, '625'), mm: 1 });
}); // prettier-ignore

test('a piece in an unknown material and location brings both along', () => {
  fresh([]);
  app.learnPresets(piece(1, 'Cork', 5, 1000, 500, 1, 'Attic'));
  assert.deepEqual(app.materialByName('Cork').t, [5]);
  assert.ok(app.now().locs.includes('Attic'));
});

test('similar pieces leave out the piece itself and anything far off', () => {
  const p = piece(1, 'MDF', 6, 2000, 1000);
  fresh([p, piece(2, 'MDF', 6, 1950, 1000), piece(3, 'OSB', 22, 200, 100)]);
  assert.deepEqual(app.similarPieces(p).map((x) => x.id), [2]);
}); // prettier-ignore

test('every piece gets a number of its own, and none is given twice', () => {
  const stock = ['MDF', 'Birch ply', 'Spruce 3-ply', 'Oak panel', 'OSB', 'White chipboard', 'Something else'].map((m, i) => piece(i + 1, m, 10, 1000, 500)); // prettier-ignore
  fresh(stock);
  app.numberStock();
  assert.deepEqual(stock.map((p) => p.no), ['M1', 'P2', 'P3', 'S4', 'O5', 'C6', 'X7']); // prettier-ignore
  app.now().stock.pop();
  assert.equal(app.newNumber('MDF'), 'M8', 'the number of a removed piece stays used');
  stock[0].no = 'P2';
  app.numberStock();
  assert.equal(new Set(app.now().stock.map((p) => p.no.slice(1))).size, 6, 'doubles are sorted out');
  fresh([piece(1, 'MDF', 6, 2800, 2070), { ...piece(2, 'MDF', 6, 2800, 600), no: 'M4' }]);
  app.numberStock();
  assert.deepEqual(app.now().stock.map((p) => p.no), ['M5', 'M4'], 'given numbers stay, a full sheet gets the next one');
}); // prettier-ignore

test('several alike: each has an ending, which stays with it and is never given again', () => {
  const p = { ...piece(1, 'MDF', 19, 1000, 500, 5), no: 'M33' },
    one = { ...piece(2, 'MDF', 6, 1000, 500), no: 'M4' };
  fresh([p, one]);
  assert.equal(app.endsText(one), 'M4', 'the only one has none');
  assert.equal(app.endsText(p), 'M33-1 to M33-5');
  app.takeEnds(p, [2]);
  assert.deepEqual([p.q, app.endsText(p)], [4, 'M33-1, M33-3 to M33-5']);
  app.takeEnds(p, [5]);
  p.q++;
  assert.deepEqual(app.endsOf(p), [1, 3, 4, 6], 'the last one was used, and its ending is not given again');
  assert.equal(app.endsText(app.newestEnds(p, 1)), 'M33-6');
  app.takeEnds(p, [1, 3, 6]);
  assert.equal(app.shortLabel(p), 'M33-4', 'the last one left keeps its ending');
  one.q++;
  assert.equal(app.endsText(one), 'M4-1, M4-2', 'one more: it is the first now');
});

test('several alike: what is reserved stays on its board, and taking a reserved one only swaps', () => {
  const p = { ...piece(1, 'MDF', 19, 1000, 500, 4), no: 'M33' };
  fresh([p]);
  const project = (id) => ({ id, name: 'P' + id, let: 'P' + id, parts: [], plan: [], skip: [], used: [], date: '2026-12-30' }),
    [a, b] = [project(7), project(8)];
  app.now().projects = [a, b];
  app.reservePiece(a, p, 1, [3]);
  app.reservePiece(b, p, 1);
  const at = (pr) => pr.plan.map((s) => app.endOf(p, s));
  assert.deepEqual([at(a), at(b)], [[3], [1]]);
  a.plan = [];
  assert.deepEqual(at(b), [1]);
  app.reservePiece(a, p, 1, [3]);
  // he takes M33-1, although it is reserved for b
  const all = app.sheetsOf(p),
    sheets = app.sheetsToUse(p, 1, undefined, all);
  assert.equal(sheets[0].e, 2);
  app.giveEnds(p, all, sheets, [1]);
  app.useSheets(p, sheets);
  app.takeEnds(p, [1]);
  assert.deepEqual([at(a), at(b), app.endsOf(p)], [[3], [2], [2, 3, 4]]);
  assert.equal(app.freeCount(p), 1);
  assert.deepEqual(app.endsToDrop(p, 1), [4], 'corrected by hand: a free one goes');
  // a backup keeps all of it
  const [back] = app.readProjects([a], new Map([[1, 5]]), {}, [[7, 9]]);
  assert.equal(back.plan[0].e, 3);
}); // prettier-ignore

test('two devices use different ones of several alike, or the last ones while another is added', () => {
  const base = { ...piece(1, 'MDF', 19, 1000, 500, 5), no: 'M33' },
    used = (...ends) => { const p = { ...base }; app.takeEnds(p, ends); return p; }; // prettier-ignore
  const both = app.mergeItem('s', base, used(3), used(2));
  assert.deepEqual([both.q, app.endsOf(both)], [3, [1, 4, 5]]);
  const added = app.mergeItem('s', base, null, { ...base, q: 6 });
  assert.equal(app.endsText(added), 'M33-6');
});

test('only the very same piece counts as a twin', () => {
  const add = (o) => ({ ...piece(9, 'Birch ply', 18, 900, 450), loc: 'A', g: 0, photos: [], note: '', q: 1, ...o });
  const there = { ...add(), id: 1, q: 2, note: '' };
  fresh([there]);
  assert.equal(app.twinOf(add()), there);
  for (const o of [{ m: 'MDF' }, { t: 12 }, { l: 901 }, { loc: 'B' }, { g: 1 }, { note: 'x' }, { photos: ['p1'] }, { q: 199 }])
    assert.equal(app.twinOf(add(o)), undefined);
  app.addToTwin(there, add());
  assert.deepEqual([there.q, there.sq], [3, undefined]);
}); // prettier-ignore

test('reclaimed and new stay apart, and two alike only keep what is true of both', () => {
  const add = (o) => ({ ...piece(9, 'MDF', 19, 900, 450), note: '', ...o });
  const old = { ...add(), id: 1 };
  fresh([old]);
  assert.equal(app.twinOf(add({ re: 1 })), undefined);
  assert.equal(app.twinOf(add({ re: 0 })), old, 'nobody was asked about the old one');
  app.addToTwin(old, add({ re: 0 }));
  assert.equal('re' in old, false, 'not known, never new');
  const cut = { ...add({ re: 1, off: 1 }), id: 1 };
  fresh([cut]);
  assert.equal(app.twinOf(add({ re: 0 })), undefined);
  app.addToTwin(cut, add({ re: 1 }));
  assert.deepEqual([cut.q, cut.re, cut.off], [2, 1, undefined]);
});

test('what was used is remembered, less its offcuts, and survives a backup', () => {
  const own = { ...piece(1, 'MDF', 19, 1000, 500, 3), re: 1, off: 1, no: 'M5' },
    other = piece(2, 'MDF', 6, 1000, 500, 3);
  fresh([own, other]);
  const on = app.logUse(own, 2, { id: 7 });
  app.logOffcut(on, piece(3, 'MDF', 19, 400, 500));
  app.logOffcut(on, piece(4, 'MDF', 19, 100, 100, 2));
  app.logUse(other, 1);
  app.logOffcut(0, own);
  const { uses } = app.now(),
    size = { l: 1000, w: 500 };
  assert.deepEqual(uses, [
    { on, m: 'MDF', t: 19, ...size, q: 2, re: 1, off: 1, no: 'M5', pr: 7, back: 220000 },
    { on: uses[1].on, m: 'MDF', t: 6, ...size, q: 1 },
  ]);
  assert.ok(uses[1].on > on);
  assert.deepEqual(app.readUses(uses, new Map([[7, 1]])), [{ ...uses[0], pr: 1 }, uses[1]]);
  assert.equal('pr' in app.readUses(uses, new Map())[0], false);
  assert.deepEqual(app.readUses([null, 5, { on: 1, m: '<b>', re: 'x' }], new Map()), []);
  assert.deepEqual(app.readUses(undefined, new Map()), []);
});

test('prices: comma or point, and nothing unclear is guessed', () => {
  for (const [typed, price] of [['42,50', 42.5], ['42.5', 42.5], ['1.234,50', 1234.5], ['1,234.50', 1234.5], ['3 €', 3], ['0', 0]])
    assert.equal(app.readPrice(typed), price); // prettier-ignore
  for (const typed of ['1.234', 'abc', '-3', '4,5,6', '']) assert.ok(Number.isNaN(app.readPrice(typed)), typed);
});

test('the list shows the lowest price of a thickness, whatever its sheet size', () => {
  const ply = { n: 'Ply', t: [9, 12], full: [[2500, 1250], [3000, 1500]], buy: { '9|2500x1250': { m2: 43.5 }, '9|3000x1500': { m2: 26.5 } } }; // prettier-ignore
  assert.deepEqual(app.priceFrom(ply, 9), { low: 26.5, several: true });
  assert.equal(app.priceFrom(ply, 12), undefined);
});

test('a backup brings prices along, but only well-formed ones', () => {
  const buy = { '9|2500x1250': { m2: 43.5, no: '400072' }, '19|': { no: 'A1' } };
  assert.deepEqual(app.readBuying({ cut: 1.2, buy }), { cut: 1.2, buy });
  assert.deepEqual(app.readBuying({}), {});
  assert.deepEqual(
    app.readBuying({ cut: '<b>', buy: { '"><b>|': { m2: 1 }, '9|': { m2: 'x', no: 5 }, '8|': null } }),
    {},
  );
});

test('the table for Excel: decimal commas, quotes, and no formulas', () => {
  fresh([{ ...piece(1, 'Birch ply', 6.5, 1250, 600), no: 'P7', note: '=1+1; "x"' }]);
  const row = app.stockCsv().split('\r\n')[1];
  assert.match(row, /^P7;Birch ply;6,5;1250;600;1;/);
  assert.match(row, /"'=1\+1; ""x"""$/);
});

const short = { 'Birch ply': 'B', MDF: 'M', Chipboard: 'C', 'White chipboard': 'W', OSB: 'O', 'Spruce 3-ply': 'S', 'Oak panel': 'K' }; // prettier-ignore
const mats = app.startMaterials();
const thick = (ms) => [...new Set(mats.filter((m) => app.allows(ms, m.n)).flatMap((m) => m.t))].sort((a, b) => a - b);
// materials | thicknesses | size | quantity | ? when something was left open
const brief = (r) =>
  [r.m.map((x) => short[x]).join(''), r.t.join('/'), r.l + (r.w ? 'x' + r.w : ''), r.q > 1 ? 'q' + r.q : '', r.open.length ? '?' : ''].join('|'); // prettier-ignore

test('sentences: every line of sentences.txt', () => {
  const wrong = read('./sentences.txt')
    .split('\n')
    .filter((line) => line.includes(' => '))
    .map((line) => line.split(' => '))
    .map(([said, want]) => [said, want.trim(), brief(app.readSentence(said, mats, thick))])
    .filter(([, want, got]) => want !== got);
  assert.deepEqual(wrong, []);
});

test('sentences in German: every line of sentences-de.txt', () => {
  const wrong = read('./sentences-de.txt')
    .split('\n')
    .filter((line) => line.includes(' => '))
    .map((line) => line.split(' => '))
    .map(([said, want]) => [said, want.trim(), brief(german.readSentence(said, mats, thick, undefined, {}, true))])
    .filter(([, want, got]) => want !== got);
  assert.deepEqual(wrong, []);
});

test('sentences: words that are also names inside JavaScript mean nothing', () => {
  for (const word of ['constructor', 'valueOf', '__proto__', 'hasOwnProperty'])
    assert.equal(brief(app.readSentence(`12 mil ply ${word} 2 by 1 metre`, mats, thick)), 'B|12|2000x1000||', word);
});

test('the backup reminder counts own pieces that are in no backup', () => {
  const day = 864e5,
    now = Date.now(),
    own = (id, daysAgo) => ({ ...piece(id, 'MDF', 6, 1000, 500), on: now - daysAgo * day }),
    due = (stock, more) => {
      app.use({ ...app.freshState(), stock, ...more });
      return app.backupIsDue(app.notBackedUp());
    };
  assert.equal(due([]), false);
  assert.equal(due([own(1, 0)]), false);
  assert.equal(due([own(1, 8)]), true);
  assert.equal(due([1, 2, 3, 4, 5].map((id) => own(id, 0))), true);
  assert.equal(due([piece(1, 'MDF', 6, 1000, 500)]), true, 'entered before dates were kept');
  assert.equal(due([own(1, 20)], { backedAt: now - 10 * day }), false);
  assert.equal(due([{ ...own(1, 20), ed: now - 8 * day }], { backedAt: now - 10 * day }), true);
  assert.equal(
    due([own(1, 20)], {
      backed: new Date(now - 10 * day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    }),
    false,
  );
});

test('the look of a material comes from its name, and unclear names stay plain', () => {
  const looks = {
    solid: ['Oak panel', 'White oak', 'Walnut panel', 'Ash', 'Eichenleimholz', 'Nussbaum', 'Hardwood'],
    ply: ['Birch ply', 'Beech plywood', 'White birch ply', 'Multiplex'],
    ply3: ['Spruce 3-ply', 'Dreischichtplatte'],
    chip: ['Chipboard', 'Oak veneered chipboard'],
    white: ['White chipboard', 'White melamine'],
    mdf: ['MDF', 'Black MDF'],
    osb: ['OSB', 'OSB 3'],
    plain: [
      'Acrylic panel',
      'Fibreglass',
      'Washed panel',
      'Valchromat',
      'Cloakroom boards',
      'Plexiglass',
      'Solid surface',
    ],
  };
  for (const [look, names] of Object.entries(looks))
    for (const name of names) assert.equal(app.woodKind(name), look, name);
  for (const { n } of app.startMaterials()) assert.notEqual(app.woodKind(n), 'plain', n);
});

const part = (id, l, w, q, more) => ({ id, name: '', m: 'MDF', t: 19, l, w, q, cut: 0, got: 0, buy: 0, ...more });
const project = (id, parts, more) => ({
  id,
  name: `Job ${id}`,
  client: '',
  date: '2026-12-29',
  pic: '',
  on: 0,
  done: 0,
  due: '',
  parts,
  plan: [],
  used: [],
  skip: [],
  ...more,
});
const plan = (pr) => {
  const { sheets, missing } = app.checkProject(pr);
  pr.plan = sheets.map((s) => ({ p: s.p.id, cuts: s.cuts }));
  for (const x of pr.parts) x.buy = missing[x.id] || 0;
};

test('different parts share a sheet without overlapping, and none is lost', () => {
  const want = [[1900, 900, 1], [800, 400, 7], [333, 207, 9], [2700, 90, 3], [600, 600, 2]].map(([l, w, n], id) => ({ id, l, w, n })); // prettier-ignore
  const pool = [piece(1, 'MDF', 19, 2800, 2070), piece(2, 'MDF', 19, 1987, 1013, 3)].map((p) => ({ p, q: p.q }));
  const { sheets, missing } = app.planParts(pool, want);
  for (const { p, cuts } of sheets) {
    for (const [x, y, l, w] of cuts) assert.ok(x + l <= p.l - app.MARGIN && y + w <= p.w - app.MARGIN);
    cuts.forEach(([x, y, l, w], i) =>
      cuts
        .slice(i + 1)
        .forEach(([X, Y, L, W]) => assert.ok(Math.max(X - x - l, x - X - L, Y - y - w, y - Y - W) >= app.KERF)),
    );
  }
  for (const x of want)
    assert.equal(sheets.flatMap((s) => s.cuts).filter((c) => c[4] === x.id).length + (missing[x.id] || 0), x.n);
  assert.ok(sheets.filter((s) => s.p.id === 2).length <= 3);
});

test('a long parts list is worked out quickly', () => {
  const pool = Array.from({ length: 40 }, (_, i) => piece(i + 1, 'MDF', 19, 900 + i * 47, 400 + i * 41)).map((p) => ({ p, q: 1 })); // prettier-ignore
  const start = performance.now();
  app.planParts(pool, Array.from({ length: 40 }, (_, id) => ({ id, l: 300 + id * 23, w: 100 + id * 11, n: 8 }))); // prettier-ignore
  assert.ok(performance.now() - start < 3000);
});

test('two projects never count on the same piece, and a plan follows the stock', () => {
  const p = piece(1, 'MDF', 19, 900, 450, 2),
    a = project(1, [part(1, 850, 400, 1)]),
    b = project(2, [part(1, 850, 400, 2)]);
  const s = app.use({ ...app.freshState(), stock: [p], projects: [a, b] });
  plan(a);
  plan(b);
  assert.equal(app.projectStatus(a).planned, 1);
  assert.deepEqual([app.projectStatus(b).planned, app.projectStatus(b).buy], [1, 1]);
  p.q = 1; // one of them was used for something else
  app.tidyProjects();
  assert.equal(app.projectStatus(a).planned, 1);
  assert.deepEqual([app.projectStatus(b).planned, app.projectStatus(b).buy, app.projectStatus(b).open], [0, 1, 1]);
  p.l = 800;
  app.tidyProjects();
  assert.equal(app.projectStatus(a).open, 1, 'too small now');
  s.stock = [];
  app.tidyProjects();
  assert.deepEqual(a.plan, []);
});

test('a reserved piece stays reserved, is cut first, and using it is recorded', () => {
  const p = piece(1, 'MDF', 19, 900, 450, 3),
    small = piece(2, 'MDF', 19, 870, 420),
    a = project(1, [part(1, 850, 400, 1)], { skip: [1] }),
    b = project(2, [part(1, 850, 400, 4)]);
  app.use({ ...app.freshState(), stock: [p, small], projects: [a, b] });
  app.reservePiece(a, p, 2);
  app.tidyProjects();
  assert.deepEqual([a.plan.length, a.skip, app.freeCount(p)], [2, [], 1]);
  assert.equal(app.checkProject(b).elsewhere, 2);
  const { sheets, kept, missing } = app.checkProject(a);
  assert.deepEqual([sheets.map((s) => [s.p.id, s.whole]), kept.map((s) => s.p), missing], [[[1, 1]], [1], {}]);
  a.plan = [...sheets.map((s) => ({ p: s.p.id, cuts: s.cuts, whole: 1 })), ...kept];
  const use = () => app.useSheets(p, app.sheetsToUse(p, 1, a), a).cut;
  assert.equal(use(), 0, 'the one without cuts goes first');
  p.q--;
  assert.equal(use(), 1);
  p.q--;
  assert.deepEqual([a.parts[0].cut, a.plan, a.used], [1, [], [{ m: 'MDF', t: 19, l: 900, w: 450, q: 2 }]]);
  app.reservePiece(b, p, 1);
  p.q = 0;
  app.tidyProjects();
  assert.deepEqual(b.plan, []);
});

const apart = (cuts) =>
  cuts.every(([x, y, l, w], i) =>
    cuts.slice(i + 1).every(([X, Y, L, W]) => Math.max(X - x - l, x - X - L, Y - y - w, y - Y - W) >= app.KERF),
  );
const onSheets = (p) => app.sheetsOf(p).map((k) => k.on.flatMap((o) => o.cuts));

test('a cut of a known size reserves only that, and the rest is free for others', () => {
  const p = piece(1, 'MDF', 19, 2500, 1250),
    a = project(1, []),
    b = project(2, []),
    c = project(3, [part(1, 800, 400, 2)]);
  app.use({ ...app.freshState(), stock: [p], projects: [a, b, c] });
  // the later project first, so the order of the list doesn't matter
  assert.equal(app.reserveCuts(b, p, [800, 300], 1, 1), false);
  assert.equal(app.reserveCuts(a, p, [1000, 600], 1, 1), false);
  app.tidyProjects();
  assert.deepEqual([a.parts[0].q, a.plan.length, b.plan.length, app.freeCount(p)], [1, 1, 1, 1]);
  const [cuts] = onSheets(p);
  assert.ok(cuts.length === 2 && apart(cuts));
  // a plan goes around them
  const { sheets, missing } = app.checkProject(c);
  assert.deepEqual([sheets.length, missing], [1, {}]);
  assert.ok(apart([...cuts, ...sheets[0].cuts]));
  // the same size again for the same project: one more of that part, on the same sheet
  app.reserveCuts(a, p, [1000, 600], 1, 1);
  app.tidyProjects();
  assert.deepEqual([a.parts.length, a.parts[0].q, a.plan.length, a.plan[0].cuts.length], [1, 2, 1, 2]);
  // too much is never refused, only marked
  assert.equal(app.reserveCuts(c, p, [2400, 1100], 1, 1), true);
  app.tidyProjects();
  assert.equal(c.plan[0].tight, 1);
  a.plan = b.plan = [];
  app.tidyProjects();
  assert.equal(c.plan[0].tight, undefined, 'fits after all');
  assert.equal(app.freeCount(p), 1);
  // the rest by hand
  app.reservePiece(b, p, 1);
  app.tidyProjects();
  assert.deepEqual([b.plan.length, c.plan.length, app.freeCount(p)], [1, 1, 0]);
});

test('every reserved cut has a label of its own that stays, and none is given twice', () => {
  const p = piece(1, 'MDF', 19, 2500, 1250),
    a = { ...project(1, []), name: 'Murphy bed wall' },
    b = { ...project(2, []), name: 'Mobile bar' },
    c = { ...project(3, []), name: 'Übergröße' },
    labels = (pr) => pr.plan.flatMap((s) => s.cuts.map((x) => app.cutLabel(pr, x))).sort();
  app.use({ ...app.freshState(), stock: [p], projects: [a, b, c] });
  app.reserveCuts(a, p, [600, 400], 3, 1);
  app.reserveCuts(a, p, [500, 300], 1, 1);
  app.reserveCuts(b, p, [300, 200], 2, 1);
  app.tidyProjects();
  assert.deepEqual([labels(a), labels(b), c.let], [['MB1', 'MB2', 'MB3', 'MB4'], ['MO1', 'MO2'], 'UB']);
  // one is cut: the others keep theirs, also on the offcut, where all of them find room
  const [k] = app.sheetsOf(p),
    { waiting, taken } = app.useSheets(p, [k], a, (o, x) => o.pr === a && (!x || x[5] === 2)),
    [rest] = app.restsOf(p, taken, waiting);
  assert.equal(taken.length, 1);
  assert.ok(rest[0] * rest[1] > 2500 * 1250 * 0.7);
  const off = piece(2, 'MDF', 19, rest[0], rest[1]);
  app.now().stock = [off];
  assert.deepEqual(app.moveWaiting(off, waiting).rest, []);
  app.tidyProjects();
  assert.deepEqual(
    [labels(a), labels(b)],
    [
      ['MB1', 'MB3', 'MB4'],
      ['MO1', 'MO2'],
    ],
  );
  assert.ok(apart(onSheets(off)[0]));
  // released and reserved again, or a new project after the old one is deleted: new numbers
  a.plan = [];
  app.tidyProjects();
  app.reserveCuts(a, off, [500, 300], 1, 1);
  app.tidyProjects();
  assert.deepEqual(labels(a), ['MB5']);
  const d = { ...project(4, []), name: 'Murphy bed' };
  app.now().projects = [b, d];
  app.reserveCuts(d, off, [500, 300], 1, 1);
  app.tidyProjects();
  assert.deepEqual(labels(d), ['MB6']);
});

test('after 999 pieces the numbers go on with a second letter, never with one that was there', () => {
  fresh([]);
  const all = Array.from({ length: 2100 }, () => app.newNumber('MDF'));
  assert.equal(new Set(all).size, 2100);
  assert.deepEqual([all[998], all[999], all[1998]], ['M999', 'MX1', 'MZ1']);
  assert.ok(all.every((x) => x.length <= 5));
  assert.equal(app.digitsOf('MX1'), 1000);
});

test('of several alike, shared sheets stay shared and untouched ones are used first', () => {
  const p = piece(1, 'MDF', 19, 2500, 1250, 3),
    list = [1, 2, 3].map((id) => project(id, []));
  app.use({ ...app.freshState(), stock: [p], projects: list });
  for (const pr of list) app.reserveCuts(pr, p, [800, 300], 1, 1);
  app.tidyProjects();
  assert.deepEqual(onSheets(p).map((c) => c.length), [3, 0, 0]); // prettier-ignore
  app.tidyProjects();
  assert.deepEqual(onSheets(p).map((c) => c.length), [3, 0, 0]); // prettier-ignore
  const used = app.useSheets(p, app.sheetsToUse(p, 1), undefined);
  assert.deepEqual([used.waiting, used.lost], [[], []]);
});

test('after a cut, what others reserved moves to the offcut, as far as it fits', () => {
  const p = piece(1, 'MDF', 19, 2500, 1250),
    a = project(1, []),
    b = project(2, []);
  const s = app.use({ ...app.freshState(), stock: [p], projects: [a, b] });
  app.reserveCuts(a, p, [1000, 600], 1, 1);
  app.reserveCuts(b, p, [800, 300], 1, 1);
  app.reserveCuts(b, p, [1100, 500], 1, 1);
  app.tidyProjects();
  const { cut, waiting } = app.useSheets(p, app.sheetsToUse(p, 1, a), a);
  assert.deepEqual([cut, a.parts[0].cut, a.plan, b.plan], [1, 1, [], []]);
  const small = piece(2, 'MDF', 19, 900, 400),
    exact = piece(3, 'MDF', 19, 1100, 500);
  s.stock = [small, exact];
  const first = app.moveWaiting(small, waiting);
  assert.deepEqual([first.moved, first.rest.length, first.rest[0].cuts.length], [['Job 2'], 1, 1]);
  const second = app.moveWaiting(exact, first.rest);
  assert.deepEqual([second.moved, second.rest], [['Job 2'], []]);
  app.tidyProjects();
  assert.deepEqual([b.plan.map((x) => x.p), app.projectStatus(b).planned], [[2, 3], 2]);
});

test('offcuts first, then sheets that are started, then new ones, and last what is reserved', () => {
  const full = piece(1, 'MDF', 19, 2800, 2070, 2),
    off = piece(2, 'MDF', 19, 900, 450),
    off2 = piece(3, 'MDF', 19, 950, 450),
    a = project(1, [part(1, 850, 400, 4)]),
    b = project(2, []);
  app.use({ ...app.freshState(), stock: [full, off, off2], projects: [a, b] });
  const from = (cuts) => cuts.map((c) => c.p.id);
  assert.deepEqual(from(app.planCuts([full, off, off2], [850, 400], 4).cuts), [2, 3, 1]);
  assert.deepEqual(app.checkProject(a).sheets.map((x) => [x.p.id, x.cuts.length]), [[2, 1], [3, 1], [1, 2]]); // prettier-ignore
  app.reserveCuts(b, full, [500, 500], 1, 1);
  app.reservePiece(b, off, 1);
  app.tidyProjects();
  assert.equal(app.checkProject(a).sheets.at(-1).taken.length, 1, 'the one that is started');
  assert.deepEqual(from(app.planCuts([full, off, off2], [850, 400], 2).cuts), [3, 1]);
});

test('the shopping list adds up projects, as parts or as full sheets', () => {
  const list = [project(1, [part(1, 800, 400, 2, { buy: 2 })]), project(2, [part(1, 800, 400, 3, { buy: 1 }), part(2, 3000, 100, 1, { m: 'Oak panel', t: 27, buy: 1 })])]; // prettier-ignore
  app.use({ ...app.freshState(), stock: [], projects: list });
  const groups = app.shoppingList(list);
  assert.equal(
    app.shoppingText(groups),
    'MDF, 19 mm  (404333)\n3x  800 × 400 mm\n\nOak panel, 27 mm  (580490)\n1x  3000 × 100 mm',
  );
  assert.equal(
    app.shoppingText(groups, true),
    'MDF, 19 mm\n1x  2800 × 2070 mm  (400497)\n\nOak panel, 27 mm\n1x  3000 × 100 mm',
  );
  assert.equal(app.fullSheetsFor({ m: 'MDF', t: 19, rows: [{ l: 2900, w: 100, n: 1 }] }), undefined);
});

test('a full sheet on the shopping list is one sheet to buy, with its own price and nothing to cut', () => {
  const sheet = part(3, 2800, 2070, 2, { buy: 2 }),
    only = [project(1, [sheet])],
    both = [project(1, [sheet, part(1, 800, 400, 2, { buy: 2 })])],
    state = app.freshState(),
    mdf = state.mats.find((m) => m.n === 'MDF');
  mdf.cut = 2;
  mdf.buy = { '19|2800x2070': { m2: 10, no: 'S1' }, '19|cut': { m2: 20, no: 'C1' } };
  app.use({ ...state, stock: [], projects: only });
  const area = 2.8 * 2.07;
  assert.equal(app.shoppingText(app.shoppingList(only)), 'MDF, 19 mm\n2x  2800 × 2070 mm  (S1)');
  assert.equal(app.shoppingText(app.shoppingList(only), true), 'MDF, 19 mm\n2x  2800 × 2070 mm  (S1)');
  assert.ok(Math.abs(app.estimate(app.shoppingList(only)[0]).sum - 2 * area * 10) < 1e-6);
  // with parts to cut, the sheet keeps its price
  assert.equal(app.shoppingText(app.shoppingList(both), true), 'MDF, 19 mm\n3x  2800 × 2070 mm  (S1)');
  assert.equal(
    app.shoppingText(app.shoppingList(both)),
    'MDF, 19 mm  (C1)\n2x  2800 × 2070 mm  (S1)\n2x  800 × 400 mm',
  );
  const e = app.estimate(app.shoppingList(both)[0]);
  assert.ok(Math.abs(e.sum - (2 * area * 10 + 2 * 0.32 * 20 + 2 * 1.2 * 2)) < 1e-6);
});

test('projects in a backup keep their plan, and nothing malformed gets through', () => {
  const good = project(7, [part(3, 850, 400, 2)], {
    plan: [{ p: 12, cuts: [[0, 0, 850, 400, 3]] }],
    skip: [12, 99],
    client: 'Ms Oak',
    pic: 'p1',
    done: 1,
    due: '2027-01-05',
    used: [{ m: 'MDF', t: 19, l: 900, w: 450, q: 2 }],
  });
  good.plan.push({ p: 12, cuts: [], whole: 1 });
  const [pr] = app.readProjects([good], new Map([[12, 1]]), { p1: 'x' }, [[7, 1]]);
  assert.deepEqual(pr, { ...good, id: 1, plan: good.plan.map((s) => ({ ...s, p: 1 })), skip: [1] });
  const bad = app.readProjects([{ date: '2026-99-01', pic: 'constructor', parts: [{ id: 1 }, part(2, 500, 'x', 1)], plan: [{ p: 12, cuts: [['a', 0, 1, 1, 1]] }] }], new Map([[12, 1]]), {}); // prettier-ignore
  assert.deepEqual([bad[0].parts, bad[0].plan[0].cuts, bad[0].pic], [[], [], '']);
  assert.match(bad[0].date, /^\d{4}-\d\d-\d\d$/);
  assert.deepEqual(app.readProjects(undefined, new Map(), {}), []);
});

test('the rough price: per m² where cut to size has a price, otherwise whole sheets, and it says what is missing', () => {
  const mdf = (more) => ({ n: 'Board', t: [19], full: [[2800, 2070]], ...more }),
    group = { m: 'Board', t: 19, rows: [{ l: 1000, w: 500, n: 4, from: [] }] },
    cost = (more, full) => {
      app.use({ ...app.freshState(), mats: [mdf(more)] });
      return app.estimate(group, full);
    };
  assert.equal(cost({}), undefined);
  const both = { cut: 2, buy: { '19|2800x2070': { m2: 10 }, '19|cut': { m2: 15 } } };
  assert.deepEqual(cost(both), { sum: 2 * 15 + 6 * 2, m2: 2, sheets: 0, metres: 6, sawing: 12 });
  assert.equal(cost(both, true).sum, 57.96);
  const sheet = cost({ buy: { '19|2800x2070': { m2: 10 } } });
  assert.deepEqual([sheet.sum, sheet.sheets, sheet.metres], [57.96 + 6, 1, 6]);
  assert.equal(cost({ buy: { '19|2800x2070': { m2: 10 }, '19|cut': { m2: 40 } } }).cheaper, 57.96);
  const { sum, unpriced } = app.estimateAll([group, { ...group, t: 12 }]);
  assert.deepEqual([sum, unpriced], [86, 4]);
  assert.deepEqual([41, 41.2, 999, 1250, 1234567].map(app.aboutPrice), [
    'about €41',
    'about €42',
    'about €999',
    'about €1.250',
    'about €1.234.567',
  ]);
  assert.deepEqual([4.5, 1234.5, 100].map(app.priceText), ['4,50', '1.234,50', '100,00']);
  assert.equal(app.readPrice(app.priceText(1234.5)), 1234.5);
  assert.deepEqual(app.readBuying({ buy: { '19|cut': { m2: 15, no: '7' } } }).buy, { '19|cut': { m2: 15, no: '7' } });
});

test('prices come from the list until someone types their own, and the list is well-formed', () => {
  const mdf = app.startMaterials().find((m) => m.n === 'MDF');
  app.use({ ...app.freshState(), mats: [mdf] });
  const [listed] = app.LIST_PRICES.MDF[19].cut;
  assert.deepEqual(app.priceOf(mdf, '19|cut'), { m2: listed, no: '404333' });
  const e = app.estimate({ m: 'MDF', t: 19, rows: [{ l: 800, w: 400, n: 2, from: [] }] });
  assert.ok(Math.abs(e.sum - (0.64 * listed + 2.4)) < 1e-6);
  // 8 mm is not sold cut to size: the whole sheet, and the cuts
  const thin = app.estimate({ m: 'MDF', t: 8, rows: [{ l: 800, w: 400, n: 2, from: [] }] });
  assert.ok(thin.sheets === 1 && Math.abs(thin.sum - (5.796 * app.LIST_PRICES.MDF[8]['2800x2070'][0] + 2.4)) < 1e-6);
  // an own price wins and leaves the number alone; the list's own price, or nothing, is not kept
  app.setOwnPrice(mdf, '19|cut', 'm2', 20);
  assert.deepEqual([mdf.buy, app.priceOf(mdf, '19|cut')], [{ '19|cut': { m2: 20 } }, { m2: 20, no: '404333' }]);
  for (const x of [listed, undefined]) {
    app.setOwnPrice(mdf, '19|cut', 'm2', x);
    assert.deepEqual([mdf.buy, app.priceOf(mdf, '19|cut').m2], [{}, listed]);
  }
  app.setOwnPrice(mdf, '19|cut', 'm2', 0);
  assert.equal(app.priceOf(mdf, '19|cut').m2, 0);
  assert.deepEqual(app.priceOf({ n: 'Board', as: 'MDF' }, '6|2800x2070').no, '400094');
  assert.deepEqual(app.listPrice({ n: 'constructor' }, '19|cut'), {});
  // every thickness and sheet size in the list is one the app starts with, except oak, which has no sheet size there
  for (const [n, thicknesses] of Object.entries(app.LIST_PRICES)) {
    const m = app.startMaterials().find((m) => m.n === n);
    for (const [t, sizes] of Object.entries(thicknesses)) {
      assert.ok(m.t.includes(+t), `${n} ${t}`);
      for (const [size, [m2, no]] of Object.entries(sizes)) {
        assert.ok(size === 'cut' || !m.full.length || m.full.some((f) => f.join('x') === size), `${n} ${t} ${size}`);
        assert.ok(m2 > 4 && m2 < 250 && /^\d{6}$/.test(no));
      }
    }
  }
  const all = Object.values(app.LIST_PRICES).flatMap((x) =>
    Object.values(x).flatMap((y) => Object.values(y).map((z) => z[1])),
  );
  assert.equal(new Set(all).size, all.length);
});

test('the weekly check reads the price list and takes over only what is certain', () => {
  const page = readPage(
    `<b>MDF-Platte V20 Roh</b><br>19 mm, 280 x 207 cm<div>Art. Nr.: 400497</div><b>1.088,68 €</b> /Stck<span>(16,30 € /1 m²)</span> inkl. MwSt.
     <b>MDF-Platte V20 Roh</b> 19 mm, Zuschnitt n. Maßvorgabe<div>Art. Nr.: 404333</div>22,80 € /m²&nbsp;inkl. MwSt.`,
  );
  assert.deepEqual([page.get('400497').m2, page.get('404333').m2], [16.3, 22.8]);
  assert.deepEqual(compare('19', '2800x2070', [15.3, '400497'], page), { m2: 16.3 });
  assert.deepEqual(compare('19', 'cut', [22.8, '404333'], page), {});
  // gone, another thickness, another size, sheet instead of cut, a leap
  for (const x of [
    ['19', 'cut', [22.8, '1']],
    ['9', '2800x2070', [15.3, '400497']],
    ['19', '2500x1250', [15.3, '400497']],
    ['19', 'cut', [15.3, '400497']],
    ['19', '2800x2070', [8, '400497']],
  ])
    // prettier-ignore
    assert.ok(compare(...x, page).problem, x.join());
});

test('two devices changed the same thing: nothing is lost, and pieces are counted, not overwritten', () => {
  const base = { id: 1, m: 'MDF', t: 6, l: 1000, w: 500, q: 5, loc: 'Workshop', note: '' },
    merge = (mine, theirs, kind = 's', from = base) => app.mergeItem(kind, from, mine, theirs);
  // different details both stay; of the same one, the last to arrive stays
  const both = merge({ ...base, loc: 'Shed' }, { ...base, note: 'Scratched' });
  assert.deepEqual([both.loc, both.note], ['Shed', 'Scratched']);
  assert.equal(merge({ ...base, loc: 'Shed' }, { ...base, loc: 'Attic' }).loc, 'Shed');
  // one used 1, the other 2
  assert.equal(merge({ ...base, q: 4 }, { ...base, q: 3 }).q, 2);
  assert.equal(merge({ ...base, q: 4 }, { ...base, q: 4 }).q, 3);
  // together more than there were: none is left
  assert.equal(merge({ ...base, q: 1 }, { ...base, q: 2 }), null);
  // used up here, changed there: it is gone. Two more were added there: those are left
  assert.equal(merge(null, { ...base, loc: 'Shed' }), null);
  assert.equal(merge(null, { ...base, q: 7 }).q, 2);
  assert.equal(merge({ ...base, q: 7 }, null).q, 2);
  // new on one side, or brought back by Undo
  assert.deepEqual(merge(base, null, 's', null), base);
  // a price per metre is no count
  assert.equal(merge({ n: 'MDF', t: [6], full: [], cut: 3 }, { n: 'MDF', t: [6, 8], full: [], cut: 4 }, 'm', { n: 'MDF', t: [6], full: [], cut: 1 }).cut, 3); // prettier-ignore
  assert.deepEqual(merge({ n: 'MDF', t: [4, 6] }, { n: 'MDF', t: [6, 8] }, 'm', { n: 'MDF', t: [6] }).t, [4, 6, 8]);
});

test('two devices changed the same project: parts, cuts and reservations of both stay', () => {
  const side = { id: 1, name: 'Side', m: 'MDF', t: 6, l: 400, w: 300, q: 2, cut: 0, got: 0, buy: 0 },
    old = [0, 0, 400, 300, 1, 1],
    base = { id: 9, name: 'Bed', parts: [side], plan: [{ p: 5, cuts: [old] }], used: [], skip: [] },
    mine = { ...base, name: 'Big bed', parts: [{ ...side, q: 3 }, { ...side, id: 2 }], plan: [{ p: 5, cuts: [old, [405, 0, 400, 300, 1, 41]] }, { p: 6, cuts: [], whole: 1 }] }, // prettier-ignore
    theirs = { ...base, parts: [{ ...side, q: 3, name: 'Side panel' }], plan: [{ p: 5, cuts: [old, [0, 305, 400, 300, 1, 81]] }] }, // prettier-ignore
    out = app.mergeItem('p', base, mine, theirs);
  assert.equal(out.name, 'Big bed');
  assert.deepEqual(out.parts.map((x) => [x.id, x.name, x.q]), [[1, 'Side panel', 4], [2, 'Side', 2]]); // prettier-ignore
  assert.deepEqual(out.plan.flatMap((s) => s.cuts.map((c) => c[5])).sort(), [1, 41, 81]);
  assert.equal(out.plan.filter((s) => s.whole).length, 1);
  // the same outcome when it is done once more, so two devices don't correct each other forever
  assert.equal(app.canon(app.mergeItem('p', out, out, out)), app.canon(out));
});

test('ids are never given twice and grow', () => {
  const ids = Array.from({ length: 5000 }, app.newId);
  assert.equal(new Set(ids).size, 5000);
  assert.ok(ids.every((x, i) => Number.isSafeInteger(x) && (!i || x > ids[i - 1])));
});

test('how long ago: calendar days, then weeks, months and years, never hours', () => {
  const now = new Date(),
    ago = (y, m, d) => app.timeAgo(new Date(now.getFullYear() - y, now.getMonth() - m, now.getDate() - d, 23, 59));
  assert.deepEqual(
    [0, 1, 3, 6, 8, 20].map((d) => ago(0, 0, d)),
    ['today', 'yesterday', '3 days ago', '6 days ago', 'last week', '2 weeks ago'],
  );
  assert.match(ago(0, 5, 0), /^[45] months ago$/); // 4 when that month has no such day
  assert.equal(ago(1, 0, 3), 'over a year ago');
  assert.equal(ago(3, 0, 3), '3 years ago');
});

test('a RAL code is read however it is typed, and only if there is such a colour', () => {
  for (const x of ['7016', 'RAL 7016', 'ral7016', ' RAL-7016 ']) assert.equal(app.readRal(x), '7016');
  for (const x of ['', undefined, '701', '70160', '7099', 'toString', '7016 matt']) assert.equal(app.readRal(x), '');
  for (const x of ['1016', 'sulfur', 'Schwefel', 'schwefelgelb', 'gelb schwef'])
    assert.deepEqual(app.findRal(x), ['1016']);
  assert.equal(app.findRal('SCHW')[0], '1016');
  assert.deepEqual(app.findRal('gruenbeige'), app.findRal('Grünbeige'));
  assert.ok(app.findRal('schwarz').includes('9005'));
  for (const x of ['', 'x', '7099', 'zzz', undefined]) assert.deepEqual(app.findRal(x), []);
  assert.deepEqual([app.readColour('clear'), app.readColour('x')], ['clear', '']);
  assert.equal(app.ralInName('White RAL 9010, matt'), '9010');
  assert.equal(app.ralInName('White 9010'), '');
  assert.equal(app.ralText('7016'), 'RAL 7016 Anthracite grey');
  assert.equal(app.ralText(undefined), '');
  assert.equal(Object.keys(app.RAL).length, 216);
  for (const code in app.RAL) assert.match(app.RAL[code], /^#[0-9a-f]{6} [A-Z][^|]+\|[A-Z][^|"]+$/);
});

test('colours fall into the groups of the filter, those in between into several, and none is left out', () => {
  const groups = { 9010: 'white', 9005: 'black', 7016: 'grey', 9006: 'grey', 8011: 'brown', 5010: 'blue', 6001: 'green', 1016: 'yellow', 2004: 'orange', 3020: 'red', 3015: 'red pink', 4010: 'red pink violet', 4008: 'red violet', 5018: 'blue green', 1015: 'white beige', clear: 'clear' }; // prettier-ignore
  for (const code in groups) assert.equal(app.colourGroups(code).join(' '), groups[code], code);
  for (const code in app.RAL) assert.ok(app.colourGroups(code).length, code);
  assert.deepEqual(app.colourGroups(undefined), []);
});

test('a colour in words falls into the groups it names, in both languages', () => {
  for (const [text, ...groups] of [
    ['dark green', 'green'],
    ['Dunkelgrün', 'green'],
    ['weinrot', 'red'],
    ['rötlich braun', 'red', 'brown'],
    ['off-white', 'white'],
    ['farblos', 'clear'],
    ['something bored'],
    [''],
    [undefined],
  ])
    assert.deepEqual([...app.wordGroups(text)], groups, text);
});

test('the rainbow has every colour once, in bands from red to black, without jumps from light to dark', () => {
  const { RAINBOW, rainbowBand, RAL } = app,
    bands = RAINBOW.map(rainbowBand);
  assert.deepEqual([...RAINBOW].sort(), Object.keys(RAL).sort());
  assert.deepEqual(
    bands.filter((b, i) => b !== bands[i - 1]),
    ['red', 'orange', 'yellow', 'green', 'turquoise', 'blue', 'violet', 'pink', 'brown', 'grey'],
  );
  // traffic colours, as everybody knows them, then a brown, white, a grey and black
  const known = ['3020', '2009', '1023', '6024', '5018', '5017', '4008', '4010', '8017', '9010', '7016', '9005'];
  assert.deepEqual([...known].sort((a, b) => RAINBOW.indexOf(a) - RAINBOW.indexOf(b)), known); // prettier-ignore
  assert.equal(RAINBOW.at(-1), '9005');
  // in his own words it stands with those it is like, and what is no colour comes last
  const sorted = [{ ral: '3020' }, { col: 'dark green' }, { col: 'dunkelblau' }, { col: 'rötlich braun' }, { ral: '9010' }, { col: 'schwarz' }, { ral: 'clear' }, { col: 'like the door' }]; // prettier-ignore
  assert.deepEqual(
    [...sorted].reverse().sort((a, b) => app.colourPlace(a) - app.colourPlace(b)),
    sorted,
  );
});

test('saved colours from a backup: each once, and only what is a colour', () => {
  const plain = (x) => JSON.parse(JSON.stringify(x));
  assert.deepEqual(
    plain(app.readSaved([{ c: '3003', on: 5, x: 1 }, { c: '3003', on: 6 }, { c: 'clear' }, { c: '<b>' }, null])),
    [{ c: '3003', on: 5 }],
  );
  assert.deepEqual(plain(app.readSaved('no')), []);
});

test('a RAL colour in the other systems', () => {
  assert.deepEqual(app.colourValues('1016'), [['CMYK', '0 8 77 5']]); // prettier-ignore
  assert.deepEqual(app.colourValues('7004'), [['CMYK', '0 0 0 39']]); // prettier-ignore
  for (const code in app.RAL) for (const [, x] of app.colourValues(code)) assert.doesNotMatch(x, /NaN|-/);
});

test('a barcode counts only with the right check digit, and American ones get their 0', () => {
  assert.equal(app.readEan('4003530158407'), '4003530158407');
  assert.equal(app.readEan(' 4 003530 158407 '), '4003530158407');
  assert.equal(app.readEan('036000291452'), '0036000291452');
  assert.equal(app.readEan('96385074'), '96385074');
  for (const x of ['4003530158408', '400353015840', '0000000000000', 'M33', '', undefined])
    assert.equal(app.readEan(x), '', String(x));
});

test('what a public list says about a product fills in name and size, and nothing where there is no name', () => {
  const guess = (product_name, brands, quantity) => ({ ...app.guessFrom({ product_name, brands, quantity }) });
  assert.deepEqual(guess('PU-Satin', 'Capacryl, Caparol', '2,5 l'), {
    name: 'Capacryl PU-Satin',
    amt: '2.5',
    unit: 'l',
  });
  assert.deepEqual(guess('Weißlack 750 ml', ''), { name: 'Weißlack', amt: '750', unit: 'ml' });
  assert.deepEqual(guess('SPAX Senkkopf 4,5 x 50 mm', 'Spax'), { name: 'SPAX Senkkopf', d: 4.5, len: 50 });
  assert.equal(guess('Box 300 x 200', 'X').len, undefined);
  assert.equal(app.guessFrom({ brands: 'Spax' }), null);
  assert.equal(app.guessFrom(undefined), null);
});

test('hardware and paint: similar names are worth a question, real differences are not', () => {
  const paint = (name, more) => ({ k: 'bucket', name, ml: 10000, len: 0, d: 0, no: '', ...more }),
    piece = (name) => ({ k: 'piece', name, ml: 0, len: 0, d: 0, no: '' }),
    box = (name, d, len) => ({ k: 'box', name, ml: 0, len, d, no: '' }),
    alike = (a, b) => app.similarSupplies(a, [b]).length === 1 && app.similarSupplies(b, [a]).length === 1;
  for (const [a, b] of [
    ['White paint', 'white  Paint'],
    ['White paint', 'Paint, white'],
    ['White paint', 'Whitepaint 10 l'],
    ['White paint', 'Whte paint'],
    ['White paint', 'White wall paint'],
    ['Capacryl PU-Satin', 'Caparol Capacryl PU Satin'],
    ['Weißlack', 'Weiss Lack'],
    ['Möbelöl', 'Moebeloel'],
    ['White paint RAL 9010', 'White paint'],
  ])
    assert.ok(alike(paint(a), paint(b)), `${a} = ${b}`);
  for (const [a, b] of [
    ['White paint', 'Blue paint'],
    ['White wall paint', 'White ceiling paint'],
    ['Oak stain', 'Ash stain'],
    ['10', '20'],
  ])
    assert.ok(!alike(paint(a), paint(b)), `${a} is not ${b}`);
  const white = paint('White paint', { type: 'lacquer', sheen: 'satin', ral: '9010', base: 'water', no: 'A1' });
  assert.ok(alike(white, paint('White paint')), 'not said is no difference');
  for (const more of [
    { ml: 2500 },
    { ral: '9016' },
    { base: 'solvent' },
    { no: 'A2' },
    { k: 'can' },
    { type: 'wall' },
    { sheen: 'matt' },
  ])
    assert.ok(!alike(white, { ...white, ...more }), JSON.stringify(more));
  assert.ok(alike(white, { ...white, k: 'tin' }), 'a tin or a bucket is no other paint');
  assert.ok(alike(white, paint('Something else', { no: 'A1' })), 'the same item number');
  assert.ok(alike(paint('Black 400 ml', { k: 'can', ml: 400 }), paint('Black', { k: 'can', ml: 400 })));
  assert.ok(alike(piece('Butt hinge 60 mm'), piece('Butt hinges 60mm')));
  assert.ok(!alike(piece('Butt hinge 60 mm'), piece('Butt hinge 80 mm')));
  assert.ok(alike(box('Screws', 4, 50), box('Wood screws', 4, 50)));
  assert.ok(alike(box('Screws', 4, 50), box('Screw', 0, 50)));
  assert.ok(!alike(box('Screws', 4, 50), box('Screws', 4, 60)));
  assert.ok(!alike(piece('Screws'), box('Screws', 4, 50)));
  const list = ['White paint matt indoor', 'White paint', 'White paint matt', 'White paint B', 'Blue'].map((n) =>
    paint(n),
  );
  assert.deepEqual(
    app.similarSupplies(paint('white paint'), list).map((s) => s.name),
    ['White paint', 'White paint matt', 'White paint B'],
    'the closest first, three at most',
  );
});

test('small buckets from before there were tins become tins, once', () => {
  const now = Date.UTC(2027, 0, 3),
    of = (...list) =>
      app.bucketsToTins(list.map(([k, ml, on, ed]) => ({ k, ml, on, ...(ed && { ed }) }))).map((s) => s.k);
  assert.deepEqual(of(['bucket', 750, 1], ['bucket', 1000], ['bucket', 1001, 1], ['can', 400, 1], ['piece', 0, 1]), [
    'tin',
    'tin',
    'bucket',
    'can',
    'piece',
  ]);
  assert.deepEqual(of(['bucket', 750, 1, now], ['bucket', 500, now]), ['bucket', 'bucket'], 'said so since then');
});

test('paint in a row: no container ever touches another, and none jumps', () => {
  const all = [['bucket', 10000], ['bucket', 5000], ['tin', 2500], ['tin', 750], ['tin', 375], ['tin', 125], ['can', 400], ['can', 400], ['bucket', 1000000], ['bucket', 2500]], // prettier-ignore
    sizes = all.map(([k, ml]) => {
      const { w, d, ears } = app.containerPile(k, ml, 3);
      return { w: w * 0.5, d: d * 0.5, ears: ears * 0.5 };
    }),
    mixed = (n) => sizes.map((e, i) => [Math.sin((i + 1) * n * 7.7), e]).sort(([a], [b]) => a - b).map(([, e]) => e), // prettier-ignore
    ways = Array.from({ length: 90 }, (_, i) => [Math.cos(i * 4 * (Math.PI / 180)), Math.sin(i * 4 * (Math.PI / 180))]);
  for (const row of [sizes, [...sizes].reverse(), mixed(3), mixed(4), mixed(5), [...sizes, ...mixed(6), ...mixed(7)]]) {
    let before;
    for (let n = 0; n <= (row.length - 1) * 50; n++) {
      const spots = app.containerRow(row, n / 50);
      assert.equal(
        Math.hypot(...(n % 50 ? [0] : [spots[n / 50][0], spots[n / 50][2]])),
        0,
        'the middle one looks straight ahead',
      );
      for (const [i, p] of spots.entries())
        for (let j = i + 1; p && spots[j]; j++) {
          const q = spots[j],
            gap = Math.max(...ways.map(([x, z]) => (q[0] - p[0]) * x + (q[1] - p[1]) * z - app.ovalReach(row[i], p[2], x, z) - app.ovalReach(row[j], q[2], x, z))); // prettier-ignore
          assert.ok(gap > 2, `${i} and ${j} at ${n / 50}: ${gap}`);
        }
      if (before)
        spots.forEach((p, i) => {
          if (!p || !before[i] || Math.abs(p[0]) > 260) return;
          const far = Math.hypot(p[0] - before[i][0], p[1] - before[i][1]);
          assert.ok(far < 20, `${i} moves ${far} px at ${n / 50}`);
        });
      before = spots;
    }
  }
  assert.deepEqual(app.containerRow(sizes.slice(0, 1), 0).length, 1);
  // several alike: a group, the one in front looks straight ahead, none touches another, all within what they say they take up
  for (const [k, ml] of all)
    for (const many of [2, 3])
      for (const seed of [1, 2, 9, 1767268800000]) {
        const { each, w, d, h, span } = app.containerPile(k, ml, many, seed),
          one = app.containerSize(k, ml),
          lean = { ...one, ears: 0 };
        assert.equal(each.length, many);
        assert.equal(h, one.h);
        assert.ok(span <= w + 0.1 && each[0][2] === 0 && each.every(([, z]) => z <= each[0][1]));
        each.forEach(([x, z, a], i) => {
          for (const [X, Z] of ways)
            assert.ok(
              x * X + z * Z + app.ovalReach(lean, a, X, Z) <= app.ovalReach({ w, d }, 0, X, Z) + 0.5,
              `${k} ${many}`,
            );
          for (const [x2, z2, b] of each.slice(i + 1))
            assert.ok(
              Math.max(
                ...ways.map(
                  ([X, Z]) => (x2 - x) * X + (z2 - z) * Z - app.ovalReach(lean, a, X, Z) - app.ovalReach(lean, b, X, Z),
                ),
              ) > 0,
              `${k} ${ml} ${many} ${seed}`,
            );
        });
        assert.deepEqual(app.containerPile(k, ml, many, seed).each, each, 'always the same');
      }
});

test('boxes of screws: three sizes by how much room the screws take, and several never stand in each other', () => {
  const size = (per, d, len) => app.boxSize({ k: 'box', per, d, len });
  assert.deepEqual([size(200, 3.5, 30), size(200, 4, 40), size(200, 5, 80)], [1, 2, 3]);
  assert.equal(size(0, 5, 80), 2, 'the one in the middle where nobody said how many');
  assert.deepEqual([app.perBox({ k: 'box', per: '1e9' }), app.perBox({ k: 'piece', per: 5 })], [9999, 0]);
  const ways = Array.from({ length: 180 }, (_, n) => [Math.cos((n * Math.PI) / 90), Math.sin((n * Math.PI) / 90)]);
  for (const volume of [1, 2, 3])
    for (const many of [2, 3])
      for (const seed of [1, 2, 9, 77, 1767268800000]) {
        const { w, d } = app.containerSize('box', volume),
          { each, span } = app.containerPile('box', volume, many, seed),
          corners = each.map(([x, z, a]) =>
            [1, -1].flatMap((i) =>
              [1, -1].map((j) => [
                x + ((i * w) / 2) * Math.cos(a) + ((j * d) / 2) * Math.sin(a),
                z - ((i * w) / 2) * Math.sin(a) + ((j * d) / 2) * Math.cos(a),
              ]),
            ),
          ),
          along = (c, [X, Z]) => c.map(([x, z]) => x * X + z * Z),
          apart = (a, b) => ways.some((way) => Math.max(...along(a, way)) < Math.min(...along(b, way)));
        assert.ok(
          corners.flat().every(([x]) => Math.abs(x) <= span / 2 + w * 0.1),
          'about as wide as they say, turned corners reach a little farther',
        );
        corners.forEach((a, i) =>
          corners.slice(i + 1).forEach((b) => assert.ok(apart(a, b), `${volume} ${many} ${seed}`)),
        );
      }
});

test('the metal of a screw is read from its name, and without a word it is yellow for screws and steel for nails', () => {
  const metal = (name, more) => app.metalOf({ k: 'box', name, ...more });
  for (const [name, is] of [
    ['Spax', 'yellow'],
    ['Spanplattenschrauben gelb verzinkt', 'yellow'],
    ['Terrassenschrauben Edelstahl A2', 'stainless'],
    ['Deck screws V4A', 'stainless'],
    ['Spax WIROX', 'zinc'],
    ['Messing Linsenkopf', 'brass'],
    ['Copper', 'copper'],
    ['Schnellbauschrauben schwarz', 'black'],
  ])
    assert.equal(metal(name), is, name);
  assert.equal(metal('Nails', { kind: 'nails' }), 'steel');
  assert.equal(metal('Nägel verzinkt', { kind: 'nails' }), 'zinc');
});

test('how wide the screen of a phone is: by its model on Android, by the size it reports on an iPhone, and never a guess', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)',
    wide = (...args) => Math.round(app.screenWide(...args) * 10) / 10;
  assert.equal(wide('Pixel 9a', 'Android 10; K', [412, 924], 3), 65);
  assert.equal(wide('SM-S921B', 'Android 10; K', [360, 780], 3), 65.9);
  assert.equal(wide('', iphone, [402, 874], 3), 66.6);
  assert.equal(wide('', iphone, [414, 896], 2), 64.5, 'an iPhone 11');
  assert.equal(wide('', iphone, [414, 896], 3), 68.9, 'an iPhone 11 Pro Max');
  for (const unknown of [
    ['', iphone, [375, 812], 3], // a mini, an X, or a Pro Max set to larger text
    ['Pixel 99', 'Android 10; K', [412, 924], 3],
    ['', 'Android 10; K', [402, 874], 3],
    ['', 'Windows NT 10.0', [1080, 1920], 1],
  ])
    assert.equal(wide(...unknown), 0);
});

test('the record of each day: what was added and used, slips left out, two devices added up', () => {
  const own = (id, more) => ({ ...piece(id, 'MDF', 6, 1000, 500), on: 1, ...more }),
    bucket = { id: 9, k: 'bucket', name: 'Oil', q: 2, o: 1, ml: 750, len: 0, d: 0, loc: '', no: '', pics: [], low: 0 },
    s = fresh([own(1, { q: 3 })]);
  Object.assign(s, { projects: [], tasks: [], supplies: [bucket], days: [], uses: [] });
  app.forgetDay();
  app.noteDay();
  assert.deepEqual(s.days, []);
  // two used: in the record of what was used, and not as something that went missing
  app.logUse(s.stock[0], 2);
  s.stock[0].q = 1;
  app.noteDay();
  assert.deepEqual(s.days, []);
  // an offcut is nothing new, also when it is counted to others like it
  s.stock.push(own(2, { off: 1 }));
  app.addToTwin(s.stock[0], own(3, { off: 1 }));
  app.noteDay();
  assert.deepEqual(s.days, []);
  // new wood, a bucket used up, a slip put right
  s.stock.push(own(4));
  bucket.q = 0;
  app.noteDay();
  bucket.q = 1;
  bucket.low = 1;
  app.noteDay();
  assert.equal(s.days.length, 1);
  const { w, s: supplies, l } = s.days[0];
  assert.deepEqual([w, supplies, l], [{ 4: 5e5 }, { '9|750': -1 }, { u9: 1 }]);
  // what came from elsewhere is not noted a second time
  s.stock.push(own(6));
  app.forgetDay();
  app.noteDay();
  assert.deepEqual(s.days[0].w, { 4: 5e5 });

  const { days } = app.workshopDays(),
    today = [...days.values()].at(-1);
  assert.deepEqual([today.n, today.in, today.out, today.net, today.mlOut], [4, 5e5, 1e6, -5e5, 750]);

  const day = (w) => ({ d: '2026-12-30', w, s: {}, l: {} });
  assert.deepEqual(app.mergeDay('2026-12-30', day({ 1: 5 }), day({ 1: 7 }), day({ 1: 5, 2: 3 })), day({ 1: 7, 2: 3 }));
  assert.deepEqual(app.mergeDay('2026-12-30', day({ 1: 5 }), day({}), day({ 1: 5 })), day({}));
  app.restoreDays([]);
  assert.deepEqual(
    s.days.map((x) => [x.d.length, x.w]),
    [[10, {}]],
  );
  assert.deepEqual(app.readDays([day({ 1: 5, x: 3, 2: 'a' }), { d: 'x' }, null]), [day({ 1: 5 })]);
  assert.deepEqual(app.readDays(undefined), []);
});

test('deleted by mistake: its arrival leaves the record, what was really used of it stays', () => {
  const now = Date.now(),
    own = (id, more) => ({ ...piece(id, 'MDF', 6, 1000, 500), on: now, ...more }),
    s = fresh([own(1), own(2, { q: 3 }), own(3, { off: 1 }), own(4, { on: 1 })]),
    day = (d, w, supplies = {}) => ({ d, w, s: supplies, l: {} });
  s.days = [day('2026-01-01', { 1: 6e5, 2: 25e5 }), day('2026-01-02', { 1: -1e5 }, { '9|750': 2, '9|1000': -1, '91|750': 3 })]; // prettier-ignore
  const [entered, partlyUsed, offcut, old] = s.stock;
  app.forgetPiece(entered); // its size was corrected the next day
  app.forgetPiece(partlyUsed); // 5 came in, 2 were used
  app.forgetPiece(old); // from before there was a record
  assert.deepEqual(
    s.days.map((x) => x.w),
    [{ 2: 1e6 }, {}],
  );
  app.forgetPiece(offcut); // never noted as new: a correction
  assert.deepEqual(s.days[2].w, { 3: -5e5 });
  app.forgetSupply({ id: 9 });
  assert.deepEqual(s.days[1].s, { '9|1000': -1, '91|750': 3 });
});

test('two devices take the samples out of the same entry at the same time: nothing of his own goes with them', () => {
  const both = { ...piece(1, 'MDF', 6, 1200, 600, 5), note: '', sq: 3 },
    { sq, ...own } = { ...both, q: 2 },
    sample = { ...piece(2, 'MDF', 6, 1400, 1000), note: '', s: [''] },
    merge = (...x) => app.mergeItem('s', ...x);
  assert.equal(sq, 3);
  assert.deepEqual(merge(both, own, own), own);
  assert.deepEqual(merge(both, { ...own, q: 1 }, { ...both, q: 4 }), null, 'one used on each side: none left'); // prettier-ignore
  assert.deepEqual(merge(both, own, { ...both, q: 4 }), { ...own, q: 1 }, 'an older version used one');
  // gone here, and there two real ones were added to it, or it was edited
  assert.equal(merge(sample, null, { ...sample, s: undefined, sq: 1, q: 3 }).q, 2);
  assert.equal(merge(sample, null, sample), null);
  assert.equal(merge(null, null, sample), null, 'nor does it come in with the shared list');
  assert.equal(merge(sample, null, { ...sample, s: undefined, l: 1390 }).l, 1390);
  const time = 5e11,
    task = { id: 'blades', text: 'Blades', done: 0, last: time, was: 0, s: time },
    ticked = { ...task, done: 1, last: 9e11, was: time };
  assert.deepEqual(app.mergeItem('t', task, { id: 'blades', text: 'Blades', done: 0, last: 0, was: 0 }, ticked), { id: 'blades', text: 'Blades', done: 1, last: 9e11, was: 0 }); // prettier-ignore
});

test('what a paint is decides which colours and sheens it can have', () => {
  const as = (type, s) => {
    app.setPaintType(s, type);
    return app.readPaintType(s).type === type && [s.ral || '', s.tone || '', s.col || '', s.sheen || ''].join('|');
  };
  assert.equal(as('clear', { ral: '9010', sheen: 'matt' }), 'clear|||matt');
  assert.equal(as('wall', { ral: 'clear' }), '|||', 'a wall paint is never colourless');
  assert.equal(as('oil', { ral: 'clear' }), 'clear|||');
  assert.equal(as('lacquer', { tone: 'walnut' }), '||Walnut|', 'a tone is kept as a word');
  assert.equal(
    as('stain', { tone: 'walnut', sheen: 'high' }),
    '|walnut||',
    'the gloss of a stain is that of its top coat',
  );
  // while it is edited nothing is lost: another type brings it back, unless something else was entered since
  const s = { type: 'lacquer', ral: '3001', sheen: 'satin' };
  assert.equal(as('clear', s), 'clear|||satin');
  assert.equal(app.lostWithType(s).length, 1);
  assert.equal(as('primer', s), '3001|||');
  assert.equal(app.lostWithType(s).join(), 'Satin');
  assert.equal(as('stain', s), '3001|||', 'some stains are mixed by RAL');
  assert.equal(as('lacquer', s), '3001|||satin');
  assert.equal('had' in s, false, 'and it counts as unchanged');
  const wood = { type: 'glaze', tone: 'teak', sheen: 'matt' };
  assert.equal(as('wall', wood), '||Teak|matt');
  assert.deepEqual(app.lostWithType(wood), []);
  assert.equal(as('clear', wood), 'clear|||matt');
  assert.equal(app.lostWithType(wood).join(), 'Teak');
  assert.equal(as('stain', wood), '|teak||');
  Object.assign(wood, { tone: 'oak' });
  assert.equal(as('glaze', wood), '|oak||matt', 'what he picked last counts');
  const fresh = {};
  assert.deepEqual([as('clear', fresh), app.lostWithType(fresh).length], ['clear|||', 0]);
  assert.equal(as('glaze', fresh), '|||', 'colourless only came with the clear lacquer');
  // from a backup: only what is known, and one colour at most
  assert.deepEqual(app.readPaintType({ type: 'constructor', sheen: 'x', tone: 'toString' }), {});
  assert.deepEqual(app.readPaintType({ type: 'glaze', sheen: 'matt', tone: 'teak', ral: '3000' }), { type: 'glaze', sheen: 'matt' }); // prettier-ignore
});
test('a wood tone is recognised in the words on the tin, and stands among the browns', () => {
  const tone = (col, type = 'glaze') => app.toneOf({ type, col });
  for (const [words, k] of [
    ['Osmo 3166 Nussbaum', 'walnut'],
    ['Nussbaum dunkel', 'walnutdark'],
    ['dark walnut', 'walnutdark'],
    ['Eiche hell', 'oaklight'],
    ['black walnut', 'walnut'],
    ['Anthrazitgrau', 'anthracite'],
    ['Weiß', 'white'],
    ['like the door', ''],
  ])
    // prettier-ignore
    assert.equal(tone(words), k, words);
  assert.equal(tone('walnut', 'wall'), '', 'only on what tints');
  const at = (s) => app.colourPlace(s);
  assert.ok(at({ tone: 'walnut' }) > at({ ral: '5017' }) && at({ tone: 'walnut' }) < at({ ral: '9010' }));
  assert.ok(at({ tone: 'black' }) < at({ ral: 'clear' }));
});

test('hardware: only screws have a head and a drive, and a kind is never guessed for old ones', () => {
  const all = { kind: 'hinges', head: 'sunk', drive: 'torx' };
  assert.deepEqual(app.readHardware({ k: 'box', ...all, kind: 'x' }), { head: 'sunk', drive: 'torx' });
  assert.deepEqual(app.readHardware({ k: 'box', ...all, kind: 'nails' }), { kind: 'nails' });
  assert.deepEqual(app.readHardware({ k: 'piece', ...all }), { kind: 'hinges' });
  assert.deepEqual(app.readHardware({ k: 'piece', kind: 'screws' }), {});
  assert.deepEqual(app.readHardware({ k: 'piece', kind: 'toString' }), {});
  assert.deepEqual(app.readHardware({ k: 'box', head: 'constructor' }), {});
  assert.equal(app.kindBeside({ k: 'piece', kind: 'hinges', name: 'Hinge 35 mm' }), '');
  assert.equal(app.kindBeside({ k: 'piece', kind: 'hinges', name: 'Blum 71B3550' }), 'Hinges');
  assert.deepEqual(app.hardwareInName('Spax Linsensenkkopf TX 20'), { head: 'raised', drive: 'torx' });
  assert.deepEqual(app.hardwareInName('Nägel verzinkt'), { kind: 'nails' });
  assert.deepEqual(app.readHardware({ k: 'box', ...all, kind: 'bolts', pitch: '1,25' }), { kind: 'bolts', head: 'sunk', drive: 'torx', pitch: 1.25 }); // prettier-ignore
  assert.deepEqual(app.readHardware({ k: 'box', kind: 'screws', pitch: 1 }), {});
  assert.deepEqual(app.hardwareInName('Zylinderschraube M6 x 30'), { kind: 'bolts' });
  assert.deepEqual(app.hardwareInName('Spax 6 x 30 Senkkopf'), { head: 'sunk' });
  assert.equal(app.metalOf({ k: 'box', kind: 'bolts', name: 'Bolts' }), 'zinc');
  const box = (more) => ({ k: 'box', name: 'Spax', ml: 0, len: 50, d: 4, no: '', ...more }),
    alike = (a, b) => app.similarSupplies(box(a), [box(b)]).length;
  assert.equal(alike({ head: 'sunk' }, {}), 1);
  assert.equal(alike({ head: 'sunk' }, { head: 'washer' }), 0);
  assert.equal(alike({ kind: 'nails' }, {}), 0);
});
