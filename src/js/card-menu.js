// What can be done with a piece without opening it, in every list of pieces: My stock, the results of Find, similar pieces.
//
// Two ways to get there while they are being tried out, switched in App settings (settings.js): a button with three dots on every card, which opens
// a small menu (the default), or pushing the card to the left (state.swipes = 1, see swipe.js).
// To settle for the menu: remove swipe.js with its styles, state.swipes, its entry in settings.js and actions.cards.
// To settle for swiping: remove moreButton(), actions.cardmenu, its entry in settings.js and actions.cards.

const moreButton = (p, n) =>
  state.swipes
    ? ''
    : dotsButton('cardmenu', p.id, `${esc(pieceName(p))}, ${sizeText(p)}`, { n: n || 0, id: `more-${p.id}-${n || 0}` });

// the same menu on the piece's own page, however the cards are set. It stands beside the size and never in the bar at the very top:
// there they would look like the main menu
const pieceMenuButton = () =>
  `<button id="pieceopts" data-a="cardmenu" data-v="${state.id}" data-n="${state.cut || 0}"><span class="vh">${tr('Options for this piece')}</span>${icon('menu')}</button>`;

// Can it still be reserved, and what exactly: with a size from Find it is the cut and not the sheet, n = how many of them
const reservable = (p, n) => {
  const size = ['results', 'piece'].includes(state.v) ? neededSize() : [],
    cut = n && size[1];
  return {
    can: freeCount(p) > 0 || (cut && !sheetsOf(p).every(isWhole)),
    what: cut ? `${n > 1 ? `${n}× ` : ''}${size.join(' × ')} mm` : '',
  };
};

// From the page of a piece, for itself or for one of the similar pieces below: that one's page is where each of these leads back to
const onItsPage = ({ v, ask }, what) => {
  if (+v !== state.id) actions.open({ v });
  actions[what]({ v: ask });
};

Object.assign(actions, {
  cardmenu(d) {
    const p = pieceById(+d.v),
      { can, what } = reservable(p, +d.n),
      pr = workProject(),
      it = (go, i, t, small, ask) =>
        `<li><button data-a="cardpick" data-go="${go}" data-v="${p.id}" data-n="${d.n}"${ask ? ' data-ask="ask"' : ''} id="c-${go}${ask ? '-ask' : ''}">${icon(i)}<span>${t}${small ? `<small>${small}</small>` : ''}</span></button></li>`;
    openSheet(
      tr`Options for ${esc(pieceName(p))}, ${sizeText(p)}`,
      `<p class="about"><b>${sizeText(p)}</b> ${esc(pieceName(p))}</p><ul>${
        can
          ? it('quickreserve', 'mark', what ? tr`Reserve ${what}` : tr('Reserve'), pr ? esc(pr.name) : '') +
            (pr ? it('quickreserve', 'list', tr('Reserve for another project'), '', 1) : '')
          : ''
      }${it('quicktake', 'tick', tr('I used it'))}${it('buymore', 'cart', tr('Buy more'))}${it('quickedit', 'edit', tr('Edit'))}${it('sharepiece', 'share', tr('Share'))}${it('deletepiece', 'bin', tr('Delete'))}</ul>`,
    );
    prepareShare('piece', p.id);
  },
  cardpick(d) {
    const { go: what, v, n, ask } = d;
    leaveSheet();
    actions[what]({ v, n, ask });
  },
  // these lead back to the list they were picked in
  quickedit(d) {
    if (state.v === 'piece') return onItsPage(d, 'edit');
    const top = $('view').scrollTop,
      found = state.v === 'results';
    state.id = +d.v;
    state.cut = 0;
    actions.edit();
    state.form.list = found ? { top } : 1;
    save();
  },
  // In Find a used piece counts towards what is needed, as it does from its own page
  quicktake(d) {
    if (state.v === 'piece') return onItsPage(d, 'use');
    const top = $('view').scrollTop,
      found = state.v === 'results';
    state.id = +d.v;
    state.cut = found ? +d.n || 0 : 0;
    actions.use();
    save();
  },
  quickreserve(d) {
    if (state.v === 'piece') return onItsPage(d, 'reserve');
    state.id = +d.v;
    state.cut = state.v === 'results' ? +d.n || 0 : 0;
    actions.reserve({ v: d.ask });
  },
});
