// Statistics, from the main menu, and the fun fact that now and then shows below the logo. Meant as a bit of fun, not as bookkeeping:
// nothing in the app depends on a number from here. Where they come from: the stock as it is, and days.js for what happened when.

// ---- comparing with things

// [one, several, how much of it]. Rounded, common sizes: a German parking space of 2.5 × 5 m, a bath filled to 150 litres
const COVERS = [
    [tr('a front door'), tr('# front doors'), 1.7],
    [tr('a table tennis table'), tr('# table tennis tables'), 4.18],
    [tr('a parking space'), tr('# parking spaces'), 12.5],
    [tr('a badminton court'), tr('# badminton courts'), 81.7],
    [tr('a tennis court'), tr('# tennis courts'), 261],
  ],
  REACHES = [
    [tr('a cricket pitch'), tr('# cricket pitches'), 20.1],
    [tr('a double-decker bus'), tr('# double-decker buses'), 11.2],
    [tr('the Brandenburg Gate is high'), '', 26],
  ],
  HOLDS = [
    [tr('a pint'), tr('# pints'), 0.568],
    [tr('a mug of tea'), tr('# mugs of tea'), 0.3],
    [tr('a bathtub'), tr('# bathtubs'), 150],
  ],
  FOOTBALL = 7140, // m²
  TV_TOWER = 368, // m
  BANANA = 0.18, // m, the same one as on the drawings
  A4 = 210 * 297; // mm²
// 0.04, 3.2, 12, 1,240: as exact as anybody wants to know it
const about = (x) =>
  x >= 9.95
    ? Math.round(x).toLocaleString(LOCALE)
    : decimal(x >= 0.95 ? Math.round(x * 10) / 10 : Number(x.toPrecision(1)));
const likeText = ([one, more], n) => (about(n) === '1' ? one : more.replace('#', about(n)));
// those of the list that give a number one can picture
const fitting = (list, x) => list.filter(([, more, one]) => more && x / one >= 0.95 && x / one < 100);
const squareMetres = (mm2) => mm2 / 1e6,
  litres = (ml) => ml / 1000;
const daysText = (n) => trN(n, '1 day', '{0} days');
const changesText = (n) => (n ? trN(n, '1 change', '{0} changes') : tr('Nothing changed'));
const WEEKDAYS = [
  tr('Monday'),
  tr('Tuesday'),
  tr('Wednesday'),
  tr('Thursday'),
  tr('Friday'),
  tr('Saturday'),
  tr('Sunday'),
];
const shortDay = (n, more) =>
  new Date(n * DAY_MS).toLocaleDateString(LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'long', ...more });

// ---- the facts

