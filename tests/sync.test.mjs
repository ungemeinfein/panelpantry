// Several devices with one stock: the built app in real browsers, talking to Firebase's own test server.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { build } from '../build.mjs';
import { oldPhone } from './data.mjs';
import {
  PASSWORD,
  SYNC,
  confirmEmail,
  switchOff,
  clearAll,
  itemsOf,
  newPerson,
  photosOf,
  request,
  setMayInvite,
  setWorkspace,
  signIn as signInOnServer,
} from './server.mjs';

let server, browser, url;
const people = {};
before(async () => {
  if (!process.env.SHARED_SERVER) await clearAll(); // several runs at once share it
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
// a device of its own, with this on it
async function device(own = {}) {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }),
    page = await context.newPage(),
    errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load|ERR_/.test(m.text()) && errors.push(m.text()));
  await page.goto(url);
  await page.waitForSelector('.visitor');
  if (own !== 'new') await edit(page, (s) => Object.assign(s, { local: 1 }, own));
  return { page, context, errors };
}
const signIn = async (device, email) => {
  await device.page.tap('#opts');
  await device.page.tap('#o-sync');
  await signInHere(device, email);
};
const typeSignIn = async (page, email) => {
  await page.fill('#mail', email);
  await page.fill('#pass', PASSWORD);
  await page.tap('#signinnow');
};
const signInHere = async ({ page }, email) => {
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
// the pictures of a device: all it has, by name; they are in the browser's database
const pictures = (page) =>
  page.evaluate(
    () =>
      new Promise((ok) => {
        indexedDB.open('sheet-stock', 1).onsuccess = ({ target: { result: db } }) => {
          const store = db.transaction('pics').objectStore('pics'),
            keys = store.getAllKeys(),
            all = store.getAll();
          all.onsuccess = () => (db.close(), ok(Object.fromEntries(keys.result.map((k, i) => [k, all.result[i]]))));
        };
      }),
  );
// waits until this many of the pictures that are referred to have arrived
const arrived = async (page, n) => {
  for (let i = 0; ; i++) {
    const s = await stored(page),
      pics = await pictures(page),
      used = new Set([...s.stock.flatMap((p) => p.photos), ...s.supplies.flatMap((x) => x.pics), ...s.projects.map((x) => x.pic)]); // prettier-ignore
    const there = [...used].filter((k) => pics[k]).length;
    if (there === n) return;
    assert.ok(i < 40, `${there} of ${n} pictures`);
    await page.waitForTimeout(200);
  }
};
// the shared part of what a device knows, the pictures themselves in place of their names, which differ
const shared = async ({ page }) => {
  const s = await stored(page),
    pics = await pictures(page),
    show = (k) => pics[k] || k,
    drawn = (list) => list.map((x) => ({ ...x, ...(x.photos && { photos: x.photos.map(show) }), ...(x.pics && { pics: x.pics.map(show), s: !!x.s }), ...(x.pic && { pic: show(x.pic) }) })); // prettier-ignore
  const sorted = (x) => JSON.parse(JSON.stringify(x), (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v); // prettier-ignore
  return sorted({ stock: drawn(s.stock), projects: drawn(s.projects), supplies: drawn(s.supplies), extras: s.extras, uses: s.uses, days: [...s.days].sort((a, b) => (a.d < b.d ? -1 : 1)), tasks: s.tasks, mats: [...s.mats].sort((a, b) => (a.n < b.n ? -1 : 1)), locs: [...s.locs].sort() }); // prettier-ignore
};
const same = async (a, b) => assert.deepEqual(await shared(a), await shared(b));
const numbers = (s) => s.stock.map((p) => p.no);
// two devices of one person, or of two people in one workspace, that already share this
let count = 0;
async function pair(run, first = {}, second = {}) {
  const ws = `ws${process.pid}-${++count}`,
    [x, y] = [await newPerson(`a-${ws}@example.com`), await newPerson(`b-${ws}@example.com`)];
  await setWorkspace(ws, [x.localId, y.localId]);
  const a = await device(first),
    b = await device(second);
  await signIn(a, x.email);
  if (await a.page.$('#b-joinwith-add')) await a.page.tap('#b-joinwith-add');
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
  'the first device brings its stock, the second one sees it, pictures too, receipts never',
  { concurrency: false },
  async () => {
    const photo = 'data:image/png;base64,iVBORw0KGgo=',
      photo2 = 'data:image/jpeg;base64,/9j/4AAQ';
    await pair(
      async (a, b, { ws }) => {
        await settled(b.page, 0);
        await arrived(a.page, 2);
        await rounds(a, b);
        await arrived(b.page, 2);
        await same(a, b);
        const s = await stored(b.page);
        assert.deepEqual([s.stock.length, s.stock[0].q, s.projects[0].name, s.projects[0].plan[0].p], [2, 5, 'Bed', s.stock[0].id]); // prettier-ignore
        assert.equal(s.supplies[0].len, 50);
        assert.deepEqual((await photosOf(ws)).sort(), [photo, photo2].sort());
        assert.deepEqual((await pictures(b.page))[s.projects[0].pic], photo2);
        const sent = JSON.stringify(await itemsOf(ws));
        assert.ok(sent.includes('Ms Private') && !/data:image|receipt/.test(sent));
        // the saw blade is the same everywhere, changed on either side
        for (const [from, to, mm] of [
          [a, b, 3.2],
          [b, a, 4],
        ]) {
          await edit(from.page, (s) => Object.assign(s, { v: 'sawwidth', hist: ['home'] }));
          await from.page.locator(`[id="saw-${mm}"]`).tap();
          await rounds(from, to);
          assert.deepEqual([(await stored(a.page)).saw, (await stored(b.page)).saw], [mm, mm]);
          await same(a, b);
        }
        // so are saved colours: one more on either side, and one taken away again
        const colours = async (x) => (await stored(x.page)).saved.map((c) => c.c).sort(),
          change = (x, f) => edit(x.page, f);
        await change(a, (s) => (s.saved = [{ c: '3003', on: 1 }, { c: '5010', on: 2 }])); // prettier-ignore
        await rounds(a, b);
        assert.deepEqual(await colours(b), ['3003', '5010']);
        await change(b, (s) => (s.saved = [...s.saved.filter((c) => c.c !== '3003'), { c: '7016', on: 3 }]));
        await rounds(b, a);
        for (const x of [a, b]) assert.deepEqual(await colours(x), ['5010', '7016']);
        // nothing more to say: a further round writes nothing
        const before = await itemsOf(ws);
        await rounds(a, b);
        assert.deepEqual(await itemsOf(ws), before);
      },
      { stock: [piece({ id: 1, q: 5, no: 'M1', photos: ['p1'] }), piece({ id: 2, m: 'OSB', t: 12, no: 'O2' })], pics: { p1: photo, p2: photo2 }, lastNo: 2, supplies: [{ id: 7, k: 'box', name: 'Screws', q: 2, o: 0, ml: 0, len: 50, d: 4, loc: '', no: '', pics: ['p1'], low: 0, on: 1 }], projects: [project(1, 'Bed', { pic: 'p2', parts: [part()], plan: [{ p: 1, cuts: [[0, 0, 400, 300, 1]] }] })] }, // prettier-ignore
    );
  },
);

test('samples that an older version left in the shared list go for good, on every device, and own pieces among them stay', async () => {
  await pair(
    async (a, b, { ws, x }) => {
      await settled(b.page, 0);
      await rounds(a, b);
      // what a device with 0.78 would have sent, one entry with two of his own among three samples
      const mixed = piece({ id: 5001, l: 1200, w: 600, q: 5, sq: 3, no: 'M900' }),
        old = oldPhone();
      const sent = [...old.stock.map((p) => ['s', p]), ...old.projects.map((p) => ['p', p]), ...old.supplies.map((p) => ['u', p]), ['s', mixed]]; // prettier-ignore
      await Promise.all(sent.map(([kind, v]) => request('PATCH', `/workspaces/${ws}/shared/${encodeURIComponent(encodeURIComponent(`${kind}:${v.id}`))}`, { fields: { v: { stringValue: JSON.stringify(v) }, gone: { booleanValue: false }, ops: { arrayValue: {} }, at: { timestampValue: new Date().toISOString() }, by: { stringValue: x.localId } } }, 'owner'))); // prettier-ignore
      const left = [[1000, 1], [1200, 2]]; // prettier-ignore
      await Promise.all([a, b].map(compare)); // both at the same time
      await rounds(a, b);
      await same(a, b);
      const s = await stored(b.page),
        items = await itemsOf(ws);
      assert.deepEqual([s.stock.map((p) => [p.l, p.q]).sort(), s.projects, s.supplies], [left, [], []]);
      assert.deepEqual(items.filter((i) => !i.gone && 'spu'.includes(i.key[0])).map((i) => [i.v.l, i.v.q]).sort(), left); // prettier-ignore
      await rounds(a, b);
      assert.deepEqual(await itemsOf(ws), items, 'and that is the end of it');
      // signing out brings back what this device had before, but not the samples
      await b.page.evaluate((old) => {
        const k = 'sheet-stock-before-sync';
        localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), ...old }));
      }, old);
      await b.page.tap('#b-signout-');
      await b.page.tap('#b-signoutnow-');
      await b.page.waitForSelector('.visitor');
      const after = await stored(b.page);
      assert.deepEqual([after.stock, after.projects, after.supplies], [[], [], []]);
    },
    { stock: [piece({ id: 1, no: 'M1' })], lastNo: 1 },
  );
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
      // old pieces without a backup, but they are shared: nothing asks for one
      await a.page.tap('#back');
      await a.page.tap('#opts:not(.due)');
      assert.equal(await a.page.locator('#sheet .due').count(), 0);
      await a.page.tap('#o-settings');
      assert.equal(await a.page.locator('#s-files:not(.due)').innerText(), 'Backup and export');
      await a.page.tap('#s-files');
      assert.match(await a.page.locator('#b-backup-').innerText(), /on all your devices/);
    },
    first,
    own,
  );
});

