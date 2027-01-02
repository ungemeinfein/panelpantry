// Receipts and invoices: a photo or a file each, kept in the order they were added.
//
//   state.receipts   id (unique across phones), on when added, type of the file, name of a file that was chosen,
//                    u = the login it belongs to, see sync-receipts.js
//   state.binned     ids of removed ones, whose files go once Undo is over
//
// The files are far bigger than the photos of pieces and never stop growing in number. So they have a database of their own and
// are read one at a time, when they are looked at: "files" as they are sent on, "thumbs" the small pictures of the list.

const RECEIPT_SCREENS = ['receipts', 'receipt'];
// longest side in pixels: keeps the small print of an A4 page clear, which blurs at the 1280 of a piece's photo
const RECEIPT_SIDE = 2400,
  THUMB_SIDE = 640,
  MOST_MB = 15;
const PDF = 'application/pdf';
const receiptById = (id) => state.receipts.find((r) => r.id === id);
const receiptsText = (n) => trN(n, '1 receipt', '{0} receipts');
const monthOf = (r) => dayOf(new Date(r.on)).slice(0, 7);
const receiptDay = (r) => dayText(dayOf(new Date(r.on)));

// ---- the files

let receiptDb = null;
const openReceipts = () =>
  (receiptDb ??= new Promise((ok) => {
    const none = () => {
      receiptDb = null; // the next try may work
      ok(null);
    };
    try {
      const q = indexedDB.open(STORAGE_KEY + '-receipts', 1);
      q.onupgradeneeded = () => ['files', 'thumbs'].forEach((s) => q.result.createObjectStore(s));
      q.onsuccess = () => ok(q.result);
      q.onerror = none;
    } catch {
      none();
    }
  }));
async function readReceipt(store, id) {
  const db = await openReceipts();
  return new Promise((ok) => {
    if (!db) return ok();
    const q = db.transaction(store).objectStore(store).get(id);
    q.onsuccess = () => ok(q.result);
    q.onerror = () => ok();
  });
}
// All of it or nothing; false when there is no room. Without a file, the entry of that id is deleted.
async function writeReceipts(store, entries) {
  const db = await openReceipts();
  if (!db) return !entries.length;
  return new Promise((ok) => {
    try {
      const t = db.transaction(store, 'readwrite'),
        o = t.objectStore(store);
      for (const [id, file] of entries) file ? o.put(file, id) : o.delete(id);
      t.oncomplete = () => ok(true);
      t.onabort = () => ok(false);
    } catch {
      ok(false);
    }
  });
}
async function deleteReceiptFiles(ids) {
  const gone = ids.map((id) => [id]);
  for (const id of ids) {
    URL.revokeObjectURL(thumbUrls.get(id));
    thumbUrls.delete(id);
  }
  if (gone.length && (await writeReceipts('files', gone))) await writeReceipts('thumbs', gone);
}
function emptyReceiptBin() {
  const ids = (state.binned || []).filter((id) => !receiptById(id));
  if (state.sync) {
    const books = receiptBooks();
    books.gone = unique([...books.gone, ...ids.filter((id) => books.up[id] || books.begun[id])]);
  }
  state.binned = [];
  deleteReceiptFiles(ids);
}

// ---- adding

const toJpeg = (canvas, quality) =>
  new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no()), 'image/jpeg', quality));
