// Guests: people who may look at somebody's stock and change nothing. This is the owner's side and the way in; what a guest sees and may
// tap is in guest-view.js. Who may read what is decided by firestore.rules, never in here.
//
//   A guest never gets at the stock itself: `shared` on the server also holds projects, clients and notes. So as soon as the first
//   invitation goes out (c:guests), the owner's devices keep a reduced copy up to date, `window`, and guests read that. What goes
//   into it is listed in windowItems(): whatever is not named there stays private, new fields too.
//
//   On the server, below the workspace:
//     window/<key>    s:<id> piece, u:<id> supply, c:about = the name of the workshop; as in `shared`
//     invites/<code>  until, by = who used it. The code is only in the link. One person, one week
//     guests/<uid>    name, email, code
//   and people/<uid>  guestOf = the workspaces somebody was invited to, so the next device finds them

const GUESTS_KEY = 'c:guests',
  ABOUT_KEY = 'c:about',
  INVITE_DAYS = 7;

// ---- the reduced copy

const only = (x, fields) => Object.fromEntries(fields.filter((k) => x[k]).map((k) => [k, x[k]]));
// what is reserved on each sheet, without saying what for: 1 = all of it, or the places [x, y, length, width]
const heldOn = (p) => {
  const held = sheetsOf(p).map((k) => (isWhole(k) ? 1 : takenOn(k).map((c) => c.slice(0, 4))));
  return held.some((x) => x === 1 || x.length) ? held : null;
};
function windowItems() {
  const out = new Map([[ABOUT_KEY, canon({ name: state.sync.name })]]),
    put = (key, x) => out.set(key, canon(withPictures(x, sharedName)));
  for (const p of state.stock) {
    const held = heldOn(p);
    put('s:' + p.id, { ...only(p, ['id', 'no', 'm', 't', 'l', 'w', 'g', 'q', 're', 'gone']), photos: p.photos, ...(held && { held }) }); // prettier-ignore
  }
  for (const s of state.supplies)
    put('u:' + s.id, {
      ...only(s, [
        'id',
        'k',
        'name',
        'q',
        'o',
        'ml',
        'len',
        'd',
        'type',
        'sheen',
        'base',
        'ral',
        'tone',
        'col',
        'kind',
        'head',
        'drive',
        'per',
        'pitch',
      ]),
      pics: s.pics,
    });
  return out;
}
// After each round, when everything here is on the server. All devices of the owner work out the same copy, so before writing one looks
// what is there already. If two do write at once, the one with the older stock puts it right with its next round.
async function showToGuests() {
  const who = state.sync;
  if (!who?.base[GUESTS_KEY]) return;
  const win = (who.win ??= { at: '', v: {} }),
    now = windowItems(),
    changed = () => [
      ...[...now].filter(([k, v]) => win.v[k] !== v),
      ...Object.keys(win.v).filter((k) => win.v[k] !== null && !now.has(k)).map((k) => [k, null]), // prettier-ignore
    ];
  if (!changed().length) return;
  const { docs } = await readChanges({ ws: who.ws, at: win.at, from: 'window' });
  if (state.sync !== who) return;
  for (const { key, v, at } of docs) {
    win.v[key] = v;
    win.at = at;
  }
  for (let items; (items = changed().slice(0, MOST_WRITES)).length;) {
    await database(':commit', {
      writes: items.map(([key, v]) => ({
        update: {
          name: `${DOCS()}/workspaces/${who.ws}/window/${encodeURIComponent(key)}`,
          fields: {
            v: { stringValue: v ?? '' },
            gone: { booleanValue: v === null },
            ops: { arrayValue: {} },
            by: { stringValue: who.uid },
          },
        },
        updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
      })),
    });
    if (state.sync !== who) return;
    for (const [k, v] of items) win.v[k] = v;
  }
  save();
}

// ---- inviting

const newCode = () =>
  [...crypto.getRandomValues(new Uint8Array(15))].map((x) => x.toString(16).padStart(2, '0')).join('');
const inAWeek = () => new Date(Date.now() + INVITE_DAYS * 864e5).toISOString();
let team = null; // while the page is open: { guests, invites } or { trouble }
const fieldsOf = (d) =>
  Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, v.stringValue ?? v.timestampValue ?? null]));
const listAt = async (path) =>
  ((await database(`/workspaces/${state.sync.ws}/${path}?pageSize=300`)).documents || []).map((d) => ({
    id: d.name.split('/').pop(),
    ...fieldsOf(d),
  }));
