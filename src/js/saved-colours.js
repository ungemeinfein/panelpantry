// Colours he wants to find again, for example two reds to show to a client: a bookmark on every colour in full screen, and all of them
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
    : `<button data-a="savecolour" data-v="${code}" aria-pressed="${isSaved(code)}" aria-label="${tr('Save this colour')}">${icon(isSaved(code) ? 'mark' : 'unmarked')}</button>`;

Object.assign(actions, {
  savecolour({ v }) {
    state.saved = isSaved(v) ? state.saved.filter((x) => x.c !== v) : [...state.saved, { c: v, on: Date.now() }];
    $('savecolour').innerHTML = icon(isSaved(v) ? 'mark' : 'unmarked');
    $('savecolour').setAttribute('aria-pressed', isSaved(v));
    if (!save()) warnNoRoom();
  },
  // all the saved ones in the colour fan, and back to where he was with a second tap
  savedcolours() {
    fanState().only = fanState().only ? 0 : 1;
    render();
    $('view').scrollTop = 0;
  },
});
