// The menu that slides up from the bottom.

const sheet = $('sheet');
function openSheet(name, html) {
  sheet.setAttribute('aria-label', name);
  sheet.innerHTML = `<div><h2 class="vh">${name}</h2>${html}<button class="vh" data-a="shutsheet">Close</button></div>`;
  const f = $('phone').getBoundingClientRect();
  sheet.style.cssText = `left:${f.left}px;width:${f.width}px;bottom:${Math.max(0, innerHeight - f.bottom)}px`;
  sheet.showModal();
  historyForOverlay();
}
// Something in it was picked: the step that opening it added to the phone's history is used up by the next screen, or taken back by syncHistory()
const leaveOverlayStep = () => {
  if (HOSTED && history.state?.full) history.replaceState({ d: history.state.d }, '');
};
function leaveSheet() {
  leaveOverlayStep();
  sheet.close();
}
sheet.addEventListener('close', () => {
  if (sheet.open) return; // another one was opened in its place
  sheet.innerHTML = sheet.className = sheet.style.cssText = '';
  delete sheet.dataset.kind;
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
    if (e.target === sheet || sheet.dataset.kind) return;
    y0 = e.clientY;
    dy = 0;
  });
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
