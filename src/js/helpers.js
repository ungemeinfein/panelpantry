const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const escNoBreak = (s) => esc(s).replace(/-/g, '\u2011'); // no line break inside "3-ply"
const toNumber = (x) => {
  const n = parseFloat(String(x).replace(',', '.'));
  return n > 0 ? n : 0;
};
const unique = (a) => [...new Set(a)],
  sortedUnique = (a) => unique(a).sort((x, y) => x - y);
const matchName = (list, n) => list.find((x) => x.toLowerCase() === n.toLowerCase()) || n; // "mdf" typed by hand is still "MDF"
