// The three dots of a line on the shopping list. It is an order that is put together, not a list to tick off in passing: the number
// comes first and can be changed here, with the price beside it. That something was bought, or isn't wanted after all, are two
// different things, so each has its own entry, and both can be undone.
//
//   Several parts can be behind one line, for several projects or as full sheets. Then each has its own −1 and +1, as the app can't know
//   for which of them he wants more. A project that gets more than it needed, needs more from now on; with less, the rest goes back to
//   "not checked yet" there. Full sheets follow from the parts on them, and any more than that are extra sheets for no project.
//   Bought never changes the stock by itself. For hardware and paint it asks, see gotsupply in supplies.js.

// what the menu is about: kind = part, supply or extra, id of the last two, keys and f = the line and its full sheet size (shop.js),
// parts = ids of [project, part], was = q of each part when it opened. Never saved
let onLine = null;

const lineDots = (kind, v, label, n) => dotsButton('linemenu', `${kind}:${v}`, label, { n, id: `more-${kind}-${v}` });
const extraCount = (x) => x.n || 1;
const partOf = ([pr, id]) => {
  const p = projectById(pr),
    x = p?.parts.find((x) => x.id === id);
  return x && [p, x];
};
// what can be counted: { n, set(n), name, small }. Only one of them needs no name, the line says it already
function lineCounts() {
  const { kind, id, parts, f, keys, spare } = onLine;
  if (kind === 'supply') {
    const s = supplyById(id);
    return s ? [{ n: wanted(s), most: MOST_SUPPLY, set: (n) => Object.assign(s, { want: n, ed: Date.now() }) }] : [];
  }
  if (kind === 'extra') {
    const x = state.extras.find((x) => x.id === id);
    return x ? [{ n: extraCount(x), most: MOST, set: (n) => (x.n = n) }] : [];
  }
  const all = parts
    .map(partOf)
    .filter(Boolean)
    .map(([pr, x]) => {
      const isSheet = f && x.l === f[0] && x.w === f[1];
      return {
        n: x.buy,
        most: MOST,
        name: pr.loose ? (isSheet ? tr('Extra sheets') : tr('No project')) : projectHtml(pr),
        small: [esc(x.name), f && !isSheet && sizeText(x)].filter(Boolean).join(', '),
        sheet: isSheet,
        set(n) {
          const others = x.cut + x.got + plannedCount(pr, x.id);
          x.buy = n;
          x.q = pr.loose ? n + x.got + x.cut : Math.max((onLine.was[x.id] ??= x.q), others + n);
        },
      };
    });
  if (spare && !all.some((c) => c.sheet)) {
    const [m, t] = keys.split('|');
    all.push({
      n: 0,
      most: MOST,
      name: tr('Extra sheets'),
      set(n) {
        buyLoose({ m, t: +t, l: f[0], w: f[1], q: n });
        const x = looseParts().find((x) => x.buy && x.m === m && x.t === +t && x.l === f[0] && x.w === f[1]);
        onLine.parts.push([looseProject().id, x.id]);
      },
    });
  }
  return all;
}
// what this line costs. Where the material is only sold as full sheets, the price is that of all of it, and says so
function priceOfLine() {
  const [m, t] = onLine.keys.split('|'),
    g = shoppingList(shoppingScope()).find((g) => g.m === m && g.t === +t),
    full = g && asSheets(g),
    all = g && estimate(g, full);
  if (!all) return '';
  if (!full && all.sheets)
    return tr`${capital(aboutPrice(all.sum))} for all ${esc(pieceName(g))}, as ${plural(all.sheets, 'full sheet')}`;
  const mine = onLine.parts.map(partOf).filter(Boolean),
    e = estimate({ ...g, rows: g.rows.filter((r) => mine.some(([, x]) => x.l === r.l && x.w === r.w)) }, full);
  return e ? capital(aboutPrice(e.sum)) : '';
}
const lineTitle = () =>
  onLine.kind === 'supply'
    ? nameHtml(supplyById(onLine.id))
    : onLine.kind === 'extra'
      ? esc(state.extras.find((x) => x.id === onLine.id).text)
      : `${esc(pieceName({ m: onLine.keys.split('|')[0], t: +onLine.keys.split('|')[1] }))}, ${onLine.size}`;