const RECENT = 35; // days: "the last five weeks"
// what is in stock, by material, the most first
const woodShares = () => {
  const all = new Map();
  for (const p of state.stock) all.set(p.m, (all.get(p.m) || 0) + area(p) * p.q);
  return [...all].sort((a, b) => b[1] - a[1]);
};
// an opened bucket, tin or spray can counts as full, as nobody writes down what is left in it
const liquidMl = () => sum(suppliesIn('paint'), (s) => supplyTotal(s) * s.ml);
// Every fact that is true right now and worth a look, as [name, text]. Each starts with what is counted, and none claims more than is known.
function funFacts() {
  const { days, from } = workshopDays(),
    today = dayNo(dayOf()),
    out = [],
    say = (key, text) => out.push([key, text]),
    wood = squareMetres(sum(state.stock, (p) => area(p) * p.q)),
    paint = litres(liquidMl()),
    recent = [...days].filter(([n]) => n > today - RECENT).map(([, x]) => x),
    // before there is a history that long, "in the last 5 weeks" would sound like very little
    known = today - from >= RECENT;

  for (const x of fitting(COVERS, wood)) say('cover-' + x[1], tr`Your wood would cover ${likeText(x, wood / x[2])}.`);
  if (wood / FOOTBALL >= 0.001 && wood < FOOTBALL)
    say('football', tr`Your wood would cover ${about((100 * wood) / FOOTBALL)}% of a football pitch. Kick-off may be delayed.`); // prettier-ignore

  const long = sum(state.stock, (p) => longSide(p) * p.q) / 1000;
  for (const x of fitting(REACHES, long))
    say('reach-' + x[1], tr`End to end, your pieces are as long as ${likeText(x, long / x[2])}.`);
  if (long >= 10) say('banana', tr`End to end, your pieces are as long as ${about(long / BANANA)} bananas.`);
  if (long / TV_TOWER >= 0.03 && long < TV_TOWER)
    say('tower', tr`End to end, your pieces would reach ${about((100 * long) / TV_TOWER)}% of the way up the Berlin TV tower.`); // prettier-ignore

  const high = sum(state.stock, (p) => p.t * p.q);
  if (countPieces(state.stock) > 4)
    say('stack', tr`Piled up, all your pieces make a stack ${about(high)} mm high.` + (high < 450 ? ` ${tr('Lower than a chair.')}` : high < 750 ? ` ${tr('About right for a seat.')}` : high < 2000 ? '' : ` ${tr('Mind the ceiling.')}`)); // prettier-ignore

  const shares = woodShares();
  if (shares.length > 2) {
    const [m, a] = shares[0];
    say('most', tr`${nameShown(m)} makes up ${about((100 * a) / (wood * 1e6))}% of your wood. Nobody is judging.`);
  }
  const small = state.stock.reduce((a, b) => (a && area(a) <= area(b) ? a : b), null);
  if (small && state.stock.length > 2)
    say('smallest', area(small) < A4 ? tr`Your smallest piece is ${sizeText(small)}. That is less than a sheet of A4. You never know.` : tr`Your smallest piece is ${sizeText(small)}. That is ${about(area(small) / A4)} sheets of A4.`); // prettier-ignore
  const old = state.stock.filter((p) => p.on > 0).sort((a, b) => a.on - b.on)[0],
    waits = old && Math.floor((Date.now() - old.on) / DAY_MS);
  if (waits >= 60)
    say('oldest', old.no ? tr`Piece ${old.no} has been waiting for ${waits} days. It would like a purpose.` : tr`A piece of ${nameShown(old.m)} has been waiting for ${waits} days. It would like a purpose.`); // prettier-ignore

  for (const x of fitting(HOLDS, paint))
    say('hold-' + x[1], tr`Your paint and varnish would fill up to ${likeText(x, paint / x[2])}. Please don’t.`);
  if (paint >= 3 && paint < 140)
    say('bath', tr`Your paint and varnish would fill ${about((100 * paint) / 150)}% of a bathtub. Please don’t.`);

  if (known) {
    const used = squareMetres(sum(recent, (x) => x.out)),
      ml = sum(recent, (x) => x.mlOut);
    for (const x of fitting(COVERS, used).slice(0, 2))
      say('used-' + x[1], tr`In the last 5 weeks you used enough wood to cover ${likeText(x, used / x[2])}.`);
    if (ml >= 1000)
      say('paint', tr`In the last 5 weeks you went through ${about(litres(ml))} litres of paint and varnish.`);
    const [top] = [...days].filter(([n]) => n > today - 183).sort((a, b) => b[1].n - a[1].n);
    if (top && top[1].n >= 5)
      say('busiest', tr`Your busiest day in the last six months was ${shortDay(top[0], { weekday: 'long' })}, with ${changesText(top[1].n)}.`); // prettier-ignore
    const byWeekday = WEEKDAYS.map((name, i) => [name, sum([...days].filter(([n]) => weekdayOf(n) === i), (x) => x[1].n)]); // prettier-ignore
    if (sum(byWeekday, (x) => x[1]) >= 20)
      say('weekday', tr`Most happens in your workshop on a ${byWeekday.sort((a, b) => b[1] - a[1])[0][0]}.`);
    const active = [...days.keys()].filter((n) => n > today - 183 && n <= today).sort((a, b) => a - b),
      breaks = active.slice(1).map((n, i) => [n - active[i] - 1, active[i] + 1]).sort((a, b) => b[0] - a[0]); // prettier-ignore
    if (breaks[0]?.[0] >= 7)
      say('break', tr`The workshop was quiet for ${daysText(breaks[0][0])} from ${shortDay(breaks[0][1])}. Hopefully a holiday.`); // prettier-ignore
  }
  const asked = state.uses.filter((u) => u.re !== undefined),
    whole = sum(asked, (u) => area(u) * u.q - (u.back || 0)),
    again = sum(asked.filter((u) => u.re), (u) => area(u) * u.q - (u.back || 0)); // prettier-ignore
  if (asked.length >= 5 && again / whole >= 0.05)
    say('reclaimed', tr`${about((100 * again) / whole)}% of the wood you used was reclaimed. The trees say thank you.`);
  return out.map(([key, text]) => [key, text.replace(/ (?=[×%])|(?<=×) | (?=mm\b)/g, '\u00a0')]);
}
// One that wasn't on show lately; the last ones are remembered in state.fact.seen
function nextFact(most = 200) {
  const all = funFacts().filter(([, text]) => text.length <= most),
    seen = state.fact?.seen || [],
    fresh = all.filter(([k]) => !seen.includes(k)),
    from = fresh.length ? fresh : all.filter(([k]) => k !== seen.at(-1)),
    pick = (from.length ? from : all)[Math.floor(Math.random() * (from.length || all.length))];
  if (!pick) return '';
  state.fact = { ...state.fact, seen: [...seen, pick[0]].slice(-Math.max(1, Math.floor(all.length * 0.6))) };
  return pick[1];
}

