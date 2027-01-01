// A RAL colour filling the screen, like the card of a paint shop: the colour, and below it, on white, what it is called. To hold the phone
// next to a tin or lean it against something. A tap on the colour hides the rest, another brings it back. Nothing lies on the colour itself,
// where it would distract from it, except for a tiny line the first time.
// It is always one of many, in the order of the colour fan, wherever it was opened from: whole cards in a row, which the finger moves from anywhere on them, with the colours edge to
// edge, so that even a small difference shows, and a thin line between the white parts while they move. No buttons for that, a line explains it until it was done once. Keys work too.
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
  if (!withTiles()) return;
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
        .insertAdjacentHTML('beforeend', `<p class="tip back">${tr('Tap again to leave full screen')}</p>`);
    // the row and not the dialog, which a browser refuses
    if (matchMedia('(pointer: coarse)').matches)
      $('swatches')
        .requestFullscreen?.({ navigationUI: 'hide' })
        ?.catch(() => {});
  } else {
    delete $('full').dataset.bare;
    document.querySelector('.tip.back')?.remove();
    f.bared = 1;
    save();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  $('bare').setAttribute('aria-pressed', bare);
}

const colourButton = (code, look) =>
  isRal(code)
    ? `<button class="showcolour" id="showcolour" data-a="showcolour" data-v="${code}">${ralHtml(code, look)}<span class="vh">${tr(', show full screen')}</span>${icon('more')}</button>`
    : ralHtml(code, look);

// while it is open: codes = what a swipe goes through, at = the one on show. Where that is only some of the colours: some = their name and how to get
// their codes, all = 1 while it goes through all of them instead, last = the one of them that was on show before
let swatches = null;

// to the paint he has in this colour, or all of them. Only from the fan: elsewhere it is opened to look, and closing leads back there
function colourLink(v) {
  const own = paintsIn(v);
  return withTiles() && own.length
    ? `<button data-a="colourstock" data-v="${v}">${icon('tick')}<span>${tr('In stock')}</span><span class="vh">: ${own.length > 1 ? plural(own.length, 'item') : nameHtml(own[0])}</span></button>`
    : '';
}
// black or white, whichever is easier to read on it: enough for the smallest text on every colour there is
const tinyInk = (code) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const x = parseInt(ralColour(code).slice(i, i + 2), 16) / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff';
};
// Where a swipe goes through some of the colours only, bookmarked ones, a group or what was searched for: on to all of them and back, staying on
// the same colour in the same view
const swipeSwitch = () =>
  swatches.some
    ? `<div class="seg" role="group" aria-label="${tr('Swipe through')}">${[
        ['', swatches.some.name],
        ['1', tr('All colours')],
      ]
        .map(([v, t]) => {
          const on = !!v === !!swatches.all;
          return `<button data-a="swipeall" data-v="${v}" class="${on ? 'on' : ''}" aria-pressed="${on}">${t}</button>`;
        })
        .join('')}</div>`
    : '';
const cardHtml = (v, hint) =>
  `<article data-v="${v}" inert><div data-a="barecolour" style="--colour:${ralColour(v)};color:${tinyInk(v)}">${hint ? `<p class="tip swipe">${icon('along')}${tr('Swipe to move between colours')}</p>` : ''}</div><section><div class="two">${saveColourButton(v)}<button data-a="shut" aria-label="${tr('Close')}">${icon('clear')}</button></div><h2>RAL ${v}</h2><p>${ralName(v)}<i aria-hidden="true">·</i><span lang="${language === 'de' ? 'en' : 'de'}">${ralOther(v)}</span></p><div class="values"><dl>${colourValues(
    v,
  )
    .map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`)
    .join('')}</dl>${colourLink(v)}</div>${swipeSwitch()}</section></article>`;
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
const showCards = (hint) => ($('swatches').innerHTML = swatches.codes.map((c) => cardHtml(c, hint)).join(''));
function openColours(codes, v, some) {
  if ($('full').open) return;
  const many = codes.length > 1,
    hint = many && !fanState().swiped;
  swatches = { codes, at: codes.indexOf(v), some: codes.length < fanOrder.length && some };
  $('full').className = 'colour';
  $('full').innerHTML =
    `<div id="swatches"${hint ? ' class="first"' : ''}></div><div id="said" role="status"></div><div class="vh"><button id="bare" data-a="barecolour" aria-pressed="false">${tr('Show only the colour')}</button><button id="prevcolour" data-a="nextcolour" data-v="-1">${tr('Previous colour')}</button><button id="nextcolour" data-a="nextcolour" data-v="1">${tr('Next colour')}</button></div>`;
  showCards(hint);
  $('full').showModal();
  toSwatch(swatches.at);
  useCard(swatches.at);
  historyForOverlay();
  stayAwake();
  const row = $('swatches');
  row.addEventListener('scroll', () => {
    if (!swatches || !$('full').open) return;
    const off = row.scrollLeft % cardStep();
    row.classList.toggle('moving', off > 1 && off < cardStep() - 1);
    const at = Math.max(0, Math.min(swatches.codes.length - 1, Math.round(row.scrollLeft / cardStep())));
    if (at === swatches.at) return;
    useCard(at);
    fanState().swiped = 1;
    row.classList.add('swiped');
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
  // from the page of a paint or while adding one: as in the fan, with its neighbours to swipe to
  showcolour({ v }) {
    if (isRal(v)) openColours(fanOrder, v);
  },
  swipeall({ v }) {
    const s = swatches,
      now = s.codes[s.at],
      all = v === '1';
    if (all === !!s.all) return;
    const codes = all ? fanOrder : s.some.codes(); // afresh: a bookmark may have come or gone meanwhile
    if (!codes.length) return;
    if (all) s.last = now;
    const to = [now, s.last].find((c) => codes.includes(c)) || codes[0];
    Object.assign(s, { codes, all, at: codes.indexOf(to) });
    showCards();
    toSwatch(s.at);
    useCard(s.at);
    document.querySelector('#full .now .seg .on').focus({ preventScroll: true });
  },
  barecolour() {
    if (justPulled()) return;
    setBare(!$('full').dataset.bare);
  },
});
