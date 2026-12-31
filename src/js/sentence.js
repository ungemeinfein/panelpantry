// While the phone's keyboard is open, only the field being typed in stays, at the top, with the buttons right under it.
// The page sits in a frame and can't measure the keyboard, so nothing important may be further down.
// "a piece of 12 mil ply, roughly 2 by 1 metre" becomes the same answers the questions would give.
// No server and no language model: numbers, units, roles (long, wide, thick), amounts and his own materials.
// Whatever isn't mentioned stays open. Whatever is unclear stays open too, and is said so. Metric only.
// What phones make of workshop words: "12 mil ply" comes back as "12 multiply", "birch ply" as "per supply", "MDF" as "mm df".
// Loose readings only count right after a thickness, where nothing but a material makes sense.
const fixMishearings = (s) => {
  const N =
      '(\\d[\\d.]*|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|eighteen|\\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)',
    P =
      'ply|ploy|plight|apply|applied|supply|supplies|fly|flight|play|plied|plies|pliers|reply|slide|life|lie|light|line|plywood',
    B =
      'birch|perch|perched|purchase|birth|bird|birds|burch|berch|church|merch|merge|merged|search|bench|purge|per inch|pitch|bertha?|per',
    D = 'mdf|m d f|df|d f|mdx|mds|md s|mtf|ndf|nbf|mbf|mdm|mda|mnda|mdr|mdb|md|nda|mba|mvf|mtv',
    O = 'osb|usb|osce|osc|osp|osv|osd|obs|sb|sc|sp|sv|o s p|o s c|os b|os p|ospy',
    X = `${P}|${B}|${D}|${O}|oak|look|spruce|white|chip`,
    to = (re, by) => {
      s = s.replace(new RegExp(re, 'g'), by);
    };
  to('(\\d) (?:th|st|nd|rd) ', '$1 ');
  to(' multipl(?:y|ied) by ', ' by ');
  to(` ${N} (?:multi ?pl\\w*|multi) `, ' $1 mil ply ');
  to(' (?:shelf|self|delve|twelfth) (?=mil|mm|mill )', ' twelve ');
  to(' (?:a|eight) teen (?=mil|mm|mill )', ' eighteen ');
  to(` ${N} (?:a |e )?(?:meal|meals|milk|nil|mel|mild|male|miller|millie|milly|mils) `, ' $1 mil ');
  to(
    ` ${N} (?:will|still|bill|mail|email|e mail|am|a\\.m\\.|smell|mall|mal|now|nail|min|mini|mr) (?=(?:${X}) )`,
    ' $1 mil ',
  );
  const T = ' (mil|mill|mm|millimetres?|millimeters?|million) ';
  to(`${T}(?:of |in |a )?(?:${B}) (?:${P}|supply) `, ' $1 birch ply ');
  to(`${T}(?:of |in |a )?(?:${B}) `, ' $1 birch ');
  to(`${T}(?:of |in |a )?(?:${P}) (?!wood)`, (x) => (/plywood/.test(x) ? x : x.replace(/\S+ $/, 'ply ')));
  to(`${T}(?:of |in )?(?:${D}) `, ' $1 mdf ');
  to(`${T}(?:of |in )?(?:${O}) `, ' $1 osb ');
  to(`${T}(?:of |in )?(?:look|oke|okay|ok|oat|woke|hope|folk|oaks|oc|open) `, ' $1 oak ');
  to(`(\\d) m (?:${O}) `, '$1 mil osb ');
  to(
    ' (?:proof|proost|bruce|spruced|sprues?|sproose|spouse|proves|spruce) (?:free|three|tree|3) (?:' + P + ') ',
    ' spruce 3 ply ',
  );
  to(' (?:bruce|spruced|sprues|sproose|sprouse) ', ' spruce ');
  to(' (?:free|tree) ply ', ' 3 ply ');
  to(' birch (?:' + P + ') ', (x) => (/plywood/.test(x) ? x : ' birch ply '));
  to(' (?:burch|berch|perch) ', ' birch ');
  to(' (?:flywood|fly wood|play would|ply would|plywoods|blywood|plaid wood|ply word) ', ' plywood ');
  to(' (?:clip ?board|ship ?board|cheap ?board|chip (?:bored|bought|mod|port|bode|on)) ', ' chipboard ');
  to(' (?:wide|why|right|wait|quite) (?=chip ?board )', ' white ');
  to(' (?:usb|osce|osp|osc|o s p|os b|os p) ', ' osb ');
  to(' (?:mdx|mtf|ndf|mnda|m d s|n d f|m t f|m d x|md f) ', ' mdf ');
  to(' (?:to|too) meet(?:er|ers|ing)?(?: on| by| my| high)+ ', ' 2 metres by ');
  to(' (?:to|too) (?=met(?:re|er)s? )', ' 2 ');
  to(' (?:meta|metro|mitre|miter|meteor|mehta|matre|meters) (?=by |my |\\d)', ' metres ');
  to(' (?:shells|selves|shelfs) ', ' shelves ');
  to(' (?:free|tree) (?=(?:pieces|bits|shelves|sheets|panels|boards|strips|doors|sides) )', ' 3 ');
  to('^ (?:for|fore) (?=(?:pieces|bits|shelves|sheets|panels|boards|strips|doors|sides) )', ' 4 ');
  for (let i = 0; i < 2; i++)
    to(
      ` ${N}((?: (?:mm|mil|cm|m|metres?|meters?|centimetres?|centimeters?))?) (?:my|bye|buy|bi|mi|bike|bind|hi|high|i|on my|bay|pie) (?=(?:${N}|a) )`,
      ' $1$2 by ',
    );
  to(' (9|1\\d|2\\d) of (?=(?:1\\d|2\\d|30) (?:mil|mm) )', ' $1 or ');
  return s;
};
// german: the sentence is German, see sentence-de.js
const readSentence = (said, mats, thickOf, big = [5000, 2070], own = {}, german = false) => {
  const from = german ? inEnglish(said, mats.map((m) => m.n)) : { text: said, words: {} }; // prettier-ignore
  const names0 = mats.map((m) => m.n),
    R = { m: [], t: [], l: '', w: '', q: 1, open: [] },
    open = (x) => {
      if (!R.open.includes(x)) R.open.push(x);
    };
  let s =
    ' ' +
    from.text
      .toLowerCase()
      .replace(/[’‘`]/g, "'")
      .replace(/\b(\d{1,2})[,. ]000(?= ?[a-z])(?! ?(?:by|mm|mil|at)\b)/g, '$1 mil')
      .replace(/\b(\d+) ?[-–] ?(\d+)\b/g, (x, a, b) => (+a > +b ? a + ' by ' + b : x))
      .replace(/(\d)\s*½/g, '$1.5')
      .replace(/½/g, '0.5')
      .replace(/(\d)\s*¼/g, '$1.25')
      .replace(/¼/g, '0.25')
      .replace(/(\d)\s*¾/g, '$1.75')
      .replace(/¾/g, '0.75')
      .replace(/(\d) (\d)\/([2-8])\b/g, (_, a, b, c) => +a + b / c)
      .replace(/\b([1-7])\/([2-8])\b/g, (_, b, c) => b / c)
      .replace(/(\d)[, ](\d{3})(?=\D|$)(?!\s*\d)/g, (x, a, b) => (x.includes(',') ? a + b : x))
      .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2')
      .replace(/(\d)\s*(?:"|″|'')/g, '$1 inch ')
      .replace(/(\d)\s*(?:'|′)(?![a-z])/g, '$1 foot ')
      .replace(/(\d\s*(?:mm|cm|m|mils?|mill)?)\s*[x×*]\s*(?=[\d.])/g, '$1 by ')
      .replace(/(\d)\s*[-–—]\s*(?=\d)/g, '$1 to ')
      .replace(/(\d)([a-z])/g, '$1 $2')
      .replace(/([a-z])(\d)/g, '$1 $2')
      .replace(/[-–—/]/g, ' ')
      .replace(/[,;:!?]|\.(?!\d)/g, ' , ')
      .replace(/[^a-z0-9äöüß.,' ]/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/(?:^| )osb [234] (?!(?:by|pieces|bits|sheets|boards|panels|shelves|strips) )/g, ' osb ') +
    ' ';
  if (!german) s = fixMishearings(s);
  // words he once put right himself, only where they stood then: straight after a thickness, or in place of "mil"
  for (const w in own)
    s =
      own[w] === 'mm'
        ? s.replace(new RegExp(`(\\d|\\w+teen|ten|twelve|twenty|thirty) ${w} `, 'g'), '$1 mil ')
        : names0.includes(own[w])
          ? s.replace(
              new RegExp(` (mm|mil) ${w} `, 'g'),
              (_, u) => ` ${u} ${own[w].toLowerCase().replace(/[-‑]/g, ' ')} `,
            )
          : s;
  // materials first, as "3 ply" and the like hold numbers; each becomes a mark in the sentence
  const flat = (n) =>
      n
        .toLowerCase()
        .replace(/[-–‑/]/g, ' ')
        .replace(/[^a-z0-9äöüß ]/g, '')
        .replace(/(\d)([a-z])/g, '$1 $2')
        .replace(/\s+/g, ' ')
        .trim(),
    names = mats.map((m) => m.n),
    of = (...k) => names.filter((n) => k.includes(woodKind(n))),
    marks = [],
    reg = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const swap = (re, f) => {
    s = s.replace(new RegExp(`(?<= )(?:${re})(?= )`, 'g'), (x) => {
      const a = f(x);
      if (!a) return x;
      marks.push({ x, a });
      return `§${marks.length - 1}`;
    });
  };
  for (const n of [...names].sort((a, b) => b.length - a.length))
    swap(reg(flat(n)).replace(/^3 | 3 /, (x) => x.replace('3', '(?:3|three)')) + 's?', () =>
      names.filter((x) => x === n || flat(x).endsWith(' ' + flat(n))),
    ); // "chipboard" also means the white one
  const dull = /^(ply|plywood|panels?|boards?|sheets?|chipboard|white|the|and|wood|solid|\d+)$/,
    kinds = unique([
      ...names.flatMap((n) => flat(n).split(' ')).filter((x) => x.length > 2 && !dull.test(x)),
      ...'birch oak beech ash pine spruce larch walnut maple cherry teak cedar mahogany poplar hardboard plasterboard perspex acrylic plexiglass cork hdf bamboo veneer'.split(
        ' ',
      ),
    ])
      .sort((a, b) => b.length - a.length)
      .map(reg)
      .join('|');
  swap(`(?:${kinds}) (?:3 ply|three ply|ply ?wood|ply)`, (x) => {
    const a = x.split(' ')[0];
    return names.filter((n) => flat(n).split(' ').includes(a) && /ply|3/.test(woodKind(n)));
  });
  swap(kinds, (x) => names.filter((n) => flat(n).split(' ').includes(x)));
  swap('(?:3|three|tri) ply', () => of('ply3'));
  swap('ply ?woods?|play ?wood|ply|plies|multiplex', () => (of('ply')[0] ? of('ply') : of('ply3')));
  swap(
    '(?:white|faced|coated|laminated|melamine)(?: faced| coated| melamine)? (?:chip ?board|board|mfc)|melamine|conti ?board|mfc',
    () => of('white'),
  );
  swap('chip ?boards?|particle ?board', () => of('chip', 'white'));
  swap('osb ?\\d?|o s b|sterling ?board|oriented strand(?: board)?', () => of('osb'));
  swap('m ?d ?f|medium density(?: fibre ?board)?', () => of('mdf'));
  swap('solid (?:wood|timber|oak)|hard ?wood|real wood|solid', () => of('solid'));
  swap('white', () => of('white'));
  const no = [],
    yes = [];
  let skip = false;
  for (const m of s.matchAll(/§(\d+)/g)) {
    const x = marks[m[1]],
      b = s.slice(0, m.index);
    skip =
      / (?:not|no|nor|except(?: for)?|(?:anything|everything|all) but|without|other than|don't want)(?: any| the| in)? $/.test(
        b,
      ) ||
      (skip && /§\d+ (?:or|and|nor) $/.test(b));
    if (!x.a.length) {
      if (!skip) open(tr`There is no ${from.words[x.x] || x.x} in your materials`);
    } else (skip ? no : yes).push(...x.a);
  }
  R.m = names.filter((n) => (yes.length ? yes.includes(n) && !no.includes(n) : no.length && !no.includes(n)));
  // words to numbers
  const U = {
      __proto__: null,
      zero: 0,
      one: 1,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      six: 6,
      seven: 7,
      eight: 8,
      nine: 9,
    },
    T = {
      __proto__: null,
      ten: 10,
      eleven: 11,
      twelve: 12,
      thirteen: 13,
      fourteen: 14,
      fifteen: 15,
      sixteen: 16,
      seventeen: 17,
      eighteen: 18,
      nineteen: 19,
    },
    D = {
      __proto__: null,
      twenty: 20,
      thirty: 30,
      forty: 40,
      fourty: 40,
      fifty: 50,
      sixty: 60,
      seventy: 70,
      eighty: 80,
      ninety: 90,
    };
  const NOUN =
      /^(pieces?|pcs|pc|bits?|sheets?|boards?|panels?|shelf|shelves|shells|selves|doors?|sides?|strips?|parts?|lengths|off|offcuts?|backs?|tops?|drawers?|fronts?|squares|cuts|copies|planks?|slabs?|identical|matching|equal)$/,
    MANY =
      /^(pieces|pcs|bits|sheets|boards|panels|shelves|doors|sides|strips|parts|drawers|fronts|squares|planks|slabs|tops|backs)$/;
  const UN = {
    __proto__: null,
    mm: 'mm',
    mil: 'mm',
    mils: 'mm',
    mill: 'mm',
    mills: 'mm',
    ml: 'mm',
    mls: 'mm',
    milli: 'mm',
    millimetre: 'mm',
    millimetres: 'mm',
    millimeter: 'mm',
    millimeters: 'mm',
    million: 'mm',
    mile: 'mm',
    miles: 'mm',
    cm: 'cm',
    cms: 'cm',
    centi: 'cm',
    cents: 'cm',
    cent: 'cm',
    centimetre: 'cm',
    centimetres: 'cm',
    centimeter: 'cm',
    centimeters: 'cm',
    m: 'm',
    mtr: 'm',
    mtrs: 'm',
    metre: 'm',
    metres: 'm',
    meter: 'm',
    meters: 'm',
    inch: 'in',
    inches: 'in',
    foot: 'in',
    feet: 'in',
    ft: 'in',
  };
  s = s
    .replace(
      / (?:buy|bye|times) (?=[\d.]|a |half|to |too |for |zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|\w+ty )/g,
      ' by ',
    )
    .replace(/ (?:to|too) by /g, ' 2 by ')
    .replace(/ for by /g, ' 4 by ')
    .replace(/ by (?:to|too) /g, ' by 2 ')
    .replace(/ by for /g, ' by 4 ')
    .replace(
      / (need|want|get|cut|find|have|makes?) (?:for|fore) (?=(?:pieces|bits|shelves|sheets|panels|boards|strips|doors|sides) )/g,
      ' $1 4 ',
    )
    .replace(
      / (need|want|get|cut|find|have) (?:to|too) (?=(?:pieces|bits|shelves|sheets|panels|boards|strips|doors|sides) )/g,
      ' $1 2 ',
    )
    .replace(/ half a dozen /g, ' 6 ')
    .replace(/ (?:a )?(?:couple|pair)(?: of)? /g, ' 2 ')
    .replace(/ (?:a )?dozen /g, ' 12 ')
    .replace(/ square (?:metres?|meters?|centimetres?|centimeters?) /g, ' area ');
  const w = s.trim().split(' '),
    k = [];
  for (let i = 0; i < w.length; i++) {
    const x = w[i];
    let v = null,
      split = null,
      j = i;
    const at = (n) => w[n] ?? '';
    if (/^\d*\.?\d+$/.test(x)) {
      v = +x;
      if (at(j + 1) === 'hundred' || at(j + 1) === 'thousand') {
        v *= at(j + 1) === 'hundred' ? 100 : 1e3;
        j++;
      }
    } else if (x === 'hundred' || (x === 'thousand' && k.length) || (x === 'a' && at(i + 1) === 'hundred')) {
      v = x === 'thousand' ? 1e3 : 100;
      if (x === 'a') j++;
      const n = at(j + 1) === 'and' ? j + 2 : j + 1;
      if (at(n) in D) {
        v += D[at(n)];
        j = n;
        if (U[at(j + 1)]) v += U[at(++j)];
      }
    } else if (x in D) {
      v = D[x];
      if (U[at(j + 1)]) v += U[at(++j)];
      // "twenty four hundred and forty"
      if (at(j + 1) === 'hundred') {
        v *= 100;
        j++;
        const n = at(j + 1) === 'and' ? j + 2 : j + 1;
        if (at(n) in D) {
          v += D[at(n)];
          j = n;
          if (U[at(j + 1)]) v += U[at(++j)];
        }
      }
    } else if (x in T || x in U) {
      v = x in T ? T[x] : U[x];
      const h = at(j + 1);
      if (h === 'hundred' || h === 'thousand') {
        v *= h === 'hundred' ? 100 : 1e3;
        j++;
        if (h === 'thousand' && at(j + 1) in U && at(j + 2) === 'hundred') {
          v += U[at(j + 1)] * 100;
          j += 2;
        }
        const n = at(j + 1) === 'and' ? j + 2 : j + 1,
          y = at(n);
        if (y in D) {
          v += D[y];
          j = n;
          if (U[at(j + 1)]) v += U[at(++j)];
        } else if (y in T || (y in U && n === j + 2)) {
          v += T[y] ?? U[y];
          j = n;
        }
      } else if (x in U && v && (h in D || h in T)) {
        let r = D[h] ?? T[h];
        j++;
        if (h in D && U[at(j + 1)]) r += U[at(++j)];
        split = [v, r];
        v = v * 100 + r;
      }
    }
    if (v !== null && at(j + 1) === 'point') {
      let d = '',
        n = j + 2;
      for (; at(n) in U || /^(oh|o|\d+)$/.test(at(n)) || at(n) in D || at(n) in T; n++)
        d += /^o/.test(at(n)) && !(at(n) in U) ? 0 : (U[at(n)] ?? T[at(n)] ?? D[at(n)] ?? at(n));
      if (d) {
        v = +(v + '.' + d);
        j = n - 1;
        split = null;
      }
    } else if (v === null && x === 'point' && at(i + 1) in U) {
      v = U[at(i + 1)] / 10;
      j = i + 1;
    }
    if (v === null) {
      k.push(x);
      continue;
    }
    k.push({ n: v, split });
    i = j;
  }
  // halves, units, "a metre 20"
  const is = (x, ...a) => a.includes(x),
    num1 = (x) => x && typeof x === 'object',
    unit = (x) => (typeof x === 'string' && Object.hasOwn(UN, x) ? UN[x] : ''),
    o = [];
  for (let i = 0; i < k.length; i++) {
    let x = k[i];
    const part = (n) => {
      let c = is(k[n], 'a') ? n + 1 : n,
        v = 0;
      if (k[c] === 'half') v = 0.5;
      else if (k[c] === 'quarter') v = 0.25;
      else if (num1(k[n]) && k[n].n === 3 && /^quarters?$/.test(k[n + 1])) return [0.75, n + 1];
      return v ? [v, c] : null;
    };
    const p = part(i);
    if (p) {
      let n = p[1] + 1;
      while (is(k[n], 'of', 'a')) n++;
      if (unit(k[n]) && k[n] !== 'm') {
        o.push({ n: p[0], u: unit(k[n]) });
        i = n;
        continue;
      }
      if (is(k[n], 'sheet', 'board')) {
        o.push('halfsheet');
        i = n;
        continue;
      }
      if (num1(x)) {
        /* 3 quarters of something else */
      } else {
        o.push(x);
        continue;
      }
    }
    if ((is(x, 'a', 'one') && /^(met(re|er)|foot)$/.test(k[i + 1])) || /^met(re|er)$/.test(x)) {
      x = { n: 1 };
      if (is(k[i], 'a', 'one')) i++;
      x.u = UN[k[i]];
    } else if (num1(x)) {
      x = { ...x };
      if (k[i + 1] === 'and') {
        const q = part(i + 2);
        if (q && !(num1(k[i + 2]) && !/^quarter/.test(k[i + 3]))) {
          x.n += q[0];
          x.split = null;
          i = q[1];
        }
      }
      if (unit(k[i + 1])) x.u = unit(k[++i]);
    } else {
      o.push(x);
      continue;
    }
    if (x.u === 'm' || x.u === 'in') {
      if (k[i + 1] === 'and' && part(i + 2)) {
        const q = part(i + 2);
        x.n += q[0];
        i = q[1];
      } else if (x.u === 'm') {
        const n = k[i + 1] === 'and' && unit(k[i + 3]) === 'cm' ? i + 2 : i + 1,
          y = k[n],
          z = k[n + 1];
        if (
          num1(y) &&
          y.n >= 1 &&
          y.n < 100 &&
          (unit(z) === 'cm' || (y.n >= 10 && !unit(z) && !num1(z) && !/^§/.test(z || '') && !NOUN.test(z || ''))) &&
          Number.isInteger(x.n)
        ) {
          x.n = x.n * 100 + y.n; // said in centimetres, so what follows without a unit is too
          x.u = 'cm';
          i = n + (unit(z) ? 1 : 0);
        }
      }
    }
    // "three eighteen mil shelves" is three pieces, "one twenty" is 120
    if (x.split && x.u === 'mm' && x.split[1] <= 45) {
      o.push({ n: x.split[0], amount: 1 });
      x = { n: x.split[1], u: 'mm' };
    }
    o.push(x);
  }
  // "80, no, 90 centimetres": the later one counts
  for (let i = 0; i < o.length; i++)
    if (num1(o[i])) {
      let n = i + 1;
      while (is(o[n], ',')) n++;
      const a = n;
      while (/^(no|sorry|wait|actually|rather|i|mean|make|that|it|or|well|er|erm|um|uh|,)$/.test(o[n])) n++;
      if (n > a && num1(o[n]) && /(no|sorry|wait|actually|rather|mean|make)/.test(o.slice(a, n).join(' '))) {
        if (!o[n].u && o[i].u) o[n].u = o[i].u;
        o.splice(i, n - i);
        i--;
      }
    }
  const N = o.map((x, i) => i).filter((i) => num1(o[i])),
    used = new Set(),
    TH = /^(thick|thickness|gauge)$/,
    LO = /^(long|length|tall|high|height|lengthways)$/,
    WI = /^(wide|width|across|broad|deep|depth)$/,
    role = (x) => (TH.test(x) ? 't' : LO.test(x) ? 'l' : WI.test(x) ? 'w' : '');
  const after = (i) => {
      const a = [];
      for (let n = i + 1; n < o.length && !num1(o[n]); n++) a.push(o[n]);
      return a;
    },
    before = (i) => {
      const a = [];
      for (let n = i - 1; n >= 0 && !num1(o[n]); n--) a.unshift(o[n]);
      return a;
    };
  for (const i of N) {
    const c = is(o[i - 1], 'of', 'is', 'about', 'at') ? i - 2 : i - 1;
    if (/^(thickness|length|width|height|depth)$/.test(o[c]) && !used.has(c)) {
      o[i].r = role(o[c]);
      used.add(c);
      continue;
    }
    const a = after(i);
    for (let n = 0; n < Math.min(5, a.length); n++) {
      const x = a[n];
      if (role(x)) {
        o[i].r = role(x);
        used.add(i + 1 + n);
        break;
      }
      if (
        is(x, 'by', ',', 'with', 'that', 'for', 'to') ||
        /^§/.test(x) ||
        NOUN.test(x) ||
        (is(x, 'and') && !is(a[n + 1], 'more', 'up'))
      )
        break;
    }
  }
  for (const i of N)
    if (!o[i].r) {
      for (let n = i - 1, c = 0; n >= 0 && !num1(o[n]) && c < 5; n--, c++) {
        if (role(o[n]) && !used.has(n) && !is(o[n], 'long', 'deep')) {
          o[i].r = role(o[n]);
          used.add(n);
          break;
        }
        if (is(o[n], ',', 'by') || /^§/.test(o[n])) break;
      }
    }
  for (const i of N) {
    const b =
        ' ' +
        before(i)
          .slice(-6)
          .join(' ')
          .replace(/.*,(?! ?$)/, '') +
        ' ',
      rest = after(i),
      a =
        ' ' +
        rest
          .slice(0, 4)
          .join(' ')
          .replace(/(?:at (?:least|most)|max(?:imum)?|min(?:imum)?)$/, (z) =>
            rest.length <= 4 && num1(o[i + 1 + rest.length]) ? '' : z,
          ) +
        ' ';
    if (
      / (at most|(no|not|nothing) (more|longer|wider|thicker|bigger|larger|over)|max|maximum|up to|under|below|less than|(smaller|shorter|thinner|narrower) than)( \S+)? /.test(
        b,
      ) ||
      /^( (?:thick|long|wide))? (or (less|thinner|smaller|under|shorter)|max|maximum|tops|at most) /.test(a)
    )
      o[i].mode = 'max';
    if (
      (/ (at least|min|minimum|(no|not|nothing) (less|thinner|smaller|shorter|narrower|under)|over|more than|(thicker|longer|wider|bigger|larger) than)( \S+)? /.test(
        b,
      ) &&
        !/ (no|not|nothing) (more|longer|wider|thicker|bigger|larger|over)/.test(b)) ||
      /^( (?:thick|long|wide))? (or (more|thicker|bigger|longer|over|above|wider|larger)|plus|min|minimum|at least|and up|upwards|and over) /.test(
        a,
      )
    )
      o[i].mode = 'min';
    else if (
      !o[i].mode &&
      (/ (about|roughly|around|approx|approximately|circa|ish|like|nearly|almost)( \S+)? $/.test(b) ||
        /^ (ish|ishy|or so|or thereabouts|give or take) /.test(a))
    )
      o[i].mode = 'about';
  }
  // which numbers belong together
  const G = [];
  for (const i of N) {
    const g = G.at(-1),
      p = g?.at(-1),
      mid =
        p === undefined
          ? ''
          : o
              .slice(p + 1, i)
              .filter((x) => !role(x) && !is(x, 'in', 'about', 'roughly', 'around', 'of'))
              .join(' ');
    if (g && mid === 'by') g.push(i);
    else G.push([i]);
  }
  const join = (a, b) =>
    o
      .slice(a + 1, b)
      .filter((x) => !is(x, 'maybe', 'about', 'even'))
      .join(' ');
  const mm = (n, u) => (u === 'cm' ? n * 10 : u === 'm' ? n * 1000 : n),
    saidCm = N.some((i) => o[i].u === 'cm'),
    LEAST = 10, // mm; anything smaller is no size for a piece of wood
    [LL, WW] = big;
  let q = 0,
    t = null;
  const size = [],
    amount = (i, sure) => {
      const x = o[i];
      if (sure && x.n > MOST) {
        q = MOST;
        x.done = 1;
        open(MOST_TEXT);
        return true;
      }
      if (Number.isInteger(x.n) && x.n > 0 && x.n <= MOST) {
        q = Math.max(q, x.n);
        x.done = 1;
        return true;
      }
    };
  const say1 = (i) => `${o[i].n}${o[i].u && o[i].u !== 'in' ? ' ' + o[i].u : ''}`,
    mmOf = (x) => (x.u ? mm(x.n, x.u) : x.n < 3 && x.n % 1 ? x.n * 10 : x.n),
    known = (n) => thickOf([]).includes(n);
  // Everything is in millimetres unless a unit was said. Two exceptions: numbers as small as "2 by 1" can only be metres,
  // and after "1 metre 20" or "80 centimetres" the other numbers are centimetres as well.
  const bare = (n) => [saidCm && n <= 310 && n * 10, n].find((v) => v >= LEAST && v <= LL + 1500) || 0;
  // two sizes in mm, or nothing when no reading makes sense for a sheet
  const pair = (a, b) => {
    if (a.u && b.u) return [mm(a.n, a.u), mm(b.n, b.u)];
    if (a.u || b.u) {
      const k = a.u ? a : b,
        n = a.u ? b.n : a.n,
        v = (k.u === 'm' || n <= 3.1) && n * 1000 <= LL ? n * 1000 : bare(n);
      if (!v) return null;
      return a.u ? [mm(a.n, a.u), v] : [v, mm(b.n, b.u)];
    }
    const x = Math.max(a.n, b.n),
      y = Math.min(a.n, b.n);
    if (x * 1000 <= LL && y * 1000 <= WW) return [a.n * 1000, b.n * 1000];
    const size = (n) => (n <= 3.1 && x >= 20 ? n * 1000 : bare(n)),
      v = [size(a.n), size(b.n)];
    return v[0] && v[1] ? v : null;
  };
  // a length on its own
  const lone = (x) => (x.u ? mm(x.n, x.u) : x.n <= 3.1 || (x.n % 1 && x.n <= 6.5) ? x.n * 1000 : bare(x.n));
  const thick0 = (i, to) => {
    (t ??= []).push({ n: mmOf(o[i]), mode: o[i].mode, to });
    o[i].done = 1;
  };
  // "80 mil birch" is "eighteen mil birch", misheard
  for (const g of G) {
    const x = o[g[0]];
    if (
      g.length === 1 &&
      !x.r &&
      x.u === 'mm' &&
      [50, 60, 70, 80, 90].includes(x.n) &&
      known(x.n / 10 + 10) &&
      !known(x.n) &&
      /^§/.test(o[g[0] + 1] || '')
    )
      x.n = x.n / 10 + 10;
  }
  for (const g of G)
    for (const i of g)
      if (o[i].u === 'in') {
        for (const j of g) o[j].done = 1;
        open(tr('Metric only, so I left out feet and inches'));
      }
  // amounts and lone thicknesses before sizes, as they decide how three numbers in a row are read
  for (const g of G) {
    if (g.length > 1) continue;
    const i = g[0],
      x = o[i],
      a = after(i),
      nx = N[N.indexOf(i) + 1];
    if (x.done || x.r === 'l' || x.r === 'w') continue;
    if (x.amount) {
      amount(i, 1);
      continue;
    }
    if (x.r === 't') {
      const j = nx !== undefined && G.some((h) => h.length === 1 && h[0] === nx) ? join(i, nx) : '';
      if (!(!o[nx]?.r && (/^(or|to)$/.test(j) || (j === 'and' && /between/.test(before(i).join(' ')))))) thick0(i);
      continue;
    }
    if (!x.u) {
      if (
        (nx === i + 1 && x.n <= MOST) ||
        (a.length === 1 && /^off?$/.test(a[0]) && x.n <= 20 && G.some((h) => h[0] === nx && h.length > 1))
      ) {
        if (amount(i)) continue;
      }
      if (/(quantity|qty)( of)?$/.test(before(i).join(' '))) {
        amount(i, 1);
        continue;
      }
      const link = nx !== undefined && /^(or|to|and)$/.test(join(i, nx));
      if (!link) {
        const c = a.findIndex((y) => is(y, 'by', ',', 'and', 'that', 'with', 'from', 'in')),
          b = (c < 0 ? a : a.slice(0, c)).slice(0, 5),
          h = b.findIndex(
            (y, k) =>
              NOUN.test(y) ||
              (k < 2 && x.n <= 20 && /^[a-z]{2,}[^s]s$/.test(y) && !/^(this|does|please|perhaps)$/.test(y)),
          ),
          wood = /^§/.test(b[0] || '');
        if (
          (h >= 0 && !(wood && x.n > 10 && !MANY.test(b[h]))) ||
          /^of (them|those|these|the same)/.test(a.join(' '))
        ) {
          if (amount(i, MANY.test(b[h] || ''))) continue;
        }
        if (wood && x.n <= 10) {
          if (x.n >= 1 && amount(i)) continue;
        }
        if (
          (wood && x.n <= 45) ||
          (/^§/.test(
            before(i)
              .filter((y) => y !== ',')
              .at(-1) || '',
          ) &&
            x.n <= 45 &&
            x.n > 2) ||
          (known(x.n) &&
            x.n > 10 &&
            !G.some((g) => g.length > 2) &&
            (N.length === 1 || (G.some((g) => g.length === 2) && is(o[i + 1], ',', undefined))))
        ) {
          thick0(i);
          continue;
        }
        if (x.n === 1) {
          x.done = 1;
          continue;
        }
      }
    }
  }
  // "12 or 15 mil", "12 to 18 mil", "between 12 and 18": the first takes unit and role from the second
  for (let n = G.length - 2; n >= 0; n--) {
    const g = G[n],
      h = G[n + 1];
    if (g.length > 1 || h.length > 1) continue;
    const x = o[g[0]],
      y = o[h[0]],
      j = join(g[0], h[0]);
    if (
      x.done ||
      (y.r === 'l' && !x.u && j === 'and') ||
      !(j === 'or' || j === 'to' || (j === 'and' && /between/.test(before(g[0]).join(' '))))
    )
      continue;
    x.u ??= y.u;
    x.r ??= y.r;
    x.link = j;
    if (!y.done || t) {
      const small = x.r === 't' || y.done || (x.r === undefined && x.u === 'mm' && y.u === 'mm' && mmOf(y) <= 60);
      if (small) {
        if (!y.done) y.done = 1;
        t = t?.filter((e) => e.n !== mmOf(y)) || [];
        if (j === 'or') {
          t.push({ n: mmOf(x) }, { n: mmOf(y), mode: y.mode });
        } else t.push({ n: mmOf(x), to: mmOf(y), mode: 'range' });
        x.done = 1;
      } else if (!y.done) {
        y.done = 1;
      }
    }
  }
  for (const g of G) {
    if (g.length > 1) continue;
    const i = g[0],
      x = o[i];
    if (x.done || x.r) continue;
    if (((x.u === 'mm' && x.n <= 60) || (x.u === 'cm' && x.n <= 4)) && !/^square/.test(after(i).join(' ')) && !t)
      thick0(i);
  }
  for (const g of G) {
    if (g.length < 2 || o[g[0]].done) continue;
    let a = [...g];
    for (const i of a)
      if (o[i].r === 't' && a.length > 1) {
        thick0(i);
        a = a.filter((j) => j !== i);
      }
    if (a.length > 2) {
      const f = a[0],
        z = a.at(-1),
        fits = (i) => {
          const v = mmOf(o[i]);
          return v >= 2 && v <= 45 && (o[i].u === 'mm' || (o[i].u === 'cm' && v <= 45) || !o[i].u);
        },
        few = !o[f].u && Number.isInteger(o[f].n) && o[f].n <= 12;
      if (few && (t || o.some((x) => MANY.test(x))) && !q && amount(f)) a.shift();
      else if (t && !q && !o[z].u && o[z].n <= 12 && amount(z)) a.pop();
      else {
        const c = [z, f].filter(fits),
          d = c.find((i) => known(mmOf(o[i]))) ?? c[0];
        if (d !== undefined && !t) {
          thick0(d);
          a = a.filter((i) => i !== d);
        }
      }
      a = a.slice(0, 2);
    }
    if (a.length === 1) {
      size.push([o[a[0]].r || 'l', lone(o[a[0]]), o[a[0]]]);
      continue;
    }
    const p = pair(o[a[0]], o[a[1]]);
    if (!p) {
      open(tr`“${decimal(o[a[0]].n)} by ${decimal(o[a[1]].n)}”: not sure which unit, so size is open`);
      continue;
    }
    if (size.some((x) => x[3])) continue;
    a.forEach((i, n) => {
      if (o[i].u === 'mm' && p[n] < 30 && !t && known(p[n]) && o[a[1 - n]].n >= 100) return thick0(i);
      size.push([o[i].r || (o[a[1 - n]].r === 'l' ? 'w' : o[a[1 - n]].r === 'w' ? 'l' : n ? 'w' : 'l'), p[n], o[i], 1]);
    });
  }
  for (const g of G) {
    if (g.length > 1) continue;
    const i = g[0],
      x = o[i];
    if (x.done) continue;
    const v = lone(x),
      a = after(i).slice(0, 3).join(' ');
    if (!v) {
      open(tr`“${say1(i)}”: not sure what that is`);
      continue;
    }
    if (/^(area|square)/.test(a) && !/^square/.test(a)) {
      open(tr('An area alone says nothing about the shape, so size is open'));
      continue;
    }
    if (
      /^square/.test(a) ||
      (/(round|circle|disc|disk|diameter|circular|square)/.test(
        o
          .slice(Math.max(0, i - 5), i + 5)
          .filter((y) => !num1(y))
          .join(' '),
      ) &&
        !x.r &&
        !size.length)
    ) {
      size.push(['l', v, x], ['w', v, x]);
      continue;
    }
    size.push([x.r || (size.some((y) => y[0] === 'l') ? 'w' : 'l'), v, x]);
  }
  const cap = size.find((x) => x[2].mode === 'max'),
    pick = (r) => {
      const a = size.filter((x) => x[0] === r && x[2].mode !== 'max' && x[1] >= 5);
      return a.length ? Math.ceil(a[0][1] - 1e-6) : 0;
    };
  if (cap) open(tr('I can only look for a minimum size, so “at most” is left out'));
  let l = pick('l'),
    W = pick('w');
  if (!l && !W && / (full|whole|half)( size)? (sheet|board|panel)|halfsheet/.test(' ' + o.join(' '))) {
    const f = R.m.length === 1 && mats.find((m) => m.n === R.m[0])?.full[0];
    if (f) [l, W] = / half (sheet|board|panel)|halfsheet/.test(' ' + o.join(' ')) ? [f[1], Math.ceil(f[0] / 2)] : f;
    else open(tr('A full sheet of what? Size is open'));
  }
  if (W && !l) l = W; // only a width: the short side has to be at least that, so both sides do
  if (l) R.l = String(l);
  if (W) R.w = String(W);
  if (q) R.q = q;
  if (t) {
    const all = thickOf(R.m),
      near = (a) => a.sort((x, y) => x - y);
    let r = [];
    for (const e of t) {
      const n = Math.round(e.n * 10) / 10;
      if (!n) continue;
      if (e.mode === 'min') r.push(...all.filter((x) => x >= n - 0.01));
      else if (e.mode === 'max') r.push(...all.filter((x) => x <= n + 0.01));
      else if (e.mode === 'range')
        r.push(...all.filter((x) => x >= Math.min(n, e.to) - 0.01 && x <= Math.max(n, e.to) + 0.01));
      else {
        const d = all.filter((x) => Math.abs(x - n) <= (e.mode === 'about' ? Math.max(1, n * 0.1) : 0) + 0.01),
          c = near([...all])
            .filter((x) => Math.abs(x - n) <= 0.5)
            .sort((x, y) => Math.abs(x - n) - Math.abs(y - n))[0];
        r.push(...(d.length ? d : [c ?? n]));
      }
    }
    R.t = near(unique(r));
    if (!R.t.length) open(tr('No thickness like that in your materials, so it is open'));
  }
  // a word he may have to put right: what followed the thickness, or the number, when that gave no material or no thickness
  const VAGUE =
      /^(?:thick|thickness|thing|something|anything|piece|pieces|bit|bits|sheets?|boards?|panels?|wood|stuff|material|offcuts?|strips?|shelf|shelves|long|wide|deep|and|for|that|with|about|around|roughly|at|by|in|on|or|of|to|the|a|is|it|please|maybe|from|like|which|will|would|could|can|have|need|want|least|most|more|less|just|some|any)$/,
    fresh = (x) => x && x.length > 2 && !VAGUE.test(x) && !UN[x] && !NOUN.test(x);
  if (!R.m.length && !marks.length) {
    const z = s.match(/ (?:mm|mil|mill) ([a-z]+) /)?.[1];
    if (fresh(z)) R.odd = { k: 'm', w: z };
  } else if (!R.t.length && !t) {
    const z = s.match(/ (?:\d+|\w+teen|ten|twelve|twenty|thirty) ([a-z]+) §/)?.[1];
    if (fresh(z)) R.odd = { k: 't', w: z };
  }
  R.got = !!(R.m.length || R.t.length || R.l || q || R.open.length);
  return R;
};
// one sentence, read with his own materials and sheet sizes
const parseSearch = (x) => {
  const all = [...state.mats.flatMap((m) => m.full), ...state.stock.map((p) => [longSide(p), shortSide(p)])];
  return readSentence(
    x,
    state.mats,
    allThicknesses,
    [Math.max(2500, ...all.map((x) => x[0])), Math.max(1250, ...all.map((x) => x[1]))],
    state.words || {},
    language === 'de',
  );
};
// how much of a sentence makes sense as a search; decides between what the phone may have heard
const searchScore = (x) => {
  const r = parseSearch(x);
  return (
    (r.m.length ? 3 : 0) +
    (r.t.length ? 3 : 0) +
    (r.l ? 2 : 0) +
    (r.w ? 2 : 0) +
    (r.q > 1 ? 1 : 0) -
    2 * r.open.length -
    (r.odd ? 1 : 0)
  );
};
