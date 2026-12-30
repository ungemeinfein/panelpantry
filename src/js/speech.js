// type it, or tap the microphone and say it
// a note that is there reads as plain text; the field only shows while it is being written
let noteOpen = '';
const HINTS = {
  'piece.note': 'e.g. one edge chipped',
  'form.note': 'e.g. one edge chipped',
  'extra.text': 'e.g. sandpaper',
  'task.text': 'e.g. oil the bandsaw',
  'find.say': 'e.g. 12 mil ply, 1200 by 600',
};
// where one short item follows another, see oneByOneField()
const ONE_BY_ONE = ['extra.text', 'task.text'];
// Find starts with one big button to speak. Only where the phone can't listen does a tap open a field, for the keyboard's own microphone
let searchByKeyboard = 0;
// What he sees while the phone listens: [title, line below]. The waves are drawn, not measured (a second microphone tap
// would cut off the recognition on Android), but they follow what the phone reports: louder while it hears something.
const VOICE = {
  wait: ['One moment\u2026', 'Start speaking when the waves move.'],
  ready: ['Listening, go ahead', 'Try \u201c12 mil ply, 1200 by 600\u201d.'],
  hears: ['I can hear you\u2026', 'Your words are on their way.'],
  silent: ['I can\u2019t hear you yet', 'Speak up a bit, or hold the phone closer.'],
  words: ['Listening\u2026', 'Stop talking and it searches by itself.'],
  pause: ['Anything else?', 'Searching by itself in a moment. Keep talking to add more.'],
  full: ['That\u2019s plenty', 'Searching by itself in a moment.'],
};
const NOTE_VOICE = {
  wait: 'One moment\u2026',
  ready: 'Listening, go ahead',
  hears: 'I can hear you\u2026',
  words: 'Stop talking and it ends by itself.',
};
let voice = 'wait';
const WAVES = `<span class="waves" aria-hidden="true">${Array.from({ length: 25 }, (_, i) => `<i style="--h:${(0.35 + 0.65 * Math.abs(Math.sin(i * 1.9))).toFixed(2)};animation-duration:${520 + ((i * 197) % 430)}ms;animation-delay:-${(i * 263) % 900}ms"></i>`).join('')}</span>`;
const isSearching = () => !!recogniser?.quit;
// loud: something is being heard right now; left: ms until it searches by itself
function showVoice(to, loud, left) {
  const box = document.querySelector('.say.on') || document.querySelector('.notevoice');
  if (!box) return;
  box.classList.toggle('loud', !!loud);
  if (box.dataset.voice === to) return;
  voice = box.dataset.voice = to;
  if (!isSearching()) {
    box.querySelector('b').textContent = NOTE_VOICE[to];
    return;
  }
  box.querySelector('b').textContent = VOICE[to][0];
  $('micmsg').textContent = VOICE[to][1];
  const ending = to === 'pause' || to === 'full';
  box.querySelector('.drain').style.animationDuration = ending ? left + 'ms' : '';
  const b = $('done'),
    any = ending || to === 'words';
  if (b) {
    b.textContent = any ? 'Show pieces now' : 'Cancel';
    b.className = any ? 'main' : 'quiet';
  }
}
const sayButtonInner = () =>
  isSearching()
    ? `<span class="sayhead">${icon('mic')}<b>${VOICE[voice][0]}</b></span><span class="saybody"><small>${esc(state.find.say || '')}</small>${WAVES}</span><i class="drain"></i>`
    : `${icon('mic')}<span><b>Say what you need</b><small>${HINTS['find.say']}</small></span>`;
const searchField = () =>
  searchByKeyboard
    ? `<div class="notef"><label class="lab" for="n-find.say">What do you need?</label><textarea rows="1" autocomplete="off" enterkeyhint="search" maxlength="300" id="n-find.say" data-in="find.say" data-go="ask" placeholder="${HINTS['find.say']}">${esc(state.find.say || '')}</textarea><p class="soft" id="micmsg" role="status">${esc(micMessage)}</p></div>`
    : `<div class="saybox"><button data-a="mic" data-k="find.say" id="mic" class="say${isSearching() ? ' on' : ''}" data-voice="${voice}">${sayButtonInner()}</button><p class="soft" id="micmsg" role="status">${esc(isSearching() ? VOICE[voice][1] : micMessage)}</p></div>`;