function lineHtml() {
  const counts = onLine.got ? [] : lineCounts(),
    total = sum(counts, (c) => c.n),
    price = onLine.kind === 'part' && !onLine.got ? priceOfLine() : '',
    counter = (c, i, big) =>
      `<button id="line-less-${i}" data-a="linecount" data-v="-1" data-n="${i}" aria-label="${tr('One fewer')}"${c.n && total > 1 ? '' : ' disabled'}>−${big ? 1 : ''}</button>${big ? `<div class="tally"><output id="line-n-${i}">${c.n}</output><span>${tr('to buy')}</span></div>` : `<output id="line-n-${i}">${c.n}</output>`}<button id="line-more-${i}" data-a="linecount" data-v="1" data-n="${i}" aria-label="${tr('One more')}"${c.n < c.most ? '' : ' disabled'}>+${big ? 1 : ''}</button>`,
    key = onLine.kind === 'part' && onLine.keys.split('|').slice(0, 2).join('|'),
    // a line without a price stands among the other items, without the dots of its material
    unpriced =
      key && counts.length && !price
        ? `<li><button data-a="groupmenu" data-v="${esc(key)}" id="l-groupmenu">${icon('edit')}<span>${tr('Price, cut to size or full sheets')}</span></button></li>`
        : '',
    option = (go, i, t) => `<li><button data-a="${go}" id="l-${go}">${icon(i)}<span>${t}</span></button></li>`;
  return `<p class="about"><b>${lineTitle()}</b>${price ? `<span id="line-price">${price}</span>` : ''}</p>${
    counts.length === 1
      ? `<div class="num">${counter(counts[0], 0, 1)}</div>`
      : counts.length
        ? `<div class="linecounts">${counts.map((c, i) => `<div class="howmany"><span>${c.name}${c.small ? `<small>${c.small}</small>` : ''}</span>${counter(c, i)}</div>`).join('')}</div>`
        : ''
  }<ul>${onLine.got ? option('lineback', 'cart', tr('Put it back on the list')) : unpriced + option('linebought', 'tick', tr('Mark as bought')) + option('lineoff', 'clear', tr('Take it off the list'))}</ul>`;
}
function paintLine() {
  const box = sheet.querySelector('#online'),
    focused = box?.contains(document.activeElement) && document.activeElement.id;
  if (!box) return;
  box.innerHTML = lineHtml();
  if (focused) $(focused)?.focus({ preventScroll: true });
}
const plainText = (html) => {
  const e = document.createElement('i');
  e.innerHTML = html;
  return e.textContent;
};

Object.assign(actions, {
  linemenu(d) {
    const kind = d.v.slice(0, d.v.indexOf(':')),
      v = d.v.slice(kind.length + 1),
      [how, size] = (d.n || '').split(' ');
    onLine = { kind, got: how === 'got', was: {} };
    if (kind === 'part') {
      const [m] = v.split('|'),
        behind = partsBehind(v).filter(([, x]) => (onLine.got ? tickedCount(x) : x.buy)),
        f = size.split('x').map(Number),
        single = behind.every(([, x]) => x.l === f[0] && x.w === f[1]);
      Object.assign(onLine, {
        keys: v,
        parts: behind.map(([pr, x]) => [pr.id, x.id]),
        size: sizeText({ l: f[0], w: f[1] }),
        // more sheets than the parts need. They are for no project, so not where only projects are on show
        ...(isWholeSheet(m, { l: f[0], w: f[1] }) && { f, spare: !single && withOthers() }),
      });
    } else onLine.id = +v;
    openSheet(tr`Options for ${plainText(lineTitle())}`, `<div class="counting" id="online">${lineHtml()}</div>`);
  },
  linecount(d) {
    const c = lineCounts()[+d.n];
    if (!c) return leaveOverlays();
    const n = Math.max(0, Math.min(c.most, c.n + +d.v));
    if (state.undo !== onLine.undo || !onLine.undo) {
      rememberUndo('');
      onLine.undo = state.undo;
    }
    c.set(n);
    const all = sum(lineCounts(), (c) => c.n);
    onLine.undo.text = onLine.f ? tr`Changed: ${plainText(lineTitle())}.` : `${all}× ${plainText(lineTitle())}.`;
    render();
    paintLine();
  },
  linebought() {
    const { kind, id, keys } = onLine;
    leaveOverlays();
    if (kind === 'supply') return actions.gotsupply({ v: id });
    rememberUndo(tr`Bought: ${plainText(lineTitle())}.`);
    if (kind === 'extra') state.extras.find((x) => x.id === id).at = Date.now();
    else
      markBought([
        ...partsOnLine(keys),
        ...onLine.parts
          .map(partOf)
          .filter(Boolean)
          .map(([, x]) => x),
      ]);
    render();
  },
  lineoff() {
    const { kind, id } = onLine;
    leaveOverlays();
    if (kind === 'supply') return actions.offlist({ v: id });
    rememberUndo(tr`Off the shopping list: ${plainText(lineTitle())}.`);
    if (kind === 'extra') state.extras = state.extras.filter((x) => x.id !== id);
    else
      for (const [pr, x] of onLine.parts.map(partOf).filter(Boolean)) {
        x.buy = 0;
        if (pr.loose) x.q = x.got + x.cut;
      }
    render();
  },
  // it was marked as bought by mistake
  lineback() {
    const { kind, id, keys } = onLine;
    leaveOverlays();
    if (kind === 'supply') return actions.ungotsupply({ v: id });
    if (kind === 'part') return actions.unbought({ v: keys });
    dropUndo();
    delete state.extras.find((x) => x.id === id).at;
    render();
  },
  // all of one material, from its own three dots
  groupbought(d) {
    leaveOverlays();
    const parts = partsOnLine(d.v),
      [m, t] = d.v.split('|');
    rememberUndo(tr`Bought: ${pieceName({ m, t: +t })}, ${partsText(sum(parts, (x) => x.buy))}.`);
    markBought(parts);
    render();
  },
});
