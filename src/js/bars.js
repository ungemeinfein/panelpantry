// The bars at the top and the bottom are frosted glass, and the page scrolls through under them. For that the page has to know how high
// they are (see #view in styles.css), and whoever asks what is in sight has to leave out what lies under them.

const barHeight = (id) => $(id).getBoundingClientRect().height;
function measureBars() {
  $('phone').style.setProperty('--head-high', `${barHeight('head')}px`);
  $('phone').style.setProperty('--bar-high', `${barHeight('bar')}px`);
}
// the part of the page that nothing lies on, from the top of the screen
const seenTop = () => Math.max($('view').getBoundingClientRect().top, $('head').getBoundingClientRect().bottom);
const seenBottom = () => $('view').getBoundingClientRect().bottom - (isTyping() ? 0 : barHeight('bar'));
const isTyping = () => $('phone').classList.contains('typing');
// turning the phone, larger letters, the keyboard: render() measures by itself
const barSizes = new ResizeObserver(measureBars);
for (const id of ['head', 'bar']) barSizes.observe($(id), { box: 'border-box' });