test('once added to the account, own things are not there a second time after signing out and in again', async () => {
  const own = { stock: [piece({ id: 1, l: 900, note: 'mine', no: 'M1', on: 1798700000000 })], lastNo: 1 },
    first = { stock: [piece({ id: 1, note: 'shared', no: 'M1' })], lastNo: 1 };
  await pair(
    async (a, b, { y }) => {
      const out = async () => {
        await b.page.tap('#b-signout-');
        await b.page.tap('#b-signoutnow-');
        await b.page.waitForSelector('.visitor');
        assert.deepEqual((await stored(b.page)).stock, []);
      };
      await b.page.tap('#b-joinwith-add');
      await settled(b.page, 0);
      await out();
      await b.page.tap('#b-page-sync');
      await signInHere(b, y.email); // no question this time
      await b.page.waitForSelector('#syncstate');
      await settled(b.page, 0);
      // up to 0.79 it was not noted down what had become of them
      await b.page.evaluate((stock) => {
        const old = JSON.parse(localStorage.getItem('sheet-stock-before-sync'));
        delete old.added;
        localStorage.setItem('sheet-stock-before-sync', JSON.stringify({ ...old, stock }));
      }, own.stock);
      await out();
      await compare(a);
      assert.deepEqual((await stored(a.page)).stock.map((p) => p.note), ['shared', 'mine']); // prettier-ignore
    },
    first,
    own,
  );
});
test('signing in asks about paint and shopping alone, too', async () => {
  await pair(
    async (a, b) => {
      assert.match(await b.page.innerText('ul.plain'), /1 item on the shopping list/);
      await b.page.tap('#b-joinwith-add');
      await settled(b.page, 0);
      await rounds(b, a);
      assert.deepEqual((await stored(a.page)).extras.map((x) => x.text), ['Glue']); // prettier-ignore
    },
    { stock: [piece({ id: 1, no: 'M1' })], lastNo: 1 },
    { extras: [{ id: 5, text: 'Glue', on: 1 }] },
  );
});
test('signing out: not without a connection, and what was changed before is sent first', async () => {
  await pair(
    async (a, b) => {
      await settled(b.page, 0);
      await b.context.route(/8085|9099/, (r) => r.abort());
      await edit(b.page, (s) => (s.stock[0].note = 'last words'));
      await b.page.tap('#b-signout-');
      await b.page.tap('#b-signoutnow-');
      await b.page.waitForSelector('.news');
      const s = await stored(b.page);
      assert.ok(s.sync.refresh && s.stock.length);
      await b.page.tap('.news button');
      await b.context.unroute(/8085|9099/);
      await b.page.tap('#b-signout-');
      await b.page.tap('#b-signoutnow-');
      await b.page.waitForSelector('#b-start-stock');
      assert.equal((await stored(b.page)).sync, undefined);
      await compare(a);
      assert.equal((await stored(a.page)).stock[0].note, 'last words');
    },
    { stock: [piece({ id: 1, no: 'M1' })], lastNo: 1 },
    { receipts: [{ id: 'r1', on: 1, type: 'image/jpeg', name: '' }] },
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

test('an account that gets a stock of its own: its devices go over by themselves and bring nothing along', async () => {
  const old = 1798700000000;
  await pair(
    async (a, b, { ws, y }) => {
      await settled(b.page, 0);
      await rounds(a, b);
      // one device is away with a change that was never sent
      const away = await device('new');
      await away.page.tap('#b-page-sync');
      await signInHere(away, y.email);
      await settled(away.page, 0);
      await away.context.route(/8085|9099/, (r) => r.abort());
      await edit(away.page, (s) => (s.stock[0].note = 'never sent'));
      await setWorkspace(`${ws}own`, [y.localId]);
      await setWorkspace(ws, [(await stored(a.page)).sync.uid]);
      await b.page.reload();
      await b.page.waitForSelector('.news');
      await b.page.tap('.news button');
      await b.page.waitForFunction((ws) => JSON.parse(localStorage.getItem('sheet-stock')).sync.ws === ws, `${ws}own`); // prettier-ignore
      await settled(b.page, 0);
      let s = await stored(b.page);
      assert.deepEqual([s.stock, s.projects], [[], []]);
      assert.ok(s.mats.length > 3 && s.locs.length && s.tasks.length);
      // the other stock is complete, and what is added now doesn't show up there
      await edit(b.page, (s) => s.stock.push(piece({ id: 77, no: 'M900', note: 'my own' })));
      await compare(b);
      await compare(a);
      assert.deepEqual((await stored(a.page)).stock.map((p) => p.note), ['theirs']); // prettier-ignore
      // the one with a change of its own waits and says so
      await away.context.unroute(/8085|9099/);
      await away.page.reload();
      await away.page.waitForFunction(() => JSON.parse(localStorage.getItem('sheet-stock')).sync.stop === 'list');
      assert.equal((await stored(away.page)).stock[0].note, 'never sent');
      assert.match(await away.page.innerText('#syncstate'), /belongs to another account.*One change/s);
      await away.page.tap('#b-movenow-');
      await away.page.waitForSelector('.news');
      await settled(away.page, 0);
      assert.deepEqual((await stored(away.page)).stock.map((p) => p.note), ['my own']); // prettier-ignore
      // signing out and in again brings nothing of the other stock along
      await b.page.tap('#opts');
      await b.page.tap('#o-sync');
      await b.page.tap('#b-signout-');
      await b.page.tap('#b-signoutnow-');
      await b.page.waitForSelector('.visitor, #b-start-stock');
      assert.deepEqual((await stored(b.page)).stock, []);
      assert.deepEqual(away.errors, []);
      await away.context.close();
    },
    { stock: [piece({ id: 1, no: 'M1', note: 'theirs', on: old })], lastNo: 1 },
  );
});

test('wrong password, and somebody who is on no list', async () => {
  const p = await newPerson('nobody@example.com'),
    d = await device();
  await signIn(d, p.email);
  assert.match(await d.page.innerText('#signinerr'), /no stock for it/);
  await d.page.fill('#pass', 'wrong');
  await d.page.tap('#signinnow');
  await d.page.waitForFunction(() => /don’t match/.test(document.querySelector('#signinerr').textContent));
  assert.equal((await stored(d.page)).sync, undefined);
  // the password is kept nowhere
  assert.ok(!(await d.page.evaluate(() => JSON.stringify(localStorage))).includes(PASSWORD));
  await d.context.close();
});

test('the account page has no button for syncing, only a "Try again" once it is really stuck', async () => {
  await pair(async (a) => {
    const fails = (status, message) => (r) => r.fulfill({ status, json: { error: { status: message } } }),
      again = () => a.page.evaluate(() => dispatchEvent(new Event('online'))),
      until = (test) => a.page.waitForFunction(test);
    if (!(await a.page.$('#syncstate'))) {
      await a.page.tap('#opts');
      await a.page.tap('#o-sync');
    }
    assert.equal(await a.page.$('#b-synctry-'), null);
    // no signal, however often it tries
    await a.context.route(/8085|9099/, (r) => r.abort());
    for (let i = 0; i < 4; i++) {
      await again();
      await a.page.waitForTimeout(500);
    }
    await until(() => /No connection/.test(document.querySelector('#syncstate').textContent));
    assert.equal(await a.page.$('#b-synctry-'), null);
    // the server answers with nonsense: not the first time, but the third
    await a.context.unroute(/8085|9099/);
    await a.context.route(/8085/, fails(500, 'INTERNAL'));
    await again();
    await until(() => JSON.parse(localStorage.getItem('sheet-stock')).sync.fails === 1);
    assert.equal(await a.page.$('#b-synctry-'), null);
    for (const n of [2, 3]) {
      await again();
      await a.page.waitForFunction((n) => JSON.parse(localStorage.getItem('sheet-stock')).sync.fails >= n, n);
    }
    await a.page.waitForSelector('#b-synctry-');
    await a.context.unroute(/8085/);
    await a.page.tap('#b-synctry-');
    await a.page.waitForSelector('#b-synctry-', { state: 'detached' });
    assert.match(await a.page.innerText('#syncstate'), /Up to date/);
  });
});
test('the maintenance checklist is shared: a tick, an own task, and one removed on both sides of a gap', async () => {
  await pair(async (a, b) => {
    await settled(b.page, 0);
    await rounds(a, b);
    const now = Date.now();
    await edit(a.page, (s) => {
      Object.assign(s.tasks.find((x) => x.id === 'blades'), { done: 1, last: now, was: 0 }); // prettier-ignore
      s.tasks = s.tasks.filter((x) => x.id !== 'safety');
    });
    await edit(b.page, (s) => s.tasks.unshift({ id: 'tmjx1abcd', text: 'Oil the vice', done: 0, last: 0, was: 0 }));
    await rounds(a, b);
    await same(a, b);
    const { tasks } = await stored(b.page);
    assert.deepEqual([tasks[0].text, tasks.length, tasks.find((x) => x.id === 'blades').last, tasks.some((x) => x.id === 'safety')], ['Oil the vice', 7, now, false]); // prettier-ignore
  });
});

test('two devices with 0.52 move over: counts, new pictures and labels stay right, and an old version can no longer write', async () => {
  const photo = 'data:image/png;base64,iVBORw0KGgo=';
  await pair(
    async (a, b, { ws, x }) => {
      await settled(b.page, 0);
      await rounds(a, b);
      // as 0.52 left it: everything in the old place, no pictures or tasks there, and the second device has none either
      const items = (await itemsOf(ws)).filter((i) => i.key[0] !== 't'),
        plain = ({ photos, pic, pics, ...v }) => (void photos, void pic, void pics, v),
        times = {};
      for (const { key, v } of items) {
        const { body } = await request('PATCH', `/workspaces/${ws}/items/${encodeURIComponent(encodeURIComponent(key))}`, { fields: { v: { stringValue: JSON.stringify(plain(v)) }, gone: { booleanValue: false }, ops: { arrayValue: {} }, at: { timestampValue: new Date().toISOString() }, by: { stringValue: x.localId } } }, 'owner'); // prettier-ignore
        times[key] = [body.updateTime, JSON.stringify(plain(v))];
      }
      const { body } = await request('GET', `/workspaces/${ws}/shared?pageSize=300`, null, 'owner');
      await Promise.all([a, b].map((d) => d.context.route(/8085|9099/, (r) => r.abort())));
      for (const d of body.documents) await request('DELETE', d.name.split('/documents')[1].replaceAll('%', '%25'), null, 'owner'); // prettier-ignore
      const old = (s) => {
        for (const k of ['form', 'names', 'up', 'unused']) delete s.sync[k];
        s.sync.base = Object.fromEntries(Object.entries(times).map(([k, [t, v]]) => [k, { t, v, o: [] }]));
        Object.assign(s.sync, { at: new Date().toISOString(), sent: [], stop: 'list' });
      };
      await edit(a.page, (s) => (old(s), (s.stock[0].q -= 1)));
      await edit(b.page, (s) => (old(s), (s.stock[0].q -= 2), (s.stock[0].photos = []), (s.projects[0].pic = '')));
      const before = [await stored(a.page), await stored(b.page)].map((s) => s.sync.blocks['#']);
      await Promise.all([a, b].map((d) => d.context.unroute(/8085|9099/)));
      await rounds(a, b);
      await arrived(b.page, 1);
      await same(a, b);
      const [s, t] = [await stored(a.page), await stored(b.page)];
      assert.deepEqual([s.stock[0].q, s.sync.form, t.sync.form, s.sync.stop], [2, 2, 2, '']);
      assert.equal(t.projects[0].pic, t.stock[0].photos[0]);
      assert.ok(before[0][0][1] < before[1][0][0] || before[1][0][1] < before[0][0][0]);
      assert.deepEqual([s.sync.blocks['#'], t.sync.blocks['#']], before);
      const given = (await itemsOf(ws)).find((i) => i.key === 'c:#').v.n;
      assert.ok(given >= Math.max(before[0].at(-1)[1], before[1].at(-1)[1]));
    },
    { stock: [piece({ id: 1, q: 5, no: 'M1', photos: ['p1'] })], pics: { p1: photo }, picNo: 1, lastNo: 1, projects: [project(1, 'Bed', { pic: 'p1' })] }, // prettier-ignore
  );
});

test('deleted on one device, a piece is gone on the other, and Undo brings it back on both', async () => {
  await pair(async (a, b) => {
    await settled(b.page, 0);
    await rounds(a, b);
    const { id } = (await stored(a.page)).stock[0],
      there = async (d) => (await stored(d.page)).stock.some((p) => p.id === id);
    await edit(a.page, (s) => Object.assign(s, { v: 'stock', hist: ['home'] }));
    await a.page.locator(`.rows .more[data-v="${id}"]`).tap();
    await a.page.tap('#c-deletepiece');
    await a.page.tap('#d-surelydelete');
    await rounds(a, b);
    assert.deepEqual([await there(a), await there(b)], [false, false]);
    assert.equal((await stored(b.page)).uses.length, 0);
    await a.page.tap('#undoit');
    await rounds(a, b);
    assert.deepEqual([await there(a), await there(b)], [true, true]);
    await same(a, b);
  }, { stock: [{ id: 5, m: 'MDF', t: 6, l: 1000, w: 500, g: 0, q: 1, loc: 'Workshop', photos: [], note: '', no: 'M1', on: 1 }] }); // prettier-ignore
});
test('the record of the day adds up from both devices, also after Undo', async () => {
  const jar = (id) => ({ id, k: 'bucket', name: `Oil ${id}`, q: 5, o: 0, ml: 750, len: 0, d: 0, loc: '', no: '', pics: [], low: 0, on: 1 }); // prettier-ignore
  await pair(
    async (a, b) => {
      await settled(b.page, 0);
      await rounds(a, b);
      const fewer = async (d, name) => {
        const s = await stored(d.page),
          { id } = s.supplies.find((x) => x.name === name);
        await edit(d.page, (s) => Object.assign(s, { v: 'supply', sid: id, tab: 'paint', hist: ['home'] }));
        await d.page.tap('#pieceopts');
        await d.page.tap('#sheet [data-a=step][data-v="-1"]');
        await d.page.evaluate(() => document.querySelector('#sheet [data-a=shutsheet]').click());
      };
      await fewer(a, 'Oil 1');
      await fewer(b, 'Oil 1');
      await fewer(b, 'Oil 2');
      await rounds(a, b);
      await same(a, b);
      const s = await stored(a.page);
      assert.deepEqual(s.supplies.map((x) => x.q).sort(), [3, 4]);
      assert.deepEqual(
        s.days.map((x) => Object.values(x.s).sort()),
        [[-1, -2]],
      );
      // opened and undone, with a change from the other device in between
      await b.page.tap('#pieceopts');
      await b.page.tap('#sheet #u-openone');
      await fewer(a, 'Oil 2');
      await compare(a);
      await compare(b);
      await b.page.tap('#undoit');
      await rounds(b, a);
      await same(a, b);
      assert.deepEqual(
        (await stored(b.page)).days.map((x) => Object.values(x.s)),
        [[-2, -2]],
      );
    },
    { supplies: [jar(1), jar(2)] },
  );
});

const jar = { id: 7, k: 'bucket', name: 'Hard wax oil', q: 2, o: 1, ml: 750, len: 0, d: 0, loc: 'Workshop', no: 'SECRET-NO', pics: [], low: 1, on: 1 }; // prettier-ignore
// like edit(), for what a guest looks at
const editGuest = async (page, ws, patch) => {
  const s = await slot(page, ws);
  patch(s);
  await page.evaluate(([k, s]) => addEventListener('pagehide', () => localStorage.setItem(k, s)), [`sheet-stock-guest-${ws}`, JSON.stringify(s)]); // prettier-ignore
  await page.reload();
  await page.waitForSelector('#head');
};
const until = async (look, good) => {
  for (let i = 0; ; i++) {
    const x = await look();
    if (good(x) || i > 40) return x;
    await new Promise((ok) => setTimeout(ok, 100));
  }
};
const guestShelf = {
  stock: [
    piece({ id: 1, q: 2, no: 'M1', note: 'for Ms Private', loc: 'Secret shed', photos: ['p1'], on: 1798700000000 }),
    piece({ id: 2, no: 'O2', m: 'Oak panel', t: 27, l: 640, w: 420 }),
  ],
  locs: ['Workshop', 'Secret shed'],
  pics: { p1: 'data:image/png;base64,iVBORw0KGgo=' },
  picNo: 1,
  lastNo: 2,
  supplies: [{ ...jar, note: 'for Ms Private' }],
  projects: [project(1, 'Secret bed', { parts: [part()], plan: [{ p: 1, whole: 1, cuts: [[0, 0, 400, 300, 1]] }] })],
};
// the owner invites somebody; the link is what would be sent
async function invitation(owner) {
  const { page } = owner;
  if (!(await page.$('#b-guests-'))) {
    await page.tap('#opts');
    await page.tap('#o-sync');
  }
  await page.tap('#b-guests-');
  await page.tap('#b-invite-');
  await page.waitForSelector('#sheet [data-a=sendinvite]');
  await page.evaluate(() => {
    navigator.share = ({ text }) => ((window.sent = text), Promise.resolve());
    navigator.canShare = () => true;
  });
  await page.tap('#sheet [data-a=sendinvite]');
  const text = await page.waitForFunction(() => window.sent).then((x) => x.jsonValue());
  return text.match(/http\S+/)[0];
}
const slot = (page, ws) => page.evaluate((ws) => JSON.parse(localStorage.getItem(`sheet-stock-guest-${ws}`)), ws);
const accept = async (page, link, email, password = PASSWORD) => {
  await page.goto(link);
  await page.waitForSelector('#invited');
  await page.fill('#guestname', 'Kim');
  if (email) {
    await page.fill('#mail', email);
    await page.fill('#pass', password);
  }
  await page.tap('#signinnow');
};

test('a guest: invited by link, sees what is free and nothing private, changes nothing, and is out when removed', async () => {
  const a = await device(guestShelf),
    ws = `guests${process.pid}`,
    x = await newPerson(`owner-${ws}@example.com`);
  await setWorkspace(ws, [x.localId]);
  await signIn(a, x.email);
  await a.page.tap('#b-joinwith-add');
  await settled(a.page, 0);
  assert.deepEqual(await itemsOf(ws, 'window'), [], 'no copy before somebody is invited');
  const link = await invitation(a);
  assert.match(link, new RegExp(`#invite=${ws}\\.[0-9a-f]{30}\\.Test%20workshop$`));
  await compare(a);
  const copy = await until(
    () => itemsOf(ws, 'window'),
    (x) => x.length > 3,
  );
  assert.equal(copy.length, 4);
  assert.doesNotMatch(JSON.stringify(copy), /secret|private|note|loc|low|Side/i);

  const g = await device('new'),
    mail = `kim-${ws}@example.com`;
  await accept(g.page, link, mail);
  await g.page.waitForSelector('#guestof');
  await g.page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).stock.length === 2, `sheet-stock-guest-${ws}`); // prettier-ignore
  assert.match(await g.page.innerText('#guestof'), /Test workshop/);
  assert.equal(new URL(g.page.url()).hash, '');
  // the home screen: find and see, nothing to add, no shopping list
  assert.equal(await g.page.$('#cart'), null);
  assert.equal(await g.page.$('[data-a=start][data-v=add]'), null);
  await g.page.tap('#b-start-stock');
  const list = await g.page.innerText('#view');
  assert.match(list, /1 of 2 reserved/i);
  assert.doesNotMatch(list, /secret|private/i);
  assert.equal(await g.page.$$eval('.more, #addhere', (l) => l.length), 0);
  await g.page.tap('#view .piece');
  await g.page.waitForSelector('#b-askfor-');
  const allowed = await g.page.$$eval('[data-a]', (l) => l.map((b) => b.dataset.a));
  for (const no of ['use', 'reserve', 'edit', 'cardmenu', 'free']) assert.ok(!allowed.includes(no), no);
  // not even past the buttons
  await g.page.evaluate(() => {
    const b = document.createElement('button');
    b.dataset.a = 'use';
    document.querySelector('#view').append(b);
    b.click();
  });
  assert.equal((await slot(g.page, ws)).v, 'piece');
  await g.page.evaluate(() => (navigator.share = ({ text }) => ((window.sent = text), Promise.resolve())));
  await g.page.tap('#b-askfor-');
  assert.match(await g.page.evaluate(() => window.sent), /still free\? [MO]\d: .* mm/);
  // find, with a size
  await editGuest(g.page, ws, (s) => Object.assign(s, { v: 'results', find: { m: [], t: [], l: '300', w: '200', q: 1, got: 0 } })); // prettier-ignore
  assert.equal((await g.page.$$eval('#view [data-a=open]', (l) => l.length)) > 1, true);
  // paint: no counting, no shopping
  await editGuest(g.page, ws, (s) =>
    Object.assign(s, { v: 'supply', sid: s.supplies[0].id, tab: 'paint', hist: ['home'] }),
  );
  assert.doesNotMatch(await g.page.innerText('#view'), /shopping|SECRET|Workshop|Edit/);
  assert.equal(await g.page.$('#bar button[data-a=step]'), null);

  // what the owner does shows up; pictures too
  await edit(a.page, (s) => (s.stock.find((p) => p.no === 'O2').l = 555));
  await compare(a);
  await until(
    () => itemsOf(ws, 'window'),
    (x) => JSON.stringify(x).includes('555'),
  );
  const since = Date.now();
  await g.page.evaluate(() => dispatchEvent(new Event('online')));
  await g.page.waitForFunction(([k, t]) => JSON.parse(localStorage.getItem(k)).sync.last > t, [`sheet-stock-guest-${ws}`, since]); // prettier-ignore
  assert.ok((await slot(g.page, ws)).stock.some((p) => p.l === 555));
  // without a connection it all stays
  await g.context.route(/8085|9099/, (r) => r.abort());
  await g.page.reload();
  await g.page.waitForSelector('#head button');
  assert.equal((await slot(g.page, ws)).stock.length, 2);
  await g.context.unroute(/8085|9099/);

  // the same invitation again, for somebody else
  const h = await device('new');
  await accept(h.page, link, `second-${ws}@example.com`);
  await h.page.waitForSelector('#signinerr:not([hidden])');
  assert.match(await h.page.innerText('#signinerr'), /used already/);
  // the guest on another phone, with email and password only
  await h.page.goto(url);
  await h.page.reload();
  await h.page.tap('#b-notnow-');
  await h.page.tap('#b-page-sync');
  await typeSignIn(h.page, mail);
  await h.page.waitForSelector('#guestof');
  await h.page.tap('#opts');
  await h.page.tap('#o-sync');
  await h.page.tap('#b-stopguest-');
  await h.page.waitForSelector('.visitor');
  assert.equal(await h.page.evaluate(() => Object.keys(localStorage).filter((k) => /guest|looking/.test(k)).length), 0);

  // removed
  await a.page.tap('#back');
  await a.page.tap('#b-guests-');
  await a.page.waitForSelector('[data-a=guest]');
  assert.match(await a.page.innerText('#view'), new RegExp(`Kim\\s+${mail}`));
  await a.page.tap('[data-a=guest]');
  await a.page.tap('#sheet [data-a=dropguest]');
  await a.page.waitForFunction(() => !document.querySelector('[data-a=guest]'));
  await g.page.evaluate(() => dispatchEvent(new Event('online')));
  await g.page.waitForSelector('.visitor');
  assert.match(await g.page.innerText('.news'), /no longer look at the stock of Test workshop/);
  assert.equal(await g.page.evaluate(() => Object.keys(localStorage).filter((k) => /guest|looking/.test(k)).length), 0);
  assert.deepEqual([...a.errors, ...g.errors, ...h.errors], []);
  await Promise.all([a, g, h].map((d) => d.context.close()));
});

test('somebody with a stock of their own looks at another one: both stay apart, also what is waiting to be sent', async () => {
  await pair(
    async (a, b, { ws, y }) => {
      await setWorkspace(`${ws}b`, [y.localId]);
      await setWorkspace(ws, [(await stored(a.page)).sync.uid]);
      await b.page.reload();
      await b.page.waitForFunction((ws) => JSON.parse(localStorage.getItem('sheet-stock')).sync.ws === ws, `${ws}b`);
      await edit(b.page, (s) => s.stock.push(piece({ id: 77, no: 'M900', note: 'my own' })));
      await compare(b);
      const link = await invitation(a);
      await until(
        () => itemsOf(ws, 'window'),
        (x) => x.length > 1,
      );
      // a change without a connection, before going over
      await b.context.route(/8085|9099/, (r) => r.abort());
      await edit(b.page, (s) => (s.stock[0].q = 4));
      await b.context.unroute(/8085|9099/);
      await b.page.goto('about:blank');
      await accept(b.page, link);
      await b.page.waitForSelector('#guestof');
      await b.page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).stock.length === 1, `sheet-stock-guest-${ws}`); // prettier-ignore
      assert.deepEqual((await stored(b.page)).stock.map((p) => [p.note, p.q]), [['my own', 4]]); // prettier-ignore
      await b.page.tap('#opts');
      await b.page.tap('#o-sync');
      await b.page.tap('#b-leaveguest-');
      await b.page.waitForSelector('#cart');
      await compare(b);
      assert.deepEqual((await itemsOf(`${ws}b`)).filter((x) => x.key[0] === 's').map((x) => x.v.q), [4]); // prettier-ignore
      assert.deepEqual((await itemsOf(ws)).filter((x) => x.key[0] === 's').map((x) => x.v.note), ['theirs']); // prettier-ignore
      // and over again from the account page; signing out takes both along
      await b.page.tap('#opts');
      await b.page.tap('#o-sync');
      await b.page.tap('[data-a=lookat]');
      await b.page.waitForSelector('#guestof');
      await b.page.tap('#opts');
      await b.page.tap('#o-sync');
      await b.page.tap('#b-leaveguest-');
      await b.page.waitForSelector('#cart');
      await b.page.tap('#opts');
      await b.page.tap('#o-sync');
      await b.page.tap('#b-signout-');
      await b.page.tap('#b-signoutnow-');
      await b.page.waitForSelector('.visitor');
      assert.equal(await b.page.evaluate(() => Object.keys(localStorage).filter((k) => /-guest-/.test(k)).length), 0);
    },
    { stock: [piece({ id: 1, no: 'M1', note: 'theirs', on: 1798700000000 })], lastNo: 1 },
  );
});

