// One RAL colour filling the screen, like the card of a paint shop: the colour, and below it what it is called in other systems. To hold
// the phone next to a tin or lean it against something. A tap on the colour hides the rest, another brings it back.

// Leaning somewhere, the screen must not go dark. Phones that don't know this, or refuse, just do so as usual
let awake = null;
const stayAwake = async () => {
  try {
    const lock = await navigator.wakeLock?.request('screen');
    if ($('full').open && $('full').className === 'colour') awake = lock;
    else lock?.release();
  } catch {}
};
// the phone lets go of it by itself when the app is put away
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && $('full').open && $('full').className === 'colour') stayAwake();
});
$('full').addEventListener('close', () => {
  $('full').className = '';
  $('full').style.removeProperty('--colour');
  awake?.release().catch(() => {});
  awake = null;
});

const colourButton = (code) =>
  isRal(code)
    ? `<button class="showcolour" id="showcolour" data-a="showcolour" data-v="${code}">${ralHtml(code)}<span class="vh">${tr(', show full screen')}</span>${icon('more')}</button>`
    : ralHtml(code);

Object.assign(actions, {
  showcolour({ v }) {
    if (!isRal(v) || $('full').open) return;
    const f = $('full');
    f.className = 'colour';
    f.style.setProperty('--colour', ralColour(v));
    f.setAttribute('aria-label', ralText(v));
    f.innerHTML = `<button id="bare" data-a="barecolour" aria-pressed="false" aria-label="${tr('Show only the colour')}"></button><section><h2>RAL ${v}</h2><p>${ralName(v)}<span lang="${language === 'de' ? 'en' : 'de'}">${ralOther(v)}</span></p><dl>${colourValues(
      v,
    )
      .map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`)
      .join(
        '',
      )}</dl><small>${tr('Close, not exact. Judge it with the screen bright and night mode off.')}</small><button id="shut" data-a="shut">${tr('Close')}</button></section>`;
    f.showModal();
    $('shut').focus({ preventScroll: true });
    historyForOverlay();
    stayAwake();
  },
  barecolour() {
    const bare = $('bare').getAttribute('aria-pressed') !== 'true';
    $('bare').setAttribute('aria-pressed', bare);
    document.querySelector('#full section').hidden = bare;
  },
});
