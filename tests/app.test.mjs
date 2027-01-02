// Clicks through the built app in a real browser at phone size.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { oldPhone, workshop } from './data.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.wasm': 'application/wasm' };
let server, browser, url;

before(async () => {
  server = createServer((req, res) => {
    const path = req.url.split('?')[0].replace(/\/$/, '/index.html');
    try {
      const body = readFileSync(new URL('..' + path, import.meta.url));
      res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/json' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((ok) => server.listen(0, ok));
  url = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => {
  await browser.close();
  server.close();
});

// the bars of a 13-digit code, 95 of them, 1 = dark
const SEEN = '4003530158407';
const barsOf = (code) => {
  const odd = [
      '0001101',
      '0011001',
      '0010011',
      '0111101',
      '0100011',
      '0110001',
      '0101111',
      '0111011',
      '0110111',
      '0001011',
    ],
    flip = (x) => x.replace(/./g, (b) => 1 - b),
    even = odd.map((x) => [...flip(x)].reverse().join('')),
    first = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][
      code[0]
    ],
    left = [...code.slice(1, 7)].map((n, i) => (first[i] === 'L' ? odd : even)[n]).join(''),
    right = [...code.slice(7)].map((n) => flip(odd[n])).join('');
  return `101${left}01010${right}101`;
};

// a fresh phone; any error on the page fails the test, blocked scripts included
// has: what is on it. 'wood' = pieces only, 'all' = projects, hardware and paint too, 'nothing' = in use, but empty,
// 'samples' = left by 0.78, 'new' = as it comes, which only shows the page for visitors
async function phone(run, { has = 'wood', ...options } = {}) {
  const context = await browser.newContext({
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
    ...options,
  });
  const page = await context.newPage(),
    errors = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => errors.push(e.stack || e.message)); // with the place, as some show only now and then
  // the public list of products answers 404 for what it doesn't know, which the browser reports
  const unknownProduct = (m) => /^https:\/\/world\.open\w+facts\.org\//.test(m.location().url);
  page.on('console', (m) => m.type() === 'error' && !unknownProduct(m) && errors.push(m.text()));
  await page.goto(url);
  await page.waitForSelector('.visitor');
  if (has !== 'new') {
    const more =
      has === 'nothing'
        ? { local: 1 }
        : has === 'samples'
          ? oldPhone()
          : { ...workshop(), ...(has === 'wood' && { projects: [], supplies: [] }) };
    await page.evaluate((more) => {
      const s = { ...JSON.parse(localStorage.getItem('sheet-stock')), ...more };
      addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
    }, more);
    await page.reload();
    await page.waitForSelector(has === 'samples' ? '.visitor, #b-start-stock' : '#b-start-stock'); // nothing is left without the samples
  }
  await run(page, context);
  assert.deepEqual(errors, []);
  await context.close();
}
// the shopping list: what the three dots of a line offer. One that is bought already offers to put it back
const LINE = '[data-a=linemenu]:not([data-n^=got])',
  GOT = '[data-a=linemenu][data-n^=got]';
async function buyLine(page, line = LINE) {
  await page.locator(line).first().tap();
  await page.tap('#l-linebought');
}
async function putBack(page) {
  await page.locator(GOT).first().tap();
  await page.tap('#l-lineback');
}
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sheet-stock')));
// ids are made up on the spot, so '#project-1' stands for the first project, '#p-2' for the second piece and so on
const nth = async (page, selector) => {
  const [all, kind, n] = selector.match(/([a-z]+)-(\d+)/),
    list = { p: 'stock', project: 'projects', forproject: 'projects', extra: 'extras' }[kind] || 'supplies';
  return selector.replace(all, `${kind}-${(await stored(page))[list][n - 1].id}`);
};
// the dialog for reserving and using, see ask.js
const question = (page) => page.locator('#sheet[open] h2').innerText();
const title = (page) => page.locator('#view h1').first().innerText();
// one size question after another; the next one has to be on the screen before it is answered
const answer = async (page, numbers) => {
  for (const number of numbers) {
    const before = await title(page);
    await page.fill('.num input', number);
    await page.locator('.num input').blur();
    await page.waitForSelector('#phone:not(.typing)'); // the page moves back once the keyboard is gone
    await page.tap('#next');
    await page.waitForFunction((t) => document.querySelector('#view h1')?.innerText !== t, before);
  }
};
const openFiles = async (page) => {
  await page.tap('#opts');
  await page.tap('#o-settings');
  await page.tap('#s-files');
};
const give = (page, backup) =>
  page.setInputFiles('#restore', {
    name: 'b.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });
const backup = (more) => ({
  app: 'sheet-stock',
  mm: 1,
  stock: [{ m: 'MDF', t: 6, l: 1000, w: 500, q: 1, loc: 'Workshop', photos: [] }],
  mats: [{ n: 'MDF', t: [6], full: [] }],
  locs: ['Workshop'],
  lastLoc: 'Workshop',
  pics: {},
  ...more,
});
const addFullSheet = async (page) => {
  await page.tap('#b-start-add');
  await page.tap('#b-am-MDF');
  await page.tap('#b-at-6');
  await page.locator('[data-a=full]').first().tap();
  await page.locator('[data-a=al]').first().tap();
  await page.tap('#next');
  await page.waitForSelector('.write, #b-twin-apart');
  if (await page.locator('#b-twin-apart').count()) await page.tap('#b-twin-apart');
  await page.waitForSelector('.write');
  await page.tap('#next');
  await page.waitForSelector('#b-start-stock');
};

test('a new visitor sees one page with the way in, and a backup opens the whole app', () =>
  phone(
    async (page) => {
      assert.equal(await page.locator('#opts, #b-start-add').count(), 0);
      await page.tap('#b-page-sync');
      await page.waitForSelector('#signin');
      await give(page, backup());
      await page.tap('#b-doload-');
      await page.waitForSelector('#b-start-stock');
      // it stays the whole app, also when nothing is left
      await page.evaluate(() => {
        const s = { ...JSON.parse(localStorage.getItem('sheet-stock')), stock: [] };
        addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
      });
      await page.reload();
      await page.waitForSelector('#b-start-stock');
    },
    { has: 'new' },
  ));
test('add a full sheet, and it is still there after a restart', () =>
  phone(async (page) => {
    const before = (await stored(page)).stock.length;
    await addFullSheet(page);
    await page.reload();
    await page.waitForSelector('#b-start-stock');
    const { stock } = await stored(page);
    assert.equal(stock.length, before + 1);
    assert.deepEqual([stock.at(-1).l, stock.at(-1).w], [2800, 2070]);
  }));

test('find a piece, use it, undo it', () =>
  phone(async (page) => {
    const before = (await stored(page)).stock;
    await page.tap('#b-start-find');
    const pick = page.locator('[data-a=tick]').first();
    await pick.tap();
    assert.equal(await page.locator('#b-skip-').count(), 0, 'a choice that matters cannot also not matter');
    await page.tap('#b-unpick-');
    assert.equal(await page.locator('[data-a=tick].on').count(), 0);
    assert.equal(await page.locator('#b-skip-').count(), 1);
    await pick.tap();
    await page.tap('#next');
    await page.tap('#b-skip-');
    await page.tap('#b-skip-');
    await page.locator('#view .piece').first().tap();
    await page.tap('#use');
    if (await page.locator('#askgo').count()) await page.tap('#askgo');
    await page.waitForSelector('#b-left-');
    assert.notDeepEqual((await stored(page)).stock, before);
    await page.tap('#undoit');
    assert.deepEqual((await stored(page)).stock, before);
  }));

test('the message with Undo floats over the home screen and moves nothing', () =>
  phone(async (page) => {
    const places = () =>
      page.evaluate(() =>
        ['.brand', '#b-start-find', '#b-start-add', '#b-start-stock', 'footer'].map(
          (s) => document.querySelector(s).getBoundingClientRect().top,
        ),
      );
    const before = await places();
    await addFullSheet(page);
    assert.equal(await page.locator('#undoit').isVisible(), true);
    assert.deepEqual(await places(), before);
    await page.tap('#b-start-stock'); // still within reach beside the message
    assert.match(await page.locator('#head').innerText(), /My stock/);
  }));

test('of several alike it asks how many were used, and never takes more than there are', () =>
  phone(async (page) => {
    const several = (await stored(page)).stock.find((p) => p.q > 2);
    const left = async () => (await stored(page)).stock.find((p) => p.id === several.id)?.q || 0;
    const use = async () => {
      await page.locator(`#p-${several.id}`).tap();
      await page.tap('#use');
      assert.match(await question(page), /How many/);
    };
    await page.tap('#b-start-stock');
    await use();
    assert.equal(await left(), several.q, 'nothing is gone before the answer');
    await page.tap('#askmoreq');
    await page.tap('#askgo');
    assert.equal(await left(), several.q - 2);
    assert.match(await page.locator('#view').innerText(), new RegExp(`${several.q - 2} left`));
    await page.tap('#undoit');
    assert.equal(await left(), several.q);
    assert.equal((await stored(page)).v, 'piece', 'Undo leads back to its page');
    await page.tap('#use');
    for (let i = 1; i < several.q; i++) await page.tap('#askmoreq');
    assert.equal(await page.locator('#askmoreq').isDisabled(), true);
    await page.tap('#askgo');
    assert.equal(await left(), 0);
    await page.tap('#b-finish-');
    assert.equal((await stored(page)).v, 'stock', 'it has no page any more');
  }));

const barsAt = (page) =>
  page.locator('.filters, .pills, .links.sort, #sort, #flip, #deckswitch').evaluateAll((all) =>
    all.map((e) => {
      const { x, y, width, height } = e.getBoundingClientRect();
      return [e.id || e.className, x, y, width, height];
    }),
  );
test('My stock as a stack: the switch, pushing through it, opening, and back to the cards at the same piece', () =>
  phone(async (page) => {
    const front = () => page.locator('#deckcard').getAttribute('data-v'),
      place = async () => +(await page.locator('#deckslide').inputValue()),
      at = (n) => page.waitForFunction((n) => !document.querySelector('#deck.moving') && document.querySelector('#deckslide').value === String(n), n), // prettier-ignore
      swipe = (far) =>
        page.evaluate(async (far) => {
          const deck = document.querySelector('#deck'),
            send = (type, x) =>
              deck.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, clientX: 200 + x, clientY: 400 })); // prettier-ignore
          send('pointerdown', 0);
          for (let i = 1; i <= 5; i++) {
            send('pointermove', (far * i) / 5);
            await new Promise((ok) => setTimeout(ok, 20));
          }
          await new Promise((ok) => setTimeout(ok, 90)); // held still, so it doesn't run on
          send('pointerup', far);
        }, far);
    await page.tap('#b-start-stock');
    assert.equal(await page.locator('#deck').count(), 0, 'the cards are the usual way');
    const bars = await barsAt(page);
    await page.tap('#deckswitch');
    const inkOfWall = () =>
      page.evaluate(() => {
        const wall = document.querySelector('#deck > .wall:first-child[aria-hidden]');
        return wall.getContext('2d').getImageData(0, 0, wall.width, wall.height).data.some((v) => v); // prettier-ignore
      });
    assert.ok(await inkOfWall(), 'lines behind the sheets');
    assert.deepEqual(await barsAt(page), bars, 'nothing above the list moves');
    const { stock } = await stored(page);
    assert.equal(JSON.parse(await page.locator('#deck').getAttribute('data-row')).length, stock.length);
    await at(1);
    await swipe(150);
    await at(1); // it has a beginning
    await swipe(-100);
    await at(2);
    const second = await front();
    await page.waitForTimeout(450); // that long a tap after a swipe is ignored
    // one at the side comes to the front, the one in front opens
    const box = await page.locator('#deck').boundingBox(),
      spot = (x) => [box.x + box.width * x, box.y + box.height - 62], // just above the floor
      gone = (v) => page.waitForFunction((v) => !document.querySelector('#deck.moving') && document.querySelector('#deckcard').dataset.v !== v, v); // prettier-ignore
    await page.touchscreen.tap(...spot(0.8));
    await gone(second);
    const third = await front();
    assert.notEqual(third, second);
    // holding it opens its menu and nothing else, the dots do the same
    for (const press of ['hold', 'dots']) {
      if (press === 'dots') await page.tap('#deckmenu');
      else {
        await page.mouse.move(...spot(0.5));
        await page.mouse.down();
        await page.waitForSelector('#c-quickedit');
        await page.mouse.up();
      }
      assert.equal(await page.locator('#c-quickedit').getAttribute('data-v'), third);
      await page.goBack();
      await page.waitForSelector('dialog[open]', { state: 'detached' });
    }
    // for a screen reader: a slider that names the piece and moves the row
    const slide = page.locator('#deckslide'),
      name = await slide.getAttribute('aria-valuetext');
    const was = await place(),
      set = (n) => slide.evaluate((e, n) => ((e.value = n), e.dispatchEvent(new Event('input', { bubbles: true }))), n);
    await set(1);
    await gone(third);
    assert.notEqual(await slide.getAttribute('aria-valuetext'), name);
    assert.match(await slide.getAttribute('aria-valuetext'), /mm\. 1 of \d+$/);
    await set(was);
    await page.waitForFunction((v) => !document.querySelector('#deck.moving') && document.querySelector('#deckcard').dataset.v === v, third); // prettier-ignore
    await page.touchscreen.tap(...spot(0.5));
    await page.waitForSelector('#use');
    assert.equal((await stored(page)).id, +third);
    await page.tap('#back');
    assert.equal(await front(), third);
    // the menu lies on top of the sheets, and another order starts at its beginning
    await page.tap('#sort');
    await page.tap('#by-t');
    assert.equal(await place(), 1);
    const first = +(await front());
    assert.equal(stock.find((p) => p.id === first).t, Math.max(...stock.map((p) => p.t)));
    await page.keyboard.press('End');
    await at(stock.length);
    const last = await front();
    await page.reload();
    await page.waitForSelector('#deck'); // remembered
    await page.keyboard.press('End');
    await at(stock.length);
    await page.tap('#deckswitch');
    assert.equal(await page.locator('#deck').count(), 0);
    const seen = await page.locator(`#p-${last}`).evaluate((e) => {
      const a = e.getBoundingClientRect(),
        b = document.querySelector('#view').getBoundingClientRect();
      return a.top >= b.top - 1 && a.top < b.bottom;
    });
    assert.equal(seen, true, 'the cards show the piece that was in front');
  }));

test('a sheet turns from the stack into its place on the page and back, and nothing of that is left behind', () =>
  phone(async (page) => {
    const open = () =>
        page.evaluate(() => (document.querySelector('#deckcard').click(), !!document.querySelector('.flight'))),
      back = () => page.evaluate(() => (document.querySelector('#back').click(), !!document.querySelector('.flight'))),
      landed = async () => {
        await page.waitForFunction(() => !document.querySelector('.flight, .flying'));
        return page.evaluate(() => {
          const drawing = document.querySelector('#view canvas.box[data-big]'),
            deck = document.querySelector('#deck canvas:not(.wall)');
          return drawing ? getComputedStyle(drawing).opacity : deck && deck.style.cssText;
        });
      };
    await page.tap('#b-start-stock');
    await page.tap('#deckswitch');
    assert.equal(await open(), true);
    const order = await page.evaluate(() =>
      ['.flight', '.drawtools', '.summary'].map(
        (q) => +getComputedStyle(document.querySelector(`#view > ${q}`)).zIndex,
      ),
    );
    assert.ok(
      order[0] < order[1] && order[1] < order[2],
      'it passes behind what lies above the drawing, as it does once it is there',
    );
    assert.equal(await landed(), '1', 'the drawing is there');
    assert.equal(await back(), true);
    assert.equal(await landed(), '', 'the picture is back in the stack');
    // turned by hand, and the next one still lies as they all do, with its number upright
    const lies = () => page.evaluate(() => document.querySelector('#view canvas.box[data-big]').view.sy);
    await open();
    await landed();
    const usual = await lies();
    assert.ok(usual > 0.85, 'the long side leads away from the viewer');
    const { x, y, width, height } = await page.locator('#view canvas.box[data-big]').boundingBox();
    await page.mouse.move(x + width * 0.3, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width * 0.7, y + height / 2, { steps: 5 });
    await page.mouse.up();
    assert.notEqual(await lies(), usual);
    await back();
    await landed();
    await open();
    await landed();
    assert.equal(await lies(), usual);
    await back();
    await landed();
    // going back while it is still on its way, and a touch ends it
    await open();
    await back();
    await landed();
    await open();
    await page.evaluate(() => document.dispatchEvent(new PointerEvent('pointerdown')));
    assert.equal(await page.locator('.flight, .flying').count(), 0);
    await back();
    await landed();
    // from a card, and for who wants no movement, the page is just there
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await open(), false);
    assert.equal(await back(), false);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.tap('#deckswitch');
    await page.locator('#view [id^=p-]').first().click();
    assert.equal(await page.locator('.flight').count(), 0);
  }));
test('the stack fills its room: pieces are as large as they can be for what is in it, anew after every filter and search', () =>
  phone(async (page) => {
    // px that are free above the highest, and how high the picture is
    const free = () =>
      page.evaluate(() => {
        const from = document.querySelector('#deck canvas:not(.wall)'),
          c = document.createElement('canvas'),
          g = c.getContext('2d', { willReadFrequently: true });
        c.width = from.clientWidth;
        c.height = from.clientHeight;
        dispatchEvent(new Event('resize')); // paints it again, as the picture is gone after it was shown
        g.drawImage(from, 0, 0, c.width, c.height);
        const { data } = g.getImageData(0, 0, c.width, c.height);
        let i = 0;
        while (i < data.length && !(data[i + 3] > 250 && data[i] > 130)) i += 4; // wood is far lighter than the wall
        return [Math.floor(i / 4 / c.width), c.height];
      });
    await setState(
      page,
      `(s) => { const [p] = s.stock; s.stock = [[1, 2800, 2070, 'MDF'], [2, 900, 300, 'MDF'], [3, 700, 250, 'Birch ply'], [4, 500, 480, 'Birch ply']].map(([id, l, w, m]) => ({ ...p, id, l, w, m, q: 1 })); }`,
    );
    await page.tap('#b-start-stock');
    await page.tap('#deckswitch');
    const all = await free();
    assert.ok(all[0] >= 8 && all[0] < 50, `the biggest reaches up to the top: ${all}`);
    await page.tap('#search');
    const only = async (text, id) => {
      await page.fill('#n-search', text);
      await page.waitForFunction((id) => document.querySelector('#deckcard')?.dataset.v === id, id);
      return free();
    };
    const small = await only('900', '2');
    assert.ok(small[0] >= 8 && small[0] < 50, `a small one alone is as large: ${small}`);
    // as wide as high: as wide as it gets, and not all the space that is left is above it
    const square = await only('500', '4');
    assert.ok(square[0] < square[1] * 0.25, `a square one: ${square}`);
  }));

test('what Find has found as a stack: remembered by itself, in the order of the sorting, with the cut and what is tight', () =>
  phone(async (page) => {
    const find = async (...size) => {
        await page.tap('#b-start-find');
        await page.tap('#b-skip-');
        await page.tap('#b-skip-');
        await answer(page, size);
      },
      ids = (what) => page.locator(what).evaluateAll((all) => all.map((e) => e.dataset.v));
    await page.tap('#b-start-stock');
    await page.tap('#deckswitch');
    await page.tap('#back');
    await find('1250', '600', '1');
    assert.equal(await page.locator('#deck').count(), 0, 'cards here, whatever My stock shows');
    const cards = await ids('#view [id^=p-]'),
      fit = (await ids('#hits [id^=p-]')).length;
    assert.ok(fit > 1 && cards.length > fit);
    await page.tap('#flat'); // the cards as cutting plans
    const bars = await barsAt(page);
    await page.tap('#deckswitch');
    assert.deepEqual(await barsAt(page), bars, 'nothing above the list moves');
    assert.deepEqual(
      JSON.parse(await page.locator('#deck').getAttribute('data-row')).map(([id]) => String(id)),
      cards,
      'the same pieces in the same order',
    );
    assert.equal(await page.locator('#deckcard').getAttribute('data-n'), '1');
    await page.keyboard.press('End');
    await page.waitForFunction((n) => !document.querySelector('#deck.moving') && document.querySelector('#deckslide').value === String(n), cards.length); // prettier-ignore
    assert.match(await page.locator('#deckcard').innerText(), /measure first/);
    await page.keyboard.press('Home');
    await page.waitForFunction(() => !document.querySelector('#deck.moving') && document.querySelector('#deckslide').value === '1'); // prettier-ignore
    // it opens with the cut, as a card does
    await page.tap('#deckcard');
    await page.waitForSelector('#use');
    assert.equal(await page.locator('#view canvas[data-big]').getAttribute('data-plan'), '3d', 'never as a plan: it turns from the stack into the drawing'); // prettier-ignore
    const { id, cut } = await stored(page);
    assert.deepEqual([String(id), cut], [cards[0], 1]);
    await page.tap('#back');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#deckslide').value === '2');
    // remembered, and the next search starts at its beginning
    await page.tap('#home');
    await find('600', '400', '1');
    assert.equal(await page.locator('#deckslide').inputValue(), '1');
    await page.tap('#deckswitch');
    await page.tap('#home');
    await page.tap('#b-start-stock');
    assert.equal(await page.locator('#deck').count(), 1, 'My stock stays as it was');
  }));

test('the cutting plan: one switch for every drawing with cuts, remembered, and grey areas can be tapped', () =>
  phone(async (page) => {
    const flat = page.locator('#view canvas[data-plan=flat]'),
      solid = page.locator('#view canvas[data-plan="3d"]');
    await page.tap('#b-start-stock');
    await page.locator('#view .piece').first().tap();
    // also without anything to cut, then without the saw blade
    await page.tap('#flat');
    assert.equal(await flat.count(), 1);
    assert.equal(await page.locator('#view .saw:not(.unseen)').count(), 0);
    await page.tap('#enlarge');
    assert.deepEqual([await page.locator('#fullflat').count(), await page.locator('#full .saw').count()], [1, 0]);
    await page.tap('#shut');
    await page.tap('#flat');
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#b-start-find');
    await page.tap('#b-skip-');
    await page.tap('#b-skip-');
    await answer(page, ['600', '400', '1']);
    const cards = await solid.count();
    assert.ok(cards > 1);
    await page.tap('#flat');
    assert.deepEqual([await flat.count(), await solid.count()], [cards, 0]);
    await page.locator('#view [data-a=open]').first().tap();
    assert.equal(await flat.count(), 1);
    // the plan lies fully below the card with the facts
    const [facts, plan] = await Promise.all([page.locator('.summary'), flat].map((x) => x.boundingBox()));
    assert.ok(plan.y >= facts.y + facts.height, 'no size is covered');
    await page.tap('#enlarge');
    const mode = () => page.locator('#full canvas').getAttribute('data-plan'),
      swipe = async (selector, dx, dy = 0) => {
        const b = await page.locator(selector).boundingBox(),
          [x, y] = [b.x + b.width / 2 - dx / 2, b.y + b.height / 2 - dy / 2];
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y + dy, { steps: 4 });
        await page.mouse.up();
        await page.waitForTimeout(450);
        return mode();
      };
    assert.equal(await mode(), 'flat');
    assert.equal(await swipe('#full canvas', 120), '3d');
    assert.equal(await swipe('#full canvas', -120), '3d', 'a finger turns the piece');
    await page.tap('#fullflat');
    assert.equal(await mode(), 'flat');
    assert.equal(await swipe('#full canvas', 0, 120), '3d', 'the phone on its side');
    await page.tap('#fullflat');
    assert.equal(await mode(), 'flat');
    await page.tap('#fullflat');
    assert.equal(await page.locator('#fullflat').getAttribute('aria-label'), 'Show as 2D drawing');
    await page.tap('#shut');
    await page.waitForSelector('#view canvas[data-plan="3d"]'); // the page behind follows
    assert.equal(await flat.count(), 0);
    await page.tap('#flat');
    // reserved: a tap on the lower left corner of the sheet, where the area lies
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('sheet-stock')),
        p = s.stock.find((x) => x.t === 18 && x.l === 2500),
        part = { id: 1, name: 'Shelf', m: p.m, t: 18, l: 800, w: 600, q: 1, cut: 0, got: 0, buy: 0 };
      s.projects = [{ id: 1, name: 'Bed', let: 'BE', client: '', date: '2026-12-30', due: '', pic: '', on: 1, done: 0, parts: [part], plan: [{ p: p.id, cuts: [[0, 0, 800, 600, 1, 1]] }], used: [], skip: [] }]; // prettier-ignore
      Object.assign(s, { v: 'piece', hist: ['home', 'stock'], id: p.id, cut: 0 });
      addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
    });
    await page.reload();
    await page.waitForSelector('#view canvas[data-plan=flat]'); // still the plan
    const { height } = await flat.boundingBox();
    await flat.tap({ position: { x: 70, y: height - 70 } });
    assert.match(await page.locator('#sheet').innerText(), /800 × 600/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#sheet:not([open])', { state: 'attached' });
    await page.tap('#flat');
    assert.deepEqual([await flat.count(), await solid.count()], [0, 1]);
    // the saw blade
    const note = page.locator('#view .stage .saw');
    assert.match(await note.innerText(), /Saw blade 5 mm, included/);
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#opts');
    await page.tap('#o-settings');
    await page.tap('#s-sawwidth');
    await page.locator('[id="saw-3.2"]').tap();
    assert.equal((await stored(page)).saw, 3.2);
    await page.fill('#sawtyped', '12');
    await page.locator('#sawtyped').blur();
    await page.waitForSelector('.err');
    assert.equal((await stored(page)).saw, 3.2);
    await page.fill('#sawtyped', '2,8');
    await page.locator('#sawtyped').blur();
    await page.waitForSelector('.err', { state: 'detached' });
    assert.equal((await stored(page)).saw, 2.8);
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#b-start-stock');
    await page.locator('#view .piece', { hasText: '2500' }).first().tap();
    assert.match(await note.innerText(), /Saw blade 2.8 mm, included/);
    await page.tap('#enlarge');
    assert.match(await page.locator('#full').innerText(), /Saw blade 2.8 mm, included/);
  }));

test('the page scrolls through under both bars, and nothing stays hidden behind them', () =>
  phone(async (page) => {
    const places = () =>
      page.evaluate(() => {
        const at = (e) => e.getBoundingClientRect(),
          view = document.querySelector('#view');
        return {
          screen: at(document.querySelector('#phone')),
          head: at(document.querySelector('#head')),
          bar: at(document.querySelector('#bar')),
          view: at(view),
          first: at([...view.children].find((e) => at(e).height > 2)),
          last: at(view.lastElementChild),
        };
      });
    const toEnd = () => page.locator('#view').evaluate((v) => (v.scrollTop = v.scrollHeight));
    await page.tap('#b-start-stock');
    let now = await places();
    assert.equal(now.view.top, now.screen.top);
    assert.ok(now.first.top >= now.head.bottom + 10, 'it starts below the bar');
    // what the app scrolls to is not under the bar either
    await toEnd();
    await page.locator('#view .piece').first().evaluate((e) => e.scrollIntoView({ block: 'start' })); // prettier-ignore
    assert.ok((await page.locator('#view .piece').first().boundingBox()).y >= now.head.bottom);
    await page.locator('#view .piece').first().tap();
    await page.waitForSelector('#bar .seg');
    await toEnd();
    now = await places();
    assert.equal(now.view.bottom, now.screen.bottom);
    assert.ok(now.bar.height > 60 && now.last.bottom <= now.bar.top - 10, 'the end comes clear of the buttons');
    const glass = (id) => page.locator(id).evaluate((e) => getComputedStyle(e, '::before').backdropFilter);
    assert.match(await glass('#bar'), /blur/);
    await page.emulateMedia({ contrast: 'more' });
    assert.equal(await glass('#bar'), 'none', 'solid for whoever asked for more contrast');
  }));

test('a finger on the drawing turns it, beside it the page scrolls', () =>
  phone(
    async (page, context) => {
      await page.tap('#b-start-stock');
      await page.locator('#view .piece').first().tap();
      await page.waitForTimeout(1700); // its own turn on arrival
      const drawing = page.locator('canvas.big'),
        box = await drawing.boundingBox(),
        bar = await page.locator('#bar').boundingBox(),
        picture = () => drawing.evaluate((c) => c.toDataURL()),
        scrolled = () => page.locator('#view').evaluate((v) => v.scrollTop);
      const cdp = await context.newCDPSession(page);
      const pullUp = async (x) => {
        const touch = (type, y) =>
          cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
        const y = Math.min(box.y + box.height * 0.8, bar.y - 10); // not on the buttons at the bottom
        await touch('touchStart', y);
        for (let i = 1; i <= 8; i++) await touch('touchMove', y - i * 14);
        await touch('touchEnd');
        await page.waitForTimeout(500);
      };
      const before = await picture();
      await pullUp(box.x + box.width / 2);
      assert.equal(await scrolled(), 0);
      assert.notEqual(await picture(), before);
      assert.equal(await page.locator('#full').evaluate((d) => d.open), false, 'turning is not a tap');
      const turned = await picture();
      await pullUp(box.x + 3);
      assert.ok((await scrolled()) > 0);
      // while it scrolls the drawing tips along; back at the top it is as he left it
      assert.notEqual(await picture(), turned);
      await page.locator('#view').evaluate((v) => (v.scrollTop = 0));
      await page.waitForTimeout(200);
      assert.equal(await picture(), turned);
    },
    { viewport: { width: 360, height: 560 } },
  ));

test('results: offcuts first, then least waste, sorted on their own, and no such choice without a size', () =>
  phone(async (page) => {
    const areas = async () =>
        (await page.locator('#view .list .piece').allInnerTexts()).map((t) => {
          const [, l, w] = t.match(/(\d+) × (\d+)/);
          return l * w;
        }),
      sorted = (a) => a.every((x, i) => !i || a[i - 1] <= x);
    await page.tap('#b-start-find');
    await page.locator('[data-a=tick]:has-text("MDF")').tap();
    await page.tap('#next');
    await page.tap('#b-skip-');
    await page.locator('.num input').fill('500');
    await page.locator('.num input').blur();
    await page.waitForSelector('#phone:not(.typing)'); // the page moves back once the keyboard is gone
    await page.tap('#next');
    await page.tap('#b-skip-');
    assert.match(await page.locator('#sort').innerText(), /least waste/i);
    const least = await areas();
    const full = least.indexOf(2800 * 2070);
    assert.ok(least.length > 2 && full > 0 && sorted(least.slice(0, full)) && sorted(least.slice(full)));
    await page.tap('#flip');
    const most = await areas();
    assert.ok(sorted(most.slice(0, most.indexOf(2800 * 2070)).reverse()));
    await page.tap('#sort');
    await page.tap('#by-loc');
    assert.equal((await stored(page)).by, 'm', 'My stock keeps its own');
    await page.tap('#home');
    await page.tap('#b-start-find');
    for (let i = 0; i < 3; i++) await page.tap('#b-skip-');
    await page.tap('#sort');
    assert.equal(await page.locator('#by-waste').count(), 0);
  }));

test('a job that is only partly covered says so at the top of the results', async () => {
  const search = async (page, count) => {
    await page.tap('#b-start-find');
    await page.tap('#b-skip-');
    await page.tap('#b-skip-');
    await answer(page, ['1200', '600', count]);
    await page.waitForSelector('.piece');
    return page.locator('.short');
  };
  await phone(async (page) => {
    const notice = await search(page, '200');
    const [, have] = (await notice.locator('h1').innerText()).match(/^(\d+) of 200 fit$/);
    assert.equal(await notice.locator('p').innerText(), `${200 - have} still missing`);
    assert.ok((await notice.boundingBox()).y < (await page.locator('.piece').first().boundingBox()).y);
  });
  await phone(async (page) => {
    const notice = await search(page, '2');
    assert.equal(await notice.count(), 0, 'nothing to warn about when everything fits');
  });
});

test('no number changes without a word', () =>
  phone(async (page) => {
    const limit = page.locator('#limit'),
      input = page.locator('.num input');
    await page.tap('#b-start-find');
    await page.tap('#b-skip-');
    await page.tap('#b-skip-');
    await input.fill('62.5');
    assert.equal(await limit.innerText(), 'Will be rounded to 63 mm');
    await input.fill('62');
    assert.equal(await limit.isVisible(), false);
    await input.blur();
    await page.tap('#next');
    await page.tap('#next');
    assert.equal(await limit.isVisible(), false);
    await input.fill('900');
    assert.equal(await input.inputValue(), '200');
    assert.equal(await limit.innerText(), '200 pieces is the most');
    assert.equal(await limit.isVisible(), true, 'also while the keyboard is open');
    await input.blur();
    await page.waitForSelector('#phone:not(.typing)'); // or the tap hits what just moved there
    assert.equal(await page.locator('#plus').isDisabled(), true);
    await page.tap('#less');
    assert.equal(await page.locator('#plus').isDisabled(), false);
    assert.equal(await limit.isVisible(), false);
  }));

test('holding −1 or +1 keeps counting until the finger lifts or slides off, and a tap still counts one', () =>
  phone(async (page, context) => {
    const input = page.locator('.num input'),
      value = async () => +(await input.inputValue()),
      touch = await context.newCDPSession(page),
      send = (type, ...touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints }),
      middle = async (id) => {
        const r = await page.locator(id).boundingBox();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      },
      hold = async (id, ms) => {
        await send('touchStart', await middle(id));
        await page.waitForTimeout(ms);
      },
      stays = async (n) => {
        await page.waitForTimeout(500);
        assert.equal(await value(), n);
      };
    await page.tap('#b-start-find');
    await page.tap('#b-skip-');
    await page.tap('#b-skip-');
    // the millimetres beside the ruler
    await hold('#more', 1500);
    await send('touchEnd');
    const size = await value();
    assert.ok(size > 1005, `counted to ${size}`);
    await stays(size);
    assert.equal((await stored(page)).find.l, String(size), 'saved');
    assert.equal(await page.locator('#tape').evaluate((t) => t.scrollLeft), size, 'the ruler goes along');
    await page.tap('#minus');
    assert.equal(await value(), size - 1);
    await page.tap('#next');
    await page.tap('#next');
    // the quantity
    await page.tap('#plus');
    assert.equal(await value(), 2);
    await hold('#plus', 2000);
    const at = await middle('#plus');
    await send('touchMove', { x: at.x, y: at.y + 25 }); // a finger is never quite still
    const before = await value();
    await page.waitForTimeout(300);
    assert.ok((await value()) > before, 'goes on while the finger stays on the button');
    await send('touchMove', { x: at.x, y: at.y + 150 });
    const off = await value();
    await stays(off);
    await send('touchEnd');
    await stays(off);
    await hold('#less', 6000);
    await send('touchEnd');
    assert.equal(await value(), 1, 'never below one');
    await input.fill('195');
    await input.blur();
    await hold('#plus', 1800);
    await send('touchEnd');
    assert.equal(await value(), 200);
    assert.equal(await page.locator('#limit').innerText(), '200 pieces is the most');
    await page.tap('#less');
    assert.equal(await value(), 199);
    // with a mouse
    await page.hover('#less');
    await page.mouse.down();
    await page.waitForTimeout(1000);
    await page.mouse.up();
    const mouse = await value();
    assert.ok(mouse < 197);
    await stays(mouse);
  }));

// leaves the app and opens it again as if that many minutes had passed
const reopen = async (page, minutes) => {
  await page.goto('about:blank');
  await page.addInitScript((ms) => {
    if (location.protocol === 'about:' || sessionStorage.reopened === String(ms)) return;
    sessionStorage.reopened = ms;
    localStorage.setItem('sheet-stock-seen', Date.now() - ms);
  }, minutes * 6e4);
  await page.goto(url);
};
test('opened again soon it is where it was, later it starts at home and keeps a half-entered piece', () =>
  phone(async (page) => {
    await page.tap('#b-start-add');
    await page.locator('[data-a=am]').first().tap();
    const where = await title(page);
    await reopen(page, 3);
    assert.equal(await title(page), where);
    await reopen(page, 6);
    await page.waitForSelector('#b-start-stock');
    await page.tap('#b-start-stock'); // a look at something else does not lose it
    assert.equal(await page.locator('#undoit').isVisible(), false);
    await page.tap('#back');
    await page.tap('#undoit');
    assert.equal(await title(page), where);
  }));

test('cancelled while adding, it still opens again', () =>
  phone(async (page) => {
    await page.tap('#b-start-stock');
    await page.tap('#addhere');
    await page.locator('#view .col1 button, #view .col2 button').first().tap();
    await page.tap('#home');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sheet-stock')).undo?.draft);
    await page.reload();
    await page.waitForSelector('#b-start-stock, #addhere');
  }));

