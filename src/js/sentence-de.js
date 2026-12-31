// The German half of finding a piece with one sentence: "drei Böden aus 18er Birke, 80 mal 30 Zentimeter" is turned into the English that
// readSentence() understands, word by word, so there is only one set of rules for what a sentence means. The result doesn't have to
// be good English. Words that aren't in here go through as they are.

// ---- numbers

const DE_UNITS = 'null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf'.split(' ');
const DE_TEENS = { sech: 6, sieb: 7 };
const DE_TENS = { zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 }; // prettier-ignore
// "zweihundertvierzig" is 240, null for anything that isn't a number
function germanNumber(word) {
  if (!word) return null;
  const i = DE_UNITS.indexOf(word);
  if (i >= 0) return i;
  if (Object.hasOwn(DE_TENS, word)) return DE_TENS[word];
  if (word === 'ein') return 1;
  if (word === 'zwo') return 2;
  for (const [part, times] of [['tausend', 1000], ['hundert', 100]]) {
    const at = word.indexOf(part);
    if (at < 0) continue;
    const rest = word.slice(at + part.length).replace(/^und/, ''),
      many = at ? germanNumber(word.slice(0, at)) : 1,
      more = rest ? germanNumber(rest) : 0;
    return many === null || more === null ? null : many * times + more;
  } // prettier-ignore
  const [, teen] = /^(.+)zehn$/.exec(word) || [];
  if (teen) {
    const n = DE_TEENS[teen] ?? germanNumber(teen);
    return n >= 3 && n <= 9 ? 10 + n : null;
  }
  const [, one, ten] = /^(.+)und(.+)$/.exec(word) || [],
    n = one && germanNumber(one);
  return n >= 1 && n <= 9 && Object.hasOwn(DE_TENS, ten) ? DE_TENS[ten] + n : null;
}

// ---- words

