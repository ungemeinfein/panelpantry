// The number to write on the wood, like P43: a letter for the kind of wood and a number that runs across all of them.
// So the number alone is enough to tell two pieces apart, and the letter keeps it from looking like a measurement.
// Several alike in one entry share one.
// A piece keeps its number for good, even when its material is corrected later, because that is what stands on the wood.
// No number is given twice, also not after removing a piece, undo or loading a backup; state.lastNo remembers the last one.
const LETTERS = { mdf: 'M', ply: 'P', ply3: 'P', solid: 'S', chip: 'C', white: 'C', osb: 'O' };
const isNumber = (no) => typeof no === 'string' && /^[MPSCOX]\d{1,6}$/.test(no);
const digitsOf = (no) => (isNumber(no) ? +no.slice(1) : 0);
const newNumber = (m) => {
  state.lastNo = Math.max(state.lastNo || 0, ...state.stock.map((p) => digitsOf(p.no))) + 1;
  return (LETTERS[woodKind(m)] || 'X') + state.lastNo;
};
// for samples, stock saved before there were numbers, and backups
function numberStock() {
  const taken = new Set();
  for (const p of state.stock) {
    if (!isNumber(p.no) || taken.has(digitsOf(p.no))) p.no = newNumber(p.m);
    taken.add(digitsOf(p.no));
  }
}
// On trial: a switch in the menu hides the numbers everywhere. Pieces keep theirs and new ones still get one, so nothing is lost by trying.
const showsNumbers = () => !state.noNumbers;
const plateHtml = (p) =>
  p.no && showsNumbers() ? `<span class="plate"><span class="vh">Number </span>${p.no}</span>` : '';
