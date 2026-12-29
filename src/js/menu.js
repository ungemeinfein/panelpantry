const sheet = $('sheet');
sheet.addEventListener('close', () => {
  sheet.innerHTML = sheet.className = sheet.style.cssText = '';
  if (HOSTED && history.state?.full) {
    ignorePops = 1;
    history.back();
  }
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
    if (e.target === sheet) return;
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
