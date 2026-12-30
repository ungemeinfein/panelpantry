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
//     reserved cuts, hardware and paint, in every list that shows them. What has no page of its own opens these options on a tap too.
//   - On a screen that asks something ("Which did you cut?", "Reserve from my stock") the box is the answer, so there are no dots.
//     Where nothing can be opened, the whole row ticks.
//   - Projects and parts have no dots: one tap opens the very screen where all of that is done.
//   - On the shopping list, as on the maintenance checklist, the whole row ticks. What is ticked is struck through (kind: 'ticked').
//
// The amount is always the same badge, only for more than one: on the drawing, else at the right, and in the second line where the
// right is taken by a button or the item is a big card.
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
// the same on a card of its own
const cardText = ({ labels = '', title, name, what = '', facts = [], extra = '' }, pic, side) => {
  const all = facts.filter(Boolean),
    cells = `${what ? `<span class="what">${what.replace(/ mm(?=<|$)/, '\u00a0mm')}</span>` : ''}${all
      .map((x) => `<span class="cell">${x}</span>`)
      .join('')}`;
  return `<span class="head">${labels}<b${name ? ' class="name"' : ''}>${title}</b></span>${cells || pic || side ? `<span class="body"><span class="cells${pic || side || all.length < 2 ? '' : ' two'}">${cells}</span>${pic ? `<span class="pic">${pic}</span>` : side ? `<span class="side">${side}</span>` : ''}</span>` : ''}${extra ? `<span class="foot">${extra}</span>` : ''}`;
};
// the text above the big drawing in Find and in a project
const bigCard = (text, id, rest) => `<li class="apart"><div class="piece card" ${id}><button>${cardText(text)}${rest}`;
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
  `<button class="more"${id ? ` id="${id}"` : ''} data-a="${a}" data-v="${v}"${n === undefined ? '' : ` data-n="${n}"`} aria-label="Options for ${label}">${icon('menu')}</button>`;

// Besides the text:
//   open  [action, v, n] of a tap on the item; without it and without a box it is only there to read
//   tick  { a, v, on, label, id, off }: a box at the left. off = can't be ticked now
//   pic   the small drawing or picture, only on a card of its own; side = anything else at the right: a badge, a button
//   dots  from dotsButton()
//   apart a card of its own: by itself for whatever opens
const listItem = ({ id, open, tick, pic, side, dots = '', kind = '', apart = !!open, ...text }) => {
  const picks = tick && `data-a="${tick.a}" data-v="${esc(tick.v)}" role="checkbox" aria-checked="${!!tick.on}"${tick.off ? ' disabled' : ''}`, // prettier-ignore
    box = tick ? tickBox(tick.on) : '',
    tag = open || tick ? 'button' : 'div',
    does = open
      ? ` data-a="${open[0]}" data-v="${esc(open[1])}"${open[2] === undefined ? '' : ` data-n="${open[2]}"`}`
      : tick
        ? ` ${picks}`
        : '';
  return `<li${apart ? ' class="apart"' : ''}>${open && tick ? `<button class="tick" id="${tick.id}" ${picks} aria-label="${tick.label}">${box}</button>` : ''}<${tag} class="piece${tick ? ' boxed' : ''}${kind ? ` ${kind}` : ''}"${id ? ` id="${id}"` : ''}${does}>${open ? '' : box}${apart ? cardText(text, pic, side) : `${itemText(text)}${side ? `<span class="side">${side}</span>` : ''}`}</${tag}>${dots}</li>`;
};
const listHtml = (items) => `<ul class="rows">${items.join('')}</ul>`;
