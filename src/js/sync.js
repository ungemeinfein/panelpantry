// The same stock on several devices. Each keeps all of it, so everything works without a connection; in between they compare notes
// through a small database on the internet (Firebase, set up in platform.js). Who may read it is decided there, by firestore.rules.
//
//   What is shared: stock, projects, hardware and paint, materials, locations, other items on the shopping list, the record of what was used,
//   the maintenance checklist, the saved colours, the pictures of all these, see sync-photos.js,
//   and the width of the saw blade.
//   Receipts sync too, but to the person and not to the workspace: see sync-receipts.js.
//
//   state.sync   there only while signed in: uid, email, ws and name = the workspace, refresh = the key that keeps him signed in,
//                base    what this device and the server last agreed on, per item: v = the item as text or null, t = its version there,
//                        o = the last few uploads that are in it
//                sent    the last uploads, each with its name (op) and what was in it. An upload can arrive although the answer got
//                        lost; its name in o then tells that these changes are not to be counted a second time
//                at      how far the changes were read; sure 1 = nothing can turn up late before that
//                blocks  numbers for labels that only this device gives out, see takeNumber()
//                last    when it last compared notes; stop = why it doesn't any more: 'signin', 'list', 'gone' = the account was
//                        deleted, or 'leaving' = it is being deleted from here, see delete-account.js
//                form    2 since the maintenance checklist and pictures are shared, see moveOver()
//                names, up, unused  for pictures, see sync-photos.js; rc for receipts, see sync-receipts.js
//
// An item is one entry with a name of its own: s:<id> piece, p:<id> project, u:<id> supply, x:<id> other item, e:<time> used wood,
// t:<id> maintenance task, m:<name> material, l:<name> location, and c:<letters> how far the numbers of labels are given out (c:# for pieces).
// The width of the saw blade is c:saw, because versions before 0.74 pass over everything with c: and would stumble over a new letter.

// So are the days of the statistics, c:day-2026-12-30, since 0.75, and the saved colours, c:ral-3003, since 0.112.

const SAW_KEY = 'c:saw',
  DAY_KEY = 'c:day-',
  RAL_KEY = 'c:ral-';
// how two sides of one entry are brought together
const mergeKey = (key, base, mine, theirs) =>
  key.startsWith(DAY_KEY)
    ? mergeDay(key.slice(DAY_KEY.length), base, mine, theirs)
    : mergeItem(key[0], base, mine, theirs);
