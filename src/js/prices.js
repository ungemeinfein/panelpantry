// The supplier's price list: what the app estimates with until someone types a price of their own.
//
// Holz Possling, Berlin, online price list, prices per m² including VAT. For an update, read the pages again and change the date.
// They are looked up here and never copied into the saved state: an update reaches every phone, and typed prices always win.

const PRICES_FROM = '29 December 2026';
// € per metre of saw cut, the same for every material
const CUT_PRICE = 1;
// in every price of the list; typed prices are taken to include it too
const VAT = 0.19;
// material: { thickness: { sheet size, or "cut" for parts cut to size: [€ per m², product number] } }
// No "cut" = the supplier has no such article for that thickness, so the whole sheet is probably paid.
// Where there are several qualities: birch ply is BB/BB, at 2500 x 1250 BB/C, but 9 mm I/II. White is 1630 matt, oak is the rustic one.
const LIST_PRICES = {
  MDF: {
    3: { '2800x2070': [4.45, '400375'] },
    4: { '2800x2070': [5.85, '400376'] },
    5: { '2800x2070': [6.95, '400377'] },
    6: { '2800x2070': [7.2, '400094'] },
    8: { '2800x2070': [7.65, '400308'] },
    10: { '2800x2070': [8.35, '400309'], cut: [12.5, '404315'] },
    12: { '2800x2070': [9.75, '400312'], cut: [14.5, '404306'] },
    16: { '2800x2070': [12.8, '400487'], cut: [19.3, '404368'] },
    19: { '2800x2070': [15.3, '400497'], cut: [22.8, '404333'] },
    22: { '2800x2070': [17.8, '400498'], cut: [26.5, '405700'] },
    25: { '2800x2070': [20.8, '400499'] },
  },
  'Birch ply': {
    4: { '3000x1500': [18.3, '400542'], cut: [21.5, '400062'] },
    6.5: { '3000x1500': [22.95, '400543'], cut: [26.95, '400064'] },
    9: { '2500x1250': [43.5, '400072'], '3000x1500': [26.5, '400544'], cut: [30.95, '400066'] },
    12: { '2500x1250': [28.6, '400553'], '3000x1500': [31.95, '400545'], cut: [37.5, '400068'] },
    15: { '2500x1250': [33.65, '400554'], '3000x1500': [36.95, '400546'], cut: [42.95, '400340'] },
    18: { '2500x1250': [39.5, '400555'], '3000x1500': [42.5, '400547'], cut: [49.5, '400352'] },
    21: { '2500x1250': [45.85, '400556'], '3000x1500': [49.95, '400548'], cut: [57.95, '400481'] },
    24: { '3000x1500': [57.95, '400549'], cut: [67, '400372'] },
    27: { '3000x1500': [64.95, '400550'] },
    30: { '3000x1500': [72, '400551'], cut: [84.95, '400392'] },
  },
  Chipboard: {
    8: { '2800x2070': [5.85, '400050'], cut: [8.75, '404011'] },
    10: { '2800x2070': [6.45, '400141'], cut: [9.65, '404031'] },
    13: { '2800x2070': [7.2, '400052'], cut: [10.8, '404051'] },
    16: { '2800x2070': [7.45, '400053'], cut: [11.3, '404071'] },
    19: { '2800x2070': [8.75, '400054'], cut: [12.95, '404091'] },
    22: { '2800x2070': [9.95, '400055'], cut: [15.3, '404115'] },
    25: { '2800x2070': [12.3, '400059'] },
  },
  'White chipboard': {
    12: { '2800x2070': [14.95, '480204'], cut: [22.5, '480455'] },
    16: { '2800x2070': [15.3, '480205'], cut: [22.95, '481199'] },
    19: { '2800x2070': [15.8, '480206'], cut: [23.8, '481200'] },
    22: { '2800x2070': [19.8, '480228'] },
    25: { '2800x2070': [21.95, '480229'] },
  },
  OSB: {
    12: { '2500x1250': [8.45, '431013'] },
    15: { '2500x1250': [10.2, '431015'], cut: [14.5, '432000'] },
    18: { '2500x1250': [12.25, '431017'] },
    22: { '2500x1250': [14.85, '430141'] },
  },
  'Spruce 3-ply': {
    19: { '5000x2050': [35.2, '400789'], cut: [47.5, '401262'] },
    22: { '5000x2050': [38.8, '400792'] },
    27: { '5000x2050': [44.95, '400795'] },
  },
  'Oak panel': {
    19: { '5000x1230': [78, '580493'], cut: [104, '580489'] },
    27: { '5000x1230': [109, '580494'], cut: [154, '580490'] },
    38: { '5000x1230': [154, '580543'], cut: [204, '580491'] },
  },
};
// key as in m.buy: 19|2800x2070 or 19|cut. as = the name a renamed material came with
function listPrice(m, key) {
  const [t, size] = key.split('|'),
    of = (list, k) => (list && Object.hasOwn(list, k) ? list[k] : undefined),
    found = of(of(of(LIST_PRICES, m.as || m.n), t), size);
  return found ? { m2: found[0], no: found[1] } : {};
}
// price per m² and product number of a material: what was typed, otherwise from the list
const priceOf = (m, key) => ({ ...listPrice(m, key), ...m?.buy?.[key] });
const cutPrice = (m) => m.cut ?? CUT_PRICE;
