// How many px are a real millimetre on this screen, for what is drawn as large as it is (real-size.js).
//
// A browser doesn't know how large its screen is: its “mm” are only 6 to 7 tenths of one on phones. So
//   1. common phones are recognised, and it is known how wide their screens are. Android says which model it is, an iPhone is known by the
//      size it reports, as the models with the same one have the same screen. Nothing of that is saved or sent anywhere
//   2. on all others, and wherever it looks wrong, he lays a bank card on the screen once: they are 53.98 mm wide everywhere. That is kept on
//      this device (SCALE_KEY), and goes before what is known about the phone

const SCALE_KEY = STORAGE_KEY + '-scale', // { dots: of the screen for a mm, wide: what the phone said its width is }
  SCALE_LEAST = 2.5, // px for a mm, from a large monitor to a small phone
  SCALE_MOST = 12;
// How wide the screen is, upright: [dots, dots for an inch]. From the makers and the lists of them in Wikipedia
const IPHONES = {
    '390x844': [1170, 460], // 12, 13, 14 and their Pros, 16e, 17e
    '393x852': [1179, 460], // 14 Pro, 15, 15 Pro, 16
    '402x874': [1206, 460], // 16 Pro, 17, 17 Pro, 18 Pro
    '420x912': [1260, 460], // Air
    '428x926': [1284, 458], // 12 and 13 Pro Max, 14 Plus
    '430x932': [1290, 460], // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
    '440x956': [1320, 460], // 16, 17 and 18 Pro Max
    '414x896': [1242, 458], // XS Max, 11 Pro Max. With two dots for a px it is the XR or 11, see below
    // not 375x812, 320x693 or 375x667: several sizes of phones say so, as do larger ones set to “Larger Text”
  },
  ANDROIDS = [
    [/^Pixel (9a|9|10|10a)$/, 1080, 422],
    [/^Pixel (9|10) Pro$/, 1280, 495],
    [/^Pixel (9|10) Pro XL$/, 1344, 486],
    [/^Pixel 8$/, 1080, 428],
    [/^Pixel 8a$/, 1080, 430],
    [/^Pixel 8 Pro$/, 1344, 489],
    [/^Pixel 7$/, 1080, 416],
    [/^Pixel (6a|7a)$/, 1080, 429],
    [/^Pixel (6|7) Pro$/, 1440, 512],
    [/^Pixel 6$/, 1080, 411],
    [/^SM-G991/, 1080, 421], // Galaxy S21, S21+
    [/^SM-G996/, 1080, 394],
    [/^SM-S9[01]1/, 1080, 425], // S22 and S23
    [/^SM-S9[01]6/, 1080, 393],
    [/^SM-S9[01]8/, 1440, 500],
    [/^SM-S9[23]1/, 1080, 416], // S24 and S25
    [/^SM-S9[23]6/, 1440, 513],
    [/^SM-S928/, 1440, 505],
    [/^SM-S938/, 1440, 498],
  ];
// in mm, or 0 if nobody knows
function screenWide(model, ua, [w, h], ratio) {
  const known = /iPhone/.test(ua)
    ? ratio === 2 && w === 414
      ? [828, 326]
      : ratio === 3 && IPHONES[`${w}x${h}`]
    : ANDROIDS.find(([name]) => name.test(model))?.slice(1);
  return known ? (known[0] / known[1]) * 25.4 : 0;
}
const screenNow = () => [screen.width, screen.height].sort((a, b) => a - b);
function savedScale() {
  try {
    const { dots, wide } = JSON.parse(localStorage.getItem(SCALE_KEY)),
      // an iPhone set to larger text says it has a smaller screen, and nothing else tells
      same = !/iPhone/.test(navigator.userAgent) || wide === screenNow()[0],
      scale = dots / devicePixelRatio;
    return same && scale >= SCALE_LEAST / 2 && scale <= SCALE_MOST * 2 ? scale : 0;
  } catch {
    return 0;
  }
}
// px for a mm, 0 = not known
async function screenScale() {
  const saved = savedScale();
  if (saved) return saved;
  let model = '';
  try {
    ({ model = '' } = await navigator.userAgentData.getHighEntropyValues(['model']));
  } catch {} // not Chrome, or it is not allowed to say so
  const size = screenNow(),
    wide = screenWide(model, navigator.userAgent, size, Math.round(devicePixelRatio));
  if (!wide) return 0;
  // enlarged pages have fewer px across the same screen
  const across = document.documentElement.clientWidth,
    whole = screen.width < screen.height && Math.abs(outerWidth - screen.width) < 2;
  return (whole ? across : size[0]) / wide;
}
