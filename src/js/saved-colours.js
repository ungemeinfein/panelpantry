// Colours he wants to find again, for example two reds to show to a client: a bookmark on every colour in full screen, and all of them
// together on a page of their own. It is about the colour alone and has nothing to do with the stock, a project or the shopping list.
//
//   state.saved   one entry for each colour: c = the RAL code, on = when.
//                 One list for now; several with names could be noted on each entry, so nothing would have to move
//
// They are on all his devices, see RAL_KEY in sync.js, and in the backup. Guests can't save any.

const isSaved = (code) => state.saved.some((x) => x.c === code);
// as for the lists of what is there, see SORTS in parts.js. The rainbow is the one of My paint
const SAVED_SORTS = {
  id: [tr('Recently bookmarked'), -1, tr('Newest first'), tr('Oldest first'), (x) => x.on || 0],
  c: [tr('Colour'), 1, tr('Rainbow, red first'), tr('Rainbow, black first'), (x) => rainbowPlace[x.c]],
};
const savedCodes = () => [...state.saved].sort(sorting().compare).map((x) => x.c);

const bookmark = (code) => icon(isSaved(code) ? 'mark' : 'unmarked');
const saveColourButton = (code) =>
  isGuest()
    ? ''
    : `<button data-a="savecolour" data-v="${code}" aria-pressed="${isSaved(code)}" aria-label="${tr('Bookmark this colour')}">${bookmark(code)}</button>`;

// What was done, for a moment, above the white part of the card. Undo puts a colour back as it was, with the day it was saved
let saidUntil = 0,
  droppedColour = null;
function sayColour(text, undo) {
  clearTimeout(saidUntil);
  const box = $('said');
  box.innerHTML = `<div><p>${text}</p>${undo ? `<button data-a="keepcolour">${tr('Undo')}</button>` : ''}</div>`;
  box.style.setProperty('--above', $('full').querySelector('.now section').offsetHeight + 'px');
  saidUntil = setTimeout(() => (box.innerHTML = ''), undo ? 6000 : 2200);
}
// the button may be on a card he has swiped away from since
function showBookmark(v, filling) {
  const b = document.querySelector(`#swatches [data-a=savecolour][data-v="${v}"]`);
  if (!b) return;
  b.innerHTML = filling ? icon('unmarked') + icon('mark') : bookmark(v);
  b.classList.toggle('filling', !!filling);
  b.setAttribute('aria-pressed', isSaved(v));
}

Object.assign(actions, {
  savecolour({ v }) {
    droppedColour = state.saved.find((x) => x.c === v);
    state.saved = droppedColour
      ? state.saved.filter((x) => x !== droppedColour)
      : [...state.saved, { c: v, on: Date.now() }];
    showBookmark(v, !droppedColour);
    sayColour(
      droppedColour ? tr('Removed from bookmarked colours') : tr('Added to bookmarked colours'),
      !!droppedColour,
    );
    if (!save()) warnNoRoom();
  },
  keepcolour() {
    const { c } = droppedColour;
    if (!isSaved(c)) state.saved = [...state.saved, droppedColour];
    showBookmark(c, 1);
    sayColour(tr('Added to bookmarked colours'));
    $('shut').focus({ preventScroll: true }); // the button he pressed is gone
    if (!save()) warnNoRoom();
  },
  bookmarks() {
    go('bookmarks');
  },
});

// A page of their own, from the title bar of the colour fan
const bookmarksButton = () =>
  isGuest()
    ? ''
    : `<button id="bookmarks" data-a="bookmarks"><span class="vh">${tr('Bookmarked colours')}</span>${icon('unmarked')}</button>`;
screens.bookmarks = () => {
  const codes = savedCodes();
  return {
    h: `<h1 class="vh">${tr('Bookmarked colours')}</h1>${
      codes.length
        ? `${listTools(coloursText(codes.length), 0, codes.length > 1)}<div id="hits">${tilesHtml(codes)}</div>`
        : blankHtml('unmarked', tr('No bookmarked colours yet.'))
    }`,
  };
};
