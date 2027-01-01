// One system for everything that has a name, settled on 30 Dec 2026 and not to be changed once numbers stand on real wood: one or two
// letters and up to three digits, no two the same, and none is ever given twice, also not when its piece or project is long gone.
//   P43   a piece in stock, whole sheet or offcut: a letter for the kind of wood and a number that runs across all of them.
//         An offcut gets a new one. This is the number to write on the wood.
//   MB2   a cut that is reserved, with the letters of its project, see "Labels" in projects.js.
// So the number alone is enough to tell two pieces apart, and the letter keeps it from looking like a measurement.
//   M33-2 the second of several alike in one entry, which share the number in front, see endings.js.
// A piece keeps its number for good, even when its material is corrected later, because that is what stands on the wood.
// state.lastNo remembers the last number given, through removing a piece, undo and loading a backup.
// After 999 comes a second letter: the thousandth is MX1 or PX1, the next thousand MZ1. Projects never get such a pair, see sheetPair().
const LETTERS = { mdf: 'M', ply: 'P', ply3: 'P', solid: 'S', chip: 'C', white: 'C', osb: 'O' };
const MOST_NUMBER = 999,
  ROUNDS = ['', 'X', 'Z', 'Q', 'Y', 'J'];
const sheetPair = (letters) => /^[MPSCOX][XZQYJ]?$/.test(letters);
const isNumber = (no) => typeof no === 'string' && /^[MPSCOX][XZQYJ]?\d{1,6}$/.test(no);
const digitsOf = (no) => {
  if (!isNumber(no)) return 0;
  const [, , round, n] = no.match(/^(.)(\D?)(\d+)$/);
  return ROUNDS.indexOf(round) * MOST_NUMBER + +n;
};
// While syncing, each device has numbers of its own to give out, see sync.js. '' = none left until the next connection.
const newNumber = (m) => {
  const highest = Math.max(state.lastNo || 0, ...state.stock.map((p) => digitsOf(p.no))),
    n = state.sync ? takeNumber('#') : highest + 1;
  if (!n) return '';
  state.lastNo = Math.max(highest, n);
  const round = ROUNDS[Math.floor((n - 1) / MOST_NUMBER)];
  return (LETTERS[woodKind(m)] || 'X') + (round === undefined ? n : round + (((n - 1) % MOST_NUMBER) + 1));
};
// for stock saved before there were numbers, backups, and what was added while there were none left. Returns how many were given
function numberStock() {
  const taken = new Set();
  let given = 0;
  for (const p of state.stock) {
    if (!isNumber(p.no) || taken.has(digitsOf(p.no))) {
      p.no = newNumber(p.m);
      if (p.no) given++;
    }
    if (p.no) taken.add(digitsOf(p.no));
  }
  return given;
}
const plateHtml = (p) =>
  p.no ? `<span class="plate"><span class="vh">${tr('Number')} </span>${shortLabel(p)}</span>` : '';
