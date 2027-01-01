// RAL Classic, the four-digit colour codes on tins of paint, with the closest a screen gets to each. A sample is there to tell two buckets
// apart and never to choose a colour by: screens differ, and metallic or luminous paint can't be shown at all.
// Numbers and colours come from the package ral-colors (MIT licence), its RGB values and not its older hex values; 6039 was added by hand. The German names
// are there because they are what stands on tins here, sometimes without the number.
//
//   ral   on a paint in state.supplies: the number as text, "7016", or "clear" for what has no colour, missing = not said

const RAL = {
  1000: '#cdba88 Green beige|Grünbeige',
  1001: '#d0b084 Beige|Beige',
  1002: '#d2aa6d Sand yellow|Sandgelb',
  1003: '#f9a800 Signal yellow|Signalgelb',
  1004: '#e49e00 Golden yellow|Goldgelb',
  1005: '#cb8e00 Honey yellow|Honiggelb',
  1006: '#e29000 Maize yellow|Maisgelb',
  1007: '#e88c00 Daffodil yellow|Narzissengelb',
  1011: '#af804f Brown beige|Braunbeige',
  1012: '#ddaf27 Lemon yellow|Zitronengelb',
  1013: '#e3d9c6 Oyster white|Perlweiß',
  1014: '#ddc49a Ivory|Elfenbein',
  1015: '#e6d2b5 Light ivory|Hellelfenbein',
  1016: '#f1dd38 Sulfur yellow|Schwefelgelb',
  1017: '#f6a950 Saffron yellow|Safrangelb',
  1018: '#faca30 Zinc yellow|Zinkgelb',
  1019: '#a48f7a Grey beige|Graubeige',
  1020: '#a08f65 Olive yellow|Olivgelb',
  1021: '#f6b600 Colza yellow|Rapsgelb',
  1023: '#f7b500 Traffic yellow|Verkehrsgelb',
  1024: '#ba8f4c Ochre yellow|Ockergelb',
  1026: '#ffff00 Luminous yellow|Leuchtgelb',
  1027: '#a77f0e Curry|Currygelb',
  1028: '#ff9b00 Melon yellow|Melonengelb',
  1032: '#e2a300 Broom yellow|Ginstergelb',
  1033: '#f99a1c Dahlia yellow|Dahliengelb',
  1034: '#eb9c52 Pastel yellow|Pastellgelb',
  1035: '#908370 Pearl beige|Perlbeige',
  1036: '#80643f Pearl gold|Perlgold',
  1037: '#f09200 Sun yellow|Sonnengelb',
  2000: '#d56f00 Yellow orange|Gelborange',
  2001: '#b6481c Red orange|Rotorange',
  2002: '#bc3823 Vermilion|Blutorange',
  2003: '#f17829 Pastel orange|Pastellorange',
  2004: '#de5306 Pure orange|Reinorange',
  2005: '#ff4b11 Luminous orange|Leuchtorange',
  2007: '#ffb700 Luminous bright orange|Leuchthellorange',
  2008: '#e86b22 Bright red orange|Hellrotorange',
  2009: '#da530a Traffic orange|Verkehrsorange',
  2010: '#cc5d29 Signal orange|Signalorange',
  2011: '#dd6e0f Deep orange|Tieforange',
  2012: '#d1654e Salmon orange|Lachsorange',
  2013: '#8f3e26 Pearl orange|Perlorange',
  2017: '#fa4402 RAL orange|RAL Orange',
  3000: '#a42821 Flame red|Feuerrot',
  3001: '#982323 Signal red|Signalrot',
  3002: '#982222 Carmine red|Karminrot',
  3003: '#841922 Ruby red|Rubinrot',
  3004: '#691b23 Purple red|Purpurrot',
  3005: '#58181f Wine red|Weinrot',
  3007: '#3d2022 Black red|Schwarzrot',
  3009: '#663029 Oxide red|Oxidrot',
  3011: '#772424 Brown red|Braunrot',
  3012: '#c2856d Beige red|Beigerot',
  3013: '#952e25 Tomato red|Tomatenrot',
  3014: '#c97375 Antique pink|Altrosa',
  3015: '#d7a0a6 Light pink|Hellrosa',
  3016: '#a43c30 Coral red|Korallenrot',
  3017: '#c8545d Rose|Rosé',
  3018: '#c43e4a Strawberry red|Erdbeerrot',
  3020: '#b81d13 Traffic red|Verkehrsrot',
  3022: '#cc6955 Salmon pink|Lachsrot',
  3024: '#ff2a24 Luminous red|Leuchtrot',
  3026: '#ff2620 Luminous bright red|Leuchthellrot',
  3027: '#a9263d Raspberry red|Himbeerrot',
  3028: '#c92b26 Pure red|Reinrot',
  3031: '#a43338 Orient red|Orientrot',
  3032: '#6e1c24 Pearl ruby red|Perlrubinrot',
  3033: '#a2392e Pearl pink|Perlrosa',
  4001: '#836083 Red lilac|Rotlila',
  4002: '#8c3c4b Red violet|Rotviolett',
  4003: '#c4608c Heather violet|Erikaviolett',
  4004: '#641d39 Claret violet|Bordeauxviolett',
  4005: '#7b679a Blue lilac|Blaulila',
  4006: '#913073 Traffic purple|Verkehrspurpur',
  4007: '#47243c Purple violet|Purpurviolett',
  4008: '#874b83 Signal violet|Signalviolett',
  4009: '#9d8592 Pastel violet|Pastellviolett',
  4010: '#bb3e77 Telemagenta|Telemagenta',
  4011: '#716287 Pearl violet|Perlviolett',
  4012: '#6d6b7f Pearl blackberry|Perlbrombeer',
  5000: '#384e6f Violet blue|Violettblau',
  5001: '#1d4c64 Green blue|Grünblau',
  5002: '#1e367b Ultramarine blue|Ultramarinblau',
  5003: '#263855 Sapphire blue|Saphirblau',
  5004: '#1a1e28 Black blue|Schwarzblau',
  5005: '#005187 Signal blue|Signalblau',
  5007: '#426a8c Brilliant blue|Brillantblau',
  5008: '#2d3a44 Grey blue|Graublau',
  5009: '#2d5e78 Azure blue|Azurblau',
  5010: '#004e7c Gentian blue|Enzianblau',
  5011: '#1e2b3d Steel blue|Stahlblau',
  5012: '#2e88b6 Light blue|Lichtblau',
  5013: '#223053 Cobalt blue|Kobaltblau',
  5014: '#687c96 Pigeon blue|Taubenblau',
  5015: '#0b7bb0 Sky blue|Himmelblau',
  5017: '#005a8c Traffic blue|Verkehrsblau',
  5018: '#1b8b8c Turquoise blue|Türkisblau',
  5019: '#0f5d84 Capri blue|Capriblau',
  5020: '#00414b Ocean blue|Ozeanblau',
  5021: '#007577 Water blue|Wasserblau',
  5022: '#2b2c5a Night blue|Nachtblau',
  5023: '#4a688d Distant blue|Fernblau',
  5024: '#6792ac Pastel blue|Pastellblau',
  5025: '#2c697c Pearl Gentian blue|Perlenzian',
  5026: '#1b2f52 Pearl night blue|Perlnachtblau',
  6000: '#3b7460 Patina green|Patinagrün',
  6001: '#316834 Emerald green|Smaragdgrün',
  6002: '#2d5a27 Leaf green|Laubgrün',
  6003: '#4e533b Olive green|Olivgrün',
  6004: '#084442 Blue green|Blaugrün',
  6005: '#114232 Moss green|Moosgrün',
  6006: '#3b392e Grey olive|Grauoliv',
  6007: '#2a3222 Bottle green|Flaschengrün',
  6008: '#36342a Brown green|Braungrün',
  6009: '#27362a Fir green|Tannengrün',
  6010: '#486f38 Grass green|Grasgrün',
  6011: '#697d58 Reseda green|Resedagrün',
  6012: '#303d3a Black green|Schwarzgrün',
  6013: '#7a765a Reed green|Schilfgrün',
  6014: '#464135 Yellow olive|Gelboliv',
  6015: '#3c3d36 Black olive|Schwarzoliv',
  6016: '#006a4c Turquoise green|Türkisgrün',
  6017: '#53803f May green|Maigrün',
  6018: '#599a39 Yellow green|Gelbgrün',
  6019: '#b7ceac Pastel green|Weißgrün',
  6020: '#36422f Chrome green|Chromoxidgrün',
  6021: '#879a77 Pale green|Blassgrün',
  6022: '#393327 Brown olive|Braunoliv',
  6024: '#008450 Traffic green|Verkehrsgrün',
  6025: '#5a6e3b Fern green|Farngrün',
  6026: '#005f4e Opal green|Opalgrün',
  6027: '#80bab5 Light green|Lichtgrün',
  6028: '#305442 Pine green|Kieferngrün',
  6029: '#00703c Mint green|Minzgrün',
  6032: '#1c8051 Signal green|Signalgrün',
  6033: '#48877f Mint turquoise|Minttürkis',
  6034: '#7cadac Pastel turquoise|Pastelltürkis',
  6035: '#134d24 Pearl green|Perlgrün',
  6036: '#07584b Pearl opal green|Perlopalgrün',
  6037: '#008c27 Pure green|Reingrün',
  6038: '#00b612 Luminous green|Leuchtgrün',
  6039: '#b3c43e Fibrous green|Fasergrün',
  7000: '#7b888e Squirrel grey|Fehgrau',
  7001: '#8e969d Silver grey|Silbergrau',
  7002: '#7f7863 Olive grey|Olivgrau',
  7003: '#787769 Moss grey|Moosgrau',
  7004: '#9b9b9b Signal grey|Signalgrau',
  7005: '#6b6e6b Mouse grey|Mausgrau',
  7006: '#756a5e Beige grey|Beigegrau',
  7008: '#725f3c Khaki grey|Khakigrau',
  7009: '#5c6058 Green grey|Grüngrau',
  7010: '#585c56 Tarpaulin grey|Zeltgrau',
  7011: '#53595d Iron grey|Eisengrau',
  7012: '#585d5e Basalt grey|Basaltgrau',
  7013: '#565044 Brown grey|Braungrau',
  7015: '#505359 Slate grey|Schiefergrau',
  7016: '#383e42 Anthracite grey|Anthrazitgrau',
  7021: '#303234 Black grey|Schwarzgrau',
  7022: '#4c4a44 Umbra grey|Umbragrau',
  7023: '#7f8076 Concrete grey|Betongrau',
  7024: '#46494f Graphite grey|Graphitgrau',
  7026: '#384345 Granite grey|Granitgrau',
  7030: '#918e85 Stone grey|Steingrau',
  7031: '#5d686d Blue grey|Blaugrau',
  7032: '#b4b0a1 Pebble grey|Kieselgrau',
  7033: '#7e8274 Cement grey|Zementgrau',
  7034: '#90886f Yellow grey|Gelbgrau',
  7035: '#c5c7c4 Light grey|Lichtgrau',
  7036: '#979392 Platinum grey|Platingrau',
  7037: '#7a7b7a Dusty grey|Staubgrau',
  7038: '#afb1a9 Agate grey|Achatgrau',
  7039: '#6a665e Quartz grey|Quarzgrau',
  7040: '#989ea1 Window grey|Fenstergrau',
  7042: '#8e9291 Traffic grey A|Verkehrsgrau A',
  7043: '#4f5250 Traffic grey B|Verkehrsgrau B',
  7044: '#b6b3a8 Silk grey|Seidengrau',
  7045: '#8e9295 Telegrey 1|Telegrau 1',
  7046: '#7f868a Telegrey 2|Telegrau 2',
  7047: '#c8c8c7 Telegrey 4|Telegrau 4',
  7048: '#807b73 Pearl mouse grey|Perlmausgrau',
  8000: '#866a3e Green brown|Grünbraun',
  8001: '#99632b Ochre brown|Ockerbraun',
  8002: '#774d3e Signal brown|Signalbraun',
  8003: '#7c4b27 Clay brown|Lehmbraun',
  8004: '#8a4931 Copper brown|Kupferbraun',
  8007: '#6d462b Fawn brown|Rehbraun',
  8008: '#6f4a25 Olive brown|Olivbraun',
  8011: '#583827 Nut brown|Nussbraun',
  8012: '#64332b Red brown|Rotbraun',
  8014: '#483526 Sepia brown|Sepiabraun',
  8015: '#5d2f27 Chestnut brown|Kastanienbraun',
  8016: '#4b2b20 Mahogany brown|Mahagonibraun',
  8017: '#432f29 Chocolate brown|Schokoladenbraun',
  8019: '#3d3635 Grey brown|Graubraun',
  8022: '#1a1719 Black brown|Schwarzbraun',
  8023: '#a05729 Orange brown|Orangebraun',
  8024: '#765038 Beige brown|Beigebraun',
  8025: '#735847 Pale brown|Blassbraun',
  8028: '#4f3a2a Terra brown|Terrabraun',
  8029: '#7d4031 Pearl copper|Perlkupfer',
  9001: '#e9e0d2 Cream|Cremeweiß',
  9002: '#d7d5cb Grey white|Grauweiß',
  9003: '#ecece7 Signal white|Signalweiß',
  9004: '#2b2b2c Signal black|Signalschwarz',
  9005: '#0e0e10 Jet black|Tiefschwarz',
  9006: '#a1a1a0 White aluminium|Weißaluminium',
  9007: '#878581 Grey aluminium|Graualuminium',
  9010: '#f1ece1 Pure white|Reinweiß',
  9011: '#27292b Graphite black|Graphitschwarz',
  9012: '#fffde6 Clean room white|Reinraumweiß',
  9016: '#f1f0ea Traffic white|Verkehrsweiß',
  9017: '#2a292a Traffic black|Verkehrsschwarz',
  9018: '#c8cbc4 Papyrus white|Papyrusweiß',
  9022: '#858583 Pearl light grey|Perlhellgrau',
  9023: '#797b7a Pearl dark grey|Perldunkelgrau',
};
const CLEAR = 'clear';
const isRal = (code) => Object.hasOwn(RAL, code ?? '');
const ralColour = (code) => RAL[code].slice(0, 7);
const ralNames = (code) => RAL[code].slice(8).split('|'); // English, German
const ralName = (code) => ralNames(code)[language === 'de' ? 1 : 0];
const ralOther = (code) => ralNames(code)[language === 'de' ? 0 : 1];
const ralText = (code) => (code === CLEAR ? tr('Colourless') : isRal(code) ? `RAL ${code} ${ralName(code)}` : '');
// from what was typed: "7016", "RAL 7016" or "ral7016". What isn't a code comes back empty
const readRal = (text) => {
  const [, code] = /^\s*(?:RAL)?[\s-]*(\d{4})\s*$/i.exec(text ?? '') || [];
  return isRal(code) ? code : '';
};
// what is said of a paint's colour: the RAL code with its name, a wood tone (see paint-types.js), or his own words (col)
const colourText = (s) => ralText(s.ral) || toneName(s.tone) || s.col || '';
// the same, but not where the type says it already: a clear lacquer is colourless
const colourSaid = (s) => (typeOf(s).clear === 2 ? '' : colourText(s));
// short, for the end of a name
const colourShort = (s) => (isRal(s.ral) ? `RAL ${s.ral}` : toneName(s.tone) || s.col || '');
// what is saved of an answer
const readColour = (x) => (x === CLEAR ? CLEAR : readRal(x));
// from a name such as "White RAL 9010, matt"
const ralInName = (name) => readRal(/\bRAL[\s-]*\d{4}\b/i.exec(name)?.[0]);
// "grün", "gruen" and "grun" are the same, for names and for what is typed
const plainWords = (text) =>
  String(text ?? '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/([aou])e/g, '$1')
    .split(/[^a-z0-9]+/)
    .filter((w) => w && w !== 'ral');
// every code that fits what was typed: the beginning of a number, or of a name in English or German. "schw" finds Schwefelgelb first, as
// it begins with that, and then Tiefschwarz, which only has it inside
function findRal(text) {
  if (readRal(text)) return [readRal(text)];
  const wanted = plainWords(text);
  if (!wanted.length || wanted.join('').length < 2) return [];
  const rank = (code) => {
    const words = plainWords(`${code} ${ralName(code)} ${ralOther(code)}`),
      each = wanted.map((w) =>
        words.some((x) => x.startsWith(w))
          ? 0
          : w.length > 2 && !/^\d/.test(w) && words.some((x) => x.includes(w))
            ? 1
            : 9,
      );
    return Math.max(...each);
  };
  return Object.keys(RAL)
    .map((code) => [code, rank(code)])
    .filter(([, r]) => r < 9)
    .sort((a, b) => a[1] - b[1] || a[0] - b[0])
    .map(([code]) => code);
}
// the round sample. The code stands beside it as text wherever there is room; where it doesn't, say = 1 reads it out
// look = a class for how it shines, see sheenLook() in paint-types.js
const ralDot = (code, say, look = '') =>
  ralText(code)
    ? `<i class="ral${code === CLEAR ? ' clear' : ''}${look}"${isRal(code) ? ` style="background:${ralColour(code)}"` : ''}${say ? ` role="img" aria-label="${ralText(code)}"` : ''}></i>`
    : '';
// a colour as on a colour fan, for a list with the class "fan": the colour big, number and name below it. more = a last line, on = the one he has,
// mark = what stands on the colour itself
const ralCard = (code, action, { more, on, mark = '', id = `ral-${code}` } = {}) =>
  `<button id="${id}" data-a="${action}" data-v="${code}" class="${code === CLEAR || id === 'showcolour' ? 'wide' : ''}${on ? ' on' : ''}"${on ? ' aria-pressed="true"' : ''}><i${code === CLEAR ? ' class="clear"' : ` style="background:${ralColour(code)}"`}>${mark}</i><span>${code === CLEAR ? tr('Colourless') : code}<small>${code === CLEAR ? '' : ralName(code)}${more ? `${code === CLEAR ? '' : '<br>'}${more}` : ''}</small></span></button>`;
const ralHtml = (code, look) =>
  ralText(code)
    ? `<span class="fact">${ralDot(code, 0, look)}<span>${ralText(code).replace('RAL ', 'RAL\u00a0')}</span></span>`
    : '';

// The same colour in other systems, as [name, value]: only what is of use for something printed or painted, so no HEX, RGB or HSL, which are for
// screens. CMYK is worked out from the screen colour by the plain formula, without the profile of any printer, so it is a start and not
// a print order. Pantone and NCS can't be worked out, only looked up.
function colourValues(code) {
  const hex = ralColour(code),
    parts = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)),
    top = Math.max(...parts),
    percent = (x) => Math.round(x * 100);
  return [['CMYK', [...parts.map((x) => percent(top ? 1 - x / top : 0)), percent(1 - top / 255)].join(' ')]];
}

