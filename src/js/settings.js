// App settings, from the main menu: how the app looks and behaves on this phone. Nothing about the stock or a project belongs here.
// They are not in the backup, so loading one leaves them as they are. The one exception is the saw blade: the plans of all projects go
// by it, so it is in the backup and the same on all devices.

// One setting with a few answers: options are [value, label], the first one is what a new phone starts with
const settingSwitch = (action, name, now, options) =>
  `<div class="seg" role="group" aria-label="${name}">${options
    .map(([v, t]) => {
      const on = v === (now || options[0][0]);
      return `<button id="${action}-${v}" data-a="${action}" data-v="${v}" class="${on ? 'on' : ''}" aria-pressed="${on}">${t}</button>`;
    })
    .join('')}</div>`;

// The thickest piece in stock shows best what the thickness setting does
const thicknessSample = () => {
  const p = state.stock.reduce((a, b) => (a && a.t >= b.t ? a : b), null);
  return p
    ? `<canvas class="box" data-p="${p.id}" role="img" aria-label="Example: ${sizeText(p)}, ${p.t} mm thick"></canvas>`
    : '';
};

// The size reference on a piece that is neither tiny nor huge
const referenceSample = () => {
  const far = (p) => Math.abs(Math.log(longSide(p) / 700)) + Math.abs(Math.log(shortSide(p) / 450)),
    p = state.stock.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
  return p
    ? `<canvas class="box" data-mini="1" data-p="${p.id}" role="img" aria-label="Example: ${reference().name} on a piece of ${sizeText(p)}"></canvas>`
    : '';
};

// widths of common saw blades, and the cautious one that counts as long as nothing is set
const SAW_WIDTHS = [2.2, 3.2, 4, KERF];

Object.assign(screens, {
  settings() {
    return {
      h: `<h1 class="vh">App settings</h1><section class="field"><h2>Thickness in drawings</h2>${thicknessSample()}${settingSwitch(
        'real',
        'Thickness in drawings',
        state.real,
        [
          [0, 'Exaggerated'],
          [1, 'Realistic'],
        ],
      )}</section><section class="field"><h2>Size reference in lists</h2>${referenceSample()}${settingSwitch(
        'ref',
        'Size reference in lists',
        state.ref,
        Object.entries(REFERENCES).map(([key, { name }]) => [key, name]),
      )}</section><section class="field"><h2>Options on a piece</h2>${settingSwitch(
        'cards',
        'Options on a piece',
        state.swipes,
        [
          [0, 'Menu'],
          [1, 'Swipe'],
        ],
      )}</section><section class="field"><h2>Saw blade width</h2>${settingSwitch(
        'saw',
        'Saw blade width',
        sawWidth(),
        SAW_WIDTHS.map((mm) => [mm, `${mm} mm`]),
      )}<label class="lab">Another width, mm<input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" maxlength="5" id="sawtyped" data-re="saw" value="${SAW_WIDTHS.includes(sawWidth()) ? '' : sawWidth()}"></label></section><section class="field"><h2>Fun fact on the home screen</h2>${settingSwitch(
        'nofact',
        'Fun fact on the home screen',
        state.nofact,
        [
          [0, 'Once a day'],
          [1, 'Never'],
        ],
      )}</section>`,
    };
  },
});
Object.assign(actions, {
  real(d) {
    state.real = +d.v;
    render();
  },
  ref(d) {
    state.ref = d.v;
    render();
  },
  saw(d) {
    setSawWidth(+d.v);
    render();
  },
  typedsaw(input) {
    const text = input.value.trim(),
      mm = readSawWidth(text);
    if (mm) setSawWidth(mm);
    state.err = text && !mm ? 'A saw blade is between 1 and 10 mm wide.' : '';
    setTimeout(render, 200); // as in rename()
  },
  nofact(d) {
    state.nofact = +d.v;
    render();
  },
  cards(d) {
    state.swipes = +d.v;
    render();
  },
});
