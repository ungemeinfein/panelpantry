// What somebody sees who has nothing here yet: not signed in, and nothing of his own on this device. One page that says what the app is
// for, with the way in. Whoever has entered something without signing in keeps the whole app: his stock is never locked away.
//
//   state.local 1   this device has been used without signing in; it stays, even when the last piece is gone, until he signs out

// What is on this device and would have to be brought into an account, in words, the most important first
function ownThings() {
  const { stock, projects, supplies, extras, uses, tasks, mats, locs } = state,
    many = (n, one, more) => n && `${n} ${n === 1 ? one : more}`,
    known = (now, start) => now.every((x) => start.some((y) => canon(x) === canon(y))),
    loose = projects.filter((pr) => pr.loose).flatMap((pr) => pr.parts).length;
  return [
    stock.length && piecesText(countPieces(stock)),
    many(supplies.length, 'item of hardware or paint', 'items of hardware or paint'),
    projects.some((pr) => !pr.loose) && projectsText(projects.filter((pr) => !pr.loose).length),
    many(extras.length + loose, 'item on the shopping list', 'items on the shopping list'),
    many(
      tasks.filter((x) => !STARTER_TASKS[x.id] || x.last).length,
      'entry of the checklist',
      'entries of the checklist',
    ),
    uses.length && 'list of used wood',
    !(known(mats, startMaterials()) && known(locs, startLocations())) && 'materials and locations',
  ].filter(Boolean);
}
const isVisitor = () => !!SYNC && !state.sync && !state.local;
const VISITOR_SCREENS = ['home', 'sync', 'join', 'load', 'news', 'invited', 'privacy'];
// after anything that replaces what is on this device as a whole
const noteLocal = () => {
  if (!state.sync && (ownThings().length || state.receipts.length)) state.local = 1;
};

const visitorPage = () => ({
  h: `<div class="visitor"><h1>${LOGO}</h1><div><h2>Know what wood you have, and where it is.</h2><p class="soft">Say which size you need, and see which offcut in your workshop it fits on.</p></div>${exampleDrawing(referenceKey(), 'Example of a board')}<p class="soft">Accounts are by invitation for now.</p>${guestRows() && setCard(guestRows(), 'Where you are a guest')}${privacyLink()}</div>`,
  b:
    (inviteHere() ? actionButton('page', 'invited', 'Use my invitation') : '') +
    actionButton('page', 'sync', 'Sign in', 'main'),
});
// on the page for signing in: somebody who moves to a new phone may only have a backup
const visitorBackup = () =>
  isVisitor()
    ? setCard(
        '<label class="setrow"><span>Load a backup<small>From a phone where nobody was signed in</small></span><input type="file" accept=".json,application/json" id="restore"></label>',
        'No account?',
      )
    : '';
