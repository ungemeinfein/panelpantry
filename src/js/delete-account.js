// Deleting an account for good, with everything in it. Unlike everything else that is removed, nothing stays behind as an empty entry.
//
// The order matters, because each step needs what the later ones erase:
//   1. the password again: the server only deletes an account right after signing in, and a phone left lying around is not enough
//   2. a trial with an entry that doesn't exist. Rules on the server from before this feature refuse it, and then nothing is lost
//   3. from here on state.sync.stop = 'leaving': this device doesn't sync any more. If something goes wrong, doing it again goes on
//   4. receipts; the places on guest lists; the stock, whose member list comes last, as it is what opens the rest; the invitation he
//      came with; the list of where he is a guest
//   5. the account itself, then the copy on this device
//
// A stock that others work on too is theirs as well: he only leaves its member list. firestore.rules makes sure of that.
// Other devices of his notice it at the next round (stop = 'gone') and keep their copy until he signs out there.

const PARTS_OF_A_STOCK = ['shared', 'window', 'photos', 'items', 'invites', 'newstocks', 'guests'];
const eraseDocs = (...paths) => database(':commit', { writes: paths.map((x) => ({ delete: DOCS() + x })) });
async function eraseList(path) {
  for (;;) {
    // only the names; whole pictures would be a lot to read
    const { documents = [] } = await database(`${path}?pageSize=100&mask.fieldPaths=at`);
    if (!documents.length) return;
    await eraseDocs(...documents.map((d) => d.name.slice(DOCS().length)));
  }
}
const eraseIfAllowed = (path) =>
  eraseDocs(path).catch((e) => {
    if (e.why !== 'list') throw e; // somebody else has cleared it away, or its stock is gone
  });
const textsIn = (field) => (field?.arrayValue?.values || []).map((x) => x.stringValue);
async function stocksOf(uid) {
  const found = await database(':runQuery', {
    structuredQuery: {
      from: [{ collectionId: 'workspaces' }],
      where: { fieldFilter: { field: { fieldPath: 'members' }, op: 'ARRAY_CONTAINS', value: { stringValue: uid } } },
      limit: 10,
    },
  });
  return found
    .filter((x) => x.document)
    .map(({ document: { name, fields } }) => ({
      ws: name.split('/').pop(),
      members: textsIn(fields.members),
      via: fields.via?.stringValue,
      code: fields.code?.stringValue,
    }));
}
async function eraseGuestPlace(ws, uid) {
  const path = `/workspaces/${ws}/guests/${uid}`;
  let code;
  try {
    code = (await database(path)).fields.code?.stringValue;
  } catch (e) {
    if (['again', 'list'].includes(e.why)) return; // removed already
    throw e;
  }
  if (code) await eraseIfAllowed(`/workspaces/${ws}/invites/${code}`);
  await eraseDocs(path);
}
async function eraseStock({ ws, members, via, code }, uid) {
  if (members.length > 1)
    return database(':commit', {
      writes: [
        {
          update: {
            name: `${DOCS()}/workspaces/${ws}`,
            fields: { members: { arrayValue: { values: members.filter((x) => x !== uid).map((x) => ({ stringValue: x })) } } },
          },
          updateMask: { fieldPaths: ['members'] },
          currentDocument: { exists: true },
        },
      ],
    }); // prettier-ignore
  for (const part of PARTS_OF_A_STOCK) await eraseList(`/workspaces/${ws}/${part}`);
  if (via && code) await eraseIfAllowed(`/workspaces/${via}/newstocks/${code}`);
  await eraseDocs(`/workspaces/${ws}`);
}
const everythingRests = async () => {
  while (syncing || movingPhotos || movingReceipts) await new Promise((ok) => setTimeout(ok, 100));
};
async function eraseAccount(password) {
  const who = state.sync,
    { uid, email } = who,
    me = `/people/${uid}`;
  try {
    const now = await signInWith(email, password);
    if (now.uid !== uid) throw new SyncError('other');
    who.refresh = now.refresh;
  } catch (e) {
    // the last step had worked, only the answer got lost
    if (who.stop === 'leaving' && e.why !== 'offline' && (await accountIsGone())) return;
    throw e;
  }
  try {
    await eraseDocs(`${me}/receipts/none`);
  } catch (e) {
    if (e.why === 'list') e.why = 'notyet';
    throw e;
  }
  who.stop = 'leaving';
  state.undo = null;
  save();
  await everythingRests();
  for (const list of ['receipts', 'receiptfiles']) await eraseList(`${me}/${list}`);
  let places = [];
  try {
    places = textsIn((await database(me)).fields?.guestOf);
  } catch (e) {
    if (e.why !== 'again') throw e; // never been a guest
  }
  for (const ws of places) await eraseGuestPlace(ws, uid);
  for (const stock of await stocksOf(uid)) await eraseStock(stock, uid);
  await eraseDocs(me);
  await postJson(`${SYNC.signIn}/accounts:delete?key=${SYNC.key}`, { idToken: await tokenNow() });
}
// the copy on this device; what it had before signing in comes back, as when signing out
function forgetAccount() {
  const { uid } = state.sync,
    news = tr('Your account is deleted, with everything in it.');
  state.undo = null;
  if (isGuest()) {
    for (const x of slotsHere()) if (x.uid === uid && x.ws !== LOOKING) forgetGuestView(x.ws);
    return forgetGuestView(LOOKING, news);
  }
  signOut();
  const held = state.held.filter((r) => r.u === uid); // receipts that were never sent
  state.held = state.held.filter((r) => r.u !== uid);
  deleteReceiptFiles(held.map((r) => r.id));
  state.news = news;
  render();
}

