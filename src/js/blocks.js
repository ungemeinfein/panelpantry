// Numbers for labels while syncing (state.sync, see sync.js). Two devices without a connection must never give out the same one, so each takes a block of them in advance
// and the server only remembers how far they are given out. That leaves gaps, which don't matter.

const BLOCK = { '#': [30, 20], other: [40, 20] }; // how many it takes at once, and when it gets the next ones
const blockSize = (k) => BLOCK[k] || BLOCK.other;
const numbersLeft = (k) => sum(state.sync.blocks[k] || [], ([from, to]) => to - from + 1);
// the next number of this device, or 0 if it has none left; then the label comes with the next connection
function takeNumber(k) {
  const b = state.sync.blocks[k] || [];
  while (b.length && b[0][0] > b[0][1]) b.shift();
  return b.length ? b[0][0]++ : 0;
}
// letters that only this device knows so far can't be used up elsewhere
const countedOnline = (letters) => !!state.sync?.base['c:' + letters];
const givenOnline = (k) => (countedOnline(k) ? JSON.parse(state.sync.base['c:' + k].v).n : 0),
  usedUpOnline = (k) => givenOnline(k) + BLOCK.other[0] > MOST_NUMBER && !numbersLeft(k);
// which numbers to ask for: [key, first, last]
function blocksToTake() {
  const out = [],
    ask = (k, highest) => {
      const [size, least] = blockSize(k);
      if (numbersLeft(k) >= least && countedOnline(k)) return;
      const n = Math.max(highest, givenOnline(k));
      if (k !== '#' && n + size > MOST_NUMBER) return;
      out.push([k, n + 1, n + size]);
    };
  ask('#', Math.max(countedOnline('#') ? 0 : state.lastNo || 0, ...state.stock.map((p) => digitsOf(p.no))));
  for (const letters of unique(state.projects.filter((pr) => !pr.loose && !pr.done && pr.let).map((pr) => pr.let)))
    ask(letters, state.given[letters] || 0);
  return out;
}
