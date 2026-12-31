// Compares src/js/prices.js with the supplier's online price list and writes changed prices into it.
//
//   node tools/check-prices.mjs           says what is different
//   node tools/check-prices.mjs --write   also updates prices.js and adds a release to changelog.js
//
// Runs once a week on GitHub (.github/workflows/prices.yml). A price that moves by more than a third, or a product number that is gone
// or now means something else, is not taken over: the app keeps what it has and the run fails, so that somebody has a look.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SITE = 'https://www.possling.de/preisliste/M%C3%B6bel-_und_Plattenwerkstoffe/';
const PAGES = {
  MDF: 'MDF-_und_HDF-Platten%2C_Hartfaserplatten/MDF-Platten%2C_roh_/katalog/483',
  'Birch ply': 'Multiplexplatten/Multiplexplatten_Birke%2C_roh_BFU-100/katalog/5622',
  Chipboard: 'Span-_und_Verlegeplatten%2C_OSB-Platten/Spanplatten%2C_roh/katalog/3158',
  'White chipboard': 'Beschichtete_Span-_und_MDF-Platten/Spanplatten_Wei%C3%9F-Dekore/katalog/882',
  OSB: 'Span-_und_Verlegeplatten%2C_OSB-Platten/OSB_-_stumpf/katalog/5956',
  'Spruce 3-ply': '3-Schicht_Naturholzplatten/Fichte_3S-Platte/katalog/1289',
  'Oak panel': 'Leimholzplatten/Leimholzplatten_Eiche/katalog/12764',
};
const TOO_MUCH = 1 / 3;

// what stands on a page of the price list: product number → { m2, cut, text }
export function readPage(html) {
  const out = new Map(),
    text = html
      .replace(/<(script|style)[^]*?<\/\1>/g, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&euro;/g, '€')
      .replace(/\s+/g, ' '),
    euro = '([\\d.]+,\\d\\d) ?€ ?/ ?';
  let from = 0;
  for (const x of text.matchAll(
    new RegExp(`Art\\. ?Nr\\.: ?(\\d+) ${euro}(?:Stck ?\\( ?${euro}(?:1 )?m²|(m²))`, 'g'),
  )) {
    const number = (t) => Number(t.replace(/\./g, '').replace(',', '.'));
    out.set(x[1], { m2: number(x[4] ? x[2] : x[3]), cut: !!x[4], text: text.slice(from, x.index).slice(-160) });
    from = x.index + x[0].length;
  }
  return out;
}
// what is different for one entry of the list: { m2 } for a new price, { problem } when it needs a look, or nothing
export function compare(t, size, [m2, no], page) {
  const now = page.get(no),
    said = (n) => new RegExp(`(^|[^\\d,.])${String(n).replace('.', ',')}([^\\d,]|$)`);
  if (!now) return { problem: `product number ${no} is not on the page any more` };
  const sizes = size.split('x').map((x) => x / 10);
  if (
    now.cut !== (size === 'cut') ||
    !said(t).test(now.text) ||
    (size !== 'cut' && !sizes.every((x) => said(x).test(now.text)))
  )
    return { problem: `product number ${no} seems to be something else now: ${now.text.trim().slice(-90)}` };
  if (now.m2 === m2) return {};
  return Math.abs(now.m2 - m2) > m2 * TOO_MUCH
    ? { problem: `€${m2} would become €${now.m2}, which is too much to take over unseen` }
    : { m2: now.m2 };
}

async function run(write) {
  const path = (p) => fileURLToPath(new URL(`../src/js/${p}`, import.meta.url)),
    source = readFileSync(path('prices.js'), 'utf8'),
    { LIST_PRICES } = new Function(`${source}; return { LIST_PRICES };`)(),
    problems = [],
    changes = [];
  let updated = source;
  for (const [name, thicknesses] of Object.entries(LIST_PRICES)) {
    let page;
    for (let attempt = 1; !page; attempt++) {
      try {
        const got = await fetch(`${SITE}${PAGES[name]}/0/100/galerie/1/list.php`, {
          signal: AbortSignal.timeout(30000),
        });
        if (!got.ok) throw new Error(`the page answered ${got.status}`);
        page = readPage(await got.text());
        if (!page.size) throw new Error('no prices found on the page');
      } catch (e) {
        page = undefined;
        if (attempt === 3) {
          problems.push(`${name}: ${e.message}`);
          break;
        }
        await new Promise((ok) => setTimeout(ok, 5000));
      }
    }
    for (const [t, sizes] of page ? Object.entries(thicknesses) : [])
      for (const [size, entry] of Object.entries(sizes)) {
        const what = `${name}, ${t} mm, ${size === 'cut' ? 'cut to size' : size.replace('x', ' × ')}`,
          { m2, problem } = compare(t, size, entry, page);
        if (problem) problems.push(`${what}: ${problem}`);
        if (m2 === undefined) continue;
        changes.push(`${what}: €${entry[0].toFixed(2)} is now €${m2.toFixed(2)} per m².`);
        updated = updated.replace(`[${entry[0]}, '${entry[1]}']`, `[${m2}, '${entry[1]}']`);
      }
    await new Promise((ok) => setTimeout(ok, 1500));
  }
  const report = [
    changes.length ? `Changed:\n${changes.map((x) => `- ${x}`).join('\n')}` : 'No price has changed.',
    problems.length ? `Needs a look, not taken over:\n${problems.map((x) => `- ${x}`).join('\n')}` : '',
  ].join('\n\n');
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changes.length}\nproblems=${problems.length}\n`);
  if (!write || !changes.length) return;

  const now = new Date(),
    berlin = (options) => now.toLocaleString('en-GB', { timeZone: 'Europe/Berlin', ...options });
  writeFileSync(
    path('prices.js'),
    updated.replace(
      /PRICES_FROM = '[^']*'/,
      `PRICES_FROM = '${new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })}'`,
    ),
  );
  const log = readFileSync(path('changelog.js'), 'utf8'),
    [major, minor, small = 0] = log.match(/RELEASES = \[\s*\[\s*'([\d.]+)'/)[1].split('.'),
    at = `${berlin({ day: 'numeric', month: 'short', year: 'numeric' })}, ${berlin({ hour: '2-digit', minute: '2-digit' })}`,
    lines = ['Prices updated from the supplier’s list. Prices you typed yourself stay.', ...changes];
  writeFileSync(
    path('changelog.js'),
    log.replace(
      'const RELEASES = [\n',
      () =>
        `const RELEASES = [\n  [\n    '${major}.${minor}.${+small + 1}',\n    '${at}',\n    [\n${lines.map((x) => `      '${x}',\n`).join('')}    ],\n  ],\n`,
    ),
  );
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await run(process.argv.includes('--write'));