// ---- below the logo

// Once a day, when the app is opened for the first time: it fades in after the photo, stays long enough to be read, and leaves.
// It lies on the photo, so nothing on the screen moves for it.
const FACT_AFTER = 1300,
  FACT_MS = 16000; // with both fades
let homeFact = null; // { text, at }
function greetWithFact() {
  if (isGuest() || state.nofact || state.news || state.fact?.on === dayOf()) return;
  const text = nextFact(62); // two lines, more would run into the buttons
  if (!text) return;
  state.fact.on = dayOf();
  homeFact = { text, at: Date.now() + FACT_AFTER };
  setTimeout(() => {
    homeFact = null;
    $('fact')?.remove();
  }, FACT_AFTER + FACT_MS);
}
// the screen may be drawn anew meanwhile, by a sync for example: then it goes on where it was
const factOnHome = () =>
  homeFact
    ? `<button id="fact" data-a="factpage" style="animation-delay:${homeFact.at - Date.now()}ms"><small>${tr('Did you know?')}</small><span>${esc(homeFact.text)}</span></button>`
    : '';

// ---- the page

// validated for colour-blind eyes in this order on this background; the rest is grey
const SLICES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23'];
const REST = '#8f7f7c';
const percentText = (x) => (x < 0.01 ? tr('under 1%') : `${Math.round(100 * x)}%`);
function woodPie() {
  const shares = woodShares(),
    all = sum(shares, (x) => x[1]),
    keep = shares.length > SLICES.length ? SLICES.length - 1 : shares.length,
    rest = sum(shares.slice(keep), (x) => x[1]),
    list = [
      ...shares.slice(0, keep).map(([m, a], i) => [m, a, SLICES[i]]),
      ...(rest ? [[tr('Other'), rest, REST]] : []),
    ],
    R = 80,
    round = 2 * Math.PI * R;
  let at = 0;
  const arcs = list.map(([, a, colour]) => {
    const part = (a / all) * round,
      gap = list.length > 1 ? 2.5 : 0,
      arc = `<circle r="${R}" stroke="${colour}" stroke-dasharray="${Math.max(1, part - gap)} ${round}" stroke-dashoffset="${-at}"/>`;
    at += part;
    return arc;
  });
  return `<div class="pie"><svg viewBox="-104 -104 208 208" aria-hidden="true"><g transform="rotate(-90)" fill="none" stroke-width="44">${arcs.join('')}</g><text y="4">${about(squareMetres(all))} m²</text><text y="26" class="unit">${tr('of wood')}</text></svg><ul>${list
    .map(
      ([m, a, colour]) =>
        `<li><i style="background:${colour}"></i><span>${escNoBreak(nameShown(m))}</span><b>${percentText(a / all)}</b></li>`,
    ) // prettier-ignore
    .join('')}</ul></div>`;
}

