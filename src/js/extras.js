// Anything else on the shopping list, just words: sandpaper, coffee. The app keeps no stock of it, so once bought it is only taken off.
// It belongs to no project, and stays out of the text for the wood supplier.

const extraField = () => {
  const p = 'extra.text';
  return `<div class="notef extra"><label class="lab" for="n-${p}">Add an item</label><div class="notein"><textarea rows="1" autocomplete="off" enterkeyhint="done" maxlength="100" id="n-${p}" data-in="${p}" data-go="addextra" placeholder="${recogniser ? ' ' : HINTS[p]}">${esc(state.extra.text)}</textarea><button data-a="mic" data-k="${p}" id="mic" class="${recogniser ? 'on' : ''}" aria-label="${recogniser ? 'Stop listening' : 'Speak'}">${icon(recogniser ? 'stop' : 'mic')}</button><button data-a="addextra" id="addextra" class="main">Add</button></div><div class="notevoice" data-voice="${voice}">${WAVES}<b role="status">${recogniser ? NOTE_VOICE[voice] : ''}</b></div><p class="soft" id="micmsg" role="status">${esc(micMessage)}</p></div>`;
};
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
    const text = state.extra.text.trim().replace(/\s+/g, ' '),
      typing = document.activeElement?.id === 'n-extra.text';
    stopListening();
    updateMic();
    if (!text) return $('n-extra.text').focus();
    if (state.extras.some((x) => x.text.toLowerCase() === text.toLowerCase()))
      return showError('That is already on the list.');
    dropUndo();
    state.extras.push({ id: Math.max(0, ...state.extras.map((x) => x.id)) + 1, text });
    state.extra.text = micMessage = state.err = '';
    render();
    if (typing) $('n-extra.text').focus(); // the next one can follow right away
  },
  gotextra(d) {
    const x = state.extras.find((x) => x.id === +d.v);
    rememberUndo(`Off the list: ${x.text}.`);
    state.extras = state.extras.filter((y) => y !== x);
    render();
  },
});
