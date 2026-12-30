// Who gets in: firestore.rules, checked on Firebase's own test server. Nothing private may ever be reachable for anybody else.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { PROJECT, clearAll, newPerson, request, setWorkspace } from './server.mjs';

const DOCS = `projects/${PROJECT}/databases/(default)/documents`;
let anna, ben, stranger, removed;
const write = (
  token,
  uid,
  { ws = 'one', in: place = 'shared', id = 's:1', fields = {}, all, at = true, verb = 'update' } = {},
) =>
  request(
    'POST',
    ':commit',
    {
      writes: [
        verb === 'delete'
          ? { delete: `${DOCS}/workspaces/${ws}/${place}/${id}` }
          : {
              update: {
                name: `${DOCS}/workspaces/${ws}/${place}/${id}`,
                fields: all || { v: { stringValue: '{}' }, gone: { booleanValue: false }, ops: { arrayValue: {} }, by: { stringValue: uid }, ...fields }, // prettier-ignore
              },
              ...(at && { updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }),
            },
      ],
    },
    token,
  );
const picture = (uid, more) => ({ type: { stringValue: 'image/jpeg' }, d: { bytesValue: 'aGVsbG8=' }, by: { stringValue: uid }, ...more }); // prettier-ignore
const search = (token, ws, from = 'shared') =>
  request('POST', `${ws ? `/workspaces/${ws}` : ''}:runQuery`, { structuredQuery: { from: [{ collectionId: from, allDescendants: from !== 'workspaces' && !ws }] } }, token); // prettier-ignore

before(async () => {
  await clearAll();
  [anna, ben, stranger, removed] = await Promise.all(['anna', 'ben', 'stranger', 'removed'].map((n) => newPerson(`${n}@example.com`))); // prettier-ignore
  await setWorkspace('one', [anna.localId, removed.localId]);
  await setWorkspace('two', [ben.localId]);
  assert.equal((await write(anna.idToken, anna.localId)).status, 200);
  assert.equal((await write(anna.idToken, anna.localId, { in: 'photos', id: 'a', all: picture(anna.localId) })).status, 200); // prettier-ignore
  assert.equal((await write(removed.idToken, removed.localId, { id: 's:2' })).status, 200);
  assert.equal((await write(ben.idToken, ben.localId, { ws: 'two' })).status, 200);
  await setWorkspace('one', [anna.localId]);
});
const refused = (r, what) => assert.equal(r.status, 403, `${what}: ${r.status}`);

test('a member reads and writes the own workspace', async () => {
  assert.equal((await request('GET', '/workspaces/one/shared/s:1', null, anna.idToken)).status, 200);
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
    refused(await request('GET', '/workspaces/one/shared', null, t), 'list');
    refused(await request('GET', '/workspaces/one/shared/s:1', null, t), 'item');
    refused(await search(t, 'one'), 'search');
    refused(await request('GET', '/workspaces/one/photos', null, t), 'list of pictures');
    refused(await request('GET', '/workspaces/one/photos/a', null, t), 'picture');
    refused(await search(t, '', 'photos'), 'pictures in all workspaces');
    refused(await write(t, uid, { in: 'photos', id: 'b', all: picture(uid) }), 'add a picture');
    refused(await write(t, uid, { in: 'photos', id: 'a', verb: 'delete' }), 'erase a picture');
    refused(await request('GET', '/workspaces/one/items', null, t), 'the place up to 0.52');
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
test('a member adds, reads and erases pictures, but never changes one; the place from before 0.53 can only be read', async () => {
  const t = anna.idToken,
    me = anna.localId,
    put = (id, more, options) => write(t, me, { in: 'photos', id, all: picture(me, more), ...options });
  assert.equal((await request('GET', '/workspaces/one/photos/a', null, t)).body.fields.d.bytesValue, 'aGVsbG8=');
  refused(await put('a'), 'change');
  refused(await put('c', { type: { stringValue: 'text/html' } }), 'not a picture');
  refused(await put('c', { d: { stringValue: 'x' } }), 'wrong type');
  refused(await put('c', { d: { bytesValue: Buffer.alloc(1000001).toString('base64') } }), 'too much');
  refused(await put('c', { more: { stringValue: 'x' } }), 'unknown field');
  refused(await put('c', { by: { stringValue: ben.localId } }), 'other name');
  refused(await put('c', {}, { at: false }), 'no time');
  assert.equal((await put('c')).status, 200);
  assert.equal((await write(t, me, { in: 'photos', id: 'c', verb: 'delete' })).status, 200);
  assert.equal((await request('GET', '/workspaces/one/photos/c', null, t)).status, 404);
  assert.equal((await request('GET', '/workspaces/one/items', null, t)).status, 200);
  refused(await write(t, me, { in: 'items' }), 'old place');
});
