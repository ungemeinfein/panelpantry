// A RAL colour filling the screen, like the card of a paint shop: the colour, and below it, on white, what it is called. To hold the phone
// next to a tin or lean it against something. A tap on the colour hides the rest, another brings it back. Nothing lies on the colour itself,
// where it would distract from it.
// From the colour fan it is one of many: whole cards in a row, which the finger moves from anywhere on them, with a gap in between, so that
// it shows even where two colours are almost the same. No buttons for that, a line explains it until it was done once. Keys work too.
//
//   state.fan.swiped 1, bared 1   he has found out how to swipe, and how to get back from nothing but the colour, on this device
//
// Nothing but the colour goes up to the edges of the screen, without the bars of the phone, where phones allow that: Android does, iPhones
// don't. There the bars get the same colour at least, where the browser goes by theme-color.

// Leaning somewhere, the screen must not go dark. Phones that don't know this, or refuse, just do so as usual
let awake = null;
const stayAwake = async () => {
  try {
    const lock = await navigator.wakeLock?.request('screen');
    if ($('full').open && $('full').className === 'colour') awake = lock;
    else lock?.release();
  } catch {}
};
// the phone lets go of it by itself when the app is put away
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && $('full').open && $('full').className === 'colour') stayAwake();
});
$('full').addEventListener('close', () => {
  $('full').className = '';
  delete $('full').dataset.bare;
  tintBars();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  awake?.release().catch(() => {});
  awake = null;
  if (!swatches) return;
  const v = swatches.codes[swatches.at];
  swatches = null;
  if (state.v !== 'fan') return;
  render(); // he may have saved some
  showInFan(v);
});

