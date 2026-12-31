// Marked as bought on the shopping list, called ticked in here. It stays where it is, struck through, and is gone a day later; until
// then its three dots put it back. at = when it was ticked, on whatever it is: a part of a project, a supply or one of the other items.
const TICKED_FOR = 24 * 60 * 60 * 1000;
const justTicked = (x) => !!x.at && Date.now() - x.at < TICKED_FOR;
// how many of a part show as ticked. Filtered by project, the list shows all that was ever bought for it, tk = those of the last day
const tickedCount = (x) => (shopOf().some(Boolean) ? x.got : justTicked(x) ? Math.min(x.tk || 0, x.got) : 0);
// nothing else keeps these once they are bought
function forgetTicked() {
  state.extras = state.extras.filter((x) => !x.at || justTicked(x));
  for (const pr of state.projects) if (pr.loose) pr.parts = pr.parts.filter((x) => x.buy || justTicked(x));
}

// Anything else on the shopping list, just words: sandpaper, coffee, and how many (n, missing for one). The app keeps no stock of it.
// It belongs to no project.
const extrasToBuy = () =>
  state.extras
    .filter((x) => !x.at)
    .reverse()
    .map((x) => (x.n > 1 ? `${x.n}x  ` : '') + x.text)
    .join('\n');

// A field for one short item after another, here and on the maintenance checklist: p is its path in state, add the action of its button
const oneByOneField = (p, add) =>
  `<div class="notef extra"><label class="vh" for="n-${p}">${tr('Add an item')}</label><div class="notein"><textarea rows="1" autocomplete="off" enterkeyhint="done" maxlength="100" id="n-${p}" data-in="${p}" data-go="${add}" placeholder="${recogniser ? ' ' : HINTS[p]}">${esc(fieldAt(p)[0].text)}</textarea><button data-a="mic" data-k="${p}" id="mic" class="${recogniser ? 'on' : ''}" aria-label="${recogniser ? tr('Stop listening') : tr('Speak')}">${icon(recogniser ? 'stop' : 'mic')}</button><button data-a="${add}" id="${add}" class="main addone">${tr('Add')}</button></div><div class="notevoice" data-voice="${voice}">${WAVES}<b role="status">${recogniser ? NOTE_VOICE[voice] : ''}</b></div><p class="soft" id="micmsg" role="status">${esc(micMessage)}</p></div>`;
// what: extra or task; add puts the text on the list it belongs to
function addOneByOne(what, list, add) {
  const field = `n-${what}.text`,
    text = state[what].text.trim().replace(/\s+/g, ' '),
    typing = document.activeElement?.id === field;
  stopListening();
  updateMic();
  if (!text) return $(field).focus();
  const same = list.find((x) => x.text.toLowerCase() === text.toLowerCase());
  if (same && !same.at) return showError(tr('That is already on the list.'));
  if (same) list.splice(list.indexOf(same), 1); // bought, and needed once more
  dropUndo();
  add(text);
  state[what].text = micMessage = state.err = '';
  render();
  if (typing) $(field).focus(); // the next one can follow right away
}
const extraItems = () =>
  state.extras
    .filter((x) => !x.at || justTicked(x))
    .reverse() // the newest on top, right under the field
    .map((x) =>
      listItem({
        id: `extra-${x.id}`,
        name: 1,
        title: esc(x.text),
        kind: x.at ? 'ticked' : '',
        open: ['edititem', x.id],
        apart: 0,
        count: extraCount(x),
        dots: lineDots('extra', x.id, esc(x.text), x.at ? 'got' : 'buy'),
      }),
    );
// from a backup file
const readExtras = (list) =>
  (Array.isArray(list) ? list : [])
    .map((x) => ({
      id: newId(),
      text: String(x?.text || '')
        .trim()
        .slice(0, 100),
      ...(toNumber(x?.n) > 1 && { n: Math.min(MOST, Math.floor(toNumber(x.n))) }),
      ...(toNumber(x?.at) > 0 && { at: toNumber(x.at) }),
    }))
    .filter((x) => x.text);

Object.assign(actions, {
  addextra() {
    addOneByOne('extra', state.extras, (text) => state.extras.push({ id: newId(), text }));
  },
});
