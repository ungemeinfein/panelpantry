// The page of a paint shows its container as the row does (paint-deck.js), larger, and a finger turns it. From the row to the page and
// back it never disappears: it is the same room with the same things in it all the way. The one in front comes nearer while the others
// step aside, and the camera moves on to where the page has it. So shadows and reflections are right at every moment, and the last
// picture on the way is the first one on the page. For sheets see flight.js.

const PAGE_FLOOR = 56, // px from the lower edge of the picture to the front of it
  PAGE_TURN = 0.011; // for a px of the finger
let pageThing = null, // what is on show: an item like those in deckRow, with yaw = how far it is turned
  pageTurn = 0; // the frame it moves in by itself

const paintPageHtml = (s) =>
  `<div id="paintbox"${hasRealSize(s) ? ` data-a="realsize" data-v="${s.id}"` : ''} role="img" aria-label="${tr`Drawing of ${nameHtml(s)}, can be turned`}"></div>`;
const pageSharp = () => Math.min(devicePixelRatio || 1, 3);
function pageCamera() {
  const { clientWidth: W, clientHeight: H } = $('paintbox');
  return Object.assign(sceneCamera(W, H, PAGE_FLOOR), { wall: [-300, W * 1.15] });
}
function paintPage(yaw) {
  const box = $('paintbox');
  if (!box || !pageThing || flying) return;
  if (scene.cv.parentNode !== box) box.append(scene.cv);
  pageThing.a = pageThing.yaw = yaw;
  const camera = pageCamera();
  drawContainers(camera, [pageThing], pageSharp());
  box.toggleAttribute(
    'data-close',
    !!pageThing.close && drawCloseUp(pageThing.p, pageThing.close, camera, pageSharp(), yaw),
  );
}
// After every change of the screen. turnsIn: it comes from somewhere else than the row, so it turns into place, as a sheet does
function placePaintPage(turnsIn) {
  cancelAnimationFrame(pageTurn);
  const box = $('paintbox'),
    was = pageThing;
  if (was) dropCard(was);
  pageThing = null;
  if (!box) return;
  if (!getScene() || !paintShop()) return box.remove();
  const p = supplyById(state.sid);
  pageThing = { p, x: 0, z: 0, a: 0, yaw: !turnsIn && was?.p.id === p.id ? was.yaw : 0 };
  const size = pageThing.p.k === 'box' ? containerSize('box', boxSize(pageThing.p)).w / containerSize('box', 3).w : 1; // a small box looks small
  const { clientWidth: W, clientHeight: H } = box,
    room = Math.min(W, 460); // on a wide screen the two stay together
  if (hasCloseUp(p) && p.k === 'box') {
    const radius = Math.min(room * 0.165, H * 0.3);
    pageThing.close = [W / 2 + room / 2 - radius - 14, H * 0.43, radius];
    pageThing.x = -room * 0.155;
  }
  pileUp(
    [pageThing],
    (pageThing.close ? room * (supplyTotal(p) > 2 ? 0.42 : 0.48) : box.clientWidth * 0.62) * size,
    box.clientHeight - PAGE_FLOOR - 14,
  );
  paintCard(pageThing);
  if (!turnsIn || reducedMotion()) return paintPage(pageThing.yaw);
  let began;
  const move = (now) => {
    began ??= now;
    const t = Math.min(1, (now - began) / 1100);
    paintPage(-0.8 * (1 - t) ** 3);
    if (t < 1) pageTurn = requestAnimationFrame(move);
  };
  paintPage(-0.8);
  pageTurn = requestAnimationFrame(move);
}
addEventListener('resize', () => $('paintbox') && placePaintPage());

// ---- the finger

// A tap on a box of screws shows one in its real size, as the button below it does. Turning it is no tap
let paintDragged = 0; // px
document.addEventListener('click', (e) => e.detail && paintDragged > 6 && e.target.closest?.('#paintbox') && e.stopPropagation(), true); // prettier-ignore

document.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button || !e.target.closest?.('#paintbox') || !pageThing) return;
  cancelAnimationFrame(pageTurn);
  let x = e.clientX,
    at = e.timeStamp,
    speed = 0;
  paintDragged = 0;
  const thing = pageThing,
    move = (m) => {
      if (m.pointerId !== e.pointerId || pageThing !== thing) return;
      const far = (m.clientX - x) * PAGE_TURN;
      speed = speed * 0.6 + (far / Math.max(1, m.timeStamp - at)) * 0.4;
      paintDragged += Math.abs(m.clientX - x);
      x = m.clientX;
      at = m.timeStamp;
      paintPage(thing.yaw + far);
    },
    up = (m) => {
      if (m.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      if (m.type === 'pointercancel' || m.timeStamp - at > 60 || reducedMotion()) return;
      let before = performance.now();
      const roll = (now) => {
        const ms = Math.min(40, Math.max(0, now - before));
        before = now;
        if (pageThing !== thing || Math.abs(speed) < 2e-5) return;
        paintPage(thing.yaw + speed * ms);
        speed *= Math.exp(-ms / 260);
        pageTurn = requestAnimationFrame(roll);
      };
      pageTurn = requestAnimationFrame(roll);
    };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
});

