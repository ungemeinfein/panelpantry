// Typing on a phone: makes room for the phone's keyboard.

const touchScreen = matchMedia('(pointer:coarse)'),
  TEXT_FIELDS = '#view input[type=text]:not(#invited *),#view textarea';
let scrollBeforeTyping = null;
function startTyping(e) {
  if (!touchScreen.matches) return;
  stopTyping(1);
  const v = $('view');
  scrollBeforeTyping ??= v.scrollTop;
  let n = e.closest('.num,.notef,.partin,.search') || e.closest('li,label,.col2') || e;
  const lone = n.matches('.notef'),
    // one item after another: what is on the list stays in sight, and so does what a search finds, the colours that fit,
    // and scanning instead of typing
    stays = n.matches('.extra') ? '.others,.others > .rows,.err' : n.matches('.search') ? '#hits' : '.scanit,#ralnow';
  if (n.matches('.search')) scrollBeforeTyping = 0;
  const pair = n.matches('.col2');
  for (; n !== v; n = n.parentNode)
    for (const x of n.parentNode.children)
      if (
        x !== n &&
        !(stays && x.matches(stays)) &&
        (lone || !x.matches('h1,h2,.err,.limit')) &&
        !(pair && x.id === 'addfull')
      )
        x.classList.add('hid');
  $('phone').classList.add('typing');
  v.scrollTop = 0;
  fitAboveKeyboard();
}
// How tall the page was without a keyboard, for this width. If it is much shorter now, the keyboard is what took the room.
// Where nothing reports a change, as in some framed pages, the button stays right under the field instead.
let fullHeight = 0,
  lastWidth = 0,
  paneSeen = 0,
  paneSeenFull = 0;
// A framed page may keep its height while the page around it gets shorter. Then only this tells how much of it can still be seen.
const pane = document.createElement('div');
pane.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;z-index:-1';
document.body.append(pane);
new IntersectionObserver(
  (a) => {
    const e = a.at(-1);
    paneSeen = e.intersectionRect.top < 1 ? e.intersectionRect.height : 0;
    if (!$('phone').classList.contains('typing')) paneSeenFull = paneSeen;
    fitAboveKeyboard();
  },
  { threshold: Array.from({ length: 51 }, (_, i) => i / 50) },
).observe(pane);
function fitAboveKeyboard() {
  const vv = visualViewport,
    f = $('phone');
  let h = vv && Math.abs(vv.scale - 1) < 0.02 ? Math.min(innerHeight, vv.height) : innerHeight;
  if (paneSeen > 150 && paneSeenFull - paneSeen > 120) h = Math.min(h, paneSeen);
  if (innerWidth !== lastWidth) {
    lastWidth = innerWidth;
    fullHeight = 0;
  }
  fullHeight = Math.max(fullHeight, h, innerHeight);
  const on = f.classList.contains('typing') && fullHeight - h > 120,
    v = $('view');
  f.classList.toggle('above', on);
  f.style.height = on ? h + 'px' : '';
  f.style.transform = on && vv?.offsetTop ? `translateY(${vv.offsetTop}px)` : '';
  if (on) {
    v.style.setProperty('--room', v.clientHeight - 64 + 'px');
    const e = document.activeElement;
    if (e?.matches(TEXT_FIELDS)) {
      const a = e.getBoundingClientRect(),
        b = v.getBoundingClientRect();
      if (a.bottom > b.bottom - 6) v.scrollTop += a.bottom - b.bottom + 6;
    }
  }
}
for (const t of [window, visualViewport]) t?.addEventListener('resize', fitAboveKeyboard);
visualViewport?.addEventListener('scroll', fitAboveKeyboard);
fitAboveKeyboard();
function stopTyping(keep) {
  if (!$('phone').classList.contains('typing')) return;
  $('phone').classList.remove('typing');
  fitAboveKeyboard();
  document.querySelectorAll('.hid').forEach((x) => x.classList.remove('hid'));
  if (!keep) {
    $('view').scrollTop = scrollBeforeTyping || 0;
    scrollBeforeTyping = null;
    syncTape();
  }
}
document.addEventListener('focusin', (e) => {
  if (e.target.matches(TEXT_FIELDS)) startTyping(e.target);
});
document.addEventListener('focusout', (e) =>
  setTimeout(() => {
    if (!document.activeElement?.matches(TEXT_FIELDS)) stopTyping();
    if (e.target.matches?.('.notef textarea') && document.activeElement !== e.target) micMessage = '';
    closeNote();
  }, 200),
);
// Tapping a number picks all of it, so typing replaces it instead of landing in the middle. A second tap sets the cursor as usual.
let justSelected = null;
document.addEventListener('focusin', (e) => {
  justSelected = e.target.matches(
    '.num input,.sizes input,.volume input,[data-re=m2],[data-re=no],[data-re=cut],[data-re=saw]',
  )
    ? e.target
    : null;
  justSelected?.select();
});
document.addEventListener('click', (e) => {
  if (e.target === justSelected) justSelected.select();
  justSelected = null;
});
// a tap on a button must not close the keyboard first, or the button would move away under the finger
document.addEventListener('mousedown', (e) => {
  if ($('phone').classList.contains('typing') && e.target.closest('#phone button')) e.preventDefault();
});
// keyboard put away with the phone's own back button, where the browser tells us
let lastViewHeight = visualViewport?.height;
visualViewport?.addEventListener('resize', () => {
  const h = visualViewport.height;
  if (h > lastViewHeight + 120 && $('phone').classList.contains('typing')) document.activeElement.blur();
  lastViewHeight = h;
});
