// Firebase's own test server on this computer (see "test:sync" in package.json). Nothing here ever reaches the real one.
export const PROJECT = 'demo-pantry';
const AUTH = 'http://127.0.0.1:9099',
  DATA = `http://127.0.0.1:8085/v1/projects/${PROJECT}/databases/(default)/documents`;
export const SYNC = {
  project: PROJECT,
  key: 'test',
  signIn: `${AUTH}/identitytoolkit.googleapis.com/v1`,
  token: `${AUTH}/securetoken.googleapis.com/v1`,
  data: 'http://127.0.0.1:8085/v1',
};
export const PASSWORD = 'only-for-tests';
const call = async (url, method, body, token) => {
  const r = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    ...(body && { body: JSON.stringify(body) }),
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
// a request as somebody: token of a person, 'owner' = past the rules, like the Firebase console, or none
export const request = (method, path, body, token) => call(DATA + path, method, body, token);
export const newPerson = async (email) =>
  (await call(`${SYNC.signIn}/accounts:signUp?key=test`, 'POST', { email, password: PASSWORD, returnSecureToken: true })).body; // prettier-ignore
export const signIn = async (email) =>
  (await call(`${SYNC.signIn}/accounts:signInWithPassword?key=test`, 'POST', { email, password: PASSWORD, returnSecureToken: true })).body; // prettier-ignore
// the test server, unlike the real one, doesn't sign anybody out for a new password, so this stands for both
export const switchOff = (uid) =>
  call(`${SYNC.signIn}/projects/${PROJECT}/accounts:update`, 'POST', { localId: uid, disableUser: true }, 'owner');
// opens the link in the last message to this address, as the person would
export const confirmEmail = async (email) => {
  const { oobCodes } = await (await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).json(),
    { oobCode } = oobCodes.filter((x) => x.email === email && x.requestType === 'VERIFY_EMAIL').at(-1);
  return call(`${SYNC.signIn}/accounts:update?key=test`, 'POST', { oobCode });
};
export const askToConfirm = (idToken) =>
  call(`${SYNC.signIn}/accounts:sendOobCode?key=test`, 'POST', { requestType: 'VERIFY_EMAIL', idToken });
// may invite people to a stock of their own: a field that is only ever set in the console
export const setMayInvite = (ws) =>
  request('PATCH', `/workspaces/${ws}?updateMask.fieldPaths=mayInvite`, { fields: { mayInvite: { booleanValue: true } } }, 'owner'); // prettier-ignore
export const setWorkspace = (ws, members) =>
  request('PATCH', `/workspaces/${ws}`, { fields: { name: { stringValue: 'Test workshop' }, members: { arrayValue: { values: members.map((x) => ({ stringValue: x })) } } } }, 'owner'); // prettier-ignore
export const itemsOf = async (ws, place = 'shared') => {
  const out = [];
  let page = '';
  do {
    const { body } = await request('GET', `/workspaces/${ws}/${place}?pageSize=300${page && `&pageToken=${page}`}`, null, 'owner'); // prettier-ignore
    out.push(...(body.documents || []));
    page = body.nextPageToken;
  } while (page);
  return out.map((d) => ({
    key: decodeURIComponent(d.name.split('/').pop()),
    gone: d.fields.gone.booleanValue,
    v: d.fields.v.stringValue ? JSON.parse(d.fields.v.stringValue) : null,
  }));
};
export const photosOf = async (ws) =>
  ((await request('GET', `/workspaces/${ws}/photos?pageSize=300`, null, 'owner')).body.documents || []).map((d) => `data:${d.fields.type.stringValue};base64,${d.fields.d.bytesValue}`); // prettier-ignore
export const clearAll = async () => {
  await fetch(`http://127.0.0.1:8085/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' }); // prettier-ignore
  await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE', headers: { authorization: 'Bearer owner' } }); // prettier-ignore
};