// ---- receipts: they belong to the person. All of them are made up

const pdf = (name, size = 40) => ({ name, mimeType: 'application/pdf', buffer: Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(size, name)]) }); // prettier-ignore
const pictureOfPaper = async (page) =>
  Buffer.from(
    await page.evaluate(() => {
      const c = Object.assign(document.createElement('canvas'), { width: 1500, height: 3000 }),
        x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, 1500, 3000);
      x.fillStyle = '#222';
      x.font = '60px sans-serif';
      x.fillText('Sample shop, item 12.50', 100, 300);
      return c.toDataURL('image/jpeg').split(',')[1];
    }),
    'base64',
  );
const openReceipts = async ({ page }) => {
  while (!(await page.locator('#opts').count())) await page.tap('#back');
  await page.tap('#opts');
  await page.tap('#o-receipts');
  await page.waitForSelector('#receiptcamera', { state: 'attached' });
};
// the way he does it: while he is choosing, the screen must not be drawn anew, or the file would be lost
const addReceipt = async ({ page }, file) => {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.tap('label:has(#receiptfile)')]);
  await page.waitForTimeout(700);
  await chooser.setFiles(file);
};
const receiptList = async ({ page }) => (await stored(page)).receipts.map((r) => r.name || r.type);
const becomes = async (what, get, want) => {
  for (let i = 0; ; i++) {
    const got = await get();
    if (JSON.stringify(got) === JSON.stringify(want)) return;
    assert.ok(i < 50, `${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
    await new Promise((ok) => setTimeout(ok, 200));
  }
};
// the files in a device's own database, by id: how big each is
const receiptFiles = ({ page }) =>
  page.evaluate(
    async () =>
      (await indexedDB.databases()).some((x) => x.name === 'sheet-stock-receipts') &&
      new Promise((ok) => {
        indexedDB.open('sheet-stock-receipts', 1).onsuccess = ({ target: { result: db } }) => {
          const store = db.transaction('files').objectStore('files'),
            keys = store.getAllKeys(),
            all = store.getAll();
          all.onsuccess = () => (
            db.close(),
            ok(Object.fromEntries(keys.result.map((k, i) => [k, all.result[i].size])))
          );
        };
      }),
  );
const onServer = async (uid) => {
  const all = async (place) => (await request('GET', `/people/${uid}/${place}?pageSize=300`, null, 'owner')).body.documents || []; // prettier-ignore
  return [
    (await all('receipts')).filter((d) => !d.fields.gone.booleanValue).length,
    (await all('receiptfiles')).length,
  ];
};
const lookAgain = (d) => edit(d.page, (s) => s.sync && Object.assign(s.sync.rc, { last: 0 }));
const signOutHere = async ({ page }, end = '.visitor') => {
  await edit(page, (s) => Object.assign(s, { v: 'sync', hist: ['home'] }));
  await page.tap('#b-signout-');
  const question = await page.locator('.ask').innerText();
  await page.tap('#b-signoutnow-');
  await page.waitForSelector(end);
  return question;
};

test('receipts: on every device of the same login, on no one else’s, and gone everywhere once removed', async () => {
  await pair(async (a, mate, { ws, x, y }) => {
    const b = await device();
    await signIn(b, x.email);
    await settled(b.page, 0);
    await openReceipts(a);
    assert.match(await a.page.locator('#receiptnote').innerText(), /personal details\. They sync to your account only/);
    await a.page.setInputFiles('#receiptcamera', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: await pictureOfPaper(a.page) }); // prettier-ignore
    await becomes('added', () => receiptList(a), ['image/jpeg']);
    await addReceipt(a, pdf('big.pdf', 2e6)); // three parts
    await becomes('both added', () => receiptList(a), ['image/jpeg', 'big.pdf']);
    await becomes('sent', () => onServer(x.localId), [2, 4]);
    await becomes('marked as sent', () => a.page.locator('.receipts').innerText().then((t) => /not sent|only on/i.test(t)), false); // prettier-ignore

    await lookAgain(b);
    await becomes('list', () => receiptList(b), ['image/jpeg', 'big.pdf']);
    await openReceipts(b);
    await b.page.waitForFunction(() => document.querySelector('.receipts img')?.naturalWidth === 320);
    assert.deepEqual(await receiptFiles(b), {}); // the files only come when somebody looks
    await b.page.locator('.receipts button').last().tap();
    await b.page.waitForFunction(() => document.querySelector('.paper img')?.naturalWidth === 1200);
    await b.page.tap('#back');
    await b.page.locator('.receipts button').first().tap();
    await becomes('the same files', async () => await receiptFiles(b), await receiptFiles(a));

    // the other person on the same list has the stock and nothing of the receipts
    await lookAgain(mate);
    await compare(mate);
    await openReceipts(mate);
    assert.deepEqual([await receiptList(mate), await receiptFiles(mate)], [[], false]);
    assert.ok(!/receipt|big\.pdf/.test(JSON.stringify(await itemsOf(ws))));
    assert.deepEqual(await onServer(y.localId), [0, 0]);

    // removed with Undo, then for good
    await b.page.tap('#b-binreceipt-');
    await b.page.tap('#undo button');
    await compare(b);
    assert.deepEqual(await onServer(x.localId), [2, 4]);
    await b.page.locator('.receipts button').first().tap();
    await b.page.tap('#b-binreceipt-');
    await b.page.waitForSelector('#undo', { state: 'hidden', timeout: 12000 });
    await compare(b);
    await becomes('erased', () => onServer(x.localId), [1, 1]);
    await lookAgain(a);
    await becomes('gone on the first device', () => receiptList(a), ['image/jpeg']);
    assert.equal(Object.keys(await receiptFiles(a)).length, 1);
    assert.deepEqual(b.errors, []);
    await b.context.close();
  });
});
test('receipts from before are only sent after a yes, and stay when the login leaves', async () => {
  const x = await newPerson('older@example.com');
  await setWorkspace('older', [x.localId]);
  const d = await device();
  await openReceipts(d);
  assert.match(await d.page.locator('#receiptnote').innerText(), /They stay on this device/);
  await addReceipt(d, pdf('first.pdf'));
  await becomes('added', () => receiptList(d), ['first.pdf']);
  await d.page.tap('#back');
  await signIn(d, x.email);
  await settled(d.page, 0);
  await compare(d);
  await openReceipts(d);
  assert.match(
    await d.page.locator('#receiptask').innerText(),
    /One receipt is only on this device.*older@example\.com/,
  );
  await d.page.tap('#b-keepreceipts-');
  assert.equal(await d.page.locator('#receiptask').count(), 0);
  await addReceipt(d, pdf('second.pdf'));
  await becomes('only the new one', () => onServer(x.localId), [1, 1]);
  assert.match(
    await signOutHere(d, '#b-start-stock'),
    /Your receipts do too.*One receipt that is only on this device stays here/,
  );
  assert.deepEqual(await receiptList(d), ['first.pdf']);
  await becomes('files left', async () => Object.keys(await receiptFiles(d)).length, 1);

  await signIn(d, x.email);
  await becomes('back from the account', () => receiptList(d), ['first.pdf', 'second.pdf']);
  await openReceipts(d);
  await d.page.tap('#b-syncreceipts-');
  await becomes('both', () => onServer(x.localId), [2, 2]);
  assert.deepEqual(d.errors, []);
  await d.context.close();
});
test('receipts that can’t be sent are not lost by signing out, nor shown to the next one', async () => {
  const [x, y] = [await newPerson('one@example.com'), await newPerson('next@example.com')];
  await setWorkspace('mine', [x.localId]);
  await setWorkspace('theirs', [y.localId]);
  const d = await device('new'),
    signInFirst = async (email) => {
      await d.page.tap('#b-page-sync');
      await signInHere(d, email);
    };
  await signInFirst(x.email);
  await settled(d.page, 0);
  await openReceipts(d);
  // as long as the new rules are not published, the server refuses them; the stock goes on
  await d.context.route(/8085/, (r) =>
    (r.request().postData() || '').includes('/people/')
      ? r.fulfill({ status: 403, json: { error: { status: 'PERMISSION_DENIED', message: 'no' } } })
      : r.continue(),
  );
  await addReceipt(d, pdf('waiting.pdf'));
  await becomes('waits', () => d.page.locator('.receipts small').first().innerText().then((t) => t.includes('Not sent yet')), true); // prettier-ignore
  await compare(d);
  await signOutHere(d, '#b-signoutanyway-');
  assert.match(
    await d.page.locator('.ask').innerText(),
    /One receipt couldn’t be sent. It stays on this device, hidden/,
  );
  await d.page.tap('#b-signoutanyway-');
  await d.page.waitForSelector('.visitor');
  assert.deepEqual(await receiptList(d), []);
  await d.context.unroute(/8085/);

  await signInFirst(y.email);
  await settled(d.page, 0);
  await openReceipts(d);
  assert.equal(await d.page.locator('.receipts button, #receiptask').count(), 0);
  await signOutHere(d);
  await signInFirst(x.email);
  await becomes('back', () => receiptList(d), ['waiting.pdf']);
  await becomes('sent now', () => onServer(x.localId), [1, 1]);
  assert.deepEqual(await onServer(y.localId), [0, 0]);
  assert.deepEqual(d.errors, []);
  await d.context.close();
});
test('receipts of a backup, loaded before signing in, are not in the account twice, and a removed one can come back', async () => {
  const x = await newPerson('backup@example.com');
  await setWorkspace('backup', [x.localId]);
  const d = await device();
  await signIn(d, x.email);
  await settled(d.page, 0);
  await openReceipts(d);
  await addReceipt(d, pdf('account.pdf'));
  await becomes('added', () => receiptList(d), ['account.pdf']);
  await addReceipt(d, pdf('removed.pdf'));
  await becomes('sent', () => onServer(x.localId), [2, 2]);
  const { receipts } = await stored(d.page),
    data = `data:application/pdf;base64,${Buffer.from('%PDF-1.4').toString('base64')}`,
    file = { app: 'sheet-stock', mm: 1, at: '1/1/2026', stock: [], mats: [], locs: ['Workshop'], receipts, files: Object.fromEntries(receipts.map((r) => [r.id, data])) }; // prettier-ignore
  await d.page.locator('.receipts button').first().tap();
  await d.page.tap('#b-binreceipt-');
  await signOutHere(d, '#b-start-stock, .visitor');
  assert.deepEqual(await onServer(x.localId), [1, 1]);
  await edit(d.page, (s) => Object.assign(s, { local: 1, v: 'files', hist: ['home'] }));
  await d.page.setInputFiles('#restore', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) }); // prettier-ignore
  await d.page.tap('#b-doload-');
  await becomes('loaded', () => receiptList(d), ['account.pdf', 'removed.pdf']);
  await edit(d.page, (s) => Object.assign(s, { v: 'home', hist: [] }));
  await signIn(d, x.email);
  await settled(d.page, 0);
  await openReceipts(d);
  await d.page.tap('#b-syncreceipts-');
  await becomes('both', () => onServer(x.localId), [2, 2]);
  assert.deepEqual(await receiptList(d), ['account.pdf', 'removed.pdf']);
  assert.deepEqual(d.errors, []);
  await d.context.close();
});

test('invited to a stock of their own: only that email, only once it is confirmed, and both stay apart', async () => {
  const ws = `own${process.pid}`,
    x = await newPerson(`host-${ws}@example.com`),
    mail = `new-${ws}@example.com`;
  await setWorkspace(ws, [x.localId]);
  const a = await device({ stock: [piece({ id: 1, no: 1, note: 'the host’s' })] });
  await signIn(a, x.email);
  await a.page.tap('#b-joinwith-add');
  await settled(a.page, 0);
  assert.equal(await a.page.$('#b-ownstocks-'), null, 'nobody invites who isn’t marked');
  await setMayInvite(ws);
  await a.page.tap('#back');
  await a.page.tap('#opts');
  await a.page.tap('#o-sync');
  await a.page.tap('#b-ownstocks-');
  await a.page.fill('#newmail', mail.toUpperCase());
  await a.page.tap('#newinvite');
  await a.page.waitForSelector('[id^=b-sendown-]');
  const code = (await a.page.getAttribute('[id^=b-sendown-]', 'data-v')).toString(),
    link = `${url}#stock=${ws}.${code}.${encodeURIComponent(mail)}`;

  const b = await device({ stock: [piece({ id: 1, no: 1, m: 'Oak', note: 'the guest’s' })] });
  await b.page.goto(link);
  await b.page.waitForSelector('#stockname');
  assert.equal(await b.page.inputValue('#mail'), mail);
  assert.equal(new URL(b.page.url()).hash, '');
  await b.page.fill('#stockname', 'Kim’s shed');
  await b.page.fill('#pass', PASSWORD);
  await b.page.tap('#signinnow');
  await b.page.waitForSelector('#b-mailagain-');
  await b.page.tap('#signinnow');
  await b.page.waitForSelector('#signinerr:not([hidden])');
  assert.match(await b.page.innerText('#signinerr'), /isn’t confirmed/);
  // phones forget the page while he reads his mail
  await b.page.reload();
  await b.page.waitForSelector('#b-mailagain-');
  await b.page.tap('#b-mailagain-');
  await b.page.waitForFunction(() => /Another message/.test(document.querySelector('#signinerr').textContent));
  assert.equal((await confirmEmail(mail)).status, 200);
  await b.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await b.page.tap('#b-joinwith-add');
  await settled(b.page, 0);
  assert.match(await b.page.innerText('.account'), /Kim’s shed/);
  assert.equal(await b.page.$('#b-ownstocks-'), null);
  const s = await stored(b.page);
  assert.notEqual(s.sync.ws, ws);
  assert.equal(s.stock.length, 1);
  assert.doesNotMatch(JSON.stringify(await itemsOf(s.sync.ws)), /host/);
  assert.doesNotMatch(JSON.stringify(await itemsOf(ws)), /guest/);
  // a second device just signs in
  const c = await device('new');
  await c.page.tap('#b-page-sync');
  await signInHere(c, mail);
  await settled(c.page, 0);
  assert.equal((await stored(c.page)).stock[0].m, 'Oak');
  // used up, and the host sees that it was
  const d = await device('new');
  await d.page.goto(link.replace('new-', 'other-'));
  await d.page.fill('#stockname', 'X');
  await d.page.fill('#pass', PASSWORD);
  await d.page.tap('#signinnow');
  await d.page.waitForSelector('#b-mailagain-');
  await until(() => confirmEmail(mail.replace('new-', 'other-')).catch(() => ({})), (r) => r.status === 200); // prettier-ignore
  await d.page.tap('#signinnow');
  await d.page.waitForSelector('#signinerr:not([hidden])');
  assert.match(await d.page.innerText('#signinerr'), /used already/);
  await a.page.reload();
  await a.page.waitForFunction((mail) => document.querySelector('.plain li')?.textContent === mail, mail);
  if (process.env.SHOTS) for (const [n, p] of Object.entries({ a, b, c, d })) await p.page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); // prettier-ignore
  assert.deepEqual([...a.errors, ...b.errors, ...c.errors, ...d.errors], []);
});

