// Everything the app knows sits in one object, state, which is saved after every change.
//
//   stock    pieces: id, m material, t thickness in mm, l and w longer and shorter side in mm, q how many,
//            loc place, note, photos (keys into pics), g 1 = grain across, on and ed when added and edited,
//            s = still a sample piece, sq = how many of them are samples when own ones were added, no = the number written on the wood, see numbers.js,
//            re 1 = reclaimed, off 1 = an offcut, see usage.js
//   mats     materials: n name, t thicknesses, full sheet sizes, odd thicknesses typed once so far
//            as = the name it came with, when renamed; cut = own price per cut metre in €; buy = own prices, which come before those in prices.js: per thickness and sheet size (see buyKey): m2 price per m² in €, no = the supplier's product number; the key 12|cut is for parts cut to size
//   locs     places, lastLoc the one used last
//   pics     photos as data URLs; kept in IndexedDB, everything else in localStorage
//   v, hist  the screen on show and the ones before it
//   find     the search: m, t, l, w, q as above, got = pieces already cut, was = thicknesses the new material doesn't come in, by and rev = sorting of the results
//   form     the piece being added or edited; used = the piece just used, while offcuts are added; take = how many of it, while that is asked
//   projects builds with their parts, planned cuts and shopping list, see projects.js; pr = the open one, part = the part being typed in,
//            np = its details being typed in, shopOf = the projects the shopping list is filtered by, 0 = no project, empty = all of it,
//            asSheets = the materials to buy as full sheets, see shop.js,
//            work = the project picked last (0 = none): Reserve goes straight to it, its name is on the button
//   uses     what was taken from the stock and when, see usage.js
//   days     what changed on which day, see days.js; fact = the day a fun fact was last on the home screen and which ones, nofact 1 = none there, see statistics.js
//   receipts what is known about each receipt, see receipts.js; receipt = the open one, binned = removed ones whose files can go
//   supplies hardware, screws and paint, see supplies.js; tab = which stock the home screen is about, sup = the one being typed in, bought = the one just bought
//   extras   other items on the shopping list, only words, see extras.js; extra = the one being typed in
//   sf, by, rev  filters and sorting of My stock; sf.st = which of STATES to show, empty = all that is there; sf.txt = what is searched for, see search.js
//   tasks    the maintenance checklist, see tasks.js; task = the item being typed in
//   undo     what the undo bar brings back
//   given    the last number of a cut for each pair of letters, see "Labels" in projects.js
//   lastNo   the last number given to a piece; ownNo 1 = not only to samples
//   label    the new piece whose number is on show, to be written on it: id, n = how many are new, left = an offcut, old = number of the piece it came from
//   swipes 1 the options on a piece show by swiping, not with a button, see card-menu.js
//   real 1   drawings show the true thickness, not an exaggerated one; both are set in App settings, see settings.js
//   saw      the width of the saw blade in mm, set in App settings and the same on all devices; without it KERF counts
//   flat 1   drawings with cuts show as a flat cutting plan, not in 3D, see plan.js
//   ref      the thing that shows the scale on small drawings, a key of REFERENCES in reference.js; also set there
//   backed   the day of the last backup as shown, backedAt the same moment in ms (older phones have only the day)
//   sync     while signed in: what this device and the server agreed on, see sync.js; kept = photos of shared pieces while signed out
//   news     what happened on another device and he should know, until he taps OK
//   mm 1     sizes are in mm; without it they are in cm, as up to version 0.14
//   r2..r5   which one-time conversions of older data are done
//
// These short names are in saved data and backup files, so they have to stay.

// the backup someone is about to load. Not part of state: with its photos it would not fit into localStorage
let pendingBackup = null;
let state,
  shownScreen = '',
  openedFrom = null, // the list a piece, hardware or paint was opened from, and how far it was scrolled
  recogniser = null,
  micMessage = '';
