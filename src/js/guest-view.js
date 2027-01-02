// What a guest sees: the same app on the reduced copy of somebody else's stock, see guests.js. It lives in a place of its own on the
// device (SLOT in state.js), so whoever has a stock too keeps both apart: nothing of one can end up in the other. Going from one to the
// other loads the page again.
//
// The rules on the server let a guest change nothing. In here that shows as buttons that aren't there: everything drawn goes through
// onlyForGuests(), which takes away what is not on the list below. So a new button is hidden from guests until it is put there.

const GUEST_SCREENS = [
  ...[
    'home',
    'stock',
    'piece',
    'results',
    'supplies',
    'supply',
    'fan',
    'settings',
    'sizereference',
    'language',
    'leave',
    'privacy',
    'sync',
    'news',
  ],
  ...['s_mat', 's_thick', 's_state', 's_long', 's_wide', 'u_filter', 'f_mat', 'f_thick', 'f_len', 'f_wid', 'f_qty'],
];
const GUEST_ACTIONS = new Set([
  ...[
    'home',
    'searchdone',
    'back',
    'open',
    'opensupply',
    'pickkind',
    'opts',
    'shutsheet',
    'shut',
    'look',
    'nextpic',
    'changes',
  ],
  ...[
    'tick',
    'unpick',
    'skip',
    'spick',
    'ssize',
    'sany',
    'filterSize',
    'sall',
    'menu',
    'countinfo',
    'showall',
    'by',
    'flip',
    'search',
  ],
  ...[
    'endsearch',
    'bump',
    'jump',
    'swap',
    'next',
    'ask',
    'mic',
    'typed',
    'showcolour',
    'barecolour',
    'nextcolour',
    'fanview',
    'fangroup',
    'fancolour',
    'colourstock',
    'flat',
    'deck',
    'decktap',
    'fullflat',
    'enlarge',
    'realsize',
    'checksize',
    'cardedge',
    'cardfits',
    'real',
    'ref',
    'speak',
  ],
  ...['newsread', 'synctry', 'askfor', 'leaveguest', 'stopguest'],
]);
const GUEST_STARTS = ['find', 'stock', 'supplies', 'fan'];
const guestMay = ({ a, v, k = '' }) =>
  a === 'start'
    ? GUEST_STARTS.includes(v)
    : ['page', 'pickopt'].includes(a)
      ? GUEST_SCREENS.includes(v)
      : a === 'step'
        ? !k.startsWith('supply-') // counting somebody else's screws
        : GUEST_ACTIONS.has(a);
function onlyForGuests(...places) {
  if (!isGuest()) return;
  for (const place of places)
    for (const b of place.querySelectorAll('[data-a]')) if (!guestMay(b.dataset)) (b.closest('li:has(> :only-child)') || b).remove(); // prettier-ignore
}

// ---- what comes from the server

