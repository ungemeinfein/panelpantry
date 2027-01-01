// One item of a list, the same in every list of the app. Whatever opens is a card of its own (cardText), built like the top of a piece's
// page: thin lines instead of many text styles tell its facts apart. Each thing has one place:
//
//   +--------------------------------------------+
//   |     | LABEL Title                      ... |   head: what it is called and how big it is
//   |     |--------------------------------------|
//   |     | what it is          |                |   material and thickness, how many buckets, or the name of a part
//   |[box]|---------------------|     picture    |
//   |     | a fact   | a fact   |     or side    |   where it is, whose it is; what belongs together shares a cell: sideBySide()
//   |     |--------------------------------------|
//   |     | reserved for, note, tags             |   foot: one strip each, only when there is something to know
//   +--------------------------------------------+
//
// What is only ticked or read, and the cuts on the page of a piece, are lines on one card they share (itemText), without a picture: there
// is little on them, and they are read from top to bottom. The same things come in the same order.
//
// What a tap does is the same everywhere too:
//   - It opens the item. Only the box ticks it.
//   - Three dots, top right, are on everything that can be used, reserved or changed without opening it: pieces of the stock,
//     reserved cuts, hardware and paint, projects, in every list that shows them. What has no page of its own opens these options on a tap too.
//   - On a screen that asks something ("Which did you cut?", "Reserve from my stock") the box is the answer, so there are no dots.
//     Where nothing can be opened, the whole row ticks.
//   - Parts of a project have no dots: one tap opens the very screen where all of that is done.
//   - On the maintenance checklist the whole row ticks. What is ticked is struck through (kind: 'ticked'), as on the shopping list.
//   - The shopping list is the one place where what opens is still a line (apart: 0): it is a plain list to read from top to bottom.
//     How many to buy stands in front, and can be changed behind the three dots.
//
// How many alike there are is a fact like the others, only for more than one: "2 pieces" beside the material or thickness on a card, a
// plain 2× at the right of a line.
//
// Not items, on purpose: receipts (tiles, the picture is what he recognises), answers to a question (buttons) and the fields of
// "Materials and locations". The big cards of Find and of a project (resultCard, sheetCard) show where to cut, so they have
// a big drawing below, but the same text above it: bigCard().
// Which list shows what: docs/list-items.md

// labels = numbers in front of the title; name = the title is words and may break, a size never does
const itemText = ({ labels = '', title, name, what = '', facts = [], extra = '' }) => {
  const lines = facts.filter(Boolean),
    rest = `${what ? `<span class="what">${what.replace(/ mm(?=<|$)/, '\u00a0mm')}</span>` : ''}${lines.length ? `<span class="facts">${lines.map((x) => `<span>${x}</span>`).join('')}</span>` : ''}${extra}`;
  return `<span class="head">${labels}<b${name ? ' class="name"' : ''}>${title}</b></span>${rest ? `<span class="text">${rest}</span>` : ''}`;
};
// Where each cell of a card stands: two to a row, and what has nobody beside it takes the whole row. Each cell draws its own line, so an
// empty place would break it. whole = for each cell, whether it always takes a whole row. Every card with thin lines asks here
const inPairs = (whole) => {
  let open = false; // the place at the right is waiting for the next one
  return whole.map((w, i) => {
    if (open) {
      open = false;
      return 'right';
    }
    open = !w && i + 1 < whole.length && !whole[i + 1];
    return open ? 'left' : 'wide';
  });
};
// the same on a card of its own; big = above a big drawing, where all of it can stand in pairs
const cardText = ({ labels = '', title, name, what = '', facts = [], extra = '', amount }, { pic, big } = {}) => {
  const first = what && `<span class="what">${what.replace(/ mm(?=<|$)/, '\u00a0mm')}</span>`,
    alike = amount > 1 && `<span>${piecesText(amount)}</span>`,
    rest = facts.filter(Boolean).map((x) => `<span>${x}</span>`),
    pairs = (a) => {
      const places = inPairs(a.map(() => false));
      return a.map((x, i) => (places[i] === 'wide' ? x.replace('<span', '<span data-wide') : x)).join('');
    },
    top = [first, alike].filter(Boolean),
    cells = big ? pairs([...top, ...rest]) : pairs(top) + (pic ? rest.map((x) => pairs([x])).join('') : pairs(rest));
  return `<span class="head">${labels}<b${name ? ' class="name"' : ''}>${title}</b></span>${cells || pic ? `<span class="body"><span class="cells">${cells}</span>${pic ? `<span class="pic">${pic}</span>` : ''}</span>` : ''}${extra ? `<span class="foot">${extra}</span>` : ''}`;
};
// the text above the big drawing in Find and in a project
const bigCard = (text, id, rest) =>
  `<li class="apart"><div class="piece card" ${id}><button>${cardText(text, { big: 1 })}${rest}`;