const eraseAt = (...paths) =>
  database(':commit', { writes: paths.map((x) => ({ delete: `${DOCS()}/workspaces/${state.sync.ws}/${x}` })) });
const guestTrouble = (e, off = tr('Guests are not switched on yet.')) => {
  if (!e.why) console.error(e);
  return e.why === 'offline'
    ? tr('No connection. This needs one.')
    : e.why === 'list'
      ? off
      : e.why === 'busy'
        ? tr('The free amount for today is used up. It goes on tomorrow.')
        : tr('That didn’t work. Try again in a moment.');
};
async function loadTeam() {
  try {
    const [guests, invites] = await Promise.all([listAt('guests'), listAt('invites')]),
      over = invites.filter((x) => !x.by && Date.parse(x.until) < Date.now());
    team = { guests, invites: invites.filter((x) => !x.by && !over.includes(x)) };
    if (over.length) eraseAt(...over.map((x) => 'invites/' + x.id)).catch(() => {});
  } catch (e) {
    team = { trouble: guestTrouble(e) };
  }
  if (state.v === 'guests') redraw();
}
const inviteLink = (code) =>
  `${location.origin}${location.pathname}#invite=${state.sync.ws}.${code}.${encodeURIComponent(state.sync.name)}`;
const untilText = (at) => dayText(dayOf(new Date(at))).replace(/ \d+$/, '');
// The phone's share menu, or the text is copied. Straight after a tap, or phones refuse
async function passOn(text) {
  if (touchScreen.matches && navigator.share)
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  if (await copyText(text))
    openSheet(tr('Copied'), `<p class="about"><b>${tr('Copied')}</b> ${tr('Paste it into a message.')}</p>`);
}
function openInvite({ id, until }) {
  openSheet(
    tr('Invitation'),
    `<div class="ask"><p>${tr`Send this link to one person. It works once, until ${untilText(until)}.`}</p>${actionButton('sendinvite', id, icon('share') + `<span>${tr('Send the link')}</span>`, 'main withicon')}${actionButton('dropinvite', id, tr('Withdraw it'), 'link')}</div>`,
  );
}
const nameList = (rows, title) => (rows ? setCard(rows, title) : '');
Object.assign(screens, {
  guests() {
    const { guests = [], invites = [], trouble } = team || {};
    return {
      h: `<h1 class="vh">${tr('Guests')}</h1><p>${tr('Guests can look at your stock and change nothing. Each one gets a link from you and signs in with an account of their own.')}</p>${
        !team ? `<p role="status">${tr('Loading…')}</p>` : trouble ? `<p class="err" role="alert">${trouble}</p>` : ''
      }${nameList(
        guests
          .map((x) =>
            setRow('guest-' + x.id, 'guest', x.id, esc(x.name || tr('Guest')), {
              small: esc(x.email || ''),
              end: icon('more'),
            }),
          ) // prettier-ignore
          .join(''),
        tr('Your guests'),
      )}${nameList(
        invites
          .map((x) =>
            setRow('invite-' + x.id, 'openinvite', x.id, tr('Invitation not used yet'), {
              small: tr`Works until ${untilText(x.until)}`,
              end: icon('more'),
            }),
          ) // prettier-ignore
          .join(''),
        tr('Invitations'),
      )}<section class="field"><h2>${tr('What guests see')}</h2><ul class="plain"><li>${tr('Wood, hardware and paint, with sizes, numbers and pictures')}</li><li>${tr('How much of it is free')}</li></ul><h2>${tr('What they don’t see')}</h2><ul class="plain"><li>${tr('Projects, clients, notes and receipts')}</li><li>${tr('Where things are stored, prices and your shopping list')}</li></ul></section>`,
      b: team && !trouble ? actionButton('invite', '', tr('Invite a guest'), 'main') : '',
    };
  },
});
Object.assign(actions, {
  guests() {
    team = null;
    go('guests');
    loadTeam();
  },
  async invite() {
    const b = $('b-invite-'),
      who = state.sync;
    b.disabled = true;
    const id = newCode(),
      until = inAWeek();
    try {
      await database(':commit', {
        writes: [
          {
            update: {
              name: `${DOCS()}/workspaces/${who.ws}/invites/${id}`,
              fields: { until: { timestampValue: until }, by: { nullValue: null }, from: { stringValue: who.uid } },
            },
            updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
          },
        ],
      });
    } catch (e) {
      b.disabled = false;
      return showError(guestTrouble(e));
    }
    if (state.sync !== who) return;
    // from now on the devices keep the reduced copy
    who.base[GUESTS_KEY] ??= { v: canon({ on: 1 }), t: '', o: [] };
    planSync(0);
    team?.invites?.push({ id, until });
    state.err = '';
    render();
    openInvite({ id, until });
  },
  openinvite({ v }) {
    const x = team?.invites?.find((x) => x.id === v);
    if (x) openInvite(x);
  },
  sendinvite({ v }) {
    const { until } = team.invites.find((x) => x.id === v);
    leaveOverlays();
    passOn(tr`Have a look at my stock. This link works once, until ${untilText(until)}:\n${inviteLink(v)}`);
  },
  async dropinvite({ v }) {
    leaveSheet();
    await eraseAt('invites/' + v).catch((e) => showError(guestTrouble(e)));
    loadTeam();
  },
  guest({ v }) {
    const x = team?.guests?.find((x) => x.id === v);
    if (!x) return;
    openSheet(
      tr('Guest'),
      `<div class="ask"><p>${tr`${esc(x.name)} can look at your stock.`}</p>${actionButton('dropguest', v, tr('Remove this guest'), 'main')}${actionButton('shutsheet', '', tr('Cancel'), 'link')}</div>`,
    );
  },
  async dropguest({ v }) {
    leaveSheet();
    const x = team.guests.find((x) => x.id === v);
    await eraseAt('guests/' + v, ...(x.code ? ['invites/' + x.code] : [])).catch((e) => showError(guestTrouble(e)));
    loadTeam();
  },
});

