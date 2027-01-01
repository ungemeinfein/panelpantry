// The flat drawing, or cutting plan: the piece and the same cuts as on the 3D one, seen straight from above like a technical drawing. To scale, with every size, and
// thin lines that show which way the grain runs, through the cuts as well. The 3D view stays the one to recognise the piece by.
//
// It is there on the page of every piece, and in lists where something is to be cut or reserved. One switch, state.flat, sets it for all of them. It is
// painted on the same canvas as the 3D piece, see paintBox, so full screen and a tap on a grey area work the same.
//
// Sizes stand where they are measured: those of a cut inside it, or where that is too small beside the sheet, and those of the sheet
// outside. What stays free is not measured: it depends on the saw and on how well he cuts, so it would only look exact.

const PLAN_ROOM = { left: 40, top: 28, right: 6, bottom: 48 }; // px around the sheet, for sizes, grain and thickness
// Height for width. It has to be known before anything is painted, or the page would jump; exact at the width of a phone
const planShape = (p) => {
  const wide = 310,
    sheet = ((wide - PLAN_ROOM.left - PLAN_ROOM.right) * shortSide(p)) / longSide(p);
  return `--shape:${wide}/${Math.round(Math.max(sheet, 44) + PLAN_ROOM.top + PLAN_ROOM.bottom)}`;
};
// One small button that shows where it leads, as the one between cards and stack does, see deckSwitch()
const planWords = (flat) => (flat ? tr('Show as 3D view') : tr('Show as 2D drawing'));
const planSwitch = (action = 'flat') =>
  `<button id="${action}" class="viewswitch planswitch" data-a="${action}" data-v="${state.flat ? 0 : 1}" aria-label="${planWords(state.flat)}">${icon(state.flat ? 'cube' : 'plan')}</button>`;
// the switch, if there is a plan among these drawings
const planSwitchFor = (html) => (html.includes(' data-plan=') ? planSwitch() : '');
// Beside the heading of what it changes. Where the list can be sorted it stands in front of that, so nothing moves when it is gone,
// as in the stack
const withPlanSwitch = (heading, html) => {
  const choice = planSwitchFor(html);
  return !choice
    ? heading
    : heading.includes('<div class="sortby">')
      ? heading.replace('<div class="sortby">', choice + '$&')
      : `<div class="headswitch"><div>${heading}</div>${choice}</div>`;
};
// in the lower corner of the drawing on the page of a piece: the switch, and always a button for full screen, as a tap on a grey area does
// something else
// pile = the way to the next one of several alike, see pile.js
const drawingTools = (html, pile = '') =>
  `<div class="drawtools">${planSwitchFor(html)}<button id="enlarge" class="viewswitch" data-a="look" data-v="-1" aria-label="${tr('Full screen')}">${icon('enlarge')}</button>${pile}</div>`;