test('coming back after a while closes the menu and shows the home screen', () =>
  phone(async (page) => {
    await page.tap('#b-start-stock');
    await page.tap('#opts');
    await page.evaluate(() => {
      localStorage.setItem('sheet-stock-seen', Date.now() - 6 * 6e4);
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForSelector('#b-start-stock');
    assert.equal(await page.locator('dialog[open]').count(), 0);
    await page.tap('#b-start-stock');
    await page.goBack();
    await page.waitForSelector('#b-start-stock');
  }));

test('the ruler settles on full 10 mm, a typed size stays exact to the millimetre', () =>
  phone(async (page) => {
    await page.tap('#b-start-find');
    await page.tap('#b-skip-');
    await page.tap('#b-skip-');
    const at = () => page.locator('#tape').evaluate((t) => t.scrollLeft),
      size = page.locator('.num input');
    await page.waitForTimeout(1000);
    await page.locator('#tape').evaluate((t) => (t.scrollLeft = 1234));
    await page.waitForTimeout(500);
    assert.equal(await size.inputValue(), '1230');
    assert.equal(await at(), 1230);
    await size.fill('625');
    await size.blur(); // the ruler makes room while the keyboard is open
    await page.waitForTimeout(500);
    assert.equal(await size.inputValue(), '625');
    assert.equal(await at(), 625);
  }));

test('a size with four digits is readable on a narrow phone', () =>
  phone(
    async (page) => {
      await page.tap('#b-start-find');
      await page.tap('#b-skip-');
      await page.tap('#b-skip-');
      const size = page.locator('.num input');
      await size.fill('2888');
      await size.blur();
      assert.ok(await size.evaluate((e) => e.scrollWidth <= e.clientWidth));
    },
    { viewport: { width: 320, height: 600 } },
  ));

test('the grain direction is also said in words', () =>
  phone(async (page) => {
    const swap = page.locator('#swap'),
      set = async (number) => {
        await page.fill('.num input', number);
        await page.locator('.num input').blur();
        await page.waitForSelector('#phone:not(.typing)');
      };
    await page.tap('#b-start-add');
    await page.tap('[id="b-am-Birch ply"]');
    await page.locator('[data-a=at]').first().tap();
    await page.tap('#b-cut-');
    await set('900');
    await page.tap('#next');
    await set('60');
    assert.match(await swap.innerText(), /Grain along the 900 mm side/);
    await swap.tap();
    assert.match(await swap.innerText(), /Grain along the 60 mm side/);
    await set('70');
    assert.match(await swap.innerText(), /Grain along the 70 mm side/, 'follows the size');
    await set('900');
    assert.match(await swap.innerText(), /Grain along the width/, 'also clear when both sides are the same');
  }));

test('on a computer the line above the list fits into the frame as it does on a phone', () =>
  phone(
    async (page) => {
      await page.tap('#b-start-stock');
      assert.equal(await page.locator('#howmany').count(), 1);
      const [count, sort, view] = await page.locator('#howmany, .sortby, #deckswitch').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON())); // prettier-ignore
      const flip = await page.locator('#flip').evaluate((e) => e.getBoundingClientRect().right);
      assert.ok(count.right < sort.left && flip <= view.left + 5, 'the arrow has an invisible edge of 5 px');
    },
    { viewport: { width: 1280, height: 800 } },
  ));

test('my stock filters by size: length, width or both', () =>
  phone(async (page) => {
    const chip = page.locator('#b-ssize-'),
      count = async () => parseInt(await page.locator('#count').innerText()),
      { stock } = await stored(page),
      fitting = (l, w) => stock.filter((p) => p.l >= l && p.w >= w).length;
    const set = async (number) => {
      if (number) {
        await page.fill('.num input', number);
        await page.locator('.num input').blur();
        await page.waitForSelector('#phone:not(.typing) #next');
        await page.tap('#next');
      } else await page.tap('#b-sany-');
    };
    await page.tap('#b-start-stock');
    for (const [l, w, says] of [
      ['1200', '', '1200+ mm long'],
      ['', '700', '700+ mm wide'],
      ['1200', '700', '1200+ × 700+ mm'],
      ['700', '1200', '700+ × 1200+ mm'],
    ]) {
      await chip.tap();
      await set(l);
      await set(w);
      assert.equal(await chip.innerText(), says);
      const [long, wide] = l && w ? [Math.max(l, w), Math.min(l, w)] : [+l, +w];
      assert.equal(await count(), fitting(long, wide), says);
    }
    await chip.tap();
    await set('');
    await set('');
    assert.equal(await chip.innerText(), 'Size');
  }));

test('my stock: one button picks what to sort by, the other turns the order around', () =>
  phone(async (page) => {
    await page.tap('#b-start-stock');
    await page.tap('#sort');
    await page.tap('#by-t');
    const { stock } = await stored(page),
      thickest = Math.max(...stock.map((p) => p.t)),
      thinnest = Math.min(...stock.map((p) => p.t)),
      first = () => page.locator('.rows .piece').first().innerText();
    assert.match(await first(), new RegExp(`\\b${thickest}\\smm`));
    await page.tap('#flip');
    assert.match(await first(), new RegExp(`\\b${thinnest}\\smm`));
    await page.tap('#sort');
    await page.tap('#by-t');
    assert.match(await first(), new RegExp(`\\b${thinnest}\\smm`), 'the same choice again changes nothing');
  }));

test('a dot on the menu icon leads to signing in, or goes with a backup', () =>
  phone(async (page) => {
    for (let i = 0; i < 4; i++) await addFullSheet(page);
    assert.equal(await page.locator('#opts.due').count(), 0);
    await addFullSheet(page);
    await page.tap('#opts.due');
    assert.equal(await page.locator('#o-sync.due').count(), 1);
    await page.tap('#o-settings:not(.due)');
    assert.equal(await page.locator('#s-files:not(.due) small').innerText(), '5 pieces not backed up');
    await page.tap('#s-files');
    // as a phone without a share sheet: a download
    await page.evaluate(() => (navigator.canShare = undefined));
    const download = page.waitForEvent('download');
    await page.tap('#b-backup-');
    await download;
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sheet-stock')).backedAt);
    await page.tap('#back');
    await page.tap('#back');
    assert.equal(await page.locator('#opts').count(), 1);
    assert.equal(await page.locator('#opts.due').count(), 0);
  }));

test('a cancelled backup leaves everything working', () =>
  phone(async (page) => {
    const before = (await stored(page)).stock.length;
    // far more photos than localStorage can hold
    const pics = Object.fromEntries(
      Array.from({ length: 40 }, (_, i) => ['p' + (i + 1), 'data:image/jpeg;base64,' + 'A'.repeat(200000)]),
    );
    await openFiles(page);
    await give(page, backup({ pics }));
    await page.waitForSelector('#b-doload-');
    assert.equal(await page.locator('#noroom').count(), 0);
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#back');
    await addFullSheet(page);
    assert.equal(await page.locator('#noroom').count(), 0);
    assert.equal((await stored(page)).stock.length, before + 1);
  }));

test('a loaded backup shows every piece and keeps its photos', () =>
  phone(async (page) => {
    const pics = { p1: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' };
    const stock = [
      { m: 'MDF', t: 6, l: 1000, w: 500, q: 1, loc: 'Workshop', photos: ['p1'] },
      { m: 'Cork', t: 5, l: 900, w: 400, q: 1, loc: 'Attic', photos: [] },
    ];
    await openFiles(page);
    await give(page, backup({ stock, pics }));
    await page.tap('#b-doload-');
    await page.waitForSelector('#b-start-stock');
    await page.reload();
    await page.tap('#b-start-stock');
    assert.equal(await page.locator('.rows .piece').count(), 2);
    await page.tap(await nth(page, '#p-1'));
    await page.waitForSelector('.gal img');
  }));

test('stock and backups from before 0.15, saved in cm, keep their real sizes', () =>
  phone(async (page) => {
    const now = (await stored(page)).stock.map((p) => [p.l, p.w]);
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('sheet-stock'));
      delete s.mm;
      for (const p of s.stock) [p.l, p.w] = [p.l / 10, p.w / 10];
      for (const m of s.mats) m.full = m.full.map((f) => f.map((x) => x / 10));
      addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
    });
    for (let i = 0; i < 2; i++) {
      await page.reload(); // the second time nothing is converted again
      await page.waitForSelector('#b-start-stock');
      const s = await stored(page);
      assert.deepEqual(s.stock.map((p) => [p.l, p.w]), now); // prettier-ignore
      assert.deepEqual(s.mats[0].full, [[2800, 2070]]);
    }
    const old = backup({
      stock: [{ m: 'MDF', t: 6, l: 199, w: 102, q: 1, loc: 'Workshop', photos: [] }],
      mm: undefined,
    });
    old.mats[0] = { n: 'MDF', t: [6], full: [[280, 207]], buy: { '6|280x207': { m2: 9.5 } } };
    await openFiles(page);
    await give(page, old);
    await page.tap('#b-doload-');
    await page.waitForSelector('#b-start-stock');
    const s = await stored(page);
    assert.deepEqual([s.stock[0].l, s.stock[0].w, s.stock[0].t], [1990, 1020, 6]);
    assert.deepEqual(s.mats[0].buy, { '6|2800x2070': { m2: 9.5 } });
    await page.tap('#b-start-stock');
    assert.match(await page.locator('.rows .piece').innerText(), /1990 × 1020 mm/);
  }));

test('a hostile backup file runs nothing', () =>
  phone(async (page) => {
    const bad = `"><img src=x onerror="window.hacked=1"><b id="hacked">`;
    await openFiles(page);
    await give(
      page,
      backup({
        at: bad,
        stock: [{ m: bad, t: 6, l: 1000, w: 500, q: bad, loc: bad, note: bad, photos: ['p1'], s: [bad + 1] }],
        mats: [{ n: bad, t: [6, bad], full: [[bad, 1]] }],
        locs: [bad],
        lastLoc: bad,
        pics: { p1: 'data:image/png;base64,' + bad, __proto__: { p2: 'data:image/png,' } },
      }),
    );
    await page.tap('#b-doload-');
    await page.tap('#b-start-stock');
    await page.tap(await nth(page, '#p-1'));
    await page.tap('#back');
    await page.tap('#opts');
    await page.tap('#o-settings');
    await page.tap('#s-presets');
    await page.locator('[data-a=mat]').first().tap();
    assert.equal(await page.evaluate(() => window.hacked || document.querySelectorAll('#hacked').length), 0);
  }));

test('speaking shows what is going on at every moment and searches by itself', () =>
  phone(async (page) => {
    await page.evaluate(() => {
      window.SpeechRecognition = window.webkitSpeechRecognition = class {
        start() {
          window.mic = this;
        }
        abort() {}
      };
    });
    const now = () => page.locator('.say').getAttribute('data-voice');
    const button = () => page.locator('#done').innerText();
    await page.tap('#b-start-find');
    await page.tap('#mic');
    assert.deepEqual([await now(), await button()], ['wait', 'Cancel']);
    await page.evaluate(() => window.mic.onstart());
    assert.equal(await now(), 'ready');
    await page.evaluate(() => window.mic.onspeechstart());
    assert.equal(await now(), 'hears');
    await page.evaluate(() => {
      window.mic.onresult({ results: [[{ transcript: '12 mil birch ply 800 by 600' }]] });
      window.mic.onspeechend();
    });
    assert.deepEqual([await now(), await button()], ['words', 'Show pieces now']);
    await page.waitForSelector('.say[data-voice=pause]');
    await page.waitForSelector('.heard');
  }));

test('what could once be switched in the menu is back to normal: colours, home photo, piece numbers', () =>
  phone(async (page) => {
    const looks = () =>
      page.evaluate(() => [
        getComputedStyle(document.body).backgroundColor,
        getComputedStyle(document.querySelector('.athome'), '::before').backgroundImage,
      ]);
    const before = await looks();
    // the app saves once more when the page is left, so the old settings go in before it starts
    await page.addInitScript(() => {
      localStorage.setItem('sheet-stock-look', 'light');
      localStorage.setItem('sheet-stock-photo', 'placeholder');
      localStorage.setItem('sheet-stock', JSON.stringify({ ...JSON.parse(localStorage['sheet-stock']), noNumbers: 1 }));
    });
    await page.reload();
    await page.waitForSelector('#b-start-stock');
    assert.deepEqual(await looks(), before);
    await page.tap('#b-start-stock');
    assert.ok((await page.locator('#view .plate').count()) > 0);
    assert.deepEqual(await page.evaluate(() => [localStorage['sheet-stock-look'], localStorage['sheet-stock-photo']]), [
      undefined,
      undefined,
    ]);
  }));

test('a dot beside the version says there was an update, and the changes mark the unseen and the latest version', () =>
  phone(async (page) => {
    const labels = () => page.locator('.release h2 span').allInnerTexts(),
      dots = () => page.locator('#version.fresh').count(),
      saw = async (v) => {
        await page.evaluate(
          (v) => (v ? localStorage.setItem('sheet-stock-changes', v) : localStorage.removeItem('sheet-stock-changes')),
          v,
        );
        await page.reload();
        await page.waitForSelector('#version');
      };
    assert.equal(await dots(), 0); // a new phone
    const { x, y, height } = await page.locator('#version').boundingBox();
    await page.touchscreen.tap(x + 5, y + height + 10); // the text is tiny, the place to tap is not
    assert.deepEqual(await labels(), ['Latest']);
    await page.tap('#back');
    await saw('0.14');
    assert.equal(await dots(), 1);
    await page.tap('#version');
    const l = await labels();
    assert.ok(l.length >= 2 && l.every((t) => t === 'New'));
    await page.tap('#back');
    await page.waitForSelector('#version');
    assert.equal(await dots(), 0);
    await page.tap('#version');
    assert.deepEqual(await labels(), ['Latest']);
    await page.tap('#back');
    await saw(''); // used before, but the list was never opened
    assert.equal(await dots(), 1);
    await page.tap('#version');
    assert.deepEqual(await labels(), ['New']);
  }));

test('the home photo settles into place when the app is opened, not on every way back', () =>
  phone(async (page) => {
    const arriving = () => page.evaluate(() => document.documentElement.classList.contains('arriving'));
    await page.reload();
    await page.waitForSelector('#b-start-stock');
    assert.equal(await arriving(), true);
    await page.tap('#b-start-stock'); // the buttons don't wait for it
    await page.waitForSelector('#back');
    await page.waitForFunction(() => !document.documentElement.classList.contains('arriving'));
    await page.tap('#back');
    await page.waitForSelector('#b-start-stock');
    assert.equal(await arriving(), false);
  }));

test('a new piece says which number to write on it, and every piece shows one', () =>
  phone(async (page) => {
    const plates = async () => {
      await page.tap('#b-start-stock');
      const n = await page.locator('#view .plate').count();
      await page.tap('#back');
      return n;
    };
    const { stock } = await stored(page);
    const last = Math.max(...stock.map((p) => +p.no.slice(1)));
    await page.tap('#b-start-add');
    await page.tap('#b-am-MDF');
    await page.tap('#b-at-6');
    await page.locator('[data-a=full]').first().tap();
    await page.locator('[data-a=al]').first().tap();
    await page.tap('#next');
    await page.tap('#b-twin-apart');
    assert.equal(await page.locator('.number').innerText(), 'M' + (last + 1));
    const wood = () =>
      page.evaluate(() => {
        const c = document.querySelector('.corner canvas');
        return c.getContext('2d').getImageData(4, c.height - 4, 1, 1).data[3];
      });
    assert.equal(await wood(), 255, 'the close-up of the corner is drawn and runs off the picture');
    await page.tap('#next');
    // taken back and added again: the old number is not given a second time
    await page.tap('#undoit');
    await addFullSheet(page);
    assert.equal((await stored(page)).stock.at(-1).no, 'M' + (last + 2));
    assert.equal(await plates(), stock.length + 1);
  }));

test('changing one answer in Find keeps the others in view, and only an impossible thickness is asked again', () =>
  phone(async (page) => {
    const pills = () => page.locator('.chosen button').allInnerTexts();
    await page.tap('#b-start-find');
    await page.locator('[id="k-Birch ply"]').tap();
    await page.tap('#next');
    await page.locator('[id="k-12"]').tap();
    for (let i = 0; i < 3; i++) await page.tap('#next');
    await page.tap('#plus');
    await page.tap('#next');
    await page.waitForSelector('#j-f_qty');
    const all = await pills();
    assert.equal(all.length, 4);
    await page.tap('#j-f_thick');
    assert.deepEqual(await pills(), all);
    assert.equal(await page.locator('.chosen .now').innerText(), all[1]);
    await page.tap('#j-f_mat');
    await page.locator('[id="k-Birch ply"]').tap();
    await page.locator('[id="k-Oak panel"]').tap();
    await page.tap('#next');
    assert.match(await page.locator('#view').innerText(), /No 12.mm in Oak panel/);
    assert.deepEqual(await pills(), ['Oak panel', 'Thickness', ...all.slice(2)]);
    // past it by another pill: still asked, never quietly dropped
    await page.tap('#j-f_qty');
    await page.tap('#next');
    assert.match(await page.locator('h1').innerText(), /thickness/);
    // back to the first material, and the thickness is there again
    await page.tap('#j-f_mat');
    await page.locator('[id="k-Birch ply"]').tap();
    await page.locator('[id="k-Oak panel"]').tap();
    await page.tap('#next');
    await page.waitForSelector('#j-f_qty:not(.now)');
    assert.deepEqual(await pills(), all);
    assert.equal(await page.locator('.chosen .now').count(), 0, 'back at the results');
  }));

test('changing the material while adding asks for the thickness again only when it has to', () =>
  phone(async (page) => {
    await page.tap('#b-start-add');
    await page.tap('#b-am-MDF');
    await page.tap('#b-at-6');
    await page.locator('[data-a=full]').first().tap();
    const before = await page.locator('.chosen button').allInnerTexts();
    await page.tap('#j-a_mat');
    assert.deepEqual(await page.locator('.chosen button').allInnerTexts(), before);
    await page.locator('[id="b-am-Oak panel"]').tap();
    assert.match(await page.locator('#view').innerText(), /No 6.mm in Oak panel/);
    await page.tap('#b-at-27');
    assert.match(await page.locator('h1').innerText(), /location/);
    assert.deepEqual(await page.locator('.chosen button').allInnerTexts(), ['Oak panel', '27\u00a0mm', before[2]]);
  }));

test('a near miss names each problem on a label of its own, on one line', () =>
  phone(async (page) => {
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('sheet-stock'));
      Object.assign(s, { v: 'results', hist: ['home'] });
      Object.assign(s.find, { m: ['Birch ply'], t: [12], l: '2280', w: '1560' });
      addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
    });
    await page.reload();
    const tags = page.locator('.misses .tag');
    await tags.first().waitFor();
    assert.deepEqual(await tags.allInnerTexts(), ['680 mm too short', '310 mm too narrow']);
    for (const t of await tags.all()) assert.ok((await t.boundingBox()).height < 36);
  }));

test('a piece just like one that is there can be counted with it, and Undo takes back only that', () =>
  phone(async (page) => {
    const before = (await stored(page)).stock,
      twin = before.find((p) => p.m === 'MDF' && p.t === 6 && p.l === 2800 && p.w === 2070);
    const add = async (note) => {
      await page.tap('#b-start-add');
      await page.tap('#b-am-MDF');
      await page.tap('#b-at-6');
      await page.locator('[data-a=full]').first().tap();
      await page.locator(`[data-a=al][data-v="${twin.loc}"]`).tap();
      if (note) {
        await page.locator('#view textarea').fill(note);
        await page.evaluate(() => document.activeElement.blur());
        await page.waitForSelector('#phone:not(.typing) #next');
      }
      await page.tap('#next');
    };
    await add();
    assert.match(await page.locator('h1').innerText(), /already\s+have 2 of these/);
    await page.tap('#next');
    assert.match(await page.locator('h1').innerText(), /new one/);
    assert.equal(await page.locator('.number').innerText(), `${twin.no}-3`);
    await page.tap('#next');
    let { stock } = await stored(page);
    assert.equal(stock.length, before.length);
    assert.equal(stock.find((p) => p.id === twin.id).q, 3);
    await page.tap('#undoit');
    assert.deepEqual((await stored(page)).stock, before);
    // kept separate
    await add();
    await page.tap('#b-twin-apart');
    await page.tap('#next');
    assert.equal((await stored(page)).stock.length, before.length + 1);
    // a note belongs to one piece, so there is nothing to ask
    await add('Scratched');
    assert.equal(await page.locator('.number').count(), 1);
    await page.tap('#next');
    ({ stock } = await stored(page));
    assert.equal(stock.length, before.length + 2);
    assert.equal(stock.at(-1).note, 'Scratched');
  }));

test('Add another keeps material, thickness and location, and asks only for the size', () =>
  phone(async (page) => {
    const before = (await stored(page)).stock.length;
    await page.tap('#b-start-stock');
    await page.tap('#addhere');
    await page.tap('#b-am-MDF');
    await page.tap('#b-at-6');
    await page.tap('#b-cut-');
    await answer(page, ['740', '410']);
    await page.locator('[data-a=al]').last().tap();
    await page.tap('#next');
    // after a cut piece straight to the length
    await page.tap('#b-another-');
    assert.equal(await title(page), 'Specify length');
    await answer(page, ['810', '420']);
    assert.equal(await title(page), 'Check and save');
    await page.tap('#next');
    const { stock } = await stored(page),
      [a, b] = stock.slice(-2);
    assert.equal(stock.length, before + 2);
    assert.deepEqual([b.m, b.t, b.loc, b.l, b.w, b.q], ['MDF', 6, a.loc, 810, 420, 1]);
    // changed his mind: nothing is lost and nothing half-entered is offered
    await page.tap('#b-another-');
    await page.tap('#home');
    assert.equal((await stored(page)).v, 'stock');
    assert.equal((await stored(page)).stock.length, before + 2);
    assert.equal(await page.getByText('Not saved.').count(), 0);
    // after a full sheet the sheet sizes are offered again
    await page.tap('#back');
    await addFullSheet(page);
    await page.tap('#b-start-add');
    await page.tap('#b-am-MDF');
    await page.tap('#b-at-6');
    await page.locator('[data-a=full]').first().tap();
    await page.locator('[data-a=al]').first().tap();
    await page.tap('#next');
    await page.tap('#next');
    await page.tap('#b-another-');
    assert.equal(await title(page), 'Specify size');
  }));

test('used from Find: what is left beside the cut is offered as an offcut, from My stock it is not', () =>
  phone(async (page) => {
    const p = (await stored(page)).stock.find((x) => x.m === 'Birch ply' && x.t === 12);
    await page.tap('#b-start-find');
    await page.locator('[data-a=tick]:has-text("Birch ply")').tap();
    await page.tap('#next');
    await page.locator('[data-a=tick]:has-text("12 mm")').tap();
    await page.tap('#next');
    await answer(page, ['600', '400', '1']);
    await page.locator('#view .piece').first().tap();
    await page.tap('#use');
    if (await page.locator('#askgo').count()) await page.tap('#askgo');
    const rest = page.locator('[data-a=suggested]');
    assert.ok((await rest.count()) > 0);
    const { used } = await stored(page);
    for (const [l, w] of used.rest) assert.ok(l <= p.l && w <= p.l && l * w <= p.l * p.w - 600 * 400);
    assert.ok(used.rest.reduce((n, [l, w]) => n + l * w, 0) <= p.l * p.w - 600 * 400);
    await rest.first().tap();
    assert.equal(await title(page), 'Check and save');
    await page.tap('#next');
    assert.equal(await page.locator('#b-another-').count(), 0, 'an offcut goes back to its sheet');
    await page.tap('#next');
    const { stock } = await stored(page);
    assert.deepEqual([stock.at(-1).l, stock.at(-1).w, stock.at(-1).off], [...used.rest[0].slice(0, 2), 1]);
    assert.equal(await rest.count(), used.rest.length - 1);
    await page.tap('#b-finish-');
    while (!(await page.locator('#b-start-stock').count())) await page.tap('#back');
    await page.tap('#b-start-stock');
    await page.locator('#view .piece').first().tap();
    await page.tap('#use');
    if (await page.locator('#askgo').count()) await page.tap('#askgo');
    assert.equal(await rest.count(), 0);
  }));

test('the lists can be searched for a number, a material, a size or a note', () =>
  phone(
    async (page) => {
      const { stock } = await stored(page),
        shown = async () => (await page.locator('#hits .plate').allInnerTexts()).map((t) => t.split('\n').pop()),
        numbers = (fits) => stock.filter(fits).map((p) => p.no).sort(), // prettier-ignore
        look = async (text, fits) => {
          await page.fill('#n-search', text);
          assert.deepEqual((await shown()).sort(), numbers(fits), text);
        };
      await page.tap('#b-start-stock');
      assert.equal(await page.locator('#n-search').count(), 0, 'only an icon until it is needed');
      await page.tap('#search');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'n-search');
      const p = stock.find((x) => x.m === 'Birch ply' && x.t === 12);
      await look(p.no.toLowerCase(), (x) => x === p);
      await look('M1', (x) => x.no === 'M1');
      await look('plywood', (x) => /ply/.test(x.m));
      await look(`${p.l}x${p.w}`, (x) => x.l === p.l && x.w === p.w);
      await look('mdf 6 mm', (x) => x.m === 'MDF' && x.t === 6);
      await look('10', (x) => x === p || x.t === 10);
      await look('corner missing', (x) => /corner.*missing/i.test(x.note));
      assert.equal(await page.evaluate(() => document.activeElement.id), 'n-search', 'the keyboard stays');
      await look('nonsense', () => false);
      assert.match(await page.locator('#hits').innerText(), /No piece like that/);
      // a hit opens, and on the way back the search is still there
      await page.fill('#n-search', p.no);
      await page.locator('#hits .piece').tap();
      assert.equal((await stored(page)).id, p.id);
      await page.tap('#back');
      assert.equal(await page.inputValue('#n-search'), p.no);
      await page.tap('#endsearch');
      assert.equal((await shown()).length, stock.length);
      // the next visit starts without it
      await page.tap('#search');
      await page.fill('#n-search', 'oak');
      await page.tap('#back');
      await page.tap('#b-start-stock');
      assert.equal(await page.locator('#n-search').count(), 0);
      // the same for paint
      await page.tap('#back');
      await page.locator('[data-a=pickkind][data-v=paint]:visible').first().tap();
      await page.tap('#b-start-supplies');
      const paint = (await stored(page)).supplies.filter((s) => ['bucket', 'tin'].includes(s.k));
      await page.tap('#search');
      await page.fill('#n-search', 'lacquer');
      assert.equal(await page.locator('#hits .piece').count(), paint.filter((s) => /lacquer/i.test(s.name)).length);
    },
    { has: 'all' },
  ));

test('nothing fits and the thickness was left open: it is asked before it goes on the shopping list', () =>
  phone(async (page) => {
    await page.tap('#b-start-find');
    await page.locator('[data-a=tick]:has-text("Oak panel")').tap();
    await page.tap('#next');
    await page.tap('#b-skip-');
    await answer(page, ['2400', '500', '2']);
    await page.tap('[data-a=tolist]');
    assert.equal(await title(page), 'Which thickness to buy?');
    const t = page.locator('[data-a=buythick]').first(),
      mm = +(await t.getAttribute('data-v'));
    await t.tap();
    await page.tap('#next');
    const [pr] = (await stored(page)).projects;
    assert.deepEqual(pr.parts.map((x) => [x.m, x.t, x.l, x.w, x.buy]), [['Oak panel', mm, 2400, 500, 2]]); // prettier-ignore
  }));

test('an empty list has a button to add the first one', () =>
  phone(
    async (page) => {
      await page.tap('#b-start-stock');
      assert.equal(await page.locator('#search').count(), 0);
      await page.getByText('Add your first piece').tap();
      assert.equal(await title(page), 'Specify material');
    },
    { has: 'nothing' },
  ));

test('pulling past the end stretches every screen and lets go again', () =>
  phone(async (page) => {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, y) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 180, y }] });
    const stretch = () => page.evaluate(() => document.getElementById('view').style.transform);
    const pull = async () => {
      await touch('touchStart', 300);
      for (let y = 320; y <= 500; y += 20) await touch('touchMove', y);
      assert.match(await stretch(), /scaleY\(1\.0/);
      await touch('touchEnd');
      await page.waitForFunction(() => !document.getElementById('view').style.transform);
    };
    await pull();
    await page.tap('#b-start-stock');
    await pull();
  }));

test('two windows side by side: what one removes is not brought back by the other, and they leave each other in peace', () =>
  phone(
    async (page, context) => {
      const other = await context.newPage();
      await other.goto(url);
      await other.waitForSelector('#b-start-stock');
      await page.evaluate(() => (window.draws = 0));
      await page.evaluate(() => new MutationObserver(() => window.draws++).observe(document.querySelector('#head'), { childList: true })); // prettier-ignore
      await other.tap('#b-start-stock');
      await other.locator('[data-a=open]').first().tap();
      const id = (await stored(other)).id;
      await other.tap('[data-a=use]');
      if (await other.locator('#askgo').count()) await other.tap('#askgo');
      const there = (s) => s.stock.find((p) => p.id === id)?.q || 0;
      const left = there(await stored(other));
      await page.waitForFunction(() => window.draws > 0);
      await page.waitForTimeout(300);
      const { draws } = await page.evaluate(() => ({ draws: window.draws }));
      assert.ok(draws <= 3, String(draws));
      await page.tap('#back');
      assert.equal(there(await stored(page)), left);
    },
    { has: 'wood' },
  ));

test('works without a connection', () =>
  phone(async (page, context) => {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await context.setOffline(true);
    server.closeAllConnections();
    await page.reload();
    await page.waitForSelector('#b-start-stock');
  }));

test('prices and product numbers of a material, for each thickness and sheet size', () =>
  phone(async (page) => {
    const listed = LIST_PRICES['Birch ply'][9]['2500x1250'][0].toFixed(2).replace('.', ','),
      field = (name, i = 0) => page.getByLabel(name).nth(i),
      ply = async () => (await stored(page)).mats.find((m) => m.n === 'Birch ply'),
      m2 = 'Price per m², €',
      no = 'Possling product number';
    await page.tap('#opts');
    await page.tap('#o-settings');
    await page.tap('#s-presets');
    await page.locator('[data-a=mat]', { hasText: 'Birch ply' }).tap();
    await field('Price per cut metre, €').fill('1,2');
    await field('Price per cut metre, €').press('Enter');
    await page.locator('#b-thickness-9').tap();
    assert.equal(await title(page), '9 mm');
    assert.equal(await page.getByLabel(m2).count(), 3);
    // Enter goes from field to field
    // filled in from the supplier's list
    assert.equal(await field(m2).inputValue(), listed);
    assert.equal(await field(no).inputValue(), '400072');
    await field(m2).fill('41,50');
    await field(m2).press('Enter');
    for (const x of ['A72', '25.5', 'A544']) {
      await page.keyboard.type(x);
      await page.keyboard.press('Enter');
    }
    await page.waitForFunction(() => localStorage.getItem('sheet-stock').includes('A544'));
    // the last Enter went on to the price for parts cut to size
    assert.equal(await page.evaluate(() => document.activeElement.id), 'm2-9|cut');
    await page.evaluate(() => document.activeElement.blur());
    assert.equal((await ply()).cut, 1.2);
    assert.deepEqual((await ply()).buy, {
      '9|2500x1250': { m2: 41.5, no: 'A72' },
      '9|3000x1500': { m2: 25.5, no: 'A544' },
    });
    // unclear: said, not guessed, and the old price stays
    await field(m2).fill('1.234');
    await field(m2).press('Enter');
    await page.waitForSelector('.err');
    assert.equal(await field(m2).inputValue(), '41,50');
    // empty: back to the list
    await field(m2).fill('');
    await field(m2).press('Enter');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.querySelector('.err'));
    assert.deepEqual((await ply()).buy['9|2500x1250'], { no: 'A72' });
    assert.equal(await field(m2).inputValue(), listed);
    await page.tap('#back');
    assert.equal(await page.locator('#b-thickness-9 em').innerText(), 'from 25,50 €/m²');
    // removing the thickness takes its prices along, Undo brings both back
    await page.tap('#b-thickness-9');
    await page.getByText('Remove this thickness').tap();
    assert.equal(await title(page), 'Birch ply');
    assert.deepEqual((await ply()).buy, {});
    await page.tap('#undoit');
    assert.equal((await ply()).buy['9|3000x1500'].no, 'A544');
    // a material without sheet sizes has one of each
    await page.tap('#back');
    await page.locator('[data-a=mat]', { hasText: 'Oak panel' }).tap();
    await page.tap('#b-thickness-19');
    assert.equal(await page.getByLabel(no).count(), 2);
  }));

const openProjects = async (page) => {
  await page.tap('#opts');
  await page.tap('#o-projects');
};
// they change with the supplier's list, so no test may know them by heart
const { LIST_PRICES } = new Function(
  `${readFileSync(new URL('../src/js/prices.js', import.meta.url), 'utf8')}; return { LIST_PRICES };`,
)();
// on the page of a project: its status is changed under Edit, '0' planning, '1' in progress or 'done'
const setStatus = async (page, v) => {
  await page.tap('#b-editproject-');
  await page.tap(`#is-${v}`);
  assert.equal(await page.getAttribute(`#is-${v}`, 'aria-pressed'), 'true');
  await page.tap('#next');
};
const newProject = async (page, name, parts) => {
  await openProjects(page);
  await page.tap('#next');
  await page.fill('[id="n-np.name"]', name);
  await page.tap('#next');
  await page.tap('#b-addparts-');
  await page.tap('#b-partmat-MDF');
  await page.tap('#b-partthick-19');
  for (const numbers of parts)
    for (const number of numbers) {
      await page.keyboard.type(number);
      await page.keyboard.press('Enter');
    }
  await page.tap('#home');
};

test('a project: type parts, plan them from stock, cut a sheet, undo it', () =>
  phone(async (page) => {
    const before = (await stored(page)).stock;
    await newProject(page, 'Shelves <b>', [['800', '400', '2'], ['850', '400', '5'], ['2700', '700', '4']]); // prettier-ignore
    assert.equal(await title(page), 'Shelves <b> SB');
    let [pr] = (await stored(page)).projects;
    assert.deepEqual(pr.parts.map((x) => [x.l, x.w, x.q]), [[800, 400, 2], [850, 400, 5], [2700, 700, 4]]); // prettier-ignore
    await page.tap('#next');
    assert.deepEqual((await stored(page)).projects[0].plan, [], 'looking changes nothing');
    await page.tap('#next');
    [pr] = (await stored(page)).projects;
    const planned = pr.plan.flatMap((s) => s.cuts).length;
    assert.ok(planned > 0);
    assert.equal(planned + pr.parts.reduce((n, x) => n + x.buy, 0), 11);
    await page.locator('[data-a=sawn]').first().tap();
    await page.waitForSelector('#b-left-');
    const cut = await stored(page);
    assert.equal(cut.stock.reduce((n, p) => n + p.q, 0), before.reduce((n, p) => n + p.q, 0) - 1); // prettier-ignore
    assert.equal(cut.projects[0].plan.length, pr.plan.length - 1);
    await page.tap('#undoit');
    assert.equal(await title(page), 'Shelves <b> SB');
    const back = await stored(page);
    assert.deepEqual([back.stock, back.projects], [before, [pr]]);
    // an offcut leads back to the project
    await page.locator('[data-a=sawn]').first().tap();
    await page.tap('#b-left-');
    await page.tap('#next');
    await page.tap('#next');
    await page.tap('#next');
    await page.tap('#next');
    await page.tap('#b-finish-');
    assert.equal(await title(page), 'Shelves <b> SB');
    const pieces = (list) => list.reduce((n, p) => n + p.q, 0);
    assert.equal(pieces((await stored(page)).stock), pieces(before));
  }));

test('reserving a cut from Find: greyed out for others, and it moves to the offcut', () =>
  phone(async (page) => {
    await openFiles(page);
    await give(
      page,
      backup({
        mats: [{ n: 'MDF', t: [6, 19], full: [] }],
        stock: [{ m: 'MDF', t: 6, l: 2000, w: 1000, q: 1, loc: 'Workshop', photos: [] }],
      }),
    );
    await page.tap('#b-doload-');
    await page.waitForSelector('#b-start-stock');
    await newProject(page, 'Bed', []);
    await page.tap('#back');
    await page.tap('#back');
    await newProject(page, 'Desk', []);
    await page.tap('#back');
    await page.tap('#back');
    const reserve = async (l, w, id) => {
      await page.tap('#b-start-find');
      await page.tap('#b-skip-');
      await page.tap('#b-skip-');
      await answer(page, [l, w, '1']);
      await page.locator('[data-a=open]').first().tap();
      // the project picked last is on the button, another one has to be picked first
      await page.tap('#pieceopts');
      const change = page.locator('#c-quickreserve-ask');
      await ((await change.count()) ? change : page.locator('#c-quickreserve')).tap();
      await page.tap(`#ask-${(await stored(page)).projects[id - 1].id}`);
      await page.tap('#askgo');
    };
    await reserve('800', '300', 1);
    assert.match(await page.locator('#view').innerText(), /Reserved[\s\S]+Bed/);
    assert.equal(await page.locator('canvas[data-big][data-held]').count(), 1);
    await page.tap('#b-searchdone-');
    await reserve('600', '400', 2);
    let s = await stored(page);
    assert.deepEqual(s.projects.map((pr) => [pr.plan.length, pr.parts[0].l, pr.parts[0].w]), [[1, 800, 300], [1, 600, 400]]); // prettier-ignore
    // more than is left: a warning, and still his choice
    await page.tap('#b-searchdone-');
    await reserve('1900', '900', 2);
    assert.match(await page.locator('#undo').innerText(), /may be tight/);
    await page.tap('#undoit');
    // cut for one project, and the other one's part waits for an offcut
    await page.tap('#use');
    await page.locator('#sheet .boxed', { hasText: 'Desk' }).tap();
    await page.tap('#askgo');
    assert.match(await page.locator('#view').innerText(), /Still reserved: 800 × 300 mm for Bed/);
    await page.tap('#b-left-');
    await answer(page, ['1000', '900']);
    while (!(await page.locator('#b-finish-').count())) await page.tap('#next');
    assert.doesNotMatch(await page.locator('#view').innerText(), /Still reserved/);
    s = await stored(page);
    assert.deepEqual([s.stock.length, s.projects[0].plan[0].p, s.projects[1].parts[0].cut], [1, s.stock[0].id, 1]);
    // nothing left of the next one
    await page.tap('#b-finish-');
    await page.waitForSelector('.rows, #home, #b-start-stock');
    if (await page.locator('#home').count()) await page.tap('#home');
    await page.tap('#b-start-stock');
    await page.locator('[data-a=open]').first().tap();
    await page.tap('#use');
    await page.tap('#b-useother-');
    await page.tap('#ask-0');
    await page.tap('#askgo');
    await page.tap('#b-finish-');
    assert.match(await page.locator('#undo').innerText(), /No longer reserved: 800 × 300 mm for Bed/);
    assert.deepEqual((await stored(page)).projects[0].plan, []);
  }));