const freshState = () => ({
  r2: 1,
  r5: 1,
  mm: 1,
  stock: samplePieces(),
  mats: startMaterials(),
  projects: [],
  work: 0,
  uses: [],
  days: [],
  supplies: [],
  extras: [],
  given: {},
  extra: { text: '' },
  receipts: [],
  ...(HOSTED
    ? { locs: ['Workshop', 'Storage shed'], lastLoc: 'Workshop' }
    : { locs: startLocations(), lastLoc: 'Rack 2' }),
  ...freshNavigation(),
});
// m and t hold every material and thickness that will do; empty means it doesn't matter
const blankSearch = () => ({ m: [], t: [], l: '', w: '', q: 1, got: 0 });
// what the add and edit screens fill in; id 0 = not saved yet. Later also: g, note, left (an offcut), list (came from My stock), more ("Add another": material, thickness and location are those of the last one), fix and old (one answer is being changed)
const blankForm = () => ({ id: 0, m: '', t: 0, l: '', w: '', q: 1, loc: '', photos: [], re: 0 });
const freshNavigation = () => ({
  r3: 1,
  v: 'home',
  hist: [],
  find: blankSearch(),
  cut: 0,
  job: 0,
  sf: { m: [], t: [], l: '', w: '', tmp: '', tmpw: '', pick: [], st: [], txt: null },
  by: 'm',
  id: 0,
  form: null,
  used: null,
  take: null,
  label: null,
  err: '',
  mat: '',
  matT: 0,
  add: {},
  undo: null,
});
// Photos live in the browser's database, which has far more room; everything else is small and stays in localStorage.
let photoDb = null,
  savedPhotos = new Map();
const openDb = () =>
  new Promise((ok) => {
    setTimeout(() => ok(null), 3000);
    try {
      const q = indexedDB.open(STORAGE_KEY, 1);
      q.onupgradeneeded = () => q.result.createObjectStore('pics');
      q.onsuccess = () => ok(q.result);
      q.onerror = () => ok(null);
    } catch {
      ok(null);
    }
  });
const readPics = () =>
  new Promise((ok) => {
    const out = {},
      q = photoDb.transaction('pics').objectStore('pics').openCursor();
    q.onsuccess = () => {
      const c = q.result;
      if (!c) return ok(out);
      out[c.key] = c.value;
      c.continue();
    };
    q.onerror = () => ok(null);
  });
// writes what changed; false when the phone has no room
const savePhotos = () =>
  new Promise((ok) => {
    if (!photoDb) return ok(true);
    const now = state.pics,
      add = Object.keys(now).filter((k) => savedPhotos.get(k) !== now[k]),
      gone = [...savedPhotos.keys()].filter((k) => !(k in now));
    if (!add.length && !gone.length) return ok(true);
    try {
      const t = photoDb.transaction('pics', 'readwrite'),
        o = t.objectStore('pics');
      add.forEach((k) => o.put(now[k], k));
      gone.forEach((k) => o.delete(k));
      t.oncomplete = () => {
        add.forEach((k) => savedPhotos.set(k, now[k]));
        gone.forEach((k) => savedPhotos.delete(k));
        ok(true);
      };
      t.onabort = () => ok(false);
    } catch {
      ok(false);
    }
  });
const save = () => {
  noteDay();
  syncSoon();
  savePhotos().then((ok) => ok || warnNoRoom());
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(photoDb ? { ...state, pics: undefined } : state));
    return 1;
  } catch {
    return 0;
  }
};
const warnNoRoom = () => {
  if (!$('noroom'))
    $('view').insertAdjacentHTML(
      'afterbegin',
      '<p class="err" id="noroom" role="alert">This phone has no room left, so the last change is not saved. Remove some photos.</p>',
    );
};
// photos are kept once in state.pics; pieces hold their ids, so undo copies stay small
const MAXPICS = 6,
  addPic = (d) => {
    const old = Object.keys(state.pics).find((k) => state.pics[k] === d);
    if (old) return old;
    const id = 'p' + (state.picNo = (state.picNo || 0) + 1);
    state.pics[id] = d;
    return id;
  };