const tagsHtml = (tags, c = '') =>
  tags.length
    ? `<span class="tags">${tags.map((t) => `<span class="tag${c && ` ${c}`}">${t}</span>`).join('')}</span>`
    : '';
// facts that belong together share a cell
const sideBySide = (...facts) => {
  const all = facts.filter(Boolean);
  return all.length > 1 ? `<span class="from">${all.map((x) => `<span>${x}</span>`).join('')}</span>` : all[0] || '';
};
const tickBox = (on) => `<i class="tickbox">${on ? icon('tick') : ''}</i>`;
const dotsButton = (a, v, label, { n, id } = {}) =>
  isGuest()
    ? ''
    : `<button class="more"${id ? ` id="${id}"` : ''} data-a="${a}" data-v="${v}"${n === undefined ? '' : ` data-n="${n}"`} aria-label="${tr`Options for ${label}`}">${icon('menu')}</button>`;

// Besides the text:
//   open  [action, v, n] of a tap on the item; without it and without a box it is only there to read
//   tick  { a, v, on, label, id, off }: a box at the left. off = can't be ticked now
//   pic   the small drawing or picture, on a card of its own
//   side  what stands at the right of a line: a button or a number; without it the amount
//   amount how many alike
//   dots  from dotsButton()
//   count how many to buy, in front of a line instead of a box: there the number is what matters most
//   apart a card of its own: by itself for whatever opens
const listItem = ({ id, open, tick, pic, side, dots = '', kind = '', apart = !!open, amount, count, ...text }) => {
  const picks = tick && `data-a="${tick.a}" data-v="${esc(tick.v)}" role="checkbox" aria-checked="${!!tick.on}"${tick.off ? ' disabled' : ''}`, // prettier-ignore
    box = tick ? tickBox(tick.on) : count ? `<i class="count">${count}×</i>` : '',
    right = side || (amount > 1 ? `<span class="amount" aria-label="${tr`${amount} of these`}">${amount}×</span>` : ''),
    tag = open || tick ? 'button' : 'div',
    does = open
      ? ` data-a="${open[0]}" data-v="${esc(open[1])}"${open[2] === undefined ? '' : ` data-n="${open[2]}"`}`
      : tick
        ? ` ${picks}`
        : '';
  return `<li${apart ? ' class="apart"' : ''}>${open && tick ? `<button class="tick" id="${tick.id}" ${picks} aria-label="${tick.label}">${box}</button>` : ''}<${tag} class="piece${tick || count ? ' boxed' : ''}${kind ? ` ${kind}` : ''}"${id ? ` id="${id}"` : ''}${does}>${open && tick ? '' : box}${apart ? cardText({ ...text, amount }, { pic }) : `${itemText(text)}${right ? `<span class="side">${right}</span>` : ''}`}</${tag}>${dots}</li>`;
};
const listHtml = (items) => `<ul class="rows">${items.join('')}</ul>`;
