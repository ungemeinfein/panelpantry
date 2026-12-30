// Barcodes on boxes and buckets. A code is only a number: the name comes from what he typed in the first time (eans of a supply) or,
// for a code the app has never seen, from a free public list on the web. That list is asked for nothing but the number.
//
//   state.scan   the code just scanned, while adding hardware or paint: code, q = how many are being added, id = the one it belongs to,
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
const readBars = async (image) => {
  ZXingWASM.prepareZXingModule({ overrides: { locateFile: () => SCANNER.engine } });
  const found = await ZXingWASM.readBarcodes(image, {
      formats: ['EAN13', 'EAN8', 'UPCA', 'ITF14', 'Code128', 'Code39', 'QRCode', 'DataMatrix'],
      tryHarder: true,
      maxNumberOfSymbols: 4,
    }),
    eans = found.filter((x) => /^(EAN|UPC|ITF)/.test(x.format)).map((x) => readEan(x.text));
  return { code: eans.find(Boolean) || '', other: !!found.length };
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
        ? 'The camera is not allowed for this app. Take a photo of the barcode instead, or type the number.'
        : 'The camera did not start. Take a photo of the barcode instead, or type the number.';
    if (state.v === 'u_scan') render();
    return;
  }
  // left the screen while the phone was asking for permission
  if (mine !== cameraAsked || !scanning()) return stream.getTracks().forEach((t) => t.stop());
  camera = stream;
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
        cameraError = 'The barcode reader did not load. Try again with a connection, or type the number.';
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
        $('scanhint').textContent = 'That is another kind of code. Look for the bars with 13 digits below.';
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
      ? 'No barcode found in that photo. Try closer and straight on, or type the number.'
      : 'That photo could not be read.',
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
  state.scan = { code, q: 1, id: there.length === 1 ? there[0].id : 0, look: 'busy' };
  if (there.length === 1) state.tab = inPaint(there[0]) ? 'paint' : 'hardware';
  go(there.length === 1 ? 'u_known' : there.length ? 'u_which' : 'u_new', 1);
}
async function lookUp(scan) {
  lookingUp = scan.code;
  let look = 'off';
  try {
    const r = await fetch(`${SCANNER.list}${scan.code}.json?fields=product_name,product_name_de,brands,quantity`, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(7000),
    });
    if (r.status === 404) look = 'none';
    else if (r.ok) look = guessFrom((await r.json()).product) || 'none';
  } catch {}
  lookingUp = '';
  if (state.scan?.code !== scan.code) return;
  state.scan.look = look;
  if (state.v === 'u_new') render();
}
const scanButton = () => {
  const s = state.sup;
  return SCANNER && !s.id && !s.fix && !s.eans?.length
    ? `<div class="col1 scanit">${actionButton('scan', '', `${icon('barcode')}<span>Scan the barcode</span>`)}</div>`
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
    facts: [inPaint(s) && volumeText(s.ml), esc(ralText(s.ral)), s.loc && factHtml('place', esc(s.loc))],
    pic: supplyPicture(s),
  });
const newOnes = (s, n) => plural(n, s.k);

