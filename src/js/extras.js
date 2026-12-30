// Anything else on the shopping list, just words: sandpaper, coffee. The app keeps no stock of it, so once bought it is only taken off.
// It belongs to no project, and stays out of the text for the wood supplier.

// A field for one short item after another, here and on the maintenance checklist: p is its path in state, add the action of its button
const oneByOneField = (p, add) =>
  `<div class="notef extra"><label class="lab" for="n-${p}">Add an item</label><div class="notein"><textarea rows="1" autocomplete="off" enterkeyhint="done" maxlength="100" id="n-${p}" data-in="${p}" data-go="${add}" placeholder="${recogniser ? ' ' : HINTS[p]}">${esc(fieldAt(p)[0].text)}</textarea><button data-a="mic" data-k="${p}" id="mic" class="${recogniser ? 'on' : ''}" aria-label="${recogniser ? 'Stop listening' : 'Speak'}">${icon(recogniser ? 'stop' : 'mic')}</button><button data-a="${add}" id="${add}" class="main addone">Add</button></div><div class="notevoice" data-voice="${voice}">${WAVES}<b role="status">${recogniser ? NOTE_VOICE[voice] : ''}</b></div><p class="soft" id="micmsg" role="status">${esc(micMessage)}</p></div>`;
// what: extra or task; add puts the text on the list it belongs to
function addOneByOne(what, list, add) {
  const field = `n-${what}.text`,
    text = state[what].text.trim().replace(/\s+/g, ' '),
    typing = document.activeElement?.id === field;
  stopListening();
  updateMic();
  if (!text) return $(field).focus();
  if (list.some((x) => x.text.toLowerCase() === text.toLowerCase())) return showError('That is already on the list.');
  dropUndo();
  add(text);
  state[what].text = micMessage = state.err = '';
  render();
  if (typing) $(field).focus(); // the next one can follow right away
}
const extrasHtml = () =>
  state.extras.length
    ? `<section class="field others"><h2>Other items</h2><ul class="rows">${[...state.extras]
        .reverse() // the newest on top, right under the field
        .map(
          (x) =>
            `<li><div class="piece plain"><span><b class="name">${esc(x.text)}</b></span>${actionButton('gotextra', x.id, 'Got it', 'quiet')}</div></li>`,
        )
        .join('')}</ul></section>`
    : '';
// from a backup file
const readExtras = (list) =>
  (Array.isArray(list) ? list : [])
    .map((x) =>
      String(x?.text || '')
        .trim()
        .slice(0, 100),
    ) // prettier-ignore
    .filter(Boolean)
    .map((text, i) => ({ id: i + 1, text }));

Object.assign(actions, {
  addextra() {
    addOneByOne('extra', state.extras, (text) =>
      state.extras.push({ id: Math.max(0, ...state.extras.map((x) => x.id)) + 1, text }),
    );
  },
  gotextra(d) {
    const x = state.extras.find((x) => x.id === +d.v);
    rememberUndo(`Off the list: ${x.text}.`);
    state.extras = state.extras.filter((y) => y !== x);
    render();
  },
});
