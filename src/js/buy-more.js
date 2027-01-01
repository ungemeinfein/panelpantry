// "Buy more", behind the three dots of anything in stock: more of the same goes on the shopping list, whatever it is.
//
//   Sheets            Material and thickness are clear. One full sheet is what is asked first, another size is typed on a page of its own,
//                     which also opens right away for a material without a full sheet size. They go on the list without a project,
//                     see `loose` in projects.js. A part as big as a full sheet counts as one everywhere, see wholeSheets() there.
//   Hardware, paint   Only how many: s.want. On an item's page the same is called "Put on the shopping list".
//
// What is on the list already is changed, not added a second time.

// what the dialog is about: s = the supply, or p = the piece and f = the full sheet size picked; q = how many. Never saved
let buying = null;
const looseParts = () => state.projects.find((pr) => pr.loose)?.parts || [];
// so many full sheets of it are on the list already, for no project
const sheetsWanted = (p, f) =>
  looseParts().find((x) => x.buy && x.m === p.m && x.t === p.t && x.l === Math.max(...f) && x.w === Math.min(...f));
const wantedNow = () =>
  buying.s ? wanted(buying.s) || (buying.s.low ? 1 : 0) : sheetsWanted(buying.p, buying.f)?.buy || 0;

function openBuying(what) {
  buying = what;
  buying.q = wantedNow() || 1;
  openSheet(tr('Buy more'), '', 'low');
  paintBuying();
}
function paintBuying() {
  const { s, p, f, q } = buying,
    focused = sheet.contains(document.activeElement) && document.activeElement.id,
    sizes = p ? materialByName(p.m).full : [];
  sheet.innerHTML = `<div><h2>${tr('Buy more')}</h2><p>${s ? supplyLine(s) : esc(pieceName(p))}</p>${
    p
      ? `<div class="choices" role="radiogroup" aria-label="${tr('Size')}">${sizes
          .map(
            (x, i) =>
              `<button role="radio" aria-checked="${x === f}" id="size-${i}" data-a="buysheet" data-v="${i}"><i class="radio"></i><span>${tr('Full sheet')}<small>${x.join(' × ')} mm</small></span></button>`,
          )
          .join(
            '',
          )}<button id="size-other" data-a="buyother">${icon('edit')}<span>${tr('Another size')}</span></button></div>`
      : ''
  }<div class="howmany spread"><button id="asklessq" data-a="buyq" data-v="-1" aria-label="${tr('One fewer')}"${q < 2 ? ' disabled' : ''}>−</button><output id="askcount">${q}</output><button id="askmoreq" data-a="buyq" data-v="1" aria-label="${tr('One more')}"${q >= mostToBuy() ? ' disabled' : ''}>+</button></div><button class="main" id="askgo" data-a="buy">${wantedNow() ? tr('Change the shopping list') : tr('Put on the shopping list')}</button><button class="vh" data-a="shutsheet">${tr('Close')}</button></div>`;
  if (focused) $(focused)?.focus({ preventScroll: true });
}
const supplyLine = (s) =>
  nameHtml(s) +
  (inPaint(s) ? `, ${midSentence(paintSize(s)).replace(/(\d) /, '$1\u00a0')}` : '') +
  (colourShort(s) ? `, ${esc(colourShort(s)).replace('RAL ', 'RAL\u00a0')}` : '');
const mostToBuy = () => (buying.s ? MOST_SUPPLY : MOST);

// without a project, as one line per size
function buyLoose({ m, t, l, w, q, src }) {
  const pr = looseProject(),
    same = pr.parts.find((x) => x.buy && x.m === m && x.t === t && x.l === l && x.w === w);
  if (!same) return addPart(pr, { name: '', m, t, l, w, q, buy: q, src });
  same.src = src;
  same.buy = Math.min(MOST, same.buy + q);
  same.q = same.buy + same.got + same.cut;
}

Object.assign(screens, {
  buysize() {
    const x = state.part;
    return {
      h: `<h1>${esc(pieceName(x))}</h1><div class="partin"><div class="sizes">${partField('l', tr('Length, mm'), x.l, 'onward', 1)}${partField('w', tr('Width, mm'), x.w, 'onward', 1)}${partField('n', tr('Pieces'), x.n, 'onward', 1)}</div></div>`,
      b: `<button class="main" id="next" data-a="buysize">${tr('Put on the shopping list')}</button>`,
    };
  },
});

Object.assign(actions, {
  buymore(d) {
    const p = pieceById(+d.v);
    leaveOverlays();
    if (materialByName(p.m)?.full.length) {
      const { full } = materialByName(p.m);
      return openBuying({ p, f: full.find((f) => f[0] === p.l && f[1] === p.w) || full[0] }); // its own size, if it is a full sheet
    }
    buying = { p };
    actions.buyother();
  },
  buysupply(d) {
    leaveOverlays();
    openBuying({ s: supplyById(+d.v) });
  },
  buysheet(d) {
    buying.f = materialByName(buying.p.m).full[+d.v];
    buying.q = wantedNow() || buying.q;
    paintBuying();
  },
  buyq(d) {
    buying.q = Math.max(1, Math.min(mostToBuy(), buying.q + +d.v));
    paintBuying();
  },
  buy() {
    const { p, f, q } = buying,
      s = buying.s && supplyById(buying.s.id); // syncing may have replaced it, or taken it away
    leaveOverlays();
    if (buying.s && !s) return;
    if (s) {
      rememberUndo(tr`${q}× ${supplyName(s)} on the shopping list.`, 1);
      s.low = 1;
      s.want = q;
      s.ed = Date.now();
    } else {
      const there = sheetsWanted(p, f);
      rememberUndo(tr`${plural(q, 'full sheet')} on the shopping list.`, 1);
      if (there) Object.assign(there, { src: p.id, buy: q, q: q + there.got + there.cut });
      else buyLoose({ m: p.m, t: p.t, l: Math.max(...f), w: Math.min(...f), q, src: p.id });
    }
    render();
  },
  buyother() {
    const { p } = buying;
    leaveOverlays();
    state.part = { ...blankPart(p), src: p.id };
    go('buysize');
    $('n-part.l').focus();
  },
  buysize() {
    const { m, t, src, ...x } = state.part,
      a = Math.round(toNumber(x.l)),
      b = Math.round(toNumber(x.w)),
      q = pieceCount(x.n);
    if (!a || !b) return $(a ? 'n-part.w' : 'n-part.l').focus();
    if (toNumber(x.n) > MOST) return showError(`${MOST_TEXT}.`);
    rememberUndo(tr`${partsText(q)} on the shopping list.`, 1);
    buyLoose({ m, t, l: Math.max(a, b), w: Math.min(a, b), q, src });
    state.part = null;
    actions.back();
  },
});