Object.assign(screens, {
  u_scan() {
    return {
      h: `<h1>${state.sup.added ? 'Scan the next one' : 'Scan the barcode'}</h1>${state.sup.added ? `<p role="status">${esc(state.sup.added)}</p>` : ''}${
        cameraError
          ? `<p>${cameraError}</p>`
          : '<div class="lens"><video id="lens" muted playsinline autoplay aria-label="Camera"></video></div><p id="scanhint" role="status">Hold it about a hand’s length away, so that the bars are sharp.</p>'
      }<label class="pick">${icon('camera')}Take a photo instead<input type="file" accept="image/*" capture="environment" id="barsphoto"></label>`,
      b: actionButton('typecode', '', 'Type the number', 'link'),
    };
  },
  u_code() {
    return {
      h: `<h1>Type the number</h1><p>It stands below the bars and mostly has 13 digits.</p>${textInput('sup.code', state.sup.code, 'Such as 4003530158407').replace('type="text"', 'type="text" inputmode="numeric" maxlength="20"')}`,
      b: nextButton(),
    };
  },
  u_known() {
    const { id, q } = state.scan,
      s = supplyById(id);
    return {
      h: `<h1>You have this one</h1>${listHtml([listItem({ name: 1, apart: true, kind: 'supply', title: nameHtml(s), what: amountText(s), facts: [inPaint(s) && volumeText(s.ml), esc(ralText(s.ral)), s.loc && factHtml('place', esc(s.loc))], pic: supplyPicture(s) })])}
<section class="field"><h2>How many are new?</h2>${countInput('scan.q', q, 'addscanned')}</section><div class="links">${actionButton('scandifferent', '', inPaint(s) ? 'Same barcode, other colour' : 'It is something else', 'link')}</div>`,
      b: `${actionButton('addscanned', 'more', 'Add and scan the next', 'link')}<button class="main" id="next" data-a="addscanned">Add</button>`,
    };
  },
  u_which() {
    return {
      h: `<h1>Which one is it?</h1><p>They share this barcode.</p>${listHtml(withEan(state.scan.code).map((s) => eanRow(s, 'scanpick')))}`,
      b: actionButton('scandifferent', '', 'None of these', 'link'),
    };
  },
  u_new() {
    const { code, look } = state.scan,
      found = typeof look === 'object' && look,
      mine = suppliesIn(state.tab).length;
    return {
      h: `<h1>${found ? 'Is this it?' : 'New barcode'}</h1><div class="found" role="status">${
        found
          ? `<b>${esc(found.name)}</b>${[found.amt && `${found.amt} ${found.unit}`, found.len && screwText(found)]
              .filter(Boolean)
              .map((x) => `<span>${esc(x)}</span>`)
              .join('')}<small>From Open Products Facts</small>`
          : `<p>${
              look === 'busy'
                ? 'Looking for its name …'
                : look === 'off'
                  ? 'The list of products didn’t answer, so type the name in once.'
                  : 'No name found for it, so type it in once.'
            } From then on the app knows this barcode.</p>`
      }<small>${code}</small></div><div class="col1">${found ? actionButton('scannew', 'found', 'Yes, use this') : ''}${actionButton('scannew', '', found ? 'No, type it in' : 'Type it in')}${mine ? actionButton('scanmine', '', 'It is one I already have') : ''}</div>`,
    };
  },
  u_mine() {
    return {
      h: `<h1>Which one is it?</h1>${listHtml(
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
    if (!code) return showError('That number isn’t right. Compare it with the one below the bars.');
    delete state.sup.code;
    scanned(code);
  },
  scanpick(d) {
    const s = supplyById(+d.v);
    if (!s) return render();
    s.eans = readEans([...(s.eans || []), state.scan.code]);
    s.ed = Date.now();
    state.scan.id = s.id;
    state.tab = inPaint(s) ? 'paint' : 'hardware';
    go('u_known', 1);
  },
  scanmine() {
    go('u_mine');
  },
  addscanned(d = {}) {
    const { id, q } = state.scan,
      s = supplyById(id),
      n = Math.min(pieceCount(q), MOST_SUPPLY - s.q),
      before = supplyTotal(s);
    rememberUndo(`Added ${newOnes(s, n)}: ${supplyName(s)}.`);
    s.q += n;
    supplyChanged(s, before);
    skipped = d.v === 'more' ? { code: state.scan.code, gone: 0 } : null;
    state.scan = null;
    if (d.v === 'more') {
      actions.newsupply(1);
      state.sup.added = `Added ${newOnes(s, n)}: ${supplyName(s)}.`;
      state.hist = ['home'];
      state.v = 'supplies';
      return go('u_scan');
    }
    state.sup = null;
    showSupply(s);
  },
  // the same code on something that isn't in the list yet: what is alike is filled in, the colour is asked for
  scandifferent() {
    const like = supplyById(state.scan.id) || withEan(state.scan.code)[0];
    state.tab = inPaint(like) ? 'paint' : 'hardware';
    state.scan.look = inPaint(like)
      ? {
          name: like.name,
          amt: String(like.ml < 1000 ? like.ml : like.ml / 1000),
          unit: like.ml < 1000 ? 'ml' : 'l',
          base: like.base,
        }
      : 'none';
    actions.scannew({ v: 'found' });
  },
  // on to the questions, with everything filled in that is known
  scannew(d) {
    const { code, look } = state.scan;
    actions.newsupply(1);
    const s = state.sup;
    s.eans = [code];
    if (d.v && typeof look === 'object') {
      Object.assign(s, look);
      if (!inPaint(s) && s.len) Object.assign(s, { k: 'box', named: 1 });
    }
    state.scan = null;
    const v = stepsOf(s)[0];
    state.hist = state.hist.filter((x) => !SUPPLY_STEPS.includes(x));
    state.v = v;
    toStep(v);
  },
  forgetean(d) {
    state.sup.eans = state.sup.eans.filter((x) => x !== d.v);
    render();
  },
});