const receiptThumb = async (file) => toJpeg(await shrinkImage(file, THUMB_SIDE), 0.75);
const isPdf = async (file) => (await file.slice(0, 1024).text()).includes('%PDF-');
const newReceiptId = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
async function addReceipts(files) {
  let err = '';
  for (const file of files) {
    let kept, thumb;
    try {
      if (await isPdf(file)) kept = new Blob([file], { type: PDF });
      else {
        kept = await toJpeg(await shrinkImage(file, RECEIPT_SIDE), 0.8);
        thumb = await receiptThumb(kept);
      }
    } catch {
      err = tr('That file could not be read. It has to be a picture or a PDF.');
      continue;
    }
    if (kept.size > MOST_MB * 1e6) {
      err = tr`That PDF is too big. ${MOST_MB} MB is the most.`;
      continue;
    }
    const id = newReceiptId();
    if (!(await writeReceipts('files', [[id, kept]]))) {
      err = tr('No room for more receipts in this browser.');
      break;
    }
    if (thumb) await writeReceipts('thumbs', [[id, thumb]]);
    dropUndo();
    state.receipts.push({
      id,
      on: Math.max(Date.now(), (state.receipts.at(-1)?.on || 0) + 1), // no two alike, so the order is clear
      type: kept.type,
      name: kept.type === PDF ? String(file.name || '').slice(0, 80) : '',
      ...(state.sync && { u: state.sync.uid }),
    });
    if (!save()) {
      state.receipts.pop();
      deleteReceiptFiles([id]);
      err = tr('No room for more receipts in this browser.');
      break;
    }
    if (state.v === 'receipts') {
      state.err = '';
      shownScreen = ''; // back to the top, where the new one is
      render();
    }
  }
  if (state.v !== 'receipts') return moveReceipts(); // left the screen meanwhile
  state.err = err;
  render();
  moveReceipts();
}

// ---- showing. Pictures come in after the screen is drawn; those of the list are kept, so it doesn't flicker

const thumbUrls = new Map();
let openReceipt = { id: '', url: '' }; // the one on show, full size
async function thumbUrl(id) {
  if (thumbUrls.has(id)) return thumbUrls.get(id);
  let b = await readReceipt('thumbs', id);
  if (!b) {
    // from a backup, which has none
    const file = await receiptBlob(id);
    if (!file) return '';
    b = await receiptThumb(file).catch(() => null);
    if (!b) return '';
    writeReceipts('thumbs', [[id, b]]);
  }
  if (!thumbUrls.has(id)) thumbUrls.set(id, URL.createObjectURL(b));
  return thumbUrls.get(id);
}
async function receiptUrl(id) {
  if (openReceipt.id === id) return openReceipt.url;
  const file = await receiptBlob(id);
  if (!file) return '';
  URL.revokeObjectURL(openReceipt.url);
  openReceipt = { id, url: URL.createObjectURL(file) };
  return openReceipt.url;
}
const missingReceipt = (id) =>
  isSentReceipt({ id })
    ? tr('This receipt is in your account, but not on this device yet. Getting it needs a connection.')
    : tr('This file is no longer on the phone.');
async function paintReceipts() {
  if (!RECEIPT_SCREENS.includes(state.v)) return;
  if (state.sync && Date.now() - receiptBooks().last > NEWS_MS) moveReceipts();
  if (state.v === 'receipt' && receiptById(state.receipt).type === PDF) receiptBlob(state.receipt); // so that it opens at once
  for (const im of document.querySelectorAll('#view img[data-receipt]:not([src])')) {
    if (!im.isConnected) continue; // another screen by now
    const { receipt, full } = im.dataset;
    // the small one until the big one has come from the server
    if (full && openReceipt.id !== receipt && !(await readReceipt('files', receipt))) im.src = await thumbUrl(receipt);
    const url = await (full ? receiptUrl(receipt) : thumbUrl(receipt));
    if (url) im.src = url;
    else im.closest('button').innerHTML = `<span class="soft">${missingReceipt(receipt)}</span>`;
  }
}
const receiptImage = (r, full) => {
  const url = full ? openReceipt.id === r.id && openReceipt.url : thumbUrls.get(r.id);
  return `<img data-receipt="${esc(r.id)}"${full ? ' data-full="1"' : ''}${url ? ` src="${url}"` : ''} alt="">`;
};
const receiptTile = (r) =>
  `<button data-a="receipt" data-v="${esc(r.id)}" aria-label="${tr`Receipt, added ${receiptDay(r)}${r.name ? ', ' + esc(r.name) : ''}`}">${
    r.type === PDF ? `<span class="pdf">${icon('receipt')}<b>PDF</b>${esc(r.name)}</span>` : receiptImage(r)
  }<small>${receiptDay(r).replace(/ \d+$/, '')}${receiptPlace(r) && `<br>${receiptPlace(r)}`}</small></button>`;

