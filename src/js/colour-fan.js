// The colour fan: every RAL Classic colour to look through, whether he has it or not. It is a reference and not stock, so it has a button of
// its own on the home screen beside My paint. Two ways to look at it, and the button that changes between them is the one of the lists:
//
//   the fan   after the paper one of a paint shop, but only the idea of it: plain strips side by side, none on top of another, and the
//             chosen one stands upright with a dot below, while the numbers on the others are dimmed. They are in the order of the rainbow, so what is alike lies side by side. Browns are with the yellows and reds they are made of, greys, white and black are at the end
//   the tiles two beside each other, by number. The chips above, one for each group of colours, turn the fan there, and leave only those as tiles. Searching always shows these
//
// In both a tap opens the colour full screen, where a swipe leads to the next one, see colour-card.js. What he has in stock has a tick.
//
//   state.fan   list 1 = as tiles, until it is opened from the home screen again, g = the group that is picked, txt = what is searched for, see search.js,
//               sort = how the bookmarked ones are sorted, see saved-colours.js

const fanState = () => (state.fan ??= { g: '', txt: null });
const withTiles = () => ['fan', 'bookmarks'].includes(state.v); // the screens a colour opens from as one of many
const fanAsTiles = () => !!fanState().list || typeof fanState().txt === 'string';
const paintsIn = (code) => state.supplies.filter((s) => inPaint(s) && s.ral === code && supplyTotal(s));

// ---- the order

const STRIP = 6, // colours on one strip
  GREYISH = 9; // less colourful than this counts as grey
const fanStrips = (() => {
  const seen = Object.keys(RAL).map((c) => [c, ...lightStrongHue(ralColour(c))]),
    byLight = (a, b) => b[1] - a[1],
    // as even as it gets, so that no strip has just one
    cut = (list) => {
      const n = Math.ceil(list.length / STRIP),
        at = (i) => Math.round((i * list.length) / n);
      return Array.from({ length: n }, (_, i) => list.slice(at(i), at(i + 1)));
    },
    wheel = (x) => (x[3] + 20) % 360; // from pink over red, yellow, green and blue to violet
  return [
    ...cut(seen.filter((x) => x[2] >= GREYISH).sort((a, b) => wheel(a) - wheel(b))),
    ...cut(seen.filter((x) => x[2] < GREYISH).sort(byLight)),
  ].map((strip) => strip.sort(byLight).map(([c]) => c));
})();
const fanOrder = fanStrips.flat();
// where the fan turns to for a group: the strip with most of it, where a colour that is in other groups too, like an orange brown, counts for
// less. Of several the one in the middle
const stripOf = (k) => {
  const groups = Object.fromEntries(Object.keys(COLOUR_GROUPS).map((g) => [g, ralsIn(g)])),
    shares = (c) => Object.values(groups).filter((codes) => codes.includes(c)).length,
    has = fanStrips.map((s) => s.reduce((n, c) => n + (groups[k].includes(c) && 1 / shares(c)), 0)),
    most = has.map((n, i) => (n > Math.max(...has) - 0.01 ? i : -1)).filter((i) => i >= 0);
  return most[Math.floor((most.length - 1) / 2)];
};

// ---- the screen

const swatchMarks = (code) => {
  const marks = [
    isSaved(code) && state.v !== 'bookmarks' && ['mark', tr(', bookmarked|colour')],
    paintsIn(code).length && ['tick', tr(', in stock')],
  ].filter(Boolean);
  return marks.length
    ? `<b class="marks">${marks.map(([i, t]) => `<b class="have">${icon(i)}<span class="vh">${t}</span></b>`).join('')}</b>`
    : '';
};
const fanSwitch = () =>
  `<button id="fanswitch" class="viewswitch" data-a="fanview" aria-label="${fanAsTiles() ? tr('Show as a fan') : tr('Show as tiles')}">${icon(fanAsTiles() ? 'fan' : 'cards')}</button>`;
const inkOn = (code) => (lightStrongHue(ralColour(code))[0] > 58 ? '#1d1d1d' : '#fff');
const fanHtml = () => {
  const middle = fanStrips.map((s) => ralColour(s[Math.floor(s.length / 2)])),
    swatch = (c) =>
      `<button id="fan-${c}" data-a="fancolour" data-v="${c}" style="background:${ralColour(c)};color:${inkOn(c)}"><span>${c}</span><span class="vh"> ${ralName(c)}</span>${swatchMarks(c)}</button>`;
  return `<div id="fan"><div id="fanstage">${fanStrips.map((s) => `<div class="strip">${s.map(swatch).join('')}</div>`).join('')}<i id="fandot"></i></div><div id="fansteps">${fanStrips.map(() => '<i></i>').join('')}</div></div>
<input type="range" id="fanslide" min="0" max="${fanStrips.length - 1}" step="1" aria-label="${tr('Turn the fan')}" style="--rainbow:${middle.join()}">`;
};
const tilesHtml = (codes) =>
  codes.length
    ? `<div class="fan">${codes.map((c) => ralCard(c, 'fancolour', { id: `fan-${c}`, mark: swatchMarks(c) })).join('')}</div>`
    : `<h2>${tr('No RAL colour like that.')}</h2>`;
