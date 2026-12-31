// Receipts while syncing. They belong to the person who is signed in, not to the workspace: on the server they are under
// people/<uid>, which firestore.rules opens to that one login and nobody else, whoever shares the stock or may look at it.
//
//   receipts/<id>          what is known about one, its small picture, and how many parts its file has; gone = removed,
//                          stays as an empty entry, so the other devices hear of it
//   receiptfiles/<id>-<n>  the file itself in parts, as an entry on the server holds 1 MiB
//
// Every device gets the list and the small pictures. The file comes when somebody looks at it, and then stays.
//
// A receipt in state.receipts with u = that login is synced. Without u it is only on this device: added while signed out, or before
// there was syncing, when the app promised that it stays. Those are never sent unless he says so.
//
//   state.sync.rc   at, sure  how far the list was read, as in state.sync; seen 1 = at least once
//                   up        id -> { n parts, b bytes } of those that are on the server for sure
//                   begun     id -> n of those that are being sent
//                   gone      ids of removed ones that still have to be erased there
//                   keep 1    he was asked about those that are only here, and they stay here
//                   last, trouble  as in state.sync
//   state.held      receipts that couldn't be sent before signing out: not shown, back when the same login is here again

const RECEIPT_PART = 9e5, // bytes
  RECEIPT_ROOM = 4e8, // bytes for one login: the free gigabyte also has to hold the stock and its pictures, for everybody
  RECEIPT_TYPES = ['image/jpeg', PDF],
  RECEIPTS_AGAIN_MS = 3e5; // how often it looks for changes while no receipts are on show
const receiptBooks = () =>
  (state.sync.rc ??= { at: '', sure: 0, up: {}, begun: {}, gone: [], keep: 0, last: 0, trouble: '' });
const receiptsHere = () => state.receipts.filter((r) => !r.u);
const isSentReceipt = (r) => !!(state.sync && receiptBooks().up[r.id]);
const receiptRoomLeft = () => RECEIPT_ROOM - Object.values(receiptBooks().up).reduce((n, x) => n + x.b, 0);
const receiptsToSend = () => (state.sync ? state.receipts.filter((r) => r.u && !isSentReceipt(r)) : []);
const receiptsWaiting = () => (state.sync ? receiptsToSend().length + receiptBooks().gone.length : 0);

const receiptPath = (who, id) => `/people/${who.uid}/receipts/${id}`,
  receiptPartPath = (who, id, i) => `/people/${who.uid}/receiptfiles/${id}-${i}`;