test('the shopping list: got it, put back, copied as text', () =>
  phone(async (page) => {
    await newProject(page, 'Doors', [['2790', '2065', '3']]);
    await page.tap('#next');
    await page.tap('#next');
    await page.locator('.entry[data-a=shop]').tap();
    // the phone's own sharing; closing it again copies nothing
    await page.evaluate(() => {
      navigator.share = async (x) => {
        window.shared = x;
        throw new DOMException('closed', 'AbortError');
      };
    });
    assert.equal(await page.locator('#bar button').count(), 0, 'sharing is in the menu of the list');
    await page.tap('#listopts');
    await page.tap('#a-sharelist');
    assert.deepEqual(await page.evaluate(() => window.shared), { text: 'MDF, 19 mm  (404333)\n3x  2790 × 2065 mm' });
    assert.equal(await page.locator('#a-sharelist').innerText(), 'Share');
    await page.evaluate(() => (navigator.share = undefined));
    await page.evaluate(() => (navigator.clipboard.writeText = async (t) => (window.copied = t)));
    await page.tap('#a-sharelist');
    await page.waitForSelector('#a-sharelist:has-text("Copied")');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => window.copied), 'MDF, 19 mm  (404333)\n3x  2790 × 2065 mm', 'copied where nothing can be shared'); // prettier-ignore
    // cut to size or as full sheets is asked per material, and only what is possible can be picked
    await page.tap('.group .more[id^=how]');
    assert.equal(await page.locator('#as-full').isDisabled(), true);
    assert.match(await page.locator('#as-full').innerText(), /Too big for a full sheet/);
    await page.keyboard.press('Escape');
    await buyLine(page);
    assert.equal((await stored(page)).projects[0].parts[0].got, 3);
    assert.match(await page.locator('.ticked').innerText(), /2790 × 2065/, 'struck through, not gone');
    // filtered by its project the list keeps it, else only for a day
    await page.tap('#b-shopall-');
    assert.equal(await page.locator('.ticked').count(), 1);
    await page.clock.install({ time: Date.now() + 25 * 60 * 60 * 1000 });
    await page.tap('#back');
    await page.locator('[data-a=shop]').tap();
    assert.equal(await page.locator('.ticked').count(), 1);
    await page.tap('#b-shopall-');
    assert.equal(await page.locator('.ticked').count(), 0);
    assert.match(await page.locator('#view').innerText(), /Nothing left to buy/);
    await page.tap('#back');
    await page.locator('[data-a=shop]').tap();
    await putBack(page);
    assert.equal((await stored(page)).projects[0].parts[0].buy, 3);
  }));

test('what Find can not cover goes on the shopping list of a project', () =>
  phone(async (page) => {
    await page.tap('#b-start-find');
    await page.locator('[data-a=tick]:has-text("OSB")').count();
    await page.locator('[data-a=tick]:has-text("MDF")').tap();
    await page.tap('#next');
    await page.tap('[id="k-19"]');
    await page.tap('#next');
    await answer(page, ['2700', '2000', '4']);
    await page.tap('[data-a=tolist]');
    await page.tap('#b-newproject-keep');
    await page.fill('[id="n-np.name"]', 'Stage');
    await page.tap('#next');
    assert.equal(await title(page), 'Stage ST');
    const [x] = (await stored(page)).projects[0].parts;
    assert.deepEqual([x.m, x.t, x.l, x.w, x.q, x.buy], ['MDF', 19, 2700, 2000, 3, 3]);
  }));

test('phones without projects start with none, and a backup brings them back', () =>
  phone(async (page) => {
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('sheet-stock'));
      delete s.projects;
      addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
    });
    const { stock } = await stored(page);
    await page.reload();
    await page.waitForSelector('#b-start-stock');
    const now = await stored(page);
    assert.deepEqual([now.stock, now.projects], [stock, []]);
    const part = { id: 1, name: 'Side', m: 'MDF', t: 6, l: 400, w: 300, q: 1, cut: 0, got: 0, buy: 0 };
    const old = backup().stock.map((p) => ({ ...p, id: 40 }));
    await openFiles(page);
    await give(page, backup({ stock: old, projects: [{ id: 3, name: 'Box', parts: [part], plan: [{ p: 40, cuts: [[0, 0, 400, 300, 1]] }], skip: [] }] })); // prettier-ignore
    await page.tap('#b-doload-');
    await page.waitForSelector('#b-start-stock');
    await page.tap('#b-start-stock');
    assert.match(await page.locator(await nth(page, '#p-1')).innerText(), /Partly reserved\s+Box/);
  }));

test('a project has a client, a date and a picture, and goes to the archive when finished', () =>
  phone(async (page) => {
    await newProject(page, 'Shelves', [['850', '400', '1']]);
    // as saved by version 0.17
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('sheet-stock'));
      for (const k of ['client', 'date', 'pic', 'done', 'due', 'used']) delete s.projects[0][k];
      addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
    });
    await page.reload();
    await page.waitForSelector('#b-editproject-');
    const today = await page.evaluate(() => new Date().toLocaleDateString('sv'));
    assert.equal((await stored(page)).projects[0].date, today);
    await page.tap('#next');
    await page.tap('#next');
    await page.tap('#b-editproject-');
    await page.fill('[id="n-np.client"]', 'Ms <i>Oak');
    await page.locator('[id="n-np.client"]').blur();
    await page.fill('[id="n-np.date"]', '2025-03-04');
    await page.fill('[id="n-np.due"]', '2025-04-05');
    await page.setInputFiles('#gallery', new URL('../icon-192.png', import.meta.url).pathname);
    await page.waitForSelector('.pics img');
    await page.tap('#next');
    assert.match(
      await page.locator('#view').innerText(),
      /Client\s+Ms <i>Oak\s+Status\s+Planning\s+Parts\s+1\s+Delivery\s+5 Apr 2025\s+Reserved\s+1\s+Created\s+4 Mar 2025/,
    );
    await page.tap('.projectpic');
    await page.tap('#shut');
    await setStatus(page, 'done');
    let s = await stored(page);
    assert.deepEqual([s.projects[0].done, s.projects[0].plan, s.projects[0].name], [1, [], 'Shelves']);
    // the page stays open, with Undo, and going straight back to another status brings the reserved pieces back
    assert.equal(await title(page), 'Shelves');
    assert.equal(await page.locator('#view .seg').count(), 0, 'the status is only shown');
    assert.match(await page.locator('.summary').innerText(), /Status\s+Done/);
    await page.tap('#undoit');
    assert.equal((await stored(page)).projects[0].plan.length, 1);
    await setStatus(page, 'done');
    // behind the three dots it changes right away, and the page stays open
    await page.tap('#pieceopts');
    await page.tap('#to-0');
    assert.match(await page.locator('.summary').innerText(), /^Shelves[\s\S]*Status\s+Planning[\s\S]*Reserved\s+1/);
    await setStatus(page, 'done');
    // picked but not saved changes nothing
    await page.tap('#b-editproject-');
    await page.tap('#is-1');
    await page.tap('#back');
    assert.equal((await stored(page)).projects[0].done, 1);
    await setStatus(page, '1');
    s = await stored(page);
    assert.deepEqual([s.projects[0].done, s.projects[0].on, s.projects[0].plan.length], [0, 1, 1]);
    await setStatus(page, 'done');
    await page.tap('#back');
    assert.match(await page.locator('#view').innerText(), /Done\n+Shelves/);
    // going elsewhere clears unused photos, but not this one
    await page.tap('#back');
    await page.tap('#b-start-stock');
    await page.tap('#back');
    await page.reload();
    await openProjects(page);
    assert.match(await page.locator('#view').innerText(), /2025/);
    assert.ok(await page.locator(await nth(page, '#project-1 img')).evaluate((i) => i.naturalWidth > 0));
    await page.tap(await nth(page, '#project-1'));
    await setStatus(page, '1');
    const [again] = (await stored(page)).projects;
    assert.deepEqual([again.done, again.on], [0, 1]);
  }));

test('the three dots of a project: status, details and deleting without leaving the list, each with Undo', () =>
  phone(
    async (page) => {
      await page.evaluate(() => {
        const s = JSON.parse(localStorage.getItem('sheet-stock'));
        s.projects.find((pr) => !pr.done).plan = [{ p: s.stock[0].id, cuts: [], whole: 1 }];
        addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
      });
      await page.reload();
      await openProjects(page);
      const before = (await stored(page)).projects,
        one = before.find((pr) => pr.plan.length),
        now = async () => (await stored(page)).projects.find((pr) => pr.id === one.id),
        menu = () => page.tap(`#more-project-${one.id}`),
        section = () => page.locator('section', { has: page.locator(`#project-${one.id}`) }).locator('h2').innerText(), // prettier-ignore
        list = async () => assert.equal((await stored(page)).v, 'projects');
      assert.equal(await page.locator('.rows .more').count(), await page.locator('.rows .piece').count());
      await menu();
      assert.equal(await page.getAttribute(`#to-${one.on ? 1 : 0}`, 'aria-pressed'), 'true');
      await page.tap('#to-done');
      await page.waitForSelector('#sheet:not([open])', { state: 'attached' });
      assert.deepEqual([(await now()).done, (await now()).plan, await section()], [1, [], 'Done']);
      await list();
      // straight back to another status, the reserved pieces are there again
      await menu();
      await page.tap('#to-0');
      assert.deepEqual([(await now()).done, (await now()).plan.length, await section()], [0, one.plan.length, 'Planning']); // prettier-ignore
      await menu();
      await page.tap('#to-1');
      assert.equal(await section(), 'In progress');
      await page.tap('#undoit');
      assert.equal(await section(), 'Planning');
      await menu();
      await page.tap('#j-cardedit');
      assert.equal(await title(page), 'Edit project');
      await page.fill('[id="n-np.name"]', 'Another name');
      await page.locator('[id="n-np.name"]').blur();
      await page.waitForSelector('#phone:not(.typing) #next');
      await page.tap('#next');
      await list();
      assert.equal((await now()).name, 'Another name');
      await menu();
      await page.tap('#j-carddrop');
      assert.match(await page.locator('#sheet').innerText(), /Delete Another name[^]*free again[^]*It is done/);
      await page.tap('#d-surelydropproject');
      assert.equal(await now(), undefined);
      await list();
      await page.tap('#undoit');
      assert.equal((await now()).plan.length, one.plan.length);
      // Back leads home, not to a page that was never open
      await page.tap('#back');
      assert.equal((await stored(page)).v, 'home');
    },
    { has: 'all' },
  ));

test('reclaimed: a switch while adding, passed on to offcuts, kept apart, remembered when used, and undone', () =>
  phone(async (page) => {
    const before = (await stored(page)).stock;
    const add = async (reclaimed) => {
      await page.tap('#b-start-add');
      await page.tap('#b-am-MDF');
      await page.tap('#b-at-6');
      await page.locator('[data-a=full]').first().tap();
      await page.locator('[data-a=al]').first().tap();
      assert.equal(await page.getAttribute('#reclaimed', 'aria-checked'), 'false');
      if (reclaimed) await page.tap('#reclaimed');
      await page.tap('#next');
    };
    await add(true);
    // the same sheet is among the samples, but nothing says that one is reclaimed
    assert.equal(await page.locator('.number').count(), 1);
    await page.tap('#next');
    const p = (await stored(page)).stock.at(-1);
    assert.equal(p.re, 1);
    await page.tap('#b-start-stock');
    assert.match(await page.locator(`#p-${p.id}`).innerText(), /Reclaimed/);
    assert.equal(await page.getByText('Reclaimed', { exact: true }).count(), 1, 'nothing about the others');
    await page.locator(`#p-${p.id}`).click();
    await page.tap('#use');
    let { uses } = await stored(page);
    assert.deepEqual(uses, [{ on: uses[0].on, m: 'MDF', t: 6, l: 2800, w: 2070, q: 1, re: 1, no: p.no }]);
    // its offcut
    await page.tap('#b-left-');
    for (const n of ['l', 'w']) {
      await page.locator(`[id="n-form.${n}"]`).fill('500');
      await page.evaluate(() => document.activeElement.blur());
      await page.waitForSelector('#phone:not(.typing) #next');
      await page.tap('#next');
    }
    assert.equal(await page.locator('#reclaimed').count(), 0);
    await page.tap('#next');
    await page.tap('#next');
    let s = await stored(page);
    assert.deepEqual([s.stock.at(-1).re, s.stock.at(-1).off, s.uses[0].back], [1, 1, 250000]);
    await page.tap('#undoit');
    s = await stored(page);
    assert.deepEqual([s.uses.length, s.uses[0].back], [1, undefined]);
    await page.tap('#undoit');
    s = await stored(page);
    assert.deepEqual([s.uses, s.stock.length], [[], before.length + 1]);
    // an old piece was never asked; editing something else leaves it so
    while (!(await page.locator('#b-start-stock').count())) await page.tap('#back');
    await page.tap('#b-start-stock');
    await page.locator(`#p-${before[0].id}`).click();
    await page.tap('#b-edit-');
    await page.tap('#plus');
    await page.tap('#next');
    assert.equal('re' in (await stored(page)).stock[0], false);
  }));

test('saving an edit leads back to where it started: the page of the piece, or the list after a swipe', () =>
  phone(async (page, context) => {
    const start = (await stored(page)).stock,
      { id } = start[0],
      at = async () => {
        const { v, hist, id } = await stored(page);
        return [v, hist, id];
      };
    await page.tap('#b-start-stock');
    await page.locator(`#p-${id}`).click();
    // changing one answer on the way, too
    await page.tap('#b-edit-');
    await page.locator('#view [data-a="fix"][data-v="a_loc"]').first().tap();
    await page.locator('#view [data-a="al"]').last().tap();
    await page.tap('#plus');
    await page.tap('#next');
    assert.deepEqual(await at(), ['piece', ['home', 'stock'], id]);
    assert.equal((await stored(page)).stock[0].q, start[0].q + 1);
    assert.match(await page.locator('#undo').innerText(), /Changes saved/);
    await page.tap('#undoit');
    assert.deepEqual(await at(), ['piece', ['home', 'stock'], id]);
    assert.equal((await stored(page)).stock[0].q, start[0].q);
    // leaving without saving
    await page.tap('#b-edit-');
    await page.tap('#plus');
    await page.tap('#back');
    assert.deepEqual(await at(), ['piece', ['home', 'stock'], id]);
    assert.equal((await stored(page)).stock[0].q, start[0].q);
    // from a similar piece, back leads through the first one
    await page.locator('.alike .piece').first().tap();
    const other = (await stored(page)).id;
    assert.notEqual(other, id);
    await page.tap('#b-edit-');
    await page.tap('#next');
    assert.deepEqual(await at(), ['piece', ['home', 'stock', 'piece'], other]);
    await page.tap('#back');
    assert.deepEqual(await at(), ['piece', ['home', 'stock'], id]);
    await page.tap('#back');
    // swiped in My stock, once that is switched on in App settings
    await page.tap('#opts');
    await page.tap('#o-settings');
    await page.tap('#swipes');
    assert.equal(await page.locator('#swipes').getAttribute('aria-checked'), 'true');
    await page.tap('#back');
    const row = page.locator(`#p-${id}`);
    await row.evaluate((r) => r.scrollIntoView({ block: 'center' })); // clear of the message with Undo
    const box = await row.boundingBox(),
      cdp = await context.newCDPSession(page),
      touch = (type, x) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: x ? [{ x, y: Math.round(box.y + box.height / 2) }] : [],
        });
    await touch('touchStart', 300);
    for (let x = 290; x >= 110; x -= 15) await touch('touchMove', x);
    await touch('touchEnd');
    await page.waitForTimeout(500); // the browser drops a tap in the very moment a swipe ends
    await page.tap('#q-edit');
    await page.tap('#plus');
    await page.tap('#next');
    const [v] = await at();
    assert.equal(v, 'stock');
    assert.equal((await stored(page)).stock[0].q, start[0].q + 1);
  }));

test('an edited piece from Find shows only the cuts that still come out of it', () =>
  phone(async (page) => {
    const p = (await stored(page)).stock[0];
    await page.tap('#b-start-find');
    await page.evaluate((p) => {
      const s = JSON.parse(localStorage.getItem('sheet-stock'));
      Object.assign(s.find, { m: [p.m], t: [p.t], l: '500', w: '300', q: 1 });
      Object.assign(s, { v: 'piece', hist: ['home', 'results'], id: p.id, cut: 1 });
      addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
    }, p);
    await page.reload();
    await page.waitForSelector('.cutkey');
    await page.tap('#b-edit-');
    await page.tap('#next');
    await page.waitForSelector('.cutkey');
    await page.tap('#b-edit-');
    await page.locator('#view [data-a="fix"][data-v="a_len"], #view [data-a="fix"][data-v="a_size"]').first().tap();
    await answer(page, ['200']);
    if ((await stored(page)).v === 'a_wid') await answer(page, ['100']);
    if ((await stored(page)).v === 'a_done') await page.tap('#next');
    await page.waitForSelector('#use');
    const s = await stored(page);
    assert.deepEqual([s.v, s.hist, s.cut], ['piece', ['home', 'results'], 0]);
    assert.equal(await page.locator('.cutkey').count(), 0);
  }));

test('reserve a piece, use it for a project, and no question without projects', () =>
  phone(async (page) => {
    const start = (await stored(page)).stock,
      single = start.find((p) => p.q === 1),
      many = start.find((p) => p.q > 2);
    const openPiece = async (p) => {
      await page.tap('#b-start-stock');
      await page.locator(`#p-${p.id}`).click();
    };
    // nothing to ask yet
    await openPiece(single);
    await page.tap('#use');
    await page.waitForSelector('#b-left-');
    await page.tap('#undoit');
    await page.waitForSelector('#free.on');
    await page.tap('#back');
    await page.tap('#back');
    // the first project is made on the way
    await openPiece(many);
    await page.tap('#reserve');
    await page.tap('#askmoreq');
    await page.tap('#asknew');
    await page.fill('[id="n-np.name"]', 'Bed');
    await page.tap('#next');
    assert.match(await page.locator('#view').innerText(), /Reserved[\s\S]+Bed/);
    assert.match(await page.locator('#bar .on').innerText(), /Reserved\s+2 of 3/);
    let s = await stored(page);
    assert.deepEqual(
      s.projects[0].plan,
      [1, 2].map((e) => ({ p: many.id, cuts: [], whole: 1, e })),
    );
    assert.deepEqual(s.stock, start);
    await page.tap('#undoit');
    assert.deepEqual((await stored(page)).projects[0].plan, []);
    // from inside the project: tap to reserve, tap to release
    await page.tap('#back');
    await page.tap('#back');
    await openProjects(page);
    await page.tap(await nth(page, '#project-1'));
    await page.tap('#b-fromstock-');
    await page.tap(`#hold-${single.id}`);
    assert.equal(await page.getAttribute(`#hold-${single.id}`, 'aria-checked'), 'true');
    await page.locator(`#hold-${single.id}`).click();
    assert.deepEqual((await stored(page)).projects[0].plan, []);
    await page.locator(`#hold-${single.id}`).click();
    await page.tap(`#hold-${many.id}`);
    await page.tap('#b-takeall-');
    await page.tap('#next');
    assert.equal((await stored(page)).projects[0].plan.length, many.q + 1);
    // used on the project's page: back to it
    await page.locator('[data-a=useheld]').first().tap();
    await page.tap('#b-finish-');
    assert.equal(await title(page), 'Bed BE');
    s = await stored(page);
    assert.equal(s.stock.length, start.length - 1);
    assert.equal(s.projects[0].used[0].q, 1);
    // used from the stock: asked, with a way out
    await page.tap('#back');
    await page.tap('#back');
    await openPiece(many);
    assert.equal(await page.locator('#reserve').count(), 0, 'all of them are reserved');
    await page.tap('#use');
    assert.match(await question(page), /which project/);
    await page.tap('#ask-0');
    await page.tap('#askgo');
    assert.match(await page.locator('#undo').innerText(), /was reserved for Bed/);
    s = await stored(page);
    assert.equal(s.projects[0].plan.length, many.q - 1);
    assert.equal(s.projects[0].used.length, 1);
    await page.tap('#undoit');
    await page.tap('#use'); // the project it is reserved for is ticked
    await page.tap('#askgo');
    s = await stored(page);
    assert.deepEqual([s.projects[0].plan.length, s.projects[0].used.length], [many.q - 1, 2]);
  }));

test('a search ends with one button: nothing to confirm, and no way back into the questions', () =>
  phone(
    async (page) => {
      const { projects } = await stored(page),
        results = async (find) => {
          await page.evaluate((find) => {
            const s = JSON.parse(localStorage.getItem('sheet-stock')),
              f = { m: ['MDF'], t: [], l: '600', w: '400', q: 1, got: 0, ...find };
            Object.assign(s, { v: 'results', hist: ['home', 'f_mat', 'f_thick', 'f_len', 'f_wid', 'f_qty'], find: f, flow: 'find', undo: null }); // prettier-ignore
            addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
          }, find);
          await page.reload();
          await page.waitForSelector('.piece');
        },
        reserve = async () => {
          await page.tap('#reserve');
          if (await page.locator('#askgo').count()) {
            await page.locator('[data-a=askpick]').first().tap();
            await page.tap('#askgo');
          }
        },
        onlyButton = async (text) => {
          assert.equal((await page.locator('#bar').innerText()).replace(/\s+/g, ' ').trim(), text);
          assert.equal(await page.locator('#bar button').count(), 1);
          assert.equal(await page.locator('#back, #home').count(), 0, 'no second way out');
          assert.match(await page.locator('#undo').innerText(), /reserved for/);
        };
      assert.equal(await page.locator('#home').count(), 0);
      await results();
      assert.equal(await page.locator('#home').innerText(), 'Close');
      await page.locator('[data-a=open]').first().tap();
      await reserve();
      await onlyButton('Back to the home screen');
      // Undo: as before, with the cut still there to reserve
      await page.tap('#undoit');
      assert.match(await page.locator('#reserve').innerText(), /^Reserve for/);
      assert.equal(await page.locator('#back').count(), 1);
      await reserve();
      await page.goBack();
      await page.waitForSelector('#b-start-find');
      assert.deepEqual((await stored(page)).hist, []);
      // from the menu in the results, which stay
      await results();
      await page.locator('[data-a=cardmenu]').first().tap();
      await page.tap('#c-quickreserve');
      await onlyButton('Back to the home screen');
      assert.equal((await stored(page)).v, 'results');
      await page.tap('#b-searchdone-');
      await page.waitForSelector('#b-start-find');
      // part of a job: on with the rest, which knows what is reserved; taking that back counts too
      await results({ l: '1200', w: '600', q: 12 });
      await page.locator('[data-a=open]').first().tap();
      await reserve();
      const { got } = (await stored(page)).find;
      assert.ok(got > 0 && got < 12);
      await onlyButton(`Find ${12 - got} more`);
      await page.tap('#b-searchon-');
      assert.match(await page.locator('#view').innerText(), new RegExp(`${got} of 12 done`));
      await page.tap('#undoit');
      assert.equal((await stored(page)).find.got, 0);
      // all of a job at once, and the list shows where it is
      await results({ l: '300', w: '200', q: 3 });
      await page.locator('[data-a=cardmenu]').first().tap();
      await page.tap('#c-quickreserve');
      await onlyButton('Back to the home screen');
      assert.equal(await page.locator('#view h1').innerText(), 'All 3 found');
      // started on the page of a project, it ends there
      await results({ from: projects[1].id });
      await page.locator('[data-a=open]').first().tap();
      await reserve();
      await onlyButton(`Back to ${projects[1].name}`);
      await page.tap('#b-searchdone-');
      assert.ok((await title(page)).startsWith(projects[1].name));
      // used: the offcut is the only question left
      await results({ m: ['Birch ply'] });
      await page.locator('[data-a=open]').first().tap();
      await page.tap('#use');
      if (await page.locator('#b-useother-').count()) await page.tap('#b-useother-');
      if (await page.locator('#askgo').count()) await page.tap('#askgo');
      await page.waitForSelector('#b-left-');
      assert.equal(await page.locator('#b-finish-').innerText(), 'Back to the home screen');
      assert.equal(await page.locator('#back, .seg.state').count(), 0);
      await page.tap('#b-finish-');
      await page.waitForSelector('#b-start-find');
    },
    { has: 'all' },
  ));

test('Find asks for a project only at Reserve, and the one picked last stays until it is changed', () =>
  phone(async (page) => {
    const search = async () => {
      await page.locator('[data-a=tick]:has-text("MDF")').first().tap();
      for (let i = 0; i < 5 && !(await page.locator('[data-a=open]').count()); i++)
        await page.tap(i ? '#b-skip-, #next' : '#next');
      await page.locator('[data-a=open]').first().tap();
      await page.waitForSelector('#use');
    };
    const reserve = () => page.locator('#reserve').innerText();
    const plans = async () => Object.fromEntries((await stored(page)).projects.map((pr) => [pr.name, pr.plan.length]));
    assert.equal(await page.locator('.page:not([inert]) button').count(), 3);
    for (const name of ['Bed', 'Desk']) {
      await newProject(page, name, []);
      await page.tap('#back');
      await page.tap('#back');
    }
    await page.tap('#b-start-find');
    assert.doesNotMatch(await page.locator('#phone').innerText(), /project/i, 'nothing about projects at the start');
    await search();
    assert.equal(await reserve(), 'Reserved', 'no project is picked yet');
    await page.tap('#pieceopts');
    assert.equal(await page.locator('#c-quickreserve-ask').count(), 0);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#sheet:not([open])', { state: 'attached' });
    await page.tap('#reserve');
    await page.locator('[data-a=askpick]', { hasText: 'Desk' }).tap();
    await page.tap('#askgo');
    assert.equal((await stored(page)).v, 'piece');
    assert.deepEqual(await plans(), { Bed: 0, Desk: 1 });
    // the next search goes on with it, and so does the menu in My stock, which says its name
    const picked = async () => {
      await page.tap('#pieceopts');
      const name = await page.locator('#c-quickreserve').innerText();
      await page.keyboard.press('Escape');
      await page.waitForSelector('#sheet:not([open])', { state: 'attached' });
      return name;
    };
    await page.tap('#b-searchdone-');
    await page.tap('#b-start-stock');
    await page.locator('.rows [data-a=open]').first().tap();
    assert.match(await picked(), /Desk/);
    // another one, picked right there, is on the button from then on
    const left = () => page.locator('#reserve').count();
    await page.tap('#pieceopts');
    await page.tap('#c-quickreserve-ask');
    assert.equal(await question(page), 'Reserve for which project?');
    await page.locator('[data-a=askpick]', { hasText: 'Bed' }).tap();
    await page.tap('#askgo');
    assert.deepEqual(await plans(), { Bed: 1, Desk: 1 });
    await page.tap('#undoit');
    assert.ok(await left());
    assert.match(await picked(), /Bed/);
    // a search from a project's page is for that project, and Back leads there again
    await page.tap('#back');
    await page.tap('#back');
    await openProjects(page);
    await page.locator('[data-a=openproject]', { hasText: 'Bed' }).tap();
    await page.tap('#b-findfor-');
    assert.equal(await title(page), 'Specify material');
    await page.tap('#back');
    assert.equal(await title(page), 'Bed BE');
    await page.tap('#b-findfor-');
    await search();
    assert.match(await picked(), /Bed/);
    // a project that is done is not reserved for by mistake
    await page.tap('#back');
    await page.tap('#home'); // closing that search leads to the project it started from
    await setStatus(page, 'done');
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#b-start-stock');
    await page.locator('.rows [data-a=open]').first().tap();
    assert.doesNotMatch(await picked(), /Bed|Desk/, 'no project is picked any more');
  }));

test('the options on a piece: a menu on every card, or swiping, in My stock and in Find', () =>
  phone(async (page, context) => {
    await newProject(page, 'Desk', []);
    await page.tap('#back');
    await page.tap('#back');
    const plan = async () => (await stored(page)).projects.find((pr) => pr.name === 'Desk').plan;
    const search = async () => {
      await page.tap('#b-start-find');
      await page.locator('[data-a=tick]:has-text("Birch ply")').first().tap();
      await page.tap('#next');
      await page.tap('#b-skip-');
      await answer(page, ['600', '400', '1']);
      await page.waitForSelector('.list .piece');
    };
    // My stock: the menu doesn't open the piece, and reserving comes back to the list
    await page.tap('#b-start-stock');
    await page.locator('.rows .more').first().tap();
    assert.equal((await stored(page)).v, 'stock');
    assert.equal(await page.locator('#c-quickreserve-ask').count(), 0, 'no other project as long as none is picked');
    await page.tap('#c-quickreserve');
    await page.locator('[data-a=askpick]', { hasText: 'Desk' }).tap();
    await page.tap('#askgo');
    assert.deepEqual([(await stored(page)).v, (await plan()).length], ['stock', 1]);
    await page.tap('#undoit');
    await page.tap('#back');
    // Find: it names the cut and the project, and only the cut is reserved
    await search();
    await page.locator('.list .more').first().tap();
    assert.match(await page.locator('#c-quickreserve').innerText(), /Reserve 600 × 400 mm\s+Desk/);
    await page.tap('#c-quickreserve');
    await page.waitForSelector('#undoit');
    assert.equal((await stored(page)).v, 'results');
    assert.deepEqual(
      (await plan()).map((s) => [s.cuts.length, s.whole]),
      [[1, undefined]],
    );
    await page.tap('#undoit');
    // editing leads back to the results
    await page.locator('.list .more').first().tap();
    await page.tap('#c-quickedit');
    await page.tap('#next');
    assert.equal((await stored(page)).v, 'results');
    // the same by swiping
    await page.tap('#home');
    await page.tap('#opts');
    await page.tap('#o-settings');
    await page.tap('#swipes');
    assert.equal(await page.locator('#swipes').getAttribute('aria-checked'), 'true');
    await page.tap('#back');
    await search();
    assert.equal(await page.locator('.more').count(), 0);
    const box = await page.locator('.list .piece').first().boundingBox(),
      cdp = await context.newCDPSession(page),
      touch = (type, x) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: Math.round(box.y + 40) }] : [] });
    await touch('touchStart', 300);
    for (let x = 290; x >= 110; x -= 15) await touch('touchMove', x);
    await touch('touchEnd');
    await page.waitForTimeout(500);
    assert.match(await page.locator('#q-reserve').innerText(), /Reserve\s+600 × 400 mm\s+Desk/);
    await page.tap('#q-reserve');
    await page.waitForSelector('#undoit');
    assert.equal((await plan())[0].cuts.length, 1);
    assert.equal((await stored(page)).v, 'results');
  }));

test('delete: for mistakes, it leaves no trace in what was used, cancels what was reserved, and Undo brings all of it back', () =>
  phone(async (page) => {
    await newProject(page, 'Desk', []);
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#b-start-stock');
    const first = await page.locator('.rows .more').first().getAttribute('data-v'),
      gone = async () => !(await stored(page)).stock.some((p) => p.id === +first),
      menu = () => page.locator(`.rows .more[data-v="${first}"]`).tap(),
      plan = async () => (await stored(page)).projects.find((pr) => pr.name === 'Desk').plan.length,
      before = await stored(page);
    await menu();
    await page.tap('#c-quickreserve');
    await page.locator('[data-a=askpick]', { hasText: 'Desk' }).tap();
    await page.tap('#askgo');
    assert.equal(await plan(), 1);
    // from the list, where it stays
    await menu();
    await page.tap('#c-deletepiece');
    assert.match(await page.locator('#sheet').innerText(), /by mistake[^]*Reserved for Desk/);
    await page.tap('#d-surelydelete');
    assert.deepEqual([await gone(), await plan(), (await stored(page)).v], [true, 0, 'stock']);
    assert.equal((await stored(page)).uses.length, before.uses.length);
    assert.equal((await stored(page)).lastNo, before.lastNo, 'its number is not given again');
    await page.tap('#undoit');
    assert.deepEqual([await gone(), await plan()], [false, 1]);
    // from its page, which is gone then
    await page.locator(`#p-${first}`).tap();
    await page.tap('#pieceopts');
    await page.tap('#c-deletepiece');
    await page.tap('#d-surelydelete');
    assert.deepEqual([await gone(), (await stored(page)).v], [true, 'stock']);
    await page.tap('#undoit');
    // used after all
    await menu();
    await page.tap('#c-deletepiece');
    await page.tap('#d-ratherused');
    await page.waitForSelector('#askgo');
    assert.equal(await gone(), false);
    await page.keyboard.press('Escape');
    // several alike: all of them, or on to the quantity
    const some = (await stored(page)).stock.find((p) => p.q > 1);
    await page.locator(`.rows .more[data-v="${some.id}"]`).tap();
    await page.tap('#c-deletepiece');
    assert.equal(
      await page.locator('#d-surelydelete').innerText(),
      some.q > 2 ? `Delete all ${some.q}` : 'Delete both',
    );
    await page.tap('#d-ratheredit');
    assert.equal((await stored(page)).v, 'a_done');
  }));

test('what is not in stock can be searched for, and goes on the shopping list without a project', () =>
  phone(async (page) => {
    await page.tap('#b-start-find');
    await page.locator('[data-a=tick]:has-text("MDF")').first().tap();
    await page.tap('#next');
    const none = page.locator('.ticks .none').first(),
      t = +(await none.getAttribute('data-v'));
    assert.match(await none.innerText(), /none in stock/);
    await none.tap();
    await page.tap('#next');
    await answer(page, ['800', '400', '3']);
    await page.tap('[data-a=tolist]');
    await page.tap('#next');
    assert.equal(await title(page), 'Shopping list');
    let [pr] = (await stored(page)).projects;
    assert.deepEqual([pr.loose, pr.parts.map((x) => [x.m, x.t, x.l, x.w, x.buy])], [1, [['MDF', t, 800, 400, 3]]]);
    await buyLine(page);
    assert.equal(await page.locator('.ticked').count(), 1);
    await putBack(page);
    assert.equal((await stored(page)).projects[0].parts[0].buy, 3);
    // no project of its own, only the list
    await page.tap('#back');
    assert.equal(await page.locator('[data-a=openproject]').count(), 0);
    await page.tap('[data-a=shop]');
    assert.equal(await page.locator(LINE).count(), 1);
    // nothing else keeps it once it was ticked a day ago
    await buyLine(page);
    await page.clock.install({ time: Date.now() + 25 * 60 * 60 * 1000 });
    await page.tap('#back');
    await page.tap('[data-a=shop]');
    assert.deepEqual((await stored(page)).projects, []);
  }));

test('the shopping list opens from the home screen, with everything or filtered by project', () =>
  phone(async (page) => {
    await page.tap('#cart');
    assert.match(await page.locator('#view').innerText(), /Nothing left to buy/, 'there even with nothing on it');
    await page.tap('#back');
    assert.equal(await page.locator('#cart i').count(), 0);
    for (const name of ['Doors', 'Gates']) {
      await newProject(page, name, [['2790', '2065', '3']]);
      await page.tap('#next');
      await page.tap('#next');
      await page.tap('#back');
      await page.tap('#back');
    }
    assert.equal(await page.locator('#cart i').innerText(), '6');
    await page.tap('#cart');
    assert.equal(await page.locator(LINE).count(), 1, 'the same size as one line');
    assert.match(await page.locator('#view').innerText(), /6×/);
    // everything by default, or only some projects
    assert.deepEqual(await page.locator('.filters button').allInnerTexts(), ['Project']);
    await page.tap('.filters button');
    assert.deepEqual(await page.locator('.ticks button').allInnerTexts(), ['Gates GA', 'Doors DO']);
    await page.tap('.ticks button:has-text("Gates")');
    await page.tap('#next');
    assert.deepEqual(await page.locator('.filters button').allInnerTexts(), ['Gates']);
    assert.match(await page.locator('#view').innerText(), /3 to buy/);
    assert.doesNotMatch(await page.locator('#view').innerText(), /Other items/);
    await buyLine(page);
    const got = async () => (await stored(page)).projects.map((pr) => pr.parts[0].got);
    assert.deepEqual(await got(), [0, 3], 'only for that project');
    await putBack(page);
    assert.deepEqual(await got(), [0, 0]);
    await page.tap('#b-shopall-');
    assert.match(await page.locator('#view').innerText(), /6×/);
    // a project's own page opens the same list, filtered by it
    await page.tap('#back');
    await openProjects(page);
    await page.tap(await nth(page, '#project-1'));
    await page.locator('[data-a=shop]').tap();
    assert.deepEqual(await page.locator('.filters button').allInnerTexts(), ['Doors']);
    await page.tap('#b-shopall-');
    assert.deepEqual(await page.locator('.filters button').allInnerTexts(), ['Project']);
  }));

