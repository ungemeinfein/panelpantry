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
  if (f?.more && !toNumber(f.w)) return null; // "Add another", and then nothing more to add
  return f && f.m && !(f.id && JSON.stringify(f) === JSON.stringify(pieceById(f.id)))
    ? { form: f, used: state.used, job: state.job, hist: state.hist, v: state.v, flow: state.flow }
    : null;
};
// without a name yet: a size of his own, or the question after it answered. The size that was filled in is no answer
const begunPaint = (sup) => sup && inPaint(sup) && toNumber(sup.amt) > 0 && (!sup.usual || !!sup.type || !!sup.base);
// the same for hardware or paint
const unsavedSupply = () => {
  const { sup, hist, v, flow, tab } = state;
  if (!SUPPLY_STEPS.includes(v) || !(sup?.name.trim() || begunPaint(sup))) return null;
  const { was, ...now } = sup;
  return was && was === JSON.stringify(now) ? null : { sup, hist, v, flow, tab };
};
const draftText = ({ form, sup }) =>
  sup
    ? sup.id
      ? tr`Changes to ${sup.name.trim()} not saved.`
      : sup.name.trim()
        ? tr`${sup.name.trim()} not saved.`
        : tr('New paint not saved.')
    : form.id
      ? tr`Changes to ${nameShown(form.m)} not saved.`
      : form.left
        ? tr`Offcut of ${nameShown(form.m)} not saved.`
        : tr`New piece of ${nameShown(form.m)} not saved.`;
function startAtHome() {
  const draft = unsavedSupply() || unsavedPiece() || state.undo?.draft;
  // stays: waits on the home screen instead of fading after a few seconds
  state.undo = draft
    ? {
        text: draftText(draft),
        draft: { find: { ...state.find }, ...draft },
        stays: 1,
      }
    : null;
  Object.assign(state, { tab: 'wood', v: 'home', hist: [], form: null, sup: null, used: null, job: 0, err: '' });
}
// The photo on the home screen settles into place when the app is opened, not on every way back to it: the class goes with the
// animation, also when that is cut short by leaving the screen.
function arrive() {
  if (state.v !== 'home' || isVisitor()) return;
  const { classList } = document.documentElement,
    over = (e) => {
      if (e.animationName !== 'arrive') return;
      classList.remove('arriving');
      for (const type of ['animationend', 'animationcancel']) $('phone').removeEventListener(type, over);
    };
  greetWithFact();
  classList.add('arriving');
  for (const type of ['animationend', 'animationcancel']) $('phone').addEventListener(type, over);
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
      arrive();
      render();
    },
    open ? 200 : 0,
  );
});