const base64 = async (blob) => (await dataUrl(blob)).split(',')[1];
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
// adds one entry; when it is there already, only the answer got lost
async function addEntry(path, fields, who) {
  try {
    await database(
      ':commit',
      {
        writes: [
          {
            update: { name: DOCS() + path, fields: { ...fields, ws: { stringValue: who.ws } } },
            updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { exists: false },
          },
        ],
      },
      null,
      PHOTO_PATIENCE_MS,
    );
  } catch (e) {
    if (e.why !== 'again') throw e;
  }
}
// what the server keeps about one, apart from the time
const receiptFields = (r, more) => ({
  gone: { booleanValue: false },
  on: { integerValue: r.on },
  type: { stringValue: r.type },
  name: { stringValue: r.name || '' },
  ...more,
});
const cantSend = new Set(); // too big for the room that is left, or its file is lost; the next start tries again
async function sendReceipt(r, who) {
  const { up, begun } = receiptBooks(),
    file = await readReceipt('files', r.id),
    goesOn = () => state.sync === who && !who.stop && receiptById(r.id);
  if (!file || file.size > receiptRoomLeft()) return cantSend.add(r.id);
  const n = Math.ceil(file.size / RECEIPT_PART);
  begun[r.id] = n;
  save(); // so that nothing is left on the server if he removes it halfway
  // the parts first: whatever is in the list can also be opened
  for (let i = 0; i < n; i++) {
    const d = await base64(file.slice(i * RECEIPT_PART, (i + 1) * RECEIPT_PART));
    if (!goesOn()) return;
    await addEntry(receiptPartPath(who, r.id, i), { d: { bytesValue: d } }, who);
  }
  const thumb = r.type === PDF ? null : await readReceipt('thumbs', r.id).then((b) => b || receiptThumb(file)),
    small = { bytesValue: thumb ? await base64(thumb) : '' };
  if (!goesOn()) return;
  const more = { thumb: small, n: { integerValue: n }, b: { integerValue: file.size } };
  await addEntry(receiptPath(who, r.id), receiptFields(r, more), who);
  if (state.sync !== who) return;
  up[r.id] = { n, b: file.size };
  delete begun[r.id];
}
async function eraseReceipt(id, who) {
  const books = receiptBooks(),
    n = books.up[id]?.n || books.begun[id] || 0,
    empty = { thumb: { bytesValue: '' }, n: { integerValue: 0 }, b: { integerValue: 0 }, ws: { stringValue: who.ws } };
  try {
    await database(':commit', {
      writes: [
        {
          update: {
            name: DOCS() + receiptPath(who, id),
            fields: { ...receiptFields({ on: 1, type: PDF }, empty), gone: { booleanValue: true } },
          },
          updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
          currentDocument: { exists: true },
        },
      ],
    });
  } catch (e) {
    if (e.why !== 'again') throw e; // it was never in the list, only parts of its file were sent
  }
  if (n)
    await database(':commit', {
      writes: Array.from({ length: n }, (_, i) => ({ delete: DOCS() + receiptPartPath(who, id, i) })),
    });
  delete books.up[id];
  delete books.begun[id];
  books.gone = books.gone.filter((x) => x !== id);
}
// Undo puts back the whole list, so whatever comes in or goes elsewhere has to be in there as well
function changeReceipts(change) {
  state.receipts = change(state.receipts);
  const at = UNDO_LISTS.indexOf('receipts');
  for (let u = state.undo; u; u = u.prev) {
    if (!u.data) continue;
    const lists = JSON.parse(u.data);
    if (lists[at]) lists[at] = change(lists[at]);
    u.data = JSON.stringify(lists);
  }
}
async function renameReceipt(id) {
  const to = newReceiptId();
  if (!(await writeReceipts('files', [[to, await readReceipt('files', id)]]))) return;
  changeReceipts((list) => list.map((r) => (r.id === id ? { ...r, id: to } : r)));
  deleteReceiptFiles([id]);
}
async function pullReceipts(who) {
  const { at, sure } = receiptBooks(),
    from = at && !sure ? new Date(Date.parse(at) - 5000).toISOString() : at,
    { docs, now } = await readNewer(`/people/${who.uid}`, 'receipts', from, null, 50); // with their small pictures
  if (state.sync !== who) return;
  if (docs.length) await quietMoment();
  if (state.sync !== who) return;
  const books = receiptBooks();
  let changed = 0;
  for (const { name, fields: f } of docs) {
    const id = name.split('/').pop(),
      known = receiptById(id);
    if (!/^r[a-z0-9]{8,30}$/.test(id) || books.gone.includes(id)) continue;
    if (f.gone.booleanValue) {
      if (known && !known.u) await renameReceipt(id); // from a backup: he wants it back, and the server never takes this id again
      if (!books.up[id] && !known?.u) continue;
      delete books.up[id];
      delete books.begun[id];
      changeReceipts((list) => list.filter((r) => r.id !== id));
      state.binned = (state.binned || []).filter((x) => x !== id);
      deleteReceiptFiles([id]);
      changed = 1;
      continue;
    }
    const type = f.type.stringValue;
    if (!RECEIPT_TYPES.includes(type)) continue;
    books.up[id] = { n: +f.n.integerValue, b: +f.b.integerValue };
    delete books.begun[id];
    if (known && !known.u) {
      // a backup had it, too
      changeReceipts((list) => list.map((r) => (r.id === id ? { ...r, u: who.uid } : r)));
      changed = 1;
    }
    if (known || state.binned?.includes(id)) continue;
    const small = f.thumb.bytesValue;
    if (small) await writeReceipts('thumbs', [[id, new Blob([fromBase64(small)], { type: 'image/jpeg' })]]);
    if (state.sync !== who) return deleteReceiptFiles([id]);
    const r = { id, on: +f.on.integerValue, type, name: f.name.stringValue.slice(0, 80), u: who.uid };
    changeReceipts((list) => [...list.filter((x) => x.id !== id), r].sort((a, b) => a.on - b.on));
    changed = 1;
  }
  const last = docs.at(-1)?.fields.at.timestampValue || at;
  books.sure = last === at && Date.parse(now) - Date.parse(last) > 5000 ? 1 : 0; // as in pull()
  books.at = last;
  books.last = Date.now();
  if (!books.seen) changed = books.seen = 1; // now he can be asked about those that are only here
  if (changed) shownNews();
}
// One round, after the stock. Whatever goes wrong in here never holds up the stock. all = also look for changes right now
let movingReceipts = null;
const moveReceipts = (all) => (movingReceipts ??= receiptRound(all).finally(() => (movingReceipts = null)));
async function receiptRound(all) {
  const who = state.sync;
  if (!who || who.guest || who.stop || who.trouble) return;
  const books = receiptBooks(),
    goesOn = () => state.sync === who && !who.stop && !document.hidden,
    since = Date.now() - books.last;
  if (['list', 'busy'].includes(books.trouble) && since < RECEIPTS_AGAIN_MS && !all) return;
  try {
    if (all || since > (RECEIPT_SCREENS.includes(state.v) ? NEWS_MS : RECEIPTS_AGAIN_MS)) await pullReceipts(who);
    if (!state.undo && state.binned?.length) emptyReceiptBin(); // nobody can want them back any more
    for (let id; goesOn() && (id = books.gone[0]); save()) await eraseReceipt(id, who);
    for (let r; goesOn() && (r = receiptsToSend().find((x) => !cantSend.has(x.id))); save()) {
      await sendReceipt(r, who);
      if (RECEIPT_SCREENS.includes(state.v)) redraw();
    }
    books.trouble = '';
  } catch (e) {
    if (!e.why) console.error(e);
    books.trouble = e.why || 'other';
    if (e.why === 'list' || e.why === 'busy') books.last = Date.now();
  }
  if (state.sync === who) save();
  showSyncStatus();
}

