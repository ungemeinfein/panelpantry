// Who gets in: firestore.rules, checked on Firebase's own test server. Nothing private may ever be reachable for anybody else.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { PROJECT, clearAll, newPerson, request, setWorkspace } from './server.mjs';

const DOCS = `projects/${PROJECT}/databases/(default)/documents`;
let anna, ben, stranger, removed;
const write = (token, uid, { ws = 'one', id = 's:1', fields = {}, at = true, verb = 'update' } = {}) =>
  request(
    'POST',
    ':commit',
    {
      writes: [
        verb === 'delete'
          ? { delete: `${DOCS}/workspaces/${ws}/items/${id}` }
          : {
              update: {
                name: `${DOCS}/workspaces/${ws}/items/${id}`,
                fields: { v: { stringValue: '{}' }, gone: { booleanValue: false }, ops: { arrayValue: {} }, by: { stringValue: uid }, ...fields }, // prettier-ignore
              },
              ...(at && { updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }),
            },
      ],
    },
    token,
  );
const search = (token, ws, from = 'items') =>
  request('POST', `${ws ? `/workspaces/${ws}` : ''}:runQuery`, { structuredQuery: { from: [{ collectionId: from, allDescendants: from === 'items' && !ws }] } }, token); // prettier-ignore

before(async () => {
  await clearAll();
  [anna, ben, stranger, removed] = await Promise.all(['anna', 'ben', 'stranger', 'removed'].map((n) => newPerson(`${n}@example.com`))); // prettier-ignore
  await setWorkspace('one', [anna.localId, removed.localId]);
  await setWorkspace('two', [ben.localId]);
  assert.equal((await write(anna.idToken, anna.localId)).status, 200);
  assert.equal((await write(removed.idToken, removed.localId, { id: 's:2' })).status, 200);
  assert.equal((await write(ben.idToken, ben.localId, { ws: 'two' })).status, 200);
  await setWorkspace('one', [anna.localId]);
});
const refused = (r, what) => assert.equal(r.status, 403, `${what}: ${r.status}`);

test('a member reads and writes the own workspace', async () => {
  assert.equal((await request('GET', '/workspaces/one/items/s:1', null, anna.idToken)).status, 200);
  assert.equal((await search(anna.idToken, 'one')).body.filter((x) => x.document).length, 2);
});
for (const [who, token] of [
  ['somebody who is not signed in', () => undefined],
  ['a signed-in stranger', () => stranger.idToken],
  ['a member of another workspace', () => ben.idToken],
  ['a member who was removed from the list, still signed in', () => removed.idToken],
])
  test(`${who} gets nothing`, async () => {
    const t = token(),
      uid = { [ben.idToken]: ben, [removed.idToken]: removed }[t]?.localId || stranger.localId;
    refused(await request('GET', '/workspaces/one', null, t), 'workspace');
    refused(await request('GET', '/workspaces/one/items', null, t), 'list');
    refused(await request('GET', '/workspaces/one/items/s:1', null, t), 'item');
    refused(await search(t, 'one'), 'search');
    refused(await search(t, ''), 'search in all workspaces');
    refused(await search(t, '', 'workspaces'), 'all workspaces');
    refused(await write(t, uid), 'change');
    refused(await write(t, uid, { id: 's:9' }), 'add');
    refused(await write(t, uid, { verb: 'delete' }), 'delete');
    refused(await request('PATCH', '/workspaces/one', { fields: { members: { arrayValue: { values: [{ stringValue: uid }] } } } }, t), 'add oneself'); // prettier-ignore
    refused(await request('PATCH', '/workspaces/new', { fields: { members: { arrayValue: { values: [{ stringValue: uid }] } } } }, t), 'new workspace'); // prettier-ignore
    refused(await request('PATCH', '/anything/else', { fields: {} }, t), 'anything else');
    refused(await request('GET', '/anything/else', null, t), 'anything else');
  });
test('not even a member changes the member list, erases for good, signs as somebody else or stores something odd', async () => {
  const t = anna.idToken,
    me = anna.localId;
  refused(await request('PATCH', '/workspaces/one', { fields: { members: { arrayValue: { values: [{ stringValue: me }, { stringValue: stranger.localId }] } } } }, t), 'member list'); // prettier-ignore
  refused(await write(t, me, { verb: 'delete' }), 'delete');
  refused(await write(t, ben.localId), 'other name');
  refused(await write(t, me, { at: false }), 'no time');
  refused(
    await write(t, me, { fields: { at: { timestampValue: '2020-01-01T00:00:00Z' } }, at: false }),
    'made-up time',
  );
  refused(await write(t, me, { fields: { more: { stringValue: 'x' } } }), 'unknown field');
  refused(await write(t, me, { fields: { v: { integerValue: 1 } } }), 'wrong type');
  refused(await write(t, me, { fields: { v: { stringValue: 'x'.repeat(200001) } } }), 'too much');
});
