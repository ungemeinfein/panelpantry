// The rules behind the screens: what fits, how sheets are cut, what a sentence means. Runs without a browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const files = [
  'platform',
  'helpers',
  'presets',
  'state',
  'stock',
  'numbers',
  'cutting',
  'sentence',
  'textures',
  'parts',
  'backup',
];
const names =
  'toNumber esc startMaterials samplePieces freshState allows suitsFilter slack cutLayout cutPlaces planCuts sizeText learnPresets materialByName similarPieces pieceCount readSentence stockCsv notBackedUp backupIsDue woodKind numberStock newNumber twinOf addToTwin samplesIn KERF MARGIN readPrice priceFrom readBuying';
const app = new Function(
  'document',
  `'use strict';${files.map((f) => read(`../src/js/${f}.js`)).join('\n')}
  return { ${names.split(' ').join(', ')}, use: (s) => (state = s), now: () => state };`,
)({ getElementById: () => null });

const piece = (id, m, t, l, w, q = 1, loc = 'Workshop') => ({ id, m, t, l, w, q, loc, photos: [] });
const fresh = (stock) => app.use({ ...app.freshState(), stock });

test('numbers typed with a comma or as nonsense', () => {
  assert.equal(app.toNumber('6,5'), 6.5);
  for (const x of ['', 'abc', '-3', '0', undefined]) assert.equal(app.toNumber(x), 0);
  assert.equal(app.pieceCount(''), 1);
  assert.equal(app.pieceCount('999'), 200);
});

