// Pictures while syncing. Each has one entry of its own on the server, which is never changed, so it travels only once: after the
// stock itself, one at a time, and nothing waits for it. Until it has arrived, a piece simply shows no picture.
//
// On a device pictures are called p1, p2, … (see addPic), and the next device has a p1 as well. So each gets a second name that is
// the same everywhere; only that one is sent. In state.sync:
//   names    the name here -> the name on the server
//   up       names on the server of those that are there for sure
//   unused   names on the server that nothing refers to any more, and since when. After a day, when nobody can want it back
//            with Undo, the picture is erased on the server
//
// Receipts are not among these: they are in a database of their own, which nothing in here reads.

const sharedName = (k) => (state.sync.names[k] ??= newId().toString(36));
function nameHere(name) {
  const { names } = state.sync,
    k = Object.keys(names).find((k) => names[k] === name);
  if (k) return k;
  const fresh = 'p' + (state.picNo = (state.picNo || 0) + 1);
  names[fresh] = name;
  return fresh;
}
// a copy of a piece, project or supply with its pictures renamed
function withPictures(x, rename) {
  const out = { ...x };
  for (const k of ['photos', 'pics']) if (Array.isArray(x[k])) out[k] = x[k].filter(isName).map(rename);
  if (isName(x.pic)) out.pic = rename(x.pic);
  if (x.pics && isSampleSupply(x)) out.s = supplyLook(out); // its mark names the picture as well
  return out;
}
const isName = (k) => typeof k === 'string' && /^[a-z0-9]{1,30}$/.test(k);
// all that the shared things refer to, by their names here
const picturesShared = () =>
  unique([
    ...state.stock.flatMap((p) => p.photos || []),
    ...state.supplies.flatMap((s) => s.pics || []),
    ...state.projects.map((pr) => pr.pic),
  ]).filter(Boolean);
const photosToSend = () =>
  state.sync.guest ? [] : picturesShared().filter((k) => state.pics[k] && !state.sync.up[sharedName(k)]);
const photosToGet = () => picturesShared().filter((k) => !state.pics[k]);

const PHOTO_PATIENCE_MS = 90000,
  PHOTO_AGAIN_MS = 60000, // when to look again for one that isn't there yet
  UNUSED_MS = 864e5,
  MOST_PHOTO = 9e5; // bytes; an entry on the server holds 1 MiB
const photoPath = (name) => `/workspaces/${state.sync.ws}/photos/${name}`;
const missedPhotos = new Map();
async function sendPhoto(k) {
  const who = state.sync,
    name = sharedName(k);
  let [, type, d] = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(state.pics[k]) || [];
  if (d && d.length * 0.75 > MOST_PHOTO)
    [, type, d] = /^data:(.+?);base64,(.+)$/.exec(await smallerPhoto(state.pics[k])) || [];
  // not a picture that others could show; it stays here
  if (d)
    try {
      await database(
        ':commit',
        {
          writes: [
            {
              update: {
                name: DOCS() + photoPath(name),
                fields: { type: { stringValue: type }, d: { bytesValue: d }, by: { stringValue: who.uid } },
              },
              updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
              currentDocument: { exists: false },
            },
          ],
        },
        null,
        PHOTO_PATIENCE_MS,
      );
    } catch (e) {
      if (e.why !== 'again') throw e; // it is there already, only the answer got lost
    }
  who.up[name] = 1;
}
const smallerPhoto = (url) =>
  new Promise((ok) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'),
        k = Math.min(1, 960 / Math.max(im.width, im.height));
      c.width = im.width * k;
      c.height = im.height * k;
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      ok(c.toDataURL('image/jpeg', 0.65));
    };
    im.onerror = () => ok('');
    im.src = url;
  });
async function getPhoto(k) {
  const who = state.sync,
    name = sharedName(k);
  let doc;
  try {
    doc = await database(photoPath(name), null, null, PHOTO_PATIENCE_MS);
  } catch (e) {
    if (e.why !== 'again') throw e;
    missedPhotos.set(name, Date.now()); // the other device hasn't sent it yet
    return;
  }
  if (state.sync !== who) return;
  const { type, d } = doc.fields;
  if (!/^image\/(jpeg|png|webp)$/.test(type.stringValue) || !/^[\w+/=-]+$/.test(d.bytesValue))
    return missedPhotos.set(name, Infinity);
  state.pics[k] = `data:${type.stringValue};base64,${d.bytesValue}`;
  who.up[name] = 1;
  if (await savePhotos()) return;
  delete state.pics[k];
  missedPhotos.set(name, Infinity); // no room on this device; the next start tries again
}
async function erasePhoto(name) {
  const who = state.sync;
  await database(':commit', { writes: [{ delete: DOCS() + photoPath(name) }] });
  delete who.up[name];
  delete who.unused[name];
  for (const k in who.names) if (who.names[k] === name) delete who.names[k];
}
// what nothing refers to any more. Undo may still bring it back, and so may a device that was away for a while
function unusedPhotos() {
  const { up, unused } = state.sync,
    used = new Set(picturesShared().map(sharedName));
  for (const name in unused) if (used.has(name)) delete unused[name];
  for (const name in up) if (!used.has(name)) unused[name] ??= Date.now();
  return Object.keys(unused).filter((name) => Date.now() - unused[name] > UNUSED_MS);
}
let movingPhotos = 0;
async function movePhotos() {
  if (movingPhotos) return;
  movingPhotos = 1;
  const who = state.sync,
    goesOn = () => state.sync === who && !who.stop && !document.hidden;
  try {
    for (let k; goesOn() && (k = photosToSend()[0]); save()) await sendPhoto(k);
    const due = (k) => !(Date.now() - (missedPhotos.get(sharedName(k)) ?? 0) < PHOTO_AGAIN_MS);
    for (let k; goesOn() && (k = photosToGet().find(due)); redraw()) await getPhoto(k);
    if (goesOn() && !who.guest) for (const name of unusedPhotos()) await erasePhoto(name);
    if (state.sync === who) save();
  } catch (e) {
    if (!e.why) console.error(e); // the next round tries again
  }
  movingPhotos = 0;
  showSyncStatus();
}
