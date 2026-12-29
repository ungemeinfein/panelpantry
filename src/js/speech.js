// type it, or tap the microphone and say it
// a note that is there reads as plain text; the field only shows while it is being written
let noteOpen = '';
const HINTS = {
  'piece.note': 'e.g. one edge chipped',
  'form.note': 'e.g. one edge chipped',
  'find.say': 'e.g. 12 mil ply, 2 by 1 metre',
};
// Find starts with one big button to speak. Only where the phone can't listen does a tap open a field, for the keyboard's own microphone
let searchByKeyboard = 0;
const sayButtonInner = () =>
  `${icon(recogniser ? 'stop' : 'mic')}<span><b>${recogniser ? (recogniser.live ? 'Listening\u2026' : 'One moment\u2026') : 'Say what you need'}</b><small>${recogniser ? esc(state.find.say || '') || '&nbsp;' : HINTS['find.say']}</small></span>`;
const searchField = () =>
  searchByKeyboard
    ? `<div class="notef"><label class="lab" for="n-find.say">What do you need?</label><textarea rows="1" autocomplete="off" enterkeyhint="search" maxlength="300" id="n-find.say" data-in="find.say" data-go="ask" placeholder="${HINTS['find.say']}">${esc(state.find.say || '')}</textarea><p class="soft" id="micmsg" role="status">${esc(micMessage)}</p></div>`
    : `<div class="saybox"><button data-a="mic" data-k="find.say" id="mic" class="say${recogniser ? ' on' : ''}">${sayButtonInner()}</button><p class="soft" id="micmsg" role="status">${esc(micMessage)}</p></div>`;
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
    ? `<div class="notef said"><p class="lab">${head}</p><div><p>${esc(val.trim())}</p><button class="link" id="b-note" data-a="note" data-k="${path}" aria-label="Edit the note">Edit</button></div></div>`
    : noteOpen !== path && path === 'piece.note'
      ? `<div class="notef said"><button class="link" id="b-note" data-a="note" data-k="${path}">+ Add a note</button></div>`
      : `<div class="notef"><label class="lab" for="n-${path}">${head}</label><div class="notein"><textarea rows="1" autocomplete="off" enterkeyhint="done" maxlength="300" id="n-${path}" data-in="${path}" data-go="typed" placeholder="${recogniser ? 'Listening…' : HINTS[path] || ''}">${esc(val || '')}</textarea><button data-a="mic" data-k="${path}" id="mic" class="${recogniser ? 'on' : ''}" aria-label="${recogniser ? 'Stop listening' : 'Speak the note'}">${icon(recogniser ? 'stop' : 'mic')}</button></div><p class="soft" id="micmsg" role="status">${esc(micMessage)}</p></div>`;
const closeNote = () => {
  const n = document.querySelector('.notef:not(.said)'),
    t = n?.querySelector('textarea');
  if (
    !t ||
    t.dataset.in === 'find.say' ||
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
/* ---- speaking a note ---- */
// The browser's own speech recognition. iPhone home screen apps don't get it, and it needs a connection on many phones:
// then the field opens instead, because the microphone on the phone's keyboard does the same job.
let noSpeech = navigator.standalone === true;
const KEYBOARD_MIC = 'Tap the microphone on your keyboard to speak.';
function stopListening() {
  if (recogniser) {
    const r = recogniser;
    recogniser = null;
    r.onresult = r.onerror = r.onend = r.onstart = null;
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
    b.className = 'say' + (recogniser ? ' on' : '');
    b.innerHTML = sayButtonInner();
    $('micmsg').textContent = micMessage;
    return;
  }
  b.className = recogniser ? 'on' : '';
  b.innerHTML = icon(recogniser ? 'stop' : 'mic');
  b.setAttribute('aria-label', recogniser ? 'Stop listening' : 'Speak the note');
  $('n-' + b.dataset.k).placeholder = recogniser
    ? recogniser.live
      ? 'Listening…'
      : 'One moment…'
    : HINTS[b.dataset.k] || '';
  $('micmsg').textContent = micMessage;
}
// Speaking a search. Phones stop listening at the first pause, so it starts again until nothing more comes or he taps the button.
function listenForSearch(R) {
  const f = state.find,
    done = [];
  let now = [],
    last = Date.now(),
    end = 0,
    begun = 0;
  const t0 = last; // half a minute at most, in case the radio is on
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
    if (e && recogniser) {
      e.textContent = f.say || '\u00a0';
    }
    save();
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
    if (f.say && begun && state.v === 'f_mat') actions.ask();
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
    };
    r.onresult = (e) => {
      last = Date.now();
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
    if (begun && (Date.now() - last > quiet() || Date.now() - t0 > 30000)) stop();
  }, 300);
  f.say = '';
  micMessage = '';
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
  r.lang = /^en/i.test(navigator.language) ? navigator.language : 'en-GB'; // the app is in English, whatever the phone is set to
  r.interimResults = true;
  r.continuous = false;
  r.onstart = () => {
    r.live = 1;
    clearTimeout(r.wait);
    updateMic();
  };
  r.onresult = (e) => {
    const t = [...e.results].map((x) => x[0].transcript.trim()).join(' ');
    o[k] = [base, t]
      .filter(Boolean)
      .join(base && !/[.,;!?]$/.test(base) ? ', ' : ' ')
      .slice(0, 300);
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
