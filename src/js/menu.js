// The main menu, a panel over the whole screen, and the sheet that slides up from the bottom for everything smaller.

// The parts of the app come first and big, below them what is needed once in a while. Backup, samples, materials and the like are in
// App settings; a new entry only belongs in here if it is a part of the app of its own.
const menuHtml = () => {
  if (isGuest()) return guestMenu();
  const active = activeProjects().length,
    due = backupIsTheAnswer(),
    entry = (v, pic, label, small = '', more = '') =>
      `<li><button${more} data-a="pickopt" data-v="${v}" id="o-${v}">${icon(pic)}<span>${label}${small ? `<small>${small}</small>` : ''}</span></button></li>`,
    soon = (pic, label) => `<li><button disabled class="soon">${icon(pic)}<span>${label}</span>${SOON}</button></li>`,
    s = SYNC && state.sync;
  return `<div class="menuhead"><b aria-hidden="true">${tr('Menu')}</b><button id="shutmenu" data-a="shutsheet"><span class="vh">${tr('Close the menu')}</span>${icon('clear')}</button></div>
<nav aria-label="${tr('Menu')}"><ul>${entry('projects', 'list', tr('My projects'), active ? projectsText(active) : '')}${entry('receipts', 'receipt', tr('Receipts'), state.receipts.length ? receiptsText(state.receipts.length) : '')}${entry('tasks', 'wrench', tr('Maintenance checklist'), doneTasks() ? tasksText() : '')}${entry('statistics', 'chart', tr('Statistics'))}${soon('check', tr('Stocktake'))}</ul>
<ul class="minor">${entry('settings', 'tune', tr('App settings'), due ? tr('Backup needed') : '', due ? ' class="due"' : '')}${
    SYNC
      ? s
        ? entry(
            'sync',
            'user',
            esc(s.name),
            s.stop ? tr('Signed out') : tr('Signed in'),
            s.stop ? ' class="due"' : ' class="signedin"',
          )
        : entry(
            'sync',
            'user',
            tr('Sign in'),
            ...(ownThings().length
              ? [tr('Your stock is only on this device'), ' class="due"']
              : state.receipts.length
                ? [tr('Your receipts are only on this device'), ' class="due"']
                : [tr('Same stock on phone and computer')]),
          )
      : soon('user', tr('Sign in'))
  }</ul></nav>`;
};

const guestMenu = () =>
  `<div class="menuhead"><b aria-hidden="true">${tr('Menu')}</b><button id="shutmenu" data-a="shutsheet"><span class="vh">${tr('Close the menu')}</span>${icon('clear')}</button></div>
<nav aria-label="${tr('Menu')}"><ul class="minor">${[
    ['settings', 'tune', tr('App settings'), ''],
    ['sync', 'user', esc(state.sync.name), tr('You are a guest here')],
  ]
    .map(
      ([v, pic, label, small]) =>
        `<li><button data-a="pickopt" data-v="${v}" id="o-${v}">${icon(pic)}<span>${label}${small ? `<small>${small}</small>` : ''}</span></button></li>`,
    )
    .join('')}</ul></nav>`;

const sheet = $('sheet');
// how: nothing = a menu; 'panel' = the main menu, over the whole screen; 'low' = a question in the same place, which is what anything picked from a menu goes on with; 'above' = the
// question stands above the bar, so the switch in it stays in view, see ask.js
let sheetLeftAt = 0;
function openSheet(name, html, how) {
  const was = Date.now() - sheetLeftAt < 100; // it was open a moment ago, so it doesn't come up a second time
  for (const [k, on] of Object.entries({
    kind: how && (how === 'panel' ? how : 'ask'),
    low: how === 'low',
    stay: how === 'low' && was,
  }))
    if (on) sheet.dataset[k] = on;
    else delete sheet.dataset[k];
  sheet.setAttribute('aria-label', name);
  sheet.innerHTML = `<div><h2 class="vh">${name}</h2>${html}${how === 'panel' ? '' : `<button class="vh" data-a="shutsheet">${tr('Close')}</button>`}</div>`;
  onlyForGuests(sheet);
  const f = $('phone').getBoundingClientRect();
  sheet.style.cssText = `left:${f.left}px;width:${f.width}px;bottom:${Math.max(0, innerHeight - f.bottom)}px${how === 'panel' ? `;top:${f.top}px` : ''}`;
  sheet.showModal();
  showMore();
  historyForOverlay();
}
const sheetList = () => sheet.querySelector('ul');
function showMore() {
  const ul = sheetList();
  ul?.classList.toggle('fading', ul.scrollHeight - ul.clientHeight - ul.scrollTop > 4);
}
sheet.addEventListener('scroll', showMore, true);
addEventListener('resize', showMore);
// Something in it was picked: the step that opening it added to the phone's history is used up by the next screen, or taken back by syncHistory()
const leaveOverlayStep = () => {
  if (HOSTED && history.state?.full) history.replaceState({ d: history.state.d }, '');
};
function leaveSheet() {
  leaveOverlayStep();
  sheetLeftAt = Date.now();
  sheet.close();
}
sheet.addEventListener('close', () => {
  if (sheet.open) return; // another one was opened in its place
  sheet.innerHTML = sheet.className = sheet.style.cssText = '';
  for (const k of ['kind', 'low', 'stay']) delete sheet.dataset[k];
  if (state.take?.ask) return leaveOverlayStep(); // see ask.js
  historyAfterOverlay();
});
sheet.addEventListener('click', (e) => {
  if (e.target === sheet) actions.shutsheet();
});
// pulled down far enough, the sheet closes; a short pull lets it spring back
{
  let y0 = null,
    dy = 0,
    moved = 0;
  sheet.addEventListener('pointerdown', (e) => {
    if (e.target === sheet || (sheet.dataset.kind && !sheet.dataset.low) || e.target.closest('.choices, .boards'))
      return;
    if (e.target.closest('ul')?.scrollTop > 0) return; // that is scrolling back up
    y0 = e.clientY;
    dy = 0;
  });
  // at the top of a list that scrolls, a pull down is for the sheet, or the browser would take the finger away
  let from = null;
  sheet.addEventListener('touchstart', (e) => {
    from = e.touches.length === 1 && y0 !== null ? e.touches[0].clientY : null;
  });
  sheet.addEventListener(
    'touchmove',
    (e) => {
      if (from !== null && e.cancelable && e.touches[0].clientY > from) e.preventDefault();
    },
    { passive: false },
  );
  sheet.addEventListener('pointermove', (e) => {
    if (y0 === null) return;
    dy = Math.max(0, e.clientY - y0);
    if (dy > 8) {
      moved = Date.now();
      sheet.className = '';
      sheet.style.transform = `translateY(${dy}px)`;
    }
  });
  for (const t of ['pointerup', 'pointercancel'])
    sheet.addEventListener(t, () => {
      if (y0 === null) return;
      y0 = null;
      if (dy <= 8) {
        sheet.style.transform = '';
        return;
      }
      moved = Date.now();
      sheet.className = 'out';
      if (dy > 60) {
        sheet.style.transform = 'translateY(100%)';
        setTimeout(() => sheet.close(), 180);
      } else sheet.style.transform = '';
    });
  sheet.addEventListener(
    'click',
    (e) => {
      if (Date.now() - moved < 350) e.stopPropagation();
    },
    true,
  );
}