test('anything can go on the shopping list, and comes last in the text to share', () =>
  phone(async (page) => {
    await newProject(page, 'Doors', [['2790', '2065', '3']]);
    await page.tap('#next');
    await page.tap('#next');
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#cart');
    const field = page.locator('[id="n-extra.text"]');
    assert.ok(await page.locator('#mic').isVisible());
    await field.fill('Sandpaper, 120 <b>');
    assert.ok(!(await page.locator('#mic').isVisible()));
    await page.tap('#addextra');
    await field.fill('Coffee');
    await field.press('Enter');
    assert.equal(await field.evaluate((e) => e === document.activeElement && e.value), '', 'ready for the next one');
    const names = () => page.locator('.rows b.name').allInnerTexts();
    assert.deepEqual(await names(), ['Coffee', 'Sandpaper, 120 <b>']);
    assert.ok(await page.locator('.others').isVisible(), 'in sight while typing');
    await field.fill('coffee');
    await field.press('Enter');
    assert.ok(await page.locator('.err', { hasText: 'already on the list' }).isVisible());
    assert.equal((await names()).length, 2);
    await field.fill('');
    await field.evaluate((e) => e.blur());
    await page.evaluate(() => {
      navigator.share = undefined;
      navigator.clipboard.writeText = async (t) => (window.copied = t);
    });
    await page.tap('#listopts');
    await page.tap('#a-sharelist');
    await page.waitForSelector('#a-sharelist:has-text("Copied")');
    await page.keyboard.press('Escape');
    assert.match(await page.evaluate(() => window.copied), /^MDF[^]*mm\n\nCoffee\nSandpaper, 120 <b>$/);
    const before = (await stored(page)).stock;
    const coffee = `li:has(> ${await nth(page, '#extra-2')}) > [data-a=linemenu]`,
      ticked = () => page.locator('.ticked b').allInnerTexts();
    await buyLine(page, coffee);
    assert.deepEqual(await ticked(), ['Coffee']);
    await putBack(page);
    assert.deepEqual(await ticked(), []);
    await buyLine(page, coffee);
    assert.equal((await names()).length, 2, 'struck through, but still there');
    assert.deepEqual((await stored(page)).stock, before);
    await page.tap('#back');
    assert.equal(await page.locator('#cart i').innerText(), '4');
    await page.reload();
    await page.waitForSelector('#cart');
    await page.tap('#cart');
    assert.deepEqual(await ticked(), ['Coffee']);
    // needed once more
    await field.fill('coffee');
    await field.press('Enter');
    assert.deepEqual(await ticked(), []);
    await buyLine(page, `li:has(> ${await nth(page, '#extra-2')}) > [data-a=linemenu]`);
    await page.clock.install({ time: Date.now() + 25 * 60 * 60 * 1000 });
    await page.tap('#back');
    await page.tap('#cart');
    assert.deepEqual(await names(), ['Sandpaper, 120 <b>']);
    assert.equal((await stored(page)).extras.length, 1);
  }));

test('how many to buy can be changed for each line, for each project behind it, and all of it can be emptied', () =>
  phone(async (page) => {
    for (const name of ['Doors', 'Gates']) {
      await newProject(page, name, [['1200', '400', '3']]);
      await page.tap('#next');
      await page.tap('#next');
      await page.tap('#back');
      await page.tap('#back');
    }
    // all of it to buy, whatever the samples have in stock
    await setState(page, `(s) => s.projects.forEach((pr) => { pr.plan = []; pr.parts[0].buy = 3; })`);
    const parts = async () => (await stored(page)).projects.map((pr) => pr.parts.map((x) => [x.l, x.q, x.buy]));
    assert.deepEqual(await parts(), [[[1200, 3, 3]], [[1200, 3, 3]]]);
    await page.tap('#cart');
    await page.tap(LINE);
    assert.equal(await page.locator('.linecounts .howmany').count(), 2);
    const price = () => page.locator('#line-price').innerText(),
      was = await price();
    await page.tap('#line-more-0');
    await page.tap('#line-more-0');
    assert.deepEqual((await parts()).flat().sort(), [[1200, 3, 3], [1200, 5, 5]]); // prettier-ignore
    assert.notEqual(await price(), was);
    await page.tap('#line-less-0');
    await page.tap('#line-less-0');
    await page.tap('#line-less-0');
    assert.deepEqual((await parts()).flat().sort(), [[1200, 3, 2], [1200, 3, 3]], 'it still needs as many as before'); // prettier-ignore
    await page.keyboard.press('Escape');
    await page.tap('#undoit');
    assert.deepEqual(await parts(), [[[1200, 3, 3]], [[1200, 3, 3]]], 'all of it at once');
    // more full sheets than the parts need
    await page.tap('.group .more[id^=how]');
    await page.tap('#as-full');
    await page.tap(LINE);
    await page.locator('.linecounts .howmany:last-child button').last().tap();
    await page.locator('.linecounts .howmany:last-child button').last().tap();
    assert.equal((await parts()).length, 3);
    assert.deepEqual((await parts())[2].map((x) => x.slice(1)), [[2, 2]]); // prettier-ignore
    await page.keyboard.press('Escape');
    assert.match(await page.locator('.rows .count').innerText(), /3×/);
    // off the list is not the same as bought
    await page.tap(LINE);
    await page.tap('#l-lineoff');
    assert.match(await page.locator('#view').innerText(), /Nothing left to buy/);
    assert.deepEqual((await stored(page)).projects.slice(0, 2).map((pr) => pr.parts[0].got), [0, 0]); // prettier-ignore
    await page.tap('#undoit');
    await page.tap('#listopts');
    await page.tap('#a-emptylist');
    assert.match(await page.locator('#view').innerText(), /Nothing left to buy/);
    await page.tap('#undoit');
    await page.tap('#listopts');
    await page.tap('#a-allbought');
    assert.deepEqual((await stored(page)).projects.slice(0, 2).map((pr) => pr.parts[0].got), [3, 3]); // prettier-ignore
    assert.equal(await page.locator('.ticked').count(), 1);
  }));

test('a tap on the shopping list leads back to where it came from, or changes it', () =>
  phone(async (page) => {
    await newProject(page, 'Doors', [['2790', '2065', '3']]);
    await page.tap('#next');
    await page.tap('#next');
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#cart');
    await page.tap('[data-a=openline]');
    assert.equal((await stored(page)).v, 'project');
    assert.match(await page.locator('#view').innerText(), /Doors/);
    await page.tap('#back');
    assert.equal(await title(page), 'Shopping list');
    // only words: they can be changed or removed
    const field = page.locator('[id="n-extra.text"]'),
      names = () => page.locator('.rows b.name').allInnerTexts();
    await field.fill('Cofee');
    await field.press('Enter');
    await field.evaluate((e) => e.blur());
    await page.waitForSelector('#phone:not(.typing)');
    await page.tap('[data-a=edititem]');
    await page.fill('[id="n-part.text"]', 'Coffee');
    await page.locator('[id="n-part.text"]').press('Enter');
    assert.deepEqual(await names(), ['Coffee']);
    await page.tap('[data-a=edititem]');
    await page.tap('[data-a=dropitem]');
    assert.deepEqual(await names(), []);
    await page.tap('#undoit');
    assert.deepEqual(await names(), ['Coffee']);
    // a size whose piece is gone
    await setState(
      page,
      `(s) => {
      s.projects.push({ ...s.projects[0], id: 77, name: 'No project', loose: 1, plan: [], parts: [{ id: 78, name: '', m: 'MDF', t: 19, l: 900, w: 400, q: 2, buy: 2, cut: 0, got: 0, src: 999999 }] });
    }`,
    );
    await page.locator('[data-a=openline]:has-text("900")').tap();
    assert.equal((await stored(page)).v, 'shopsize');
    await page.fill('[id="n-part.n"]', '5');
    await page.locator('[id="n-part.n"]').blur();
    await page.tap('#next');
    assert.equal(await title(page), 'Shopping list');
    const loose = async () =>
      (await stored(page)).projects
        .filter((pr) => pr.loose)
        .flatMap((pr) => pr.parts)
        .map((x) => [x.l, x.w, x.buy]);
    assert.deepEqual(await loose(), [[900, 400, 5]]);
    await page.locator('[data-a=openline]:has-text("900")').tap();
    await page.tap('[data-a=droploose]');
    assert.deepEqual(await loose(), []);
    await page.tap('#undoit');
    assert.deepEqual(await loose(), [[900, 400, 5]]);
  }));

test('the shopping list has a rough total from the price list, and an own price changes it', () =>
  phone(async (page) => {
    await newProject(page, 'Doors', [['2700', '2000', '3']]);
    await page.tap('#next');
    await page.tap('#next');
    await page.locator('.entry[data-a=shop]').tap();
    const n = (await stored(page)).projects[0].parts[0].buy,
      euros = (n) => String(Math.ceil(n - 1e-9)).replace(/\B(?=(\d{3})+$)/g, '.'),
      about = (euro) => new RegExp(`About €${euros(euro)}\\s`),
      total = () => page.locator('.total').innerText();
    assert.match(await total(), about(n * (5.4 * LIST_PRICES.MDF[19].cut[0] + 4.7)));
    // broken down: wood, cutting, and what of it is VAT
    const cuts = Math.ceil(n * 4.7 - 1e-9),
      all = n * (5.4 * LIST_PRICES.MDF[19].cut[0] + 4.7);
    assert.match(await total(), new RegExp(`Wood, ${+(n * 5.4).toFixed(1)} m²\\s+€${euros(Math.ceil(all - 1e-9) - cuts)}\\s+Saw cuts, about ${cuts} m\\s+€${cuts}\\s+Total`)); // prettier-ignore
    assert.match(await total(), new RegExp(`Including 19% VAT, €${euros(all / 1.19)} without\\s+Not included: delivery`)); // prettier-ignore
    await page.screenshot({ path: process.env.SHOT || '/dev/null', type: 'png' });
    await page.tap('.group .more[id^=how]');
    await page.tap('#s-price');
    await page.locator('[id="m2-19|cut"]').fill('10');
    await page.locator('[id="m2-19|cut"]').press('Enter');
    await page.tap('#back');
    assert.match(await total(), about(n * (5.4 * 10 + 4.7)));
  }));

// made up on the spot: no real receipt belongs in this repository
const madeUpReceipt = async (page, width = 1500, height = 3000) =>
  Buffer.from(
    await page.evaluate(
      ([w, h]) => {
        const c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
          x = c.getContext('2d');
        x.fillStyle = '#fff';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#222';
        x.font = '60px sans-serif';
        for (let y = 200; y < h; y += 120) x.fillText('Sample shop, item 12.50', 100, y);
        return c.toDataURL('image/jpeg').split(',')[1];
      },
      [width, height],
    ),
    'base64',
  );
const madeUpPdf = { name: 'Invoice <b>7.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF') };
const openReceiptList = async (page) => {
  await page.tap('#opts');
  await page.tap('#o-receipts');
  await page.waitForSelector('#receiptcamera', { state: 'attached' });
};
const receiptShown = (page, where) =>
  page.waitForFunction((w) => document.querySelector(w)?.naturalWidth > 0, `${where} img`);

test('receipts: photo and PDF are kept, open full screen, and can be removed with Undo', () =>
  phone(async (page) => {
    await openReceiptList(page);
    assert.match(await page.locator('#view').innerText(), /No receipts yet/);
    const photo = await madeUpReceipt(page, 2000, 4000);
    await page.setInputFiles('#receiptcamera', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: photo });
    await receiptShown(page, '.receipts');
    await page.setInputFiles('#receiptfile', [
      madeUpPdf,
      { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('nothing') },
    ]);
    await page.waitForSelector('.err');
    assert.match(await page.locator('.err').innerText(), /picture or a PDF/);
    assert.equal(await page.locator('.receipts button').count(), 2);
    assert.match(await page.locator('.receipts button').first().innerText(), /PDF\s+Invoice <b>7\.pdf/);
    await page.reload();
    await page.waitForSelector('.receipts');
    await receiptShown(page, '.receipts button:last-child');
    await page.locator('.receipts button').last().tap();
    await receiptShown(page, '.paper');
    assert.equal(await page.locator('.paper img').evaluate((i) => i.naturalHeight), 2400);
    await page.tap('.paper');
    const paper = page.locator('.sheetview img');
    await page.waitForFunction(() => document.querySelector('.sheetview img').offsetWidth > 0);
    const fitted = await paper.evaluate((i) => i.offsetWidth);
    assert.ok(await paper.evaluate((i) => i.offsetHeight <= i.parentElement.clientHeight));
    await paper.tap();
    assert.ok((await paper.evaluate((i) => i.offsetWidth)) > fitted * 2);
    assert.ok((await page.locator('.sheetview').evaluate((b) => b.scrollTop)) > 0);
    await paper.tap({ position: { x: 300, y: 700 } });
    assert.equal(await paper.evaluate((i) => i.offsetWidth), fitted);
    await page.tap('#shut');
    await page.tap('#b-binreceipt-');
    assert.equal(await page.locator('.receipts button').count(), 1);
    await page.tap('#undoit');
    await receiptShown(page, '.receipts button:last-child');
    await page.locator('.receipts button').last().tap();
    await page.tap('#b-binreceipt-');
    // the file itself goes once Undo is over
    await page.tap('#back');
    await page.tap('#b-start-stock');
    await page.waitForFunction(
      () =>
        new Promise((ok) => {
          const q = indexedDB.open('sheet-stock-receipts');
          q.onsuccess = () => {
            const n = q.result.transaction('files').objectStore('files').count();
            n.onsuccess = () => {
              q.result.close();
              ok(n.result === 1);
            };
          };
        }),
    );
  }));

test('receipts: a new one ends an older Undo, which would have taken it away', () =>
  phone(async (page) => {
    await openReceiptList(page);
    await page.setInputFiles('#receiptfile', madeUpPdf);
    await page.waitForSelector('.pdf');
    await page.tap('.receipts button');
    await page.tap('#b-binreceipt-');
    await page.waitForSelector('#undoit');
    await page.setInputFiles('#receiptfile', { ...madeUpPdf, name: 'second.pdf' });
    await page.waitForSelector('.pdf');
    assert.equal(await page.locator('#undoit').count(), 0);
    assert.equal((await stored(page)).receipts.length, 1);
  }));

test('receipts are in the backup, come back on another phone, and count as not backed up', async () => {
  let text;
  await phone(async (page) => {
    await openReceiptList(page);
    for (let i = 0; i < 4; i++) {
      await page.setInputFiles('#receiptfile', { ...madeUpPdf, name: `${i}.pdf` });
      await page.waitForFunction((n) => document.querySelectorAll('.pdf').length === n, i + 1);
    }
    const buffer = await madeUpReceipt(page);
    await page.setInputFiles('#receiptcamera', { name: 'x.jpg', mimeType: 'image/jpeg', buffer });
    await receiptShown(page, '.receipts');
    await page.tap('#back');
    await page.tap('#opts.due');
    await page.tap('#o-settings');
    assert.equal(await page.locator('#s-files small').innerText(), '5 receipts not backed up');
    await page.tap('#s-files');
    await page.evaluate(() => (navigator.canShare = undefined));
    const download = page.waitForEvent('download');
    await page.tap('#b-backup-');
    text = readFileSync(await (await download).path(), 'utf8');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sheet-stock')).backedAt);
    await page.tap('#back');
    assert.equal(await page.locator('#opts.due').count(), 0);
  });
  const saved = JSON.parse(text);
  assert.equal(Object.keys(saved.files).length, 5);
  await phone(async (page) => {
    await openReceiptList(page);
    await page.setInputFiles('#receiptfile', madeUpPdf);
    await page.waitForSelector('.pdf');
    await page.tap('#back');
    await openFiles(page);
    saved.receipts.push({ id: 'rhostile0001', on: 5, name: 'x' }, { id: '"><i>', on: 5 });
    saved.files.rhostile0001 = 'data:text/html;base64,PGI+';
    await give(page, saved);
    await page.waitForSelector('#b-doload-');
    assert.match(await page.locator('#view').innerText(), /Receipts now: 1, in the backup: 5/);
    await page.tap('#b-doload-');
    await page.waitForSelector('#b-start-stock');
    await openReceiptList(page);
    assert.equal(await page.locator('.receipts button').count(), 5);
    await receiptShown(page, '.receipts');
    await page.locator('.receipts button').first().tap();
    await receiptShown(page, '.paper');
    // a backup from before there were receipts
    await page.tap('#back');
    await page.tap('#back');
    await openFiles(page);
    await give(page, backup());
    await page.tap('#b-doload-');
    await page.waitForSelector('#b-start-stock');
    assert.deepEqual((await stored(page)).receipts, []);
  });
});

test('what is left of the samples goes at the first start, whatever has something own in it stays, and none come back', () =>
  phone(
    async (page) => {
      const empty = (s) => [s.stock.length, s.projects.length, s.supplies.length, s.tasks.filter((x) => x.last).length];
      assert.deepEqual(empty(await stored(page)), [0, 0, 0, 0]);
      assert.equal((await stored(page)).lastNo, 0, 'the first real piece gets number 1');
      assert.doesNotMatch(await page.locator('body').innerText(), /sample/i);
      // the same phone, had he already worked with them
      const old = oldPhone(),
        [corner, two, , three] = old.stock,
        [bed, stands, kitchen] = old.projects,
        named = (name) => old.supplies.find((x) => x.name === name),
        real = (id, more) => ({ id, m: 'MDF', t: 6, l: 3000, w: 2000, q: 1, loc: 'Workshop', note: '', photos: [], no: `M${id}`, on: 1, ...more }); // prettier-ignore
      corner.note = 'Mine'; // edited
      delete corner.s;
      Object.assign(three, { q: 5, sq: 3 }); // two of his own added to three
      delete three.s;
      old.stock.push(
        real(31),
        real(32, { off: 1, s: [''], note: '' }), // an offcut of a sample
        real(33, { off: 1, s: ['Oily'], note: 'Oily' }), // also, but with a note of its own
      );
      Object.assign(stands, { client: 'Mr Ash' });
      kitchen.plan.push({ p: 31, cuts: [], whole: 1 }); // own wood reserved for a made-up project
      old.projects.push({ ...bed, id: 9, name: 'Real shelf', let: 'RS', s: undefined, plan: [{ p: two.id, cuts: [], whole: 1 }] }); // prettier-ignore
      Object.assign(named('White paint'), { q: 7, ed: Date.now() }); // counted: still the made-up one
      Object.assign(named('Oak stain'), { eans: ['4003530158407'] }); // a real tin was scanned
      named('Grey primer').loc = 'Shed'; // as renaming the location left it
      Object.assign(named('Blue paint'), { name: 'My blue', ed: Date.now() });
      Object.assign(old.tasks[1], { was: old.tasks[1].s, last: Date.now(), done: 1 });
      await page.evaluate((s) => addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify({ ...JSON.parse(localStorage.getItem('sheet-stock')), ...s }))), old); // prettier-ignore
      for (let k = 0; k < 2; k++) {
        await page.reload();
        await page.waitForSelector('#b-start-stock');
        const s = await stored(page);
        assert.deepEqual(s.stock.map((p) => [p.id, p.q]), [[1, 1], [4, 2], [31, 1], [33, 1]]); // prettier-ignore
        assert.deepEqual(s.projects.map((pr) => pr.name), ['Exhibition stands', 'Oak kitchen cupboard', 'Real shelf']); // prettier-ignore
        assert.deepEqual(s.supplies.map((x) => x.name), ['Oak stain', 'My blue']); // prettier-ignore
        assert.deepEqual([s.projects[2].parts.length, s.projects[2].plan], [4, []]);
        assert.ok(s.lastNo >= 15, 'numbers go on where they were');
        assert.deepEqual(s.tasks.filter((x) => x.last).map((x) => [x.id, x.was]), [['blades', 0]]); // prettier-ignore
        assert.ok([...s.stock, ...s.projects, ...s.supplies, ...s.tasks].every((x) => !('s' in x || 'sq' in x)));
        assert.match(s.news, /gone for good.*\(M2\) for Real shelf\.$/);
      }
    },
    { has: 'samples' },
  ));

test('a project that is done can still be picked, and is in progress again', () =>
  phone(async (page) => {
    await newProject(page, 'Bed', []);
    await setStatus(page, 'done');
    await page.tap('#back');
    await page.tap('#back');
    const p = (await stored(page)).stock.find((x) => x.q === 1);
    await page.tap('#b-start-stock');
    await page.locator(`#p-${p.id}`).click();
    await page.tap('#reserve');
    const bed = page.locator('[data-a=askpick]');
    assert.match(await bed.innerText(), /Bed\s+Goes back to in progress/);
    await bed.tap();
    await page.tap('#askgo');
    const [pr] = (await stored(page)).projects;
    assert.deepEqual([pr.done, pr.on, pr.plan.length], [0, 1, 1]);
    assert.match(await page.locator('#undo').innerText(), /in progress again/);
  }));

test('reserved cuts: labelled, marked as cut, changed, moved and released one by one or several at once', () =>
  phone(async (page) => {
    await openFiles(page);
    await give(
      page,
      backup({
        mats: [{ n: 'MDF', t: [19], full: [] }],
        stock: [
          { m: 'MDF', t: 19, l: 2000, w: 1000, q: 1, loc: 'Workshop', photos: [] },
          { m: 'MDF', t: 19, l: 1500, w: 600, q: 1, loc: 'Workshop', photos: [] },
        ],
      }),
    );
    await page.tap('#b-doload-');
    await page.waitForSelector('#b-start-stock');
    await newProject(page, 'Bar', []);
    await page.tap('#back');
    await page.tap('#back');
    await newProject(page, 'Murphy bed', [['600', '400', '3'], ['1400', '500', '1'], ['1900', '300', '1']]); // prettier-ignore
    await page.tap('#next');
    await page.tap('#next');
    const view = () => page.locator('#view').innerText(),
      cuts = async () => (await stored(page)).projects.map((pr) => pr.plan.flatMap((s) => s.cuts.map((c) => pr.let + c[5])).sort().join(' ')); // prettier-ignore
    assert.deepEqual(await cuts(), ['', 'MB1 MB2 MB3 MB4 MB5']);
    await page.tap('#back');
    await page.tap('#back');
    // the page of the piece lists them, and a tap on the grey area opens the same options
    await page.tap('#b-start-stock');
    await onlyStatus(page, 'reserved');
    await page.tap('#tickoff');
    assert.equal(await page.locator('.tick').count(), 5);
    assert.equal(
      await page.locator('.grouphead h2').innerText(),
      'Murphy bed',
      'the letters are on the labels of its cuts',
    );
    // the same text as in the other view
    const looks = () =>
      page.evaluate(() =>
        ['b', '.what', '.cells > span:not(.what)', '.fact', '.plate'].map((x) => {
          const { fontSize, fontWeight, color } = getComputedStyle(document.querySelector(`.rows .piece ${x}`));
          return [x, fontSize, fontWeight, color].join();
        }),
      );
    const reservedLooks = await looks();
    // only the box picks, a tap on the rest opens the piece, and back leads to the same ticks
    await page.locator('.tick').first().tap();
    assert.equal(await page.locator('.tick[aria-checked=true]').count(), 1);
    await page.locator('.rows .piece.line').first().tap();
    await page.waitForSelector('#view canvas[data-big]');
    await page.tap('#back');
    assert.equal(await page.locator('.tick[aria-checked=true]').count(), 1);
    await page.tap('#back');
    assert.deepEqual(await looks(), reservedLooks);
    // the drawing is wide, and the three dots are in the corner above it
    const row = page.locator('.rows li:has(> .more)').first(),
      [whole, dots, mini] = await Promise.all([row, row.locator('.more'), row.locator('canvas')].map((x) => x.boundingBox())); // prettier-ignore
    assert.ok(mini.width >= 110 && mini.height >= 65);
    assert.ok(dots.width >= 48 && dots.height >= 48 && dots.y - whole.y < 3);
    const { stock } = await stored(page),
      big = stock.find((p) => p.l === 2000);
    await page.locator(`#p-${big.id}`).tap();
    await page.waitForTimeout(1700);
    const onBig = await page.locator('.line').count();
    assert.ok(onBig >= 2);
    assert.equal(await page.locator('.whose').count(), 1, 'the project is named once');
    assert.equal(await page.locator('.whose .mark').count(), 0, 'its letters are on the labels of the cuts already');
    const box = await page.locator('#view canvas[data-big]').boundingBox();
    let hit = 0;
    for (let i = 3; i < 8 && !hit; i++) {
      await page.touchscreen.tap(box.x + (box.width * i) / 10, box.y + box.height / 2);
      hit = await page.locator('#x-dropline').count();
      if (!hit && (await page.locator('#full[open]').count())) await page.tap('#shut');
    }
    assert.ok(hit, 'a grey area was hit');
    assert.match(await page.locator('#sheet').innerText(), /MB\d[\s\S]+For Murphy bed/);
    const before = await stored(page);
    await page.tap('#x-dropline');
    assert.match(await page.locator('#undo').innerText(), /Reservation MB\d removed/);
    let s = await stored(page);
    assert.equal(
      s.projects[1].parts.reduce((n, x) => n + x.q, 0),
      4,
      'nobody asks for that part again',
    );
    assert.equal((await cuts())[1].split(' ').length, 4);
    await page.tap('#undoit');
    assert.deepEqual((await stored(page)).projects, before.projects);
    // for another project, and another size
    await page.locator('.line').first().tap();
    await page.tap('#x-moveline');
    assert.equal(await page.locator('[data-a=askpick]').count(), 1, 'not the project it is reserved for');
    await page.locator('[data-a=askpick]').tap();
    await page.tap('#askgo');
    assert.equal((await cuts())[0], 'BA1');
    await page.locator('.line', { hasText: 'BA1' }).tap();
    await page.tap('#x-recut');
    await page.fill('[id="n-recut.l"]', '3000');
    await page.tap('#next');
    assert.match(await page.locator('.err').innerText(), /only 2000/);
    await page.fill('[id="n-recut.l"]', '350');
    await page.fill('[id="n-recut.w"]', '200');
    await page.tap('#next');
    s = await stored(page);
    assert.deepEqual(s.projects[0].parts.map((x) => [x.l, x.w, x.q]), [[350, 200, 1]]); // prettier-ignore
    // "I used it" asks which, and the offcut is calculated
    await page.tap('#use');
    assert.match(await question(page), /Which did you cut/);
    assert.equal(await page.locator('#askgo').isDisabled(), true);
    await page.locator('#sheet .boxed', { hasText: 'Bar' }).tap();
    await page.tap('#askgo');
    await page.tap('#b-suggested-0');
    await page.tap('#next');
    await page.tap('#next');
    assert.doesNotMatch(await view(), /Still reserved/);
    await page.tap('#b-finish-');
    s = await stored(page);
    assert.deepEqual([s.projects[0].parts[0].cut, s.projects[0].plan], [1, []]);
    assert.equal((await cuts())[1].split(' ').length, 4);
    // all the others at once
    await page.tap('#tickoff');
    const start = await stored(page);
    await page.locator('[data-a=pickall]').tap();
    await page.tap('#next');
    assert.match(await title(page), /What is left/);
    await page.tap('#undoit');
    assert.deepEqual((await stored(page)).projects, start.projects);
    await page.locator('[data-a=pickall]').tap();
    await page.tap('#next');
    const kept = await page.locator('.rows .boxed').count();
    await page.locator('.rows .boxed').first().tap();
    await page.tap('#next');
    if (kept > 1) {
      assert.match(await title(page), /Write these/);
      await page.tap('#next');
    }
    s = await stored(page);
    assert.equal(s.stock.length, kept - 1);
    assert.equal(
      s.projects[1].parts.reduce((n, x) => n + x.cut, 0),
      4,
    );
    assert.equal(await page.locator('#tickoff').count(), 0, 'nothing is reserved any more');
    // the letters
    await page.tap('#back');
    await openProjects(page);
    await page.tap(await nth(page, '#project-2'));
    await page.tap('#b-editproject-');
    const letters = page.locator('[id="n-np.let"]');
    for (const x of ['ba', 'm']) {
      await letters.fill(x);
      await page.tap('#next');
      assert.equal(await page.locator('.err').count(), 1);
    }
    await letters.fill('bed');
    await page.tap('#next');
    assert.equal((await stored(page)).projects[1].let, 'BE');
  }));

test('projects to pick from never change places: a tap moves only the tick, and the last one is ticked and in view', () =>
  phone(async (page) => {
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('sheet-stock')),
        project = (i) => ({ id: 9000 + i, name: `Shelf ${i}`, date: '2026-12-01', parts: [], plan: [], skip: [] });
      s.projects = Array.from({ length: 12 }, (_, i) => project(i + 1));
      s.work = 9001; // the oldest, so it stands last
      addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
    });
    await page.reload();
    await page.waitForSelector('#b-start-stock');
    const names = () => page.locator('[data-a=askpick]').allInnerTexts(),
      ticked = page.locator('[data-a=askpick][aria-checked=true]'),
      inView = () =>
        ticked.evaluate((x) => {
          const [a, b] = [x, x.closest('.choices')].map((e) => e.getBoundingClientRect());
          return a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
        });
    await page.tap('#b-start-stock');
    await page.locator('.rows [data-a=open]').first().tap();
    for (const [button, none] of [
      ['#reserve', 0],
      ['#use', 1],
    ]) {
      await page.tap(button);
      const before = await names();
      assert.equal(before.length, 12 + none);
      assert.equal(await ticked.innerText(), before.at(-1), 'the last one used, where it stands');
      assert.ok(await inView());
      for (const i of [8, 5, 10]) {
        await page.locator('[data-a=askpick]').nth(i).tap();
        assert.deepEqual(await names(), before);
        assert.equal(await ticked.innerText(), before[i]);
        assert.ok(await inView());
      }
      await page.keyboard.press('Escape');
      await page.waitForSelector('#sheet:not([open])', { state: 'attached' });
    }
  }));

test('a piece reserved as a whole shows the letters of the project once, beside its name', () =>
  phone(
    async (page) => {
      const { stock, projects } = await stored(page),
        one = stock.find((p) => p.q === 1 && !projects.some((pr) => pr.plan.some((x) => x.p === p.id)));
      await page.tap('#b-start-stock');
      await page.locator(`#p-${one.id}`).tap();
      await page.tap('#reserve');
      await page.locator('[data-a=askpick]').first().tap();
      await page.tap('#askgo');
      await page.waitForSelector('.whose');
      assert.equal(await page.locator('.whose .mark').count(), 1);
      assert.equal(await page.locator('.line .mark').count(), 0);
    },
    { has: 'all' },
  ));

test('a piece is the same item in every list: number and size first, a tap opens it, the dots everywhere but where a box asks', () =>
  phone(async (page) => {
    const { stock } = await stored(page),
      id = async () => (await stored(page)).id,
      // number and size are on one line, and nothing covers the size
      heads = () =>
        page.locator('.rows .piece:has(> .pic)').evaluateAll((all) =>
          all.map((x) => {
            const [plate, size, pic] = ['.plate', 'b', 'canvas'].map((q) => x.querySelector(q)?.getBoundingClientRect());
            return Math.abs((plate.top + plate.bottom) / 2 - (size.top + size.bottom) / 2) < 5 && plate.right < size.left && pic.top > size.top + 9;
          }),
        ); // prettier-ignore
    await page.tap('#b-start-stock');
    assert.ok((await heads()).every(Boolean));
    // back in the list, it is where it was left
    const last = page.locator('.rows .piece').last();
    await last.scrollIntoViewIfNeeded();
    const top = await page.evaluate(() => document.querySelector('#view').scrollTop);
    assert.ok(top > 100);
    await last.tap();
    await page.tap('#back');
    assert.equal(await page.evaluate(() => document.querySelector('#view').scrollTop), top);
    // similar pieces have the same menu, and it is about them
    await page.locator('.rows .piece').first().tap();
    const first = await id(),
      alike = page.locator('.alike .piece').first(),
      other = +(await alike.getAttribute('data-v'));
    assert.ok((await heads()).every(Boolean));
    await page.locator('.alike .more').first().tap();
    await page.tap('#c-quickedit');
    assert.equal(await title(page), 'Edit piece');
    await page.tap('#next');
    assert.equal(await id(), other);
    await page.tap('#back');
    assert.equal(await id(), first);
    await page.tap('#back');
    await page.tap('#back');
    // the box reserves, the rest opens
    await newProject(page, 'Bed', []);
    await page.tap('#b-fromstock-');
    assert.equal(await page.locator('.more').count(), 0);
    assert.equal(await page.locator('.rows canvas').count(), stock.length);
    const one = stock.find((p) => p.q === 1);
    await page.tap(`#hold-${one.id}`);
    await page.locator(`#p-${one.id}`).tap();
    assert.equal(await id(), one.id);
    await page.tap('#back');
    assert.equal(await page.getAttribute(`#hold-${one.id}`, 'aria-checked'), 'true');
  }));

