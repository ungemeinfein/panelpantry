// Loads what was saved, converts older data, and keeps the phone's back button in step.

// earlier versions had colour schemes and a second home photo to choose from
try {
  for (const old of ['-look', '-photo']) localStorage.removeItem(STORAGE_KEY + old);
} catch {}
let opened = false;
const start = async (d) => {
  let o = d && d.stock ? d : null,
    raw = null;
  if (!o)
    try {
      raw = localStorage.getItem(SLOT);
      o = JSON.parse(raw);
    } catch {
      try {
        if (raw) localStorage.setItem(SLOT + '-damaged', raw);
      } catch {}
    } // never overwrite what could still be rescued
  if (LOOKING && !o?.sync?.guest) return leaveGuestView(); // nothing there any more
  if (!o && !raw && !seenVersion()) markVersionSeen(); // on a new phone nothing has changed yet
  if (o?.stock && !o.mm) toMillimetres(o);
  state = o && o.stock ? o : freshState();
  if (!state.mats) {
    state.mats = startMaterials();
    state.locs = startLocations();
    state.stock.forEach((p) => learnPresets(p));
  }
  state.projects ??= [];
  completeProjects();
  state.uses ??= [];
  // written by a newer version of the app elsewhere, while this device still had one that passed over it
  state.days ??= Object.entries(state.sync?.base || {}).flatMap(([k, x]) =>
    k.startsWith(DAY_KEY) && x.v ? [JSON.parse(x.v)] : [],
  );
  state.saved ??= Object.entries(state.sync?.base || {}).flatMap(([k, x]) =>
    k.startsWith(RAL_KEY) && x.v ? [JSON.parse(x.v)] : [],
  );
  forgetDay();
  state.receipts ??= [];
  state.supplies ??= [];
  migrateSupplies();
  if (!isGuest()) bucketsToTins(state.supplies); // a guest sees what the other side has
  state.extras ??= [];
  forgetTicked();
  state.given ??= {};
  state.extra ??= { text: '' };
  state.tasks ??= starterTasks();
  state.task ??= { text: '' };
  if (!state.r3) Object.assign(state, freshNavigation());
  delete state.noNumbers; // and piece numbers could be switched off
  delete state.load; // earlier versions kept a backup in here that was never loaded
  state.sf ??= freshNavigation().sf;
  for (const o of [state.sf, state.find])
    for (const k of ['m', 't']) if (!Array.isArray(o[k])) o[k] = o[k] ? [o[k]] : []; // one choice each in earlier versions
  state.sf.pick ??= [];
  state.sf.st ??= state.sf.free ? ['free'] : []; // until 0.43 reserved pieces could only be hidden
  delete state.sf.free;
  migratePhotos();
  photoDb ??= await openDb();
  if (photoDb) {
    const got = await readPics();
    if (got) {
      savedPhotos = new Map(Object.entries(got));
      state.pics = { ...got, ...state.pics };
      if (!(await savePhotos())) photoDb = null;
    } // photos from earlier versions move over first, and only then leave localStorage
    else photoDb = null;
  }
  removeSamples();
  noteLocal();
  if (!isGuest()) numberStock();
  if (!d && awayForLong()) startAtHome();
  if (!d && !opened && !SUPPLY_SCREENS.includes(state.v)) state.tab = 'wood';
  if (!d && !opened) arrive();
  if (!d && !opened && takeInvite() && isGuest()) return leaveGuestView(); // an invitation is answered on one's own side
  if (!d && !opened && inviteHere() && !isGuest()) Object.assign(state, { v: 'invited', hist: ['home'] });
  opened = true;
  if (!SYNC) delete state.sync;
  if (state.sync?.stop === 'list') state.sync.stop = ''; // it asks once more each time: by now the account may have a stock of its own
  delete state.kept; // photos of shared pieces, from when they were not shared
  if (state.sync && state.sync.form !== 2) Object.assign(state.sync, { stop: '', names: {}, up: {}, unused: {} });
  render();
  if (state.v === 'guests') loadTeam(); // what these pages show is never saved
  if (state.v === 'ownstocks') loadNewcomers();
  planSync(300);
};
// the same app open twice: the older window catches up when it is looked at again
let changedElsewhere = 0;
const catchUp = () => {
  if (document.hidden || !changedElsewhere) return;
  changedElsewhere = 0;
  shownScreen = '';
  start();
};
// Side by side both are in view, and whatever the older one saves next would bring back what is gone. So it catches up right away, but
// only when it is about the stock and the like: how syncing goes is saved all the time, and the two would keep waking each other
const whatCounts = (text) => {
  try {
    const s = JSON.parse(text);
    return JSON.stringify([...OWN_LISTS, 'receipts', 'saw'].map((k) => s[k]));
  } catch {
    return '';
  }
};
addEventListener('storage', async (e) => {
  if (e.key !== SLOT) return;
  changedElsewhere = 1;
  if (document.hidden || whatCounts(e.oldValue) === whatCounts(e.newValue)) return;
  await quietMoment();
  catchUp();
});
document.addEventListener('visibilitychange', catchUp);
// In the installed app, the phone's own back button goes one screen back instead of closing the app.
let ignorePops = 0;
function syncHistory() {
  if (!HOSTED || sheet.open) return; // with the sheet open its own step is on top
  const cur = history.state?.d || 0,
    want = state.v === 'home' ? 0 : Math.max(1, state.hist.length);
  for (let i = cur + 1; i <= want; i++) history.pushState({ d: i }, '');
  if (want < cur) {
    ignorePops++;
    history.go(want - cur);
  }
}
// The menu and the full-screen view add a step of their own, so the back button closes them.
function historyForOverlay() {
  if (HOSTED) history.pushState({ d: (history.state?.d || 0) + 1, full: 1 }, '');
}
function historyAfterOverlay() {
  if (!HOSTED || !history.state?.full) return;
  ignorePops++;
  history.back();
}
if (HOSTED)
  addEventListener('popstate', () => {
    if (ignorePops) {
      ignorePops--; // one for each step the app itself went back
      return;
    }
    if (sheet.open) return sheet.close();
    if ($('full').open) return $('full').close();
    if (state && state.v !== 'home') actions.back();
  });
$('bar').setAttribute('aria-label', tr('Back and next'));
boot();
setTimeout(paintAhead, 800);