test('what a person typed cannot become HTML', () => {
  assert.doesNotMatch(app.esc(`<img src=x onerror="a('b')">&`), /[<>"']/);
});

test('a piece may be turned to fit, and the tighter side counts', () => {
  const p = piece(1, 'MDF', 6, 207, 140);
  assert.equal(app.slack(p, [200, 103]), 7);
  assert.equal(app.slack(p, [206, 139]), 1);
  assert.equal(app.slack(p, [208, 100]), -1);
});

test('cuts never overlap, never leave the sheet and keep room for the saw', () => {
  for (const [L, W] of [[280, 207], [250, 125], [120, 60], [199, 102]])
    for (const [a, b] of [[100, 50], [60, 40], [33, 21], [80, 80], [119, 59]]) {
      const sheet = piece(1, 'MDF', 6, L, W),
        lay = app.cutLayout(sheet, [a, b]),
        cuts = app.cutPlaces(lay, lay.cap);
      assert.equal(cuts.length, lay.cap);
      for (const [x, y, l, w] of cuts) assert.ok(x + l <= L - app.MARGIN + 1e-6 && y + w <= W - app.MARGIN + 1e-6);
      cuts.forEach(([x, y, l, w], i) =>
        cuts.slice(i + 1).forEach(([X, Y, K, H]) => {
          const apart = Math.max(X - (x + l), x - (X + K), Y - (y + w), y - (Y + H));
          assert.ok(apart >= app.KERF - 1e-6, `${L}x${W}, ${a}x${b}: cuts only ${apart} cm apart`);
        }),
      );
    }
}); // prettier-ignore

test('several pieces come from as few sheets as possible, and what is missing is said', () => {
  const pool = [piece(1, 'MDF', 6, 280, 207), piece(2, 'MDF', 6, 120, 60, 3)];
  const few = app.planCuts(pool, [100, 50], 1);
  assert.equal(few.cuts[0].p.id, 2, 'one piece comes from the smallest sheet');
  const many = app.planCuts(pool, [100, 50], 500);
  assert.ok(many.missing > 0);
  assert.equal(many.cuts.reduce((n, c) => n + c.n * c.times, 0) + many.missing, 500);
});

test('an odd thickness joins the presets only the second time', () => {
  fresh([]);
  const p = piece(1, 'MDF', 17.5, 100, 50);
  app.learnPresets(p, true);
  assert.ok(!app.materialByName('MDF').t.includes(17.5));
  app.learnPresets(p, true);
  assert.ok(app.materialByName('MDF').t.includes(17.5));
});

test('a piece in an unknown material and location brings both along', () => {
  fresh([]);
  app.learnPresets(piece(1, 'Cork', 5, 100, 50, 1, 'Attic'));
  assert.deepEqual(app.materialByName('Cork').t, [5]);
  assert.ok(app.now().locs.includes('Attic'));
});

test('similar pieces leave out the piece itself and anything far off', () => {
  const p = piece(1, 'MDF', 6, 200, 100);
  fresh([p, piece(2, 'MDF', 6, 195, 100), piece(3, 'OSB', 22, 20, 10)]);
  assert.deepEqual(app.similarPieces(p).map((x) => x.id), [2]);
}); // prettier-ignore

test('every piece gets a number of its own, and none is given twice', () => {
  const stock = ['MDF', 'Birch ply', 'Spruce 3-ply', 'Oak panel', 'OSB', 'White chipboard', 'Something else'].map((m, i) => piece(i + 1, m, 10, 100, 50)); // prettier-ignore
  fresh(stock);
  app.numberStock();
  assert.deepEqual(stock.map((p) => p.no), ['M1', 'P2', 'P3', 'S4', 'O5', 'C6', 'X7']); // prettier-ignore
  app.now().stock.pop();
  assert.equal(app.newNumber('MDF'), 'M8', 'the number of a removed piece stays used');
  stock[0].no = 'P2';
  app.numberStock();
  assert.equal(new Set(app.now().stock.map((p) => p.no.slice(1))).size, 6, 'doubles are sorted out');
  fresh([piece(1, 'MDF', 6, 280, 207), { ...piece(2, 'MDF', 6, 280, 60), no: 'M4' }]);
  app.numberStock();
  assert.deepEqual(app.now().stock.map((p) => p.no), ['M5', 'M4'], 'given numbers stay, a full sheet gets the next one');
}); // prettier-ignore

test('only the very same piece counts as a twin, and samples can still be told apart', () => {
  const add = (o) => ({ ...piece(9, 'Birch ply', 18, 90, 45), loc: 'A', g: 0, photos: [], note: '', q: 1, ...o });
  const there = { ...add(), id: 1, q: 2, s: [''], note: '' };
  fresh([there]);
  assert.equal(app.twinOf(add()), there);
  for (const o of [{ m: 'MDF' }, { t: 12 }, { l: 91 }, { loc: 'B' }, { g: 1 }, { note: 'x' }, { photos: ['p1'] }, { q: 199 }])
    assert.equal(app.twinOf(add(o)), undefined);
  app.addToTwin(there, add());
  assert.deepEqual([there.q, there.s, app.samplesIn(there)], [3, undefined, 2]);
}); // prettier-ignore

test('prices: comma or point, and nothing unclear is guessed', () => {
  for (const [typed, price] of [['42,50', 42.5], ['42.5', 42.5], ['1.234,50', 1234.5], ['1,234.50', 1234.5], ['3 €', 3], ['0', 0]])
    assert.equal(app.readPrice(typed), price); // prettier-ignore
  for (const typed of ['1.234', 'abc', '-3', '4,5,6', '']) assert.ok(Number.isNaN(app.readPrice(typed)), typed);
});

test('the list shows the lowest price of a thickness, whatever its sheet size', () => {
  const ply = { n: 'Ply', t: [9, 12], full: [[250, 125], [300, 150]], buy: { '9|250x125': { m2: 43.5 }, '9|300x150': { m2: 26.5 } } }; // prettier-ignore
  assert.deepEqual(app.priceFrom(ply, 9), { low: 26.5, several: true });
  assert.equal(app.priceFrom(ply, 12), undefined);
});

test('a backup brings prices along, but only well-formed ones', () => {
  const buy = { '9|250x125': { m2: 43.5, no: '400072' }, '19|': { no: 'A1' } };
  assert.deepEqual(app.readBuying({ cut: 1.2, buy }), { cut: 1.2, buy });
  assert.deepEqual(app.readBuying({}), {});
  assert.deepEqual(
    app.readBuying({ cut: '<b>', buy: { '"><b>|': { m2: 1 }, '9|': { m2: 'x', no: 5 }, '8|': null } }),
    {},
  );
});

test('the table for Excel: decimal commas, quotes, and no formulas', () => {
  fresh([{ ...piece(1, 'Birch ply', 6.5, 125, 60), no: 'P7', note: '=1+1; "x"' }]);
  const row = app.stockCsv().split('\r\n')[1];
  assert.match(row, /^P7;Birch ply;6,5;125;60;1;/);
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

test('sentences: words that are also names inside JavaScript mean nothing', () => {
  for (const word of ['constructor', 'valueOf', '__proto__', 'hasOwnProperty'])
    assert.equal(brief(app.readSentence(`12 mil ply ${word} 2 by 1 metre`, mats, thick)), 'B|12|200x100||', word);
});

test('the backup reminder counts own pieces that are in no backup', () => {
  const day = 864e5,
    now = Date.now(),
    own = (id, daysAgo) => ({ ...piece(id, 'MDF', 6, 100, 50), on: now - daysAgo * day }),
    due = (stock, more) => {
      app.use({ ...app.freshState(), stock, ...more });
      return app.backupIsDue(app.notBackedUp());
    };
  assert.equal(due(app.samplePieces()), false);
  assert.equal(due([own(1, 0)]), false);
  assert.equal(due([own(1, 8)]), true);
  assert.equal(due([1, 2, 3, 4, 5].map((id) => own(id, 0))), true);
  assert.equal(due([piece(1, 'MDF', 6, 100, 50)]), true, 'entered before dates were kept');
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
