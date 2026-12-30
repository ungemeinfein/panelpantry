// Several devices with one stock: the built app in real browsers, talking to Firebase's own test server.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { build } from '../build.mjs';
import { PASSWORD, SYNC, switchOff, clearAll, itemsOf, newPerson, setWorkspace } from './server.mjs';

let server, browser, url;
const people = {};
before(async () => {
  await clearAll();
  // the app as it is, only with the test server instead of the real one
  const dir = mkdtempSync(join(tmpdir(), 'pantry-')),
    platform = readFileSync(new URL('../src/js/platform.js', import.meta.url), 'utf8');
  mkdirSync(join(dir, 'over/js'), { recursive: true });
  const literal = `{ ${Object.entries(SYNC).map(([k, v]) => `${k}: '${v}'`).join(', ')} }`, // prettier-ignore
    swapped = platform.replace(/const SYNC = [^;]+;/, `const SYNC = ${literal};`);
  assert.notEqual(swapped, platform);
  writeFileSync(join(dir, 'over/js/platform.js'), swapped);
  build({ overlay: join(dir, 'over'), out: join(dir, 'out') });
  const html = readFileSync(join(dir, 'out/index.html'));
  server = createServer((req, res) => {
    const type = { '/': 'text/html', '/sw.js': 'text/javascript' }[req.url];
    res.writeHead(type ? 200 : 404, { 'content-type': type || 'text/plain' }).end(req.url === '/' ? html : ''); // no offline copy in here
  });
  await new Promise((ok) => server.listen(0, ok));
  url = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

const piece = (more) => ({ m: 'MDF', t: 6, l: 1000, w: 500, g: 0, q: 1, loc: 'Workshop', photos: [], note: '', on: 1, ...more }); // prettier-ignore
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sheet-stock')));
// Changes the saved data as if he had tapped his way there, and opens the app again
const edit = async (page, patch) => {
  const s = await stored(page);
  patch(s);
  await page.evaluate((s) => addEventListener('pagehide', () => localStorage.setItem('sheet-stock', s)), JSON.stringify(s)); // prettier-ignore
  await page.reload();
  await page.waitForSelector('#head');
};
// a device of its own; it starts without samples unless told otherwise
async function device(own = {}) {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }),
    page = await context.newPage(),
    errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load|ERR_/.test(m.text()) && errors.push(m.text()));
  await page.goto(url);
  await page.waitForSelector('#b-start-stock');
  if (own !== 'samples') await edit(page, (s) => Object.assign(s, { stock: [], projects: [], supplies: [], ...own }));
  return { page, context, errors };
}
const signIn = async ({ page }, email) => {
  await page.tap('#opts');
  await page.tap('#o-sync');
  await page.fill('#mail', email);
  await page.fill('#pass', PASSWORD);
  await page.tap('#signinnow');
  await page.waitForSelector('#syncstate, #signinerr:not([hidden]), #b-joinwith-add');
};
const settled = (page, since) =>
  page.waitForFunction((since) => JSON.parse(localStorage.getItem('sheet-stock')).sync?.last > since, since);
