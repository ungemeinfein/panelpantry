// Barcodes on boxes, buckets and spray cans. A code is only a number: the name comes from what he typed in the first time (eans of a supply) or,
// for a code the app has never seen, from a free public list on the web. That list is asked for nothing but the number.
//
//   state.scan   the code just scanned, while adding hardware or paint: code, id = the one it belongs to,
//                look = what the public list says: 'busy', 'none', 'off' (no answer) or what guessFrom() makes of it
//
// Several supplies may share a code: tinted paint has the code of its white base, whatever the colour.
// What the number itself says is in barcode.js. SCANNER in platform.js says where the reader and the public list are; null = no scanning in this edition.

const withEan = (code) => state.supplies.filter((s) => s.eans?.includes(code));

// ---- the camera

let camera = null, // the running picture
  cameraError = '',
  cameraAsked = 0,
  otherCode = 0, // so many times in a row only some other kind of code was in the picture
  lastRead = '',
  skipped = null, // after “Add and scan the next”: the one just added, until it has been out of the picture
  lookingUp = '';
const ALL_CODES = ['EAN13', 'EAN8', 'UPCA', 'ITF14', 'Code128', 'Code39', 'QRCode', 'DataMatrix'],
  eanIn = (found) =>
    found
      .filter((x) => /^(EAN|UPC|ITF)/.test(x.format))
      .map((x) => readEan(x.text))
      .find(Boolean) || '';
// The reader only knows dark bars on a light ground, by brightness. So when it finds nothing, it gets the picture again in grey,
// mixed so that the bars stand out, and with light and dark swapped: white on red, blue on red, gold on black (see barcode.js).
const readBars = async (image) => {
  ZXingWASM.prepareZXingModule({ overrides: { locateFile: () => SCANNER.engine } });
  const found = await ZXingWASM.readBarcodes(image, { formats: ALL_CODES, tryHarder: true, maxNumberOfSymbols: 4 });
  let code = eanIn(found);
  if (!code && !found.length) {
    const mix = clearestMix(image);
    for (const [swapped, sharp] of [
      [0, 0],
      [1, 0],
      [0, 1.5],
      [1, 1.5],
    ]) {
      const again = await ZXingWASM.readBarcodes(greyPicture(image, mix, swapped, sharp), {
        formats: ALL_CODES.slice(0, 4),
        tryHarder: true,
      });
      if ((code = eanIn(again))) break;
    }
  }
  return { code, other: !!found.length };
};
const scanning = () => state.v === 'u_scan' && !document.hidden && !document.querySelector('dialog[open]');
function stopCamera() {
  camera?.getTracks().forEach((t) => t.stop());
  camera = null;
}
async function startCamera() {
  const mine = ++cameraAsked;
  cameraError = lastRead = '';
  otherCode = 0;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
  } catch (e) {
    // a refusal can come at once, and drawing again while the phone is still going a step back would take it back twice
    await new Promise((ok) => setTimeout(ok, 250));
    if (mine !== cameraAsked) return;
    cameraError =
      e?.name === 'NotAllowedError'
        ? tr('The camera is not allowed for this app. Take a photo of the barcode instead, or type the number.')
        : tr('The camera did not start. Take a photo of the barcode instead, or type the number.');
    if (state.v === 'u_scan') render();
    return;
  }
  // left the screen while the phone was asking for permission
  if (mine !== cameraAsked || !scanning()) return stream.getTracks().forEach((t) => t.stop());
  camera = stream;
  // boxes are held close: keep focusing where the phone lets the page say so
  const lens = stream.getVideoTracks()[0];
  if (lens?.getCapabilities?.().focusMode?.includes('continuous'))
    lens.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  paintScanner();
  watchBars(stream);
}
async function watchBars(stream) {
  const c = document.createElement('canvas'),
    x = c.getContext('2d', { willReadFrequently: true });
  while (camera === stream) {
    const v = $('lens');
    if (v?.videoWidth) {
      const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
      c.width = v.videoWidth * k;
      c.height = v.videoHeight * k;
      x.drawImage(v, 0, 0, c.width, c.height);
      let seen;
      try {
        seen = await readBars(x.getImageData(0, 0, c.width, c.height));
      } catch {
        if (camera !== stream) return;
        stopCamera();
        cameraError = tr('The barcode reader did not load. Try again with a connection, or type the number.');
        if (state.v === 'u_scan') render();
        return;
      }
      if (camera !== stream) return;
      if (!scanning()) seen = { code: '' };
      if (skipped && seen.code === skipped.code) {
        skipped.gone = 0;
        seen = { code: '' };
      } else if (skipped && (seen.code || ++skipped.gone > 5)) skipped = null;
      // the same twice in a row, as bars on a round tin are easily misread
      if (seen.code && seen.code === lastRead) return scanned(seen.code);
      lastRead = seen.code;
      otherCode = seen.other && !seen.code ? otherCode + 1 : 0;
      if (otherCode === 8)
        $('scanhint').textContent = tr('That is another kind of code. Look for the bars with 13 digits below.');
    }
    await new Promise((ok) => setTimeout(ok, 120));
  }
}
// after every render(): the picture into its new frame, and the camera off as soon as it isn't needed
function paintScanner() {
  if (state.v === 'u_new' && state.scan?.look === 'busy' && lookingUp !== state.scan.code) lookUp(state.scan);
  if (!scanning() || cameraError) {
    if (state.v !== 'u_scan') cameraError = '';
    if (camera || !scanning()) cameraAsked++;
    return stopCamera();
  }
  if (!camera) return cameraAsked !== startedFor && begin();
  const v = $('lens');
  if (v && v.srcObject !== camera) {
    v.srcObject = camera;
    v.play().catch(() => {});
  }
}
// one request for the camera at a time, also when the screen is drawn again while the phone still asks
let startedFor = -1;
const begin = () => {
  startCamera();
  startedFor = cameraAsked;
};
document.addEventListener('visibilitychange', () => state?.v === 'u_scan' && paintScanner());

