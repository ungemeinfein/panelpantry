// My stock: pushing a row to the left shows Edit and Used behind it. It never does more than that by itself, however far it is pushed.
{
  const W = 176;
  let row = null,
    x0 = 0,
    y0 = 0,
    from = 0,
    at = 0,
    going = 0,
    quiet = 0;
  const open = () => document.querySelector('.rows .swiped.open');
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
    if (state?.v !== 'stock' || e.button) return;
    const b = e.target.closest('.rows .piece');
    if (!b || e.clientX - $('phone').getBoundingClientRect().left < 24) return;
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
        const v = b.dataset.v;
        row.classList.add('swiped');
        row.insertAdjacentHTML(
          'beforeend',
          `<div class="acts"><button data-a="quickedit" data-v="${v}" id="q-edit">${icon('edit')}Edit</button><button data-a="quickused" data-v="${v}" id="q-used">${icon('tick')}Used</button></div>`,
        );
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