// ---- on the way

// what is there to start from, if this is a way from the row to one of them or back
function beforePaintFlight() {
  const front = deckRow[deckFront],
    box = $('paintbox');
  if (state.v === 'supply' && $('deck') && front?.id === state.sid && front.spot)
    return { paint: 1, to: 'page', row: deckRow.filter((e) => e.spot), front, camera: deckCamera, room: $('deck').getBoundingClientRect() }; // prettier-ignore
  if (shownScreen === 'supply' && state.v === 'supplies' && box && pageThing?.p.id === state.sid)
    return { paint: 1, to: 'row', thing: { ...pageThing }, camera: pageCamera(), room: box.getBoundingClientRect() };
  return null;
}
function paintTakeOff(start) {
  const v = $('view'),
    there = start.to === 'page',
    box = there ? $('paintbox') : $('deck');
  if (!box || !getScene() || v.scrollTop) return;
  const front = there ? start.front : deckRow[deckFront],
    page = there ? pageThing : start.thing;
  if (!page || front?.p.id !== page.p.id) return;
  const home = v.getBoundingClientRect(),
    row = there ? start.row : deckRow.filter((e) => e.spot),
    rooms = [start.room, box.getBoundingClientRect()],
    cameras = [start.camera, there ? pageCamera() : deckCamera];
  if (!there) for (const list of [rooms, cameras]) list.reverse(); // both as [row, page] from here on
  const top = Math.min(...rooms.map((r) => r.top)),
    low = Math.max(...rooms.map((r) => r.bottom)),
    { cv } = scene,
    layer = document.createElement('div'),
    spots = row.map(({ x, z, a }) => [x, z, a]),
    yaw = Math.atan2(Math.sin(page.yaw), Math.cos(page.yaw)), // the short way round
    begins = cameras.map(sceneTop),
    ms = there ? FLIGHT : FLIGHT_BACK;
  layer.className = 'flight';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = `width:${home.width}px;height:${home.height}px`;
  cv.style.cssText = `left:${rooms[0].left - home.left}px;top:${top - home.top}px;width:${rooms[0].width}px;height:${low - top}px`;
  layer.append(cv);
  v.append(layer);
  v.classList.add('flying', there ? 'landing' : 'returning');
  $('bar').classList.add('flying');
  for (const e of row) paintCard(e);
  let began = 0,
    frame = 0;
  const end = () => {
    if (flying !== end) return;
    flying = null;
    cancelAnimationFrame(frame);
    cv.style.cssText = '';
    layer.remove();
    v.classList.remove('flying', 'landing', 'returning');
    $('bar').classList.remove('flying');
    if (there) {
      for (const e of row) dropCard(e);
      return paintPage(0);
    }
    if (!$('deck')) return;
    $('deck').append(cv);
    paintDeck();
  };
  const draw = (now) => {
    if (!layer.isConnected) return end();
    began ||= now;
    const t = Math.min(1, (now - began) / ms),
      far = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2,
      near = there ? far : 1 - far, // 0 in the row, 1 on the page
      mix = (a, b) => a + (b - a) * near,
      of = (f) => mix(f(0), f(1)),
      bigger = (page.scale / front.scale) ** near,
      camera = {
        width: rooms[0].width,
        height: low - top,
        floor: low - of((i) => rooms[i].bottom - cameras[i].floor),
        far: of((i) => cameras[i].far),
        wall: [0, 1].map((n) => of((i) => cameras[i].wall[n])),
        top: of((i) => begins[i]),
      };
    row.forEach((e, i) => {
      const [x, z, a] = spots[i];
      if (e === front) return Object.assign(e, { x: mix(x, page.x), z: mix(z, page.z), a: mix(a, yaw) });
      e.x = x + Math.sign(x - front.x || i - row.indexOf(front)) * near * camera.width * 1.25;
    });
    const things = row
      .filter((e) => e === front || inPaintView(e.x, e.wide, camera.width))
      .map((e) => (e === front ? { ...e, scale: e.scale * bigger, high: e.high * bigger } : e));
    drawContainers(camera, things, Math.min(devicePixelRatio || 1, 2));
    if (t < 1) return (frame = requestAnimationFrame(draw));
    end();
  };
  flying = end;
  draw(performance.now());
}
