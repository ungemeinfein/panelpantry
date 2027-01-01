// Searching a list for a word or a number, in My stock, My hardware, My paint and the colour fan. A second way in for when browsing and filtering don't
// lead there, such as a number read off the wood, so it is only an icon in the bar until it is tapped.
//
//   txt   in state.sf for wood, in the filter of its list for hardware and paint: what is typed, null = the field is closed
//
// Every word typed has to be in the item, in any order: "birch 12", "P10", "1600 x 1250".

const searchAt = () => (state.v === 'fan' ? fanState() : state.v === 'supplies' ? supplyFilter() : state.sf);
const wordsIn = (text) =>
  String(text)
    .toLowerCase()
    .replace(/\u00ad/g, '') // where a long word may break
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/(\d)\s*(?:[x×*]|by|mal)\s*(?=\d)/g, '$1 ')
    .replace(/(\d)\s*(mm|ml|l)\b/g, '$1')
    .replace(/(^|\s)([a-z]{1,2} ?\d{1,3}) ?- ?(\d+)/g, '$1$2.$3') // M33-2 stays one word
    .replace(/(^|\s)([a-z]{1,2}) (?=\d{1,3}(\s|$))/g, '$1$2') // "P 10" is the number P10
    .split(/[^\p{L}\p{N}.]+/u)
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);
const isNumberWord = (w) => /^[a-z]{1,2}\d{1,3}$/.test(w),
  isLabel = (w) => /^[a-z]{1,2}\d{1,3}(\.\d+)?$/.test(w);
// A short number has to be the whole one, or 12 would also find 1250. Of a word the beginning will do.
const hasWord = (all, w) =>
  /^\d/.test(w) ? all.some((x) => x === w || (w.length > 2 && x.startsWith(w))) : all.some((x) => x.startsWith(w));
// textOf = everything about an item that can be searched for
function searchIn(list, textOf, text) {
  const wanted = wordsIn(text || '');
  if (!wanted.length) return list;
  // a number and nothing else, 10, can also be the one of P10
  const alone = /^\s*\d{1,3}\s*$/.test(text) && wanted[0],
    fits = (all) =>
      wanted.every((w) => hasWord(all, w)) ||
      (alone && all.some((x) => isNumberWord(x) && x.replace(/\D/g, '') === alone));
  let hits = list.map((x) => [x, wordsIn(textOf(x))]).filter(([, all]) => fits(all));
  // P1 means P1 and not P10, as soon as there is one
  for (const w of wanted.filter(isLabel)) {
    const exact = hits.filter(([, all]) => all.includes(w));
    if (exact.length) hits = exact;
  }
  return hits.map(([x]) => x);
}
const pieceWords = (p) =>
  [
    ...[
      p.no,
      ...endsOf(p).map((e) => p.no && `${p.no}-${e}`),
      p.m,
      nameShown(p.m),
      /^ply/.test(woodKind(p.m)) && 'plywood',
      p.t,
      p.l,
      p.w,
    ],
    ...[p.loc, nameShown(p.loc), p.note, p.re && `reclaimed ${tr('Reclaimed')}`, p.off && `offcut ${tr('Offcut')}`],
  ]
    .filter(Boolean)
    .join(' ');
// also the numbers of the cuts that are reserved on it, and whom they are for
const stockWords = (p) =>
  [pieceWords(p), ...onPiece(p.id).flatMap((x) => [x.label, x.pr.loose ? '' : x.pr.name])].join(' ');
const supplyWords = (s) =>
  [
    supplyName(s),
    colourText(s),
    isRal(s.ral) && ralOther(s.ral),
    s.ral === CLEAR && 'transparent',
    typeName(s),
    sheenName(s),
    BASES[s.base],
    CONTAINERS[s.k],
    kindName(s),
    HARDWARE[hardwareKind(s)]?.hint,
    headName(s),
    driveName(s),
    driveName(s) && DRIVES[s.drive][2],
    s.loc,
    s.no,
    s.note,
    ...(s.eans || []),
  ]
    .filter(Boolean)
    .join(' ');

const searchHtml = () => {
  const { txt } = searchAt(),
    hint =
      state.v === 'fan'
        ? tr('RAL number or name')
        : state.v === 'supplies'
          ? tr('Name, number or note')
          : tr('Number, material or note');
  return typeof txt === 'string'
    ? `<div class="search"><input type="text" id="n-search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" maxlength="60" value="${esc(txt)}" placeholder="${hint}" aria-label="${tr`Search: ${hint}`}"><button id="endsearch" data-a="endsearch" aria-label="${tr('Close the search')}">${icon('clear')}</button></div>`
    : '';
};
const searchButton = () => `<button id="search" data-a="search"><span class="vh">${tr('Search the list')}</span>${icon('find')}</button>`; // prettier-ignore

Object.assign(actions, {
  search() {
    searchAt().txt ??= '';
    render();
    $('n-search').focus();
  },
  endsearch() {
    searchAt().txt = null;
    render();
  },
});
// The list follows every letter. Only what depends on it is replaced, so the field and the phone's keyboard stay as they are.
document.addEventListener('input', (e) => {
  if (e.target.id !== 'n-search') return;
  searchAt().txt = e.target.value;
  const fresh = document.createElement('template');
  fresh.innerHTML = screens[state.v]().h;
  for (const part of ['#hits', '.links.sort'])
    document.querySelector(`#view ${part}`).innerHTML = fresh.content.querySelector(part).innerHTML;
  $('view').scrollTop = 0;
  paintDrawings();
  placeDeck();
  save();
});
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'n-search' && e.key === 'Enter') e.target.blur();
});
