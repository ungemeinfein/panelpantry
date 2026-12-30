// Pulling past the end of a screen stretches it a little, on every screen, long or short, the way Android does in its own apps.
// iPhones bounce by themselves (see #view::after in styles.css), so they are left alone.
if (!CSS.supports('-webkit-touch-callout', 'none')) {
  const phone = $('phone'),
    view = $('view'),
    MOST = 0.045; // how much longer a screen gets at the very most
  let from = null, // where the finger went down
    pull = 0, // -1 to 1, negative at the lower end
    frame = 0;
  document.documentElement.classList.add('ownstretch');
  // The page of a piece is not stretched as a whole: its cards move apart, each a little further than the one before, and the drawing
  // behind them comes closer
  const spread = () => {
    const parts = [...view.children],
      far = pull < 0 ? parts.length - 1 : 0;
    parts.forEach((e, i) => (e.style.translate = pull ? `0 ${pull * (6 + 16 * Math.abs(i - far))}px` : ''));
    const drawing = view.querySelector('canvas.big');
    if (drawing) drawing.style.scale = 1 + 0.12 * Math.max(0, pull);
  };
  const show = () => {
    if (state.v === 'piece') return spread();
    view.style.transformOrigin = pull < 0 ? '50% 100%' : '50% 0';
    view.style.transform = pull ? `scaleY(${1 + MOST * Math.abs(pull)})` : '';
    if (state.v === 'home')
      phone.style.setProperty('--pull', Math.abs(pull)); // the photo behind moves less
    else phone.style.removeProperty('--pull');
  };
  const letGo = () => {
    from = null;
    cancelAnimationFrame(frame);
    let before = performance.now();
    const back = (now) => {
      pull *= Math.exp(-Math.max(0, now - before) / 85);
      before = now;
      if (Math.abs(pull) < 0.01) pull = 0;
      show();
      if (pull) frame = requestAnimationFrame(back);
    };
    if (pull) frame = requestAnimationFrame(back);
  };
  view.addEventListener(
    'touchstart',
    (e) => {
      cancelAnimationFrame(frame);
      // these have a use of their own for the finger
      from =
        e.touches.length > 1 || reducedMotion() || e.target.closest('textarea, .tapebox, .num button, canvas[data-big]')
          ? null
          : { x: e.touches[0].clientX, y: e.touches[0].clientY, edge: 0, down: 0 };
      if (!from && pull) letGo();
    },
    { passive: true },
  );
  view.addEventListener(
    'touchmove',
    (e) => {
      if (!from) return;
      const { clientX: x, clientY: y } = e.touches[0],
        down = y > from.y,
        end = down ? view.scrollTop <= 0 : view.scrollTop + view.clientHeight >= view.scrollHeight - 1;
      if (!from.edge) {
        if (Math.abs(x - from.x) > Math.abs(y - from.y)) return; // sideways: a row or a gallery being swiped
        if (!end) return void ([from.x, from.y] = [x, y]); // still scrolling
        if (Math.abs(y - from.y) < 6) return;
        from.edge = 1;
        from.down = down;
      }
      const over = from.down ? y - from.y : from.y - y;
      if (over <= 0) {
        [from.x, from.y, from.edge] = [x, y, 0];
        pull = 0;
      } else pull = (from.down ? 1 : -1) * (1 - Math.exp(-over / 220));
      show();
    },
    { passive: true },
  );
  for (const end of ['touchend', 'touchcancel']) view.addEventListener(end, letGo, { passive: true });
}