const leaveRow = () =>
  state.sync.stop === 'gone'
    ? ''
    : setCard(linkRow('leave', tr('Delete my account'), { small: tr('With everything in it') }));
const leaveTrouble = (e) =>
  e.why === 'notyet'
    ? tr('Deleting is not switched on yet. Nothing was deleted.')
    : e.why === 'busy'
      ? tr('The free amount for today is used up. Try again tomorrow to finish.')
      : /TOO_OLD/.test(e.message)
        ? tr('That took a while. Enter your password once more to finish.')
        : /INVALID|MISSING/.test(e.message)
          ? tr('That is not the password of this account.')
          : e.why === 'offline'
            ? tr('No connection. Deleting needs one.')
            : signInTrouble(e);
let leavingNow = 0;
screens.leave = () => {
  const { email } = state.sync;
  return {
    h: `<div><h1>${tr('Delete your account?')}</h1><p class="sub">${tr('This can’t be undone.')}</p></div><ul class="plain">${(isGuest()
      ? [tr`Your sign-in, ${esc(email)}`, tr('Your name and email address on the guest lists'), tr('What you see here on this device')]
      : [
          tr`Your sign-in, ${esc(email)}`,
          tr('Your stock, projects, pictures, lists and statistics'),
          tr('Your receipts'),
          tr('What your guests can see'),
        ]
    )
      .map((x) => `<li>${x}</li>`)
      .join('')}</ul>${
      isGuest()
        ? ''
        : `<p class="soft">${tr('If somebody else works on the same stock, it stays with them. Another device of yours keeps its copy until you sign out there.')}</p>${setCard(linkRow('files', tr('Save a backup first')))}`
    }<form id="leaving"><input type="email" class="vh" tabindex="-1" aria-hidden="true" autocomplete="username" value="${esc(email)}" readonly><label class="lab">${tr('Your password')}<input type="password" id="pass" autocomplete="current-password" required></label><p class="err" id="signinerr" role="alert" hidden></p><button class="main" id="leavenow"${leavingNow ? ' disabled' : ''}>${leavingNow ? tr('Deleting…') : tr('Delete my account')}</button></form>${actionButton('back', '', tr('Keep my account'), 'link')}`,
  }; // prettier-ignore
};
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'leaving') return;
  e.preventDefault();
  if (leavingNow) return;
  leavingNow = 1;
  const button = $('leavenow'),
    who = state.sync;
  $('signinerr').hidden = true;
  button.disabled = true;
  button.textContent = tr('Deleting…');
  try {
    const password = $('pass').value;
    document.activeElement?.blur(); // while he types, nothing comes in, and the last round would wait for that
    await eraseAccount(password);
    if (state.sync === who) forgetAccount();
  } catch (e) {
    if (!e.why) console.error(e);
    leavingNow = 0;
    save();
    const p = $('signinerr');
    if (p) {
      p.textContent = leaveTrouble(e);
      p.hidden = false;
      $('leavenow').disabled = false;
      $('leavenow').textContent = tr('Delete my account');
    }
  }
  leavingNow = 0;
});
