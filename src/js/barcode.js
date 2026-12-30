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
      /(?:Ø\s*)?(\d+(?:[.,]\d+)?)\s*(?:mm)?\s*[x×*]\s*(\d+)(?:\s*mm)?(?![\d.,]*\s*[x×*])/i.exec(all) || [],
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
