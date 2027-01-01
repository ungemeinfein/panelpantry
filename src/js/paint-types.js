// What a paint is, how glossy it dries, and the wood tones that glazes, stains and oils come in. Sorted as in German DIY shops: what it is
// decides whether the wood shows through, and so which colours make sense. A clear lacquer is never asked for a colour, a
// wall paint is never colourless, and a stain goes by “dark walnut” and not by RAL.
//
//   type    on a paint in state.supplies: a key of PAINT_TYPES, missing = not said (all from before 0.113)
//   sheen   a key of SHEENS, missing = not said
//   tone    a key of TONES, missing = none. A paint has one colour at most: ral, tone or col, see colourText() in ral.js
//
// clear 1 = may be colourless, 2 = always is, tint 1 = comes in wood tones, sheen 1 = has a sheen of its own

const PAINT_TYPES = {
  wall: { name: tr('Wall paint'), hint: tr('For walls and ceilings'), sheen: 1 },
  lacquer: { name: tr('Coloured lacquer'), hint: tr('Covers what is below'), sheen: 1 },
  clear: { name: tr('Clear lacquer'), hint: tr('Varnish, without colour'), clear: 2, sheen: 1 },
  glaze: { name: tr('Wood glaze'), hint: tr('Tints and protects'), clear: 1, tint: 1, sheen: 1 },
  stain: { name: tr('Stain'), hint: tr('Only tints, needs a top coat'), tint: 1 },
  oil: { name: tr('Oil or wax'), hint: tr('Soaks into the wood'), clear: 1, tint: 1, sheen: 1 },
  primer: { name: tr('Primer'), hint: tr('Goes on first'), clear: 1 },
  other: { name: tr('Something else'), clear: 1, sheen: 1 },
};
const SHEENS = { matt: tr('Matt'), satin: tr('Satin'), semi: tr('Semi-gloss'), high: tr('High gloss') };
// [name, colour on the screen, groups of the filter, how it is written on a tin, in plainWords()]. What is more exact comes first, so “dark
// walnut” is not just walnut
const TONES = {
  pine: [tr('Pine'), '#dca968', ['yellow', 'brown'], /kiefer|\bpine\b/],
  beech: [tr('Beech'), '#d3a077', ['beige', 'brown'], /buche|beech/],
  oaklight: [tr('Light oak'), '#cfa974', ['beige', 'brown'], /(eiche|\boak).*(hell|light)|(hell|light).*(eiche|\boak)/],
  oak: [tr('Oak'), '#b0804a', ['brown'], /eiche|\boak/],
  cherry: [tr('Cherry'), '#a95f38', ['brown', 'red'], /kirsch|cherry/],
  walnutdark: [tr('Dark walnut'), '#4d3020', ['brown'], /(nuss|walnut).*(dunkel|dark)|(dunkel|dark).*(nuss|walnut)/],
  walnut: [tr('Walnut'), '#78502f', ['brown'], /nuss|walnut/],
  teak: [tr('Teak'), '#a06a35', ['brown', 'orange'], /teak/],
  mahogany: [tr('Mahogany'), '#7a3423', ['brown', 'red'], /mahagoni|mahogany/],
  rosewood: [tr('Rosewood'), '#52281f', ['brown', 'red'], /palisander|rosewood/],
  ebony: [tr('Ebony'), '#2d231e', ['black', 'brown'], /ebenholz|ebony/],
  white: [tr('White'), '#ece7dc', ['white'], /weiss|white/],
  grey: [tr('Grey'), '#a3a19b', ['grey'], /grau|gr[ea]y/],
  anthracite: [tr('Anthracite'), '#474b4f', ['grey', 'black'], /anthra[cz]it/],
  black: [tr('Black'), '#232222', ['black'], /schwarz|black/],
};
const isTone = (k) => Object.hasOwn(TONES, k ?? '');
const toneName = (k) => (isTone(k) ? TONES[k][0] : '');
const typeOf = (s) => (Object.hasOwn(PAINT_TYPES, s.type ?? '') ? PAINT_TYPES[s.type] : {});
const typeName = (s) => typeOf(s).name || '';
// without a type nothing is ruled out
const hasSheen = (s) => !s.type || !!typeOf(s).sheen;
const mayBeClear = (s) => !s.type || !!typeOf(s).clear;
const sheenName = (s) => (hasSheen(s) && Object.hasOwn(SHEENS, s.sheen ?? '') ? SHEENS[s.sheen] : '');
// The tone to show: the one he picked, or what his own words say on something that tints: “Osmo 3166 Nussbaum” is walnut
const toneOf = (s) => {
  if (isTone(s.tone)) return s.tone;
  if (!typeOf(s).tint || !s.col || isRal(s.ral)) return '';
  const words = String(s.col).toLowerCase().replace(/ß/g, 'ss');
  // “anthracite grey” and “black walnut”: the wood or the rarer word says more
  const said = Object.keys(TONES).filter((k) => TONES[k][3].test(words));
  return said.find((k) => !['white', 'grey', 'black'].includes(k)) || said[0] || '';
};
// the closest of RAL's, only to know where a tone stands among them when sorted by colour
const closestRal = Object.fromEntries(
  Object.entries(TONES).map(([k, [, hex]]) => {
    const parts = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)),
      here = parts(hex),
      far = (code) => Math.hypot(...parts(ralColour(code)).map((v, i) => v - here[i]));
    return [k, Object.keys(RAL).reduce((a, b) => (far(b) < far(a) ? b : a))];
  }),
);
// what is saved of these three. Something without a sheen of its own keeps none
const readPaintType = (x) => {
  const type = Object.hasOwn(PAINT_TYPES, x?.type ?? '') ? x.type : '',
    sheen = hasSheen({ type }) && Object.hasOwn(SHEENS, x?.sheen ?? '') ? x.sheen : '',
    tone = !readColour(x?.ral) && isTone(x?.tone) ? x.tone : '';
  return { ...(type && { type }), ...(sheen && { sheen }), ...(tone && { tone }) };
};
// Another type: a colour or sheen that it can't have goes, a wood tone stays as a word, and a RAL code stays wherever there can be a colour,
// also on a stain, as some are mixed by RAL. Until it is saved nothing is lost: s.had = { colour, sheen } from before that, and each
// comes back with a type that can have it, unless he has entered another one since (left = what the type made of it)
const colourParts = (s) => ({ ral: s.ral || '', tone: s.tone || '', col: s.col || '' });
function setPaintType(s, type) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b),
    { had } = s,
    colour = had && same(colourParts(s), had.left.colour) ? had.colour : colourParts(s),
    sheen = had && (s.sheen || '') === had.left.sheen ? had.sheen : s.sheen || '';
  Object.assign(s, colour, { sheen, type });
  if (typeOf(s).clear === 2) Object.assign(s, { ral: CLEAR, tone: '', col: '' });
  else if (s.ral === CLEAR && !mayBeClear(s)) s.ral = '';
  if (type && !typeOf(s).tint && type !== 'other' && s.tone) Object.assign(s, { col: toneName(s.tone), tone: '' });
  if (!hasSheen(s)) s.sheen = '';
  const left = { colour: colourParts(s), sheen: s.sheen };
  if (same(left, { colour, sheen })) delete s.had;
  else s.had = { colour, sheen, left };
}
// what of it goes for good on saving, in words
const lostWithType = ({ had, ...s }) =>
  had
    ? [typeOf(s).clear === 2 && had.colour.ral !== CLEAR && colourText(had.colour), !hasSheen(s) && SHEENS[had.sheen]].filter(Boolean) // prettier-ignore
    : [];