test('the page of a piece: no main button from My stock, and the menu at the top edits and uses it', () =>
  phone(async (page) => {
    await setState(page, (s) => s.stock.forEach((p) => (p.on = Date.now() - 5 * 864e5)));
    const { stock } = await stored(page);
    await page.tap('#b-start-stock');
    await page.locator(`#p-${stock.find((p) => p.q > 2).id}`).click();
    await page.waitForSelector('#reserve');
    assert.equal(await page.locator('#use.main, #reserve.main').count(), 0);
    assert.equal(
      await page.locator('#head #pieceopts, #head #opts').count(),
      0,
      'three dots up there are the main menu',
    );
    await page.tap('#pieceopts');
    assert.equal(await page.evaluate(() => document.querySelector('#sheet').scrollTop), 0, 'its first line is in view');
    await page.tap('#c-quickedit');
    assert.equal(await title(page), 'Edit piece');
    await page.tap('#back');
    assert.equal((await stored(page)).v, 'piece');
    // the note is only read here, and changed with everything else
    const card = page.locator('.summary');
    assert.doesNotMatch(await card.innerText(), /Note|Added|Nothing entered/);
    await page.tap('#showall');
    assert.match(await card.innerText(), /Added\s+\S/);
    assert.doesNotMatch(await card.innerText(), /Nothing entered/, 'what is empty is left out');
    assert.equal(await page.locator('#view textarea').count(), 0);
    await page.tap('#b-edit-');
    await page.locator('#view textarea').fill('One corner chipped');
    await page.locator('#view textarea').blur();
    await page.waitForSelector('#phone:not(.typing) #next');
    await page.tap('#next');
    assert.match(await card.innerText(), /Note\s+One corner chipped[^]*Added/, 'still open after editing');
    await page.tap('#showall');
    assert.match(await card.innerText(), /Note\s+One corner chipped/, 'a note always shows');
    assert.doesNotMatch(await card.innerText(), /Added/);
    await page.tap('#undoit');
    await page.tap('#pieceopts');
    await page.tap('#c-quicktake');
    assert.match(await question(page), /How many did you use/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#sheet:not([open])', { state: 'attached' });
    assert.deepEqual((await stored(page)).stock, stock);
  }));

test('the switch on the page of a piece: free, reserved, used', () =>
  phone(async (page) => {
    await newProject(page, 'Bed', []);
    await page.tap('#back');
    await page.tap('#back');
    const { stock } = await stored(page),
      lit = () => page.locator('#bar .on').innerText(),
      plan = async () => (await stored(page)).projects[0].plan.length;
    await page.tap('#b-start-stock');
    await page.locator(`#p-${stock.find((p) => p.q > 2).id}`).click();
    assert.equal(await lit(), 'Free');
    await page.tap('#free'); // it is already
    assert.equal(await page.locator('#sheet[open], #undoit').count(), 0);
    // it asks for the project every time
    await page.tap('#reserve');
    assert.equal(await lit(), 'Reserved', 'the switch shows what was tapped');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#sheet:not([open])', { state: 'attached' });
    await page.waitForSelector('#free.on'); // and goes back without an answer
    await page.tap('#reserve');
    await page.goBack(); // the phone's own back button
    await page.waitForSelector('#free.on');
    assert.equal((await stored(page)).v, 'piece');
    await page.tap('#reserve');
    await page.tap('#askgo'); // the only project is ticked already
    assert.equal((await stored(page)).v, 'piece');
    assert.match(await lit(), /Reserved\s+1 of/);
    await page.tap('#reserve');
    assert.equal(await question(page), 'Reserve for which project?');
    await page.locator('[data-a=askpick]', { hasText: 'Bed' }).tap();
    await page.tap('#askgo');
    assert.equal(await plan(), 2);
    // several: it asks before all of them are gone, and Undo brings them back
    await page.tap('#free');
    await page.tap('#x-freeall');
    assert.equal(await plan(), 0);
    assert.equal(await lit(), 'Free');
    await page.tap('#undoit');
    assert.equal(await plan(), 2);
    await page.tap('#use');
    assert.equal(await question(page), 'Used for which project?');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#sheet:not([open])', { state: 'attached' });
    assert.deepEqual((await stored(page)).stock, stock);
    // a single piece: the project is on the switch, and a tap there leads to moving or removing it
    await page.tap('#back');
    await page.locator(`#p-${stock.find((p) => p.q === 1).id}`).click();
    await page.tap('#reserve');
    await page.locator('[data-a=askpick]', { hasText: 'Bed' }).tap();
    await page.tap('#askgo');
    assert.match(await lit(), /Reserved\s+for Bed/);
    await page.tap('#held');
    await page.waitForSelector('#x-moveline');
    await page.tap('#x-dropline');
    assert.equal(await lit(), 'Free');
    // used: it stays on the screen, and the switch takes it back
    await page.tap('#use');
    await page.tap('#ask-0');
    await page.tap('#askgo');
    assert.equal(await lit(), 'Used');
    assert.equal((await stored(page)).stock.length, stock.length - 1);
    await page.tap('#free');
    assert.equal(await lit(), 'Free');
    assert.deepEqual((await stored(page)).stock, stock);
    // "No project" was the last answer, so it is ticked now. Back means that nothing is left of it
    await page.tap('#use');
    assert.equal(await page.getAttribute('#ask-0', 'aria-checked'), 'true');
    await page.tap('#askgo');
    await page.tap('#back');
    assert.equal((await stored(page)).v, 'stock');
    assert.equal((await stored(page)).stock.length, stock.length - 1);
  }));

// changes what is saved, and opens the app again with it
const setState = async (page, change) => {
  await page.evaluate(`{
    const s = JSON.parse(localStorage.getItem('sheet-stock'));
    (${change})(s);
    addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
  }`);
  await page.reload();
  await page.waitForSelector('#view > *');
};
const onlyStatus = async (page, ...which) => {
  await page.tap('#b-spick-st');
  for (const x of which) await page.tap(`#k-${x}`);
  await page.tap('#next');
};

test('My stock is one list, and Status picks what is free, reserved or used', () =>
  phone(async (page) => {
    await page.tap('#b-start-stock');
    assert.equal(await page.locator('.seg').count(), 0);
    await page.tap('#back');
    await newProject(page, 'Bed', []);
    const { stock } = await stored(page),
      single = stock.find((p) => p.q === 1),
      many = stock.find((p) => p.q === 3),
      all = stock.reduce((n, p) => n + p.q, 0);
    await page.tap('#b-fromstock-');
    await page.tap(`#hold-${single.id}`);
    await page.tap(`#hold-${many.id}`);
    await page.tap('#next');
    await page.tap('#next');
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#b-start-stock');
    assert.match(await page.locator(`#p-${single.id}`).innerText(), /Reserved\s+Bed/);
    assert.match(await page.locator(`#p-${many.id}`).innerText(), /1 of 3 reserved\s+Bed/);
    await onlyStatus(page, 'free');
    assert.equal(await page.locator(`#p-${single.id}`).count(), 0);
    assert.equal(await page.locator(`#p-${many.id}`).count(), 1);
    // the number is what there is to see, and a tap says how many pieces that are
    const shown = await page.locator('.rows li').count();
    assert.equal(parseInt(await page.locator('#count').innerText()), shown);
    await page.tap('#howmany');
    assert.match(
      await page.locator('#countinfo').innerText(),
      new RegExp(`^${shown} results, ${all - 2} pieces\\s[^]*: ${stock.length} results, ${all} pieces\\.$`),
    );
    await page.tap('#howmany');
    assert.equal(await page.locator('#countinfo').count(), 0);
    await page.tap('#b-sall-');
    assert.equal(await page.locator(`#p-${single.id}`).count(), 1);
    // reserved only, with the way to the list where cuts are ticked off, and back
    await onlyStatus(page, 'reserved');
    assert.equal(await page.locator('.rows li').count(), 2);
    assert.equal(await page.locator('#count').innerText(), '2 pieces', 'one of each, so there is nothing to explain');
    await page.tap('#tickoff');
    assert.equal(await page.locator('.tick').count(), 2);
    await page.tap('#back');
    assert.equal(await page.locator('#b-spick-st').innerText(), 'Reserved');
    // what was used stands in a part of its own, only to read, and the other filters count there too
    await setState(page, (s) => {
      s.uses = [
        { on: Date.parse('2026-12-28T12:00'), m: 'MDF', t: 19, l: 900, w: 400, q: 2, no: 'M77', pr: s.projects[0].id },
        { on: Date.parse('2026-12-29T12:00'), m: 'Plywood', t: 9, l: 500, w: 300, q: 1 },
      ];
    });
    assert.equal(await page.locator('#usedup').count(), 0, 'off unless picked');
    await onlyStatus(page, 'reserved', 'used');
    assert.equal(await page.locator('#tickoff').count(), 0);
    assert.equal(await page.locator('#view .rows button').count(), 0);
    const gone = await page.locator('#usedup li').allInnerTexts();
    assert.match(gone[0], /500 × 300[^]*Plywood, 9\smm[^]*Used 29 December 2026/);
    assert.match(gone[1], /M77\s+900 × 400[^]*For Bed[^]*2×/);
    await setState(page, (s) => {
      s.sf.m = ['MDF'];
    });
    assert.equal(await page.locator('#usedup li').count(), 1);
  }));

const lookAt = async (page, kind) => {
  await page.locator(`#wheel [data-v=${kind}]:visible`).first().click();
  await page.waitForFunction((k) => {
    const b = document.querySelector('#wheel .on'),
      { left, width } = b.getBoundingClientRect();
    return b.dataset.v === k && Math.abs(left + width / 2 - innerWidth / 2) < 1;
  }, kind);
};
const closeKeyboard = async (page) => {
  await page.evaluate(() => document.activeElement.blur());
  await page.waitForSelector('#phone:not(.typing)');
};
// through the questions up to "Check and save"
const newSupply = async (page, { kind, name, size, thick, what = '', type = '', ral, loc = '', similar }) => {
  const typed = async (k, text) => {
    await page.fill(`[id="n-sup.${k}"]`, text);
    await page.locator(`[id="n-sup.${k}"]`).blur();
    await page.waitForSelector('#phone:not(.typing)');
  };
  await page.tap((await page.locator('#addhere').count()) ? '#addhere' : '#b-startsupply-');
  if (kind) await page.tap(kind === 'box' ? '#b-kind-screws' : '#b-kind-hinges');
  if (kind === 'box') {
    if (size !== undefined) await typed('len', size);
    if (thick !== undefined) await typed('d', thick);
    await page.tap('#next');
    if (!(await page.locator('.err').count())) await page.tap('#next'); // head and drive
  } else if (!kind) {
    await page.tap(`#b-painttype-${what}`);
    await typed('amt', size);
    await page.tap('#next');
    if (await page.locator('.err').count()) return;
    if (ral) await typed('ral', ral);
    else await closeKeyboard(page);
    await page.tap(ral ? '#next' : '#b-noral-');
    if (!ral) {
      await closeKeyboard(page);
      await page.tap('#b-nocolour-');
    }
    if (type) await page.tap(`#b-base-${type}`);
    await page.tap('#next');
  }
  if (await page.locator('.err').count()) return;
  // single pieces have nothing else to go by, so their name comes before the place
  const place = () => page.tap(loc ? `#b-supplyloc-${loc}` : '#b-supplyloc-');
  if (kind !== 'piece') await place();
  if (name !== undefined) await typed('name', name);
  await page.tap('#next');
  if (similar) await page.tap('#b-nottwin-');
  if (kind === 'piece') await place();
};
const supply = async (page, name) => (await stored(page)).supplies.find((s) => s.name === name);

test('the pills on the home screen switch to hardware and paint, and the row stays where it is', () =>
  phone(async (page) => {
    const top = () => page.locator('#wheel').evaluate((b) => b.getBoundingClientRect().top),
      before = await top();
    assert.match(await page.locator('#wheel .on').innerText(), /Sheet wood/);
    for (const kind of ['hardware', 'paint']) {
      await lookAt(page, kind);
      assert.equal(await page.locator('#b-start-find').count(), 0);
      assert.equal(await top(), before);
    }
    await page.tap('#b-start-supplies');
    await page.tap('#back');
    assert.match(await page.locator('#wheel .on').innerText(), /Paint/);
    await page.reload();
    await page.waitForSelector('#b-start-find');
    assert.match(await page.locator('#wheel .on').innerText(), /Sheet wood/, 'opened again it starts on wood');
  }));

// on the page of hardware or paint: what is behind its three dots
const onPage = async (page, what) => {
  await page.tap('#pieceopts');
  await page.waitForSelector('#sheet #less');
  await page.tap('#sheet ' + what);
};
const closeOptions = (page) => page.evaluate(() => document.querySelector('#sheet [data-a=shutsheet]').click());

test('hinges by the piece, paint by the bucket: open one, empty it, buy more from the shopping list', () =>
  phone(async (page) => {
    await lookAt(page, 'hardware');
    await newSupply(page, { kind: 'piece', name: 'Hinge <b>', loc: 'Workshop' });
    assert.match(await page.locator('#where').innerText(), /Add hardware\s+Step 4 of 4/);
    await page.setInputFiles('#camera', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: await madeUpReceipt(page) });
    await page.waitForSelector('.pics img');
    await page.tap('#next');
    assert.equal(await page.locator('.supply img').count(), 1);
    // the row is only to read: how many there are is changed in its options, which stay open for it
    assert.equal(
      await page
        .locator('.supply')
        .innerText()
        .then((t) => /1 piece/.test(t)),
      true,
    );
    assert.equal(await page.locator('#view .num, #view .quiet, #b-shop-0').count(), 0);
    await page.tap(await nth(page, '#more-1'));
    await page.tap('#plus');
    assert.equal((await supply(page, 'Hinge <b>')).q, 2);
    assert.equal(await page.locator('#sheet output').innerText(), '2');
    assert.equal(await page.locator('#u-openone').count(), 0, 'single pieces are never opened');
    await closeOptions(page);
    assert.match(await page.locator('.supply').innerText(), /2 pieces/);
    await page.tap('#back');
    await lookAt(page, 'paint');
    await page.tap('#b-startsupply-');
    assert.match(await page.locator('#where').innerText(), /Add paint\s+Step 1 of 7/);
    await page.tap('#b-painttype-');
    await page.fill('[id="n-sup.amt"]', '');
    await closeKeyboard(page);
    await page.tap('#next');
    assert.match(await page.locator('.err').innerText(), /size first/);
    await page.fill('[id="n-sup.amt"]', '2,5');
    assert.equal(await page.locator('.limit:not([hidden])').count(), 0, 'litres are not rounded');
    await page.locator('[id="n-sup.amt"]').blur();
    await page.waitForSelector('#phone:not(.typing)');
    await page.tap('#next');
    await closeKeyboard(page);
    await page.tap('#b-noral-');
    await closeKeyboard(page);
    await page.tap('#b-nocolour-');
    await page.tap('#b-base-water');
    await page.tap('#next');
    // one step back and on again keeps the answers
    await page.tap('#back');
    assert.equal(await page.locator('#b-base-water').getAttribute('aria-pressed'), 'true');
    await page.tap('#next');
    // an answer on top of the question can be changed, and leads back here
    await page.tap('#j-u_size');
    await page.fill('[id="n-sup.amt"]', '3');
    await page.locator('[id="n-sup.amt"]').blur();
    await page.waitForSelector('#phone:not(.typing)');
    await page.tap('#back');
    assert.match(await page.locator('.chosen').innerText(), /2\.5 litres/);
    await page.tap('#b-supplylocnew-');
    await page.fill('[id="n-sup.newloc"]', 'Attic');
    await page.locator('[id="n-sup.newloc"]').press('Enter');
    // the name comes last, below everything that is known
    assert.match(await page.locator('.chosen').innerText(), /Bucket, 2\.5 litres\s*Water-based\s*Attic/);
    await page.tap('#next');
    assert.match(await page.locator('.err').innerText(), /name first/);
    await page.fill('[id="n-sup.name"]', 'White');
    await page.locator('[id="n-sup.name"]').press('Enter');
    // a line of the summary leads to its question; back leaves it as it was
    await page.tap('#r-u_base');
    await page.tap('#back');
    assert.match(await page.locator('.check').innerText(), /White[^]*2\.5 litres[^]*Water-based[^]*Attic/);
    await page.tap('#r-u_base');
    await page.tap('#b-base-solvent');
    await page.tap('#next');
    assert.match(await page.locator('.check').innerText(), /Solvent-based/);
    await page.tap('#next');
    assert.equal(await page.locator('.supply').count(), 1, 'the hinge is not among the paint');
    assert.match(await page.locator('.supply').innerText(), /2\.5 litres\s+Solvent-based\s+Attic/);
    assert.equal((await stored(page)).locs.includes('Attic'), true);
    // a tap opens its page, and what is done there is done
    await page.tap(await nth(page, '#supply-2'));
    assert.match(await page.locator('.summary').innerText(), /White[^]*2\.5 litres[^]*1 bucket/);
    assert.equal(
      await page.locator('#bar .tally, #bar button, #view [id^=b-edit]').count(),
      0,
      'counting and editing are behind the dots',
    );
    await onPage(page, '#u-openone');
    const now = async () => {
      const { q, o, low } = await supply(page, 'White');
      return [q, o, low];
    };
    assert.deepEqual(await now(), [0, 1, 0]);
    assert.match(await page.locator('.summary').innerText(), /1 bucket, open/);
    // the number behind the dots is the one on the card, open ones included
    const tally = () => page.locator('#sheet .tally').innerText();
    await onPage(page, '#plus');
    assert.match(await tally(), /2\s+buckets, 1 open/);
    await page.tap('#plus');
    assert.deepEqual(await now(), [2, 1, 0]);
    assert.match(await page.locator('.summary').innerText(), /3 buckets, 1 open/);
    assert.match(await tally(), /3\s+buckets, 1 open/);
    await closeOptions(page);
    // editing counts the same way, and there are never more open ones than there are
    await onPage(page, '#u-editsupply');
    assert.equal(await page.locator('[id="n-sup.q"]').inputValue(), '3');
    assert.equal(await page.locator('[id="n-sup.o"]').inputValue(), '1');
    await page.fill('[id="n-sup.o"]', '9');
    await page.locator('[id="n-sup.o"]').blur();
    await page.waitForSelector('#phone:not(.typing)');
    await page.tap('#next');
    assert.deepEqual(await now(), [0, 3, 0]);
    assert.match(await page.locator('.summary').innerText(), /3 buckets, all open/);
    await onPage(page, '#u-editsupply');
    await page.fill('[id="n-sup.o"]', '1');
    await page.locator('[id="n-sup.o"]').blur();
    await page.waitForSelector('#phone:not(.typing)');
    await page.tap('#next');
    assert.deepEqual(await now(), [2, 1, 0]);
    // −1 leaves the open one alone as long as there is another
    await onPage(page, '#less');
    await page.tap('#less');
    assert.deepEqual(await now(), [0, 1, 0]);
    assert.equal(await page.locator('#less').isDisabled(), false);
    await closeOptions(page);
    await page.tap('#back');
    assert.match(await page.locator('.supply').innerText(), /1 bucket, open/);
    await page.tap(await nth(page, '#more-2'));
    await page.tap('#u-emptied');
    assert.deepEqual(await now(), [0, 0, 0], 'none left, but only he puts it on the list');
    assert.match(
      await page.locator('#sheet').innerText(),
      /White[^]*None left[^]*Keep and add to shopping list\s+Keep\s+Remove/,
    );
    await page.tap('#u-removesupply');
    assert.equal(await supply(page, 'White'), undefined);
    await page.tap('#undoit');
    assert.deepEqual(await now(), [0, 1, 0], 'one Undo for both');
    await page.tap(await nth(page, '#more-2'));
    await page.tap('#u-emptied');
    await page.tap('#u-keeptobuy');
    assert.deepEqual(await now(), [0, 0, 1]);
    assert.equal(await page.locator('#tolisted').count(), 1);
    await page.tap('#undoit');
    assert.deepEqual(await now(), [0, 1, 0]);
    await page.tap(await nth(page, '#supply-2'));
    assert.match(await page.locator('.summary').innerText(), /Put on the shopping list/);
    await page.tap('#u-buysupply');
    await page.tap('#askgo');
    assert.match(await page.locator('.tolist').innerText(), /1 on the shopping list\s+Change\s+Take it off/);
    await page.tap('#u-offlist');
    assert.deepEqual(await now(), [0, 1, 0]);
    await page.tap('#undoit');
    assert.deepEqual(await now(), [0, 1, 1]);
    await page.tap('#back');
    assert.match(await page.locator('.supply .tobuy').innerText(), /1 to buy/);
    await page.tap('#back');
    await page.tap('#b-shop-0, #cart, [data-a=shop]');
    assert.match(await page.locator('#view').innerText(), /White\s+2\.5 litres\s+In stock: 1 bucket, open/);
    const line = await nth(page, '#low-2'),
      row = `li:has(> ${line}) > [data-a=linemenu]`;
    await buyLine(page, row);
    await page.keyboard.press('Escape');
    assert.deepEqual(await now(), [0, 1, 1], 'closed without an answer');
    await buyLine(page, row);
    assert.equal(await question(page), 'How many did you buy?');
    await page.tap('#askmoreq');
    await page.tap('#askgo');
    assert.deepEqual(await now(), [2, 1, 0]);
    assert.equal(await page.locator(`${line}.ticked`).count(), 1);
    await putBack(page);
    assert.deepEqual(await now(), [0, 1, 1]);
    // bought, but not for the stock
    await buyLine(page, row);
    await page.tap('#asknostock');
    assert.deepEqual(await now(), [0, 1, 0]);
    await putBack(page);
    assert.deepEqual(await now(), [0, 1, 1]);
  }));

test('buy more of a sheet: a full one in two taps, or another size, once on the list', () =>
  phone(async (page) => {
    const before = await stored(page),
      mdf = before.stock.find((p) => p.m === 'MDF'),
      [l, w] = before.mats.find((m) => m.n === 'MDF').full[0],
      loose = async () => (await stored(page)).projects.find((pr) => pr.loose)?.parts.map((x) => [x.m, x.t, x.l, x.w, x.buy]); // prettier-ignore
    await page.tap('#b-start-stock');
    const more = async () => {
      await page.tap(`#more-${mdf.id}-0`);
      await page.tap('#c-buymore');
    };
    await more();
    assert.equal(await question(page), 'Buy more');
    await page.tap('#askgo');
    assert.equal((await stored(page)).v, 'stock', 'he stays where he was');
    assert.deepEqual(await loose(), [['MDF', mdf.t, l, w, 1]]);
    await page.tap('#undoit');
    assert.equal(await loose(), undefined);
    await more();
    await page.tap('#askmoreq');
    await page.tap('#askgo');
    // the same again changes the number
    await more();
    assert.equal(await page.locator('#askcount').innerText(), '2');
    assert.equal(await page.locator('#askgo').innerText(), 'Change the shopping list');
    await page.tap('#askmoreq');
    await page.tap('#askgo');
    assert.deepEqual(await loose(), [['MDF', mdf.t, l, w, 3]]);
    await more();
    await page.tap('#size-other');
    assert.equal((await stored(page)).v, 'buysize');
    await page.keyboard.type('400');
    await page.keyboard.press('Enter');
    await page.keyboard.type('900');
    await page.keyboard.press('Enter');
    await page.keyboard.type('2');
    await page.keyboard.press('Enter');
    assert.equal((await stored(page)).v, 'stock');
    assert.deepEqual(await loose(), [['MDF', mdf.t, l, w, 3], ['MDF', mdf.t, 900, 400, 2]]); // prettier-ignore
    assert.deepEqual((await stored(page)).stock, before.stock);
    await page.tap('#back');
    await page.tap('#cart');
    assert.match(await page.locator('#view').innerText(), new RegExp(`${l} × ${w} mm\\s+Full sheet`));
    // a tap leads back to the piece, and only without one to the size itself
    const line = page.locator('[data-a=openline]');
    await line.first().tap();
    assert.deepEqual([(await stored(page)).v, (await stored(page)).id], ['piece', mdf.id]);
    await page.tap('#back');
    assert.equal(await title(page), 'Shopping list');
    // as full sheets, the odd size becomes one more of them, ticked together
    await page.tap('.group .more[id^=how]');
    await page.tap('#as-full');
    assert.equal(await line.count(), 1);
    assert.match(await line.innerText(), /4×/);
    await buyLine(page);
    assert.deepEqual(
      (await loose()).map((x) => x[4]),
      [0, 0],
    );
    await putBack(page);
    assert.deepEqual(
      (await loose()).map((x) => x[4]),
      [3, 2],
    );
  }));

test('what the three dots ask covers the bar, what the switch asks leaves it in view', () =>
  phone(async (page) => {
    const overBar = () =>
      page.evaluate(() => {
        const [s, b] = ['sheet', 'bar'].map((id) => document.getElementById(id).getBoundingClientRect());
        return s.bottom > b.top + 1;
      });
    await newProject(page, 'Shelf', []);
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#b-start-stock');
    await page.locator('.rows [data-a=open]').first().tap();
    for (const item of ['buymore', 'quickreserve', 'quicktake']) {
      await page.tap('#pieceopts');
      await page.tap(`#c-${item}`);
      assert.equal(await overBar(), true, item);
      // pulled down it closes
      const { x, y, width } = await page.locator('#sheet h2').boundingBox();
      await page.mouse.move(x + width / 2, y + 5);
      await page.mouse.down();
      await page.mouse.move(x + width / 2, y + 120, { steps: 4 });
      await page.mouse.up();
      await page.waitForSelector('#sheet', { state: 'hidden' });
      await page.waitForTimeout(400);
    }
    for (const button of ['#reserve', '#use']) {
      await page.tap(button);
      await page.waitForTimeout(300); // it comes up from a little below
      assert.equal(await overBar(), false, button);
      await page.touchscreen.tap(100, 10);
      await page.waitForSelector('#sheet', { state: 'hidden' });
    }
  }));

test('the message leads to the shopping list, and back to where he was', () =>
  phone(async (page) => {
    await page.tap('#b-start-stock');
    await page.locator('.rows [data-a=cardmenu]').first().tap();
    await page.tap('#c-buymore');
    await page.tap('#askgo');
    assert.equal(await page.locator('#undoit').count(), 1);
    await page.tap('#tolisted');
    assert.equal((await stored(page)).v, 'shop');
    assert.equal(await page.locator('#tolisted').count(), 0, 'he is there already');
    assert.equal(await page.locator('#undoit').count(), 1);
    await page.tap('#back');
    assert.equal((await stored(page)).v, 'stock');
  }));

test('a material without a full sheet size asks for the size right away', () =>
  phone(async (page) => {
    await page.evaluate(() => {
      const s = JSON.parse(localStorage['sheet-stock']);
      s.mats.find((m) => m.n === 'MDF').full = [];
      addEventListener('pagehide', () => (localStorage['sheet-stock'] = JSON.stringify(s)));
    });
    await page.reload();
    await page.tap('#b-start-stock');
    const mdf = (await stored(page)).stock.find((p) => p.m === 'MDF');
    await page.tap(`#p-${mdf.id}, [data-a=open][data-v="${mdf.id}"]`);
    await page.tap('#pieceopts');
    await page.tap('#c-buymore');
    assert.equal((await stored(page)).v, 'buysize');
    assert.match(await title(page), /MDF/);
    await page.keyboard.press('Enter');
    await page.tap('#next');
    assert.equal((await stored(page)).v, 'buysize', 'nothing without a size');
    await page.tap('#back');
    assert.equal((await stored(page)).v, 'piece');
  }));

test('a paint with nothing more to say than its colour is called that, and one without a name yet can be carried on with', () =>
  phone(async (page) => {
    await lookAt(page, 'paint');
    // only looked at: nothing to carry on with
    await page.tap('#b-startsupply-');
    await page.tap('#back');
    assert.equal(await page.locator('#undoit').count(), 0);
    await page.tap('#b-startsupply-');
    await page.tap('#b-painttype-');
    await page.fill('[id="n-sup.amt"]', '0,75');
    await closeKeyboard(page);
    await page.tap('#next');
    await page.tap('#home');
    await page.tap('#undoit');
    await reopen(page, 6);
    await page.waitForSelector('#b-start-stock');
    assert.match(await page.locator('#undo').innerText(), /New paint not saved/);
    await page.tap('#undoit');
    await page.fill('[id="n-sup.ral"]', '9016');
    await closeKeyboard(page);
    await page.tap('#next');
    await page.tap('#next');
    await page.tap('#b-supplyloc-');
    await closeKeyboard(page);
    await page.tap('#b-namebycolour-');
    await page.tap('#next');
    const { name, k, ral } = (await stored(page)).supplies[0];
    assert.deepEqual([name, k, ral], ['Traffic white', 'tin', '9016']);
  }));

test('paint in a spray can: added, counted, filtered, bought, and changed into a bucket', () =>
  phone(async (page) => {
    const type = async (k, text) => {
      await page.fill(`[id="n-sup.${k}"]`, text);
      await closeKeyboard(page);
    };
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'Black', size: '2', type: 'water' });
    await page.tap('#next');
    // the same name and colour in a spray can is something else, so it isn't asked about
    await page.tap('#addhere');
    await page.tap('#b-painttype-');
    assert.equal(await page.locator('#is-bucket').getAttribute('aria-pressed'), 'true');
    // the most common size is filled in for each, until he says another
    const size = async () => [await page.inputValue('[id="n-sup.amt"]'), await page.locator('.volume .on').innerText()];
    assert.deepEqual(await size(), ['10', 'Litres']);
    await page.tap('#is-can');
    assert.deepEqual(await size(), ['400', 'ml']);
    await page.tap('#is-tin');
    assert.deepEqual(await size(), ['750', 'ml']);
    await page.tap('#ml-2500');
    assert.deepEqual(await size(), ['2.5', 'Litres']);
    assert.equal(await page.locator('#soldin .on').innerText(), '2.5 l');
    await page.tap('#is-bucket');
    assert.deepEqual(await size(), ['2.5', 'Litres'], 'that was his own choice');
    await type('amt', '500');
    await page.tap('#is-can'); // 500 litres can't be meant
    await page.tap('#next');
    assert.match(await page.locator('.chosen').innerText(), /Spray can 500 ml/);
    await type('ral', '9005');
    await page.tap('#next');
    await page.tap('#b-base-solvent');
    await page.tap('#next');
    await page.tap('#b-supplyloc-');
    await type('name', 'Black');
    await page.tap('#next');
    await type('q', '3');
    await type('o', '1');
    await page.tap('#next');
    const { k, ml, q, o } = (await stored(page)).supplies[1];
    assert.deepEqual([k, ml, q, o], ['can', 500, 2, 1]);
    const can = page.locator('.supply', { hasText: 'spray can' });
    assert.match(await can.innerText(), /3 spray cans, 1 open\s+500 ml/);
    await page.tap('#b-spick-p');
    await page.tap('#k-can');
    await page.tap('#next');
    assert.equal(await page.locator('.supply').count(), 1);
    await can.tap();
    await onPage(page, '#u-openone');
    assert.match(await page.locator('.summary').innerText(), /3 spray cans, 2 open/);
    await onPage(page, '#u-emptied');
    await onPage(page, '#u-openone');
    await page.tap('#pieceopts');
    assert.match(await page.locator('#sheet').innerText(), /2\s+spray cans, both open\s[^]*An open spray can is empty/);
    await closeOptions(page);
    await page.tap('#u-buysupply');
    assert.match(await page.locator('#sheet').innerText(), /Black, spray can 500\sml, RAL\s9005/);
    await page.keyboard.press('Escape');
    // entered as a spray can by mistake
    await onPage(page, '#u-editsupply');
    assert.match(await page.locator('.check').innerText(), /Spray can 500 ml/);
    await page.tap('#r-u_size');
    await page.tap('#is-bucket');
    await page.tap('#next');
    assert.match(await page.locator('.check').innerText(), /Bucket, 500 ml/);
    await page.tap('#next');
    assert.equal((await stored(page)).supplies[1].k, 'bucket');
    // and into a tin
    await onPage(page, '#u-editsupply');
    await page.tap('#r-u_size');
    await page.tap('#is-tin');
    await page.tap('#next');
    assert.match(await page.locator('.check').innerText(), /Tin, 500 ml/);
    await page.tap('#next');
    assert.equal((await stored(page)).supplies[1].k, 'tin');
    // too much in it
    await page.tap('#back');
    await page.tap('#addhere');
    await page.tap('#b-painttype-');
    await closeKeyboard(page);
    await page.tap('#is-can');
    await type('amt', '4000');
    await page.tap('#next');
    assert.match(await page.locator('.err').innerText(), /1 litre at most/);
    await closeKeyboard(page);
    await page.tap('#back');
    await page.tap('#back');
    // a name that says it is one is enough, unless it is too big for that
    for (const [size, shown] of [
      ['0,4', /Spray can 400 ml/],
      ['2,5', /Bucket, 2\.5 litres/],
    ]) {
      await newSupply(page, { name: 'Spray paint red', size });
      assert.match(await page.locator('.check').innerText(), shown);
      await page.tap('#home');
    }
  }));

test('paint in a tin: picked by the size until he says otherwise, and older small buckets became tins', () =>
  phone(async (page) => {
    const one = (id, ml, on) => ({ id, k: 'bucket', name: 'Oil ' + id, q: 1, o: 0, ml, len: 0, d: 0, loc: '', no: '', pics: [], low: 0, on }); // prettier-ignore
    await setState(
      page,
      `(s) => { s.supplies = ${JSON.stringify([one(1, 750, 1), one(2, 10000, 1), one(3, 750, Date.UTC(2027, 1, 1))])}; }`,
    );
    assert.deepEqual(
      (await stored(page)).supplies.map((s) => s.k),
      ['tin', 'bucket', 'bucket'],
    );
    await lookAt(page, 'paint');
    await page.tap('#b-start-supplies');
    const size = page.locator('[id="n-sup.amt"]'),
      on = () => page.locator('.holds .on').innerText(),
      pressed = (id) => page.locator(id).getAttribute('aria-pressed').then(String);
    await page.tap('#addhere');
    await page.tap('#b-painttype-');
    assert.equal(await on(), 'Bucket');
    await size.fill('0,75');
    assert.equal(await on(), 'Tin');
    assert.match(await page.locator('.volume .lab').innerText(), /Tin size/);
    await size.fill('10');
    assert.equal(await on(), 'Bucket');
    await closeKeyboard(page);
    await page.tap('#is-ml');
    assert.equal(await on(), 'Tin');
    await page.tap('#is-bucket'); // from here on it is what he says
    await size.fill('750');
    assert.equal(await on(), 'Bucket');
    // what is typed already is kept, and goes by millilitres where it can't be litres
    await size.fill('2,5');
    await closeKeyboard(page);
    await page.tap('#is-l');
    await page.tap('#is-tin');
    assert.deepEqual([await size.inputValue(), await pressed('#is-l')], ['2,5', 'true']);
    await page.tap('#is-bucket');
    await size.fill('750');
    await closeKeyboard(page);
    await page.tap('#is-tin');
    assert.deepEqual([await size.inputValue(), await pressed('#is-ml')], ['750', 'true']);
  }));

test('paint sorted by colour is a rainbow, also as a row, with what has no colour last both ways; amount left is only for hardware', () =>
  phone(async (page) => {
    const one = (id, k, ral) => ({ id, k, name: `Paint ${id}`, q: 1, o: 0, ml: 750, len: 0, d: 0, loc: '', no: '', pics: [], low: 0, on: Date.now(), ral }); // prettier-ignore
    await setState(
      page,
      `(s) => { s.uf = { paint: { by: 'left', rev: true } }; s.supplies = ${JSON.stringify([one(1, 'tin', '9005'), one(2, 'tin'), one(3, 'tin', '5017'), one(4, 'tin', 'clear'), one(5, 'tin', '3020'), one(6, 'tin', '9010'), one(7, 'tin', '1023'), one(8, 'piece'), one(9, 'piece')])}; }`,
    );
    const ids = () => page.locator('[id^="supply-"]').evaluateAll((all) => all.map((e) => +e.id.slice(7)));
    await lookAt(page, 'paint');
    await page.tap('#b-start-supplies');
    assert.deepEqual(await ids(), [1, 2, 3, 4, 5, 6, 7], 'an old sorting by amount is back to the names');
    await page.tap('#sort');
    assert.equal(await page.locator('#by-left').count(), 0);
    await page.tap('#by-c');
    assert.deepEqual(await ids(), [5, 7, 3, 6, 1, 4, 2]);
    await page.tap('#flip');
    assert.deepEqual(await ids(), [1, 6, 3, 7, 5, 4, 2]);
    await page.tap('#flip');
    await page.tap('#deckswitch');
    await page.waitForFunction(() => document.querySelector('#deckcard').dataset.v === '5');
    // red, yellow, blue, white to black, transparent, no colour
    assert.equal(await page.locator('#deckbar i').count(), 6);
    await page.tap('#back');
    await lookAt(page, 'hardware');
    await page.tap('#b-start-supplies');
    await page.tap('#sort');
    assert.deepEqual([await page.locator('#by-left').count(), await page.locator('#by-c').count()], [1, 0]);
  }));

test('My paint as a row of containers: the switch, the card, opening, holding, the keyboard, search, and nothing for hardware', () =>
  phone(async (page) => {
    const one = (id, k, name, ml, more) => ({ id, k, name, q: 1, o: 0, ml, len: 0, d: 0, loc: 'Workshop', no: '', pics: [], low: 0, on: Date.now(), ...more }); // prettier-ignore
    await setState(
      page,
      `(s) => { s.supplies = ${JSON.stringify([
        one(901, 'bucket', 'Wall', 10000, { type: 'wall', ral: '9010', q: 2, o: 1, base: 'water' }),
        one(902, 'tin', 'Enamel', 750, { ral: 'clear' }),
        one(903, 'can', 'Spray', 400),
        one(904, 'piece', 'Hinge', 0),
        one(905, 'piece', 'Handle', 0),
      ])}; }`,
    );
    const card = page.locator('#deckcard'),
      slide = page.locator('#deckslide'),
      front = (id) => page.waitForFunction((id) => !document.querySelector('#deck.moving') && document.querySelector('#deckcard').dataset.v === String(id), id); // prettier-ignore
    await lookAt(page, 'paint');
    await page.tap('#b-start-supplies');
    assert.equal(await page.locator('#deck').count(), 0, 'the cards are the usual way');
    // each card has a still picture of its container, drawn right after
    await page.waitForFunction(() => document.querySelectorAll('.supply .tub[src^="data:image/png"]').length === 3);
    assert.equal(await page.locator('.supply .pic:has(.tub) .ral').count(), 2, 'the sample of the colour on it');
    const bars = await barsAt(page);
    await page.tap('#deckswitch');
    assert.deepEqual(await barsAt(page), bars, 'nothing above the list moves');
    await front(902); // by name
    assert.equal(await page.locator('#deckbar:visible i').count(), 1, 'the line below, as for wood');
    await slide.focus();
    await page.keyboard.press('End');
    await front(901);
    assert.match(
      await slide.getAttribute('aria-valuetext'),
      /Wall, 10 litres, RAL 9010, Pure white, 3 buckets, 1 open\. 3 of 3/,
    );
    assert.match(await card.innerText(), /Wall\s+Type\s+Wall paint\s+Size\s+10 l\s+Quantity\s+3, 1 open\s+Colour\s+RAL 9010 Pure white\s+Location\s+Workshop/); // prettier-ignore
    // something is drawn
    assert.ok(
      await page.evaluate(async () => {
        const c = document.createElement('canvas'),
          from = document.querySelector('#deck canvas');
        c.width = c.height = 60;
        dispatchEvent(new Event('resize')); // paints it again, as the picture is gone after it was shown
        c.getContext('2d').drawImage(from, 0, 0, 60, 60);
        const { data } = c.getContext('2d').getImageData(20, 15, 20, 30); // whatever is written there, most of it is white
        let light = 0;
        for (let i = 0; i < data.length; i += 4) light += data[i + 3] > 250 && data[i] > 100;
        return light > 300;
      }),
    );
    // holding opens the menu, counting there shows on the card
    const box = await page.locator('#deck').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 110);
    await page.mouse.down();
    await page.waitForSelector('#sheet #less');
    await page.mouse.up();
    await page.tap('#sheet #less');
    await page.goBack();
    await page.waitForSelector('dialog[open]', { state: 'detached' });
    await front(901);
    assert.match(await card.innerText(), /2, 1 open/);
    await page.waitForTimeout(450); // that long a tap after a hold is ignored
    // a tap opens it, and the way back leads to the same one
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height - 110);
    await page.waitForSelector('#pieceopts');
    assert.match(await page.locator('#view').innerText(), /Wall/);
    // it is the same container all the way, and can be turned there
    const landed = () => page.waitForFunction(() => !document.querySelector('.flight, .flying'));
    await landed();
    assert.equal(await page.locator('#paintbox canvas').count(), 1);
    const own = await page.locator('#paintbox').boundingBox(),
      looks = () => page.locator('#paintbox').screenshot(),
      before = await looks();
    await page.mouse.move(150, own.y + 100);
    await page.mouse.down();
    await page.mouse.move(210, own.y + 100, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(1500); // it runs out slowly
    const after = await looks();
    assert.ok(!before.equals(after), 'a finger turns it');
    await onPage(page, '#plus'); // counting leaves it as it is
    await closeOptions(page);
    assert.equal(await page.locator('#paintbox canvas').count(), 1);
    assert.ok(!before.equals(await looks()), 'and it stays turned');
    await onPage(page, '#less');
    await closeOptions(page);
    assert.ok(
      await page.evaluate(() => (document.querySelector('#back').click(), !!document.querySelector('.flight'))),
    );
    await landed();
    assert.equal(await page.locator('#deck canvas').count(), 1);
    await front(901);
    // search and filter change what is in the row
    await page.tap('#search');
    await page.fill('#n-search', 'spray');
    await front(903);
    await page.fill('#n-search', 'zzz');
    assert.equal(await page.locator('#deck').count(), 0);
    await page.tap('#endsearch');
    await page.tap('#deckswitch');
    assert.equal(await page.locator('.supply').count(), 3);
    await page.tap('#deckswitch');
    // what is added stands in front
    await newSupply(page, { name: 'Oil', size: '0,5' });
    await page.tap('#next');
    await front((await supply(page, 'Oil')).id);
    await page.tap('#back');
    await lookAt(page, 'hardware');
    await page.tap('#b-start-supplies');
    assert.equal(await page.locator('#deck, #deckswitch').count(), 0);
    assert.equal(await page.locator('.supply').count(), 2);
  }));

test('buy more of a paint: how many, and off the list again', () =>
  phone(async (page) => {
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'White', size: '2,5' });
    await page.tap('#next');
    const { id } = await supply(page, 'White'),
      now = async () => {
        const { q, low, want } = (await stored(page)).supplies.find((s) => s.id === id);
        return [q, low, want];
      },
      [q] = await now();
    await page.tap(`#more-${id}`);
    await page.tap('#u-buysupply');
    await page.tap('#askmoreq');
    await page.tap('#askmoreq');
    await page.tap('#askgo');
    assert.deepEqual(await now(), [q, 1, 3]);
    assert.match(await page.locator(`#supply-${id} .tobuy`).innerText(), /3 to buy/);
    await page.tap(`#supply-${id}`);
    assert.match(await page.locator('.tolist').innerText(), /3 on the shopping list/);
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#cart');
    const row = `li:has(> #low-${id}) > [data-a=linemenu]`;
    assert.equal(await page.locator(row).count(), 1);
    assert.match(await page.locator(`#low-${id}`).innerText(), /3×/);
    // the number can be changed there, and is what is suggested once it is bought
    await page.tap(row);
    await page.tap('#line-more-0');
    assert.deepEqual(await now(), [q, 1, 4]);
    await page.tap('#line-less-0');
    await page.keyboard.press('Escape');
    await buyLine(page, row);
    assert.equal(await page.locator('#askcount').innerText(), '3');
    await page.tap('#askgo');
    assert.deepEqual((await now()).slice(0, 2), [q + 3, 0]);
    await putBack(page);
    assert.deepEqual(await now(), [q, 1, 3]);
    await page.tap('#back');
    await lookAt(page, 'paint');
    await page.tap('#b-start-supplies');
    await page.tap(`#more-${id}`);
    await page.tap('#u-offlist');
    assert.deepEqual(await now(), [q, 0, undefined]);
  }));