// [English, the German words for it]
const inLists = (lists) => Object.fromEntries(lists.flatMap(([en, de]) => de.split(' ').map((w) => [w, en])));
const DE_WOODS = [
  ['birch', 'birke birken'],
  ['oak', 'eiche eichen'],
  ['beech', 'buche buchen'],
  ['spruce', 'fichte fichten'],
  ['pine', 'kiefer kiefern'],
  ['ash', 'esche eschen'],
  ['larch', 'lärche lärchen'],
  ['maple', 'ahorn'],
  ['walnut', 'nussbaum nuss nußbaum'],
  ['cherry', 'kirsche kirsch kirschbaum'],
  ['poplar', 'pappel pappeln pappelholz'],
  ['cork', 'kork'],
  ['bamboo', 'bambus'],
  ['veneer', 'furnier'],
  ['acrylic', 'acryl acrylglas plexiglas'],
  ['plasterboard', 'gipskarton rigips'],
  ['hardboard', 'hartfaser hartfaserplatte'],
];
// what stands behind the wood in one word: Birkensperrholz, Eichenleimholz
const DE_KINDS = inLists([
  ['plywood', 'sperrholz multiplex multiplexplatte multiplexplatten sperrholzplatte sperrholzplatten'],
  ['', 'holz platte platten brett bretter leimholz leimholzplatte leimholzplatten massivholz'],
]);
const DE_WORDS = {
  ...inLists(DE_WOODS),
  ...inLists([
    ['plywood', 'sperrholz sperrholzplatte sperrholzplatten multiplexplatte multiplexplatten multiplexe'],
    ['3 ply', 'dreischicht dreischichtplatte dreischichtplatten dreischichtholz'],
    ['chipboard', 'spanplatte spanplatten span spanholz pressspan pressspanplatte pressspanplatten'],
    ['white', 'weiß weiße weißer weißes weißen weiss weisse beschichtet beschichtete beschichteter beschichteten'],
    ['melamine', 'melamin'],
    ['solid wood', 'leimholz leimholzplatte leimholzplatten massivholz massivholzplatte massiv massives hartholz'],
    ['mdf', 'mdfplatte mdfplatten'],
    ['osb', 'osbplatte osbplatten'],
    ['mm', 'millimeter millimetern milli millis'],
    ['cm', 'zentimeter zentimetern zenti centimeter'],
    ['metre', 'meter metern'],
    ['area', 'quadratmeter quadratmetern qm quadratzentimeter fläche'],
    ['inch', 'zoll'],
    ['feet', 'fuß'],
    ['by', 'mal auf'],
    ['long', 'lang lange langer langes langen'],
    ['length', 'länge'],
    ['wide', 'breit breiter breites breiten'],
    ['width', 'breite'],
    ['high', 'hoch hohe hoher hohes hohen'],
    ['height', 'höhe'],
    ['deep', 'tief tiefer tiefes tiefen'],
    ['depth', 'tiefe'],
    ['thick', 'dick dicker dickes dicken stark starke starker starkes starken'],
    ['thickness', 'dicke stärke materialstärke plattenstärke'],
    ['at least', 'mindestens wenigstens min minimum minimal ab'],
    ['at most', 'höchstens maximal max maximum'],
    ['about', 'ungefähr etwa circa ca zirka grob annähernd'],
    ['over', 'über'],
    ['under', 'unter'],
    ['between', 'zwischen'],
    ['to', 'bis'],
    ['or', 'oder'],
    ['and', 'und'],
    ['not', 'nicht'],
    ['no', 'kein keine keinen keiner nein quatsch falsch'],
    ['wait', 'moment stopp'],
    ['sorry', 'entschuldigung'],
    ['actually', 'eigentlich'],
    ['except', 'außer ausser'],
    ['without', 'ohne'],
    ['anything', 'alles'],
    ['something', 'etwas was irgendwas'],
    ['any', 'egal beliebig irgendein irgendeine'],
    ['pieces', 'stücke stücken teile teilen'],
    ['piece', 'teil'],
    ['offcut', 'rest reststück'],
    ['offcuts', 'reste reststücke resten'],
    ['board', 'brett'],
    ['boards', 'bretter brettern'],
    ['sheet', 'platte'],
    ['sheets', 'platten'],
    ['panel', 'paneel'],
    ['panels', 'paneele'],
    ['shelf', 'boden regalboden regalbrett einlegeboden fachboden'],
    ['shelves', 'böden regalböden regalbretter einlegeböden fachböden regale'],
    ['door', 'tür'],
    ['doors', 'türen'],
    ['side', 'seite seitenteil seitenwand'],
    ['sides', 'seiten seitenteile seitenwände'],
    ['strips', 'streifen leisten'],
    ['fronts', 'fronten front'],
    ['drawers', 'schublade schubladen schubkästen'],
    ['backs', 'rückwand rückwände'],
    ['tops', 'tischplatte tischplatten arbeitsplatte arbeitsplatten'],
    ['cuts', 'zuschnitte'],
    ['identical', 'gleich gleiche gleichen'],
    ['each', 'je jeweils jedes jeder'],
    ['full', 'ganze ganzen ganzes volle vollen komplette'],
    ['half', 'halb halbe halber halben halbes'],
    ['quarter', 'viertel'],
    ['dozen', 'dutzend'],
    ['square', 'quadratisch quadratische quadratisches quadrat'],
    ['round', 'runde runder rundes runden kreis'],
    ['diameter', 'durchmesser'],
    ['need', 'brauche brauch bräuchte braucht brauchen suche suchen benötige'],
    ['have', 'hab habe haben hast gibt'],
    ['i', 'ich wir'],
    ['with', 'mit'],
    ['of', 'aus von vom'],
    ['for', 'für'],
    ['in', 'im'],
    ['the', 'der die das den dem des'],
    ['than', 'als'],
    ['more', 'mehr'],
    ['less', 'weniger'],
    ['longer', 'länger größer grösser'],
    ['please', 'bitte'],
    ['it', 'es'],
    ['is', 'ist sein'],
    ['that', 'dass'],
    ['a', 'eine einer einem einen ein'],
  ]),
};
// where the same word would mean something else, or several belong together
const DE_PHRASES = [
  [/ (?:ich )?wei(?:ß|ss)(?: ich)? nicht /g, ' , '],
  [/ ich meine /g, ' i mean '],
  [/ bis zu /g, ' at most '],
  [/ nicht (?:mehr|länger|breiter|dicker|größer) als /g, ' at most '],
  [/ (?:mehr|länger|breiter|dicker|größer) als /g, ' more than '],
  [/ (?:weniger|kürzer|schmaler|dünner|kleiner) als /g, ' less than '],
  [/ oder (?:mehr|länger|breiter|dicker|größer) /g, ' or more '],
  [/ oder (?:weniger|kürzer|schmaler|dünner|kleiner) /g, ' or less '],
  [/ und (?:mehr|länger|breiter|dicker|größer) /g, ' or more '],
  [/ (?:alles|egal was)(?: ,)? (?:außer|ausser|nur kein|nur keine) /g, ' anything but '],
  [/ ein paar /g, ' some '],
  [/ (?:drei|3)[ -]?schicht\S* /g, ' 3 ply '],
  [/ spanplatten? (?:weiß|weiss|beschichtet) /g, ' white chipboard '],
  [/ o s b /g, ' osb '],
  [/ m d f /g, ' mdf '],
  [/ quadrat ?meter /g, ' quadratmeter '],
];

// ---- the sentence