// ---- groups for the filter, as in a shop: "red" is everything that is roughly red, from pink to purple. A colour in between is in
// several. The first digit of the code alone won't do: pink is spread over the 3000s and 4000s, and turquoise is both blue and green.
// [name, for one paint; its sample; plural, for a button that leads to all of them]
const COLOUR_GROUPS = {
  white: [tr('White'), '#f1ece1', tr('Whites')],
  beige: [tr('Beige'), '#ddc49a', tr('Beiges')],
  yellow: [tr('Yellow'), '#f7b500', tr('Yellows')],
  orange: [tr('Orange'), '#e86b22', tr('Oranges')],
  red: [tr('Red'), '#b81d13', tr('Reds')],
  pink: [tr('Pink'), '#d7a0a6', tr('Pinks')],
  violet: [tr('Violet'), '#874b83', tr('Violets')],
  blue: [tr('Blue'), '#005a8c', tr('Blues')],
  green: [tr('Green'), '#316834', tr('Greens')],
  brown: [tr('Brown'), '#6d462b', tr('Browns')],
  grey: [tr('Grey'), '#8e9291', tr('Greys')],
  black: [tr('Black'), '#0e0e10', tr('Blacks')],
  clear: [tr('Colourless')],
};
// how light a colour is (0 to 100), how strong, and its place on the colour wheel in degrees, as the eye sees it (CIE LCh)
function lightStrongHue(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
      const x = parseInt(hex.slice(i, i + 2), 16) / 255;
      return x > 0.04045 ? ((x + 0.055) / 1.055) ** 2.4 : x / 12.92;
    }),
    f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116),
    x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505),
    y = f(0.2126 * r + 0.7152 * g + 0.0722 * b),
    z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089),
    [u, v] = [500 * (x - y), 200 * (y - z)];
  return [116 * y - 16, Math.hypot(u, v), ((Math.atan2(v, u) * 180) / Math.PI + 360) % 360];
}
function colourGroups(code) {
  if (code === CLEAR) return [CLEAR];
  if (!isRal(code)) return [];
  const row = +code[0], // RAL's own rows: yellow, orange, red, violet, blue, green, grey, brown, white and black
    [light, strong, hue] = lightStrongHue(ralColour(code)),
    reddish = hue >= 320 || hue <= 40,
    is = {
      white: light > 80 && (row === 9 || (row === 1 && strong < 18)),
      beige: light > 53 && strong > 7 && strong < 43 && (row === 1 || row === 9) && hue < 95,
      yellow: row === 1 ? strong > 24 : strong > 39 && hue > 75 && hue < 112,
      orange: row === 2 || (strong > 54 && hue > 45 && hue < 72),
      red: row === 3 || (row === 2 && hue < 49) || (reddish && strong > 20),
      pink: reddish && light > 44 && strong > 20 && strong < 61,
      violet: row === 4 || (strong > 12 && hue > 290 && hue < 340),
      blue: row === 5 || (strong > 12 && hue > 184 && hue < 290),
      green: row === 6 || (row === 5 && hue < 219),
      brown: row === 8 || (hue > 30 && hue < 102 && strong > 6 && (light < 46 ? strong < 31 : row === 1 && light < 58)),
      grey: row === 7 || (row === 9 && light > 45 && light < 70),
      black: light < 19 && strong < 16,
    };
  return Object.keys(is).filter((k) => is[k]);
}
const coloursText = (n) => trN(n, '1 colour', '{0} colours');
// the same groups for a colour in his own words, in English or German, as far as they name one: "dark green" is green
const GROUP_WORDS = {
  white: /white|weiss|cream|creme/,
  beige: /beige|cream|creme|ivory|elfenbein|sand/,
  yellow: /yellow|gelb|ochre|ocker/,
  orange: /orange|apricot/,
  red: /\bred|rot(e[mnrs]?)?\b|\brot|burgundy|bordeaux/,
  pink: /pink|rosa|magenta/,
  violet: /violet|purple|lila|lilac|lavend|flieder/,
  blue: /blue|blau|navy|turquoise|turkis|petrol|teal/,
  green: /green|grun|gruen|oliv|mint|turquoise|turkis|teal/,
  brown: /brown|braun|chocolate|schoko/,
  grey: /gr[ea]y|grau|silver|silber|anthra[cz]it/,
  black: /black|schwarz/,
  clear: /\bclear|klar|transparent|colourless|colorless|farblos/,
};
const wordGroups = (text) => {
  const plain = String(text ?? '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
  return Object.keys(GROUP_WORDS).filter((k) => GROUP_WORDS[k].test(plain));
};
// by number, but in a group the row of RAL's own that most of them are from comes first, so "Red" doesn't begin with the oranges
function ralsIn(group) {
  const all = Object.keys(RAL).filter((c) => group === 'all' || colourGroups(c).includes(group)),
    row = (c) => all.filter((x) => x[0] === c[0]).length;
  return group === 'all' ? all : all.sort((a, b) => row(b) - row(a) || a - b);
}
// ---- the order of a rainbow, for sorting. Neither RAL's numbers nor the place on the colour wheel alone give one: both put pale, dark and
// strong colours next to each other at random. So each colour is in exactly one band, and the bands run from red to pink, then the browns,
// then white to black. Within a band lightness decides, one from dark to light and the next one back, so there is no jump where they meet.
// The colour fan has another order, as a strip of it can go from light to dark by itself, see fanStrips in colour-fan.js.
const RAINBOW_BANDS = ['red', 'orange', 'yellow', 'green', 'turquoise', 'blue', 'violet', 'pink', 'brown', 'grey'];
function rainbowBand(code) {
  const [light, strong, hue] = lightStrongHue(ralColour(code));
  if (strong < 11 || (light < 20 && strong < 14) || ('79'.includes(code[0]) && strong < 16)) return 'grey'; // white and black too
  if (hue > 25 && hue < 105 && (strong < 36 || (hue > 35 && light < 46 && strong < 46))) return 'brown'; // and beige
  if (hue >= 340 || hue < 12) return hue < 350 || light > 42 ? 'pink' : 'red';
  return hue < 41 ? 'red' : hue < 66 ? 'orange' : hue < 112 ? 'yellow' : hue < 172 ? 'green' : hue < 222 ? 'turquoise' : hue < 291 ? 'blue' : 'violet'; // prettier-ignore
}
const RAINBOW = Object.keys(RAL)
  .map((code) => {
    const band = RAINBOW_BANDS.indexOf(rainbowBand(code)),
      [light] = lightStrongHue(ralColour(code));
    return { code, band, at: band % 2 || band > 7 ? -light : light };
  })
  .sort((a, b) => a.band - b.band || a.at - b.at)
  .map(({ code }) => code);
const rainbowPlace = Object.fromEntries(RAINBOW.map((code, i) => [code, i]));
// A colour in his own words stands right behind a typical one of its group. Of two groups the later one says more: "reddish brown" is a brown
const TYPICAL = { white: '9010', beige: '1014', yellow: '1023', orange: '2009', red: '3020', pink: '4003', violet: '4008', blue: '5017', green: '6024', brown: '8017', grey: '7042', black: '9005' }; // prettier-ignore
// A wood tone stands behind the closest colour of RAL's
const typicalOf = (s) =>
  closestRal[toneOf(s)] ||
  TYPICAL[
    wordGroups(s.col)
      .filter((k) => k !== CLEAR)
      .at(-1)
  ];
const isClear = (s) => s.ral === CLEAR || (!isRal(s.ral) && !typicalOf(s) && wordGroups(s.col).includes(CLEAR));
const paintBand = (s) => (isRal(s.ral) ? rainbowBand(s.ral) : typicalOf(s) ? rainbowBand(typicalOf(s)) : isClear(s) ? CLEAR : ''); // prettier-ignore
// Where a paint stands. What has no colour that is known comes after all others, colourless first, also with the order turned around (dir −1)
const colourPlace = (s, dir = 1) =>
  isRal(s.ral) ? rainbowPlace[s.ral] : typicalOf(s) ? rainbowPlace[typicalOf(s)] + 0.5 : dir * (isClear(s) ? 1e4 : 1e5);
const groupDot = (k) =>
  !COLOUR_GROUPS[k]
    ? ''
    : k === CLEAR
      ? '<i class="ral clear"></i>'
      : `<i class="ral" style="background:${COLOUR_GROUPS[k][1]}"></i>`;