// Somebody else wrote this, so only what the app knows is taken, with the right types
function readWindowPiece(x) {
  const size = (n) => Math.min(20000, toNumber(n)),
    text = (t, most) => String(t ?? '').slice(0, most),
    p = {
      id: toNumber(x.id),
      no: /^[A-Z]{1,3}\d{1,6}$/.test(x.no) ? x.no : '',
      ...(readEnds(x.gone).length && { gone: readEnds(x.gone) }),
      m: text(x.m, 80),
      t: size(x.t),
      l: size(x.l),
      w: size(x.w),
      g: x.g ? 1 : 0,
      q: pieceCount(x.q),
      re: x.re ? 1 : 0,
      loc: '',
      note: '',
      photos: (Array.isArray(x.photos) ? x.photos : []).filter(isName).slice(0, MAXPICS),
    };
  if (Array.isArray(x.held))
    p.held = Array.from({ length: p.q }, (_, i) =>
      x.held[i] === 1 ? 1 : (Array.isArray(x.held[i]) ? x.held[i] : []).slice(0, 200).map((c) => [0, 1, 2, 3].map((k) => size(c?.[k]))),
    ); // prettier-ignore
  return p.id && p.m && p.t && p.l && p.w ? p : null;
}
function readWindowSupply(x) {
  const pics = (Array.isArray(x.pics) ? x.pics : []).filter(isName),
    [s] = readSupplies([x], Object.fromEntries(pics.map((k) => [k, 1])), []);
  return s && toNumber(x.id) ? { ...s, id: toNumber(x.id) } : null;
}
function takeWindow(changes) {
  for (const [key, , item] of changes)
    if (key[0] === 's') putItem(state, key, item && readWindowPiece(item));
    else if (key[0] === 'u') putItem(state, key, item && readWindowSupply(item));
  inOrder(state);
  state.mats = unique(state.stock.map((p) => p.m))
    .sort((a, b) => a.localeCompare(b))
    .map((n) => ({ n, t: sortedUnique(state.stock.filter((p) => p.m === n).map((p) => p.t)), full: [] }));
  try {
    state.sync.name = String(JSON.parse(state.sync.base[ABOUT_KEY].v).name).slice(0, 60) || state.sync.name;
  } catch {}
}
// what is reserved on somebody else's piece, in the shape sheetsOf() gives; for whom is not known here
const SOMEBODY = { id: 0, name: '', let: '', parts: [], plan: [] };
const sheetsHeld = (p) =>
  p.held.map((x) => ({
    on:
      x === 1
        ? [{ pr: SOMEBODY, s: { whole: 1, cuts: [] }, cuts: [] }]
        : x.length
          ? [{ pr: SOMEBODY, s: { cuts: x }, cuts: x }]
          : [],
  }));

const plannedByOthers = (p) => {
  const n = p?.held ? p.held.filter((x) => x === 1 || x.length).length : 0;
  return n ? [{ pr: SOMEBODY, n }] : [];
};

// ---- going there and back

const LOOKING_KEY = STORAGE_KEY + '-looking',
  guestSlot = (ws) => `${STORAGE_KEY}-guest-${ws}`;
const readSlot = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};
// the stocks this device has looked at already: [{ ws, name, uid }]
const slotsHere = () =>
  Object.keys(localStorage)
    .filter((k) => k.startsWith(guestSlot('')))
    .map((k) => readSlot(k)?.sync)
    .filter(Boolean)
    .map(({ ws, name, uid }) => ({ ws, name, uid }));
// together with those that another device of the same person knows
const guestPlaces = () => {
  const all = [...slotsHere(), ...(state.sync?.guestOf || [])];
  return all.filter((x, i) => all.findIndex((y) => y.ws === x.ws) === i);
};
const loadAgain = () => {
  stopSaving = 1; // the page that goes away writes nothing more
  location.reload();
};
function openGuestView({ ws, name }, who) {
  const key = guestSlot(ws),
    old = readSlot(key),
    { uid, email, refresh } = who || old.sync,
    same = old?.sync?.uid === uid && !old.sync.stop;
  localStorage.setItem(
    key,
    JSON.stringify(
      same
        ? { ...old, v: 'home', hist: [], sync: { ...old.sync, refresh } }
        : { ...freshState(), mats: [], locs: [''], lastLoc: '', sync: { ...freshSync({ uid, email, refresh, ws, name }), guest: 1 } }, // prettier-ignore
    ),
  );
  Object.assign(state, { v: 'home', hist: [] }); // whoever comes back begins there
  save();
  localStorage.setItem(LOOKING_KEY, ws);
  loadAgain();
}
function leaveGuestView() {
  localStorage.removeItem(LOOKING_KEY);
  loadAgain();
}
// the copy leaves this device; what is said about it then stands on the other side
function forgetGuestView(ws, news) {
  const key = guestSlot(ws);
  if (LOOKING === ws) photoDb?.close();
  localStorage.removeItem(key);
  indexedDB.deleteDatabase(key);
  if (news) localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...(readSlot(STORAGE_KEY) || freshState()), news }));
  if (LOOKING === ws) leaveGuestView();
}
// signing out of an account takes along what it was a guest of
const forgetGuestViews = (uid) => {
  for (const x of slotsHere()) if (x.uid === uid) forgetGuestView(x.ws);
};
// where this person is a guest, from the server; the names are in what each lets guests see
async function placesAsGuest(uid, token) {
  let list = [];
  try {
    const d = await database(`/people/${uid}`, null, token);
    list = (d.fields?.guestOf?.arrayValue?.values || []).map((x) => x.stringValue);
  } catch (e) {
    if (!['again', 'list'].includes(e.why)) throw e; // none, or the server doesn't know guests yet
  }
  const found = await Promise.all(
    list.map(async (ws) => {
      try {
        if (!(await isGuestAt(ws, uid, token))) return null;
        const d = await database(`/workspaces/${ws}/window/${encodeURIComponent(ABOUT_KEY)}`, null, token).catch(() => 0); // prettier-ignore
        return { ws, name: d ? JSON.parse(d.fields.v.stringValue).name : 'Workshop' };
      } catch {
        return null;
      }
    }),
  );
  return found.filter(Boolean);
}
async function refreshPlaces() {
  const who = state.sync;
  try {
    const [list, places] = await Promise.all([placesAsGuest(who.uid), workspacesOf(who.uid)]),
      may = places.find((x) => x.ws === who.ws)?.may || 0;
    if (state.sync !== who || (canon(list) === canon(who.guestOf || []) && may === (who.may || 0))) return;
    Object.assign(who, { guestOf: list, may });
    save();
    if (state.v === 'sync') redraw();
  } catch {} // the next time the page is opened
}