// The three charts over time work alike: a tap on a day, week or month, or a finger drawn across, says what it was. What each part
// says is in data-t; the line below starts with the most remarkable one.
const chartHtml = (name, svg, first) =>
  `<div class="chart"><div class="plot" role="img" aria-label="${esc(`${name}. ${first.text}`)}">${svg}</div><p class="readout" aria-hidden="true">${esc(first.text)}</p></div>`;
const hit = (i, first, text, rest) => `<g data-t="${esc(text)}"${i === first ? ' class="on"' : ''}>${rest}</g>`;
const W = 328; // the charts are drawn for a phone of 360 and grow with the screen
const WEEKS_SHOWN = 17;
function dayChart(days, today) {
  const first = today - weekdayOf(today) - 7 * (WEEKS_SHOWN - 1),
    cells = Array.from({ length: today - first + 1 }, (_, i) => ({ n: first + i, c: days.get(first + i)?.n || 0 })),
    most = Math.max(...cells.map((x) => x.c)),
    top = cells.findLastIndex((x) => x.c === most),
    left = 34,
    step = (W - left) / WEEKS_SHOWN,
    text = (x) => `${shortDay(x.n, { weekday: 'long' })}, ${midSentence(changesText(x.c))}`,
    months = cells.filter((x) => weekdayOf(x.n) === 0 && dayFrom(x.n).slice(8) <= '07' && (today - x.n) / 7 > 1);
  return chartHtml(
    tr`Busy and quiet days of the last ${WEEKS_SHOWN} weeks`,
    `<svg viewBox="0 0 ${W} ${22 + 7 * step}">${months.map((x) => `<text x="${left + ((x.n - first) / 7) * step}" y="12">${shortDay(x.n, { day: undefined, month: 'short' })}</text>`).join('')}${[0, 2, 4].map((i) => `<text x="0" y="${22 + (i + 0.5) * step + 5}">${WEEKDAYS[i].slice(0, 3)}</text>`).join('')}${cells
      .map((x, i) => {
        const X = left + Math.floor(i / 7) * step,
          Y = 22 + (i % 7) * step,
          level = x.c && Math.ceil((4 * x.c) / most);
        return hit(i, top, text(x), `<rect class="hit" x="${X}" y="${Y}" width="${step}" height="${step}"/><rect class="day l${level}" x="${X + 1}" y="${Y + 1}" width="${step - 2}" height="${step - 2}" rx="3"/>`); // prettier-ignore
      })
      .join('')}</svg>`,
    { text: cells[top].c ? tr`Busiest: ${text(cells[top])}` : tr('Nothing changed so far') },
  );
}
// bars = [{ text, short, c }]; short = its name below, where there is room for one
function barChart(name, bars) {
  const H = 150,
    most = Math.max(...bars.map((x) => x.c)),
    top = bars.findLastIndex((x) => x.c === most),
    step = W / bars.length,
    wide = Math.min(24, step - 2);
  return chartHtml(
    name,
    `<svg viewBox="0 0 ${W} ${H + 22}"><path class="base" d="M0 ${H}H${W}"/>${bars
      .map((x, i) => {
        const h = (x.c / (most || 1)) * (H - 8),
          X = i * step + (step - wide) / 2,
          r = Math.min(4, h / 2, wide / 2);
        return `${x.short ? `<text x="${Math.max(12, i * step + step / 2)}" y="${H + 17}" text-anchor="middle">${x.short}</text>` : ''}${hit(i, top, `${x.text}, ${midSentence(changesText(x.c))}`, `<rect class="hit" x="${i * step}" y="0" width="${step}" height="${H}"/>${h ? `<path class="bar" d="M${X} ${H}V${H - h + r}q0 ${-r} ${r} ${-r}h${wide - 2 * r}q${r} 0 ${r} ${r}V${H}z"/>` : ''}`)}`; // prettier-ignore
      })
      .join('')}</svg>`,
    { text: bars[top].c ? tr`Busiest: ${bars[top].text}, ${changesText(bars[top].c)}` : tr('Nothing changed so far') },
  );
}
const changesIn = (days, from, to) =>
  sum(
    [...days].filter(([n]) => n >= from && n <= to),
    (x) => x[1].n,
  );
