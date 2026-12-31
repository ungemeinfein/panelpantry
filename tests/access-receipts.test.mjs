// Receipts: only the login that added them gets at them. Checked on Firebase's own test server, like access.test.mjs.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { PROJECT, clearAll, newPerson, request, setWorkspace } from './server.mjs';

const DOCS = `projects/${PROJECT}/databases/(default)/documents`;
let anna, mate, guest, stranger;
const commit = (token, write) => request('POST', ':commit', { writes: [write] }, token);
const put = (token, path, fields, { at = true, exists } = {}) =>
  commit(token, {
    update: { name: `${DOCS}${path}`, fields },
    ...(at && { updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }),
    ...(exists !== undefined && { currentDocument: { exists } }),
  });
const erase = (token, path) => commit(token, { delete: `${DOCS}${path}` });
const text = (x) => ({ stringValue: x }),
  int = (x) => ({ integerValue: x }),
  bytes = (n) => ({ bytesValue: Buffer.alloc(n).toString('base64') });
const receipt = (more) => ({ gone: { booleanValue: false }, on: int(5), type: text('image/jpeg'), name: text(''), thumb: bytes(9), n: int(1), b: int(9), ws: text('one'), ...more }); // prettier-ignore
const part = (more) => ({ d: bytes(9), ws: text('one'), ...more });
const search = (token, parent, from, all) =>
  request('POST', `${parent}:runQuery`, { structuredQuery: { from: [{ collectionId: from, allDescendants: !!all }] } }, token); // prettier-ignore
const refused = (r, what) => assert.equal(r.status, 403, `${what}: ${r.status}`);
const fine = (r, what) => assert.equal(r.status, 200, `${what}: ${JSON.stringify(r.body)}`);
let mine;
before(async () => {
  await clearAll();
  [anna, mate, guest, stranger] = await Promise.all(['anna', 'mate', 'guest', 'stranger'].map((n) => newPerson(`${n}@example.com`))); // prettier-ignore
  await setWorkspace('one', [anna.localId, mate.localId]); // the same stock for both
  await setWorkspace('two', [guest.localId]); // somebody with an own stock
  mine = `/people/${anna.localId}`;
  fine(await put(anna.idToken, `${mine}/receipts/r1`, receipt()), 'add');
  fine(await put(anna.idToken, `${mine}/receiptfiles/r1-0`, part()), 'add a part');
});

test('the person lists and opens the own receipts', async () => {
  const t = anna.idToken;
  assert.equal((await search(t, mine, 'receipts')).body.filter((x) => x.document).length, 1);
  fine(await request('GET', `${mine}/receiptfiles/r1-0`, null, t), 'file');
});
for (const [who, person] of [
  ['somebody who is not signed in', () => null],
  ['a signed-in stranger', () => stranger],
  ['another member of the same workspace', () => mate],
  ['a member of another workspace', () => guest],
])
  test(`${who} gets nothing of them`, async () => {
    const t = person()?.idToken;
    for (const [place, id] of [
      ['receipts', 'r1'],
      ['receiptfiles', 'r1-0'],
    ]) {
      // prettier-ignore
      refused(await request('GET', `${mine}/${place}/${id}`, null, t), 'open');
      refused(await request('GET', `${mine}/${place}`, null, t), 'list');
      refused(await search(t, mine, place), 'search');
      refused(await search(t, '', place, 1), 'search everywhere');
      refused(await erase(t, `${mine}/${place}/${id}`), 'erase');
      refused(await put(t, `${mine}/${place}/${id}`, place === 'receipts' ? receipt() : part()), 'change');
      refused(await put(t, `${mine}/${place}/new`, place === 'receipts' ? receipt() : part()), 'add');
    }
    refused(await put(t, `${mine}/receipts/r1`, receipt({ gone: { booleanValue: true }, thumb: bytes(0) })), 'remove');
  });
test('an account that is on no member list can store nothing, not even under its own name', async () => {
  const own = `/people/${stranger.localId}`;
  for (const ws of ['one', 'none', '']) {
    refused(await put(stranger.idToken, `${own}/receipts/r1`, receipt({ ws: text(ws) })), 'add');
    refused(await put(stranger.idToken, `${own}/receiptfiles/r1-0`, part({ ws: text(ws) })), 'add a part');
  }
  refused(await put(stranger.idToken, `${own}/anything/else`, part()), 'another place');
});
test('nothing odd is stored, and a receipt is never changed, only emptied', async () => {
  const t = anna.idToken,
    list = (more, options) => put(t, `${mine}/receipts/r2`, receipt(more), options),
    file = (more, options) => put(t, `${mine}/receiptfiles/r2-0`, part(more), options);
  refused(await list({ type: text('text/html') }), 'type');
  refused(await list({ name: text('x'.repeat(81)) }), 'name');
  refused(await list({ thumb: bytes(300001) }), 'big thumb');
  refused(await list({ n: int(21) }), 'parts');
  refused(await list({ more: text('x') }), 'unknown field');
  refused(await list({}, { at: false }), 'no time');
  refused(await file({ d: bytes(1000001) }), 'big part');
  refused(await file({ d: text('x') }), 'wrong type');
  refused(await file({ more: text('x') }), 'unknown field');
  refused(await file({}, { at: false }), 'no time');
  refused(await put(t, `${mine}/receipts/r1`, receipt({ name: text('other') })), 'change');
  refused(await put(t, `${mine}/receiptfiles/r1-0`, part()), 'change a part');
  refused(await erase(t, `${mine}/receipts/r1`), 'erase the entry');
  fine(await put(t, `${mine}/receipts/r1`, receipt({ gone: { booleanValue: true }, thumb: bytes(0), n: int(0), b: int(0) }), { exists: true }), 'empty it'); // prettier-ignore
  fine(await erase(t, `${mine}/receiptfiles/r1-0`), 'erase the file');
});
test('off the member list, the own receipts can still be read and removed, but not added', async () => {
  const t = mate.idToken,
    own = `/people/${mate.localId}`;
  fine(await put(t, `${own}/receiptfiles/r5-0`, part()), 'add');
  await setWorkspace('one', [anna.localId]);
  fine(await request('GET', `${own}/receiptfiles/r5-0`, null, t), 'read');
  refused(await put(t, `${own}/receiptfiles/r6-0`, part()), 'add');
  fine(await erase(t, `${own}/receiptfiles/r5-0`), 'erase');
});
