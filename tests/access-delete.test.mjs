// Deleting an account: who may erase what for good. firestore.rules on Firebase's own test server.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { PROJECT, clearAll, newPerson, request, setWorkspace } from './server.mjs';

const DOCS = `projects/${PROJECT}/databases/(default)/documents`,
  text = (x) => ({ stringValue: x }),
  members = (...x) => ({ members: { arrayValue: { values: x.map((p) => text(p.localId)) } } });
let alone, one, two, stranger;
const asConsole = (path, fields) => request('PATCH', path, { fields }, 'owner');
const commit = (who, write) => request('POST', ':commit', { writes: [write] }, who?.idToken).then((r) => r.status);
const erase = (who, path) => commit(who, { delete: DOCS + path });
const setMembers = (who, ws, fields, mask = ['members']) =>
  commit(who, { update: { name: `${DOCS}/workspaces/${ws}`, fields }, updateMask: { fieldPaths: mask } });
const refused = async (status, what) => assert.equal(await status, 403, what);
const fine = async (status, what) => assert.equal(await status, 200, what);
const PLACES = ['shared', 'window', 'items', 'photos', 'invites', 'newstocks', 'guests'];

before(async () => {
  await clearAll();
  [alone, one, two, stranger] = await Promise.all(['a', 'b', 'c', 'd'].map((n) => newPerson(n + '@example.com')));
  await setWorkspace('own', [alone.localId]);
  await setWorkspace('both', [one.localId, two.localId]);
  for (const ws of ['own', 'both']) for (const place of PLACES) await asConsole(`/workspaces/${ws}/${place}/x`, { v: text('') }); // prettier-ignore
  for (const place of ['invites', 'newstocks']) await asConsole(`/workspaces/both/${place}/used`, { by: text(stranger.localId) }); // prettier-ignore
  for (const path of ['', '/receipts/r1', '/receiptfiles/r1-0']) await asConsole(`/people/${alone.localId}${path}`, { n: text('') }); // prettier-ignore
});

test('nobody erases a stock that is not theirs', async () => {
  for (const who of [null, stranger, one]) {
    await refused(erase(who, '/workspaces/own'), 'the stock');
    for (const place of PLACES) await refused(erase(who, `/workspaces/own/${place}/x`), place);
  }
});
test('two on the list: neither erases the stock, each can only leave', async () => {
  for (const place of ['shared', 'window', 'items']) await refused(erase(one, `/workspaces/both/${place}/x`), place);
  await refused(erase(one, '/workspaces/both'), 'the stock');
  await refused(setMembers(one, 'both', members(one)), 'throw the other one out');
  await refused(setMembers(one, 'both', members(two, stranger)), 'put somebody in his place');
  await refused(setMembers(one, 'both', members(one, two, stranger)), 'add somebody');
  await refused(setMembers(one, 'both', members()), 'empty the list');
  await refused(setMembers(one, 'both', { ...members(two), name: text('x') }, ['members', 'name']), 'and rename it');
  await refused(setMembers(stranger, 'both', members(stranger)), 'a stranger takes it');
  await fine(setMembers(one, 'both', members(two)), 'leave');
  await refused(erase(one, '/workspaces/both/shared/x'), 'after leaving');
});
test('the only one on the list doesn’t leave an ownerless stock behind, but erases it', async () => {
  await refused(setMembers(alone, 'own', members()), 'empty the list');
  for (const place of PLACES) await fine(erase(alone, `/workspaces/own/${place}/x`), place);
  await fine(erase(alone, '/workspaces/own'), 'the stock');
  await refused(erase(alone, '/workspaces/own/shared/x'), 'nothing is open any more');
});
test('an invitation is erased by whoever used it, also without being on the list', async () => {
  for (const place of ['invites', 'newstocks']) {
    await refused(erase(alone, `/workspaces/both/${place}/used`), 'somebody else');
    await refused(erase(stranger, `/workspaces/both/${place}/x`), 'another one');
    await fine(erase(stranger, `/workspaces/both/${place}/used`), place);
  }
});
test('receipts and the note about guests are erased by their person only', async () => {
  for (const path of ['/receipts/r1', '/receiptfiles/r1-0', '']) {
    for (const who of [null, stranger]) await refused(erase(who, `/people/${alone.localId}${path}`), path);
    await fine(erase(alone, `/people/${alone.localId}${path}`), path);
  }
  await fine(erase(stranger, `/people/${stranger.localId}/receipts/none`), 'the trial with nothing there');
});