const askByKeyboard = (m) => {
  stopListening();
  micMessage = m;
  searchByKeyboard = 1;
  $('phone').classList.remove('hearing');
  const e = document.querySelector('.saybox');
  if (!e) return;
  state.find.say = '';
  e.outerHTML = searchField();
  $('n-find.say').focus();
};
const noteField = (path, val, head) =>
  noteOpen !== path && (val || '').trim()
    ? `<div class="notef said"><p class="lab">${head}</p><div><p>${esc(val.trim())}</p><button class="link" id="b-note" data-a="note" data-k="${path}" aria-label="Edit the note">${icon('edit')}</button></div></div>`
    : noteOpen !== path && path === 'piece.note'
      ? `<div class="notef said"><button class="link" id="b-note" data-a="note" data-k="${path}">+ Add a note</button></div>`
      : `<div class="notef"><label class="lab" for="n-${path}">${head}</label><div class="notein"><textarea rows="1" autocomplete="off" enterkeyhint="done" maxlength="300" id="n-${path}" data-in="${path}" data-go="typed" placeholder="${recogniser ? ' ' : HINTS[path] || ''}">${esc(val || '')}</textarea><button data-a="mic" data-k="${path}" id="mic" class="${recogniser ? 'on' : ''}" aria-label="${recogniser ? 'Stop listening' : 'Speak the note'}">${icon(recogniser ? 'stop' : 'mic')}</button></div><div class="notevoice" data-voice="${voice}">${WAVES}<b role="status">${recogniser ? NOTE_VOICE[voice] : ''}</b></div><p class="soft" id="micmsg" role="status">${esc(micMessage)}</p></div>`;
