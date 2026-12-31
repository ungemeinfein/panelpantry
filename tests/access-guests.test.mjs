// Guests: who gets in with an invitation, and what stays shut for them. firestore.rules on Firebase's own test server.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { PROJECT, clearAll, newPerson, request, setWorkspace } from './server.mjs';

const DOCS = `projects/${PROJECT}/databases/(default)/documents`,
  text = (x) => ({ stringValue: x }),
  now = (fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' }),
  day = (n) => ({ timestampValue: new Date(Date.now() + n * 864e5).toISOString() });
let owner, guest, second, late, other;
const asConsole = (path, fields) => request('PATCH', '/workspaces/one/' + path, { fields }, 'owner');
const commit = (who, ...writes) => request('POST', ':commit', { writes }, who?.idToken).then((r) => r.status);
const invite = (who, code, more, ws = 'one') =>
  commit(who, {
    update: { name: `${DOCS}/workspaces/${ws}/invites/${code}`, fields: { until: day(7), by: { nullValue: null }, from: text(who.localId), ...more } }, // prettier-ignore
    updateTransforms: [now('at')],
  });
const guestWrite = (uid, code, more) => ({
  update: { name: `${DOCS}/workspaces/one/guests/${uid}`, fields: { name: text('Kim'), code: text(code), ...more } },
  updateTransforms: [now('at')],
});
const usedWrite = (uid, code) => ({
  update: { name: `${DOCS}/workspaces/one/invites/${code}`, fields: { by: text(uid) } },
  updateMask: { fieldPaths: ['by'] },
});
const redeem = (who, code, { uid = who.localId, ...more } = {}) =>
  commit(who, guestWrite(uid, code, { email: text(who.email), ...more }), usedWrite(uid, code));
const get = (who, path) => request('GET', path, null, who?.idToken).then((r) => r.status);
const find = (who, from) =>
  request('POST', '/workspaces/one:runQuery', { structuredQuery: { from: [{ collectionId: from }] } }, who?.idToken).then((r) => r.status); // prettier-ignore
const refused = async (status, what) => assert.ok([400, 403, 404].includes(await status), `${what}: ${await status}`);

before(async () => {
  await clearAll();
  [owner, guest, second, late, other] = await Promise.all(['o', 'g', 's', 'l', 'x'].map((n) => newPerson(n + '@example.com'))); // prettier-ignore
  await setWorkspace('one', [owner.localId]);
  await setWorkspace('two', [other.localId]);
  const entry = { v: text('{}'), gone: { booleanValue: false } };
  for (const path of ['shared/s:1', 'shared/p:1', 'items/s:1', 'window/s:1']) await asConsole(path, entry);
  await asConsole('photos/abc', { type: text('image/jpeg') });
  await asConsole('invites/old', { by: { nullValue: null }, until: day(-1) });
});

test('only the owner invites, for a week at most, and nobody else can see an invitation', async () => {
  for (const code of ['good', 'spare', 'third']) assert.equal(await invite(owner, code), 200);
  await refused(invite(owner, 'long', { until: day(30) }), 'a month');
  await refused(invite(owner, 'used', { by: text(owner.localId) }), 'used already');
  await refused(invite(owner, 'false', { from: text(guest.localId) }), 'signed by somebody else');
  await refused(invite(owner, 'more', { more: text('x') }), 'something else in it');
  await refused(invite(guest, 'mine'), 'a stranger invites');
  await refused(invite(other, 'mine'), 'the owner of another stock invites');
  for (const who of [null, guest, other])
    for (const path of ['invites/good', 'invites', 'guests', 'guests/' + owner.localId, 'window/s:1', 'photos/abc'])
      await refused(get(who, '/workspaces/one/' + path), path);
});
test('an old or made-up invitation, half of the step or somebody else’s name open nothing', async () => {
  await refused(redeem(late, 'old'), 'old');
  await refused(redeem(late, 'nope'), 'made up');
  await refused(redeem(late, 'good', { uid: guest.localId }), 'for somebody else');
  await refused(redeem(late, 'good', { email: text('owner@example.com') }), 'another email');
  await refused(redeem(late, 'good', { name: text('') }), 'no name');
  await refused(redeem(late, 'good', { name: text('x'.repeat(61)) }), 'long name');
  await refused(redeem(late, 'good', { members: text('x') }), 'something else in it');
  await refused(commit(late, guestWrite(late.localId, 'good', { email: text(late.email) })), 'without using it up');
  await refused(commit(late, usedWrite(late.localId, 'good')), 'used up without coming in');
  assert.equal(await redeem(late, 'third'), 200);
  await refused(commit(late, usedWrite(late.localId, 'spare')), 'a guest uses up another one');
});
test('an invitation works once', async () => {
  assert.equal(await redeem(guest, 'good'), 200);
  await refused(redeem(second, 'good'), 'a second person');
});
test('a guest reads the reduced copy and single pictures, and nothing else', async () => {
  assert.equal(await find(guest, 'window'), 200);
  for (const path of ['window/s:1', 'photos/abc', 'guests/' + guest.localId])
    assert.equal(await get(guest, '/workspaces/one/' + path), 200, path);
  for (const from of ['shared', 'photos', 'guests', 'invites', 'items']) await refused(find(guest, from), from);
  for (const path of ['', '/shared/s:1', '/shared/p:1', '/items/s:1', '/guests/' + late.localId, '/invites/good'])
    await refused(get(guest, '/workspaces/one' + path), path || 'workspace');
  for (const who of [null, second, other]) await refused(get(who, '/workspaces/one/window/s:1'), 'not invited');
  await refused(
    find(guest, 'window').then(() => get(guest, '/workspaces/two/window/s:1')),
    'another stock',
  );
});
test('a guest changes nothing', async () => {
  const entry = (place) => ({ update: { name: `${DOCS}/workspaces/one/${place}`, fields: { v: text('{}'), gone: { booleanValue: false }, ops: { arrayValue: {} }, by: text(guest.localId) } }, updateTransforms: [now('at')] }); // prettier-ignore
  for (const place of ['window/s:1', 'window/s:2', 'shared/s:1', 'shared/s:2'])
    await refused(commit(guest, entry(place)), place);
  await refused(commit(guest, { update: { name: `${DOCS}/workspaces/one/photos/new`, fields: { type: text('image/jpeg'), d: { bytesValue: 'aGVsbG8=' }, by: text(guest.localId) } }, updateTransforms: [now('at')] }), 'picture'); // prettier-ignore
  await refused(invite(guest, 'mine'), 'invite others');
  await refused(commit(guest, guestWrite(second.localId, 'spare', { email: text(second.email) })), 'let somebody in');
  for (const path of ['window/s:1', 'photos/abc', 'invites/spare', 'guests/' + late.localId])
    await refused(commit(guest, { delete: `${DOCS}/workspaces/one/${path}` }), 'erase ' + path);
  const list = { fields: { members: { arrayValue: { values: [text(guest.localId)] } } } };
  await refused(
    request('PATCH', '/workspaces/one', list, guest.idToken).then((r) => r.status),
    'member list',
  );
  await refused(
    request('PATCH', '/workspaces/mine', list, guest.idToken).then((r) => r.status),
    'a stock of their own',
  );
});
test('the owner writes the copy, sees who is a guest and who was invited', async () => {
  assert.equal(await commit(owner, { update: { name: `${DOCS}/workspaces/one/window/s:3`, fields: { v: text('{}'), gone: { booleanValue: false }, ops: { arrayValue: {} }, by: text(owner.localId) } }, updateTransforms: [now('at')] }), 200); // prettier-ignore
  for (const from of ['window', 'guests', 'invites']) assert.equal(await find(owner, from), 200, from);
});
test('where somebody is a guest is noted for that person alone, and opens nothing', async () => {
  const note = (who, uid, fields) => request('PATCH', '/people/' + uid, { fields }, who?.idToken).then((r) => r.status),
    list = (...x) => ({ guestOf: { arrayValue: { values: x.map(text) } } });
  assert.equal(await note(second, second.localId, list('one')), 200);
  assert.equal(await get(second, '/people/' + second.localId), 200);
  await refused(get(second, '/workspaces/one/window/s:1'), 'still not invited');
  await refused(get(guest, '/people/' + second.localId), 'read somebody else’s');
  await refused(get(null, '/people/' + second.localId), 'signed out');
  await refused(note(guest, second.localId, list('one')), 'change somebody else’s');
  await refused(note(second, second.localId, list('x'.repeat(3000))), 'too much');
  await refused(note(second, second.localId, list(...Array(30).fill('x'))), 'too many');
  await refused(note(second, second.localId, { ...list('one'), more: text('x') }), 'something else in it');
});
test('removed by the owner, a guest is out at once and doesn’t get back in', async () => {
  assert.equal(await commit(owner, { delete: `${DOCS}/workspaces/one/guests/${guest.localId}` }), 200);
  for (const path of ['window/s:1', 'photos/abc']) await refused(get(guest, '/workspaces/one/' + path), path);
  await refused(redeem(guest, 'good'), 'the same invitation again');
  assert.equal(await commit(owner, { delete: `${DOCS}/workspaces/one/invites/spare` }), 200);
  await refused(redeem(second, 'spare'), 'withdrawn');
  assert.equal(await commit(late, { delete: `${DOCS}/workspaces/one/guests/${late.localId}` }), 200, 'leaves');
});
