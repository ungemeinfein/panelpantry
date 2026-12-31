// App settings, from the main menu: how the app looks and behaves on this phone, and the housekeeping nobody needs every day.
// What is set here is not in the backup, so loading one leaves it as it is. The one exception is the saw blade: the plans of all
// projects go by it, so it is in the backup and the same on all devices.
// Every page behind the menu is made of the same rows in cards, setRow() and its relatives; docs/settings.md says which one when.

const setCard = (rows, title = '') =>
  `<section class="setgroup">${title ? `<h2>${title}</h2>` : ''}<div class="setcard">${rows}</div></section>`;
// d: small = a line below, value = what is chosen now, end = what stands at the right, due = something is waiting there, attrs = more
const setRow = (id, a, v, label, { pic = '', small = '', value = '', end = '', due, attrs = '' } = {}) =>
  `<button class="setrow${due ? ' due' : ''}" id="${id}" data-a="${a}" data-v="${esc(v)}"${attrs}>${pic}<span>${label}${small ? `<small>${small}</small>` : ''}</span>${value ? `<em>${value}</em>` : ''}${end}</button>`;
// leads to a page of its own
const linkRow = (v, label, more = {}) => setRow('s-' + v, 'page', v, label, { ...more, end: icon('more') });
// on or off
const switchRow = (id, a, on, label, small) =>
  setRow(id, a, on ? 0 : 1, label, {
    small,
    end: '<i class="switch"></i>',
    attrs: ` role="switch" aria-checked="${!!on}"`,
  });
// one of several, on a page that asks for just that
const choiceRow = (a, v, on, label, pic) =>
  setRow(`${a}-${v}`, a, v, label, { pic, end: '<i class="radio"></i>', attrs: ` role="radio" aria-checked="${on}"` });
const choiceCard = (name, rows) => `<div class="setcard" role="radiogroup" aria-label="${name}">${rows}</div>`;

// A switch between two or three views of what is right below it, not for settings: options are [value, label], the first one is what a new phone starts with
const settingSwitch = (action, name, now, options) =>
  `<div class="seg" role="group" aria-label="${name}">${options
    .map(([v, t]) => {
      const on = v === (now || options[0][0]);
      return `<button id="${action}-${v}" data-a="${action}" data-v="${v}" class="${on ? 'on' : ''}" aria-pressed="${on}">${t}</button>`;
    })
    .join('')}</div>`;

// What the drawings here show: an oak board that is always there, so there is something to see on a phone without any stock too
const EXAMPLE = { m: 'Oak panel', t: 27, l: 640, w: 420, q: 1 };
// with a label it is the big one: its edges are as high as on the page of a piece, or the thickness setting would hardly show
const exampleDrawing = (thing, label) =>
  `<canvas class="box" data-mini="1" data-example="${label ? 'big' : 1}" data-thing="${thing}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}></canvas>`;

// what has not been saved in a backup yet, in words
const backupWaiting = () => {
  const pieces = notBackedUp(),
    supplies = suppliesNotBackedUp().length,
    receipts = receiptsNotBackedUp().length;
  return [
    pieces.length && piecesText(countPieces(pieces)),
    supplies && suppliesText(supplies),
    receipts && receiptsText(receipts),
  ].filter(Boolean);
};
const samplesRow = () => {
  const pieces = state.stock.reduce((s, p) => s + samplesIn(p), 0),
    projects = state.projects.filter(isSampleProject).length,
    supplies = state.supplies.filter(isSampleSupply).length,
    dates = state.tasks.filter(isSampleTime).length,
    all = [
      pieces && piecesText(pieces),
      projects && projectsText(projects),
      supplies && suppliesText(supplies),
      (pieces || projects || supplies) && 'made-up statistics',
      dates && (dates === 1 ? '1 maintenance date' : `${dates} maintenance dates`),
    ].filter(Boolean);
  return all.length
    ? setRow('s-nosamples', 'nosamples', '', 'Remove samples', { small: all.join(', ') })
    : setRow('s-samples', 'samples', '', 'Load samples', { small: 'Made-up stock and projects to try things out' });
};

// widths of common saw blades, and the cautious one that counts as long as nothing is set
const SAW_WIDTHS = [2.2, 3.2, 4, KERF];

Object.assign(screens, {
  // what changes results first, then what can be lost, then looks
  settings() {
    const waiting = backupWaiting();
    return {
      h: `<h1 class="vh">App settings</h1>${setCard(
        linkRow('sawwidth', 'Saw blade width', { value: `${sawWidth()} mm` }) +
          linkRow('presets', 'Materials and locations'),
        'Workshop',
      )}${setCard(
        linkRow('files', 'Backup and export', {
          due: backupIsDue(),
          small: waiting.length
            ? `${waiting.join(', ')} not backed up`
            : state.backed
              ? `Last saved ${esc(state.backed)}`
              : '',
        }) + samplesRow(),
        'Your data',
      )}${setCard(
        exampleDrawing(referenceKey(), `Example with ${reference().name.toLowerCase()}`) +
          linkRow('sizereference', 'Size reference', { value: reference().name }) +
          switchRow('real', 'real', state.real, 'Realistic thickness') +
          switchRow('swipes', 'cards', state.swipes, 'Swipe for options', 'Instead of the three dots'),
        'Lists and drawings',
      )}${setCard(switchRow('dailyfact', 'nofact', !state.nofact, 'Daily fun fact'), 'Home screen')}`,
    };
  },
  sawwidth() {
    const now = sawWidth();
    return {
      h: `<h1 class="vh">Saw blade width</h1>${choiceCard(
        'Saw blade width',
        SAW_WIDTHS.map((mm) => choiceRow('saw', mm, mm === now, `${mm} mm`)).join(''),
      )}<label class="lab">Another width, mm<input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" maxlength="5" id="sawtyped" data-re="saw" value="${SAW_WIDTHS.includes(now) ? '' : now}"></label>`,
    };
  },
  sizereference() {
    return {
      h: `<h1 class="vh">Size reference</h1>${choiceCard(
        'Size reference',
        Object.entries(REFERENCES)
          .map(([key, { name }]) => choiceRow('ref', key, key === referenceKey(), name, exampleDrawing(key)))
          .join(''),
      )}`,
    };
  },
});
Object.assign(actions, {
  page(d) {
    go(d.v);
  },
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
  // the switch says whether there is one, the saved field whether there is none
  nofact(d) {
    state.nofact = +d.v ? 0 : 1;
    render();
  },
  cards(d) {
    state.swipes = +d.v;
    render();
  },
});