// a photo instead, where the camera is not allowed or can't get close enough
async function readBarsPhoto(file) {
  if (!file) return;
  let seen;
  try {
    const c = await shrinkImage(file, 2000);
    seen = await readBars(c.getContext('2d').getImageData(0, 0, c.width, c.height));
  } catch {
    seen = null;
  }
  if (state.v !== 'u_scan') return;
  if (seen?.code) return scanned(seen.code);
  showError(
    seen
      ? tr('No barcode found in that photo. Try closer and straight on, or type the number.')
      : tr('That photo could not be read.'),
  );
}

// ---- what a code leads to

function scanned(code) {
  const s = state.sup;
  navigator.vibrate?.(40);
  if (s.fix) {
    s.eans = readEans([...(s.eans || []), code]);
    return supplyAnswered();
  }
  const there = withEan(code);
  // the camera is a step nobody wants to come back to
  while (['u_scan', 'u_code'].includes(state.hist.at(-1))) state.hist.pop();
  state.scan = { code, id: there.length === 1 ? there[0].id : 0, look: 'busy' };
  if (there.length === 1) state.tab = inPaint(there[0]) ? 'paint' : 'hardware';
  if (there.length === 1) return openTwin(there[0].id, 1);
  go(there.length ? 'u_which' : 'u_new', 1);
}
async function lookUp(scan) {
  lookingUp = scan.code;
  let look = 'off';
  try {
    const r = await fetch(
      `${SCANNER.list}${scan.code}?product_type=all&fields=product_name,product_name_de,brands,quantity`,
      {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(7000),
      },
    );
    if (r.status === 404) look = 'none';
    else if (r.ok) look = guessFrom((await r.json()).product) || 'none';
  } catch {}
  lookingUp = '';
  if (state.scan?.code !== scan.code) return;
  state.scan.look = look;
  if (state.v === 'u_new') render();
}
// “Add and scan the next”: text = what was added
function scanNext(code, text) {
  skipped = { code, gone: 0 };
  actions.newsupply(1);
  state.sup.added = text;
  state.hist = ['home'];
  state.v = 'supplies';
  go('u_scan');
}
const scanButton = () => {
  const s = state.sup;
  return SCANNER && !s.id && !s.fix && !s.eans?.length
    ? `<div class="col1 scanit">${actionButton('scan', '', `${icon('barcode')}<span>${tr('Scan the barcode')}</span>`)}</div>`
    : '';
};
const eanRow = (s, action) =>
  listItem({
    id: `scan-${s.id}`,
    kind: 'supply',
    open: [action, s.id],
    name: 1,
    title: nameHtml(s),
    what: amountText(s),
    facts: [
      inPaint(s) && sizeBeside(s),
      esc(typeName(s)),
      esc(kindBeside(s)),
      esc(headAndDrive(s)),
      esc(colourSaid(s)),
      s.loc && factHtml('place', esc(s.loc)),
    ],
    pic: supplyPicture(s),
  });