// ---- the file of one, from this device or else from the server; undefined when neither has it right now

const fetching = new Map();
const receiptBlob = async (id) => (await readReceipt('files', id)) || fetchReceipt(id);
function fetchReceipt(id) {
  if (!isSentReceipt({ id }) || state.sync.stop) return;
  if (!fetching.has(id))
    fetching.set(
      id,
      getReceiptFile(id, state.sync).finally(() => fetching.delete(id)),
    );
  return fetching.get(id);
}
async function getReceiptFile(id, who) {
  const { type } = receiptById(id) || {},
    { n, b } = receiptBooks().up[id],
    parts = [];
  try {
    for (let i = 0; i < n; i++) {
      const doc = await database(receiptPartPath(who, id, i), null, null, PHOTO_PATIENCE_MS);
      parts.push(fromBase64(doc.fields.d.bytesValue));
    }
  } catch (e) {
    if (!e.why) console.error(e);
    return;
  }
  const file = new Blob(parts, { type });
  if (state.sync !== who || !receiptById(id) || file.size !== b) return;
  await writeReceipts('files', [[id, file]]); // without room for it, it still shows this once
  if (state.sync === who) return file;
  deleteReceiptFiles([id]); // signed out meanwhile
}

// ---- on the screen

// where they go, before he takes a photo
const receiptNote = () =>
  `<p class="soft" id="receiptnote">${tr('Receipts can contain personal details.')} ${state.sync ? tr('They sync to your account only.') : tr('They stay on this device.')}</p>`;