test('a supply has several pictures, which show full screen from the list and can be removed one by one', () =>
  phone(async (page) => {
    const picture = async (colour) => ({
      name: colour + '.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        await page.evaluate((c) => {
          const el = document.createElement('canvas');
          el.width = el.height = 40;
          const x = el.getContext('2d');
          x.fillStyle = c;
          x.fillRect(0, 0, 40, 40);
          return el.toDataURL('image/png').split(',')[1];
        }, colour),
        'base64',
      ),
    });
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'White', size: '5' });
    await page.setInputFiles('#gallery', [await picture('red'), await picture('blue')]);
    await page.waitForFunction(() => document.querySelectorAll('.pics img').length === 2);
    await page.setInputFiles('#camera', await picture('green'));
    await page.waitForFunction(() => document.querySelectorAll('.pics img').length === 3);
    await page.locator('[data-a=nosupplypicture]').nth(1).tap();
    assert.equal(await page.locator('.pics img').count(), 2);
    await page.tap('#next');
    assert.equal((await supply(page, 'White')).pics.length, 2);
    await page.tap(await nth(page, '#more-1'));
    assert.match(await page.locator('#u-supplypics').innerText(), /2 pictures/);
    await page.tap('#u-supplypics');
    assert.equal(await page.locator('#full[open] .reel img').count(), 2);
    await page.tap('#shut');
    assert.equal(await page.locator('.supply img').count(), 1);
  }));

test('hardware and paint are filtered and sorted like the stock, each list on its own', () =>
  phone(async (page) => {
    const names = () => page.locator('.supply b').allInnerTexts(),
      one = (id, k, name, more) => ({ id, k, name, q: 1, o: 0, ml: 0, len: 0, d: 0, loc: '', no: '', pics: [], low: 0, ...more }); // prettier-ignore
    await setState(
      page,
      `(s) => {
      s.supplies = ${JSON.stringify([
        one(901, 'bucket', 'Red', { ml: 750, o: 1, q: 0, base: 'solvent', loc: 'Workshop' }),
        one(902, 'bucket', 'White', { ml: 10000, q: 4, base: 'water' }),
        one(903, 'bucket', 'Blue', { ml: 2500, low: 1 }),
        one(904, 'piece', 'Hinge'),
        one(905, 'box', 'Screws', { len: 50, d: 4 }),
      ])};
    }`,
    );
    await lookAt(page, 'paint');
    await page.tap('#b-start-supplies');
    assert.deepEqual(await names(), ['Blue', 'Red', 'White']);
    await page.tap('#b-spick-st');
    await page.tap('#k-open');
    await page.tap('#k-low');
    await page.tap('#next');
    assert.deepEqual(await names(), ['Blue', 'Red']);
    assert.equal(await page.locator('#count').innerText(), '2/3', 'the short way to say it on a phone this narrow');
    await page.tap('#b-spick-b');
    await page.tap('#k-solvent');
    await page.tap('#next');
    assert.deepEqual(await names(), ['Red']);
    // back from its page the filter is still there, and the type can be changed
    await page.tap('.supply');
    assert.match(await page.locator('.summary').innerText(), /Solvent-based/);
    await onPage(page, '#u-editsupply');
    await page.tap('#r-u_base');
    await page.tap('#b-base-water');
    await page.tap('#next');
    await page.tap('#next');
    assert.match(await page.locator('.summary').innerText(), /Water-based/, 'back on its page');
    await page.tap('#back');
    assert.match(await page.locator('#view').innerText(), /Nothing like that/);
    await page.tap('#b-sall-');
    await page.tap('#sort');
    await page.tap('#by-size');
    assert.deepEqual(await names(), ['White', 'Blue', 'Red']);
    await page.tap('#sort');
    await page.tap('#by-loc');
    assert.deepEqual(await page.locator('#view h2').allInnerTexts(), ['No location', 'Workshop']);
    // the other list has its own
    await page.tap('#back');
    await lookAt(page, 'hardware');
    await page.tap('#b-start-supplies');
    assert.deepEqual(await names(), ['Hinge', 'Screws 4\u00a0×\u00a050\u00a0mm']);
    await page.tap('#b-spick-k');
    await page.tap('#k-screws');
    await page.tap('#next');
    assert.equal(await page.locator('.supply').count(), 1);
    // filters never outlive a visit, the sorting does
    await page.tap('#back');
    await page.tap('#b-start-supplies');
    assert.equal(await page.locator('.supply').count(), 2);
    // removed from its page, with a way back
    await page.locator('.supply').first().tap();
    await page.tap('#pieceopts');
    await page.tap('#u-dropsupply');
    assert.match(await page.locator('#sheet').innerText(), /Delete Hinge\?[^]*used up/);
    await page.tap('#u-surelydrop');
    assert.equal((await stored(page)).supplies.length, 4);
    await page.tap('#undoit');
    assert.equal((await stored(page)).supplies.length, 5);
    // from the list, and used up instead: the question about none left follows, and then nothing is asked any more
    const more = page.locator('[data-a=supplymenu]').first();
    await more.tap();
    await page.tap('#u-dropsupply');
    await page.tap('#u-usedup');
    await page.tap('#u-keepsupply');
    assert.equal((await stored(page)).supplies.length, 5);
    await more.tap();
    await page.tap('#u-dropsupply');
    assert.equal((await stored(page)).supplies.length, 4);
    assert.equal((await stored(page)).v, 'supplies');
  }));

test('screws have a length and a thickness, typed on their own or as part of the name', () =>
  phone(async (page) => {
    const screws = async (name, len, d) => {
      await newSupply(page, { kind: 'box', name: name || undefined, size: len || undefined, thick: d || undefined });
      if (!(await page.locator('.err').count())) await page.tap('#next');
    };
    await lookAt(page, 'hardware');
    await screws('', '50', '4');
    await screws('Screws 3,5x30', '', '');
    await screws('', '120', '');
    const names = (await page.locator('.supply b').allInnerTexts()).map((x) => x.replace(/\u00a0/g, ' '));
    assert.deepEqual(names, ['Screws 3.5 × 30 mm', 'Screws 4 × 50 mm', 'Screws 120 mm long']);
    await screws('', '4', '50');
    assert.match(await page.locator('.err').innerText(), /mixed up/);
    assert.equal((await stored(page)).supplies.length, 3);
    // Cancel leads back to the list and adds nothing
    await page.tap('#home');
    assert.equal(await page.locator('.supply').count(), 3);
    // with a way to carry on, as with a piece of wood
    await page.tap('#undoit');
    assert.match(await page.locator('#where').innerText(), /Step 2 of 6/);
    assert.equal(await page.locator('[id="n-sup.len"]').inputValue(), '4');
    await reopen(page, 6);
    await page.waitForSelector('#b-start-stock');
    assert.match(await page.locator('#undo').innerText(), /Screws not saved/);
    await page.tap('#undoit');
    await page.tap('#home');
    await page.locator('#undoit').waitFor({ state: 'visible' });
    // the same once more is counted to what is there
    await page.tap('#addhere');
    await page.tap('#b-kind-screws');
    await page.fill('[id="n-sup.len"]', '50');
    await page.locator('[id="n-sup.len"]').blur();
    await page.waitForSelector('#phone:not(.typing)');
    await page.tap('#next');
    await page.tap('#next');
    await page.tap('#b-supplyloc-');
    await page.tap('#next');
    assert.match(await page.locator('#view').innerText(), /Is it this one\?[^]*Screws 4\s×\s50\smm/);
  }));

test('adding something very similar offers to count it to the one that is there', () =>
  phone(async (page) => {
    const type = async (k, text) => {
        await page.fill(`[id="n-sup.${k}"]`, text);
        await page.locator(`[id="n-sup.${k}"]`).blur();
        await page.waitForSelector('#phone:not(.typing)');
      },
      start = async (name, size) => {
        await page.tap('#addhere');
        await page.tap('#b-painttype-');
        await type('amt', size);
        await page.tap('#next');
        await closeKeyboard(page);
        await page.tap('#b-noral-');
        await closeKeyboard(page);
        await page.tap('#b-nocolour-');
        await page.tap('#b-base-water');
        await page.tap('#next');
        await page.tap('#b-supplyloc-');
        await type('name', name);
        await page.tap('#next');
      },
      heading = () => page.locator('#view h1').innerText(),
      all = async () => (await stored(page)).supplies;
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'White paint', size: '10', type: 'water' });
    await page.tap('#next');
    // yes: how many, and that was it
    await start('Paint, white', '10');
    assert.equal(await heading(), 'Is it this one?');
    assert.match(await page.locator('#where').innerText(), /Add paint\s+Step 6 of 7/);
    await page.tap('#next');
    assert.equal(await heading(), 'How many are you adding?');
    await type('q', '0');
    await page.tap('#next');
    assert.match(await page.locator('.err').innerText(), /at least one/);
    await type('q', '3');
    await type('o', '1');
    await page.tap('#next');
    assert.deepEqual(
      (await all()).map((s) => [s.name, s.q, s.o, s.base]),
      [['White paint', 3, 1, 'water']],
    );
    assert.match(await page.locator('#undo').innerText(), /Added 3 buckets to White paint/);
    await page.tap('#undoit');
    assert.equal((await all())[0].q, 1);
    // another size is something else, and nothing is asked
    await start('White paint', '5');
    assert.equal(await heading(), 'Check and save');
    await page.tap('#home');
    // no: on with the next question, and it isn't asked again, not even on the way back
    await start('White wall paint', '10');
    await page.tap('#b-nottwin-');
    assert.equal(await heading(), 'Check and save');
    await page.tap('#back');
    assert.equal(await heading(), 'Specify name');
    await page.tap('#next');
    await page.tap('#next');
    assert.equal((await all()).length, 2);
    // several: the closest is ticked, and he can pick another
    await start('White paint', '10');
    assert.equal(await heading(), 'Is it one of these?');
    const boxes = page.locator('#view [role=checkbox]');
    assert.deepEqual(await boxes.evaluateAll((x) => x.map((b) => b.ariaChecked)), ['true', 'false']);
    await boxes.nth(1).tap();
    await page.tap('#next');
    await page.tap('#next');
    assert.equal((await supply(page, 'White wall paint')).q, 2);
    // two that are there already become one when one gets the other's name; without a change nothing is asked
    await page.locator('.supply', { hasText: 'White wall paint' }).tap();
    await onPage(page, '#u-editsupply');
    await page.tap('#next');
    assert.equal(await page.locator('.summary').count(), 1);
    await onPage(page, '#u-editsupply');
    await page.tap('#r-u_name');
    await type('name', 'White paint');
    await page.tap('#next');
    await page.tap('#next');
    assert.equal(await heading(), 'Is it this one?');
    await page.tap('#next');
    assert.deepEqual(
      (await all()).map((s) => [s.name, s.q]),
      [['White paint', 3]],
    );
    await page.tap('#undoit');
    assert.equal((await all()).length, 2);
  }));

test('supplies saved by earlier versions keep their picture, and the screws among the samples are still known as such', () =>
  phone(
    async (page) => {
      await page.evaluate(() => {
        const s = JSON.parse(localStorage.getItem('sheet-stock')),
          old = ({ pics, len, d, ...x }) => ({ ...x, pic: '' });
        const sample = old({ ...s.supplies.find((x) => x.len === 50), name: 'Screws 4 × 50 mm' });
        sample.s = JSON.stringify([sample.k, sample.name, sample.ml, sample.loc, sample.no, sample.pic]);
        s.supplies = [sample, { ...old(s.supplies[0]), id: 99, name: 'Mine 4 × 50 mm', pic: 'p1' }];
        localStorage.setItem('sheet-stock', JSON.stringify(s));
      });
      await page.reload();
      await page.waitForSelector('#wheel .on');
      const { supplies } = await stored(page);
      assert.deepEqual(supplies.map((x) => [x.name, x.pics, x.len]), [['Mine 4 × 50 mm', ['p1'], 0]]); // prettier-ignore
    },
    { has: 'all' },
  ));

test('paint has a RAL colour, found by number or name, with a sample in the list, on its page and on the shopping list', () =>
  phone(async (page) => {
    const field = page.locator('[id="n-sup.ral"]'),
      quiet = async () => {
        await field.blur();
        await page.waitForSelector('#phone:not(.typing)');
      };
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'Front door', size: '2,5', ral: 'RAL 7016' });
    assert.match(await page.locator('#r-u_ral').innerText(), /RAL 7016 Anthracite grey/);
    await page.tap('#next');
    assert.equal((await supply(page, 'Front door')).ral, '7016');
    const dot = page.locator('.supply .ral');
    assert.equal(await dot.evaluate((x) => getComputedStyle(x).backgroundColor), 'rgb(56, 62, 66)');
    assert.equal(await dot.getAttribute('aria-label'), 'RAL 7016 Anthracite grey');
    // what isn't clear or isn't there leads no further
    await page.tap('.supply');
    assert.match(await page.locator('.summary').innerText(), /Colour\s+RAL.7016 Anthracite grey/);
    await onPage(page, '#u-editsupply');
    await page.tap('#r-u_ral');
    await field.fill('7099');
    await quiet();
    assert.match(await page.locator('#ralnow').innerText(), /No RAL colour like that/);
    await page.tap('#next');
    assert.match(await page.locator('.err').innerText(), /no RAL colour/);
    await field.fill('schw');
    await quiet();
    await page.tap('#next');
    assert.match(await page.locator('.err').innerText(), /Pick one/);
    assert.match(await page.locator('#ralnow button').first().innerText(), /1016\s+Sulfur yellow\s+Schwefelgelb/);
    await page.tap('#ral-1016');
    await page.tap('#next');
    assert.equal((await supply(page, 'Front door')).ral, '1016');
    await page.tap('#u-buysupply');
    await page.tap('#askgo');
    await page.tap('#back');
    // the search knows number and both names
    await page.tap('#search');
    for (const [text, n] of [
      ['1016', 1],
      ['sulfur', 1],
      ['schwefelgelb', 1],
      ['7016', 0],
    ]) {
      // prettier-ignore
      await page.fill('#n-search', text);
      assert.equal(await page.locator('.supply').count(), n, text);
    }
    await page.tap('#endsearch');
    // the same paint in another colour is another paint
    await newSupply(page, { name: 'Front door', size: '2,5', similar: 1 });
    await page.tap('#next');
    assert.equal((await stored(page)).supplies.length, 2);
    assert.equal(await page.locator('.supply .ral').count(), 1);
    await page.tap('#back');
    await page.tap('#cart');
    assert.match(await page.locator('#view').innerText(), /2\.5 litres\s+RAL.1016 Sulfur yellow/);
  }));

test('all RAL colours are there to browse without typing, Colourless first, and a search shows every one that fits', () =>
  phone(async (page) => {
    const field = page.locator('[id="n-sup.ral"]'),
      cards = page.locator('#ralnow [data-a=pickral]');
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'Shelf', size: '1' });
    await page.tap('#r-u_ral');
    await closeKeyboard(page);
    assert.equal(await cards.count(), 217);
    assert.equal(await cards.first().getAttribute('id'), 'ral-clear');
    await page.tap('#ral-6005');
    assert.match(await page.locator('#r-u_ral').innerText(), /RAL 6005 Moss green/);
    // the one it has is on top and marked, and the others are still there
    await page.tap('#r-u_ral');
    await closeKeyboard(page);
    assert.match(await page.locator('#showcolour').innerText(), /6005\s+Moss green\s+Moosgrün/);
    assert.equal(await page.locator('.fan .on').getAttribute('id'), 'ral-6005');
    assert.equal(await cards.count(), 217);
    await field.fill('grey');
    await closeKeyboard(page);
    const n = await cards.count();
    assert.ok(n > 30 && n < 60, `${n} greys`);
    assert.equal(await page.locator('#ralsaid').textContent(), `${n} colours`);
    // what has no colour is found by typing, too
    await field.fill('varnish');
    await closeKeyboard(page);
    assert.equal(await cards.count(), 1);
    await page.tap('#next');
    assert.match(await page.locator('#r-u_ral').innerText(), /Colourless/);
  }));

test('what fits is in sight above the keyboard while typing a colour: in the form, in the colour fan and in My paint', () =>
  phone(async (page) => {
    const keyboard = (open) => page.setViewportSize({ width: 360, height: open ? 440 : 740 }),
      // all of it between the top bar and the button at the bottom, or the keyboard
      seen = async (selector) => {
        await page.waitForSelector('#phone.typing.above');
        const [b, v] = [await page.locator(selector).boundingBox(), await page.locator('#view').boundingBox()];
        assert.ok(b && b.y >= v.y && b.y + b.height <= v.y + v.height + 1, `${selector} ${JSON.stringify([b, v])}`);
      },
      typed = async (field, text) => {
        await page.locator(field).tap();
        await keyboard(1);
        await page.locator(field).fill('');
        await page.keyboard.type(text);
      };
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'Shelf', size: '1' });
    for (const [text, code] of [
      ['7016', '7016'],
      ['sulfur', '1016'],
      ['Schwefel', '1016'],
    ]) {
      await page.tap('#r-u_ral');
      await closeKeyboard(page);
      await typed('[id="n-sup.ral"]', text);
      await seen(text === code ? '#showcolour' : `#ral-${code}`);
      if (text !== code) await page.tap(`#ral-${code}`);
      else await page.tap('#next');
      await keyboard(0);
      assert.match(await page.locator('#r-u_ral').innerText(), new RegExp(`RAL ${code}`));
    }
    await page.tap('#next');
    await page.tap('#search');
    await typed('#n-search', 'sulf');
    await seen('.supply b');
    await keyboard(0);
    await closeKeyboard(page);
    // changing one that is there, and a stain, which asks for a wood tone first
    await page.tap('.supply');
    await onPage(page, '#u-editsupply');
    await page.tap('#r-u_type');
    await page.tap('#b-painttype-stain');
    await page.tap('#r-u_ral');
    if (
      await page
        .locator('#b-tones-')
        .innerText()
        .then((t) => /RAL code/.test(t))
    )
      await page.tap('#b-tones-');
    await closeKeyboard(page);
    await typed('[id="n-sup.ral"]', '3003');
    await seen('#showcolour');
    await page.fill('[id="n-sup.ral"]', 'ruby');
    await seen('#ral-3003');
    await page.tap('#ral-3003');
    await keyboard(0);
    await page.tap('#next');
    for (let i = 0; i < 4 && !(await page.locator('#b-start-fan').count()); i++) await page.tap('#back');
    await page.tap('#b-start-fan');
    await page.tap('#search');
    await typed('#n-search', 'sulf');
    await seen('#fan-1016');
  }));

test('a colour without a RAL code is described in his own words, and shown and found wherever the code would be', () =>
  phone(async (page) => {
    const field = page.locator('[id="n-sup.ral"]'),
      words = page.locator('[id="n-sup.col"]');
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'Shed', size: '1' });
    await page.tap('#r-u_ral');
    await page.tap('#b-noral-');
    await closeKeyboard(page);
    await page.tap('#next');
    assert.match(await page.locator('.err').innerText(), /Describe the colour first/);
    // typed where the code goes, it is taken along
    await page.tap('#back');
    await field.fill('<b>dark teal');
    await closeKeyboard(page);
    await page.tap('#owncolour');
    assert.equal(await words.inputValue(), '<b>dark teal');
    await words.fill('dark teal');
    await closeKeyboard(page);
    await page.tap('#next');
    assert.match(await page.locator('#r-u_ral').innerText(), /dark teal/);
    await page.tap('#next');
    const s = await supply(page, 'Shed');
    assert.deepEqual([s.col, 'ral' in s], ['dark teal', false]);
    assert.match(await page.locator('.supply').innerText(), /dark teal/);
    await page.tap('#search');
    await page.fill('#n-search', 'teal');
    assert.equal(await page.locator('.supply').count(), 1);
    await page.tap('#endsearch');
    await page.tap('.supply');
    assert.match(await page.locator('.summary').innerText(), /Colour\s+dark teal/);
    await page.tap('#u-buysupply');
    await page.tap('#askgo');
    // a RAL colour takes its place, and only one of the two is kept
    await onPage(page, '#u-editsupply');
    await page.tap('#r-u_ral');
    await closeKeyboard(page);
    assert.match(await page.locator('#owncolour').innerText(), /dark teal/);
    await page.tap('#ral-1001');
    await page.tap('#next');
    const now = await supply(page, 'Shed');
    assert.deepEqual([now.ral, 'col' in now], ['1001', false]);
  }));

test('the colour fan: every RAL colour to turn or as tiles, one by one in full screen, with what is in stock and a way to add one', () =>
  phone(async (page) => {
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'Front door', size: '1', ral: '3003' });
    await page.tap('#next');
    await page.tap('#back');
    await page.tap('#b-start-fan');
    const front = () => page.locator('.strip.front').innerText(),
      atRest = (i) =>
        page.waitForFunction(
          (i) =>
            document.querySelector('#fan').scrollLeft === i * 72 &&
            document.querySelectorAll('.strip')[i].matches('.front'),
          i,
        ),
      shows = (code) =>
        page.waitForFunction((c) => document.querySelector('#full .now h2')?.innerText === `RAL ${c}`, code);
    assert.equal(await page.locator('.strip button').count(), 216);
    assert.equal(await page.locator('.strip.front').count(), 1);
    // one at the side can be tapped right away, and is in front afterwards. No strip lies on another
    const boxes = [];
    for (const i of [0, 1]) boxes.push(await page.locator('.strip').nth(i).locator('button').last().boundingBox());
    assert.ok(boxes[1].x > boxes[0].x + boxes[0].width - 8, JSON.stringify(boxes));
    const beside = page.locator('.strip').nth(1).locator('button').nth(2),
      code = (await beside.innerText()).slice(0, 4);
    const at = await beside.boundingBox();
    await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
    await shows(code);
    await page.tap('#shut');
    await atRest(1);
    assert.ok((await front()).includes(code));
    await page.locator('#fanslide').fill('20');
    await atRest(20);
    await page.locator('.strip.front button').first().tap();
    assert.match(await page.locator('#full .now').innerText(), /RAL \d{4}[^]*CMYK/);
    // the colour that full screen was left with is the one in front
    for (let i = 0; i < 7; i++) {
      const was = await page.locator('#full .now h2').innerText();
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction((t) => document.querySelector('#full .now h2').innerText !== t, was);
    }
    const last = (await page.locator('#full .now h2').innerText()).slice(4);
    await page.goBack();
    await atRest(21);
    assert.ok((await front()).includes(last));
    // a group turns it there. The button for the tiles stays where it is, and from a group the fan is turned to it
    const held = () => page.locator('#fanswitch').boundingBox(),
      frontIs = (code) =>
        page.waitForFunction((c) => document.querySelector('.strip.front')?.innerText.includes(c), code);
    await page.tap('#b-fangroup-yellow');
    await frontIs('1003');
    const place = await held();
    await page.tap('#fanswitch');
    assert.deepEqual(await held(), place);
    await page.tap('#b-fangroup-blue');
    await page.tap('#fanswitch');
    await frontIs('5015');
    assert.deepEqual(await held(), place);
    // as tiles, by groups, with a tick on what is there. The next time it is a fan again
    await page.tap('#fanswitch');
    assert.equal(await page.locator('.fan button').count(), 216);
    // all of the same height, however long the name
    const heights = await page.locator('.fan i').evaluateAll((all) => [...new Set(all.map((x) => x.offsetHeight))]);
    assert.equal(heights.length, 1);
    await page.tap('#b-fangroup-red');
    assert.equal(await page.locator('#b-fangroup-red').innerText(), 'Reds');
    assert.ok((await page.locator('.fan button').count()) < 100);
    assert.equal(await page.locator('.fan .have').count(), 1);
    await page.tap('#fan-3003');
    assert.match(await page.locator('#full .now').innerText(), /RAL 3003\s+Ruby red\s+·\s+Rubinrot[^]*In stock/);
    await page.locator('#swatches').tap({ position: { x: 100, y: 60 } });
    assert.equal(await page.locator('#full .now section').isVisible(), false);
    await page.locator('#swatches').tap({ position: { x: 100, y: 60 } });
    await page.tap('#full .now [data-a=colourstock]');
    assert.match(await page.locator('.summary').innerText(), /Front door/);
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#b-start-fan');
    assert.equal(await page.locator('.strip button').count(), 216);
    assert.equal(await page.locator('.fan button').count(), 0);
    // found by its name
    await page.tap('#search');
    await page.fill('#n-search', 'anthrazit');
    await closeKeyboard(page);
    assert.equal(await page.locator('.fan button').count(), 1);
    await page.tap('#fan-7016');
    await shows('7016');
  }));

test('the colour of a paint opens among its neighbours, and closing it leads back to the paint', () =>
  phone(async (page) => {
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'Gate', size: '1', ral: '5010' });
    await page.tap('#next');
    await page.tap('.supply');
    const now = () => page.locator('#full .now h2').innerText();
    for (const close of [() => page.tap('#shut'), () => page.goBack()]) {
      await page.tap('#showcolour');
      assert.equal(await now(), 'RAL 5010');
      assert.equal(await page.locator('#full article').count(), 216);
      // the next one on the same strip, the darkest blue
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => document.querySelector('#full .now h2').innerText === 'RAL 5011');
      await page.waitForSelector('#swatches:not(.moving)'); // a tap while it glides would stop it between two cards
      await close();
      assert.match(await page.locator('.summary').innerText(), /Gate[^]*5010/);
    }
  }));

test('the colour fan stays in the middle when a colour far away or beside the chosen one is left', () =>
  phone(async (page) => {
    await lookAt(page, 'paint');
    await page.tap('#b-start-fan');
    const middle = (code) =>
        page.waitForFunction((c) => document.querySelector('.strip.front')?.contains(document.getElementById(c)), 'fan-' + code), // prettier-ignore
      // how far off, and how far anything the fan is in was pushed aside
      off = () =>
        page.evaluate(() => {
          const at = document.querySelector('.strip.front').getBoundingClientRect(),
            pushed = [];
          for (let x = document.querySelector('#fanstage'); x; x = x.parentElement)
            if (x.id !== 'fan' && x.scrollLeft) pushed.push(x.id || x.tagName);
          return [Math.abs(Math.round(at.left + at.width / 2 - innerWidth / 2)), pushed];
        });
    assert.deepEqual(await off(), [0, []]);
    // one on a strip at the side
    const beside = await page.evaluate(
      () => document.querySelector('.strip.front + .strip + .strip').children[1].innerText.match(/\d{4}/)[0],
    );
    await page.locator('#fan-' + beside).dispatchEvent('click');
    await page.tap('#shut');
    await middle(beside);
    assert.deepEqual(await off(), [0, []]);
    // far away from the one it was opened with
    await page.locator('#fan-' + beside).tap();
    await page.evaluate(() => {
      const row = document.querySelector('#swatches');
      row.scrollLeft = row.scrollWidth / 2;
    });
    await page.waitForTimeout(300);
    const far = (await page.locator('#full .now').getAttribute('data-v')) ?? '';
    assert.notEqual(far, beside);
    await page.goBack();
    await middle(far);
    assert.deepEqual(await off(), [0, []]);
  }));

test('colours are bookmarked from full screen, and shown together on a page of their own', () =>
  phone(async (page) => {
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'Gate', size: '1', ral: '5010' });
    await page.tap('#next');
    await page.tap('.supply');
    const pressed = () => page.locator('#savecolour').getAttribute('aria-pressed'),
      saved = async () => (await stored(page)).saved.map((x) => x.c);
    // the colour of a paint
    await page.tap('#showcolour');
    assert.equal(await pressed(), 'false');
    await page.tap('#savecolour');
    assert.equal(await pressed(), 'true');
    const said = page.locator('#said');
    assert.equal(await said.innerText(), 'Added to bookmarked colours');
    // taken off by accident: back as it was, with the day it was saved
    const before = (await stored(page)).saved;
    await page.tap('#savecolour');
    assert.match(await said.innerText(), /Removed from bookmarked colours\s*Undo/);
    assert.deepEqual(await saved(), []);
    await said.locator('button').tap();
    assert.equal(await pressed(), 'true');
    assert.deepEqual((await stored(page)).saved, before);
    await page.tap('#shut');
    await page.tap('#back');
    await page.tap('#back');
    await page.tap('#b-start-fan');
    assert.equal(await page.locator('#fan-5010 .have').count(), 2); // in stock, and saved
    // and one from the fan. The button follows the swipe
    await page.tap('#fanswitch');
    await page.tap('#fan-3003');
    await page.tap('#savecolour');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#full .now [data-a=savecolour]').ariaPressed === 'false');
    await page.waitForSelector('#swatches:not(.moving)');
    await page.tap('#shut');
    // together, the last one first or by colour, with nothing else to swipe to
    await page.tap('#bookmarks');
    assert.equal(await page.locator('#where').innerText(), 'Bookmarked colours');
    const order = () => page.locator('.fan button').evaluateAll((all) => all.map((x) => x.id.slice(4)));
    assert.deepEqual(await order(), ['3003', '5010']);
    await page.tap('#flip');
    assert.deepEqual(await order(), ['5010', '3003']);
    await page.tap('#sort');
    await page.tap('#by-c');
    assert.deepEqual(await order(), ['3003', '5010']);
    await page.tap('#flip');
    assert.deepEqual(await order(), ['5010', '3003']);
    assert.match(await page.locator('#count').innerText(), /2 colours/);
    // from one of them on to all colours, on the same card, with a button that is there once
    await page.tap('#fan-5010');
    assert.equal(await page.locator('#full article').count(), 2);
    await page.tap('#full .now [data-a=allcolours]');
    assert.equal(await page.locator('#full article').count(), 216);
    assert.equal(await page.locator('#full .now h2').innerText(), 'RAL 5010');
    assert.equal(await page.locator('[data-a=allcolours]').count(), 0);
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#full .now h2').innerText !== 'RAL 5010');
    await page.waitForSelector('#swatches:not(.moving)');
    await page.tap('#shut');
    assert.equal(await page.locator('#where').innerText(), 'Bookmarked colours');
    await page.tap('#fan-5010');
    assert.equal(await page.locator('#full .now [data-a=allcolours]').count(), 1);
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#full .now h2').innerText === 'RAL 3003');
    await page.waitForSelector('#swatches:not(.moving)');
    assert.equal(await page.locator('#full article').count(), 2);
    await page.tap('#savecolour');
    assert.equal(await pressed(), 'false');
    await page.tap('#shut');
    await page.waitForFunction(() => document.querySelectorAll('.fan button').length === 1);
    assert.deepEqual(await saved(), ['5010']);
    await page.tap('#fan-5010');
    await page.tap('#savecolour');
    await page.tap('#shut');
    await page.waitForFunction(() => /No bookmarked colours yet/.test(document.querySelector('#view').innerText));
    assert.deepEqual(await saved(), []);
    // the fan is as it was left
    await page.tap('#back');
    assert.equal(await page.locator('#where').innerText(), 'Colour fan');
    assert.equal(await page.locator('.fan button').count(), 216);
  }));

test('whole colour cards follow the finger, from the white part too, and how is explained until it was done once', () =>
  phone(async (page) => {
    await lookAt(page, 'paint');
    await page.tap('#b-start-fan');
    await page.tap('#fanswitch');
    await page.tap('#fan-1000');
    const now = page.locator('#full .now');
    assert.match(await now.innerText(), /Swipe to move between colours[^]*RAL 1000/);
    // all of the same height, also where the names need two lines
    for (const width of [360, 320]) {
      await page.setViewportSize({ width, height: 740 });
      const sizes = await page
        .locator('#full section')
        .evaluateAll((all) => [...new Set(all.map((x) => x.offsetHeight))]);
      assert.equal(sizes.length, 1, `${width}: ${sizes}`);
    }
    await page.setViewportSize({ width: 360, height: 740 });
    // readable on every colour
    const contrast = await page.locator('#full .tip').evaluateAll((all) =>
      all.map((x) => {
        const light = (colour) => {
            const [r, g, b] = colour
              .match(/\d+/g)
              .map((n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
            return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
          },
          [a, b] = [light(getComputedStyle(x).color), light(getComputedStyle(x.parentElement).backgroundColor)];
        return Math.max(a, b) / Math.min(a, b);
      }),
    );
    assert.equal(contrast.length, 216);
    assert.ok(Math.min(...contrast) >= 4.5, Math.min(...contrast));
    // a finger on the white part pulls the whole card
    const at = await now.locator('section').boundingBox(),
      touch = await page.context().newCDPSession(page),
      y = at.y + 60,
      point = (type, x) =>
        touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await point('touchStart', 300);
    for (let x = 280; x >= 180; x -= 20) await point('touchMove', x);
    const first = await page.locator('#full article').first().locator('h2').boundingBox(),
      second = await page.locator('#full article').nth(1).locator('section').boundingBox();
    assert.ok(first.x < 0 && second.x < 360 && second.x > 200, JSON.stringify([first, second]));
    // the two colours touch, and a line parts the white below
    const [a, b] = await page.locator('#full article > div').evaluateAll((all) => all.slice(0, 2).map((x) => x.getBoundingClientRect().toJSON())); // prettier-ignore
    assert.equal(a.right, b.left);
    const line = () => page.locator('#full article').nth(1).locator('section').evaluate((x) => getComputedStyle(x, '::before').opacity); // prettier-ignore
    assert.equal(await line(), '1');
    for (let x = 160; x >= 20; x -= 20) await point('touchMove', x);
    await point('touchEnd');
    await page.waitForFunction(() => document.querySelector('#full .now h2').innerText === 'RAL 1001');
    await page.waitForSelector('#swatches:not(.moving)');
    assert.equal((await now.boundingBox()).height, 740);
    assert.equal(await line(), '0');
    await page.tap('#shut');
    await page.tap('#fan-1002');
    assert.doesNotMatch(await now.innerText(), /Swipe/);
  }));

test('the colour of a paint fills the screen, with its values, or with nothing but the colour', () =>
  phone(async (page) => {
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'Tin', size: '1', ral: '1016' });
    await page.tap('#next');
    await page.tap('.supply');
    const full = page.locator('#full'),
      open = () => full.evaluate((x) => x.open);
    await page.tap('#showcolour');
    assert.match(await full.innerText(), /RAL 1016\s+Sulfur yellow\s+·\s+Schwefelgelb\s+CMYK\s+0 8 77 5/);
    assert.equal(await page.locator('#full .now > div').evaluate((x) => getComputedStyle(x).backgroundColor), 'rgb(241, 221, 56)'); // prettier-ignore
    const colour = page.locator('#full .now > div');
    await colour.tap();
    assert.equal(await page.locator('#full .now section').isVisible(), false);
    assert.equal(await colour.innerText(), 'Tap again to leave full screen');
    assert.equal((await colour.boundingBox()).height, 740);
    await colour.tap();
    assert.equal(await page.locator('#full .now section').isVisible(), true);
    // the second time there is nothing but the colour
    await colour.tap();
    assert.equal(await colour.innerText(), '');
    await colour.tap();
    await page.tap('#shut');
    assert.equal(await open(), false);
    // the phone's back button only closes it
    await page.tap('#showcolour');
    await page.goBack();
    assert.equal(await open(), false);
    assert.match(await page.locator('.summary').innerText(), /Tin/);
    // while entering one, too
    await onPage(page, '#u-editsupply');
    await page.tap('#r-u_ral');
    await page.tap('#ralnow #showcolour');
    assert.equal(await open(), true);
    await page.tap('#shut');
    assert.equal(await page.locator('[id="n-sup.ral"]').inputValue(), '1016');
  }));

test('paint is filtered by colour: red reaches from pink to purple, varnish is transparent, and only what is there is offered', () =>
  phone(async (page) => {
    const one = (id, name, ral) => ({ id, k: 'bucket', name, q: 1, o: 0, ml: 750, len: 0, d: 0, loc: '', no: '', pics: [], low: 0, ...(ral && { ral }) }); // prettier-ignore
    await setState(
      page,
      `(s) => {
      s.supplies = ${JSON.stringify([one(901, 'Fire', '3020'), one(902, 'Rosy', '3015'), one(903, 'Purple', '4008'), one(904, 'Sky', '5015'), one(905, 'Thinner')])};
      s.uf = { paint: { b: [], k: [], st: [], txt: null } }; // as saved by 0.60
    }`,
    );
    const names = () => page.locator('.supply b').allInnerTexts();
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'Varnish', size: '1' });
    await page.tap('#r-u_ral');
    await page.locator('[id="n-sup.ral"]').blur();
    await page.waitForSelector('#phone:not(.typing)');
    await page.tap('#ral-clear');
    assert.match(await page.locator('#r-u_ral').innerText(), /Colourless/);
    await page.tap('#next');
    assert.equal((await supply(page, 'Varnish')).ral, 'clear');
    await page.tap('#b-spick-c');
    assert.match(await page.locator('#k-red').innerText(), /Red\s+3 items/);
    const offered = await page.locator('#view [id^=k-]').evaluateAll((all) => all.map((x) => x.id.slice(2)));
    assert.deepEqual(offered, ['red', 'pink', 'violet', 'blue', 'clear', 'none']);
    await page.tap('#k-red');
    await page.tap('#next');
    assert.deepEqual(await names(), ['Fire', 'Purple', 'Rosy']);
    await page.tap('#b-spick-c');
    await page.tap('#k-red');
    await page.tap('#k-clear');
    await page.tap('#next');
    assert.deepEqual(await names(), ['Varnish']);
  }));

