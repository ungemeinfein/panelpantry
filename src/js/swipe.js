// My stock and similar pieces: pushing a row to the left shows Edit and Used behind it. In Find it is Reserve and Used, behind a result. It never does more than that by itself, however far it is pushed.
{
  const W = 176;
  let row = null,
    x0 = 0,
    y0 = 0,
    from = 0,
    at = 0,
    going = 0,
    quiet = 0;
  const button = (go, i, text, v, n, ask) =>
    `<button data-a="${go}" data-v="${v}" data-n="${n || 0}"${ask ? ' data-ask="ask"' : ''} id="q-${ask ? 'change' : go.slice(5)}">${i ? icon(i) : ''}<span>${text}</span></button>`;
  const actsOf = (v, n) => {
    const { can, what } = reservable(pieceById(+v), +n),
      pr = workProject(),
      used = button('quicktake', 'tick', tr('Used'), v, n);
    if (state.v !== 'results') return `<div class="acts">${button('quickedit', 'edit', tr('Edit'), v)}${used}</div>`;
    // what is close but doesn't fit has a low row, without room for the project: there it is always asked
    if (row.closest('.rows')) return `<div class="acts">${can ? button('quickreserve', 'mark', tr('Reserve'), v, n, 1) : button('quickedit', 'edit', tr('Edit'), v)}${used}</div>`; // prettier-ignore
    return `<div class="acts tall">${can ? `<div class="for">${button('quickreserve', 'mark', `${tr('Reserve')}${what ? `<small>${what}</small>` : ''}${pr ? `<small>${esc(pr.name)}</small>` : ''}`, v, n)}${pr ? button('quickreserve', '', tr('Change project'), v, n, 1) : ''}</div>` : ''}${used}</div>`;
  };
  const open = () => document.querySelector('.swiped.open');
  const settle = (li, show) => {
    const b = li.querySelector('.piece');
    b.classList.add('back');
    b.style.transform = show ? `translateX(${-W}px)` : '';
    li.classList.toggle('open', show);
    if (!show)
      setTimeout(() => {
        if (li.classList.contains('open') || row === li) return;
        li.querySelector('.acts')?.remove();
        li.classList.remove('swiped');
        b.classList.remove('back');
      }, 210);
  };
  document.addEventListener('pointerdown', (e) => {
    const o = open();
    if (o && !o.contains(e.target)) {
      settle(o, false);
      quiet = Date.now();
    }
    row = null;
    if (!state?.swipes || isGuest() || !['stock', 'results', 'piece'].includes(state.v) || e.button) return;
    if (e.target.closest('.swipe')) return; // photos beside the drawing: there a swipe goes through them
    const b = e.target.closest('.rows .piece, .list .piece');
    if (b?.dataset.a !== 'open' || e.clientX - $('phone').getBoundingClientRect().left < 24) return;
    row = b.parentNode;
    x0 = e.clientX;
    y0 = e.clientY;
    going = 0;
    from = row.classList.contains('open') ? -W : 0;
    at = from;
  });
  document.addEventListener('pointermove', (e) => {
    if (!row) return;
    const dx = e.clientX - x0,
      dy = e.clientY - y0,
      b = row.querySelector('.piece');
    if (!going) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
        row = null;
        return;
      }
      if (Math.abs(dx) < 12 || (dx > 0 && !from)) return;
      going = 1;
      if (!row.querySelector('.acts')) {
        row.classList.add('swiped');
        row.insertAdjacentHTML('beforeend', actsOf(b.dataset.v, b.dataset.n));
      }
      b.classList.remove('back');
    }
    at = Math.min(0, from + dx);
    if (at < -W) at = -W + (at + W) * 0.2;
    b.style.transform = `translateX(${at}px)`;
  });
  for (const t of ['pointerup', 'pointercancel'])
    document.addEventListener(t, () => {
      const li = row;
      row = null;
      if (!li) return;
      if (going) {
        quiet = Date.now();
        settle(li, from ? at < -W * 0.7 : at < -W * 0.3);
      } else if (from) {
        quiet = Date.now();
        settle(li, false);
      }
    });
  // the tap that ends a swipe or closes a row does nothing else
  document.addEventListener(
    'click',
    (e) => {
      if (Date.now() - quiet < 400 && !e.target.closest('.acts')) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
}