// ---- being invited

const INVITE_KEY = STORAGE_KEY + '-invite';
// own = for a stock of one's own (own-stock.js), or else to look at somebody's
const inviteHere = () => {
  try {
    const [, place, key, email] =
      /^stock=([\w-]{1,100})\.([0-9a-f]{30})\.(.{3,600})$/.exec(localStorage.getItem(INVITE_KEY)) || [];
    if (place) return { own: 1, ws: place, code: key, email: decodeURIComponent(email) };
    const [, ws, code, name] = /^([\w-]{1,100})\.([0-9a-f]{30})\.(.{0,200})$/.exec(localStorage.getItem(INVITE_KEY));
    return { ws, code, name: decodeURIComponent(name).slice(0, 60) || tr('Somebody') };
  } catch {
    return null;
  }
};
// the link is taken out of the address right away, so reloading doesn't start it all over. True when there was one
function takeInvite() {
  const [, text] = /^#(?:invite=(?=.)|(?=stock=.))(.+)$/.exec(location.hash) || [];
  if (!SYNC || !text) return false;
  history.replaceState(history.state, '', location.pathname + location.search);
  localStorage.setItem(INVITE_KEY, text);
  return !!inviteHere();
}
addEventListener('hashchange', () => {
  if (!state || !takeInvite()) return;
  if (LOOKING) return leaveGuestView();
  go('invited');
});
// what the server answers when somebody signs in or makes an account, in words
const signInTrouble = (e) =>
  e.why === 'offline'
    ? tr('No connection. Signing in needs one.')
    : /INVALID_EMAIL|MISSING_EMAIL/.test(e.message)
      ? tr('That is not an email address.')
      : /INVALID|EMAIL_NOT_FOUND|MISSING/.test(e.message)
        ? tr('That email and password don’t match.')
        : /TOO_MANY/.test(e.message)
          ? tr('Too many tries. Wait a few minutes.')
          : /DISABLED/.test(e.message)
            ? tr('This sign-in was switched off.')
            : /WEAK_PASSWORD/.test(e.message)
              ? tr('The password needs at least 6 characters.')
              : /OPERATION_NOT_ALLOWED|ADMIN_ONLY/.test(e.message)
                ? tr('New accounts are not switched on yet.')
                : tr('That didn’t work. Try again in a moment.');