test('holding −1 on the last ones stops at none and asks what to do with it, once let go', () =>
  phone(async (page) => {
    await lookAt(page, 'hardware');
    await newSupply(page, { kind: 'piece', name: 'Hinge' });
    await page.fill('[id="n-sup.q"]', '3');
    await page.locator('[id="n-sup.q"]').blur();
    await page.tap('#next');
    await page.tap(await nth(page, '#more-1'));
    await page.waitForTimeout(300); // until it has slid in
    const { x, y } = await page.locator('#less').boundingBox();
    await page.mouse.move(x + 20, y + 20);
    await page.mouse.down();
    await page.waitForTimeout(1900);
    assert.equal(await page.locator('#u-keepsupply').count(), 0, 'not under the finger');
    await page.mouse.up();
    await page.tap('#u-keepsupply');
    const { q, low } = await supply(page, 'Hinge');
    assert.deepEqual([q, low], [0, 0]);
    // on its page: counted up again at once there is no question, and Remove leads back to the list
    await page.tap(await nth(page, '#supply-1'));
    await onPage(page, '#plus');
    await page.tap('#less');
    await page.tap('#plus');
    await page.waitForTimeout(900);
    assert.equal(await page.locator('#u-removesupply').count(), 0);
    await page.tap('#less');
    await page.tap('#u-removesupply');
    assert.equal((await stored(page)).v, 'supplies');
    assert.equal(await supply(page, 'Hinge'), undefined);
    await page.tap('#undoit');
    assert.equal((await supply(page, 'Hinge')).q, 0);
  }));

test('hardware, paint and projects have a note: written, shown as text, found, kept when two become one, and removed', () =>
  phone(
    async (page) => {
      const edit = async (list, n, text) => {
          await page.locator(await nth(page, `#supply-${n}`)).tap();
          await page.tap('#pieceopts');
          await page.tap('#sheet [data-a=editsupply]');
          await page.fill('[id="n-sup.note"]', text);
          await page.locator('[id="n-sup.note"]').blur();
          await page.waitForSelector('#phone:not(.typing)');
          await page.tap('#next');
        },
        { supplies } = await stored(page);
      for (const [tab, fits] of [
        ['hardware', (s) => s.k === 'box'],
        ['paint', (s) => s.k === 'bucket'],
      ]) {
        // prettier-ignore
        const at = supplies.findIndex(fits);
        await lookAt(page, tab);
        await page.tap('#b-start-supplies');
        await edit(tab, at + 1, ' Kitchen <i>wall ');
        assert.equal((await stored(page)).supplies[at].note, 'Kitchen <i>wall');
        assert.match(await page.locator('.summary').innerText(), /Note\s+Kitchen <i>wall/);
        await page.tap('#back');
        assert.match(await page.locator(await nth(page, `#supply-${at + 1} .note`)).innerText(), /Kitchen <i>wall/);
        await page.tap('#search');
        await page.fill('#n-search', 'kitchen');
        assert.equal(await page.locator('#hits .piece').count(), 1);
        await page.tap('#endsearch');
        await edit(tab, at + 1, '');
        assert.equal('note' in (await stored(page)).supplies[at], false);
        await page.tap('#back');
        await page.tap('#back');
      }
      // two that turn out to be the same become one with both notes
      const type = async (k, text) => {
        await page.fill(`[id="n-sup.${k}"]`, text);
        await page.locator(`[id="n-sup.${k}"]`).blur();
        await page.waitForSelector('#phone:not(.typing)');
      };
      await page.tap('#b-start-supplies');
      for (const [size, note] of [
        ['7', 'Kitchen'],
        ['6', 'Hall'],
      ]) {
        await newSupply(page, { name: 'Zebra grey', size });
        await type('note', note);
        await page.tap('#next');
      }
      await page.locator(`#supply-${(await stored(page)).supplies.at(-1).id}`).tap();
      await page.tap('#pieceopts');
      await page.tap('#sheet [data-a=editsupply]');
      await page.tap('#r-u_size');
      await type('amt', '7');
      await page.tap('#next');
      await page.tap('#next');
      await page.tap('#next');
      const zebra = (await stored(page)).supplies.filter((s) => s.name === 'Zebra grey');
      assert.deepEqual(zebra.map((s) => [s.ml, s.q, s.note]), [[7000, 2, 'Kitchen, Hall']]); // prettier-ignore
      await page.tap('#back');
      await openProjects(page);
      await page.tap(await nth(page, '#project-1'));
      assert.match(await page.locator('.summary').innerText(), /Note\s+Nothing entered/);
      await page.tap('#b-editproject-');
      await page.fill('[id="n-np.note"]', 'Ring <b>first');
      await page.locator('[id="n-np.note"]').blur();
      await page.waitForSelector('#phone:not(.typing)');
      await page.tap('#next');
      assert.equal((await stored(page)).projects[0].note, 'Ring <b>first');
      assert.match(await page.locator('.summary').innerText(), /Note\s+Ring <b>first/);
      await page.tap('#back');
      assert.match(await page.locator(await nth(page, '#project-1 .note')).innerText(), /Ring <b>first/);
    },
    { has: 'all' },
  ));

test('supplies come back from a backup, nothing malformed gets through', () =>
  phone(
    async (page) => {
      await openFiles(page);
      const good = {
        k: 'bucket',
        name: '<img src=x onerror=alert(1)>',
        ml: 750,
        q: 2,
        o: 1,
        loc: 'Workshop',
        low: 1,
        ral: '<b>',
        note: 'n'.repeat(400),
      };
      await give(page, backup({ supplies: [good, null, { k: 'x', name: 'a' }, { k: 'bucket', name: 'no size', q: 1 }, { k: 'can', name: 'Can', ml: 400, q: 1, o: 1, ral: '9005' }, { k: 'can', name: 'no size', q: 1 }, { k: 'box', name: 'Screws', q: 1e9, o: 'x', loc: 'nowhere', pic: 'p9', pics: ['p8', 3], len: 'x', d: 1e9, low: 7 }] })); // prettier-ignore
      await page.waitForSelector('#b-doload-');
      assert.match(await page.locator('#view').innerText(), /Supplies now: 0, in the backup: 3/);
      await page.tap('#b-doload-');
      await page.waitForSelector('#wheel .on');
      const [a, can, b] = (await stored(page)).supplies;
      assert.deepEqual([a.q, a.o, a.ml, a.loc, a.low], [2, 1, 750, 'Workshop', 1]);
      assert.equal('ral' in a, false);
      assert.equal(a.note, 'n'.repeat(300));
      assert.deepEqual([can.k, can.ml, can.q, can.o, can.ral], ['can', 400, 1, 1, '9005']);
      assert.deepEqual([b.q, b.o, b.loc, b.pics, b.len, b.d, b.low], [999, 0, '', [], 0, 30, 0]);
      await lookAt(page, 'paint');
      await page.tap('#b-start-supplies');
      assert.match(await page.locator('.supply').first().innerText(), /<img src=x/);
    },
    { has: 'wood' },
  ));

test('swiping the big buttons turns the pills along and opens nothing, adding is always the last button', () =>
  phone(async (page, context) => {
    const touch = await context.newCDPSession(page),
      { y, height } = await page.locator('#b-start-stock').boundingBox(),
      put = (type, x, at = y + 30) =>
        touch.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: at }] }),
      swipe = async (from, to, down = 0) => {
        await put('touchStart', from);
        for (let k = 1; k <= 6; k++) await put('touchMove', from + ((to - from) * k) / 6, y + 30 + (down * k) / 6);
        await put('touchEnd');
        await page.waitForTimeout(450);
        return page.locator('#wheel .on').innerText();
      },
      last = () => page.locator('.page:not([inert]) button').last().innerText();
    assert.match(await last(), /Add a piece/);
    assert.equal(await swipe(300, 150), 'Hardware');
    assert.match(await last(), /Add hardware/);
    const supplies = await page.locator('#b-start-supplies').boundingBox();
    assert.equal(Math.round(supplies.height), Math.round(height), 'the same size as for wood');
    const { x, width } = await page.locator('.page:not([inert])').boundingBox();
    assert.equal(Math.round(x + width / 2), (await page.evaluate(() => innerWidth)) / 2, 'they end in the middle');
    assert.equal(await page.locator('.page:visible').count(), 1);
    assert.equal(await swipe(300, 150), 'Paint');
    assert.equal(await swipe(100, 250), 'Hardware');
    assert.equal(await swipe(200, 230, 120), 'Hardware', 'that was a scroll');
    assert.equal(await swipe(8, 200), 'Hardware', 'from the edge it is the way back');
    assert.equal(await swipe(300, 150), 'Paint');
    await page.tap('#b-start-supplies');
    assert.match(await page.locator('#where').innerText(), /My paint/);
  }));

test('swiping the pills goes round in both directions, and a tiny move or a scroll changes nothing', () =>
  phone(async (page, context) => {
    const touch = await context.newCDPSession(page),
      { y } = await page.locator('#wheel').boundingBox(),
      swipe = async (dx, dy = 0) => {
        const at = (k) => [{ x: 180 + dx * k, y: y + 28 + dy * k }];
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
        for (let k = 1; k <= 6; k++)
          await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(k / 6) });
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(450); // until a tap counts again
        return page.locator('#wheel .on').innerText();
      };
    const seen = [];
    for (const dx of [-90, -90, -90, 90]) seen.push(await swipe(dx));
    assert.deepEqual(seen, ['Hardware', 'Paint', 'Sheet wood', 'Paint']);
    assert.equal(await page.locator('#b-start-find').count(), 0);
    assert.equal(await swipe(0, 90), 'Paint');
    assert.equal(await swipe(5), 'Paint');
    const visible = await page.locator('#wheel button:visible').allInnerTexts();
    assert.deepEqual(visible.sort(), ['Hardware', 'Paint', 'Sheet wood']);
  }));

test('the thickness in drawings is one setting for all of them, and stays after a restart', () =>
  phone(async (page) => {
    const picture = () =>
        page
          .locator('#view canvas.box')
          .first()
          .evaluate((c) => c.toDataURL()),
      fullScreen = async () => {
        await page.tap('#b-start-stock');
        await page.locator('.rows .piece').first().tap();
        await page.waitForSelector('#view canvas[data-big]');
        await page.waitForTimeout(1700); // it has turned into place
        const small = await picture();
        await page.evaluate(() => document.querySelector('[data-a=look]').click());
        await page.waitForSelector('#full canvas');
        assert.equal(await page.locator('#full .seg').count(), 0, 'no switch on the piece');
        const big = await page.locator('#full canvas').evaluate((c) => c.toDataURL());
        await page.tap('#shut');
        await page.tap('#back');
        await page.tap('#back');
        return [small, big];
      };
    const before = await fullScreen();
    await page.tap('#opts');
    await page.tap('#o-settings');
    assert.equal(await page.locator('#real').getAttribute('aria-checked'), 'false');
    await page.waitForTimeout(300);
    const sample = await picture();
    await page.tap('#real');
    await page.waitForTimeout(300);
    assert.notEqual(await picture(), sample, 'the example shows the difference');
    await page.reload();
    await page.waitForSelector('#head');
    assert.equal((await stored(page)).real, 1);
    if ((await stored(page)).v !== 'home') await page.tap('#back');
    const after = await fullScreen();
    assert.notEqual(after[0], before[0]);
    assert.notEqual(after[1], before[1]);
  }));

test('the maintenance checklist: tick, add, remove, fresh every day, and it is in the backup', () =>
  phone(async (page) => {
    const day = 864e5,
      now = Date.now();
    await page.clock.install({ time: now });
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('sheet-stock'));
      for (const x of s.tasks) x.last = 0;
      addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
    });
    await page.reload();
    await page.tap('#opts');
    await page.tap('#o-tasks');
    assert.equal(await title(page), 'Maintenance checklist');
    const names = () => page.locator('.rows b.name').allInnerTexts(),
      ticked = () => page.locator('[role=checkbox][aria-checked=true]').count(),
      first = await names();
    assert.ok(first.includes('Bleed the compressor'));
    // a tick by mistake leaves no date behind
    await page.tap('#task-compressor');
    assert.match(await page.locator('#task-compressor').innerText(), /Done today/);
    await page.tap('#task-compressor');
    assert.match(await page.locator('#task-compressor').innerText(), /Not done yet/);
    const field = page.locator('[id="n-task.text"]');
    await field.fill('Oil <b> the bandsaw');
    await page.tap('#addtask');
    await field.fill('Bleed the Compressor');
    await field.press('Enter');
    assert.ok(await page.locator('.err', { hasText: 'already on the list' }).isVisible());
    await field.fill('');
    await field.evaluate((e) => e.blur());
    await page.waitForSelector('#phone:not(.typing)');
    assert.deepEqual(await names(), ['Oil <b> the bandsaw', ...first]);
    await page.tap('#task-compressor');
    await page.tap('#task-blades');
    assert.equal(await ticked(), 2);
    assert.equal(await page.locator('#bar button').count(), 0, 'no button that could cover the last one');
    // the next day: nothing ticked, the date stays, also when the app was left open (it then starts at home)
    const text = () => page.locator('#task-compressor').innerText();
    await page.clock.setSystemTime(now + day);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForSelector('#b-start-stock');
    await page.tap('#opts');
    await page.tap('#o-tasks');
    assert.equal(await ticked(), 0);
    assert.match(await text(), /Last done yesterday/);
    // ticked and unticked again: the date from before is back
    await page.tap('#task-compressor');
    assert.match(await text(), /Done today/);
    assert.equal(await ticked(), 1);
    await page.tap('#task-compressor');
    assert.match(await text(), /Last done yesterday/);
    assert.equal(await ticked(), 0);
    await page.tap('#b-edittasks-');
    await page.tap('#b-droptask-blades');
    assert.equal((await names()).length, first.length);
    await page.tap('#undoit');
    await page.tap('#b-droptask-blades');
    await page.tap('#b-edittasks-');
    await page.tap('#task-compressor');
    await page.tap('#back');
    await page.tap('#opts');
    assert.match(await page.locator('#o-tasks').innerText(), /1 of 7 done/);
    await page.tap('#o-settings');
    await page.tap('#s-files');
    const kept = (await stored(page)).tasks;
    await give(page, backup());
    await page.tap('#b-doload-');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sheet-stock')).stock.length === 1);
    assert.deepEqual((await stored(page)).tasks, kept, 'an older backup leaves it alone');
    await page.tap('#opts');
    await page.tap('#o-settings');
    await page.tap('#s-files');
    await give(page, backup({ tasks: [kept[0], { id: 'x"y', text: 'no' }, { id: 'a1', text: ' Sweep ' }, 5] }));
    await page.tap('#b-doload-');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sheet-stock')).tasks.length === 2);
    assert.deepEqual(
      (await stored(page)).tasks.map((x) => x.text),
      [kept[0].text, 'Sweep'],
    );
  }));

test('a banana for scale lies on the drawings in lists, bigger on a small piece, and not on the big drawing', () =>
  phone(async (page) => {
    const yellow = (selector) =>
      page.locator(selector).evaluate((c) => {
        const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
        let n = 0;
        for (let i = 0; i < data.length; i += 4)
          if (data[i] > 200 && data[i + 1] > 160 && data[i + 2] < 100 && data[i + 3] > 200) n++;
        return n;
      });
    await page.tap('#b-start-stock');
    const { stock } = await stored(page),
      by = [...stock].sort((a, b) => a.l * a.w - b.l * b.w),
      counts = [];
    for (const p of [by[0], by.at(-1)]) {
      await page.locator(`#p-${p.id}`).scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      counts.push(await yellow(`#p-${p.id} canvas`));
    }
    assert.ok(counts[1] > 0, 'still there on a full sheet');
    assert.ok(counts[0] > counts[1] * 3, `${counts}`);
    await page.tap(`#p-${by[0].id}`);
    await page.waitForSelector('#view canvas[data-big]');
    await page.waitForTimeout(300);
    assert.equal(await yellow('#view canvas[data-big]'), 0);
  }));

test('the bar at the top names the open part of the app, and the page does not repeat it', () =>
  phone(async (page) => {
    for (const [id, name] of Object.entries({
      projects: 'My projects',
      receipts: 'Receipts',
      tasks: 'Maintenance checklist',
      settings: 'App settings',
      sync: 'Sign in',
      presets: 'Materials and locations',
      files: 'Backup and export',
      sawwidth: 'Saw blade width',
      sizereference: 'Size reference',
    })) {
      await page.tap('#opts');
      const inMenu = await page.locator('#o-' + id).count();
      if (!inMenu) await page.tap('#o-settings');
      await page.tap(`#${inMenu ? 'o' : 's'}-${id}`);
      await page.waitForFunction((n) => document.querySelector('#where')?.innerText === n, name);
      const heading = page.locator('#view h1').first();
      assert.equal(await heading.innerText(), name, 'for screen readers');
      assert.ok((await heading.boundingBox()).height <= 1, name + ' only once');
      assert.ok((await page.locator('#where').boundingBox()).height < 30, name + ' on one line');
      if (!inMenu) await page.tap('#back');
      await page.tap('#back');
      await page.waitForSelector('#b-start-stock');
    }
  }));

test('the maintenance checklist starts without dates, and a tick by mistake leaves none', () =>
  phone(
    async (page) => {
      await page.tap('#opts');
      await page.tap('#o-tasks');
      const text = () => page.locator('#task-blades').innerText();
      assert.equal(await page.getByText('Not done yet').count(), 7);
      await page.tap('#task-blades');
      assert.match(await text(), /Done today/);
      await page.tap('#task-blades');
      assert.match(await text(), /Not done yet/);
    },
    { has: 'nothing' },
  ));

test('a ticked item at the bottom stays in view when the button appears', () =>
  phone(
    async (page) => {
      await openFiles(page);
      await give(
        page,
        backup({
          mats: [{ n: 'MDF', t: [19], full: [] }],
          stock: [{ m: 'MDF', t: 19, l: 2000, w: 1000, q: 1, loc: 'Workshop', photos: [] }],
        }),
      );
      await page.tap('#b-doload-');
      await page.waitForSelector('#b-start-stock');
      await newProject(page, 'Shelf', [['600', '300', '6']]);
      await page.tap('#next');
      await page.tap('#next');
      await page.tap('#back');
      await page.tap('#back');
      await page.tap('#b-start-stock');
      await onlyStatus(page, 'reserved');
      await page.tap('#tickoff');
      assert.equal(await page.locator('#bar button').count(), 0);
      // the last one that is fully in view
      const id = await page.evaluate(() => {
        const end = document.querySelector('#view').getBoundingClientRect().bottom;
        return [...document.querySelectorAll('.tick')]
          .filter((x) => x.closest('li').getBoundingClientRect().bottom <= end)
          .at(-1).id;
      });
      await page.locator('#' + id).tap();
      await page.waitForSelector('#bar button');
      await page.waitForFunction(
        (id) =>
          document.getElementById(id).closest('li').getBoundingClientRect().bottom <=
          document.querySelector('#bar').getBoundingClientRect().top,
        id,
      );
    },
    { viewport: { width: 360, height: 600 } },
  ));

test('what opens is a card of its own, what is only ticked is a line, and nothing is cut off', () =>
  phone(async (page) => {
    const gap = () =>
      page.evaluate(() => {
        const [a, b] = [...document.querySelectorAll('.rows > li')].map((x) => x.getBoundingClientRect());
        return Math.round(b.top - a.bottom);
      });
    await page.tap('#b-start-stock');
    assert.ok((await gap()) > 5);
    const cut = await page.evaluate(() =>
      [...document.querySelectorAll('.apart, .apart .cells > *')]
        .filter((x) => x.scrollWidth > x.clientWidth + 1)
        .map((x) => x.innerText),
    );
    assert.deepEqual(cut, []);
    await page.tap('#back');
    await page.tap('#opts');
    await page.tap('#o-tasks');
    assert.equal(await page.locator('.apart').count(), 0);
    assert.equal(await gap(), 0);
  }));
test('the filters stay in one row, and the one tapped last is in full view', () =>
  phone(async (page) => {
    const row = () =>
      page.evaluate(() => {
        const el = document.querySelector('.filters'),
          chips = [...el.children].map((x) => x.getBoundingClientRect());
        return {
          rows: new Set(chips.map((x) => x.top)).size,
          more: el.scrollWidth > el.clientWidth,
          last: chips.at(-1).right <= innerWidth,
        };
      });
    await page.tap('#b-start-stock');
    assert.equal((await row()).rows, 1);
    for (const v of ['m', 't']) {
      await page.locator(`.filters [data-v=${v}]`).tap();
      const choices = page.locator('.ticks button');
      for (let i = 0; i < 3; i++) await choices.nth(i).tap();
      await page.tap('#next');
    }
    await page.locator('.filters [data-v=st]').tap();
    await page.locator('.ticks button').nth(0).tap();
    await page.locator('.ticks button').nth(1).tap();
    await page.tap('#next');
    assert.deepEqual(await row(), { rows: 1, more: true, last: true });
  }));
test('above a big drawing every strip of a card closes with a line, with or without a size', () =>
  phone(async (page) => {
    const open = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.list .apart')]
          .filter((x) =>
            [...x.querySelectorAll('.head, .body, .foot > *')].some(
              (y) => getComputedStyle(y).borderBottomWidth === '0px',
            ),
          )
          .map((x) => x.innerText),
      );
    for (const size of [
      { l: '', w: '' },
      { l: '500', w: '300' },
    ]) {
      await page.evaluate((size) => {
        const s = JSON.parse(localStorage.getItem('sheet-stock'));
        Object.assign(s, { v: 'results', hist: ['home'], find: { ...s.find, m: [], t: [], q: 1, ...size } });
        addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
      }, size);
      await page.reload();
      await page.waitForSelector('.list .apart');
      assert.deepEqual(await open(), []);
    }
  }));
test('the size reference can be changed in App settings, on every small drawing, and stays after a restart', () =>
  phone(async (page) => {
    const picture = async (selector) => {
      await page.locator(selector).first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      return page
        .locator(selector)
        .first()
        .evaluate((c) => c.toDataURL());
    };
    await page.tap('#b-start-stock');
    const banana = await picture('.rows canvas.mini');
    await page.tap('#back');
    await page.tap('#opts');
    await page.tap('#o-settings');
    const samples = [];
    for (const thing of ['banana', 'bat', 'bottle', 'hammer']) {
      await page.tap('#s-sizereference');
      if (thing === 'banana') assert.equal(await page.locator('#ref-banana').getAttribute('aria-checked'), 'true');
      samples.push(await picture(`#ref-${thing} canvas`));
      await page.tap(`#ref-${thing}`);
      await page.tap('#back');
      samples.push(await picture('.setcard > canvas'));
    }
    assert.equal(new Set(samples).size, 8, 'each has a picture of its own, and the example above shows it');
    await page.reload();
    await page.waitForSelector('#head');
    assert.equal((await stored(page)).ref, 'hammer');
    if ((await stored(page)).v !== 'home') await page.tap('#back');
    await page.tap('#b-start-stock');
    assert.notEqual(await picture('.rows canvas.mini'), banana);
  }));

test('share: a piece and a bucket of paint go to the phone as one picture each', () =>
  phone(
    async (page) => {
      await page.addInitScript(() => {
        navigator.canShare = () => true;
        navigator.share = async (d) => {
          const active = navigator.userActivation.isActive,
            im = await createImageBitmap(d.files[0]);
          window.shared = { ...d, files: d.files.map((f) => [f.name, f.type]), active, w: im.width, h: im.height };
        };
      });
      await page.reload();
      await page.tap('#b-start-stock');
      const share = async (menu, entry) => {
        await page.evaluate(() => (window.shared = null));
        await page.locator(menu).first().tap();
        await page.tap(entry);
        await page.waitForFunction(() => window.shared);
        return page.evaluate(() => window.shared);
      };
      const piece = await share('.more', '#c-sharepiece');
      assert.match(piece.text, /^Look at .+ mm\nhttp\S+\/piece\/#m=\S+$/);
      assert.equal(piece.files.length, 1);
      assert.match(piece.files[0][0], /^[\w ,.-]+ \d+ x \d+ x [\d.]+ mm\.jpg$/);
      assert.deepEqual([piece.files[0][1], piece.w, piece.active], ['image/jpeg', 1080, true]);
      assert.ok(piece.h > 600);
      // the list is still there, with nothing changed
      assert.equal((await stored(page)).v, 'stock');
      // from the page of a piece too
      await page.locator('.piece').first().tap();
      assert.equal((await share('#pieceopts', '#c-sharepiece')).files[0][0], piece.files[0][0]);
      // hardware and paint have it in the list and on the page as well
      await page.reload();
      await page.waitForSelector('#pieceopts');
      await page.tap('#back');
      await page.tap('#back');
      await lookAt(page, 'paint');
      await page.tap('#b-start-supplies');
      const bucket = await share('.more', '#u-sharesupply');
      // they have no page, and with text beside it an iPhone would drop the picture
      assert.equal('text' in bucket, false);
      assert.match(bucket.files[0][0], /(litres?|ml)(, RAL \d{4})?\.jpg$/);
      await page.locator('.piece').first().tap();
      assert.equal((await share('#pieceopts', '#u-sharesupply')).files[0][0], bucket.files[0][0]);
    },
    { has: 'all' },
  ));

test('share: the page behind it shows the piece alone, whatever the link says', () =>
  phone(async (page, context) => {
    await page.addInitScript(() => {
      navigator.canShare = () => true;
      navigator.share = async ({ files, ...d }) => void (window.shared = d);
    });
    await page.reload();
    await page.tap('#b-start-stock');
    await page.locator('.more').first().tap();
    await page.tap('#c-sharepiece');
    await page.waitForFunction(() => window.shared);
    const { text, ...rest } = await page.evaluate(() => window.shared),
      [line, link] = text.split('\n'),
      { stock } = await stored(page),
      no = new URLSearchParams(link.split('#')[1]).get('no'),
      p = stock.find((x) => x.no === no);
    assert.deepEqual(rest, {});
    assert.match(line, /^Look at (this piece|these \d+ pieces) of [\d.]+ mm .+, \d+ × \d+ mm$/);
    // nothing that only concerns the workshop
    assert.deepEqual([...new URLSearchParams(link.split('#')[1]).keys()].filter((k) => !'m t l w q no g re d'.split(' ').includes(k)), []); // prettier-ignore

    // somebody else's phone
    const other = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }),
      there = await other.newPage(),
      errors = [];
    there.setDefaultTimeout(5000);
    there.on('pageerror', (e) => errors.push(e.message));
    there.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await there.goto(link);
    assert.equal(await there.locator('h1').innerText(), `${p.l} × ${p.w} mm`);
    const said = await there.locator('dl').innerText();
    for (const x of [p.m, `${p.t} mm`]) assert.ok(said.includes(x), x);
    assert.equal(await there.evaluate(() => localStorage.length), 0);
    // it is painted, and a finger turns it
    const picture = () => there.evaluate(() => document.querySelector('canvas').toDataURL());
    await there.waitForTimeout(1700);
    const before = await picture();
    await there.mouse.move(100, 200);
    await there.mouse.down();
    await there.mouse.move(220, 200, { steps: 4 });
    await there.mouse.up();
    assert.notEqual(await picture(), before);
    // a link somebody made up
    const open = async (hash) => {
      await there.goto('about:blank');
      await there.goto(`${url}piece/#${hash}`);
      return there.locator('#view').innerText();
    };
    assert.match(await open('m=<img src=x onerror=alert(1)>&t=9&l=900&w=600&no=<b>&q=9999'), /<img src=x[^]*1 piece/);
    assert.equal(await there.locator('#view img, .no').count(), 0);
    for (const bad of ['', 'm=MDF', 'm=MDF&t=9&l=900&w=-1', 'm=MDF&t=9&l=1e9&w=5'])
      assert.match(await open(bad), /This link is incomplete/);
    assert.deepEqual(errors, []);
    await other.close();
  }));

const LIST = /^https:\/\/world\.open\w+facts\.org\//;
const answerList = (page, product) =>
  page.route(LIST, (r) =>
    r.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*' },
      json: product ? { status: 1, product } : { status: 0 },
    }),
  );
// the camera sees a drawn box with this barcode
const pointCamera = (page, ground = '#eee', ink = '#111') =>
  page.evaluate(
    ([bars, ground, ink]) => {
      const c = document.createElement('canvas');
      [c.width, c.height] = [640, 480];
      const x = c.getContext('2d'),
        draw = () => {
          x.fillStyle = ground;
          x.fillRect(0, 0, 640, 480);
          x.fillStyle = ink;
          if (!window.lookAway) [...bars].forEach((b, i) => b === '1' && x.fillRect(130 + i * 4, 120, 4, 240));
        };
      setInterval(draw, 50);
      navigator.mediaDevices.getUserMedia = async () => {
        window.cameras = (window.cameras || 0) + 1;
        return (window.lastStream = c.captureStream(20));
      };
    },
    [barsOf(SEEN), ground, ink],
  );

test('a barcode in white on red is read, and one that is known goes on the shopping list without adding any', () =>
  phone(async (page) => {
    await answerList(page, null);
    await pointCamera(page, '#c8102e', '#fff');
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'Satin', size: '2,5', ral: '1016' });
    await page.tap('#next');
    await page.tap('#addhere');
    await page.tap('#b-scan-');
    await page.waitForSelector('#b-scanmine-');
    await page.tap('#b-scanmine-');
    await page.tap('.supply');
    await page.tap('#b-scanbuy-');
    await page.tap('#askmoreq');
    await page.tap('#askgo');
    const s = await supply(page, 'Satin');
    assert.deepEqual([s.q, s.want, s.eans], [1, 2, [SEEN]]);
    // the next time one scan is enough, and it says what is on the list
    await page.tap('#addhere');
    await page.tap('#b-scan-');
    await page.waitForSelector('#b-scanbuy-');
    assert.match(await page.locator('#b-scanbuy-').innerText(), /2 on the shopping list, change/);
  }));

test('a barcode: typed in once with the name from the public list, and from then on one scan is enough', () =>
  phone(async (page) => {
    const asked = [];
    await pointCamera(page);
    page.on('request', (r) => r.url().includes('openfoodfacts') && asked.push(r));
    await answerList(page, { product_name: 'Senkkopf 4 x 40 mm', brands: 'Spax' });
    await lookAt(page, 'hardware');
    await page.tap('#b-startsupply-');
    await page.tap('#b-scan-');
    await page.waitForSelector('#b-scannew-found');
    assert.match(await page.locator('.found').innerText(), /Spax Senkkopf\s+4 × 40 mm[^]*4003530158407/);
    assert.equal(asked.length, 1);
    assert.ok(
      await page.evaluate(() => cameras === 1 && lastStream.getTracks().every((t) => t.readyState === 'ended')),
      'the camera is off again',
    );
    assert.equal(asked[0].headers().referer, undefined, 'only the number is sent');
    await page.tap('#b-scannew-found');
    await page.tap('#b-kind-screws');
    assert.equal(await page.inputValue('[id="n-sup.len"]'), '40');
    await page.tap('#next');
    assert.equal(
      await page.locator('#b-head-sunk').getAttribute('aria-pressed'),
      'true',
      'the name on the box says so',
    );
    await page.tap('#next');
    await page.tap('#b-supplyloc-');
    assert.equal(await page.inputValue('[id="n-sup.name"]'), 'Spax Senkkopf');
    await page.fill('[id="n-sup.name"]', 'Spax');
    await page.locator('[id="n-sup.name"]').blur();
    await page.waitForSelector('#phone:not(.typing)');
    await page.tap('#next');
    await page.tap('#next');
    let s = await supply(page, 'Spax');
    assert.deepEqual([s.k, s.d, s.len, s.q, s.eans], ['box', 4, 40, 1, [SEEN]]);
    // the next box, scanned from the other list
    await page.tap('#back');
    await lookAt(page, 'paint');
    await page.tap('#b-startsupply-');
    await page.tap('#b-scan-');
    await page.waitForSelector('#b-addtwin-more');
    assert.equal(asked.length, 1, 'a known barcode is not looked up');
    await page.tap('#plus');
    await page.tap('#next');
    s = await supply(page, 'Spax');
    assert.equal(s.q, 3);
    assert.equal(await page.locator('.supply').count(), 1, 'back on the list of hardware');
    await page.tap('#undoit');
    assert.equal((await supply(page, 'Spax')).q, 1);
  }));

test('a barcode on something that is on the list already, and the same one on another colour', () =>
  phone(async (page) => {
    await answerList(page, null);
    await pointCamera(page);
    await lookAt(page, 'paint');
    await newSupply(page, { name: 'Satin', size: '2,5', ral: '1016' });
    await page.tap('#next');
    await page.tap('#addhere');
    await page.tap('#b-scan-');
    await page.waitForSelector('#b-scanmine-');
    await page.waitForFunction(() => /No name found/.test(document.querySelector('.found').innerText));
    await page.tap('#b-scanmine-');
    await page.tap('.supply');
    // straight on to the next, which is the same tin
    await page.tap('#b-addtwin-more');
    await page.waitForTimeout(1500);
    assert.match(
      await page.locator('#view').innerText(),
      /Scan the next one\s+Added 1 bucket to Satin/,
      'the tin still in the picture is not added again',
    );
    await page.evaluate(() => (window.lookAway = 1));
    await page.waitForTimeout(1500);
    await page.evaluate(() => (window.lookAway = 0));
    await page.waitForSelector('#b-scandifferent-');
    assert.equal((await supply(page, 'Satin')).q, 2);
    await page.tap('#b-scandifferent-');
    await page.tap('#b-painttype-');
    assert.equal(await page.inputValue('[id="n-sup.amt"]'), '2.5');
    await page.tap('#next');
    await page.fill('[id="n-sup.ral"]', '7016');
    await page.locator('[id="n-sup.ral"]').blur();
    await page.waitForSelector('#phone:not(.typing)');
    await page.tap('#next');
    await page.tap('#next');
    await page.tap('#b-supplyloc-');
    assert.equal(await page.inputValue('[id="n-sup.name"]'), 'Satin');
    await page.tap('#next');
    await page.tap('#next');
    assert.deepEqual(
      (await stored(page)).supplies.map((s) => [s.ral, s.eans]),
      [
        ['1016', [SEEN]],
        ['7016', [SEEN]],
      ],
    );
    await page.tap('#addhere');
    await page.tap('#b-scan-');
    await page.waitForSelector('[data-a=scanpick]');
    assert.equal(await page.locator('[data-a=scanpick]').count(), 2);
  }));

test('without the camera: a photo or the number itself, and a wrong number is refused', () =>
  phone(async (page) => {
    await page.route(LIST, (r) =>
      r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '{}' }),
    );
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
    });
    await lookAt(page, 'paint');
    await page.tap('#b-startsupply-');
    await page.tap('#b-scan-');
    await page.waitForFunction(() => /not allowed/.test(document.querySelector('#view').innerText));
    await page.tap('#b-typecode-');
    await page.fill('[id="n-sup.code"]', '4003530158408');
    await page.locator('[id="n-sup.code"]').press('Enter');
    assert.match(await page.locator('.err').innerText(), /isn’t right/);
    await page.tap('#back');
    const photo = await page.evaluate((bars) => {
      const c = document.createElement('canvas');
      c.width = 800;
      c.height = 500;
      const x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, 800, 500);
      x.fillStyle = '#000';
      [...bars].forEach((b, i) => b === '1' && x.fillRect(160 + i * 5, 100, 5, 300));
      return c.toDataURL('image/png').split(',')[1];
    }, barsOf(SEEN));
    await page.setInputFiles('#barsphoto', {
      name: 'b.png',
      mimeType: 'image/png',
      buffer: Buffer.from(photo, 'base64'),
    });
    await page.waitForSelector('#b-scannew-');
    assert.match(await page.locator('.found').innerText(), /4003530158407/);
  }));

test('statistics: pie, charts and facts, and nothing made up without any stock', () =>
  phone(
    async (page) => {
      // once a day below the logo, and it moves nothing
      await page.waitForSelector('#fact');
      const room = await page.evaluate(() => [document.querySelector('#fact').getBoundingClientRect().bottom, document.querySelector('#wheel').getBoundingClientRect().top]); // prettier-ignore
      assert.ok(room[0] <= room[1] + 12, String(room));
      await page.reload();
      await page.waitForSelector('#b-start-stock');
      assert.equal(await page.locator('#fact').count(), 0);

      await page.tap('#opts');
      await page.tap('#o-statistics');
      assert.ok((await page.locator('.pie li').count()) >= 4);
      const fact = () => page.locator('.didyou p').innerText(),
        first = await fact();
      await page.locator('[data-a=otherfact]').tap();
      assert.notEqual(await fact(), first);
      const said = () => page.locator('.readout').first().innerText();
      assert.match(await said(), /^Busiest: .*22 changes$/i, 'the hardware and paint, all entered on one day');
      await page.locator('.plot').first().locator('g').nth(3).tap();
      assert.match(await said(), /day \d+ \w+, /);
      for (const v of ['weeks', 'months']) {
        await page.tap(`#period-${v}`);
        assert.match(await said(), /^Busiest: /);
      }
      assert.equal(await page.locator('.chart').count(), 1);
      assert.deepEqual((await stored(page)).days, []);
      await page.tap('#back');

      await page.evaluate(() => {
        const s = { ...JSON.parse(localStorage.getItem('sheet-stock')), stock: [], supplies: [], projects: [] };
        addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
      });
      await page.reload();
      await page.tap('#opts');
      await page.tap('#o-statistics');
      assert.equal(await page.locator('.pie').count(), 0);
      assert.equal(await said(), 'Nothing changed so far');
      assert.equal(await page.locator('.chart').count(), 1);
    },
    { has: 'all' },
  ));

