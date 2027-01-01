// Puts src/ together into what is served: index.html with the whole app, sw.js for offline use, and piece/index.html, the small page
// behind a shared link.
//
//   node build.mjs                                    writes them next to this file
//   node build.mjs --overlay <folder> --out <folder>  builds another edition: files in the overlay
//                                                     (same paths as in src/) take the place of ours; without the small page
//
// No dependencies. The scripts share one scope and run in the order below.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { textsIn } from './tools/texts.mjs';

const root = dirname(fileURLToPath(import.meta.url));

// Where the app is live. The only place that says so: everything in src/ finds its neighbours from wherever it is served, and the
// build stops if the address turns up anywhere else. Only the preview of a shared link needs it in full. Before changing it, read
// "Moving to another address" in the README.
export const ADDRESS = 'https://ungemeinfein.github.io/panelpantry/';
const HOSTS = /\b[\w-]+\.github\.io\b/g; // and any address like it
const addressOnlyHere = (name, text, times) => {
  const found = text.match(HOSTS) || [];
  if (found.length !== times || found.some((h) => h !== new URL(ADDRESS).host))
    throw new Error(
      `${name} names the address of the app ${found.length} times instead of ${times}: ${[...new Set(found)]}`,
    );
};

// prettier-ignore
export const SCRIPTS = [
  // no screen involved
  'platform', 'language-choice', 'de', 'language', 'helpers', 'presets', 'prices', 'state', 'stock', 'blocks', 'numbers', 'endings', 'cutting', 'usage', 'projects', 'samples', 'sentence', 'sentence-de', 'merge', 'days', 'similar', 'ral', 'paint-types', 'hardware-kinds', 'barcode', 'screen-scale',
  // pieces of screen
  'icons', 'textures', 'reference', 'pencil', 'drawing', 'corner', 'changelog', 'list-item', 'parts', 'ruler', 'hold', 'haptics', 'speech', 'results', 'screens', 'project-screens',
  // what happens on a tap
  'keyboard', 'bars', 'render', 'undo', 'actions', 'found', 'project-actions', 'receipts', 'supplies', 'hardware-pictures', 'supply-form', 'supply-twin', 'colour-card', 'scan', 'supply-list', 'colour-fan', 'saved-colours', 'search', 'extras', 'tasks', 'wheel', 'deck-scene', 'deck', 'flight', 'paint-row', 'paint-scene', 'screw-box', 'screw-head', 'paint-deck', 'paint-page', 'paint-thumb', 'real-size', 'events', 'backup', 'photos', 'gallery', 'menu', 'ask', 'buy-more', 'shop',
  'shop-line', 'ran-out', 'delete', 'card-menu', 'share-link', 'share', 'statistics', 'settings', 'plan', 'pile', 'reserved', 'swipe', 'stretch', 'resume', 'sync', 'sync-photos', 'sync-receipts', 'visitor', 'guests', 'own-stock', 'guest-view', 'delete-account', 'privacy',
  // last, as start.js sets everything going
  'start', 'update',
];

// The page behind a shared link takes the drawing from the app, so there is only one. None of these may start anything or read what is
// saved: src/piece/piece.js, which comes last, has a state of its own.
const PIECE_SCRIPTS = [
  'language',
  'helpers',
  'presets',
  'stock',
  'endings',
  'cutting',
  'textures',
  'drawing',
  'share-link',
];

const hash = (text, how, as) => createHash(how).update(text).digest(as);

// only this very script may run, and nothing may be loaded but what is named
// more = what else is allowed; the barcode reader is compiled code (wasm), which needs a word of its own beside the script
const policy = (script, ...more) =>
  `<meta http-equiv="Content-Security-Policy" content="${[
    "default-src 'none'",
    `script-src 'sha256-${hash(script, 'sha256', 'base64')}'${script.includes('ZXingWASM') ? " 'wasm-unsafe-eval'" : ''}`,
    "style-src 'unsafe-inline'",
    ...more,
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')}" />`;
const fill = (page, parts) => page.replace(/<!-- (csp|styles|extra|script) -->/g, (_, name) => parts[name]);

