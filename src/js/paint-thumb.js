// The small still picture of a container on the cards of paint: bucket, tin or spray can at a glance, with the round sample of the colour on
// it. Drawn once for each kind and size, spray cans for each colour too, by the same scene as the row (paint-scene.js), then it is a plain image, so a long list
// scrolls as before. Without a printed label, which nobody could read there. Without WebGL 2 the sample stands alone.

const THUMB = [84, 92], // px
  THUMB_TURN = 0.45, // of a box
  thumbs = new Map(); // kind|millilitres|colour → data URL. Only spray cans show their colour
let thumbsDue = 0;

const thumbHtml = (s) => {
  const key = s.k === 'box' ? `box|${boxLook(s)}` : `${s.k}|${s.ml}|${(s.k === 'can' && s.ral) || ''}`,
    made = thumbs.get(key);
  return scene === 0 && !made ? '' : `<img class="tub" data-tub="${esc(key)}"${made ? ` src="${made}"` : ''} alt="">`;
};
function drawThumb(key) {
  const [k, ml, ral] = key.split('|'),
    p = k === 'box' ? JSON.parse(ml) : { k, ml: +ml, ral },
    thing = { p: { ...p, q: 1, o: 0 }, x: 0, z: 0, a: 0 },
    [W, H] = THUMB;
  const close = k === 'box' && hasCloseUp(p);
  // turned a little, so that its side is seen; then it is wider than its front
  const size = k === 'box' && containerSize('box', boxSize(p));
  if (size) thing.a = THUMB_TURN;
  pileUp([thing], (W - 6) * (size ? size.w / (size.w * Math.cos(THUMB_TURN) + size.d * Math.sin(THUMB_TURN)) : (W - 8) / (W - 6)), H - 16); // prettier-ignore
  if (k === 'box') paintCard(thing);
  drawContainers(
    Object.assign(sceneCamera(W, H, close ? H - thing.high - 15 : 9 + (H - 16 - thing.high) * 0.4), {
      wall: [-300, W * 4],
    }),
    [thing],
    3,
    true,
  );
  if (close) drawCloseUp(p, [W - 24, H - 25, 22], { width: W, height: H }, 3, 0);
  dropCard(thing);
  return scene.cv.toDataURL();
}
// After every change of the screen: the cards are there at once, the pictures come right after, one at a time
function fillThumbs() {
  cancelAnimationFrame(thumbsDue);
  const next = [...document.querySelectorAll('.tub:not([src])')];
  if (!next.length) return;
  thumbsDue = requestAnimationFrame(() => {
    if (flying) return fillThumbs(); // the scene is busy
    if (!getScene() || !paintShop()) return next.forEach((img) => img.remove());
    if (scene.cv.isConnected) return; // and here it shows something else
    const key = next[0].dataset.tub;
    thumbs.set(key, drawThumb(key));
    for (const img of next) if (img.dataset.tub === key) img.src = thumbs.get(key);
    fillThumbs();
  });
}