// compares notes with the server now, and waits until that is done
const compare = async ({ page }) => {
  const since = await page.evaluate(() => Date.now());
  await page.waitForTimeout(5);
  await page.evaluate(() => dispatchEvent(new Event('online')));
  await settled(page, since);
};
const rounds = async (...devices) => {
  for (let i = 0; i < 2; i++) for (const d of devices) await compare(d);
};
// the shared part of what a device knows, without what stays on it
const shared = async ({ page }) => {
  const s = await stored(page),
    bare = (list, k) => list.map((x) => ({ ...x, [k]: undefined }));
  const sorted = (x) => JSON.parse(JSON.stringify(x), (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v); // prettier-ignore
  return sorted({ stock: bare(s.stock, 'photos'), projects: bare(s.projects, 'pic'), supplies: bare(s.supplies, 'pics'), extras: s.extras, uses: s.uses, mats: [...s.mats].sort((a, b) => (a.n < b.n ? -1 : 1)), locs: [...s.locs].sort() }); // prettier-ignore
};
const same = async (a, b) => assert.deepEqual(await shared(a), await shared(b));
const numbers = (s) => s.stock.map((p) => p.no);
// two devices of one person, or of two people in one workspace, that already share this
let count = 0;
async function pair(run, first = {}, second = {}) {
  const ws = `ws${++count}`,
    [x, y] = [await newPerson(`a${count}@example.com`), await newPerson(`b${count}@example.com`)];
  await setWorkspace(ws, [x.localId, y.localId]);
  const a = await device(first),
    b = await device(second);
  await signIn(a, x.email);
  await settled(a.page, 0);
  await signIn(b, y.email);
  await run(a, b, { ws, x, y });
  assert.deepEqual([...a.errors, ...b.errors], []);
  await Promise.all([a.context.close(), b.context.close()]);
}
const part = (more) => ({ id: 1, name: 'Side', m: 'MDF', t: 6, l: 400, w: 300, q: 1, cut: 0, got: 0, buy: 0, ...more });
const project = (id, name, more) => ({ id, name, client: 'Ms Private', date: '2026-12-30', due: '', pic: '', on: 1, done: 0, used: [], skip: [], parts: [], plan: [], ...more }); // prettier-ignore
const near = (s, name) => s.stock.find((p) => p.note === name);

test(
  'the first device brings its stock, the second one sees it, and photos never leave',
  { concurrency: false },
  async () => {
    const photo = 'data:image/png;base64,iVBORw0KGgo=';
    await pair(
      async (a, b, { ws }) => {
        await settled(b.page, 0);
        await same(a, b);
        const s = await stored(b.page);
        assert.deepEqual([s.stock.length, s.stock[0].q, s.projects[0].name, s.projects[0].plan[0].p], [2, 5, 'Bed', s.stock[0].id]); // prettier-ignore
        assert.equal((await stored(a.page)).stock[0].photos.length, 1);
        assert.deepEqual(
          [(await stored(a.page)).supplies[0].pics, s.supplies[0].pics, s.supplies[0].len],
          [['p1'], [], 50],
        );
        const sent = JSON.stringify(await itemsOf(ws));
        assert.ok(sent.includes('Ms Private') && !/data:image|photos|"pics?"|receipt/.test(sent));
        // nothing more to say: a further round writes nothing
        const before = await itemsOf(ws);
        await rounds(a, b);
        assert.deepEqual(await itemsOf(ws), before);
      },
      { stock: [piece({ id: 1, q: 5, no: 'M1', photos: ['p1'] }), piece({ id: 2, m: 'OSB', t: 12, no: 'O2' })], pics: { p1: photo }, lastNo: 2, supplies: [{ id: 7, k: 'box', name: 'Screws', q: 2, o: 0, ml: 0, len: 50, d: 4, loc: '', no: '', pics: ['p1'], low: 0, on: 1 }], projects: [project(1, 'Bed', { parts: [part()], plan: [{ p: 1, cuts: [[0, 0, 400, 300, 1]] }] })] }, // prettier-ignore
    );
  },
);

test('all the samples: both devices agree and leave it at that', async () => {
  await pair(async (a, b, { ws }) => {
    await settled(b.page, 0);
    await rounds(a, b);
    await same(a, b);
    assert.ok((await stored(b.page)).stock.length > 10);
    const before = await itemsOf(ws);
    await rounds(a, b);
    assert.deepEqual(await itemsOf(ws), before);
    // the second device knows them as samples, although their pictures stayed behind
    await b.page.tap('#back');
    await b.page.tap('#opts');
    await b.page.tap('#o-nosamples');
    await rounds(b, a);
    for (const d of [a, b]) {
      const s = await stored(d.page);
      assert.deepEqual([s.stock.length, s.projects.length, s.supplies.length], [0, 0, 0]);
    }
  }, 'samples');
});

test('both without a connection: uses add up, details of both stay, and no number is given twice', async () => {
  await pair(
    async (a, b) => {
      await settled(b.page, 0);
      await Promise.all([a, b].map((d) => compare(d)));
      const used = (n, more) => (s) => {
        s.stock[0].q -= n;
        Object.assign(s.stock[1], more);
        for (let i = 0; i < 9; i++) s.stock.push(piece({ id: Date.now() * 1000 + n * 100 + i, l: 700 + n * 10 + i }));
      };
      await Promise.all([a, b].map((d) => d.context.route(/8085|9099/, (r) => r.abort())));
      await edit(a.page, used(1, { loc: 'Storage shed' }));
      await edit(b.page, used(2, { note: 'Scratched' }));
      await Promise.all([a, b].map((d) => d.page.waitForFunction(() => JSON.parse(localStorage.getItem('sheet-stock')).sync.trouble === 'offline'))); // prettier-ignore
      await Promise.all([a, b].map((d) => d.context.unroute(/8085|9099/)));
      await rounds(a, b);
      await same(a, b);
      const s = await stored(a.page);
      assert.deepEqual([s.stock[0].q, s.stock[1].loc, s.stock[1].note], [2, 'Storage shed', 'Scratched']);
      assert.equal(s.stock.length, 20);
      assert.equal(new Set(numbers(s).map((n) => n.slice(1))).size, 20);
      assert.ok(numbers(s).every(Boolean));
    },
    { stock: [piece({ id: 1, q: 5, no: 'M1' }), piece({ id: 2, l: 800, no: 'M2' })], lastNo: 2 },
  );
});

test('the last sheet reserved twice: one keeps it, the other is told, and cut labels stay different', async () => {
  await pair(
    async (a, b, { ws }) => {
      await settled(b.page, 0);
      await rounds(a, b);
      const whole = (i) => (s) => {
        s.projects[i].plan.push({ p: s.stock[0].id, cuts: [], whole: 1 });
        // and a cut each for the same project, on a sheet that has room for both
        const pr = s.projects[2];
        pr.parts[0].q++;
        pr.plan.push({ p: s.stock[1].id, cuts: [[0, 0, 400, 300, pr.parts[0].id]] });
      };
      await Promise.all([a, b].map((d) => d.context.route(/8085|9099/, (r) => r.abort())));
      await edit(a.page, whole(0));
      await edit(b.page, whole(1));
      await Promise.all([a, b].map((d) => d.context.unroute(/8085|9099/)));
      await rounds(a, b);
      await rounds(a, b);
      await same(a, b);
      const s = await stored(a.page);
      assert.equal(s.projects[0].plan.length + s.projects[1].plan.length, 1);
      const labels = s.projects[2].plan.flatMap((x) => x.cuts.map((c) => c[5]));
      assert.equal(labels.length, 2);
      assert.equal(new Set(labels).size, 2);
      assert.ok(labels.every(Boolean));
      const news = (await Promise.all([a, b].map((d) => stored(d.page)))).map((s) => s.news).filter(Boolean);
      assert.match(news.join(), /No longer reserved: MDF, 6 mm \(M1\) for (Bed|Desk)/);
      const before = await itemsOf(ws);
      await rounds(a, b);
      assert.deepEqual(await itemsOf(ws), before);
    },
    { stock: [piece({ id: 1, no: 'M1' }), piece({ id: 2, l: 2000, w: 1000, q: 2, no: 'M2' })], lastNo: 2, projects: [project(1, 'Bed'), project(2, 'Desk'), project(3, 'Shelf', { parts: [part({ q: 0 + 1, cut: 1 })] })] }, // prettier-ignore
  );
});

test('an answer that got lost counts only once, and Undo leaves alone what others did', async () => {
  await pair(
    async (a, b) => {
      await settled(b.page, 0);
      await rounds(a, b);
      // the upload arrives, its answer doesn't
      let lost = 0;
      await a.context.route(/:commit/, async (r) => {
        await r.fetch();
        lost++;
        await r.abort();
      });
      await edit(a.page, (s) => (s.stock[0].q -= 1));
      await a.page.waitForFunction(() => JSON.parse(localStorage.getItem('sheet-stock')).sync.trouble === 'offline');
      assert.ok(lost);
      await edit(b.page, (s) => (s.stock[0].q -= 2));
      await compare(b);
      await a.context.unroute(/:commit/);
      await rounds(a, b);
      await same(a, b);
      assert.equal((await stored(b.page)).stock[0].q, 7);
      // b uses one with the buttons, a changes something meanwhile, b takes it back
      const id = (await stored(b.page)).stock[0].id;
      await b.page.tap('#back');
      await b.page.tap('#b-start-stock');
      await b.page.tap(`#p-${id}`);
      await b.page.tap('#use');
      await b.page.tap('#askgo');
      await b.page.waitForSelector('#undoit');
      await compare(b);
      assert.equal((await stored(b.page)).stock[0].q, 6);
      await edit(a.page, (s) => ((s.stock[0].q -= 1), (s.stock[0].note = 'From a')));
      await rounds(a, b);
      await b.page.tap('#undoit');
      await rounds(b, a);
      await same(a, b);
      const [p] = (await stored(a.page)).stock;
      assert.deepEqual([p.q, p.note], [6, 'From a']);
    },
    { stock: [piece({ id: 1, q: 10, no: 'M1' })], lastNo: 1 },
  );
});

test('own pieces on the second device: left out they are back after signing out, or they join with new numbers', async () => {
  const own = { stock: [piece({ id: 1, l: 900, note: 'mine', no: 'M1' })], lastNo: 1 },
    first = { stock: [piece({ id: 1, note: 'shared', no: 'M1' })], lastNo: 1 };
  await pair(
    async (a, b, { y }) => {
      await b.page.tap('#b-joinwith-');
      await settled(b.page, 0);
      assert.deepEqual(
        (await stored(b.page)).stock.map((p) => p.note),
        ['shared'],
      );
      await b.page.tap('#b-signout-');
      await b.page.tap('#b-signoutnow-');
      await b.page.waitForSelector('#b-start-stock');
      let s = await stored(b.page);
      assert.deepEqual([s.stock.map((p) => [p.note, p.no]), s.sync], [[['mine', 'M1']], undefined]);
      await signIn(b, y.email);
      await b.page.tap('#b-joinwith-add');
      await settled(b.page, 0);
      await rounds(a, b);
      await same(a, b);
      s = await stored(a.page);
      assert.deepEqual(
        s.stock.map((p) => p.note),
        ['shared', 'mine'],
      );
      assert.equal(near(s, 'shared').no, 'M1');
      assert.notEqual(near(s, 'mine').no, 'M1');
    },
    first,
    own,
  );
});

test('a form that is open takes over what changed elsewhere; a lost phone stops when its sign-in is switched off', async () => {
  await pair(
    async (a, b, { ws, y }) => {
      await settled(b.page, 0);
      await rounds(a, b);
      const id = (await stored(b.page)).stock[0].id;
      await b.page.tap('#back');
      await b.page.tap('#b-start-stock');
      await b.page.tap(`#p-${id}`);
      await b.page.tap('[data-a=edit]');
      await edit(a.page, (s) => Object.assign(s.stock[0], { loc: 'Storage shed', q: 3 }));
      await rounds(a, b);
      await b.page.tap('#next');
      await rounds(b, a);
      const [p] = (await stored(a.page)).stock;
      assert.deepEqual([p.loc, p.q], ['Storage shed', 3]);
      // this device is signed out by itself, and nothing on it is lost
      await switchOff(y.localId);
      await b.page.reload();
      await b.page.waitForFunction(() => JSON.parse(localStorage.getItem('sheet-stock')).sync.stop === 'signin');
      assert.equal((await stored(b.page)).stock.length, 1);
      // taken off the list
      await setWorkspace(ws, [y.localId]);
      await a.page.reload();
      await a.page.waitForFunction(() => JSON.parse(localStorage.getItem('sheet-stock')).sync.stop === 'list');
    },
    { stock: [piece({ id: 1, q: 2, no: 'M1' })], lastNo: 1 },
  );
});

test('wrong password, and somebody who is on no list', async () => {
  const p = await newPerson('nobody@example.com'),
    d = await device();
  await signIn(d, p.email);
  assert.match(await d.page.innerText('#signinerr'), /not on the list/);
  await d.page.fill('#pass', 'wrong');
  await d.page.tap('#signinnow');
  await d.page.waitForFunction(() => /don’t match/.test(document.querySelector('#signinerr').textContent));
  assert.equal((await stored(d.page)).sync, undefined);
  // the password is kept nowhere
  assert.ok(!(await d.page.evaluate(() => JSON.stringify(localStorage))).includes(PASSWORD));
  await d.context.close();
});