async function newAccount(email, password) {
  try {
    return await signInWith(email, password, 'signUp');
  } catch (e) {
    if (!/EMAIL_EXISTS/.test(e.message)) throw e;
  }
  try {
    return await signInWith(email, password);
  } catch (e) {
    if (/INVALID/.test(e.message)) e.why = 'known';
    throw e;
  }
}
const isGuestAt = async (ws, uid, token) => {
  try {
    await database(`/workspaces/${ws}/guests/${uid}`, null, token);
    return true;
  } catch (e) {
    if (e.why === 'again') return false; // no such entry
    throw e;
  }
};
// in one go: the invitation is used up and the person is on the list, or neither
async function useInvite({ ws, code }, { uid, email }, name, token) {
  if (await isGuestAt(ws, uid, token)) return;
  await database(
    ':commit',
    {
      writes: [
        {
          update: {
            name: `${DOCS()}/workspaces/${ws}/guests/${uid}`,
            fields: { name: { stringValue: name }, email: { stringValue: email }, code: { stringValue: code } },
          },
          updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
        },
        {
          update: { name: `${DOCS()}/workspaces/${ws}/invites/${code}`, fields: { by: { stringValue: uid } } },
          updateMask: { fieldPaths: ['by'] },
        },
        {
          update: { name: `${DOCS()}/people/${uid}`, fields: {} },
          updateMask: { fieldPaths: [] },
          updateTransforms: [{ fieldPath: 'guestOf', appendMissingElements: { values: [{ stringValue: ws }] } }],
        },
      ],
    },
    token,
  );
}
Object.assign(screens, {
  invited() {
    if (inviteHere().own) return ownInvited();
    const { name } = inviteHere(),
      s = state.sync;
    return {
      h: `<div><h1>${tr`${esc(name)} lets you look at their stock`}</h1><p class="sub">${tr('You can search it and see what is free. You can’t change anything.')}</p></div><form id="invited">${formCard(
        accountRow(tr('Your name'), 'type="text" id="guestname" autocomplete="name" maxlength="60" required'),
        ...(s
          ? []
          : [
              accountRow(tr('Email'), 'type="email" id="mail" autocomplete="username" autocapitalize="none" required'),
              accountRow(tr('Password, at least 6 characters'), 'type="password" id="pass" autocomplete="new-password" minlength="6" required'), // prettier-ignore
            ]),
      )}${
        s ? '' : `<p class="soft">${tr('Already have an account? Enter its email and password.')}</p>`
      }<p class="err" id="signinerr" role="alert" hidden></p><button class="main" id="signinnow">${s ? tr('Look at the stock') : tr('Create my account')}</button></form><p class="soft">${s ? tr`You are signed in as ${esc(s.email)}. Your own stock stays as it is.` : ownThings().length ? tr('What is on this device stays as it is.') : ''} ${tr`${esc(name)} sees your name and email.`}</p>${privacyLink()}${actionButton('notnow', '', tr('Not now'), 'link')}${languageLink()}`,
    };
  },
});
async function acceptInvite() {
  const invite = inviteHere(),
    name = $('guestname').value.trim(),
    own = state.sync,
    who = own || (await newAccount($('mail').value.trim(), $('pass').value)),
    token = own ? await tokenNow() : idToken;
  if (own?.ws === invite.ws || (await workspacesOf(who.uid, token)).some((x) => x.ws === invite.ws))
    throw new SyncError('own');
  try {
    await useInvite(invite, who, name, token);
  } catch (e) {
    if (e.why === 'list' || e.why === 'again') e.why = 'used';
    throw e;
  }
  localStorage.removeItem(INVITE_KEY);
  openGuestView(invite, who);
}
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'invited') return;
  e.preventDefault();
  const button = $('signinnow'),
    text = button.textContent;
  button.disabled = true;
  button.textContent = tr('One moment…');
  $('signinerr').hidden = true;
  try {
    await (inviteHere().own ? takeOwnStock() : acceptInvite());
  } catch (e) {
    if (!e.why) console.error(e);
    const p = $('signinerr');
    if (!p) return;
    p.textContent =
      e.why === 'used'
        ? tr('This invitation was used already or has run out. Ask for a new one.')
        : e.why === 'own'
          ? tr('This is an invitation to your own stock. Send the link to the person who should see it.')
          : e.why === 'known'
            ? tr('There is an account with this email already, and the password is another one.')
            : e.why === 'unconfirmed'
              ? tr('Your email isn’t confirmed yet. Open the link in the message first.')
              : signInTrouble(e);
    p.hidden = false;
    button.disabled = false;
    button.textContent = text;
  }
});
Object.assign(actions, {
  notnow() {
    forgetInvite();
    state.hist = [];
    go('home', 1);
  },
  async forgot() {
    const p = $('signinerr'),
      email = $('mail').value.trim();
    p.hidden = false;
    if (!email) return (p.textContent = tr('Enter your email first, then tap this again.'));
    try {
      await askForMail({ requestType: 'PASSWORD_RESET', email });
      p.textContent = tr('If there is an account with this email, a message with a link is on its way.');
    } catch (e) {
      p.textContent = /EMAIL_NOT_FOUND/.test(e.message)
        ? tr('If there is an account with this email, a message with a link is on its way.')
        : signInTrouble(e);
    }
  },
});