// ---- deleting an account

const leaveScreen = async ({ page }) => {
  if (!(await page.locator('#s-leave').count())) {
    while (!(await page.locator('#opts').count())) await page.tap('#back');
    await page.tap('#opts');
    await page.tap('#o-sync');
  }
  await page.tap('#s-leave');
};
const deleteWith = async ({ page }, password = PASSWORD) => {
  await page.fill('#pass', password);
  await page.tap('#leavenow');
};
// every entry on the server, past the rules
const everything = async () => {
  const names = [],
    look = async (path) => {
      const { body } = await request('POST', `${path}:listCollectionIds`, {}, 'owner');
      for (const c of body.collectionIds || []) {
        const docs = (await request('GET', `${path}/${c}?pageSize=300&showMissing=true`, null, 'owner')).body.documents || []; // prettier-ignore
        for (const d of docs) {
          const at = d.name.split('/documents')[1];
          if (d.createTime) names.push(at + JSON.stringify(d.fields || {}));
          await look(at);
        }
      }
    };
  await look('');
  return names;
};
const canSignIn = async (email) => !!(await signInOnServer(email)).idToken;

test('deleting an account: nothing of it is left on the server, a guest is out, and the other device says so', async () => {
  const ws = `leave${process.pid}`,
    x = await newPerson(`${ws}@example.com`),
    a = await device(guestShelf);
  await setWorkspace(ws, [x.localId]);
  await signIn(a, x.email);
  await a.page.tap('#b-joinwith-add');
  await settled(a.page, 0);
  const link = await invitation(a);
  await compare(a);
  await until(() => itemsOf(ws, 'window'), (l) => l.length > 3); // prettier-ignore
  const g = await device('new');
  await accept(g.page, link, `kim-${ws}@example.com`);
  await g.page.waitForSelector('#guestof');
  const b = await device('new');
  await b.page.tap('#b-page-sync');
  await signInHere(b, x.email);
  await settled(b.page, 0);
  await a.page.evaluate(() => document.querySelector('#sheet').open && document.querySelector('#sheet').close());
  await openReceipts(a);
  await addReceipt(a, pdf('made-up.pdf'));
  await until(async () => (await everything()).filter((n) => n.startsWith(`/people/${x.localId}/receipts/`)), (l) => l.length); // prettier-ignore
  await until(() => photosOf(ws), (l) => l.length); // prettier-ignore
  const mine = async () => (await everything()).filter((n) => n.includes(x.localId) || n.includes(ws));
  assert.ok((await mine()).length > 10);

  await leaveScreen(a);
  const before = await mine();
  await deleteWith(a, 'not-the-password');
  await a.page.waitForSelector('#signinerr:not([hidden])');
  assert.match(await a.page.innerText('#signinerr'), /not the password/);
  assert.deepEqual(await mine(), before, 'a wrong password deletes nothing');
  // the connection breaks halfway; doing it again finishes it
  let left = 3;
  await a.context.route(/:commit/, (r) => (left-- > 0 ? r.continue() : r.abort()));
  await deleteWith(a);
  await a.page.waitForSelector('#signinerr:not([hidden])');
  assert.match(await a.page.innerText('#signinerr'), /No connection/);
  assert.ok(await canSignIn(x.email));
  await a.context.unroute(/:commit/);
  await a.page.reload();
  await leaveScreen(a);
  await deleteWith(a);
  await a.page.waitForSelector('.visitor, #b-start-stock');
  assert.match(await a.page.innerText('.news'), /account is deleted/);
  const guestNote = (n) => n.startsWith('/people/') && n.includes('guestOf') && !n.includes(x.localId);
  assert.deepEqual(
    (await mine()).filter((n) => !guestNote(n)),
    [],
  );
  assert.equal(await canSignIn(x.email), false);
  const s = await stored(a.page);
  assert.equal(s.sync, undefined);
  assert.deepEqual([s.stock.length, s.receipts.length, s.held.length], [0, 0, 0]);
  assert.deepEqual(await receiptFiles(a), {});

  await g.page.evaluate(() => dispatchEvent(new Event('online')));
  await g.page.waitForSelector('.visitor');
  await b.page.evaluate(() => dispatchEvent(new Event('online')));
  await b.page.waitForFunction(() => JSON.parse(localStorage.getItem('sheet-stock')).sync.stop === 'gone');
  assert.match(await b.page.innerText('#syncstate'), /was deleted/);
  assert.equal((await stored(b.page)).stock.length, 2, 'nothing disappears by itself');
  assert.deepEqual([...a.errors, ...g.errors, ...b.errors], []);
  await Promise.all([a, b, g].map((d) => d.context.close()));
});

