// The page behind a shared link: one piece, with the drawing that can be turned and all its facts. Whoever gets the link needs neither
// the app nor an account.
//
// Everything on it comes out of the link itself, see pieceLink() in ../js/share-link.js, from the part after #, which browsers never
// send to a server. So nothing about the stock is stored or listed anywhere, and nobody finds a piece without having been sent its
// link. In return the page shows the piece as it was when it was shared, has no photo, and can't be taken back, just like a picture.
//
// It must never touch what the app has saved: both live on the same address. Anybody can write such a link, so all of it is checked.

const piece = readPieceLink(location.hash);
// what the drawing asks for, see ../js/state.js
const state = { stock: piece ? [piece] : [], real: 0 };

function showPiece(p) {
  if (!p) {
    $('view').className = 'empty';
    $('view').innerHTML =
      `<div class="card"><header><h1>${tr('This link is incomplete')}</h1></header><dl><div><dd>${tr('Please ask for it again.')}</dd></div></dl></div>`;
    return;
  }
  const facts = [
    [tr('Material'), esc(nameShown(p.m))],
    [tr('Thickness'), mmText(p.t)],
    [p.q > 1 ? tr('Area of each') : tr('Area'), `${decimal((area(p) / 1e6).toFixed(2))} m²`],
    [tr('How many'), piecesText(p.q)],
    ...(showsGrain(p.m) ? [[tr('Grain'), upperFirst(grainSide(p))]] : []),
    ...(p.re ? [[tr('Origin'), tr('Reclaimed')]] : []),
  ];
  document.title = `${nameShown(p.m)}, ${longSide(p)} × ${shortSide(p)} × ${mmText(p.t)}`;
  $('view').innerHTML =
    `<canvas class="box" data-p="${p.id}" data-big="1"${stackStyle(p, 1)} role="img" aria-label="${tr('Drawing of the piece, which can be turned')}"></canvas><div class="card"><header>${p.no ? `<span class="no">${esc(p.no)}</span>` : ''}<h1>${longSide(p)} × ${shortSide(p)} <small>mm</small></h1></header><dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>${p.day ? `<p class="asof">${tr`As of ${new Date(p.day).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })}`}</p>` : ''}`;
  paintDrawings(true);
}
showPiece(piece);
addEventListener('hashchange', () => location.reload());