Object.assign(screens, {
  receipts() {
    const all = [...state.receipts].sort((a, b) => b.on - a.on);
    return {
      h: `<h1 class="vh">${tr('Receipts')}</h1>${receiptQuestion()}${
        unique(all.map(monthOf))
          .map(
            (m) =>
              `<section class="field"><h2>${dayText(m + '-01').replace(/^\d+ /, '')}</h2><div class="receipts">${all
                .filter((r) => monthOf(r) === m)
                .map(receiptTile)
                .join('')}</div></section>`,
          )
          .join('') || blankHtml('receipt', tr('No receipts yet.'))
      }`,
      b: `${receiptNote()}<label class="link">${tr('Choose a picture or PDF')}<input type="file" accept="image/*,application/pdf" multiple data-receipts id="receiptfile"></label><label class="pick main">${icon('camera')}${tr('Take a photo')}<input type="file" accept="image/*" capture="environment" data-receipts id="receiptcamera"></label>`,
    };
  },
  receipt() {
    const r = receiptById(state.receipt);
    return {
      h: `<div><h1>${receiptDay(r)}</h1>${r.name ? `<p class="soft name">${esc(r.name)}</p>` : ''}${receiptPlace(r) && `<p class="soft">${receiptPlace(r)}</p>`}</div>${
        r.type === PDF
          ? actionButton('openpdf', '', icon('receipt') + tr('Open PDF'), 'withicon')
          : `<button class="paper" data-a="readreceipt" aria-label="${tr('Show the receipt full screen')}">${receiptImage(r, 1)}</button>`
      }<div class="links">${state.sync && !r.u ? actionButton('syncreceipt', '', tr('Sync to your account'), 'link') : ''}${actionButton('sendreceipt', '', tr('Send or save'), 'link')}${actionButton('binreceipt', '', tr('Remove'), 'link')}</div>`,
    };
  },
});

// ---- what a tap does

async function receiptFile() {
  const r = receiptById(state.receipt),
    b = await receiptBlob(r.id);
  if (b)
    return new File([b], r.name || `receipt-${dayOf(new Date(r.on))}.${r.type === PDF ? 'pdf' : 'jpg'}`, {
      type: r.type,
    });
  showError(missingReceipt(r.id));
}
Object.assign(actions, {
  receipt(d) {
    state.receipt = d.v;
    go('receipt');
  },
  async sendreceipt() {
    const f = await receiptFile();
    if (f) saveFile(f);
  },
  // A computer shows it in a new tab. A phone's home screen app has no tabs: there it is a download, which the phone offers to open.
  async openpdf() {
    const f = await receiptFile();
    if (!f) return;
    if (!HOSTED) return saveFile(f);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    if (touchScreen.matches) a.download = f.name;
    else a.target = '_blank';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  },
  binreceipt() {
    const id = state.receipt;
    rememberUndo(tr('Receipt removed.'));
    state.receipts = state.receipts.filter((r) => r.id !== id);
    state.binned = [...(state.binned || []), id];
    actions.back();
  },
  // full screen; a tap goes close to that spot, another one back
  async readreceipt() {
    const url = await receiptUrl(state.receipt),
      f = $('full');
    if (!url || state.v !== 'receipt' || f.open) return;
    f.className = '';
    f.setAttribute('aria-label', tr('Receipt'));
    f.innerHTML = `<div class="sheetview" tabindex="0"><img src="${url}" data-a="closer" alt="${tr('Receipt')}"></div><button id="shut" data-a="shut">${tr('Close')}</button>`;
    f.showModal();
    $('shut').focus();
    historyForOverlay();
  },
  closer(d, e) {
    const im = e.target,
      box = im.parentElement,
      r = im.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width,
      y = (e.clientY - r.top) / r.height,
      near = im.style.width;
    im.style.width = near ? '' : Math.max(r.width * 2.5, box.clientWidth * 1.5) + 'px';
    if (near) return;
    box.scrollLeft = x * im.offsetWidth - box.clientWidth / 2;
    box.scrollTop = y * im.offsetHeight - box.clientHeight / 2;
  },
});
