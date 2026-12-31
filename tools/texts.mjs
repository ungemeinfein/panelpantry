// Finds every text of the app in its code, so that build.mjs can give the small page only what it needs and the tests can name what has
// no German yet: tr('…'), tr`… ${x} …` and trN(n, '…', '…'), see src/js/language.js. Anything else inside tr() is an error, as nobody
// could find such a text.

// from the opening quote to behind the closing one: the text itself, with {0}, {1} for the values of a template
function readString(code, at) {
  const quote = code[at];
  let raw = '',
    n = 0,
    i = at + 1;
  while (code[i] !== quote) {
    if (i >= code.length) throw new Error(`A text without an end: ${code.slice(at, at + 60)}`);
    if (code[i] === '\\') {
      raw += code.slice(i, i + 2);
      i += 2;
    } else if (quote === '`' && code.startsWith('${', i)) {
      raw += `{${n++}}`;
      i = behindValue(code, i + 2);
    } else raw += code[i++];
  }
  const text = raw.replace(/\\(?:u([\da-f]{4})|x([\da-f]{2})|([^]))/gi, (_, u, x, c) =>
    u || x ? String.fromCharCode(parseInt(u || x, 16)) : c === 'n' ? '\n' : c,
  );
  return { text, end: i + 1 };
}
// behind the bracket that closes what was opened before `i`
function behindValue(code, i) {
  for (let open = 1; ; i++) {
    if (i >= code.length) throw new Error('A bracket without an end');
    if ('\'"`'.includes(code[i])) i = readString(code, i).end - 1;
    else if ('({['.includes(code[i])) open++;
    else if (')}]'.includes(code[i]) && !--open) return i + 1;
  }
}
// where the first of several arguments ends: at its comma
function behindArgument(code, i) {
  for (; code[i] !== ','; i++) {
    if ('\'"`'.includes(code[i])) i = readString(code, i).end - 1;
    else if ('({['.includes(code[i])) i = behindValue(code, i + 1) - 1;
  }
  return i + 1;
}

export function textsIn(code, name = '') {
  const found = [];
  for (const m of code.matchAll(/(?<![\w.$])tr(N?)([(`])/g)) {
    const from = m.index + m[0].length,
      take = (i) => {
        while (/\s/.test(code[i])) i++;
        if (!'\'"`'.includes(code[i]))
          throw new Error(`${name}: not a plain text: ${code.slice(m.index, m.index + 80)}`);
        const { text, end } = readString(code, i);
        found.push(text);
        return end;
      };
    if (m[2] === '`') take(from - 1);
    else if (!m[1]) take(from);
    else take(behindArgument(code, take(behindArgument(code, from))));
  }
  return [...new Set(found)];
}
