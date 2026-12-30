// “Share picture” and “Share link” behind the three dots, both handed to the phone's share menu. A computer downloads the picture.
// The link opens a page with the drawing to turn and all sizes, see share-link.js and ../piece/. Hardware and paint have no such
// drawing, and a link can't carry a photo, so there it is only the picture.
//
// The picture is built like the item's card in the list, in the same colours: number and size, the drawing, then the facts in cells.
// Added to it is what whoever gets it can't see: which way the grain runs and the first photo. Left out is what only concerns the
// workshop: location, note, projects and what is reserved. Of several alike it says how many are free. The banana is left out too, as
// the size is written on it.
//
// No text goes along with the picture: iPhones are known to drop either the text or the picture when both are shared at once. He writes in the chat.

const SHARE_WIDTH = 1080; // px, what messengers show without shrinking it further
const SHARE_EDGE = 40;
const SHARE_PAD = 48;

// the colours of the app, from the top of styles.css
const shareLook = (name) => getComputedStyle(document.body).getPropertyValue(`--${name}`);
const shareFont = (size, weight) => `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;
// one line of text, smaller if it would not fit otherwise; returns its width
const shareText = (g, text, x, y, { size, weight = 400, colour = shareLook('ink'), room = 1e9 }) => {
  g.font = shareFont(size, weight);
  const wide = g.measureText(text).width;
  if (wide > room) g.font = shareFont((size * room) / wide, weight);
  g.fillStyle = colour;
  g.fillText(text, x, y);
  return Math.min(wide, room);
};
const shareDrawing = (p, w, h) => {
  const c = document.createElement('canvas');
  c.className = 'box';
  c.dataset.p = p.id;
  c.dataset.mini = c.dataset.plain = 1;
  c.style.cssText = `position:fixed;left:-9999px;top:0;width:${w / PLAIN_SCALE}px;height:${h / PLAIN_SCALE}px`;
  document.body.append(c); // it takes its size from the page
  paintBox(c);
  c.remove();
  return c;
};
const loadPicture = (src) =>
  new Promise((ok) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = src;
  });

// title, label = the number on the wood, middle = picture in the card, cells = facts, two to a line; [text, 1] takes a whole line
// photo = below the card, as wide as it is
function paintShare({ label, title, unit = '', middle, cells, photo }) {
  const inner = SHARE_WIDTH - 2 * SHARE_EDGE,
    room = inner - 2 * SHARE_PAD,
    HEAD = 148,
    CELL = 96,
    fitted = (im, most) => {
      const k = Math.min(inner / im.width, most / im.height);
      return [im.width * k, im.height * k];
    },
    middleSize = middle && (middle.nodeName === 'CANVAS' ? [middle.width, middle.height] : fitted(middle, 760)),
    middleHeight = middle ? middleSize[1] + 48 : 0,
    rows = [];
  for (const [text, whole] of cells) {
    const last = rows.at(-1);
    if (whole || !last || last.length > 1 || last.whole) rows.push(Object.assign([text], { whole }));
    else last.push(text);
  }
  const cardHeight = HEAD + middleHeight + rows.length * CELL,
    photoSize = photo && fitted(photo, 1100),
    c = document.createElement('canvas'),
    g = c.getContext('2d'),
    line = (x1, y1, x2, y2) => g.fillRect(x1, y1, Math.max(2, x2 - x1), Math.max(2, y2 - y1));
  c.width = SHARE_WIDTH;
  c.height = Math.round(SHARE_EDGE * 2 + cardHeight + (photo ? photoSize[1] + SHARE_EDGE : 0));
  g.fillStyle = shareLook('bg');
  g.fillRect(0, 0, c.width, c.height);
  g.save();
  g.translate(SHARE_EDGE, SHARE_EDGE);
  g.beginPath();
  g.roundRect(0, 0, inner, cardHeight, 28);
  g.fillStyle = shareLook('card');
  g.fill();
  g.clip();
  let x = SHARE_PAD;
  if (label) {
    g.font = shareFont(46, 600);
    const w = g.measureText(label).width + 36;
    g.strokeStyle = shareLook('soft');
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(x, 41, w, 66, 12);
    g.stroke();
    shareText(g, label, x + 18, 91, { size: 46, weight: 600 });
    x += w + 28;
  }
  const unitRoom = unit ? 90 : 0;
  x += shareText(g, title, x, 101, { size: 76, weight: 700, room: inner - SHARE_PAD - x - unitRoom });
  if (unit) shareText(g, unit, x + 16, 101, { size: 42, colour: shareLook('soft') });
  if (middle) {
    const [w, h] = middleSize;
    g.drawImage(middle, (inner - w) / 2, HEAD + 24, w, h);
  }
  rows.forEach((row, i) => {
    const y = HEAD + middleHeight + i * CELL,
      half = inner / 2;
    g.fillStyle = shareLook('rim');
    line(0, y, inner, y);
    if (row.length > 1) line(half, y, half, y + CELL);
    row.forEach((text, k) =>
      shareText(g, text, SHARE_PAD + k * half, y + 63, {
        size: 42,
        weight: 500,
        room: row.length > 1 ? half - 2 * SHARE_PAD + 16 : room,
      }),
    );
  });
  if (middle) {
    g.fillStyle = shareLook('rim');
    line(0, HEAD, inner, HEAD);
  }
  g.restore();
  if (photo) {
    const [w, h] = photoSize;
    g.beginPath();
    g.roundRect((SHARE_WIDTH - w) / 2, SHARE_EDGE * 2 + cardHeight, w, h, 20);
    g.clip();
    g.drawImage(photo, (SHARE_WIDTH - w) / 2, SHARE_EDGE * 2 + cardHeight, w, h);
  }
  return c;
}

const sharePiece = async (p) => {
  const [first] = photosOf(p),
    n = freeCount(p) || p.q;
  return paintShare({
    label: p.no,
    title: `${longSide(p)} × ${shortSide(p)}`,
    unit: 'mm',
    middle: shareDrawing(p, 880, 430),
    cells: [
      [p.m],
      [`${p.t} mm thick`],
      ...(n > 1 ? [[piecesText(n)]] : []),
      ...(p.re ? [['Reclaimed']] : []),
      ...(showsGrain(p.m) ? [[`Grain ${grainSide(p)}`, 1]] : []),
    ],
    photo: first && (await loadPicture(first)),
  });
};
const shareSupply = async (s) => {
  const [first] = picturesIn(s);
  return paintShare({
    title: screwName(s),
    middle: first && (await loadPicture(first)),
    cells: [
      ...(inPaint(s) ? [[volumeText(s.ml)]] : []),
      ...(BASES[s.base] ? [[BASES[s.base]]] : []),
      [amountText(s)],
      ...(s.no ? [[`Item no. ${s.no}`]] : []),
    ],
  });
};
const shareFile = async (canvas, name) =>
  new File(
    [await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.92))],
    `${name.replace(/×/g, 'x').replace(/[\\/:*?"<>|]+/g, '-')}.jpg`,
    { type: 'image/jpeg' },
  );

// A phone opens its share menu only right after a tap, so the picture is made while the options are being read
let sharing = null; // { key, file: a promise }
const shareReady = (kind, id) => {
  const x = kind === 'piece' ? pieceById(id) : supplyById(id),
    key = [kind, id, x.q, x.o].join(); // supplies can be counted while the options are open
  if (sharing?.key !== key) {
    sharing = {
      key,
      file:
        kind === 'piece'
          ? sharePiece(x).then((c) => shareFile(c, `${x.m} ${longSide(x)} × ${shortSide(x)} × ${x.t} mm`))
          : shareSupply(x).then((c) => shareFile(c, supplyName(x))),
    };
    sharing.file.catch(() => {}); // told after the tap
  }
  return sharing.file;
};
// after the menu has slid in, so that stays smooth
const prepareShare = (kind, id) => {
  sharing = null;
  setTimeout(() => sheet.open && shareReady(kind, id), 350);
};
const shareItem = async (kind, id) => {
  try {
    await saveFile(await shareReady(kind, id));
  } catch {
    showError('Making the picture did not work.');
  }
};
// what stands in front of the link; he can still change it in the chat
const linkText = (p, n) => {
  // "birch ply" inside a sentence, but MDF, and what he named himself stays as he wrote it
  const m =
    startMaterials().some((x) => x.n === p.m) && /^.[a-z]/.test(p.m) ? p.m[0].toLowerCase() + p.m.slice(1) : p.m;
  return `Look at ${n > 1 ? `these ${n} pieces` : 'this piece'} of ${p.t} mm ${m}, ${sizeText(p)}`;
};

Object.assign(actions, {
  // text and link as one, as some apps keep only one of two
  async sharelink(d) {
    const p = pieceById(+d.v),
      n = freeCount(p) || p.q,
      text = `${linkText(p, n)}\n${pieceLink(p, n)}`;
    try {
      if (navigator.share) return await navigator.share({ text });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
    if (!(await copyText(text))) return showError('Copying did not work here.');
    openSheet('Link copied', `<p class="about"><b>Link copied</b> ${esc(linkText(p, n))}</p>`);
  },
  sharepiece: (d) => shareItem('piece', +d.v),
  sharesupply(d) {
    leaveOverlays();
    shareItem('supply', +d.v);
  },
});