function paintPlan(cv, p) {
  const full = cv.closest('#full'),
    seenW = cv.clientWidth,
    seenH = cv.clientHeight,
    d = Math.min(devicePixelRatio || 1, 3),
    L = longSide(p),
    W = shortSide(p),
    // full screen on an upright phone: the long side runs down the screen, to be read with the phone on its side
    turned = full && seenH > seenW && L > W * 1.15,
    [w, h] = turned ? [seenH, seenW] : [seenW, seenH],
    { held, cuts } = markedOn(cv, p),
    css = getComputedStyle(cv),
    [ink, soft, red, bg, sheetColour] = ['--ink', '--soft', '--cut-ink', '--bg', '--fill'].map((c) => css.getPropertyValue(c)), // prettier-ignore
    base = full ? 16 : cv.dataset.big ? 15 : 14,
    g = cv.getContext('2d');
  cv.turned = turned;
  cv.width = seenW * d;
  cv.height = seenH * d;
  g.scale(d, d);
  if (turned) {
    g.translate(seenW, 0);
    g.rotate(Math.PI / 2);
  }
  const { top, right, bottom } = PLAN_ROOM,
    left = PLAN_ROOM.left + (full ? 10 : 0), // at the edge of the screen
    k = Math.min((w - left - right) / L, (h - top - bottom) / W),
    x0 = left + (w - left - right - L * k) / 2,
    y0 = top + (h - top - bottom - W * k) / 2 + W * k, // the lower edge, where the 3D piece has its front
    X = (x) => x0 + x * k,
    Y = (y) => y0 - y * k,
    onScreen = ([x, y]) => (turned ? [seenW - y, x] : [x, y]),
    font = (size, weight = 500) =>
      (g.font = `${weight} ${size}px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`),
    widthOf = (text) => g.measureText(text).width,
    line = (...points) => {
      g.beginPath();
      points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    },
    // up: reads from bottom to top. ground: the colour behind it, so that no line runs through a number
    write = (text, x, y, { up, colour = ink, ground } = {}) => {
      g.save();
      g.translate(x, y);
      if (up) g.rotate(-Math.PI / 2);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (ground) {
        g.lineJoin = 'round';
        g.lineWidth = 5;
        g.strokeStyle = ground;
        g.strokeText(text, 0, 0);
      }
      g.fillStyle = colour;
      g.fillText(text, 0, 0);
      g.restore();
    };

  // the sheet, with its grain
  g.fillStyle = sheetColour;
  g.fillRect(X(0), Y(W), L * k, W * k);
  const across = !!p.g; // the grain runs along the shorter side
  if (showsGrain(p.m)) {
    g.save();
    g.strokeStyle = soft;
    g.globalAlpha = 0.28;
    g.lineWidth = 1;
    const long = across ? L : W,
      lines = Math.max(2, Math.round((long * k) / 9));
    for (let i = 1; i < lines; i++) {
      const at = (long * i) / lines;
      if (across) line([X(at), Y(0)], [X(at), Y(W)]);
      else line([X(0), Y(at)], [X(L), Y(at)]);
    }
    g.restore();
  }

  // what is reserved: grey and hatched with a dashed edge, as on the 3D piece
  if (cv.dataset.big) cv.areas = [];
  for (const [x, y, l, b, , key] of held) {
    const corners = [[X(x), Y(y + b)], [X(x + l), Y(y + b)], [X(x + l), Y(y)], [X(x), Y(y)]]; // prettier-ignore
    cv.areas?.unshift({ q: corners.map(onScreen), key });
    g.save();
    g.beginPath();
    g.rect(X(x), Y(y + b), l * k, b * k);
    g.fillStyle = bg;
    g.fill();
    g.clip();
    g.strokeStyle = soft;
    g.globalAlpha = 0.3;
    g.lineWidth = 1;
    for (let at = 0; at < (l + b) * k; at += 9) line([X(x) + at, Y(y + b)], [X(x) + at - b * k, Y(y)]);
    g.restore();
    g.strokeStyle = ink;
    g.lineWidth = 1.2;
    g.setLineDash([6, 4]);
    g.strokeRect(X(x), Y(y + b), l * k, b * k);
    g.setLineDash([]);
  }
  for (const [x, y, l, b] of cuts) {
    g.fillStyle = red;
    g.globalAlpha = 0.2;
    g.fillRect(X(x), Y(y + b), l * k, b * k);
    g.globalAlpha = 1;
    g.strokeStyle = red;
    g.lineWidth = 1.6;
    g.strokeRect(X(x), Y(y + b), l * k, b * k);
  }
  g.strokeStyle = ink;
  g.lineWidth = 1.6;
  g.strokeRect(X(0), Y(W), L * k, W * k);

  // The sizes of a cut, along the two sides they belong to and with its label in the middle. Where that is too tight, all of it in one
  // line; where even that can't be read, only the label. Returns whether both sizes are there.
  const label = ([x, y, l, b, name], colour, ground) => {
    const lk = l * k,
      bk = b * k,
      mx = X(x) + lk / 2,
      my = Y(y) - bk / 2,
      [lt, bt] = [String(l), String(b)];
    for (const size of [base, base - 2]) {
      const high = size * 1.25;
      font(size, 600);
      const [lw, bw] = [widthOf(lt), widthOf(bt)],
        sides = lw + 8 < lk && bw + 8 < bk && ((lk - lw) / 2 > high + 5 || (bk - bw) / 2 > high + 5) && Math.min(lk, bk) > high * 1.6; // prettier-ignore
      if (!sides) continue;
      if (name) {
        font(size, 700);
        const nw = widthOf(name);
        if (nw / 2 + high + 6 > lk / 2 || high * 1.7 > bk / 2) continue;
        write(name, mx, my, { colour, ground });
        font(size, 600);
      }
      write(lt, mx, Y(y) - high / 2 - 3, { colour, ground });
      write(bt, X(x) + high / 2 + 3, my, { up: 1, colour, ground });
      return true;
    }
    const long = Math.max(lk, bk),
      thin = Math.min(lk, bk),
      sizes = `${Math.max(l, b)} × ${Math.min(l, b)}`;
    for (const [text, all] of [
      [name ? `${name}  ${sizes}` : sizes, 1],
      ...(name ? [[name], [name.replace(/\D/g, '')]] : []),
    ])
      // prettier-ignore
      for (const size of [base, base - 2, 11, 10]) {
        font(size, 600);
        if (!text || size * 1.05 > thin || widthOf(text) + 6 > long) continue;
        write(text, mx, my, { up: bk > lk, colour, ground });
        return !!all;
      }
    return false;
  };
  const shown = held.filter((a) => !cuts.some((c) => overlap(c, a))),
    unread = []; // cuts without their sizes in them
  for (const c of cuts) if (!label(c, red, sheetColour)) unread.push(c);
  const beside = cv.closest('.card')?.querySelector('.cutsize'); // the card says the size where the drawing can't
  if (beside) beside.hidden = !unread.length;
  for (const a of shown) if (!label(a, ink, bg)) unread.push(a);

  // Sizes outside: next to the sheet those of small cuts, further out the whole. up: the left side
  const tick = (x, y) => line([x - 3.5, y + 3.5], [x + 3.5, y - 3.5]);
  const measure = (up, from, to, away, text, colour = ink) => {
    const [a, b] = up ? [Y(from), Y(to)] : [X(from), X(to)],
      at = up ? X(0) - away : Y(0) + away;
    g.strokeStyle = soft;
    g.lineWidth = 1;
    if (up) line([at, a], [at, b]);
    else line([a, at], [b, at]);
    for (const e of [a, b]) up ? tick(at, e) : tick(e, at);
    const ground = css.getPropertyValue(cv.closest('.card') ? '--card' : '--bg');
    write(text, up ? at : (a + b) / 2, up ? (a + b) / 2 : at, { up, colour, ground });
  };
  for (const [up, whole] of [
    [0, L],
    [1, W],
  ]) {
    const atSide = [...cuts, ...held].filter((c) => c[1 - up] < 1),
      ends = sortedUnique([0, whole, ...atSide.flatMap((c) => [c[up], c[up] + c[up + 2]])]);
    g.strokeStyle = soft;
    g.lineWidth = 1;
    for (const e of ends) up ? line([X(0) - 3, Y(e)], [X(0) - 9, Y(e)]) : line([X(e), Y(0) + 3], [X(e), Y(0) + 9]);
    font(base - 2);
    for (const c of atSide)
      if (unread.includes(c) && widthOf(String(c[up + 2])) + 4 <= c[up + 2] * k)
        measure(up, c[up], c[up] + c[up + 2], 13, String(c[up + 2]), cuts.includes(c) ? red : ink);
    font(base, 600);
    measure(up, 0, whole, 31, up ? String(whole) : `${whole} mm`);
  }

  // above it: the grain with an arrow along it, and the thickness
  const y = Y(W) - 14;
  font(base - 1);
  g.textBaseline = 'middle';
  g.fillStyle = ink;
  if (showsGrain(p.m)) {
    const r = across ? 9 : 14,
      [ax, ay] = across ? [0, 1] : [1, 0],
      cx = X(0) + r;
    g.strokeStyle = ink;
    g.lineWidth = 1.5;
    line([cx - ax * r, y - ay * r], [cx + ax * r, y + ay * r]);
    for (const s of [-1, 1]) {
      const [tx, ty] = [cx + ax * r * s, y + ay * r * s];
      line([tx - s * 4 * ax - 4 * ay, ty - s * 4 * ay - 4 * ax], [tx, ty], [tx - s * 4 * ax + 4 * ay, ty - s * 4 * ay + 4 * ax]); // prettier-ignore
    }
    g.textAlign = 'left';
    g.fillText(tr('Grain'), cx + (across ? 12 : r + 8), y);
  }
  g.textAlign = 'right';
  g.fillText(tr`${p.t} mm thick`, X(L), y);
}

Object.assign(actions, {
  flat(d) {
    state.flat = +d.v;
    render();
  },
});
