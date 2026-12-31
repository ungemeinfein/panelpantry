// Invitations to a stock of one's own: who may send them, and that only the confirmed owner of that address gets anywhere with one.
// firestore.rules on Firebase's own test server.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import {
  PROJECT,
  askToConfirm,
  clearAll,
  confirmEmail,
  newPerson,
  request,
  setMayInvite,
  setWorkspace,
  signIn,
} from './server.mjs';

const DOCS = `projects/${PROJECT}/databases/(default)/documents`,
  text = (x) => ({ stringValue: x }),
  list = (...x) => ({ arrayValue: { values: x.map(text) } }),
  now = [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
  day = (n) => ({ timestampValue: new Date(Date.now() + n * 864e5).toISOString() });
let host, plain, kim, fake, eve, guest;
const commit = (who, ...writes) => request('POST', ':commit', { writes }, who?.idToken).then((r) => r.status);
const invite = (who, code, email, more, ws = 'host') =>
  commit(who, {
    update: { name: `${DOCS}/workspaces/${ws}/newstocks/${code}`, fields: { email: text(email), until: day(7), by: { nullValue: null }, from: text(who.localId), ...more } }, // prettier-ignore
    updateTransforms: now,
  });
const stockWrite = (who, code, { id = who.localId, ...more } = {}) => ({
  update: { name: `${DOCS}/workspaces/${id}`, fields: { name: text('Shed'), members: list(who.localId), via: text('host'), code: text(code), ...more } }, // prettier-ignore
  updateTransforms: now,
});
const usedWrite = (who, code) => ({
  update: { name: `${DOCS}/workspaces/host/newstocks/${code}`, fields: { by: text(who.localId) } },
  updateMask: { fieldPaths: ['by'] },
});
const take = (who, code, more) => commit(who, stockWrite(who, code, more), usedWrite(who, code));
const get = (who, path) => request('GET', path, null, who?.idToken).then((r) => r.status);
const refused = async (status, what) => assert.ok([400, 403, 404].includes(await status), `${what}: ${await status}`);
const confirmed = async (email) => {
  await askToConfirm((await newPerson(email)).idToken);
  assert.equal((await confirmEmail(email)).status, 200);
  return signIn(email);
};

before(async () => {
  await clearAll();
  [host, plain, fake, guest] = await Promise.all(['host', 'plain', 'fake', 'guest'].map((n) => newPerson(n + '@example.com'))); // prettier-ignore
  [kim, eve] = [await confirmed('kim@example.com'), await confirmed('eve@example.com')];
  await setWorkspace('host', [host.localId]);
  await setMayInvite('host');
  await setWorkspace('plain', [plain.localId]);
  await request('PATCH', '/workspaces/host/newstocks/old', { fields: { email: text('kim@example.com'), by: { nullValue: null }, until: day(-1) } }, 'owner'); // prettier-ignore
  await request('PATCH', `/workspaces/host/guests/${guest.localId}`, { fields: { name: text('G') } }, 'owner');
});

test('only a workspace that is marked in the console sends invitations, each for one address and a week at most', async () => {
  for (const [code, email] of Object.entries({
    kim: 'kim@example.com',
    kim2: 'kim@example.com',
    fake: 'fake@example.com',
    gone: 'x@example.com',
  }))
    // prettier-ignore
    assert.equal(await invite(host, code, email), 200);
  await refused(invite(plain, 'a', 'x@example.com', {}, 'plain'), 'not marked');
  for (const who of [plain, eve, guest]) await refused(invite(who, 'a', 'x@example.com'), 'not a member');
  await refused(invite(host, 'a', 'x@example.com', { until: day(30) }), 'a month');
  await refused(invite(host, 'a', 'x@example.com', { by: text(kim.localId) }), 'used already');
  await refused(invite(host, 'a', 'x@example.com', { from: text(kim.localId) }), 'signed by somebody else');
  await refused(invite(host, 'a', 'x@example.com', { more: text('x') }), 'something else in it');
  for (const email of ['', 'nobody', 'a b@example.com', 'X@example.com', 'x'.repeat(200) + '@example.com'])
    await refused(invite(host, 'a', email), `address “${email.slice(0, 20)}”`);
  await refused(commit(host, usedWrite(host, 'gone')), 'the host marks it as used');
});
test('nobody marks a workspace as one that may invite, or changes a member list', async () => {
  const patch = (who, ws, field, value) =>
    request('PATCH', `/workspaces/${ws}?updateMask.fieldPaths=${field}`, { fields: { [field]: value } }, who.idToken).then((r) => r.status); // prettier-ignore
  await refused(patch(plain, 'plain', 'mayInvite', { booleanValue: true }), 'marks his own');
  await refused(patch(host, 'host', 'members', list(host.localId, eve.localId)), 'changes the list');
});
test('nobody else sees an invitation', async () => {
  for (const who of [null, kim, eve, plain, guest])
    for (const path of ['newstocks', 'newstocks/kim']) await refused(get(who, '/workspaces/host/' + path), path);
  assert.equal(await get(host, '/workspaces/host/newstocks'), 200);
});
test('the wrong address, an unconfirmed one, half of the step or an old invitation make no stock', async () => {
  await refused(take(eve, 'kim'), 'another address');
  await refused(take(fake, 'fake'), 'the right address, but not confirmed');
  await refused(take(kim, 'old'), 'run out');
  await refused(take(kim, 'nope'), 'made up');
  await refused(commit(kim, stockWrite(kim, 'kim')), 'without using it up');
  await refused(commit(kim, usedWrite(kim, 'kim')), 'used up without a stock');
  await refused(commit(eve, stockWrite(eve, 'kim')), 'a stranger without using it up');
  await refused(take(kim, 'kim', { id: 'other' }), 'under another name');
  await refused(take(kim, 'kim', { id: eve.localId }), 'as somebody else');
  await refused(take(kim, 'kim', { members: list(kim.localId, eve.localId) }), 'two members');
  await refused(take(kim, 'kim', { mayInvite: { booleanValue: true } }), 'may invite');
  await refused(take(kim, 'kim', { name: text('') }), 'no name');
  await refused(take(kim, 'kim', { name: text('x'.repeat(61)) }), 'long name');
  await refused(take(kim, 'kim', { via: text('plain') }), 'from somewhere else');
  await refused(commit(null, stockWrite(kim, 'kim'), usedWrite(kim, 'kim')), 'signed out');
});
test('the right person gets one stock, once, and it is theirs alone', async () => {
  assert.equal(await take(kim, 'kim'), 200);
  const path = '/workspaces/' + kim.localId;
  assert.equal(await get(kim, path), 200);
  for (const who of [null, host, eve]) await refused(get(who, path), 'somebody else reads it');
  await refused(take(kim, 'kim'), 'the same invitation again');
  await refused(take(kim, 'kim2'), 'another one on top');
  const entry = (who, id) => ({ update: { name: `${DOCS}${path}/shared/${id}`, fields: { v: text('{}'), gone: { booleanValue: false }, ops: { arrayValue: {} }, by: text(who.localId) } }, updateTransforms: now }); // prettier-ignore
  assert.equal(await commit(kim, entry(kim, 's:1')), 200);
  await refused(commit(host, entry(host, 's:2')), 'the host writes into it');
  await refused(get(kim, '/workspaces/host'), 'the stock of the host');
  await refused(invite(kim, 'a', 'x@example.com', {}, kim.localId), 'the new one invites');
});
test('an invitation can be withdrawn, a used one stays on the list', async () => {
  const drop = (who, code) => commit(who, { delete: `${DOCS}/workspaces/host/newstocks/${code}` });
  await refused(drop(eve, 'gone'), 'a stranger');
  assert.equal(await drop(host, 'gone'), 200);
  await refused(drop(host, 'kim'), 'used');
});