// ---- on the screen: the tone over the grain of wood, so that nobody takes it for an exact colour. How it turns out is up to the wood below

// one picture of grain in greys for all tones, painted when it is first needed
let grainPicture = null;
function toneGrain() {
  if (grainPicture) return grainPicture;
  const c = (grainPicture = document.createElement('canvas')),
    g = c.getContext('2d'),
    look = { ring: 1.5, late: 0.5, sharp: 2.5, cloud: 0.12 };
  c.width = 480;
  c.height = 240;
  const d = g.createImageData(c.width, c.height);
  for (let i = 0; i < c.width * c.height; i++) {
    const k = sawn(look, 5, 9, 3, (i % c.width) / 10, Math.floor(i / c.width) / 13, 0);
    d.data.fill(Math.max(0, Math.min(255, 128 + (k - 0.84) * 330)), i * 4, i * 4 + 3);
    d.data[i * 4 + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  document.documentElement.style.setProperty('--grain', `url(${c.toDataURL()})`);
  return c;
}
const toneStyle = (k) => {
  toneGrain();
  return ` style="background-color:${TONES[k][1]}"`;
};
// A hint of how it dries on every sample of its colour: fine specks for matt, a soft glow for satin, and a strip of light that gets
// sharper the glossier it is. Never on a colour in full screen, which is there to be judged, nor where a colour is picked. The round
// samples have theirs in styles.css. On the label of a container only the specks are printed, the light is worked out as it moves, see
// PAINT_COAT in paint-scene.js
let speckPicture = null;
function paintSpecks() {
  if (speckPicture) return speckPicture;
  const c = (speckPicture = document.createElement('canvas')),
    g = c.getContext('2d'),
    R = chance(5);
  c.width = c.height = 96;
  const d = g.createImageData(96, 96);
  for (let i = 0; i < d.data.length; i += 4) {
    const k = R(2) - 1;
    d.data.fill(k > 0 ? 255 : 0, i, i + 3);
    d.data[i + 3] = Math.abs(k) * 30;
  }
  g.putImageData(d, 0, 0);
  document.documentElement.style.setProperty('--specks', `url(${c.toDataURL()})`);
  return c;
}
const sheenLook = (s) => {
  if (!sheenName(s)) return '';
  if (s.sheen === 'matt') paintSpecks();
  return ` shine ${s.sheen}`;
};
// the specks on a label: x, y, w, h = the field with the colour
function specksOn(g, x, y, w, h) {
  g.save();
  g.translate(x, y);
  g.scale(2, 2); // or nothing is left of it at the size of a label
  g.fillStyle = g.createPattern(paintSpecks(), 'repeat');
  g.fillRect(0, 0, w / 2, h / 2);
  g.restore();
}
// the round sample of whatever colour a paint has, see ralDot()
const colourDot = (s, say) => {
  const k = !ralText(s.ral) && toneOf(s);
  return k
    ? `<i class="ral tone${sheenLook(s)}"${toneStyle(k)}${say ? ` role="img" aria-label="${esc(colourText(s))}"` : ''}></i>`
    : ralDot(s.ral, say, sheenLook(s));
};
const toneCard = (k, on) =>
  `<button id="tone-${k}" data-a="picktone" data-v="${k}" class="${on ? 'on' : ''}"${on ? ' aria-pressed="true"' : ''}><i class="tone"${toneStyle(k)}></i><span>${toneName(k)}</span></button>`;