const DE_LETTER = 'a-z0-9äöüß';
// names: his materials. Their words stay as they are, or his own "Siebdruck Buche" would no longer be found.
// Gives the sentence in English, and what he had said for the woods in it, for the messages: { beech: 'Buche' }
function inEnglish(said, names) {
  const flat = (x) => x.toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim(), // prettier-ignore
    built = names.filter((n) => nameShown(n) !== n),
    own = new Set(
      names
        .filter((n) => !built.includes(n))
        .flatMap((n) => flat(n).split(' '))
        .filter((w) => w.length > 2 && !/^(platten?|bretter|brett|holz|dick|weiß|mit|und|aus)$/.test(w)),
    ),
    kept = [],
    words = {};
  let s = ` ${said
    .toLowerCase()
    .replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2') // 1.200 is a thousand two hundred
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/(\d)\s*[x×*]\s*(?=\d)/g, '$1 mal ')
    .replace(/(\d)\s*-?\s*er(?= |-|$)/g, '$1 mm ')
    .replace(/(\d)([a-zäöü])/g, '$1 $2')
    .replace(/(\D|^)-|-(?=\D)/g, '$1 ')
    .replace(/[,;:!?„“”"]|\.(?!\d)/g, ' , ')
    .replace(/\s+/g, ' ')} `;
  for (const [n, shown] of names
    .flatMap((n) => [
      [n, n],
      [n, nameShown(n)],
    ])
    .sort((a, b) => b[1].length - a[1].length))
    // prettier-ignore
    if (flat(shown))
      s = s.replaceAll(` ${flat(shown)} `, () => {
        kept.push(n.toLowerCase());
        return ` §${kept.length - 1} `;
      });
  s = s.replace(/ eins (?=(?:zwanzig|\S+zig|\S+ßig) )/g, ' 1 meter '); // "eins achtzig" is 1.80 m, however it is written
  for (const [re, by] of DE_PHRASES) s = s.replace(re, by);
  const w = s.trim().split(' '),
    isUnit = (x) => /^(meter|metre|zentimeter|millimeter|cm|mm|m|mal)$/.test(x ?? '');
  const out = w.map((x, i) => {
    const next = w[i + 1],
      number = /^\d/.test(next) || germanNumber(next) !== null;
    if (/^§/.test(x)) return ` ${kept[+x.slice(1)]} `;
    if (own.has(x)) return x;
    if (/^eine?[nmrs]?$/.test(x)) return isUnit(next) || next === 'komma' || w[i - 1] === 'mal' ? 1 : 'a';
    if (x === 'hundert' && /^\d+$/.test(w[i - 1])) return 'hundred';
    const n = germanNumber(x);
    if (n !== null) return n;
    // zwölfer, achtzehner
    const er = /er$/.test(x) && germanNumber(x.slice(0, -2));
    if (er) return `${er} mm`;
    // anderthalb, zweieinhalb
    if (x === 'anderthalb') return 1.5;
    if (x === 'dreiviertel') return 0.75;
    const and = /^(.+?)(?:und)?einhalb$/.exec(x)?.[1];
    if (germanNumber(and) !== null) return germanNumber(and) + 0.5;
    if (x === 'rund' || x === 'so' || x === 'knapp') return number ? 'about' : x === 'rund' ? 'round' : ',';
    if (x === 'stück') return i && !/^(ein|1)$/.test(w[i - 1]) ? 'pieces' : 'piece';
    if (Object.hasOwn(DE_WORDS, x)) {
      if (DE_WOODS.some(([, de]) => de.split(' ').includes(x))) words[DE_WORDS[x]] = upperFirst(x);
      return DE_WORDS[x];
    }
    for (const [en, de] of DE_WOODS)
      for (const wood of de.split(' '))
        if (x.startsWith(wood) && Object.hasOwn(DE_KINDS, x.slice(wood.length))) {
          const all = `${en} ${DE_KINDS[x.slice(wood.length)]}`.trim();
          words[all] = upperFirst(x);
          return all;
        }
    // Schubladenfronten, Schrankseiten
    if (/.(?:fronten|böden|teile|bretter|platten|türen|seiten|wände|leisten|streifen|stücke)$/.test(x)) return 'pieces';
    return x;
  });
  const text = out
    .join(' ')
    .replace(/(\d+) komma (\d+)((?: \d)*)(?= )/g, (_, a, b, c) => `${a}.${b}${c.replace(/ /g, '')}`)
    // "1,80 mal 60" is said in metres and centimetres; with a unit it is clear anyway
    .replace(new RegExp(`(?<![${DE_LETTER}.])([1-4])\\.(\\d\\d)(?![\\d.])(?! (?:mm|cm|m|metre)(?: |$))`, 'g'), '$1$2 cm')
    .replace(/\s+/g, ' '); // prettier-ignore
  return { text, words };
}