function weekChart(days, today) {
  const monday = today - weekdayOf(today);
  return barChart(
    tr('Busy and quiet weeks of the last six months'),
    Array.from({ length: 26 }, (_, i) => {
      const n = monday - 7 * (25 - i);
      return {
        c: changesIn(days, n, n + 6),
        text: tr`Week from ${shortDay(n)}`,
        short: dayFrom(n).slice(8) <= '07' ? shortDay(n, { day: undefined, month: 'short' }) : '',
      };
    }),
  );
}
function monthChart(days, today) {
  const [y, m] = dayFrom(today).split('-').map(Number);
  return barChart(
    tr('Busy and quiet months of the last year'),
    Array.from({ length: 12 }, (_, i) => {
      const start = (k) => Date.UTC(y, m - 12 + k, 1) / DAY_MS,
        n = start(i);
      return {
        c: changesIn(days, n, start(i + 1) - 1),
        text: shortDay(n, { day: undefined, year: 'numeric' }),
        short: shortDay(n, { day: undefined, month: 'short' }).slice(0, 3),
      };
    }),
  );
}
// How much wood there was at the end of each week: from what is there now, back through what came in and went out
function stockChart(days, from, today) {
  const weeks = Math.min(52, Math.floor((today - from) / 7));
  if (weeks < 2) return '';
  let level = sum(state.stock, (p) => area(p) * p.q);
  const points = [{ n: today, a: level }];
  for (let n = today; n > today - 7 * weeks; n--) {
    level -= days.get(n)?.net || 0;
    if ((today - n + 1) % 7 === 0) points.unshift({ n: n - 1, a: Math.max(0, level) });
  }
  const H = 130,
    most = Math.max(...points.map((x) => x.a), 1e6),
    step = W / points.length,
    X = (i) => (i + 0.5) * step,
    Y = (a) => H - (a / most) * (H - 12),
    text = (x) => `${x.n === today ? tr('Today') : shortDay(x.n)}: ${about(squareMetres(x.a))} m²`,
    line = points.map((x, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(x.a)}`).join('');
  let month = '';
  const names = points.map((x, i) => {
    const m = shortDay(x.n, { day: undefined, month: 'short' }),
      show = m !== month && i > 0 && points.length - i > 1;
    month = m;
    return show ? `<text x="${X(i)}" y="${H + 17}" text-anchor="middle">${m}</text>` : '';
  });
  return `<section class="field"><h2>${tr('Wood over time')}</h2>${chartHtml(
    tr('Wood in stock over time'),
    `<svg viewBox="0 0 ${W} ${H + 22}"><path class="base" d="M0 ${H}H${W}"/><path class="area" d="${line}L${X(points.length - 1)} ${H}L${X(0)} ${H}z"/><path class="line" d="${line}"/>${points.map((x, i) => hit(i, points.length - 1, text(x), `<rect class="hit" x="${i * step}" y="0" width="${step}" height="${H}"/><path class="ruler" d="M${X(i)} 0V${H}"/><circle cx="${X(i)}" cy="${Y(x.a)}" r="5"/>`)).join('')}${points.length < 40 ? names.join('') : names.filter((_, i) => i % 2).join('')}</svg>`, // prettier-ignore
    { text: text(points.at(-1)) },
  )}</section>`;
}
const PERIODS = { days: dayChart, weeks: weekChart, months: monthChart };
let period = 'days',
  pageFact = '';

Object.assign(screens, {
  statistics() {
    if (shownScreen !== 'statistics' || !pageFact) {
      period = 'days';
      pageFact = homeFact?.text || nextFact();
    }
    const { days, from } = workshopDays(),
      today = dayNo(dayOf()),
      hardware = suppliesIn('hardware'),
      paint = suppliesIn('paint'),
      boxes = sum(
        hardware.filter((s) => hardwareKind(s) === 'screws'),
        supplyTotal,
      ),
      nails = sum(hardware.filter((s) => hardwareKind(s) === 'nails'), supplyTotal), // prettier-ignore
      bolts = sum(hardware.filter(isBolts), supplyTotal),
      single = sum(hardware.filter((s) => s.k === 'piece'), supplyTotal), // prettier-ignore
      tile = (n, t) => `<div><dd>${n}</dd><dt>${t}</dt></div>`,
      pieces = countPieces(state.stock);
    return {
      h: `<h1 class="vh">${tr('Statistics')}</h1>${pageFact ? `<section class="didyou"><h2>${tr('Did you know?')}</h2><p role="status">${esc(pageFact)}</p>${actionButton('otherfact', '', tr('Tell me another'), 'quiet')}</section>` : ''}
<section class="field"><h2>${tr('In stock')}</h2>${pieces ? woodPie() : ''}<dl class="tiles">${tile(pieces, pieces === 1 ? tr('piece of wood') : tr('pieces of wood'))}${paint.length ? tile(about(litres(liquidMl())), tr('litres of paint, if every container is full')) : ''}${boxes ? tile(boxes, boxes === 1 ? tr('box of screws') : tr('boxes of screws')) : ''}${bolts ? tile(bolts, bolts === 1 ? tr('box of bolts') : tr('boxes of bolts')) : ''}${nails ? tile(nails, nails === 1 ? tr('box of nails') : tr('boxes of nails')) : ''}${single ? tile(single, tr('hinges and other hardware')) : ''}</dl></section>
<section class="field"><h2>${tr('Busy and quiet times')}</h2>${settingSwitch('period', tr('Busy and quiet times'), period, [['days', tr('Days')], ['weeks', tr('Weeks')], ['months', tr('Months')]]).replace('class="seg"', 'class="seg thirds"')}${PERIODS[period](days, today)}</section>
${stockChart(days, from, today)}`, // prettier-ignore
    };
  },
});
Object.assign(actions, {
  period(d) {
    period = d.v;
    render();
  },
  otherfact() {
    pageFact = nextFact();
    render();
  },
  // the one below the logo leads to the page, where it stays
  factpage() {
    go('statistics');
    homeFact = null;
  },
});
{
  const point = (e) => {
    const plot = e.target.closest?.('.plot');
    if (!plot || (e.type === 'pointermove' && !e.buttons)) return;
    const g = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-t]');
    if (!g || !plot.contains(g)) return;
    plot.querySelector('.on')?.classList.remove('on');
    g.classList.add('on');
    plot.nextElementSibling.textContent = g.dataset.t;
  };
  for (const type of ['pointerdown', 'pointermove']) document.addEventListener(type, point);
}