const closeNote = () => {
  const n = document.querySelector('.notef:not(.said)'),
    t = n?.querySelector('textarea');
  if (
    !t ||
    ['find.say', ...ONE_BY_ONE].includes(t.dataset.in) ||
    recogniser ||
    micMessage ||
    document.activeElement === t ||
    n.querySelector('#mic:active')
  )
    return;
  const k = t.dataset.in,
    [o, p] = fieldAt(k);
  if (!o) return;
  noteOpen = '';
  n.outerHTML = noteField(k, o[p], 'Note');
};
/* ---- end of sentence ---- */
// The browser's own speech recognition. iPhone home screen apps don't get it, and it needs a connection on many phones:
// then the field opens instead, because the microphone on the phone's keyboard does the same job.
let noSpeech = navigator.standalone === true;
const KEYBOARD_MIC = 'Tap the microphone on your keyboard to speak.';
function stopListening() {
  if (recogniser) {
    const r = recogniser;
    recogniser = null;
    r.onresult = r.onerror = r.onend = r.onstart = r.onspeechstart = r.onspeechend = null;
    clearTimeout(r.wait);
    try {
      r.abort();
    } catch {}
  }
}
function updateMic() {
  $('phone').classList.toggle('hearing', !!recogniser);
  const b = $('mic');
  if (!b) {
    const m = $('micmsg');
    if (m) m.textContent = micMessage;
    return;
  }
  if (b.dataset.k === 'find.say') {
    const on = isSearching();
    if (on && b.classList.contains('on')) return; // already showing it; drawing it anew would make the waves jump
    b.className = 'say' + (on ? ' on' : '');
    b.dataset.voice = voice;
    b.innerHTML = sayButtonInner();
    $('micmsg').textContent = on ? VOICE[voice][1] : micMessage;
    const d = $('done');
    if (d) {
      d.textContent = on ? 'Cancel' : 'Show pieces';
      d.className = on ? 'quiet' : 'main';
    }
    return;
  }
  b.className = recogniser ? 'on' : '';
  b.innerHTML = icon(recogniser ? 'stop' : 'mic');
  b.setAttribute(
    'aria-label',
    recogniser ? 'Stop listening' : ONE_BY_ONE.includes(b.dataset.k) ? 'Speak' : 'Speak the note',
  );
  $('n-' + b.dataset.k).placeholder = recogniser ? ' ' : HINTS[b.dataset.k] || '';
  $('micmsg').textContent = micMessage;
}
// Speaking a search. Phones stop listening at the first pause, so it starts again until nothing more comes or he taps the button.
function listenForSearch(R) {
  const f = state.find,
    done = [];
  let now = [],
    last = Date.now(),
    end = 0,
    begun = 0,
    speaking = 0, // the phone says that somebody is talking
    lastSound = 0,
    waited = 0; // extra time for words on their way, once until new words come
  const t0 = last,
    MAX_LISTEN = 30000; // half a minute at most, in case the radio is on
  const best = (a) => {
      const head = done.join(' ');
      let b = a[0],
        n = -99;
      for (const x of a) {
        const k = searchScore((head + ' ' + x).trim());
        if (k > n) {
          n = k;
          b = x;
        }
      }
      return b;
    },
    text = () => [...done, ...(now.length ? [now[0]] : [])].join(' ');
  const show = () => {
    f.say = text().slice(0, 300);
    const e = document.querySelector('.say small');
    if (e && isSearching()) {
      e.textContent = f.say;
      e.scrollTop = e.scrollHeight;
    }
    save();
  };
  // which of the states he sees, from what has been heard and when
  const paint = () => {
    if (end || !begun) return;
    const t = Date.now(),
      still = t - last,
      loud = speaking || t - lastSound < 700,
      left = Math.max(0, Math.min(last + quiet(), t0 + MAX_LISTEN) - t);
    if (!text()) showVoice(loud ? 'hears' : still > 4000 ? 'silent' : 'ready', loud);
    else if (t0 + MAX_LISTEN - t < 3000) showVoice('full', loud, left);
    else showVoice(still > 1000 ? 'pause' : 'words', still < 700 || loud, left);
  };
  const soundOn = () => {
    speaking = 1;
    lastSound = Date.now();
    if (!text()) last = lastSound;
    else if (!waited) {
      waited = 1;
      last = Math.max(last, lastSound - quiet() + 1500);
      if (voice === 'pause') showVoice('words', 1); // so that the line starts anew with the time that is left
    }
    paint();
  };
  const quit = () => {
    if (end) return;
    end = 1;
    clearInterval(tick);
    const r = recogniser;
    stopListening();
    if (now.length) {
      done.push(best(now));
      now = [];
      show();
    }
    updateMic();
    if (f.say && begun && state.v === 'f_mat') {
      vibrate(22);
      actions.ask();
    }
  };
  const go1 = () => {
    const r = new R();
    recogniser = r;
    r.quit = quit;
    r.lang = 'en-GB';
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 6;
    r.live = begun;
    r.onstart = () => {
      if (!begun) last = Date.now();
      r.live = begun = 1;
      clearTimeout(r.wait);
      updateMic();
      paint();
    };
    r.onspeechstart = soundOn;
    r.onspeechend = () => (speaking = 0);
    r.onresult = (e) => {
      last = lastSound = Date.now();
      waited = 0;
      let a = [''];
      for (const x of e.results) {
        const t = [...x].map((y) => y.transcript.trim()).filter(Boolean);
        if (!t.length) continue;
        const p = a[0].toLowerCase();
        // Android sends the same words again, a little longer each time, instead of only what is new
        a =
          p && t[0].toLowerCase().startsWith(p)
            ? t
            : p && p.startsWith(t[0].toLowerCase())
              ? a
              : t.flatMap((y) => a.slice(0, 2).map((z) => (z + ' ' + y).trim())).slice(0, 8);
      }
      now = a.filter(Boolean);
      show();
      paint();
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || (e.error === 'aborted' && begun)) return;
      clearInterval(tick);
      end = 1;
      if (e.error !== 'network') noSpeech = true;
      askByKeyboard((e.error === 'network' ? 'No connection for that. ' : '') + KEYBOARD_MIC);
    };
    r.onend = () => {
      clearTimeout(r.wait);
      speaking = 0;
      if (end || recogniser !== r) return;
      if (now.length) {
        done.push(best(now));
        now = [];
        show();
      }
      if (Date.now() - last > quiet()) return stop();
      setTimeout(() => {
        if (!end && recogniser === r)
          try {
            go1();
          } catch {
            stop();
          }
      }, 120);
    };
    r.wait = setTimeout(() => {
      if (begun) return;
      end = 1;
      clearInterval(tick);
      askByKeyboard(KEYBOARD_MIC);
    }, 15000);
    r.start();
    updateMic();
  };
  // a full request needs less patience than half a one
  const quiet = () => {
      if (!text()) return 8000;
      const r = parseSearch(text());
      return r.m.length && r.t.length && r.l && r.w ? 2500 : 4500;
    },
    stop = () => {
      const none = !text();
      quit();
      if (none) {
        micMessage = 'I heard nothing. Try again.';
        updateMic();
      }
    };
  const tick = setInterval(() => {
    if (end || !recogniser || recogniser.quit !== quit) return clearInterval(tick);
    if (begun && (Date.now() - last > quiet() || Date.now() - t0 > MAX_LISTEN)) stop();
    else paint();
  }, 150);
  f.say = '';
  micMessage = '';
  voice = 'wait';
  show();
  try {
    go1();
  } catch {
    clearInterval(tick);
    end = 1;
    noSpeech = true;
    askByKeyboard(KEYBOARD_MIC);
  }
}
function listen(path) {
  if (recogniser) {
    const r = recogniser;
    if (r.quit) return r.quit();
    r.live ? r.stop() : stopListening();
    return updateMic();
  }
  const R = window.SpeechRecognition || window.webkitSpeechRecognition,
    field = () => $('n-' + path),
    byKeys = (m) => {
      if (path === 'find.say') return askByKeyboard(m);
      stopListening();
      micMessage = m;
      updateMic();
      field()?.focus();
    };
  if (!R || noSpeech) return byKeys(KEYBOARD_MIC);
  if (path === 'find.say') return listenForSearch(R);
  const [o, k] = fieldAt(path),
    base = (o[k] || '').trim(),
    r = new R();
  recogniser = r;
  micMessage = '';
  voice = 'wait';
  r.lang = /^en/i.test(navigator.language) ? navigator.language : 'en-GB'; // the app is in English, whatever the phone is set to
  r.interimResults = true;
  r.continuous = false;
  r.onstart = () => {
    r.live = 1;
    clearTimeout(r.wait);
    updateMic();
    showVoice('ready');
  };
  r.onspeechstart = () => showVoice(voice === 'words' ? 'words' : 'hears', 1);
  r.onspeechend = () => showVoice(voice);
  r.onresult = (e) => {
    showVoice('words', 1);
    const t = [...e.results].map((x) => x[0].transcript.trim()).join(' ');
    o[k] = [base, t]
      .filter(Boolean)
      .join(base && !/[.,;!?]$/.test(base) ? ', ' : ' ')
      .slice(0, ONE_BY_ONE.includes(path) ? 100 : 300);
    const f = field();
    if (f) f.value = o[k];
    if (path === 'piece.note') o.ed = Date.now();
    save();
  };
  r.onerror = (e) => {
    if (e.error === 'no-speech') {
      micMessage = 'I heard nothing. Try again.';
      return;
    }
    if (e.error === 'network') return byKeys('No connection for that. ' + KEYBOARD_MIC);
    noSpeech = true;
    byKeys(KEYBOARD_MIC);
  };
  r.onend = () => {
    clearTimeout(r.wait);
    if (recogniser === r) recogniser = null;
    updateMic();
    closeNote();
  };
  r.wait = setTimeout(() => byKeys(KEYBOARD_MIC), 15000); // long enough to answer the permission question
  try {
    r.start();
    updateMic();
  } catch {
    noSpeech = true;
    byKeys(KEYBOARD_MIC);
  }
}