const receiptPlace = (r) =>
  !state.sync || isSentReceipt(r) ? '' : r.u ? tr('Not sent yet') : tr('Only on this device');
const receiptQuestion = () => {
  const n = receiptsHere().length;
  if (!state.sync || !n || receiptBooks().keep || !receiptBooks().seen) return ''; // first see which are in the account already
  return `<div class="news asks" id="receiptask"><p>${trN(n, 'One receipt is only on this device.', '{0} receipts are only on this device.')} ${n === 1 ? tr`Sync it to the account ${esc(state.sync.email)}?` : tr`Sync them to the account ${esc(state.sync.email)}?`}</p>${actionButton('syncreceipts', '', n === 1 ? tr('Sync it') : tr('Sync them'), 'quiet')}${actionButton('keepreceipts', '', n === 1 ? tr('Keep it here') : tr('Keep them here'), 'link')}</div>`;
};
// for the page about the account
const receiptStatus = () => {
  const n = receiptsToSend().length;
  if (!n) return '';
  const full = receiptsToSend().some((r) => cantSend.has(r.id));
  return `${trN(n, 'One receipt is not sent yet.', '{0} receipts are not sent yet.')}${full ? ` ${tr('The space for receipts is used up.')}` : ''}`;
};
function ownReceipts(list) {
  dropUndo();
  for (const r of list) r.u = state.sync.uid;
  render();
  moveReceipts();
}
Object.assign(actions, {
  syncreceipts() {
    ownReceipts(receiptsHere());
  },
  keepreceipts() {
    receiptBooks().keep = 1;
    render();
  },
  syncreceipt() {
    ownReceipts([receiptById(state.receipt)]);
  },
});

// ---- signing in and out

// what waited here for this login
function receiptsBack() {
  const mine = (state.held || []).filter((r) => r.u === state.sync.uid);
  state.held = (state.held || []).filter((r) => !mine.includes(r));
  state.receipts = [...state.receipts, ...mine].sort((a, b) => a.on - b.on);
}
async function sendReceipts() {
  state.undo = null;
  await movingReceipts;
  await moveReceipts(true);
  return !receiptsWaiting();
}
// Nothing of this login stays behind, except what exists nowhere else: that is kept, but not shown to whoever is here next
function receiptsLeave() {
  const mine = state.receipts.filter((r) => r.u),
    waiting = receiptsToSend();
  state.held = [...(state.held || []), ...waiting];
  state.receipts = receiptsHere();
  deleteReceiptFiles(mine.filter((r) => !waiting.includes(r)).map((r) => r.id));
  for (const r of waiting) {
    URL.revokeObjectURL(thumbUrls.get(r.id));
    thumbUrls.delete(r.id);
  }
  deleteReceiptFiles(state.binned || []);
  state.binned = [];
  URL.revokeObjectURL(openReceipt.url);
  openReceipt = { id: '', url: '' };
  state.receipt = '';
  cantSend.clear();
}
const receiptsOnSigningOut = () => {
  const here = receiptsHere().length,
    mine = state.receipts.length > here;
  return [
    mine && tr('Your receipts do too, and stay in your account.'),
    here &&
      trN(
        here,
        'One receipt that is only on this device stays here.',
        '{0} receipts that are only on this device stay here.',
      ),
  ]
    .filter(Boolean)
    .join(' ');
};
const receiptsUnsent = () => {
  const n = receiptsToSend().length;
  return n
    ? trN(
        n,
        'One receipt couldn’t be sent. It stays on this device, hidden, until you sign in here again.',
        '{0} receipts couldn’t be sent. They stay on this device, hidden, until you sign in here again.',
      )
    : '';
};