// ---- on the screen

const guestHome = () => {
  const { name, trouble, last } = state.sync;
  return {
    h: `<div class="brand"><h1>${LOGO}</h1><p id="guestof"><b>${esc(name)}</b><small>${!last ? tr('Getting the stock…') : trouble === 'offline' ? tr`No connection, as it was ${agoText(last)}` : tr('You are looking as a guest')}</small></p></div><div class="big">${wheelHtml()}${pagesHtml()}</div>`,
  };
};
const guestAccount = () => {
  const s = state.sync,
    own = readSlot(STORAGE_KEY),
    back = own?.sync || own?.local;
  return {
    h: `<div class="account">${icon('user')}<div><h1>${esc(s.name)}</h1><p>${tr`You are a guest here, as ${esc(s.email)}`}</p></div></div><p id="syncstate" role="status">${syncStatus()}</p><p class="soft">${tr('You can look at this stock and search it. Changing it is up to its owner.')}</p>${setCard(
      tryAgainRow() +
        (back
          ? setRow(
              'b-leaveguest-',
              'leaveguest',
              '',
              own.sync ? tr('Back to my own stock') : tr('Back to what is on this device'),
            )
          : '') + // prettier-ignore
        (own?.sync ? '' : setRow('b-stopguest-', 'stopguest', '', tr('Sign out'))),
    )}${own?.sync ? '' : leaveRow()}`,
  };
};
// in the account page and on the page for new visitors
const guestRows = () =>
  guestPlaces()
    .map((x) => setRow('look-' + x.ws, 'lookat', x.ws, esc(x.name), { end: icon('more') }))
    .join('');
Object.assign(actions, {
  lookat({ v }) {
    const x = guestPlaces().find((x) => x.ws === v),
      { uid, email, refresh } = state.sync || {};
    openGuestView(x, x.uid && x.uid !== uid ? null : uid ? { uid, email, refresh } : null);
  },
  leaveguest: () => leaveGuestView(),
  stopguest: () => forgetGuestView(LOOKING),
  // no message goes out by itself: the guest sends it, to whom and how is up to them
  askfor() {
    const p = pieceById(state.id),
      n = neededSize(),
      free = freeCount(p) || p.q;
    passOn(
      [
        `${p.q > 1 ? tr('Is one of these pieces still free?') : tr('Is this piece still free?')} ${p.no ? shortLabel(p) + ': ' : ''}${mmText(p.t)} ${nameShown(p.m)}, ${sizeText(p)}`,
        state.cut && n[1] && tr`I need ${state.cut} × ${n[0]} × ${n[1]} mm.`,
        pieceLink(p, free),
      ]
        .filter(Boolean)
        .join('\n'),
    );
  },
});