const BARS = document.querySelector('meta[name=theme-color]')?.content;
const tintBars = (colour = BARS) => document.querySelector('meta[name=theme-color]')?.setAttribute('content', colour);
// the phone's own way back from there, a swipe or its back button, leads to the whole card too
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && $('full').dataset.bare) setBare(false);
});
function setBare(bare) {
  const f = fanState();
  if (bare) {
    $('full').dataset.bare = 1;
    if (!f.bared)
      document
        .querySelector('#full .now > div')
        .insertAdjacentHTML('beforeend', `<p class="barehint">${tr('Tap again to leave full screen')}</p>`);
    // the row and not the dialog, which a browser refuses
    if (matchMedia('(pointer: coarse)').matches)
      $('swatches')
        .requestFullscreen?.({ navigationUI: 'hide' })
        ?.catch(() => {});
  } else {
    delete $('full').dataset.bare;
    document.querySelector('.barehint')?.remove();
    f.bared = 1;
    save();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  $('bare').setAttribute('aria-pressed', bare);
}

const colourButton = (code) =>
  isRal(code)
    ? `<button class="showcolour" id="showcolour" data-a="showcolour" data-v="${code}">${ralHtml(code)}<span class="vh">${tr(', show full screen')}</span>${icon('more')}</button>`
    : ralHtml(code);

let swatches = null; // while it is open: codes = what a swipe goes through, at = the one on show

// The one thing there is to do with it, if any: to the paint he has in this colour, or from a paint to the place in the fan
function colourLink(v) {
  const own = paintsIn(v),
    link = (a, i, t, more) =>
      `<button data-a="${a}" data-v="${v}">${icon(i)}<span>${t}</span><span class="vh">${more}</span></button>`;
  if (state.v === 'supply') return link('infan', 'fan', tr('See in the fan'), '');
  if (state.v === 'fan' && own.length)
    return link(
      'colourstock',
      'tick',
      tr('In stock'),
      `: ${own.length > 1 ? plural(own.length, 'item') : nameHtml(own[0])}`,
    );
  return '';
}
const cardHtml = (v, { hint, note }) =>
  `<article data-v="${v}" inert><div data-a="barecolour" style="background:${ralColour(v)};color:${inkOn(v)}"></div><section><div class="two">${saveColourButton(v)}<button data-a="shut" aria-label="${tr('Close')}">${icon('clear')}</button></div><h2>RAL ${v}</h2><p>${ralName(v)}<span lang="${language === 'de' ? 'en' : 'de'}">${ralOther(v)}</span></p><div class="values"><dl>${colourValues(
    v,
  )
    .map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`)
    .join(
      '',
    )}</dl>${colourLink(v)}</div>${note ? `<small>${tr('Close, not exact. Judge it with the screen bright and night mode off.')}</small>` : ''}${hint ? `<p class="swipehint">${icon('along')}<span>${tr('Swipe to move between colours')}</span></p>` : ''}</section></article>`;
const cardAt = (i) => $('swatches').children[i];
// how far it is from one card to the next
const cardStep = () => (swatches.codes.length > 1 ? cardAt(1).offsetLeft - cardAt(0).offsetLeft : 1);
const toSwatch = (i, smooth) =>
  $('swatches').scrollTo({ left: i * cardStep(), behavior: smooth && !reducedMotion() ? 'smooth' : 'instant' });
// the card at hand is the only one that can be used; its buttons have the names
function useCard(at) {
  const was = document.querySelector('#full .now'),
    now = cardAt(at),
    v = swatches.codes[at],
    focused = was?.contains(document.activeElement);
  swatches.at = at;
  if (was) {
    was.inert = true;
    was.className = '';
    for (const b of was.querySelectorAll('button')) b.removeAttribute('id');
  }
  now.inert = false;
  now.className = 'now';
  now.querySelector('[data-a=shut]').id = 'shut';
  const mark = now.querySelector('[data-a=savecolour]');
  if (mark) mark.id = 'savecolour';
  tintBars(ralColour(v));
  $('full').setAttribute('aria-label', ralText(v));
  $('prevcolour').disabled = !at;
  $('nextcolour').disabled = at === swatches.codes.length - 1;
  if (!was || focused) $('shut').focus({ preventScroll: true }); // or the keys would lead nowhere
}
function openColours(codes, v) {
  if ($('full').open) return;
  const many = codes.length > 1,
    hint = many && !fanState().swiped;
  swatches = { codes, at: codes.indexOf(v) };
  $('full').className = 'colour';
  $('full').innerHTML =
    `<div id="swatches"${hint ? ' class="first"' : ''}>${codes.map((c) => cardHtml(c, { hint, note: !many })).join('')}</div><div class="vh"><button id="bare" data-a="barecolour" aria-pressed="false">${tr('Show only the colour')}</button><button id="prevcolour" data-a="nextcolour" data-v="-1">${tr('Previous colour')}</button><button id="nextcolour" data-a="nextcolour" data-v="1">${tr('Next colour')}</button></div>`;
  $('full').showModal();
  toSwatch(swatches.at);
  useCard(swatches.at);
  historyForOverlay();
  stayAwake();
  const row = $('swatches');
  row.addEventListener('scroll', () => {
    if (!swatches || !$('full').open) return;
    const at = Math.max(0, Math.min(codes.length - 1, Math.round(row.scrollLeft / cardStep())));
    if (at === swatches.at) return;
    useCard(at);
    fanState().swiped = 1;
    row.classList.add('found');
  }, { passive: true }); // prettier-ignore
  pullWithMouse(row);
}
$('full').addEventListener('keydown', (e) => {
  const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!by || !swatches) return;
  e.preventDefault();
  actions.nextcolour({ v: by });
});
// the phone was turned: the same colour stays on show
addEventListener('resize', () => swatches && $('swatches') && toSwatch(swatches.at));

Object.assign(actions, {
  nextcolour(d) {
    toSwatch(Math.max(0, Math.min(swatches.codes.length - 1, swatches.at + +d.v)), 1);
  },
  // just this one, from the page of a paint or while adding one
  showcolour({ v }) {
    if (isRal(v)) openColours([v], v);
  },
  barecolour() {
    if (justPulled()) return;
    setBare(!$('full').dataset.bare);
  },
});
