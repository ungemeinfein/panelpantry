// Invitations for people who get a stock of their own. Only whoever runs the app can send them: the workspace needs `mayInvite`, which
// can only be set in the Firebase console. Both sides are in here; who may do what is decided by firestore.rules.
//
//   workspaces/<ws>/newstocks/<code>   email, until, by = who used it. For one address, once, for a week
//   workspaces/<user id>               what comes of it, made by the invited person's own app in the same step that uses the invitation
//
//   Anybody can make an account with anybody's address, so the server only accepts it once that person has opened the link in a message
//   Firebase sends there. Until then the device remembers how far it got (NEWCOMER_KEY), as phones forget the page over that.

const invitesHtml = (list) =>
  list.map((x) => setRow('own-' + x.id, 'openown', x.id, esc(x.email), { small: tr`Not used yet, works until ${untilText(x.until)}`, end: icon('more') })).join(''); // prettier-ignore
let newcomers = null; // while the page is open: { list } or { trouble }
async function loadNewcomers() {
  try {
    const list = await listAt('newstocks'),
      over = list.filter((x) => !x.by && Date.parse(x.until) < Date.now());
    newcomers = { list: list.filter((x) => !over.includes(x)) };
    if (over.length) eraseAt(...over.map((x) => 'newstocks/' + x.id)).catch(() => {});
  } catch (e) {
    newcomers = { trouble: guestTrouble(e, tr('Invitations are not switched on yet.')) };
  }
  if (state.v === 'ownstocks') redraw();
}
const ownInviteLink = ({ id, email }) =>
  `${location.origin}${location.pathname}#stock=${state.sync.ws}.${id}.${encodeURIComponent(email)}`;
function openOwnInvite({ id, email, until }) {
  openSheet(
    tr('Invitation'),
    `<div class="ask"><p>${tr`Send this link to ${`<b>${esc(email)}</b>`}. It works once, only with that email, until ${untilText(until)}.`}</p>${actionButton('sendown', id, icon('share') + `<span>${tr('Send the link')}</span>`, 'main withicon')}${actionButton('dropown', id, tr('Withdraw it'), 'link')}</div>`,
  );
}
Object.assign(screens, {
  ownstocks() {
    const { list = [], trouble } = newcomers || {},
      joined = list.filter((x) => x.by);
    return {
      h: `<h1 class="vh">${tr('Invite a person')}</h1><p>${tr('They get an account with an empty stock of their own. In the app you don’t see theirs, and they don’t see yours.')}</p>${
        trouble
          ? `<p class="err" role="alert">${trouble}</p>`
          : `<form id="newstock"><label class="lab">${tr('Their email')}<input type="email" id="newmail" autocomplete="off" autocapitalize="none" maxlength="200" required></label><p class="err" id="newerr" role="alert" hidden></p><button class="main" id="newinvite">${tr('Make an invitation')}</button></form>${newcomers ? '' : `<p role="status">${tr('Loading…')}</p>`}`
      }${nameList(invitesHtml(list.filter((x) => !x.by)), tr('Invitations'))}${
        joined.length
          ? `<section class="field"><h2>${tr('Have a stock of their own')}</h2><ul class="plain">${joined.map((x) => `<li>${esc(x.email)}</li>`).join('')}</ul></section>`
          : ''
      }`,
    };
  },
});
async function inviteToOwnStock() {
  const button = $('newinvite'),
    who = state.sync,
    x = { id: newCode(), email: $('newmail').value.trim().toLowerCase(), until: inAWeek() };
  button.disabled = true;
  $('newerr').hidden = true;
  try {
    await database(':commit', {
      writes: [
        {
          update: {
            name: `${DOCS()}/workspaces/${who.ws}/newstocks/${x.id}`,
            fields: {
              email: { stringValue: x.email },
              until: { timestampValue: x.until },
              by: { nullValue: null },
              from: { stringValue: who.uid },
            },
          },
          updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
    });
  } catch (e) {
    if (!$('newerr')) return;
    $('newerr').textContent = guestTrouble(e, tr('Invitations are not switched on yet.'));
    $('newerr').hidden = false;
    button.disabled = false;
    return;
  }
  if (state.sync !== who || state.v !== 'ownstocks') return;
  newcomers = { list: [...(newcomers?.list || []), x] };
  render();
  openOwnInvite(x);
}
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'newstock') return;
  e.preventDefault();
  document.activeElement?.blur();
  inviteToOwnStock();
});
const ownInvite = (id) => newcomers?.list?.find((x) => x.id === id);
Object.assign(actions, {
  ownstocks() {
    newcomers = null;
    go('ownstocks');
    loadNewcomers();
  },
  openown({ v }) {
    if (ownInvite(v)) openOwnInvite(ownInvite(v));
  },
  sendown({ v }) {
    const x = ownInvite(v);
    leaveOverlays();
    passOn(
      tr`Here is your invitation to Panel Pantry, an app that knows which wood you have and where it is. It is for ${x.email} and works once, until ${untilText(x.until)}:\n${ownInviteLink(x)}`,
    );
  },
  async dropown({ v }) {
    leaveSheet();
    await eraseAt('newstocks/' + v).catch((e) => showError(guestTrouble(e)));
    loadNewcomers();
  },
});

// ---- being invited

