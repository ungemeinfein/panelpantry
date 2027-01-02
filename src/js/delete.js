// "Delete", behind the three dots of everything in stock: for what was entered by mistake or twice, so it was never really there.
// Used is something else, and the question says so: what was used stays under "Used" and counts in the statistics, what was deleted is
// in neither, and what its arrival had added to them goes too (forgetPiece() and forgetSupply() in days.js).
//
// Always the whole entry. If only the number of pieces is wrong, that is a matter of editing it, and the question leads there.
// Its number is never given again, see numbers.js: it may stand on wood by now.

const deleteQuestion = (what, text, options) => {
  openSheet(
    tr('Delete it?'),
    `<div class="about"><b>${what}</b>${text.map((t) => `<p>${t}</p>`).join('')}</div><ul>${options}</ul>`,
  );
  sheet.dataset.stay = true; // it takes the place of the menu
};
const MISTAKES = tr('For something entered by mistake or twice.');

Object.assign(actions, {
  deletepiece(d) {
    if (state.v === 'piece' && +d.v !== state.id) actions.open({ v: d.v }); // a similar one: its page, as for everything else in this menu
    const p = pieceById(+d.v);
    if (!p) return;
    const editing = state.v === 'a_done', // there the number can be changed right away, and nothing was used while it is being edited
      all = p.q > 2,
      owners = plannedFor(p.id).map(({ pr }) => projectHtml(pr)),
      it = (go, i, t, small) =>
        `<li><button data-a="${go}" data-v="${p.id}" data-n="${d.n || 0}" id="d-${go}">${icon(i)}<span>${t}${small ? `<small>${small}</small>` : ''}</span></button></li>`;
    deleteQuestion(
      p.q === 1 ? tr('Delete this piece?') : all ? tr`Delete all ${p.q} pieces?` : tr('Delete both pieces?'),
      [
        `${plateHtml(p)} ${sizeText(p)}, ${esc(pieceName(p))}`,
        [
          MISTAKES,
          editing
            ? ''
            : p.q > 1
              ? tr('If you used them, mark them as used instead, so your statistics stay right.')
              : tr('If you used it, mark it as used instead, so your statistics stay right.'),
          owners.length &&
            (onPiece(p.id).some((x) => x.c)
              ? tr`Reserved for ${andList(owners)}: that is cancelled, and the parts are open again.`
              : tr`Reserved for ${andList(owners)}: that is cancelled.`),
        ]
          .filter(Boolean)
          .join(' '),
      ],
      it('surelydelete', 'bin', p.q === 1 ? tr('Delete') : all ? tr`Delete all ${p.q}` : tr('Delete both')) +
        (editing ? '' : it('ratherused', 'tick', tr('I used it'))) +
        (p.q > 1 && !editing ? it('ratheredit', 'edit', tr('Only some are wrong'), tr('Change the quantity')) : ''),
    );
  },
  surelydelete(d) {
    leaveOverlays();
    const p = pieceById(+d.v);
    if (!p) return render(); // another device was faster
    const back = state.v === 'piece' && { ...whence(), gone: true };
    rememberUndo(tr`Deleted: ${p.q > 1 ? `${p.q} × ` : ''}${pieceName(p)}, ${sizeText(p)}.`);
    forgetPiece(p);
    state.stock = state.stock.filter((x) => x !== p);
    tidyProjects(); // what was reserved on it is open again
    if (state.v === 'a_done') {
      state.form = null;
      state.hist = ['home'];
      return go('stock', 1);
    }
    back ? returnTo(back) : render();
  },
  ratherused(d) {
    leaveSheet();
    actions.quicktake(d);
  },
  ratheredit(d) {
    leaveSheet();
    actions.quickedit(d);
  },
  // hardware and paint. With none left there is nothing to ask: it only leaves the list, and what was used of it stays known
  dropsupply(d) {
    leaveOverlays();
    const s = supplyById(+d.v);
    if (!s) return render();
    if (!supplyTotal(s)) return actions.surelydrop(d);
    deleteQuestion(
      tr`Delete ${nameHtml(s)}?`,
      [
        `${MISTAKES}${state.v === 'u_form' ? '' : ` ${tr('If it is used up, say so instead, so your statistics stay right.')}`}${s.low ? ` ${tr('It also goes off the shopping list.')}` : ''}`,
      ],
      optionHtml(s, 'surelydrop', 'bin', tr('Delete')) +
        (state.v === 'u_form' ? '' : optionHtml(s, 'usedup', 'tick', tr('It is used up'))),
    );
  },
  surelydrop(d) {
    leaveOverlays();
    const s = supplyById(+d.v);
    if (!s) return render();
    rememberUndo(tr`Deleted: ${supplyName(s)}.`);
    if (supplyTotal(s)) forgetSupply(s);
    state.supplies = state.supplies.filter((x) => x !== s);
    state.sup = null;
    if (state.v === 'supplies') return render();
    state.hist = ['home'];
    go('supplies', 1);
  },
  // none left, and then the same question as after the last −1, see ran-out.js
  usedup(d) {
    leaveOverlays();
    const s = supplyById(+d.v);
    if (!s) return render();
    const before = supplyTotal(s);
    rememberUndo(tr`Used up: ${supplyName(s)}.`);
    s.q = s.o = 0;
    supplyChanged(s, before);
    render();
    openRanOut(s, state.undo.data);
  },
});