const photosOf = (p) => (p.photos || []).map((i) => state.pics[i]).filter(Boolean);
// Up to version 0.14 sizes were kept in cm. Converts a saved state or a backup once, also the sizes inside what Undo and a
// half-changed answer remember as text. Older sizes were whole centimetres, so nothing is lost.
const SIZE_FIELDS = ['l', 'w', 'tmp', 'tmpw', 'max'];
function toMillimetres(saved) {
  const mm = (v) =>
    typeof v === 'number' ? Math.round(v * 10) : /^\d/.test(v) ? String(Math.round(toNumber(v) * 10) || '') : v;
  const convert = (o) => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if (k === 'pics') continue;
      if (SIZE_FIELDS.includes(k)) o[k] = mm(v);
      else if (k === 'full') o[k] = v.map((f) => f.map(mm));
      else if (k === 'buy')
        o[k] = Object.fromEntries(
          Object.entries(v).map(([key, x]) => {
            const [t, size] = key.split('|');
            return [`${t}|${size.split('x').map(mm).join('x')}`, x];
          }),
        );
      else if (typeof v === 'string' && /^[[{]/.test(v) && ['data', 'used', 'old'].includes(k)) {
        const inside = JSON.parse(v);
        convert(inside);
        o[k] = JSON.stringify(inside);
      } else convert(v);
    }
  };
  convert(saved);
  saved.mm = 1;
}
// pieces saved by earlier versions had one photo each
function migratePhotos() {
  state.pics ??= {};
  const fix = (p) => {
    if (p && 'photo' in p) {
      p.photos = p.photo ? [addPic(p.photo)] : [];
      delete p.photo;
    }
  };
  state.stock.forEach(fix);
  fix(state.form);
  fix(state.used);
  if (state.undo) {
    const d = JSON.parse(state.undo.data);
    d[0].forEach(fix);
    state.undo.data = JSON.stringify(d);
  }
}
// They also take the place of the grey drawings that earlier versions used. Photos someone took themselves stay.
function addDemoPhotos() {
  if (HOSTED || state.r4) return;
  state.r4 = 1;
  const old = Object.keys(state.pics).filter((k) => state.pics[k].startsWith('data:image/svg')),
    tidy = (p) => {
      if (p?.photos) p.photos = p.photos.filter((k) => !old.includes(k));
    };
  state.stock.forEach(tidy);
  tidy(state.form);
  tidy(state.used);
  old.forEach((k) => delete state.pics[k]);
  for (const p of state.stock)
    if (
      DEMO_PHOTOS[p.id] &&
      !p.photos.length &&
      (p.id === 15
        ? p.l === 2100
        : sampleRows().some((q) => q.id === p.id && q.m === p.m && q.t === p.t && q.l === p.l && q.w === p.w))
    )
      p.photos = DEMO_PHOTOS[p.id].map(addPic);
}
function addSamples() {
  const new_ = { locs: [], mats: [] };
  for (const p of samplePieces()) {
    p.photos = (DEMO_PHOTOS[p.id] || []).map(addPic);
    delete p.photo;
    p.id = newId();
    if (!state.locs.includes(p.loc)) {
      state.locs.push(p.loc);
      new_.locs.push(p.loc);
    }
    if (!materialByName(p.m)) new_.mats.push(p.m);
    learnPresets(p);
    state.stock.push(p);
  }
  state.smp = new_;
  numberStock();
}
function addSampleProjects() {
  for (const x of sampleProjects()) {
    const pr = { ...blankProject(), ...x };
    pr.s = projectLook(pr);
    if (!state.projects.some((y) => y.s === pr.s && isSampleProject(y))) state.projects.push(pr);
  }
}
const hasSamples = () =>
  state.stock.some(isSample) || state.projects.some(isSampleProject) || state.supplies.some(isSampleSupply);
// Once per phone. Hosted copies from the first hour started empty: they get the samples next to whatever is there, unless someone already loaded or removed them.
// Elsewhere the samples were there, but not marked yet.
function markSamplesOnce() {
  if (!state.r6) addSampleProjects();
  state.r6 = 1;
  // whoever has removed the samples doesn't get new ones
  // r7 was the first eight for hardware and paint, r8 the ones with pictures, r9 the times in the maintenance checklist, r10 the RAL codes
  if (!state.r8 && hasSamples()) addSampleSupplies();
  state.r7 = state.r8 = 1;
  if (!state.r9 && hasSamples()) addSampleTimes();
  state.r9 = 1;
  if (!state.r10) addSampleColours();
  state.r10 = 1;
  if (state.r5) return;
  state.r5 = 1;
  if (HOSTED) {
    if (!('smp' in state) && !state.stock.some(isSample)) addSamples();
    return;
  }
  const a = samplePieces();
  for (const p of state.stock)
    if (
      a.some(
        (q) =>
          q.id === p.id &&
          q.m === p.m &&
          q.t === p.t &&
          q.l === p.l &&
          q.w === p.w &&
          (q.note || '') === (p.note || ''),
      )
    )
      p.s = [p.note || ''];
}