const NEWCOMER_KEY = STORAGE_KEY + '-newcomer';
// the account is there, its address not confirmed yet: { uid, email, refresh, name, code }
const newcomerHere = () => {
  try {
    const x = JSON.parse(localStorage.getItem(NEWCOMER_KEY));
    return x?.code === inviteHere()?.code ? x : null;
  } catch {
    return null;
  }
};
const forgetInvite = () => {
  localStorage.removeItem(INVITE_KEY);
  localStorage.removeItem(NEWCOMER_KEY);
};
const errorHtml = '<p class="err" id="signinerr" role="alert" hidden></p>';
function ownInvited() {
  const { email } = inviteHere(),
    n = newcomerHere(),
    later = actionButton('notnow', '', tr('Not now'), 'link') + languageLink();
  if (state.sync)
    return {
      h: `<div><h1>${tr('An invitation to a stock of your own')}</h1><p class="sub">${tr`It is for ${esc(email)}. This device is signed in as ${esc(state.sync.email)}, and each account has one stock. To use the invitation here, sign out first.`}</p></div>${actionButton('page', 'sync', tr('Go to my account'), 'main')}${later}`,
    };
  if (n)
    return {
      h: `<div><h1>${tr('Confirm your email')}</h1><p class="sub">${tr`A message is on its way to ${`<b>${esc(n.email)}</b>`}. Open the link in it, then come back here. It can take a few minutes, and it may be in the spam folder.`}</p></div><form id="invited">${errorHtml}<button class="main" id="signinnow">${tr('I have opened the link')}</button></form>${actionButton('mailagain', '', tr('Send the message again'), 'link')}${later}`,
    };
  return {
    h: `<div><h1>${tr('You get a stock of your own')}</h1><p class="sub">${tr('Your wood, projects and receipts, on your phone and computer. Only your account opens them.')}</p></div><form id="invited"><label class="lab">${tr('Your name, or your workshop’s')}<input type="text" id="stockname" autocomplete="organization" maxlength="60" required></label><label class="lab">${tr('Email')}<input type="email" id="mail" autocomplete="username" value="${esc(email)}" readonly></label><label class="lab">${tr('Password, at least 6 characters')}<input type="password" id="pass" autocomplete="new-password" minlength="6" required></label><p class="soft">${tr('Already have an account with this email? Enter its password.')}</p>${errorHtml}<button class="main" id="signinnow">${tr('Create my account')}</button></form>${actionButton('forgot', '', tr('Forgot your password?'), 'link')}${privacyLink()}${later}`,
  };
}
const sendConfirmation = () => askForMail({ requestType: 'VERIFY_EMAIL', idToken });
const isConfirmed = () => {
  const [, claims] = idToken.split('.');
  return JSON.parse(atob(claims.replace(/-/g, '+').replace(/_/g, '/'))).email_verified === true;
};
// what the button on that page does, in both of its steps
async function takeOwnStock() {
  if (newcomerHere()) {
    if (!(await finishNewcomer())) throw new SyncError('unconfirmed');
    return;
  }
  const { code, email } = inviteHere(),
    name = $('stockname').value.trim() || 'My workshop',
    who = await newAccount(email, $('pass').value);
  localStorage.setItem(NEWCOMER_KEY, JSON.stringify({ ...who, name, code }));
  if (await finishNewcomer()) return;
  render();
  await sendConfirmation();
}
// true when everything is done. One at a time: coming back to the page and tapping the button may happen together
let finishing = null;
const finishNewcomer = () => (finishing ??= finishNow().finally(() => (finishing = null)));
async function finishNow() {
  const { ws, code } = inviteHere(),
    { name, ...n } = newcomerHere();
  delete n.code;
  try {
    n.refresh = await renewToken(n.refresh); // the old one doesn't know yet that the address is confirmed
  } catch (e) {
    if (e.why === 'signin') {
      localStorage.removeItem(NEWCOMER_KEY); // the password was changed meanwhile, so it is asked for again
      if (state.v === 'invited') render();
    }
    throw e;
  }
  if (!isConfirmed()) return false;
  let [place] = await workspacesOf(n.uid, idToken); // there already if the last answer got lost
  if (!place) {
    try {
      await makeOwnStock({ ws, code }, n.uid, name);
    } catch (e) {
      if (e.why === 'list' || e.why === 'again') e.why = 'used';
      throw e;
    }
    place = { ws: n.uid, name };
  }
  const who = { ...n, ...place, guestOf: await placesAsGuest(n.uid, idToken) },
    empty = await isEmptyStock(place.ws, idToken);
  forgetInvite();
  joining = { who, empty };
  if (ownThings().length) {
    state.hist = ['home'];
    go('join', 1);
  } else await joinNow(empty);
  return true;
}
// in one go: the invitation is used up and the stock is there, or neither
const makeOwnStock = ({ ws, code }, uid, name) =>
  database(
    ':commit',
    {
      writes: [
        {
          update: {
            name: `${DOCS()}/workspaces/${uid}`,
            fields: {
              name: { stringValue: name },
              members: { arrayValue: { values: [{ stringValue: uid }] } },
              via: { stringValue: ws },
              code: { stringValue: code },
            },
          },
          updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
          currentDocument: { exists: false },
        },
        {
          update: { name: `${DOCS()}/workspaces/${ws}/newstocks/${code}`, fields: { by: { stringValue: uid } } },
          updateMask: { fieldPaths: ['by'] },
        },
      ],
    },
    idToken,
  );
// back from the mail: it goes on by itself when the address is confirmed
document.addEventListener('visibilitychange', () => {
  if (document.hidden || state?.v !== 'invited' || state.sync || !newcomerHere()) return;
  finishNewcomer().catch(() => {}); // the button is still there and says what is wrong
});
Object.assign(actions, {
  async mailagain() {
    const p = $('signinerr');
    try {
      await renewToken(newcomerHere().refresh);
      await sendConfirmation();
      p.textContent = tr('Another message is on its way. Only the link in the newest one works.');
    } catch (e) {
      p.textContent = signInTrouble(e);
    }
    p.hidden = false;
  },
});
