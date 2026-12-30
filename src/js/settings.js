// App settings, from the main menu: how the app looks and behaves on this phone. Nothing about the stock or a project belongs here.
// They are not in the backup, so loading one leaves them as they are.

// One setting with two answers: options are [value, label], the first one is what a new phone starts with
const settingSwitch = (action, name, now, options) =>
  `<div class="seg" role="group" aria-label="${name}">${options
    .map(([v, t]) => {
      const on = v === (now || 0);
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
      )}</section><section class="field"><h2>Options on a piece</h2>${settingSwitch(
        'cards',
        'Options on a piece',
        state.swipes,
        [
          [0, 'Menu'],
          [1, 'Swipe'],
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
  cards(d) {
    state.swipes = +d.v;
    render();
  },
});
