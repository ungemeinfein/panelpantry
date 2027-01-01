// Shows the current screen. Everything is drawn anew after each change; the stock is small enough for that.

const UNDO_SCREENS = [
  'home',
  'results',
  'used',
  'stock',
  'presets',
  'mat',
  'piece',
  'projects',
  'archive',
  'project',
  'p_stock',
  'reserved',
  'rests',
  'shop',
  'receipts',
  'supplies',
  'supply',
  'fan',
  'bookmarks',
  'tasks',
  'settings',
];
// A tap can bring up a button at the bottom, which leaves less room for the page: what was tapped moves up with it, instead of
// disappearing behind the button
let tappedId = '';
function keepInView(room) {
  const v = $('view'),
    row = tappedId && seenBottom() < room && $(tappedId);
  if (!row || !v.contains(row)) return;
  const below = (row.closest('li') || row).getBoundingClientRect().bottom + 12 - seenBottom();
  if (below > 0) v.scrollBy({ top: below, behavior: reducedMotion() ? 'auto' : 'smooth' });
}
function render() {
  if (shownScreen !== state.v) {
    listMenu = '';
    stopListening();
    micMessage = '';
    searchByKeyboard = 0;
    forgetTop();
  }
  const el = document.activeElement,
    typed = $('phone').classList.contains('typing') && el?.matches(TEXT_FIELDS);
  stopTyping();
  const act = typed && !state.err ? '' : el?.id,
    v = $('view'),
    top = v.scrollTop,
    room = seenBottom();
  tidyProjects();
  if (screenIsStale()) {
    state.v = 'home';
    state.hist = [];
  }
  // a size screen opens on a sensible value, never on zero
  const sz = {
    s_long: ['sf', 'tmp', 1000],
    s_wide: ['sf', 'tmpw', 500],
    f_len: ['find', 'l', 1000],
    f_wid: ['find', 'w', 500],
    a_len: ['form', 'l', 1000],
    a_wid: ['form', 'w', 500],
  }[state.v];
  if (sz && shownScreen !== state.v && !toNumber(state[sz[0]][sz[1]]))
    state[sz[0]][sz[1]] = String(Math.min(sz[2], state[sz[0]].max || sz[2]));
  const flight = beforeFlight(),
    o = screens[state.v](),
    again = shownScreen === state.v,
    first = !shownScreen;
  $('head').innerHTML = headerHtml(o.nobar);
  v.className = ['home', 'used'].includes(state.v) ? state.v : searchEnd() ? 'ended' : '';
  $('phone').className = state.v === 'home' && !isVisitor() ? 'athome' : '';
  v.innerHTML = newsHtml() + (state.err ? `<p class="err" role="alert">${esc(state.err)}</p>` : '') + o.h;
  $('bar').innerHTML = o.b || '';
  onlyForGuests($('head'), v, $('bar'));
  measureBars();
  const u = $('undo');
  u.hidden = !(state.undo && (state.undo.stays ? state.v === 'home' : UNDO_SCREENS.includes(state.v)));
  const on =
    !u.hidden && state.undo.listed && state.v !== 'shop'
      ? `<button id="tolisted" data-a="shop" data-v="0">${tr('Open list')}</button>`
      : '';
  u.innerHTML = u.hidden
    ? ''
    : `<p>${esc(state.undo.text)}</p><div><button id="undoit" data-a="undo">${state.undo.draft ? tr('Carry on') : tr('Undo')}</button>${on}</div>`;
  u.className = '';
  u.toggleAttribute('data-two', !!on);
  u.style.cssText = '';
  startUndoTimer();
  v.scrollTop = again && !state.err ? top : 0;
  if (again && act && $(act)) $(act).focus({ preventScroll: true });
  if (again) keepInView(room);
  const fresh = shownScreen !== state.v;
  const was = shownScreen;
  shownScreen = state.v;
  syncTape();
  if (fresh) glideTape();
  const samePiece = ['piece', 'used'].includes(state.v) && ['piece', 'used'].includes(was), // doesn't turn again
    another = fresh && !samePiece;
  paintDrawings(another && !flight, another);
  refreshSupplyOptions();
  paintWheel();
  placeDeck(was);
  placeFan();
  placePaintPage(fresh && !flight);
  if (flight) takeOff(flight);
  fillThumbs();
  placeFilters();
  paintReceipts();
  paintScanner();
  if (!save()) warnNoRoom();
  syncHistory();
  paintAsk();
  // a new screen starts at its heading, for screen readers and keyboards
  if (fresh && !first) {
    const h = v.querySelector('h1');
    if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  }
}
const go = (v, replace) => {
  if (!replace && state.v !== v) state.hist.push(state.v);
  state.v = v;
  state.err = '';
  render();
};
const showError = (t) => {
  state.err = t;
  render();
};