const SHARED = { s: 'stock', p: 'projects', u: 'supplies', x: 'extras', e: 'uses', t: 'tasks' };
const nameKey = (kind, x) => `${kind}:${kind === 'e' ? x.on : x.id}`;
// everything that is shared, by key. from = the state, or what Undo would bring back
function sharedItems(from) {
  const out = new Map();
  for (const kind in SHARED)
    for (const x of from[SHARED[kind]]) out.set(nameKey(kind, x), JSON.parse(canon(withPictures(x, sharedName))));
  for (const m of from.mats) out.set('m:' + m.n, JSON.parse(canon(m)));
  for (const n of from.locs) out.set('l:' + n, { n });
  for (const x of from.days || []) out.set(DAY_KEY + x.d, JSON.parse(canon(x)));
  for (const x of from.saved || []) out.set(RAL_KEY + x.c, JSON.parse(canon(x)));
  if (from.saw) out.set(SAW_KEY, { mm: from.saw });
  return out;
}
const sharedItem = (from, key) => {
  const kind = key[0],
    name = key.slice(2);
  if (key === SAW_KEY) return from.saw ? { mm: from.saw } : null;
  if (key.startsWith(DAY_KEY)) return from.days?.find((x) => DAY_KEY + x.d === key) || null;
  if (key.startsWith(RAL_KEY)) return from.saved?.find((x) => RAL_KEY + x.c === key) || null;
  if (kind === 'm') return from.mats.find((m) => m.n === name) || null;
  if (kind === 'l') return from.locs.includes(name) ? { n: name } : null;
  const x = from[SHARED[kind]].find((x) => nameKey(kind, x) === key);
  return x ? withPictures(x, sharedName) : null;
};
function putItem(into, key, item) {
  const kind = key[0],
    name = key.slice(2);
  if (key === SAW_KEY) return setSawWidth(readSawWidth(item?.mm) || KERF);
  if (key.startsWith(DAY_KEY)) {
    if (into.days && item) into.days = [...into.days.filter((x) => x.d !== item.d), item];
    return;
  }
  if (key.startsWith(RAL_KEY)) {
    // not in what Undo would bring back: saving a colour is no part of it
    if (into.saved) into.saved = [...into.saved.filter((x) => RAL_KEY + x.c !== key), ...readSaved([item])];
    return;
  }
  if (kind === 'l') {
    if (!item) into.locs = into.locs.filter((l) => l !== name);
    else if (!into.locs.includes(name)) into.locs.push(name);
    return;
  }
  const list = kind === 'm' ? into.mats : into[SHARED[kind]],
    at = list.findIndex((x) => (kind === 'm' ? x.n === name : nameKey(kind, x) === key));
  if (!item) {
    if (at >= 0) list.splice(at, 1);
    return;
  }
  const x = withPictures(item, nameHere);
  if (at >= 0) list[at] = x;
  else list.push(x);
}
// the same order everywhere, or two devices would arrange the cuts of a project differently and correct each other forever
const inOrder = (from) => {
  for (const kind of ['s', 'p', 'u', 'x']) from[SHARED[kind]].sort((a, b) => a.id - b.id);
  from.uses.sort((a, b) => a.on - b.on);
  // his own ones first, the newest on top; their ids start with the time
  const ready = Object.keys(STARTER_TASKS),
    place = (x) => ready.indexOf(x.id);
  from.tasks.sort((a, b) => place(a) - place(b) || (a.id < b.id ? 1 : -1));
};
const UNDO_LISTS = [
  'stock',
  'mats',
  'locs',
  'lastLoc',
  'got',
  'projects',
  'receipts',
  'uses',
  'supplies',
  'extras',
  'tasks',
  'days',
]; // in the order of rememberUndo()
// Undo puts back whole lists. What came in from elsewhere since then has to be in them, or Undo would take that back, too.
function changeUndo(changes) {
  for (let u = state.undo; u; u = u.prev) {
    if (!u.data) continue;
    const lists = JSON.parse(u.data),
      old = Object.fromEntries(UNDO_LISTS.map((k, i) => [k, lists[i]]));
    if (!SHARED_LISTS.every((k) => old[k])) continue;
    for (const [key, base, theirs] of changes)
      if (key !== SAW_KEY) putItem(old, key, mergeKey(key, base, sharedItem(old, key), theirs));
    inOrder(old);
    u.data = JSON.stringify(UNDO_LISTS.map((k) => old[k]));
  }
}
const SHARED_LISTS = [...Object.values(SHARED), 'mats', 'locs'];
// a form that is open takes over what was changed elsewhere, except where he has typed something else
function changeForms(key, base, theirs) {
  const kind = key[0],
    id = +key.slice(2);
  base &&= withPictures(base, nameHere);
  theirs &&= withPictures(theirs, nameHere);
  const pictures = (k) => ['photos', 'pics'].includes(k),
    follow = (o, b, t) => {
      const text = (x) => String(x || ''); // a form has '' where the list has 0
      for (const k in t)
        if (k in o && pictures(k)) o[k] = mergeValue(k, b?.[k] || [], o[k], t[k]);
        else if (k in o && text(o[k]) === text(b?.[k]) && text(o[k]) !== text(t[k])) o[k] = structuredClone(t[k]);
    };
  if (kind === 's' && state.form?.id === id) {
    if (theirs) return follow(state.form, base, theirs);
    state.form = null;
    state.news = tr('That piece was just used or removed on another device.');
  }
  if (kind === 'p' && theirs) {
    if (state.np?.id === id) follow(state.np, base, theirs);
    const part = (pr) => pr?.parts.find((x) => x.id === state.part?.id);
    if (state.pr === id && state.part?.id && part(theirs)) follow(state.part, part(base), part(theirs));
  }
  if (kind === 'u' && theirs && state.sup?.id === id) follow(state.sup, base, theirs);
}
// changes = [[key, base, theirs]]: puts them together with what was changed here
function takeIn(changes) {
  noteDay(); // what was done here, before anything from elsewhere is in it
  const planned = () =>
      state.projects.flatMap((pr) => pr.plan.map((s) => ({ pr, s, p: pieceById(s.p), n: Math.max(1, s.cuts.length) }))),
    gone = state.projects.flatMap((pr) => pr.plan.map((s) => [s.p, pieceById(s.p)]));
  changeUndo(changes);
  // the saw blade last, as it moves the cuts of all projects, also those that just came in
  changes.sort(([a], [b]) => (a === SAW_KEY) - (b === SAW_KEY));
  for (const [key, base, theirs] of changes) {
    changeForms(key, base, theirs);
    putItem(state, key, mergeKey(key, base, sharedItem(state, key), theirs));
  }
  inOrder(state);
  removeSamples();
  // one side removed a material or location that the other side has just used
  for (const p of state.stock) {
    if (!materialByName(p.m)) state.mats.push({ n: p.m, t: [p.t], full: [] });
    if (!state.locs.includes(p.loc)) state.locs.push(p.loc);
  }
  if (!state.locs.length) state.locs.push('Workshop');
  if (!state.locs.includes(state.lastLoc)) state.lastLoc = state.locs[0];
  // reservations that can't both be: the same sheet twice, or on one that was used meanwhile
  const before = planned(),
    known = new Map(gone);
  tidyProjects();
  const after = planned(),
    count = (list, x) => list.filter((y) => y.pr.id === x.pr.id && y.s.p === x.s.p).reduce((n, y) => n + y.n, 0),
    lost = unique(
      before
        .filter((x) => count(after, x) < count(before, x))
        .map((x) => {
          const p = x.p || known.get(x.s.p);
          return tr`${p ? `${pieceName(p)}${p.no ? ` (${p.no})` : ''}` : tr('A piece')} for ${x.pr.name}`;
        }),
    );
  if (lost.length) state.news = tr`No longer reserved: ${lost.join('; ')}. It was used or reserved on another device.`;
  forgetDay();
  noteDay();
}

// ---- talking to the server