Object.assign(screens, {
  u_scan() {
    return {
      h: `<h1>${state.sup.added ? tr('Scan the next one') : tr('Scan the barcode')}</h1>${state.sup.added ? `<p role="status">${esc(state.sup.added)}</p>` : ''}${
        cameraError
          ? `<p>${cameraError}</p>`
          : `<div class="lens"><video id="lens" muted playsinline autoplay aria-label="${tr('Camera')}"></video></div><p id="scanhint" role="status">${tr('Hold it about a hand’s length away, so that the bars are sharp.')}</p>`
      }<label class="pick">${icon('camera')}${tr('Take a photo instead')}<input type="file" accept="image/*" capture="environment" id="barsphoto"></label>`,
      b: actionButton('typecode', '', tr('Type the number'), 'link'),
    };
  },
  u_code() {
    return {
      h: `<h1>${tr('Type the number')}</h1><p>${tr('It stands below the bars and mostly has 13 digits.')}</p>${textInput('sup.code', state.sup.code, tr('Such as 4003530158407')).replace('type="text"', 'type="text" inputmode="numeric" maxlength="20"')}`,
      b: nextButton(),
    };
  },
  u_which() {
    return {
      h: `<h1>${tr('Which one is it?')}</h1><p>${tr('They share this barcode.')}</p>${listHtml(withEan(state.scan.code).map((s) => eanRow(s, 'scanpick')))}`,
      b: actionButton('scandifferent', '', tr('None of these'), 'link'),
    };
  },
  u_new() {
    const { code, look } = state.scan,
      found = typeof look === 'object' && look,
      mine = suppliesIn(state.tab).length;
    return {
      h: `<h1>${found ? tr('Is this it?') : tr('New barcode')}</h1><div class="found" role="status">${
        found
          ? `<b>${esc(found.name)}</b>${[
              found.amt && `${found.amt} ${found.unit}`,
              found.len && screwText({ ...found, ...hardwareInName(look.name) }),
            ]
              .filter(Boolean)
              .map((x) => `<span>${esc(x)}</span>`)
              .join('')}<small>${tr('From Open Food Facts and its sister lists')}</small>`
          : `<p>${
              look === 'busy'
                ? tr('Looking for its name …')
                : look === 'off'
                  ? tr('The list of products didn’t answer, so type the name in once.')
                  : tr('No name found for it, so type it in once.')
            } ${tr('From then on the app knows this barcode.')}</p>`
      }<small>${code}</small></div><div class="col1">${found ? actionButton('scannew', 'found', tr('Yes, use this')) : ''}${actionButton('scannew', '', found ? tr('No, type it in') : tr('Type it in'))}${mine ? actionButton('scanmine', '', tr('It is one I already have')) : ''}</div>`,
    };
  },
  u_mine() {
    return {
      h: `<h1>${tr('Which one is it?')}</h1>${listHtml(
        suppliesIn(state.tab)
          .sort(bySupplyName)
          .map((s) => eanRow(s, 'scanpick')),
      )}`,
    };
  },
});

Object.assign(actions, {
  scan() {
    cameraError = '';
    skipped = null;
    go('u_scan');
  },
  typecode() {
    state.sup.code = '';
    go('u_code');
    $('n-sup.code').focus();
  },
  // Next, below the typed number
  codetyped() {
    const code = readEan(state.sup.code);
    if (!code) return showError(tr('That number isn’t right. Compare it with the one below the bars.'));
    delete state.sup.code;
    scanned(code);
  },
  scanpick(d) {
    const s = supplyById(+d.v);
    if (!s) return render();
    state.scan.id = s.id;
    state.tab = inPaint(s) ? 'paint' : 'hardware';
    openTwin(s.id, 1); // it gets the code when something is added to it
  },
  scanmine() {
    go('u_mine');
  },
  // the same code on something that isn't in the list yet: what is alike is filled in, the colour is asked for
  scandifferent() {
    const like = supplyById(state.scan.id) || withEan(state.scan.code)[0];
    state.tab = inPaint(like) ? 'paint' : 'hardware';
    state.scan.look = inPaint(like)
      ? {
          k: like.k,
          named: 1,
          name: like.name,
          amt: String(like.ml < 1000 ? like.ml : like.ml / 1000),
          unit: like.ml < 1000 ? 'ml' : 'l',
          type: like.type,
          sheen: like.sheen,
          base: like.base,
        }
      : 'none';
    const others = withEan(state.scan.code).map((s) => s.id);
    actions.scannew({ v: 'found' });
    state.sup.apart = others; // he just said that it is none of them, so that isn't asked again
  },
  // on to the questions, with everything filled in that is known
  scannew(d) {
    const { code, look } = state.scan;
    actions.newsupply(1);
    const s = state.sup;
    s.eans = [code];
    if (d.v && typeof look === 'object') {
      Object.assign(s, look);
      if (look.amt) delete s.usual;
      if (!inPaint(s) && s.len) Object.assign(s, { k: 'box', named: 1, ...hardwareInName(look.name) });
    }
    state.scan = null;
    const v = stepsOf(s)[0];
    state.hist = state.hist.filter((x) => !SUPPLY_STEPS.includes(x));
    state.v = v;
    toStep(v);
  },
  // "Put on the shopping list" for a scanned one that is there already: nothing is added to the stock
  scanbuy() {
    const s = supplyById(state.sup.pick),
      { code } = state.scan;
    if (!s.eans?.includes(code)) Object.assign(s, { eans: readEans([...(s.eans || []), code]), ed: Date.now() });
    state.sup = state.scan = null;
    showSupply(s);
    openBuying({ s });
  },
  forgetean(d) {
    state.sup.eans = state.sup.eans.filter((x) => x !== d.v);
    render();
  },
});
