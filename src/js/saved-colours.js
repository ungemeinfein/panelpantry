// Colours he wants to find again, for example two reds to show to a client: a button on every colour in full screen, and all of them
// together in the colour fan. It is about the colour alone and has nothing to do with the stock, a project or the shopping list.
//
//   state.saved   one entry for each colour: c = the RAL code, on = when, which is also the order they are shown in.
//                 One list for now; several with names could be noted on each entry, so nothing would have to move
//
// They are on all his devices, see RAL_KEY in sync.js, and in the backup. Guests can't save any.

const isSaved = (code) => state.saved.some((x) => x.c === code);
const savedCodes = () => [...state.saved].sort((a, b) => a.on - b.on || (a.c < b.c ? -1 : 1)).map((x) => x.c);
const saveColourButton = (code) =>
  isGuest()
    ? ''
    : `<button id="savecolour" data-a="savecolour" data-v="${code}" aria-pressed="${isSaved(code)}">${icon(isSaved(code) ? 'mark' : 'unmarked')}<span>${isSaved(code) ? tr('Saved|colour') : tr('Save|colour')}</span></button>`;

Object.assign(actions, {
  savecolour({ v }) {
    state.saved = isSaved(v) ? state.saved.filter((x) => x.c !== v) : [...state.saved, { c: v, on: Date.now() }];
    $('savecolour').outerHTML = saveColourButton(v);
    $('savecolour').focus({ preventScroll: true });
    if (!save()) warnNoRoom();
  },
  // all the saved ones in the colour fan, and back to where he was with a second tap
  savedcolours() {
    fanState().only = fanState().only ? 0 : 1;
    render();
    $('view').scrollTop = 0;
  },
});