class SyncError extends Error {
  constructor(why, more = '') {
    super(more || why);
    this.why = why; // offline, signin (signed out by the server), gone (the account was deleted), list (not a member), again (somebody was faster), busy, other
  }
}
const PATIENCE_MS = 20000;
let idToken = '',
  idTokenEnds = 0;
async function ask(url, options, patience = PATIENCE_MS) {
  let r;
  try {
    r = await fetch(url, { ...options, signal: AbortSignal.timeout(patience), referrerPolicy: 'origin' });
  } catch {
    throw new SyncError('offline');
  }
  let d;
  try {
    d = await r.json();
  } catch {
    throw new SyncError(r.ok ? 'offline' : 'other', `Status ${r.status}`);
  }
  if (r.ok) return d;
  const e = (Array.isArray(d) ? d[0] : d)?.error || {};
  throw Object.assign(new SyncError('other', String(e.message || r.status)), {
    status: e.status || '',
    code: r.status,
  });
}
// without a body it only reads
const postJson = (url, body, token, patience) =>
  ask(
    url,
    {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(body && { 'content-type': 'application/json' }),
        ...(token && { authorization: `Bearer ${token}` }),
      },
      ...(body && { body: JSON.stringify(body) }),
    },
    patience,
  );
// a message from the sign-in service, in the language of this device
const askForMail = (body) =>
  ask(`${SYNC.signIn}/accounts:sendOobCode?key=${SYNC.key}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-firebase-locale': language },
    body: JSON.stringify(body),
  });
// how = 'signUp' makes a new account
async function signInWith(email, password, how = 'signInWithPassword') {
  const d = await postJson(`${SYNC.signIn}/accounts:${how}?key=${SYNC.key}`, {
    email,
    password,
    returnSecureToken: true,
  });
  idToken = d.idToken;
  idTokenEnds = Date.now() + d.expiresIn * 1000;
  return { uid: d.localId, email: d.email || email, refresh: d.refreshToken };
}
async function tokenNow() {
  if (!idToken || Date.now() >= idTokenEnds - 3e5) state.sync.refresh = await renewToken(state.sync.refresh);
  return idToken;
}
// gets a new idToken and gives back what to ask with the next time
async function renewToken(refresh) {
  let d;
  try {
    d = await ask(`${SYNC.token}/token?key=${SYNC.key}`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }).toString(),
    });
  } catch (e) {
    // the password was changed, or the sign-in switched off
    if (e.code === 400 || e.code === 403) e.why = /USER_NOT_FOUND/.test(e.message) ? 'gone' : 'signin';
    throw e;
  }
  idToken = d.id_token;
  idTokenEnds = Date.now() + d.expires_in * 1000;
  return d.refresh_token;
}
// A token stays good for up to an hour after the account was deleted, on another device for example, so this asks for the account itself
async function accountIsGone() {
  try {
    await postJson(`${SYNC.signIn}/accounts:lookup?key=${SYNC.key}`, { idToken: await tokenNow() });
    return false;
  } catch (e) {
    return /USER_NOT_FOUND/.test(e.message);
  }
}
const DOCS = () => `projects/${SYNC.project}/databases/(default)/documents`;
async function database(path, body, token, patience) {
  try {
    return await postJson(`${SYNC.data}/${DOCS()}${path}`, body, token || (await tokenNow()), patience);
  } catch (e) {
    if (e.code === 401) {
      idToken = '';
      e.why = 'offline'; // the next try gets a new one
    }
    if (e.status === 'PERMISSION_DENIED') e.why = 'list';
    if (['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED', 'NOT_FOUND'].includes(e.status)) e.why = 'again';
    if (e.status === 'RESOURCE_EXHAUSTED') e.why = 'busy';
    throw e;
  }
}
// The workspaces this person is a member of: one, as a rule. may = invites people who get a stock of their own, see own-stock.js
async function workspacesOf(uid, token) {
  const d = await database(
    ':runQuery',
    {
      structuredQuery: {
        from: [{ collectionId: 'workspaces' }],
        where: { fieldFilter: { field: { fieldPath: 'members' }, op: 'ARRAY_CONTAINS', value: { stringValue: uid } } },
        limit: 10,
      },
    },
    token,
  );
  return d
    .filter((x) => x.document)
    .map(({ document: x }) => ({
      ws: x.name.split('/').pop(),
      name: x.fields.name?.stringValue || 'Workshop',
      may: x.fields.mayInvite?.booleanValue ? 1 : 0,
    }));
}
const docName = (ws, key) => `${DOCS()}/workspaces/${ws}/shared/${encodeURIComponent(key)}`;
const PAGE = 300;
// the entries of one place that changed since at, the oldest first, and the server's own time
async function readNewer(parent, place, at, token, page = PAGE) {
  const out = [];
  let from = null,
    now = '';
  for (;;) {
    const d = await database(
      `${parent}:runQuery`,
      {
        structuredQuery: {
          from: [{ collectionId: place }],
          ...(at && {
            where: { fieldFilter: { field: { fieldPath: 'at' }, op: 'GREATER_THAN', value: { timestampValue: at } } },
          }),
          orderBy: [{ field: { fieldPath: 'at' } }, { field: { fieldPath: '__name__' } }],
          ...(from && { startAt: { before: false, values: from } }),
          limit: page,
        },
      },
      token,
    );
    const docs = d.filter((x) => x.document).map((x) => x.document);
    now = d.at(-1)?.readTime || now;
    out.push(...docs);
    if (docs.length < page) return { docs: out, now };
    from = [{ timestampValue: docs.at(-1).fields.at.timestampValue }, { referenceValue: docs.at(-1).name }];
  }
}
// what changed in a workspace since at, as [{ key, v, t, o, at }]
async function readChanges({ ws, at, from = 'shared' }, token) {
  const { docs, now } = await readNewer(`/workspaces/${ws}`, from, at, token);
  return {
    now,
    docs: docs.map((x) => ({
      key: decodeURIComponent(x.name.split('/').pop()),
      v: x.fields.gone.booleanValue ? null : x.fields.v.stringValue,
      t: x.updateTime,
      o: (x.fields.ops.arrayValue.values || []).map((y) => y.stringValue),
      at: x.fields.at.timestampValue,
    })),
  };
}
// all of it or nothing. Refused if anybody changed one of them since this device last read it
async function writeItems(items, op) {
  const { ws, uid, base } = state.sync,
    d = await database(':commit', {
      writes: items.map(([key, v]) => ({
        update: {
          name: docName(ws, key),
          fields: {
            v: { stringValue: v ?? '' },
            gone: { booleanValue: v === null },
            ops: { arrayValue: { values: [...(base[key]?.o || []).slice(-4), op].map((x) => ({ stringValue: x })) } },
            by: { stringValue: uid },
          },
        },
        updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: base[key]?.t ? { updateTime: base[key].t } : { exists: false },
      })),
    });
  return d.writeResults.map((x) => x.updateTime);
}

// ---- comparing notes

const parsed = (v) => (v ? JSON.parse(v) : null);
// what the server sent, as changes for takeIn(); keeps the books at the same time
function noteChanges(docs) {
  const { base, sent } = state.sync,
    changes = [];
  for (const { key, v, t, o } of docs) {
    const old = base[key];
    if (old?.t === t) continue;
    const mine = sent.findLast((x) => o.includes(x.op) && !old?.o.includes(x.op) && key in x.v),
      from = parsed(mine ? mine.v[key] : (old?.v ?? null));
    base[key] = { v, t, o };
    if (key[0] === 'c' && key !== SAW_KEY && !key.startsWith(DAY_KEY) && !key.startsWith(RAL_KEY)) continue; // how far the numbers are given out; nothing of it shows
    changes.push([key, from, parsed(v)]);
  }
  return changes;
}
// Up to 0.52 the entries were in another place on the server, without pictures and tasks, and a page that still runs such a version
// would take them for a mistake. So the first round reads that place for the last time and goes on in the new one, where nothing
// is known to exist yet (no t). Whoever comes second finds there what the first one brought. Can go once nobody has a version that old.
async function moveOver() {
  const who = state.sync;
  await readChanges({ ws: who.ws, at: new Date().toISOString() }); // refused as long as the rules on the server are the old ones
  await pull('items');
  if (state.sync !== who) return;
  for (const key in who.base) Object.assign(who.base[key], { t: '', o: [] });
  Object.assign(who, { at: '', sure: 0, sent: [], form: 2 });
}
async function pull(place) {
  const { at, sure } = state.sync,
    from = at && !sure ? new Date(Date.parse(at) - 5000).toISOString() : at,
    who = state.sync,
    { docs, now } = await readChanges({ ws: who.ws, at: from, from: place });
  if (state.sync !== who) return;
  await quietMoment();
  if (state.sync !== who) return;
  const changes = noteChanges(docs),
    last = docs.at(-1)?.at || at;
  // An upload can become visible a moment after a later one. So the last seconds are read again, until they are over.
  who.sure = last === at && Date.parse(now) - Date.parse(last) > 5000 ? 1 : 0;
  who.at = last;
  if (changes.length) {
    who.guest ? takeWindow(changes) : takeIn(changes);
    shownNews();
  }
}
const changedItems = () => {
  if (state.sync.guest) return [];
  const { base } = state.sync,
    now = sharedItems(state),
    out = [];
  for (const [key, x] of now) {
    const v = canon(x);
    if (base[key]?.v !== v || !base[key].t) out.push([key, v]);
  }
  for (const key in base)
    if (key[0] === 'c' && !key.startsWith(RAL_KEY)) !base[key].t && out.push([key, base[key].v]);
    else if (base[key].v !== null && !now.has(key)) out.push([key, null]);
  return out;
};
const MOST_WRITES = 200;
async function push() {
  const who = state.sync;
  for (;;) {
    const blocks = blocksToTake(),
      items = [...new Map([...changedItems(), ...blocks.map(([k, , to]) => ['c:' + k, canon({ n: to })])])]
        .sort(([a], [b]) => (b[0] === 'c') - (a[0] === 'c')) // the numbers first, as they are noted as taken once this is sent
        .slice(0, MOST_WRITES);
    if (!items.length) return;
    const op = newId().toString(36);
    who.sent = [...who.sent, { op, v: Object.fromEntries(items) }].slice(-3);
    if (!save()) throw new SyncError('other', tr('No room')); // without this note, a lost answer would make it count things twice
    const times = await writeItems(items, op);
    if (state.sync !== who) return;
    items.forEach(
      ([key, v], i) => (who.base[key] = { v, t: times[i], o: [...(who.base[key]?.o || []).slice(-4), op] }),
    );
    who.sent = who.sent.filter((x) => x.op !== op);
    for (const [k, from, to] of blocks) (who.blocks[k] ??= []).push([from, to]);
    if (blocks.length && numberStock() + labelCuts()) redraw();
    save();
  }
}
let syncing = null,
  syncTimer = 0,
  lastTouch = Date.now(),
  pushDue = 0;
const NEWS_MS = 10000, // how often it looks for changes while somebody is using the app
  IDLE_MS = 60000; // and when it only lies there
// one round: read what others did, then send what was done here. Never two at once
const syncNow = () => (syncing ??= round().finally(() => (syncing = null)));
async function round() {
  if (!state.sync || state.sync.stop) return;
  const who = state.sync;
  pushDue = 0;
  try {
    if (who.form !== 2) await moveOver();
    if (state.sync !== who) return;
    if (who.guest) await pull('window');
    else
      for (let tries = 0; ; tries++) {
        await pull();
        if (state.sync !== who) return;
        try {
          await push();
          break;
        } catch (e) {
          if (e.why !== 'again' || tries > 5) throw e;
        }
      }
    who.last = Date.now();
    who.trouble = '';
    who.fails = 0;
  } catch (e) {
    if (e.why === 'list' && (await isStillMember(who))) e.why = 'other'; // it isn't him, the rules on the server are out of date
    if (e.why === 'list' && state.sync === who && (await accountIsGone())) e.why = 'gone';
    if (state.sync !== who) return;
    if (who.guest && e.why === 'list')
      return forgetGuestView(who.ws, tr`You can no longer look at the stock of ${who.name}. Its owner has ended it.`);
    who.trouble = e.why || 'other';
    if (!['offline', 'busy'].includes(who.trouble)) who.fails = (who.fails || 0) + 1;
    if (!e.why) console.error(e);
    if (['signin', 'list', 'gone'].includes(e.why)) who.stop = e.why;
    if (who.stop === 'list' && (await moveToOwn(who))) return;
    if (state.sync !== who) return;
  }
  save();
  who.stop && state.v === 'sync' ? redraw() : showSyncStatus(); // a stop brings other buttons
  planSync(!who.trouble && changedItems().length ? 1500 : undefined);
  if (who.trouble) return;
  movePhotos();
  moveReceipts();
  showToGuests().catch((e) => e.why || console.error(e)); // the next round tries again
}
const isStillMember = async ({ uid, ws, guest }) => {
  try {
    if (guest) return await isGuestAt(ws, uid);
    return (await workspacesOf(uid)).some((x) => x.ws === ws);
  } catch {
    return true; // nobody knows, so he isn't told that he is off the list
  }
};
function planSync(ms) {
  clearTimeout(syncTimer);
  if (!state?.sync || state.sync.stop || document.hidden) return;
  const idle =
    state.sync.base[ABOUT_KEY] || // a guest who has got the stock; nobody else has that entry
    Date.now() - lastTouch > 3e5 ||
    state.sync.trouble === 'busy';
  syncTimer = setTimeout(syncNow, ms ?? (idle ? IDLE_MS : NEWS_MS));
}
// after each change that was saved
function syncSoon() {
  if (!state.sync || state.sync.stop || syncing || pushDue) return;
  if (!changedItems().length) return;
  pushDue = 1;
  planSync(1500);
}
document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(syncTimer) : planSync(300)));
addEventListener('online', () => planSync(300));
let fingerDown = 0,
  choosingFile = 0; // the camera or the list of files is open; a screen drawn anew meanwhile would lose what he picks
document.addEventListener('pointerdown', () => ((fingerDown = 1), (choosingFile = 0), (lastTouch = Date.now())), true);
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => (fingerDown = 0), true);
document.addEventListener('click', (e) => e.target.type === 'file' && (choosingFile = 1), true);
for (const t of ['change', 'cancel']) document.addEventListener(t, () => (choosingFile = 0), true);

// ---- on the screen

// Changes from elsewhere never come in under his fingers: not while he types, drags, talks or has a menu open
const isBusy = () =>
  fingerDown ||
  choosingFile ||
  recogniser ||
  sheet.open ||
  $('full').open ||
  ['rests', 'marks', 'join'].includes(state.v) ||
  !!document.activeElement?.matches('input,textarea');
const quietMoment = async () => {
  while (isBusy()) await new Promise((ok) => setTimeout(ok, 300));
};
function redraw() {
  if (!isBusy()) render();
}
const shownNews = () => {
  shownScreen === state.v && render();
};
const newsHtml = () =>
  state.news
    ? `<div class="news" role="status"><p>${esc(state.news)}</p>${actionButton('newsread', '', 'OK', 'quiet')}</div>`
    : '';
const agoText = (ms) => {
  const min = Math.floor((Date.now() - ms) / 6e4);
  return min < 1 ? tr('just now') : min < 60 ? tr`${min} min ago` : tr`on ${dayText(dayOf(new Date(ms)))}`;
};
const syncStatus = () => {
  const { last, trouble, stop, guest } = state.sync,
    n = waitingChanges(),
    waiting = n && trN(n, 'One change is waiting to be sent.', '{0} changes are waiting to be sent.'),
    all = (...lines) => lines.filter(Boolean).join(' ');
  if (stop === 'signin')
    return all(tr('You were signed out. Sign in again to go on syncing.'), waiting, receiptStatus());
  if (stop === 'gone')
    return tr('This account was deleted. What you see here is only on this device now, until you sign out.');
  if (stop === 'leaving')
    return tr(
      'Your account is only partly deleted. Open “Delete my account” again to finish. Nothing syncs until then.',
    );
  if (stop === 'list')
    return all(
      tr('This stock belongs to another account now.'),
      n &&
        trN(n, 'One change made on this device couldn’t be sent.', '{0} changes made on this device couldn’t be sent.'),
      n && tr('If you need them, save a backup before you go on.'),
    );
  if (trouble === 'offline' && guest)
    return all(
      tr('No connection right now.'),
      last ? tr`You see the stock as it was ${agoText(last)}.` : tr('You see the stock as it was.'),
    );
  if (trouble === 'offline')
    return all(tr('No connection right now. Everything works, and it catches up by itself.'), waiting, receiptStatus());
  if (trouble === 'busy') return all(tr('The free amount for today is used up. It goes on tomorrow.'), waiting);
  if (syncIsStuck())
    return all(tr('Syncing isn’t working at the moment. Nothing is lost, and it keeps trying.'), waiting);
  if (trouble) return all(tr('That didn’t work. It tries again by itself.'), waiting);
  return last
    ? all(
        tr`Up to date, checked ${agoText(last)}.`,
        photosToGet().length && tr('Pictures are still coming.'),
        receiptStatus(),
      )
    : tr('Getting everything…');
};
// It syncs by itself, so there is nothing to tap. Only when it went wrong several times in a row, and neither the signal
// nor the free amount is the reason, there is a button
const syncIsStuck = ({ trouble, fails, stop } = state.sync) =>
  !stop && fails > 2 && !!trouble && !['offline', 'busy'].includes(trouble);
const tryAgainRow = () => (syncIsStuck() ? setRow('b-synctry-', 'synctry', '', tr('Try again')) : '');
function showSyncStatus() {
  if (!$('syncstate')) return;
  if (!!$('b-synctry-') !== syncIsStuck()) redraw();
  $('syncstate').textContent = syncStatus();
}
const signInForm = () =>
  `<form id="signin"><label class="lab">${tr('Email')}<input type="email" id="mail" autocomplete="username" autocapitalize="none" required value="${esc(state.sync?.email || '')}"${state.sync ? ' readonly' : ''}></label><label class="lab">${tr('Password')}<input type="password" id="pass" autocomplete="current-password" required></label><p class="err" id="signinerr" role="alert" hidden></p><button class="main" id="signinnow">${tr('Sign in')}</button></form>${actionButton('forgot', '', tr('Forgot your password?'), 'link')}`;
Object.assign(screens, {
  sync() {
    const s = state.sync;
    if (isGuest()) return guestAccount();
    const guestOf = guestRows();
    return {
      h: !s
        ? `<h1 class="vh">${tr('Sign in')}</h1><p>${tr('Your stock, projects and receipts belong to your account. Sign in with the same email on your phone and computer, and you have them on both.')}</p>${signInForm()}${guestOf && setCard(guestOf, tr('Where you are a guest'))}${visitorBackup()}${privacyLink()}`
        : `<div class="account">${icon('user')}<div><h1>${esc(s.name)}</h1><p>${esc(s.email)}</p></div></div><p id="syncstate" role="status">${syncStatus()}</p>${s.stop === 'signin' ? signInForm() : ''}<p class="soft">${tr('Stock, projects, pictures, the shopping list, the maintenance checklist and receipts are the same on all your devices.')}</p>${setCard(
            (s.stop === 'signin'
              ? ''
              : s.stop === 'list'
                ? setRow('b-movenow-', 'movenow', '', tr('Go to my own stock'))
                : tryAgainRow()) + setRow('b-signout-', 'signout', '', tr('Sign out')),
          )}${s.stop ? '' : setCard(setRow('b-guests-', 'guests', '', tr('Guests'), { small: tr('Let somebody look at your stock'), end: icon('more') }) + (s.may ? setRow('b-ownstocks-', 'ownstocks', '', tr('Invite a person'), { small: tr('They get a stock of their own'), end: icon('more') }) : ''))}${guestOf && setCard(guestOf, tr('Where you are a guest'))}${leaveRow()}`,
    };
  },
  // what is on this device and not in the account yet
  join() {
    return {
      h: `<div><h1>${tr('What should happen to the things on this device?')}</h1><ul class="plain">${ownThings()
        .map((x) => `<li>${upperFirst(x)}</li>`)
        .join(
          '',
        )}</ul><p class="soft">${tr('A number that is already taken in your account will change.')}</p></div><div class="big">${actionButton('joinwith', 'add', `<span>${tr('Add them to my account')}</span>`)}${actionButton('joinwith', '', `<span>${tr('Leave them out')}<small>${tr('They come back when you sign out')}</small></span>`)}</div>`,
      nobar: 1,
    };
  },
});

// ---- signing in and out

const BEFORE = STORAGE_KEY + '-before-sync'; // what this device had of its own, for when he signs out
const OWN_LISTS = [...SHARED_LISTS, 'days', 'saved', 'lastLoc', 'lastNo', 'given', 'ownNo', 'smp', 'work'];
let joining = null;
// pictures of what comes back when he signs out; they must not be cleared away meanwhile
const picturesBefore = () => {
  try {
    const { stock, supplies, projects } = JSON.parse(localStorage.getItem(BEFORE));
    return [...stock.flatMap((p) => p.photos), ...supplies.flatMap((s) => s.pics), ...projects.map((pr) => pr.pic)];
  } catch {
    return [];
  }
};
// Old ids like 1, 2, 3 are on every device. Here everything gets one of its own, and what refers to it follows.
function freshIds() {
  const pieces = new Map(),
    projects = new Map(),
    renew = (list, seen) => {
      for (const x of list) {
        const id = newId();
        seen?.set(x.id, id);
        x.id = id;
      }
    };
  renew(state.stock, pieces);
  renew(state.projects, projects);
  renew(state.supplies);
  renew(state.extras);
  for (const pr of state.projects) {
    pr.plan = pr.plan.filter((s) => pieces.has(s.p)).map((s) => ({ ...s, p: pieces.get(s.p) }));
    pr.skip = pr.skip.map((id) => pieces.get(id)).filter(Boolean);
  }
  for (const u of state.uses) if (u.pr) u.pr = projects.get(u.pr);
  state.work = projects.get(state.work) || 0;
}
const forgetScreens = () => {
  Object.assign(state, freshNavigation(), { np: null, part: null, sup: null, bought: null, rests: null, marks: null });
  Object.assign(state, { pr: 0, shopOf: [], flow: '' });
};
const isEmptyStock = async (ws, token) =>
  !(await readChanges({ ws, at: '' }, token)).docs.some((x) => x.v !== null && x.key[0] !== 'c');
async function signIn(email, password) {
  const who = await signInWith(email, password);
  if (state.sync) {
    // signed in again after the server had signed him out
    Object.assign(state.sync, { refresh: who.refresh, stop: '', trouble: '' });
    render();
    return syncNow();
  }
  const [place] = await workspacesOf(who.uid, idToken),
    guestOf = await placesAsGuest(who.uid, idToken);
  if (!place && guestOf.length) return openGuestView(guestOf.at(-1), who); // no stock of their own
  if (!place) throw new SyncError('list');
  joining = { who: { ...who, ...place, guestOf }, empty: await isEmptyStock(place.ws, idToken) };
  // Always his decision, also when there is nothing in the account yet: what is here may come from somebody else's
  if (ownThings().length) go('join', 1);
  else await joinNow(joining.empty);
}
const freshSync = (who) => ({
  ...{ ...who, form: 2, base: {}, sent: [], at: '', sure: 0, blocks: {}, last: 0, trouble: '', stop: '' },
  ...{ names: {}, up: {}, unused: {} },
});
// makes room for what comes from the server. Where there is nothing yet, it begins like a new phone
function emptyLists(empty) {
  for (const k of [...SHARED_LISTS, 'days', 'saved']) state[k] = [];
  if (empty) Object.assign(state, { mats: startMaterials(), locs: startLocations(), tasks: starterTasks() });
  state.work = 0;
  state.given = {};
}
// One account, one stock. When this account was given another one, the device goes over to it by itself: what it holds is a copy of
// something that belongs to somebody else now, and none of it may end up in the new stock. The exception is a change that never got
// through. Then it stops and says so, see syncStatus(), and goes over when he says so.
async function moveToOwn(who, anyway) {
  let place, empty;
  try {
    place = (await workspacesOf(who.uid)).find((x) => x.ws !== who.ws);
    empty = place && (await isEmptyStock(place.ws));
  } catch {
    return false;
  }
  if (state.sync !== who || !place || (!anyway && waitingChanges())) return false;
  await quietMoment();
  if (state.sync !== who) return false;
  if (whatWasHere('moved') === null) localStorage.removeItem(BEFORE);
  emptyLists(empty);
  forgetDay();
  forgetScreens();
  state.undo = null;
  const { uid, email, refresh } = who;
  // the receipts go along: they belong to the account, whichever stock it has
  state.sync = freshSync({ uid, email, refresh, rc: who.rc, ...place });
  state.news = tr(
    'Your account has a stock of its own now. What you saw here before is still there, in the other account.',
  );
  state.v = 'home';
  state.hist = [];
  render();
  planSync(0);
  return true;
}
async function joinNow(add) {
  const { who, empty } = joining;
  joining = null;
  try {
    localStorage.setItem(
      BEFORE,
      JSON.stringify({ ...Object.fromEntries(OWN_LISTS.map((k) => [k, state[k]])), added: add ? 1 : 0 }),
    );
  } catch {
    return showError(tr('This device has no room left for syncing.'));
  }
  if (add) {
    // the ready-made tasks are there already, or somebody has removed them
    if (!empty) state.tasks = state.tasks.filter((x) => !STARTER_TASKS[x.id] || x.last);
    freshIds();
  } else {
    emptyLists(empty);
  }
  forgetDay();
  forgetScreens();
  state.sync = freshSync(who);
  state.v = 'sync';
  state.hist = ['home'];
  receiptsBack();
  render();
  await syncNow();
  if (state.v === 'sync') render();
}
// What this device had before comes back when he signs out, except when it went into the account: then it is there, and a second
// copy would go in twice the next time he signs in. Up to 0.79 that was not noted down, but things keep the moment they were added.
function wasAdded(old) {
  if (old.added !== undefined) return !!old.added;
  const same = (k, name) =>
    old[k]?.some((x) => x.on > 1e12 && state[k].some((y) => y.on === x.on && y[name] === x[name]));
  return same('stock', 'm') || same('supplies', 'name') || same('uses', 'm');
}
const whatWasHere = (why = state.sync.stop) => {
  let old = null;
  try {
    old = JSON.parse(localStorage.getItem(BEFORE));
  } catch {}
  const { last } = state.sync;
  // never sent, or the account no longer opens that stock: the copy here is all he has
  return old && last && why !== 'list' && wasAdded(old) ? null : old;
};
const waitingChanges = () => changedItems().length + photosToSend().length;
// sends what is waiting; true when all of it is on the server
async function sendTheRest() {
  const who = state.sync,
    since = Date.now();
  for (let i = 0; i < 3; i++) {
    await syncNow();
    if (state.sync !== who || who.trouble) return false;
    movePhotos();
    while (movingPhotos && photosToSend().length) await new Promise((ok) => setTimeout(ok, 200));
    if (state.sync !== who) return false;
    if (who.last >= since && !waitingChanges()) return sendReceipts();
  }
  return false;
}
function signOut() {
  forgetGuestViews(state.sync.uid);
  const old = whatWasHere();
  receiptsLeave();
  const fresh = freshState();
  for (const k of OWN_LISTS)
    if (k !== 'tasks') state[k] = old ? old[k] : fresh[k];
    else if (!old || old.tasks) state.tasks = old?.tasks || starterTasks(); // up to 0.52 they were not shared, so they stay
  state.days ??= [];
  state.saved ??= [];
  removeSamples(); // it may be from before 0.79
  forgetDay();
  delete state.sync;
  delete state.local;
  noteLocal();
  idToken = '';
  forgetScreens();
  state.v = 'home';
  render();
  localStorage.removeItem(BEFORE);
}
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'signin') return;
  e.preventDefault();
  const button = $('signinnow'),
    say = (t) => {
      const p = $('signinerr');
      if (!p) return;
      p.textContent = t;
      p.hidden = !t;
      button.disabled = false;
      button.textContent = tr('Sign in');
    };
  say('');
  button.disabled = true;
  button.textContent = tr('Signing in…');
  try {
    const mail = $('mail').value.trim(),
      pass = $('pass').value;
    document.activeElement?.blur();
    await signIn(mail, pass);
  } catch (e) {
    if (!e.why) console.error(e);
    say(e.why === 'list' ? tr('This sign-in is right, but there is no stock for it yet.') : signInTrouble(e));
  }
});
Object.assign(actions, {
  newsread() {
    state.news = '';
    render();
  },
  synctry() {
    $('syncstate').textContent = tr('Checking…');
    syncNow();
  },
  async movenow() {
    if (await moveToOwn(state.sync, 1)) return;
    $('syncstate').textContent = tr('There is no other stock for this account yet, or no connection.');
  },
  joinwith(d) {
    joinNow(!!d.v);
  },
  signout() {
    if (state.sync.stop) return askToSignOutAnyway();
    const back = whatWasHere();
    openSheet(
      tr('Sign out'),
      `<div class="ask"><p>${[back?.stock?.length ? tr('Your stock leaves this device and what it had before is back.') : tr('Your stock leaves this device.'), receiptsOnSigningOut(), tr('What was changed here is sent first.')].filter(Boolean).join(' ')}</p>${actionButton('signoutnow', '', tr('Sign out'), 'main')}${actionButton('shutsheet', '', tr('Stay signed in'), 'link')}</div>`,
    );
  },
  async signoutnow() {
    leaveSheet();
    const who = state.sync;
    $('syncstate').textContent = tr('Sending the last changes…');
    const sent = await sendTheRest();
    if (state.sync !== who || state.v !== 'sync') return; // he has gone on to something else
    if (sent) return signOut();
    if (who.trouble !== 'offline') return askToSignOutAnyway();
    state.news = tr(
      'No connection, so you are still signed in. Your stock would be gone from this device, and signing in again needs a connection.',
    );
    render();
  },
  signoutanyway() {
    leaveSheet();
    signOut();
  },
});
// the server refuses to take anything from here, so waiting for it would never end
function askToSignOutAnyway() {
  const n = waitingChanges();
  openSheet(
    tr('Sign out'),
    `<div class="ask"><p>${[n && trN(n, 'One change couldn’t be sent and would be lost.', '{0} changes couldn’t be sent and would be lost.'), receiptsUnsent(), tr('The stock leaves this device.'), receiptsOnSigningOut()].filter(Boolean).join(' ')}</p>${actionButton('signoutanyway', '', tr('Sign out anyway'), 'main')}${actionButton('shutsheet', '', tr('Stay signed in'), 'link')}</div>`,
  );
}
