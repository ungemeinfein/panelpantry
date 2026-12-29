// The number to write on the wood, like P43: a letter for the kind of wood and a number that runs across all of them.
// So the number alone is enough to tell two pieces apart, and the letter keeps it from looking like a measurement.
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
// "P43", said or typed; null when it is something else
const spokenNumber = (text) => {
  const a = /^(?:number |piece )?([mpscox])[ -]?(\d{1,6})[.!?]?$/i.exec(text);
  return a && a[1].toUpperCase() + +a[2];
};
const plateHtml = (p) => (p.no ? `<span class="plate"><span class="vh">Number </span>${p.no}</span>` : '');
