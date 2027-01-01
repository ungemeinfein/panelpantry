// The number of a barcode, and what the public list of products says about it. No screen in here, see scan.js.

const MOST_EANS = 8;
// what the bars say, as 13 digits (8 on small things, 14 on outer cartons); '' unless its check digit is right, so a misread is never kept
function readEan(text) {
  let t = String(text ?? '').replace(/[\s-]/g, '');
  if (!/^(\d{8}|\d{12,14})$/.test(t)) return '';
  if (t.length === 12) t = '0' + t; // American codes are the same with a 0 in front
  if (t.length === 14 && t[0] === '0') t = t.slice(1);
  const sum = [...t].reverse().reduce((n, x, i) => n + x * (i % 2 ? 3 : 1), 0);
  return +t && sum % 10 === 0 ? t : '';
}
const readEans = (list) => unique((Array.isArray(list) ? list : []).map(readEan).filter(Boolean)).slice(0, MOST_EANS);
// what a product of the public list means for the questions of this app. He sees and confirms every bit of it, so a guess may be wrong
function guessFrom(product) {
  const text = (x) =>
      String(x ?? '')
        .replace(/\s+/g, ' ')
        .trim(),
    title = text(product?.product_name_de) || text(product?.product_name),
    brand = text(text(product?.brands).split(',')[0]);
  if (!title) return null;
  const full = title.toLowerCase().includes(brand.toLowerCase()) ? title : `${brand} ${title}`,
    all = `${full} ${text(product.quantity)}`,
    [volume, amt, unit] = /(\d+(?:[.,]\d+)?)\s*(ml|l|litres?|liters?)(?![a-zäöü])/i.exec(all) || [],
    [size, d, len] =
      /(?:Ø\s*|\bM\s?)?(\d+(?:[.,]\d+)?)\s*(?:mm)?\s*[x×*]\s*(\d+)(?:\s*mm)?(?![\d.,]*\s*[x×*])/i.exec(all) || [],
    screws = len && toNumber(d) <= MOST_D && toNumber(len) <= MOST_LEN && toNumber(len) > toNumber(d);
  // sizes have questions of their own, so they don't stay in the name
  const name =
    full
      .replace(volume || '', '')
      .replace((screws && size) || '', '')
      .replace(/\s+/g, ' ')
      .replace(/[\s,–-]+$/, '')
      .trim()
      .slice(0, 80) || full.slice(0, 80);
  return {
    name,
    ...(amt && { amt: amt.replace(',', '.'), unit: /^ml$/i.test(unit) ? 'ml' : 'l' }),
    ...(screws && { d: oneDecimal(d), len: toNumber(len) }),
  };
}

// ---- bars that are not black on white

// Which mix of red, green and blue tells the bars from what is around them best: the direction in which the colours in the middle
// of the picture differ most. Blue bars on red are as bright as the red, so brightness alone doesn't see them.
function clearestMix({ width: W, height: H, data: d }) {
  const m = [0, 0, 0],
    c = [0, 0, 0, 0, 0, 0];
  let n = 0;
  for (let y = Math.floor(H * 0.35); y < H * 0.65; y += 3)
    for (let x = Math.floor(W * 0.2); x < W * 0.8; x += 2) {
      const j = (y * W + x) * 4,
        [r, g, b] = [d[j], d[j + 1], d[j + 2]];
      n++;
      m[0] += r;
      m[1] += g;
      m[2] += b;
      c[0] += r * r;
      c[1] += r * g;
      c[2] += r * b;
      c[3] += g * g;
      c[4] += g * b;
      c[5] += b * b;
    }
  if (!n) return [0.3, 0.6, 0.1];
  const [mr, mg, mb] = m.map((x) => x / n),
    [rr, rg, rb, gg, gb, bb] = c.map((x) => x / n),
    spread = [
      [rr - mr * mr, rg - mr * mg, rb - mr * mb],
      [rg - mr * mg, gg - mg * mg, gb - mg * mb],
      [rb - mr * mb, gb - mg * mb, bb - mb * mb],
    ];
  let v = [0.5, 0.6, 0.4];
  for (let i = 0; i < 12; i++) {
    const u = spread.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]),
      l = Math.hypot(...u) || 1;
    v = u.map((x) => x / l);
  }
  return v;
}
// The picture in grey by that mix, as dark and light as the middle of it allows. swapped = light bars on a dark ground, which the
// reader can't read as they are; sharp = how much the edges between the bars are drawn out, for a slightly blurred picture
function greyPicture({ width: W, height: H, data: d }, mix, swapped, sharp = 0) {
  const n = W * H,
    g = new Float32Array(n),
    middle = [],
    out = new Uint8ClampedArray(n * 4);
  for (let i = 0, j = 0; i < n; i++, j += 4) g[i] = d[j] * mix[0] + d[j + 1] * mix[1] + d[j + 2] * mix[2];
  for (let y = Math.floor(H * 0.35); y < H * 0.65; y += 3)
    for (let x = Math.floor(W * 0.2); x < W * 0.8; x += 2) middle.push(g[y * W + x]);
  middle.sort((a, b) => a - b);
  const lo = middle[Math.floor(middle.length * 0.02)] || 0,
    hi = middle[Math.floor(middle.length * 0.98)] || 255,
    k = 255 / Math.max(1, hi - lo);
  for (let y = 0, i = 0; y < H; y++)
    for (let x = 0; x < W; x++, i++) {
      let v = g[i];
      if (sharp && x > 1 && x < W - 2) v += sharp * (2 * v - g[i - 2] - g[i + 2]);
      v = (v - lo) * k;
      out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = swapped ? 255 - v : v;
      out[i * 4 + 3] = 255;
    }
  return { data: out, width: W, height: H, colorSpace: 'srgb' };
}