// what the tiles show, and what a swipe goes through once one of them is open
function fanCodes() {
  const { g, txt } = fanState();
  if (!fanAsTiles()) return fanOrder;
  if (typeof txt === 'string') return txt.trim().length > 1 ? findRal(txt) : ralsIn('all');
  return ralsIn(COLOUR_GROUPS[g] ? g : 'all');
}
Object.assign(screens, {
  fan() {
    const { g, txt } = fanState(),
      tiles = fanAsTiles(),
      codes = fanCodes(),
      groups = Object.keys(COLOUR_GROUPS).filter((k) => k !== CLEAR);
    return {
      h: `<h1 class="vh">${tr('Colour fan')}</h1>${searchHtml()}${
        typeof txt !== 'string'
          ? filterChips(
              groups.map((k) => {
                const name = `${groupDot(k)}${COLOUR_GROUPS[k][2]}`;
                return ['fangroup', k, name, k === g && name];
              }),
            )
          : ''
      }${listTools(coloursText(codes.length), 0, 0, typeof txt === 'string' ? '' : fanSwitch())}
<div id="hits">${tiles ? tilesHtml(codes) : fanHtml()}</div>`,
    };
  },
});

// ---- turning it

const FAN_STEP = 72; // how far the finger goes from one strip to the next, in pixels
let fanAt = 0, // the strip in front; in between while it turns
  pulledAt = 0;
// They turn around a point far below the picture, as far apart as it takes for the lower ends to lie beside each other. So each keeps its
// shape, and the crowded middle of a real fan is never in sight
const FAN_BELOW = 1.9; // how far down that point is, in lengths of a strip
function paintFan() {
  const strips = document.querySelectorAll('#fanstage .strip'),
    { offsetWidth: wide, offsetHeight: high } = strips[0],
    apart = (2 * Math.atan((wide + 6) / 2 / (FAN_BELOW * high)) * 180) / Math.PI,
    front = Math.round(fanAt);
  strips.forEach((s, i) => {
    const d = i - fanAt,
      far = Math.abs(d);
    s.classList.toggle('front', i === front);
    s.setAttribute('aria-hidden', i !== front);
    for (const b of s.children) b.tabIndex = i === front ? 0 : -1;
    s.style.visibility = far > 5 ? 'hidden' : '';
    if (far > 5) return;
    s.style.transform = `rotate(${(d * apart).toFixed(2)}deg)`;
  });
  const slide = $('fanslide');
  slide.value = front;
  slide.setAttribute('aria-valuetext', `RAL ${fanStrips[front].join(', ')}`);
}
const turnFan = (to, smooth) =>
  $('fan').scrollTo({ left: to * FAN_STEP, behavior: smooth && !reducedMotion() ? 'smooth' : 'instant' });
// after every drawing of the screen. It is a row that scrolls, so the phone does the swinging and the stopping, with the fan standing still
// in it and turning as far as the row went
function placeFan() {
  const box = $('fan');
  if (!box) return;
  box.style.setProperty('--step', FAN_STEP + 'px');
  turnFan(Math.round(fanAt));
  paintFan();
  box.addEventListener('scroll', () => {
    const was = Math.round(fanAt);
    fanAt = Math.max(0, Math.min(fanStrips.length - 1, box.scrollLeft / FAN_STEP));
    if (Math.round(fanAt) !== was) vibrate(6);
    paintFan();
  }, { passive: true }); // prettier-ignore
  addEventListener('resize', () => $('fan') === box && paintFan());
  $('fanslide').addEventListener('input', (e) => turnFan(+e.target.value));
  pullWithMouse(box);
}
// A mouse pulls a row too, which one that scrolls doesn't do by itself. When it lets go, the row comes to rest by itself
function pullWithMouse(box) {
  box.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button) return;
    const from = box.scrollLeft,
      move = (m) => {
        if (Math.abs(m.clientX - e.clientX) > 6) pulledAt = Infinity;
        if (!pulledAt) return;
        box.style.scrollSnapType = 'none';
        box.scrollLeft = from - (m.clientX - e.clientX);
      },
      up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        box.style.scrollSnapType = '';
        if (pulledAt) pulledAt = Date.now();
      };
    pulledAt = 0;
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  });
}
const justPulled = () => Date.now() - pulledAt < 300; // the end of pulling is no tap
// the colour that full screen was left with is the one in view
function showInFan(code) {
  if (!withTiles()) return;
  // the fan turns to it, and only the tiles have to scroll there: the strip would be looked for where it was before the turn
  if ($('fan')) turnFan(fanStrips.findIndex((s) => s.includes(code)));
  else $('fan-' + code)?.scrollIntoView({ block: 'nearest' });
  $('fan-' + code)?.focus({ preventScroll: true });
}

Object.assign(actions, {
  fanview() {
    const f = fanState();
    f.list = f.list ? 0 : 1;
    if (!f.list && COLOUR_GROUPS[f.g]) fanAt = stripOf(f.g); // the fan shows them all, turned to what he was looking at
    f.g = '';
    render();
  },
  // the fan turns there, the tiles are only these then, until a second tap shows all of them again
  fangroup(d) {
    const f = fanState();
    if (!fanAsTiles()) return turnFan(stripOf(d.v), 1);
    f.g = f.g === d.v ? '' : d.v;
    render();
    $('view').scrollTop = 0;
  },
  fancolour(d) {
    if (justPulled()) return;
    const few = state.v === 'bookmarks';
    openColours(few ? savedCodes() : fanCodes(), d.v, few);
  },
  // from full screen: the paint he has in this colour, or all of them
  colourstock(d) {
    const all = paintsIn(d.v);
    leaveOverlays();
    state.tab = 'paint';
    if (all.length === 1) return actions.opensupply({ v: all[0].id });
    Object.assign(supplyFilter(), blankSupplyFilter(), { txt: d.v });
    go('supplies');
  },
});
