// Opening the app again: soon after, it is where it was; later it starts on the home screen, with a way back to a half-entered piece.

const AWAY_MS = 5 * 60e3; // a look at the camera or a message is shorter than this
const noteLeaving = () => {
  try {
    localStorage.setItem(STORAGE_KEY + '-seen', Date.now());
  } catch {}
};
const awayForLong = () => {
  try {
    const seen = +localStorage.getItem(STORAGE_KEY + '-seen');
    return seen > 0 && Date.now() - seen > AWAY_MS;
  } catch {
    return false;
  }
};
// a piece that was typed in but not saved, with everything needed to go on with it
const unsavedPiece = () => {
  const f = state.form;
  return f && f.m && !(f.id && JSON.stringify(f) === JSON.stringify(pieceById(f.id)))
    ? { form: f, used: state.used, job: state.job, hist: state.hist, v: state.v, flow: state.flow }
    : null;
};
function startAtHome() {
  const draft = unsavedPiece() || state.undo?.draft;
  // stays: waits on the home screen instead of fading after a few seconds
  state.undo = draft
    ? {
        text: `${draft.form.id ? 'Changes to' : draft.form.left ? 'Offcut of' : 'New piece of'} ${draft.form.m} not saved.`,
        draft: { find: { ...state.find }, ...draft },
        stays: 1,
      }
    : null;
  Object.assign(state, { v: 'home', hist: [], form: null, used: null, job: 0, err: '' });
}
addEventListener('pagehide', noteLeaving);
// Before update.js looks for a new version, whose reload would count as leaving just now
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return noteLeaving();
  if (!state || !awayForLong()) return;
  noteLeaving();
  const open = document.querySelector('dialog[open]');
  open?.close();
  // closing a dialog first takes its own step out of the history
  setTimeout(
    () => {
      startAtHome();
      render();
    },
    open ? 200 : 0,
  );
});