test('deleting an account whose stock others work on: it stays with them. A guest leaves the list', async () => {
  const ws = `stays${process.pid}`,
    [x, y] = await Promise.all(['x', 'y'].map((n) => newPerson(`${n}-${ws}@example.com`))),
    a = await device(guestShelf);
  await setWorkspace(ws, [x.localId, y.localId]);
  await signIn(a, x.email);
  await a.page.tap('#b-joinwith-add');
  await settled(a.page, 0);
  const link = await invitation(a);
  await a.page.evaluate(() => document.querySelector('#sheet').open && document.querySelector('#sheet').close());
  const g = await device('new'),
    kim = `kim-${ws}@example.com`;
  await accept(g.page, link, kim);
  await g.page.waitForSelector('#guestof');
  await leaveScreen(g);
  await deleteWith(g);
  await g.page.waitForSelector('.visitor');
  assert.equal(await canSignIn(kim), false);
  assert.deepEqual(
    (await everything()).filter((n) => n.includes(kim) || n.startsWith(`/workspaces/${ws}/guests`)),
    [],
  );
  assert.equal(await g.page.evaluate(() => Object.keys(localStorage).filter((k) => /guest|looking/.test(k)).length), 0);

  const before = await itemsOf(ws);
  await leaveScreen(a);
  // rules on the server from before: refused at the first step, and it all goes on as if nothing had been
  await a.context.route(/:commit/, (r) => r.fulfill({ status: 403, json: { error: { code: 403, status: 'PERMISSION_DENIED', message: '' } } })); // prettier-ignore
  await deleteWith(a);
  await a.page.waitForSelector('#signinerr:not([hidden])');
  assert.match(await a.page.innerText('#signinerr'), /not switched on yet. Nothing was deleted/);
  assert.equal((await stored(a.page)).sync.stop, '');
  await a.context.unroute(/:commit/);
  await deleteWith(a);
  await a.page.waitForSelector('.visitor, #b-start-stock');
  assert.equal(await canSignIn(x.email), false);
  assert.deepEqual(await itemsOf(ws), before);
  const { body } = await request('GET', `/workspaces/${ws}`, null, 'owner');
  assert.deepEqual(body.fields.members.arrayValue.values.map((v) => v.stringValue), [y.localId]); // prettier-ignore
  assert.deepEqual([...a.errors, ...g.errors], []);
  await Promise.all([a, g].map((d) => d.context.close()));
});
