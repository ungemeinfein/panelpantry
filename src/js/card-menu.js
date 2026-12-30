// What can be done with a piece without opening it, in My stock and in the results of Find.
//
// Two ways to get there while they are being tried out, switched in the main menu: a button with three dots on every card, which opens
// a small menu (the default), or pushing the card to the left (state.swipes = 1, see swipe.js).
// To settle for the menu: remove swipe.js with its styles, state.swipes, cardSwitch() and actions.cards.
// To settle for swiping: remove moreButton(), cardSwitch(), actions.cards and actions.cardmenu.

const moreButton = (p, n) =>
  state.swipes || !['stock', 'results'].includes(state.v)
    ? ''
    : `<button class="more" id="more-${p.id}-${n || 0}" data-a="cardmenu" data-v="${p.id}" data-n="${n || 0}" aria-label="Options for ${esc(pieceName(p))}, ${sizeText(p)}">${icon('menu')}</button>`;

const cardSwitch = () =>
  `<div class="try"><h3>Options on a piece</h3><div class="seg" role="group" aria-label="Options on a piece">${[
    [0, 'Menu'],
    [1, 'Swipe'],
  ]
    .map(
      ([v, t]) =>
        `<button id="cards-${v}" data-a="cards" data-v="${v}" class="${!!v === !!state.swipes ? 'on' : ''}" aria-pressed="${!!v === !!state.swipes}">${t}</button>`,
    )
    .join('')}</div></div>`;

// Can it still be reserved, and what exactly: with a size from Find it is the cut and not the sheet, n = how many of them
const reservable = (p, n) => {
  const size = state.v === 'results' ? neededSize() : [],
    cut = n && size[1];
  return {
    can: freeCount(p) > 0 || (cut && !sheetsOf(p).every(isWhole)),
    what: cut ? `${n > 1 ? `${n}× ` : ''}${size.join(' × ')} mm` : '',
  };
};

Object.assign(actions, {
  cards(d) {
    state.swipes = +d.v;
    render();
    for (const b of document.querySelectorAll('.try button')) {
      const on = +b.dataset.v === state.swipes;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    }
  },
  cardmenu(d) {
    const p = pieceById(+d.v),
      { can, what } = reservable(p, +d.n),
      pr = workProject(),
      it = (go, i, t, small, ask) =>
        `<li><button data-a="cardpick" data-go="${go}" data-v="${p.id}" data-n="${d.n}"${ask ? ' data-ask="ask"' : ''} id="c-${go}${ask ? '-ask' : ''}">${icon(i)}<span>${t}${small ? `<small>${small}</small>` : ''}</span></button></li>`;
    openSheet(
      `Options for ${esc(pieceName(p))}, ${sizeText(p)}`,
      `<p class="about"><b>${sizeText(p)}</b> ${esc(pieceName(p))}</p><ul>${
        can
          ? it('quickreserve', 'mark', `Reserve${what ? ` ${what}` : ''}`, pr ? esc(pr.name) : '') +
            (pr ? it('quickreserve', 'list', 'Reserve for another project', '', 1) : '')
          : ''
      }${it('quicktake', 'tick', 'I used it')}${it('quickedit', 'edit', 'Edit')}</ul>`,
    );
  },
  cardpick(d) {
    const { go: what, v, n, ask } = d;
    leaveSheet();
    actions[what]({ v, n, ask });
  },
  // these lead back to the list they were picked in
  quickedit(d) {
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
    const top = $('view').scrollTop,
      found = state.v === 'results';
    state.id = +d.v;
    state.cut = found ? +d.n || 0 : 0;
    actions.use();
    if (!found && state.take) state.take.top = top;
    save();
  },
  quickreserve(d) {
    state.id = +d.v;
    state.cut = state.v === 'results' ? +d.n || 0 : 0;
    actions.reserve({ v: d.ask });
  },
});
