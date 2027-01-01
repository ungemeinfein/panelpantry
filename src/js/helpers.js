// Small tools without any knowledge of the app.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const escNoBreak = (s) => esc(s).replace(/-/g, '\u2011'); // no line break inside "3-ply"
const toNumber = (x) => {
  const n = parseFloat(
    String(x)
      .replace(/^\s*M(?=\d)/i, '')
      .replace(',', '.'),
  );
  return n > 0 ? n : 0;
};
// A price as typed, with a comma or a point: 42,50 or 1.234,50. NaN for anything unclear, such as 1.234, so no price is ever guessed.
const readPrice = (x) => {
    let t = String(x).replace(/[\s€]/g, '');
    if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t) || /^\d{1,3}(,\d{3})+\.\d{1,2}$/.test(t))
      t = t.slice(0, -3).replace(/[.,]/g, '') + t.slice(-3);
    return /^\d{1,6}([.,]\d{1,2})?$/.test(t) ? parseFloat(t.replace(',', '.')) : NaN;
  },
  // written the way his supplier does: 1.234,50
  thousands = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.'),
  priceText = (n) =>
    n === undefined
      ? ''
      : n
          .toFixed(2)
          .replace(/^\d+/, thousands)
          .replace(/\.(\d\d)$/, ',$1');
// For everything that gets an id: no two alike, also not on two devices that are both offline, and later ones are higher. Never use
// "the highest one + 1". Data from before 0.36 still has ids like 1, 2, 3; joining a shared list gives them new ones, see sync.js.
let lastId = 0;
const newId = () => (lastId = Math.max(lastId + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000)));
const unique = (a) => [...new Set(a)],
  sortedUnique = (a) => unique(a).sort((x, y) => x - y);
const matchName = (list, n) =>
  list.find((x) => [x, nameShown(x)].some((y) => y.toLowerCase() === n.toLowerCase())) || n; // "mdf" typed by hand is still "MDF"
const MOST = 200, // of one piece, in stock or in a search
  MOST_TEXT = tr`${MOST} pieces is the most`;
const MOST_SUPPLY = 999; // of one kind of hardware or paint
const MOST_ML = 1e6, // of a bucket
  MOST_TIN = 1000, // paint up to here comes in a tin until he says otherwise, more of it in a bucket
  MOST_CAN = 1000, // of a spray can, bigger ones are not made
  MOST_LEN = 2000, // of a screw, and its thickness
  MOST_D = 30,
  MOST_PITCH = 6, // from one turn of a thread to the next
  MOST_PER = 9999; // screws in one box
const oneDecimal = (x) => Math.round(toNumber(x) * 10) / 10;
const upperFirst = (t) => t[0].toUpperCase() + t.slice(1),
  lowerFirst = (t) => (language === 'de' ? t : t[0].toLowerCase() + t.slice(1));
const mmText = (t) => (t ? decimal(toNumber(t)) + ' mm' : '');
// "A and B"
const andList = (a) => a.join(` ${tr('and')} `);
const piecesText = (n) => trN(n, '1 piece', '{0} pieces');
const reducedMotion = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