function buildPiecePage() {
  const read = (path) => readFileSync(join(root, 'src', path), 'utf8'),
    own = [...PIECE_SCRIPTS.map((name) => read(`js/${name}.js`)), read('piece/piece.js')].join('\n'),
    // of the translations only what is on this page
    german = new Function(`${read('js/de.js')}; return DE;`)(),
    texts = textsIn(own.replace(/^ *\/\/.*/gm, '')).filter((text) => german[text]),
    few = JSON.stringify(Object.fromEntries(texts.map((text) => [text, german[text]]))),
    code = `${read('piece/language.js')}const DE = ${few};\n${own}`,
    script = `(() => {\n'use strict';\n${code}})();\n`,
    colours = read('styles.css').match(/^:root \{[^]*?^\}/m)[0];
  return fill(read('piece/index.html').replace('__ADDRESS__', ADDRESS), {
    csp: policy(script, "img-src 'self' data:"),
    styles: `<style>\n${colours}\n${read('piece/piece.css')}</style>`,
    script: `<script>${script}</script>`,
  });
}

export function build({ overlay, out = root } = {}) {
  const read = (path, as = 'utf8') => {
    const own = overlay && join(overlay, path);
    return readFileSync(own && existsSync(own) ? own : join(root, 'src', path), as);
  };
  const forgotten = readdirSync(join(root, 'src/js')).filter((f) => !SCRIPTS.includes(f.replace(/\.js$/, '')));
  if (forgotten.length) throw new Error(`Not in the list of scripts: ${forgotten}`);

  const code = SCRIPTS.map((name) => `/* ==== ${name}.js ==== */\n${read(`js/${name}.js`)}`).join('\n');
  // one shared scope: a second function of the same name would quietly replace the first
  const names = [...code.matchAll(/^(?:async )?function\*? (\w+)/gm)].map((x) => x[1]),
    twice = names.filter((n, i) => names.indexOf(n) !== i);
  if (twice.length) throw new Error(`Two functions with the same name: ${twice}`);
  // the barcode reader, made by others; an edition without scanning has no use for it
  const vendor = !read('js/platform.js').includes('scanner-') ? '' : read('vendor/zxing-reader.js');
  let script = `(() => {\n'use strict';\n${vendor}\n${code}})();\n`;
  const styles = (
    read('styles.css') + (overlay && existsSync(join(overlay, 'extra.css')) ? read('extra.css') : '')
  ).replace(/url\('([\w-]+\.jpg)'\)/g, (_, photo) => `url('data:image/jpeg;base64,${read(photo, 'base64')}')`);
  const extra = overlay && existsSync(join(overlay, 'extra.html')) ? read('extra.html') : '';
  const page = read('index.html');
  const worker = read('sw.js');

  const piecePage = overlay ? '' : buildPiecePage();

  // the version covers everything that is saved for offline use, icons included
  const saved = readdirSync(root)
    .filter((f) => /\.(png|webmanifest)$/.test(f))
    .sort();
  const version = hash(
    [
      page,
      styles,
      extra,
      script,
      worker,
      piecePage,
      ...saved.map((f) => hash(readFileSync(join(root, f)), 'sha1', 'hex')),
    ].join('\n'),
    'sha1',
    'hex',
  ).slice(0, 8);
  // another edition may lead to the app's own address, written as __ADDRESS__
  const named = script.split('__ADDRESS__').length - 1;
  script = script.replaceAll('__VERSION__', version).replaceAll('__ADDRESS__', ADDRESS);

  // only this very script may run, and the page may talk to nothing but its own address and the servers named in platform.js
  const servers = new Set([...read('js/platform.js').matchAll(/'(https?:\/\/[\w.:-]+)/g)].map((x) => x[1]));
  const csp = policy(
    script,
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    ["connect-src 'self'", ...servers].join(' '),
    "manifest-src 'self'",
    "worker-src 'self'",
  );

  const parts = {
    csp,
    styles: `<style>\n${styles}</style>`,
    extra,
    script: `<script>${script}</script>`,
  };
  const html = fill(page, parts);

  mkdirSync(out, { recursive: true });
  addressOnlyHere('The app', html + worker, named);
  if (piecePage) addressOnlyHere('The page behind a shared link', piecePage, 1);
  writeFileSync(join(out, 'index.html'), html);
  if (piecePage) {
    mkdirSync(join(out, 'piece'), { recursive: true });
    writeFileSync(join(out, 'piece/index.html'), piecePage);
  }
  writeFileSync(join(out, 'sw.js'), worker.replaceAll('__VERSION__', version));
  return { version, size: html.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (name) =>
    process.argv.includes(name) ? resolve(process.argv[process.argv.indexOf(name) + 1]) : undefined;
  const { version, size } = build({ overlay: arg('--overlay'), out: arg('--out') });
  console.log(`Built version ${version}, ${Math.round(size / 1024)} KB`);
}
