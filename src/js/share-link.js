// A link that carries a piece in itself, written by the app (share.js) and read by the page it opens (../piece/piece.js).
// m material, t thickness, l and w sizes in mm, q how many, no = its number, g 1 = grain across, re 1 = reclaimed, d the day.
// Links stay in chats for years: a letter may be added here, but none may change its meaning.
const pieceLink = (p, q) => {
  const said = {
    m: p.m,
    t: p.t,
    l: longSide(p),
    w: shortSide(p),
    q,
    no: shortLabel(p),
    g: p.g ? 1 : '',
    re: p.re ? 1 : '',
    d: dayOf(),
  };
  return `${new URL(PIECE_PAGE, location.href)}#${new URLSearchParams(Object.entries(said).filter(([, v]) => v))}`;
};
// null for anything that isn't a piece
const readPieceLink = (hash) => {
  const said = new URLSearchParams(hash.replace(/^#/, '')),
    size = (k, most) => {
      const n = toNumber(said.get(k));
      return n <= most ? n : 0;
    },
    p = {
      id: 1,
      m: (said.get('m') || '').trim().slice(0, 60),
      t: size('t', 500),
      l: size('l', 20000),
      w: size('w', 20000),
      q: Math.floor(size('q', MOST)) || 1,
      no: /^[A-Z]{1,3}\d{1,6}(-\d{1,5})?$/i.test(said.get('no')) ? said.get('no') : '',
      ends: [], // the number is shown just as it came
      day: /^\d{4}-\d\d-\d\d$/.test(said.get('d')) && Date.parse(said.get('d')) ? said.get('d') : '',
    };
  if (said.get('g') === '1') p.g = 1;
  if (said.get('re') === '1') p.re = 1;
  return p.m && p.t && p.l && p.w ? p : null;
};
