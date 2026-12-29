const currentSlide = (w) => {
  if (w.scrollLeft >= w.scrollWidth - w.clientWidth - 4) return w.children.length - 1;
  const c = [...w.children],
    x = w.scrollLeft + c[0].offsetLeft;
  return c.reduce((b, e, i) => (Math.abs(e.offsetLeft - x) < Math.abs(c[b].offsetLeft - x) ? i : b), 0);
};
const updateDots = (t) => {
  const n = currentSlide(t);
  [...t.nextElementSibling.children].forEach((d, i) => (d.className = i === n ? 'on' : 'off'));
};
document.addEventListener(
  'scroll',
  (e) => {
    const t = e.target;
    if (t.classList?.contains('swipe') || t.classList?.contains('reel')) updateDots(t);
  },
  true,
);
$('full').addEventListener('close', () => {
  $('full').innerHTML = '';
  if (HOSTED && history.state?.full) {
    ignorePops = 1;
    history.back();
  }
  const b = document.querySelector('#view canvas.box[data-big]');
  if (b) {
    yaw = YAW;
    lean = 0;
    paintBox(b);
  }
});
