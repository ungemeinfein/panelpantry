// One RAL colour filling the screen, like the card of a paint shop: the colour, and below it what it is called in other systems. To hold
// the phone next to a tin or lean it against something. A tap on the colour hides the rest, another brings it back. From the colour fan it is
// one of many: a swipe, the arrows or the keyboard lead to the next, and below it says whether he has it.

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
  $('full').style.removeProperty('--colour');
  awake?.release().catch(() => {});
  awake = null;
});

const colourButton = (code) =>
  isRal(code)
    ? `<button class="showcolour" id="showcolour" data-a="showcolour" data-v="${code}">${ralHtml(code)}<span class="vh">${tr(', show full screen')}</span>${icon('more')}</button>`
    : ralHtml(code);

const colourHtml = (v) =>
  `<h2>RAL ${v}</h2><p>${ralName(v)}<span lang="${language === 'de' ? 'en' : 'de'}">${ralOther(v)}</span></p><dl>${colourValues(
    v,
  )
    .map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`)
    .join('')}</dl><small>${tr('Close, not exact. Judge it with the screen bright and night mode off.')}</small>`;
const fillWith = (v) => {
  $('full').className = 'colour';
  $('full').style.setProperty('--colour', ralColour(v));
  $('full').setAttribute('aria-label', ralText(v));
};
// Nothing lies on the colour itself, where it would distract from it: closing is beside the number, saving in the last row
function showFull(html, card) {
  $('full').innerHTML =
    `${html}<section><button id="shut" data-a="shut" aria-label="${tr('Close')}">${icon('clear')}</button>${card}</section>`;
  $('full').showModal();
  $('shut').focus({ preventScroll: true });
  historyForOverlay();
  stayAwake();
}

// ---- one of many

let swatches = null; // codes = what a swipe goes through, at = the one on show
// always one button of the same height, so that nothing moves while swiping
function colourInStock(v) {
  const all = paintsIn(v),
    button = (a, i, t) =>
      `<button id="c-${a}" class="withicon" data-a="${a}" data-v="${v}">${icon(i)}<span>${t}</span></button>`;
  if (!all.length) return isGuest() ? '' : button('addcolour', 'add', tr('Add paint'));
  return button('colourstock', 'tick', tr`In stock: ${all.length > 1 ? plural(all.length, 'item') : nameHtml(all[0])}`);
}
function paintSwatch() {
  const { codes, at } = swatches,
    v = codes[at];
  fillWith(v);
  $('swatch').innerHTML = colourHtml(v);
  $('lastrow').innerHTML = saveColourButton(v) + colourInStock(v);
  $('prevcolour').disabled = !at;
  $('nextcolour').disabled = at === codes.length - 1;
}
const toSwatch = (i, smooth) => {
  const row = $('swatches');
  row.scrollTo({ left: i * row.clientWidth, behavior: smooth && !reducedMotion() ? 'smooth' : 'instant' });
};
function openColours(codes, v) {
  if ($('full').open) return;
  swatches = { codes, at: codes.indexOf(v) };
  fillWith(v);
  showFull(
    `<div id="swatches" data-a="barecolour">${codes.map((c) => `<i style="background:${ralColour(c)}"></i>`).join('')}</div>`,
    `<button id="bare" class="vh" data-a="barecolour" aria-pressed="false">${tr('Show only the colour')}</button><div class="values"><div id="swatch" aria-live="polite"></div><div class="turn"><button id="prevcolour" data-a="nextcolour" data-v="-1" aria-label="${tr('Previous colour')}">${icon('more')}</button><button id="nextcolour" data-a="nextcolour" data-v="1" aria-label="${tr('Next colour')}">${icon('more')}</button></div></div><div id="lastrow"></div>`,
  );
  paintSwatch();
  toSwatch(swatches.at);
  $('swatches').addEventListener('scroll', (e) => {
    if (!swatches || !$('full').open) return;
    const at = Math.max(0, Math.min(codes.length - 1, Math.round(e.target.scrollLeft / e.target.clientWidth)));
    if (at === swatches.at) return;
    swatches.at = at;
    paintSwatch();
  }, { passive: true }); // prettier-ignore
}
$('full').addEventListener('keydown', (e) => {
  const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!by || !swatches) return;
  e.preventDefault();
  actions.nextcolour({ v: by });
});
// the phone was turned: the same colour stays on show
addEventListener('resize', () => swatches && $('swatches') && toSwatch(swatches.at));
$('full').addEventListener('close', () => {
  if (!swatches) return;
  const v = swatches.codes[swatches.at];
  swatches = null;
  if (state.v === 'fan') render(); // he may have saved some
  showInFan(v);
});

Object.assign(actions, {
  nextcolour(d) {
    toSwatch(Math.max(0, Math.min(swatches.codes.length - 1, swatches.at + +d.v)), 1);
  },
  showcolour({ v }) {
    if (!isRal(v) || $('full').open) return;
    fillWith(v);
    showFull(
      `<button id="bare" data-a="barecolour" aria-pressed="false" aria-label="${tr('Show only the colour')}"></button>`,
      `${colourHtml(v)}<div id="lastrow">${saveColourButton(v)}${state.v === 'supply' ? `<button id="c-infan" class="withicon" data-a="infan" data-v="${v}">${icon('fan')}<span>${tr('Show in the fan')}</span></button>` : ''}</div>`,
    );
  },
  barecolour() {
    const bare = $('bare').getAttribute('aria-pressed') !== 'true';
    $('bare').setAttribute('aria-pressed', bare);
    document.querySelector('#full section').hidden = bare;
  },
});