test('what is used is noted for the day, and Undo takes it back', () =>
  phone(async (page) => {
    const s = await stored(page);
    const own = { id: 1, m: 'MDF', t: 6, l: 1000, w: 500, g: 0, q: 1, loc: 'Workshop', photos: [], note: '', on: 1, no: 'M1' }; // prettier-ignore
    const jar = { id: 7, k: 'bucket', name: 'Oil', q: 1, o: 1, ml: 750, len: 0, d: 0, loc: '', no: '', pics: [], low: 0, on: 1 }; // prettier-ignore
    Object.assign(s, { stock: [own], supplies: [jar], sid: 7, tab: 'paint', v: 'supply', hist: ['home'] });
    await page.evaluate((s) => addEventListener('pagehide', () => localStorage.setItem('sheet-stock', s)), JSON.stringify(s)); // prettier-ignore
    await page.reload();
    await page.waitForSelector('#pieceopts');
    await onPage(page, '#u-emptied');
    const day = async () => (await stored(page)).days.map((x) => x.s);
    assert.deepEqual(await day(), [{ '7|750': -1 }]);
    // the message lies on top of the card, whatever reaches down to it
    const onTop = await page.evaluate(() => {
      document.querySelector('.summary').style.paddingBottom = '400px';
      const r = document.querySelector('#undoit').getBoundingClientRect();
      return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).id;
    });
    assert.equal(onTop, 'undoit');
    await page.tap('#undoit');
    assert.deepEqual(await day(), [{}]);
  }));

test('the main menu covers the whole screen, scrolls where that is short, and closes with ✕ and the back button', async () => {
  for (const viewport of [
    { width: 360, height: 740 },
    { width: 320, height: 400 },
  ])
    await phone(
      async (page) => {
        const { width, height } = viewport,
          closed = () => page.waitForSelector('#sheet[open]', { state: 'detached' });
        await page.tap('#opts');
        await page.waitForTimeout(300);
        assert.deepEqual(await page.locator('#sheet').boundingBox(), { x: 0, y: 0, width, height });
        await page.tap('#shutmenu');
        await closed();
        await page.tap('#opts');
        await page.goBack();
        await closed();
        assert.equal((await stored(page)).v, 'home');
        await page.tap('#opts');
        const last = page.locator('#o-sync');
        await last.scrollIntoViewIfNeeded();
        assert.ok(await last.evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight), 'the last entry can be seen'); // prettier-ignore
        await last.tap();
        await page.waitForSelector('#signin');
      },
      { viewport },
    );
});
test('App settings show their pictures without any stock, and each control does what it says', () =>
  phone(async (page) => {
    await page.evaluate(() => {
      const s = { ...JSON.parse(localStorage.getItem('sheet-stock')), stock: [], smp: null };
      addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
    });
    await page.reload();
    await page.tap('#opts');
    await page.tap('#o-settings');
    const painted = (selector) =>
      page.waitForFunction((s) => {
        const c = document.querySelector(s);
        return c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data[3] === 255;
      }, selector);
    await painted('.setcard > canvas');
    await page.tap('#s-sizereference');
    for (const thing of ['banana', 'bat', 'bottle', 'hammer']) await painted(`#ref-${thing} canvas`);
    await page.tap('#back');
    // the switch is on while there is a fun fact
    assert.equal(await page.locator('#dailyfact').getAttribute('aria-checked'), 'true');
    await page.tap('#dailyfact');
    assert.equal(await page.locator('#dailyfact').getAttribute('aria-checked'), 'false');
    assert.equal((await stored(page)).nofact, 1);
  }));

test('the privacy page is offered only once it says who is responsible', () =>
  phone(async (page) => {
    const named = !/const OPERATOR = \{ name: '', email: '' \}/.test(await page.content());
    await page.tap('#opts');
    await page.tap('#o-settings');
    assert.equal(await page.locator('#s-privacy').count(), named ? 1 : 0);
  }));

test('a phone in use stays English, whatever its own language, until App settings switch it', () =>
  phone(
    async (page) => {
      const lang = () => page.locator('html').getAttribute('lang');
      const names = async () => (await stored(page)).stock.map((p) => [p.m, p.loc, p.note]);
      const before = await names();
      // as every phone was before there were languages
      await page.evaluate(() => localStorage.removeItem('sheet-stock-language'));
      await page.reload();
      assert.equal(await lang(), 'en');
      const switchTo = async (id) => {
        await page.tap('#opts');
        await page.tap('#o-settings');
        await page.tap('#s-language');
        await Promise.all([page.waitForEvent('load'), page.tap(`[data-a=speak][data-v=${id}]`)]);
      };
      await switchTo('de');
      assert.equal(await lang(), 'de');
      await page.reload();
      assert.equal(await lang(), 'de');
      assert.deepEqual(await names(), before); // nothing saved is translated
      while (await page.locator('#back').count()) await page.tap('#back');
      await page.tap('#b-start-stock');
      assert.match(await page.locator('#view').innerText(), /Birke Multiplex/);
      while (await page.locator('#back').count()) await page.tap('#back');
      await switchTo('en');
      assert.equal(await lang(), 'en');
    },
    { locale: 'de-DE' },
  ));

test('a new phone follows its own language, and the first page has a link to the other one', () =>
  phone(
    async (page) => {
      assert.equal(await page.locator('html').getAttribute('lang'), 'de');
      await Promise.all([page.waitForEvent('load'), page.tap('[data-a=speak]')]);
      assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    },
    { has: 'new', locale: 'de-DE' },
  ));

test('several alike: a tap brings the next board to the top, with its own cuts, in 3D and on the plan', () =>
  phone(
    async (page) => {
      await setState(page, (s) => {
        const ply = { m: 'Birch ply', t: 18 };
        s.stock = [
          { ...ply, id: 501, l: 1200, w: 600, q: 4, loc: 'Workshop', note: '', photos: [], no: 'P33', on: 1 },
          { ...ply, id: 502, l: 900, w: 500, q: 1, loc: 'Workshop', note: '', photos: [], no: 'P34', on: 1 },
          { ...ply, id: 503, l: 1000, w: 500, q: 12, loc: 'Workshop', note: '', photos: [], no: 'P35', on: 1 },
        ];
        const part = (id, l, w) => ({ ...ply, id, name: 'Part', l, w, q: 1, cut: 0, got: 0, buy: 0 });
        s.projects = [{ ...s.projects[0], done: 0, let: 'MB', parts: [part(1, 500, 300), part(2, 600, 400)] }];
        s.projects[0].plan = [
          { p: 501, cuts: [[0, 0, 500, 300, 1]], e: 2 },
          { p: 501, cuts: [[0, 0, 600, 400, 2]], e: 4 },
        ];
      });
      const box = page.locator('#view canvas.box[data-big]'),
        // what is written on the one on top, what the button says, how long its cuts are, and the dot that is lit
        top = async () => [
          await box.getAttribute('data-no'),
          (await page.locator('#pile .plate').innerText()).trim(),
          JSON.parse((await box.getAttribute('data-held')) || '[]').map((c) => c[2]),
          await page.locator('#pile .dots i').evaluateAll((a) => a.findIndex((i) => i.className === 'on')),
        ],
        still = () => page.waitForFunction(() => !document.querySelector('canvas.shuffling'));
      await page.tap('#b-start-stock');
      await page.tap('#p-501');
      assert.deepEqual(await top(), ['P33-2', 'P33-2', [500], 0], 'the ones with cuts come first');
      await page.tap('#pile');
      assert.equal(await page.locator('canvas.shuffling').count(), 1, 'it goes around the pile');
      assert.deepEqual(await top(), ['P33-4', 'P33-4', [600], 1]);
      await still();
      const high = () => page.locator('.drawtools').evaluate((e) => e.offsetTop),
        before = await high();
      await page.tap('#pile');
      await page.tap('#pile'); // without waiting
      assert.deepEqual(await top(), ['P33-3', 'P33-3', [], 3], 'then the free ones');
      assert.equal(await high(), before, 'nothing below moves');
      await still();
      // the one he went to is the one suggested, and another tap takes its place
      await page.tap('#reserve');
      const pressed = () => page.locator('.boards [aria-pressed=true] .plate').allInnerTexts();
      assert.deepEqual(await pressed(), ['P33-3']);
      await page.tap('#board-1');
      assert.deepEqual(await pressed(), ['P33-1']);
      await page.goBack();
      await page.waitForFunction(() => !document.querySelector('#sheet').open);
      // the cutting plan goes through them too, also those without a cut
      await page.tap('.planswitch');
      assert.equal(await box.getAttribute('data-plan'), 'flat');
      await page.tap('#pile');
      assert.deepEqual(await top(), ['P33-2', 'P33-2', [500], 0], 'and around again');
      assert.equal(await box.getAttribute('data-plan'), 'flat');
      await page.tap('.planswitch');
      // in full screen as well, and the page follows
      await page.tap('#enlarge');
      const full = page.locator('#full canvas.box');
      await page.tap('#fullpile');
      assert.equal(await full.getAttribute('data-no'), 'P33-4');
      assert.match(await full.getAttribute('data-held'), /600,400/);
      const saw = page.locator('#full .saw');
      assert.equal(await saw.isVisible(), true);
      await page.tap('#fullflat');
      await page.tap('#fullpile');
      assert.equal(await saw.isVisible(), false, 'nothing is cut from this one');
      assert.deepEqual([await full.getAttribute('data-no'), await full.getAttribute('data-plan')], ['P33-1', 'flat']);
      await page.tap('#fullflat');
      await page.tap('#shut');
      await page.waitForSelector('#view canvas.box[data-no="P33-1"]');
      assert.deepEqual(await top(), ['P33-1', 'P33-1', [], 2]);
      // somewhere else and back: the first is on top again, also as a stack
      await page.tap('#pile');
      await page.tap('#back');
      await page.tap('#deckswitch');
      await page.tap('#deckswitch');
      await page.tap('#p-501');
      assert.equal((await top())[0], 'P33-2');
      await page.tap('#back');
      await page.tap('#p-502');
      assert.equal(await page.locator('#pile').count(), 0, 'a single one has nothing to go through');
      await page.tap('#back');
      await page.tap('#p-503');
      await page.tap('#pile');
      assert.match(await page.locator('#pile').innerText(), /P35-2\s*2 of 12/);
    },
    { has: 'all' },
  ));

test('several alike: each has a label of its own, and he says which one is used or reserved', () =>
  phone(
    async (page) => {
      const shot = (name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }),
        five = {
          id: 501,
          m: 'MDF',
          t: 19,
          l: 900,
          w: 400,
          q: 5,
          loc: 'Workshop',
          note: '',
          photos: [],
          no: 'M33',
          on: 1,
        };
      await setState(page, (s) => {
        s.stock = [{ id: 501, m: 'MDF', t: 19, l: 900, w: 400, q: 5, loc: 'Workshop', note: '', photos: [], no: 'M33', on: 1 }]; // prettier-ignore
        s.projects = s.projects.slice(0, 1).map((pr) => ({ ...pr, done: 0, parts: [], plan: [] }));
      });
      const now = async () => (await stored(page)).stock.find((p) => p.id === five.id),
        pressed = async () =>
          (await page.locator('.boards [aria-pressed=true] .plate').allInnerTexts()).map((t) => t.trim());
      await page.tap('#b-start-stock');
      assert.match(await page.locator('#p-501 .plate').innerText(), /M33$/, 'in the list they stay one entry');
      await page.tap('#p-501');
      assert.match(await page.locator('.summary').innerText(), /Sheets in this stack\s+M33-1/);
      await shot('1-page');
      // one is reserved: the third
      await page.tap('#reserve');
      assert.deepEqual(await pressed(), ['M33-1']);
      await page.tap('#board-3');
      assert.deepEqual(await pressed(), ['M33-3'], 'it takes the place of the one suggested');
      await shot('2-reserve');
      await page.tap('#askgo');
      assert.equal((await stored(page)).projects[0].plan[0].e, 3);
      assert.match(await page.locator('.rows', { has: page.locator('[id^=line-]') }).innerText(), /M33-3/);
      await shot('3-reserved');
      // two are used: the suggested one and the fifth
      await page.tap('#use');
      await page.tap('#ask-0');
      assert.deepEqual(await pressed(), ['M33-1']);
      await page.tap('#askmoreq');
      assert.deepEqual(await pressed(), ['M33-1', 'M33-2']);
      await page.tap('#board-5');
      assert.deepEqual(await pressed(), ['M33-1', 'M33-5']);
      await shot('4-use');
      await page.tap('#askgo');
      assert.match(await page.locator('.summary').innerText(), /M33-1, M33-5/);
      await shot('5-used');
      assert.deepEqual([(await now()).q, (await now()).gone], [3, [1, 5]]);
      assert.deepEqual((await stored(page)).uses.at(-1).ends, [1, 5]);
      await page.tap('#b-finish-');
      // a number read off the wood
      while ((await stored(page)).v !== 'stock') await page.tap('#back');
      await page.tap('#search');
      for (const [text, hits] of [['M33-4', 1], ['m33 - 4', 1], ['M33-5', 0], ['M33', 1], ['33', 1]]) {
        await page.fill('#n-search', text);
        assert.equal(await page.locator('#hits [id="p-501"]').count(), hits, text);
      } // prettier-ignore
      await page.fill('#n-search', '');
      // one more by editing: a number that was never there
      await page.tap('#p-501');
      await page.locator('[data-a=edit]').first().tap();
      await setState(page, (s) => (s.form.q = 4));
      await page.tap('#next');
      assert.match(await page.locator('#undo').innerText(), /New: M33-6/);
      assert.match(await page.locator('.summary').innerText(), /M33-2/);
      for (const e of [4, 6, 3]) {
        await page.tap('#pile');
        assert.match(await page.locator('#pile').innerText(), new RegExp(`M33-${e}$`), 'the reserved one comes last');
      }
      assert.equal((await stored(page)).projects[0].plan[0].e, 3);
    },
    { has: 'all' },
  ));

test('one more of a piece that was the only one: the new one is the second', () =>
  phone(async (page) => {
    await setState(page, (s) => (s.stock = []));
    await addFullSheet(page);
    await page.tap('#b-start-add');
    await page.tap('#b-am-MDF');
    await page.tap('#b-at-6');
    await page.locator('[data-a=full]').first().tap();
    await page.locator('[data-a=al]').first().tap();
    await page.tap('#next');
    await page.tap('#next');
    await page.waitForSelector('.write');
    const text = await page.locator('.write').innerText();
    assert.match(text, /M\d+-2/);
    assert.match(text, /The one you had is M\d+-1 now/);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/6-added.png` });
  }));

test('another type keeps the colour and sheen until it is saved, and says what goes then', () =>
  phone(async (page) => {
    await setState(page, (s) => {
      s.supplies = [{ id: 71, k: 'tin', name: 'Door', q: 1, o: 0, ml: 750, len: 0, d: 0, loc: '', no: '', pics: [], low: 0, type: 'lacquer', sheen: 'satin', ral: '3001' }]; // prettier-ignore
    });
    await lookAt(page, 'paint');
    await page.tap('#b-start-supplies');
    await page.tap('.supply');
    await onPage(page, '#u-editsupply');
    const become = async (type) => {
        await page.tap('#r-u_type');
        await page.tap(`#b-painttype-${type}`);
      },
      lost = () => page.locator('.lost').allInnerTexts();
    assert.deepEqual(await lost(), []);
    await become('clear');
    assert.deepEqual(await lost(), ['Removed when you save: RAL\u00a03001 Signal red']);
    await become('primer');
    assert.deepEqual(await lost(), ['Removed when you save: Satin']);
    await become('lacquer');
    assert.deepEqual(await lost(), []);
    assert.match(await page.locator('.check').innerText(), /RAL 3001[^]*Satin/);
    await become('clear');
    await page.tap('#next');
    const { type, ral, sheen, had } = await supply(page, 'Door');
    assert.deepEqual([type, ral, sheen, had], ['clear', 'clear', 'satin', undefined]);
  }));

test('what it is comes first: a stain has wood tones and no sheen, a clear lacquer is never asked for a colour', () =>
  phone(async (page) => {
    await lookAt(page, 'paint');
    await page.tap('#b-startsupply-');
    await page.tap('#b-painttype-clear');
    assert.match(await page.locator('#where').innerText(), /Step 2 of 6/);
    await closeKeyboard(page);
    await page.tap('#next');
    // each answer shows how it looks
    for (const v of ['matt', 'satin', 'semi', 'high'])
      assert.equal(await page.locator(`#b-sheen-${v} .ral.shine.${v}`).count(), 1, v);
    await page.tap('#b-sheen-matt');
    await page.tap('#b-sheen-satin');
    await page.tap('#b-base-water');
    await page.tap('#next');
    await page.tap('#b-supplyloc-');
    await closeKeyboard(page);
    await page.tap('#b-namebycolour-');
    assert.doesNotMatch(await page.locator('.check').innerText(), /Colour/);
    await page.tap('#next');
    const { type, sheen, base, ral } = await supply(page, 'Clear lacquer');
    assert.deepEqual([type, sheen, base, ral], ['clear', 'satin', 'water', 'clear']);
    assert.equal(await page.locator('.supply .ral.shine.satin').count(), 1);
    assert.match(await page.locator('.supply').innerText(), /Clear lacquer\s+Satin/);
    assert.doesNotMatch(await page.locator('.supply').innerText(), /Colourless/);
    // a stain
    await page.tap('#addhere');
    await page.tap('#b-painttype-stain');
    await closeKeyboard(page);
    assert.equal(await page.inputValue('[id="n-sup.amt"]'), '750', 'what is for wood comes in tins');
    await page.tap('#next');
    assert.equal(await page.locator('#ralnow [data-a=picktone]').count(), 15);
    assert.equal(await page.locator('#ral-clear').count(), 0);
    assert.match(await page.locator('#tone-walnut i').evaluate((x) => getComputedStyle(x).backgroundImage), /^url/);
    await page.tap('#b-tones-');
    assert.equal(await page.locator('[id="n-sup.ral"]').count(), 1, 'a RAL code is still possible');
    await page.tap('#b-tones-');
    await page.tap('#tone-walnut');
    assert.equal(await page.locator('[data-a=sheen]').count(), 0);
    await page.tap('#next');
    await page.tap('#b-supplyloc-');
    await closeKeyboard(page);
    await page.tap('#b-namebycolour-');
    await page.tap('#next');
    const stain = await supply(page, 'Walnut');
    assert.deepEqual([stain.type, stain.tone, 'ral' in stain, 'sheen' in stain], ['stain', 'walnut', false, false]);
    // found as a brown, and by what it is
    await page.tap('#b-spick-c');
    await page.tap('#k-brown');
    await page.tap('#next');
    assert.deepEqual(await page.locator('.supply b').allInnerTexts(), ['Walnut']);
    await page.tap('#b-spick-c');
    await page.tap('#k-brown');
    await page.tap('#next');
    await page.tap('#b-spick-y');
    assert.equal(await page.locator('#view [id^=k-]').count(), 2, 'only the types that are there');
    await page.tap('#k-clear');
    await page.tap('#next');
    assert.deepEqual(await page.locator('.supply b').allInnerTexts(), ['Clear lacquer']);
    await page.tap('.supply');
    assert.match(
      await page.locator('.summary').innerText(),
      /Type\s+Clear lacquer[^]*Base\s+Water-based\s+Sheen\s+Satin/,
    );
    // words of the maker instead of a card
    await onPage(page, '#u-editsupply');
    await page.tap('#r-u_type');
    await page.tap('#b-painttype-glaze');
    await page.tap('#r-u_ral');
    await page.tap('#b-noral-');
    await page.fill('[id="n-sup.col"]', 'Osmo 3164 Eiche');
    await closeKeyboard(page);
    await page.tap('#next');
    assert.equal(await page.locator('#r-u_ral .tone').count(), 1);
    await page.tap('#next');
    const now = await supply(page, 'Clear lacquer');
    assert.deepEqual([now.type, now.col, 'ral' in now], ['glaze', 'Osmo 3164 Eiche', false]);
  }));

// Each cell of a card draws its own thin line, so the lines are whole as long as the cells leave no hole. Says where there is one
const holesIn = (page) =>
  page.locator('.summary dl, .apart .cells, #deckcard, .card > dl').evaluateAll((grids) =>
    grids.flatMap((grid) => {
      const all = grid.getBoundingClientRect(),
        cells = [...grid.children].map((x) => x.getBoundingClientRect()),
        // from cell to cell down the card, and in each height whether they reach from one side to the other
        edges = [...new Set(cells.flatMap((c) => [c.top, c.bottom]))].sort((a, b) => a - b),
        rows = edges.slice(1).flatMap((y, i) => (y - edges[i] > 3 ? [(y + edges[i]) / 2] : []));
      return rows.flatMap((y) => {
        let x = all.left;
        for (const c of cells.filter((c) => c.top < y && c.bottom > y).sort((a, b) => a.left - b.left))
          if (c.left <= x + 2) x = Math.max(x, c.right);
        return x < all.right - 2
          ? [`${grid.innerText.replace(/\s+/g, ' ')}: ends at ${x - all.left} of ${all.width}`]
          : [];
      });
    }),
  );
test('the thin lines on cards never break, whatever a card has to say', async () => {
  // one paint for every mix of what can be known about it
  const everyMix = (now) => {
    const paint = now.supplies.find((s) => s.ml),
      hinge = now.supplies.find((s) => s.k === 'piece'),
      more = [];
    for (const type of ['', 'wall', 'stain'])
      for (const ral of ['', '3001'])
        for (const loc of ['', 'Workshop'])
          more.push({ ...paint, type, ral, loc, col: '', base: type && 'water', q: 2, eans: ral ? [SEEN] : [] });
    more.push({ ...hinge, loc: '', eans: [SEEN] });
    const plain = now.stock.find((p) => p.no); // several alike have a row for their numbers
    return {
      supplies: [...now.supplies, ...more.map((s, i) => ({ ...s, pics: s.pics || [], name: `Mix ${i}`, id: 9e9 + i }))],
      stock: [...now.stock, { ...plain, id: 9e9 + 99, no: 99, q: 3 }],
    };
  };
  const look = async (page, guest) => {
    const whole = async (what) => {
      assert.ok(await page.locator('.summary dl > div, .apart .cells > span, #deckcard > span').count(), what);
      for (const width of [320, 360, 412]) {
        await page.setViewportSize({ width, height: 740 });
        assert.deepEqual(await holesIn(page), [], `${what}, ${width} wide${guest ? ', as a guest' : ''}`);
      }
    };
    const show = async (more) => {
      await page.evaluate(
        ([more, slot]) => {
          const s = { ...JSON.parse(localStorage.getItem(slot)), hist: ['home'], ...more };
          addEventListener('pagehide', () => localStorage.setItem(slot, JSON.stringify(s)));
        },
        [more, guest ? 'sheet-stock-guest-x' : 'sheet-stock'],
      );
      await page.reload();
      await page.waitForSelector('.summary, .apart, #deckcard b');
    };
    const { supplies, stock, projects } = await stored(page);
    for (const s of supplies.filter((s) => !guest || s.id >= 9e9 - 1))
      if (/^Mix/.test(s.name) || !s.ml) {
        await show({ v: 'supply', sid: s.id, tab: s.ml ? 'paint' : 'hardware' });
        await whole(`the page of ${s.name} ${JSON.stringify(s)}`);
      }
    for (const p of [stock[0], stock.at(-1)]) {
      await show({ v: 'piece', id: p.id, tab: 'wood' });
      await whole(`the page of a piece, ${p.q} of it`);
      if (await page.locator('#showall').count()) {
        await page.tap('#showall');
        await whole(`the page of a piece, ${p.q} of it, all shown`);
      }
    }
    if (!guest) {
      await show({ v: 'project', pr: projects[0].id, tab: 'wood' });
      await whole('the page of a project');
      await show({ v: 'projects', tab: 'wood' });
      await whole('My projects');
    }
    for (const deck of [0, 1]) {
      await show({ v: 'stock', tab: 'wood', deck });
      await whole(`My stock, ${deck ? 'stack' : 'cards'}`);
      await show({ v: 'supplies', tab: 'paint', deckPaint: deck });
      await whole(`My paint, ${deck ? 'row' : 'cards'}`);
    }
    await show({ v: 'supplies', tab: 'hardware' });
    await whole('My hardware');
    for (const q of [1, 4]) {
      await show({ v: 'results', tab: 'wood', find: { m: [], t: [], l: '500', w: '300', q, got: 0 } });
      await whole(`Find, ${q} of a size`);
    }
  };
  await phone(
    async (page, context) => {
      await setState(page, `(s) => Object.assign(s, ${JSON.stringify(everyMix(await stored(page)))})`);
      await look(page);
      // somebody who may only look sees fewer facts, so other cells end up alone. The server never answers here
      await context.route(/googleapis/, () => {});
      await page.evaluate(() => {
        const s = JSON.parse(localStorage.getItem('sheet-stock'));
        localStorage.setItem('sheet-stock-guest-x', JSON.stringify({ ...s, sync: { guest: 1, ws: 'x', name: 'Workshop', uid: 'u', email: 'a@b.c', refresh: 'r', base: {} } })); // prettier-ignore
        localStorage.setItem('sheet-stock-looking', 'x');
      });
      await look(page, 1);
    },
    { has: 'all' },
  );
});

test('hardware has a kind, screws have a head and a drive, and nails have neither', () =>
  phone(async (page) => {
    await lookAt(page, 'hardware');
    await page.tap('#b-startsupply-');
    await page.tap('#b-kind-screws');
    assert.match(await page.locator('#where').innerText(), /Step 2 of 6/);
    await page.fill('[id="n-sup.len"]', '50');
    await page.fill('[id="n-sup.d"]', '4');
    await page.fill('[id="n-sup.per"]', '250');
    await closeKeyboard(page);
    await page.tap('#is-nails');
    assert.match(await page.locator('#where').innerText(), /Step 2 of 5/, 'nails are not asked for a head');
    await page.tap('#next');
    assert.match(await page.locator('h1').innerText(), /location/);
    await page.tap('#back');
    await page.tap('#is-screws');
    await page.tap('#next');
    await page.tap('#b-head-sunk');
    await page.tap('#b-drive-pozi');
    await page.tap('#b-drive-torx');
    await page.tap('#next');
    await page.tap('#b-supplyloc-');
    assert.equal(await page.inputValue('[id="n-sup.name"]'), 'Screws');
    await page.tap('#next');
    await page.tap('#next');
    let s = await supply(page, 'Screws');
    assert.deepEqual([s.k, s.kind, s.head, s.drive, s.per], ['box', undefined, 'sunk', 'torx', 250]);
    assert.match(await page.locator('.supply').innerText(), /250 in one box/);
    await page.waitForSelector('.supply .tub[src^="data:"]'); // the small drawing of the box
    assert.match(await page.locator('.supply').innerText(), /Counter\u00adsunk\s+Torx TX/);
    // a single piece: its kind is the first answer, and on the card only where the name doesn't say it
    await page.tap('#addhere');
    await page.tap('#b-kind-magnets');
    await page.fill('[id="n-sup.name"]', 'Blum 955');
    await closeKeyboard(page);
    await page.tap('#next');
    await page.tap('#b-supplyloc-');
    await page.tap('#next');
    assert.match(await page.locator('.supply', { hasText: 'Blum' }).innerText(), /Magnets/);
    // the filters; the head only counts where there can be screws
    await page.tap('#b-spick-h');
    assert.equal(await page.locator('.ticks button').count(), 1, 'only what he has');
    await page.tap('#k-sunk');
    await page.tap('#next');
    assert.equal(await page.locator('.supply').count(), 1);
    await page.tap('#b-spick-k');
    await page.tap('#k-magnets');
    await page.tap('#next');
    assert.equal(await page.locator('#b-spick-h').count(), 0);
    assert.match(await page.locator('.supply').innerText(), /Blum/);
    await page.tap('#b-sall-');
    // made into nails: the name follows, what goes is named, and it goes only on saving
    await page.tap('.supply:has-text("Blum")');
    await page.waitForSelector('.summary');
    assert.equal(await page.locator('#paintbox').count(), 0, 'nothing made up for single pieces');
    await page.tap('#back');
    await page.tap('.supply:has-text("Screws")');
    await page.waitForSelector('#paintbox canvas');
    assert.equal(await page.locator('#paintbox[data-close]').count(), 1, 'with a close-up of its head');
    assert.match(await page.locator('.summary').innerText(), /In one box\s+250 pieces/);
    assert.match(await page.locator('.summary').innerText(), /Head\s+Counter\u00adsunk\s+Drive\s+Torx TX/);
    // the drawing leads to the real size, as the button does, but turning it doesn't
    const room = await page.locator('#paintbox').boundingBox(),
      y = room.y + room.height / 2;
    await page.mouse.move(100, y);
    await page.mouse.down();
    await page.mouse.move(160, y, { steps: 3 });
    await page.mouse.up();
    assert.equal(await page.locator('#full[open]').count(), 0);
    await page.mouse.click(100, y);
    await page.waitForSelector('#full[open]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#full[open]', { state: 'detached' });
    await onPage(page, '#u-editsupply');
    await page.tap('#r-u_kind');
    await page.tap('#b-kind-screws');
    await page.tap('#is-nails');
    await closeKeyboard(page);
    await page.tap('#next');
    assert.match(await page.locator('.lost').innerText(), /Counter\u00adsunk, torx/i);
    assert.equal(await page.locator('#r-u_head').count(), 0);
    await page.tap('#next');
    s = await supply(page, 'Nails');
    assert.deepEqual([s.kind, s.head, s.drive, s.len, s.per], ['nails', undefined, undefined, 50, 250]);
  }));
test('bolts are written as M6 × 30, can have a pitch, and keep their head when a screw becomes one', () =>
  phone(async (page) => {
    await lookAt(page, 'hardware');
    await page.tap('#b-startsupply-');
    assert.equal(await page.locator('.kinds .sketch').count(), 8, 'a drawing for each kind');
    await page.tap('#b-kind-screws');
    await page.tap('#is-bolts');
    await page.fill('[id="n-sup.len"]', '30');
    await page.fill('[id="n-sup.d"]', 'M6');
    await page.fill('[id="n-sup.pitch"]', '0,75');
    await closeKeyboard(page);
    await page.tap('#next');
    await page.tap('#b-head-hex');
    await page.tap('#next');
    await page.tap('#b-supplyloc-');
    await page.tap('#next');
    await page.tap('#next');
    let s = await supply(page, 'Bolts');
    assert.deepEqual([s.k, s.kind, s.head, s.d, s.len, s.pitch], ['box', 'bolts', 'hex', 6, 30, 0.75]);
    assert.match(await page.locator('.supply').innerText(), /Bolts M6\s×\s30\s/);
    await page.tap('#b-spick-h');
    assert.equal(await page.locator('#k-hex').count(), 1, 'bolts have a head to filter by');
    await page.tap('#back');
    await page.tap('.supply');
    assert.match(await page.locator('.summary').innerText(), /Thread pitch\s+0\.75 mm/);
    await onPage(page, '#u-editsupply');
    await page.tap('#r-u_size');
    await page.tap('#is-screws');
    await closeKeyboard(page);
    await page.tap('#next');
    assert.match(await page.locator('.lost').innerText(), /^Removed when you save: 0\.75 mm pitch$/);
    await page.tap('#next');
    s = await supply(page, 'Screws');
    assert.deepEqual([s.kind, s.head, s.pitch], [undefined, 'hex', undefined]);
  }));

test('a screw in real size: right away on a phone that is known, after a bank card on others, which is asked once', () => {
  const look = async (page) => {
      await lookAt(page, 'hardware');
      await page.tap('#b-start-supplies');
      await page.tap('.supply:has-text("Long")');
      await page.tap('#realsize');
    },
    long = { id: 901, k: 'box', name: 'Long', len: 200, d: 6, q: 1, o: 0, ml: 0, loc: '', no: '', pics: [], low: 0, on: 1, drive: 'torx' }, // prettier-ignore
    // as high as it is drawn: 200 mm and the room above and below
    scale = async (page) => ((await page.locator('#realscrew').boundingBox()).height - 64) / 200,
    start = async (page, model) => {
      await page.addInitScript((model) => Object.defineProperty(navigator, 'userAgentData', { value: { getHighEntropyValues: async () => ({ model }) } }), model); // prettier-ignore
      await page.evaluate((long) => {
        const s = { ...JSON.parse(localStorage.getItem('sheet-stock')), supplies: [long, { ...long, id: 902, name: 'Short', d: 0 }] }; // prettier-ignore
        addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
      }, long);
      await page.reload();
      await page.waitForSelector('#b-start-stock');
      await look(page);
    };
  return Promise.all([
    phone(
      async (page) => {
        await start(page, 'Pixel 9a');
        await page.waitForSelector('#realscrew');
        const wide = (1080 / 422) * 25.4;
        assert.ok(Math.abs((await scale(page)) - 412 / wide) < 0.01, 'by the width of its screen');
        await page.goBack();
        await page.waitForSelector('dialog[open]', { state: 'detached' });
        await page.tap('#back');
        await page.tap('.supply:has-text("Short")');
        await page.waitForSelector('#paintbox canvas');
        assert.equal(await page.locator('#realsize').count(), 0, 'not without a thickness');
      },
      { viewport: { width: 412, height: 924 } },
    ),
    phone(async (page) => {
      await start(page, 'Nobody knows');
      const card = page.locator('#bankcard'),
        wide = async () => (await card.boundingBox()).width,
        before = await wide();
      assert.ok(Math.abs(before - 53.98 * 6) < 1);
      await page.tap('#cardmore');
      const edge = await card.boundingBox(),
        grip = await card.locator('i').boundingBox();
      for (const at of ['#bankcard > i', '#cardless', '#cardmore', '#cardfits']) {
        const b = await page.locator(at).boundingBox();
        assert.ok(b.y > 0 && b.y + b.height <= edge.y + 3 && b.x >= 0 && b.x + b.width <= 360, `${at} above the card and in view`); // prettier-ignore
      }
      await page.mouse.move(grip.x + 30, grip.y + 20);
      await page.mouse.down();
      await page.mouse.move(grip.x + 10, grip.y + 20, { steps: 3 });
      await page.mouse.up();
      const fits = await wide();
      assert.ok(Math.abs(fits - (before - 19.5)) < 0.6, 'a button for fine steps, a finger for the rest');
      await page.tap('#cardfits');
      assert.ok(Math.abs((await scale(page)) - fits / 53.98) < 0.02);
      await page.tap('#shut');
      await page.waitForFunction(() => !history.state?.full); // closing goes one step back, which a reload would collide with
      await page.reload(); // it opens where it was
      await page.tap('#realsize');
      await page.waitForSelector('#realscrew'); // it knows from now on
      assert.ok(Math.abs((await scale(page)) - fits / 53.98) < 0.02);
      await page.tap('#checksize');
      await card.waitFor();
    }),
  ]);
});

test('hardware is sorted by length or by thickness, with what has neither last both ways', () =>
  phone(async (page) => {
    const box = (id, name, len, d) => ({ id, k: 'box', name, len, d, q: 1, o: 0, ml: 0, loc: '', no: '', pics: [], low: 0, on: 1 }); // prettier-ignore
    await page.evaluate(
      (supplies) => {
        // as it was saved before: sorted by size, which was the length
        const s = { ...JSON.parse(localStorage.getItem('sheet-stock')), supplies, uf: { hardware: { k: [], st: [], by: 'size' } } }; // prettier-ignore
        addEventListener('pagehide', () => localStorage.setItem('sheet-stock', JSON.stringify(s)));
      },
      [box(901, 'A', 50, 4), box(902, 'B', 30, 6), box(903, 'C', 50, 5), box(904, 'D', 0, 0), { ...box(905, 'Hinge', 0, 0), k: 'piece' }], // prettier-ignore
    );
    await page.reload();
    await page.waitForSelector('#b-start-stock');
    await lookAt(page, 'hardware');
    await page.tap('#b-start-supplies');
    const order = async () =>
      (await page.locator('.supply').evaluateAll((all) => all.map((x) => /[ABCD](?![a-z])|Hinge/.exec(x.innerText)[0]))).join(' '); // prettier-ignore
    assert.match(await page.locator('#sort').innerText(), /length/i);
    assert.equal(await order(), 'C A B D Hinge');
    await page.tap('#flip');
    assert.equal(await order(), 'B A C D Hinge');
    await page.tap('#sort');
    assert.equal(await page.locator('#by-size').count(), 0);
    await page.tap('#by-d');
    assert.equal(await order(), 'B C A D Hinge');
    await page.tap('#flip');
    assert.equal(await order(), 'A C B D Hinge');
  }));

test('a piece or a project can be deleted while it is edited, and Undo brings it back', () =>
  phone(
    async (page) => {
      const { stock, projects } = await stored(page),
        ids = async (k) => (await stored(page))[k].map((x) => x.id).sort();
      await page.tap('#b-start-stock');
      await page.tap(`#p-${stock[1].id}`);
      await page.tap('#pieceopts');
      await page.tap('#c-quickedit');
      await page.tap(`#b-deletepiece-${stock[1].id}`);
      // while editing there is only one thing to answer
      assert.equal(await page.locator('#sheet li').count(), 1);
      await page.tap('#d-surelydelete');
      assert.equal((await stored(page)).v, 'stock');
      assert.ok(!(await ids('stock')).includes(stock[1].id));
      await page.tap('#undoit');
      assert.deepEqual(await ids('stock'), stock.map((x) => x.id).sort());

      await page.tap('#back');
      await openProjects(page);
      await page.tap(`#project-${projects[0].id}`);
      await page.locator('[data-a=editproject]').tap();
      await page.tap(`#b-carddrop-${projects[0].id}`);
      await page.tap('#d-surelydropproject');
      assert.equal((await stored(page)).v, 'projects');
      assert.ok(!(await ids('projects')).includes(projects[0].id));
      await page.tap('#undoit');
      assert.deepEqual(await ids('projects'), projects.map((x) => x.id).sort());
    },
    { has: 'all' },
  ));
