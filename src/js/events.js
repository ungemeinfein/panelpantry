// Taps, typing and keys, handed on to actions.

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (listMenu && !e.target.closest('.menu,#sort,#flip,#howmany,#head')) {
    listMenu = '';
    return render();
  } // a tap anywhere else only closes what is open
  if (!b || (isGuest() && !guestMay(b.dataset))) return;
  // a tap on a photo that only peeks in brings it into view instead of opening the piece
  const w = e.target.closest('.swipe'),
    i = w ? [...w.children].findIndex((c) => c.contains(e.target)) : -1;
  if (
    i >= 0 &&
    i !== currentSlide(w) &&
    e.detail &&
    ((q) => q.left < w.getBoundingClientRect().left - 8 || q.right > w.getBoundingClientRect().right + 8)(
      w.children[i].getBoundingClientRect(),
    )
  ) {
    w.scrollTo({ left: w.children[i].offsetLeft - w.children[0].offsetLeft });
    return;
  }
  if (b.dataset.a === 'look' && Date.now() - lastTurnAt < 400) return; // the end of a drag is not a tap
  if (b.closest('#undo') && Date.now() - undoPulledAt < 400) return;
  const n = document.activeElement;
  if (n?.dataset.re && b.dataset.a !== 'del') {
    state.err = '';
    n.blur();
    if (state.err) return;
  } // finish a rename before leaving
  tappedId = b.id;
  actions[b.dataset.a](b.dataset, e);
  tappedId = '';
});
document.addEventListener('input', (e) => {
  const p = e.target.dataset.in;
  if (!p) return;
  const [o, k] = fieldAt(p);
  sayLimits(e.target);
  o[k] = e.target.value;
  syncTape();
  if (p === 'sup.ral') paintRal();
  if (p === 'sup.amt') {
    delete o.usual;
    followSize();
  }
  save();
});
document.addEventListener('keydown', (e) => {
  const d = e.target.dataset;
  if (e.key === 'Escape') document.body.classList.remove('shownotes');
  if (e.key === 'Enter' && d?.go) {
    e.preventDefault();
    actions[d.go]();
  } else if (e.key === 'Enter' && d?.re) {
    // prices and product numbers come one after another, so Enter goes on to the next field
    const all = [...document.querySelectorAll('[data-re=m2],[data-re=no]')],
      next = all[all.indexOf(e.target) + 1];
    if (!all.includes(e.target) || !next) return e.target.blur();
    e.target.blur();
    if (state.err) return;
    stopTyping(1);
    next.focus();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.re === 'saw') return actions.typedsaw(e.target);
  if (['cut', 'm2', 'no'].includes(e.target.dataset.re)) return actions.setBuying(e.target);
  if (e.target.dataset.re) return actions.rename(e.target.dataset.re, e.target.dataset.v, e.target.value);
  if (e.target.closest('.count')) {
    const [o, k] = fieldAt(e.target.dataset.in);
    if (o) {
      e.target.value = o[k] = pieceCount(o[k], mostOf(e.target.dataset.in), leastOf(e.target.dataset.in));
      sayLimits(e.target);
      save();
    }
    return;
  }
  if (e.target.id === 'restore') return readBackup(e.target.files[0]);
  if (e.target.id === 'barsphoto') return readBarsPhoto(e.target.files[0]);
  if (e.target.type === 'file' && state.v === 'p_name') return addProjectPicture(e.target.files[0]);
  if ('receipts' in e.target.dataset) return addReceipts([...e.target.files]);
  if (e.target.type === 'file') addPhotos([...e.target.files]);
});
