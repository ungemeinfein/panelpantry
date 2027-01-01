// A small drawing for each kind of hardware, on the buttons of “What is it?”: metal and wood with light from the upper left, as on the boxes
// of screws (screw-box.js), but flat and always the same. They only show what the word means. None of them stands for a thing he has, so they
// are not on his list.

const PICTURE_TONES = {
  // from the lit edge to the dark one: [where, colour]
  steel: [[0, '#f6f5f2'], [0.28, '#d2cfca'], [0.6, '#a19c96'], [1, '#6c6762']],
  bright: [[0, '#ffffff'], [0.5, '#e3e0db'], [1, '#b3aea7']],
  shade: [[0, '#8f8a84'], [1, '#55504c']],
  brass: [[0, '#ffe9ac'], [0.3, '#e9bf68'], [0.65, '#bd8c3c'], [1, '#7c5722']],
  rubber: [[0, '#6b6462'], [0.4, '#413b39'], [1, '#1d1918']],
  red: [[0, '#e2715f'], [0.4, '#b9402f'], [1, '#77211a']],
  felt: [[0, '#b9aea4'], [1, '#85796f']],
  oak: [[0, '#dcb583'], [1, '#a97d4e']],
}; // prettier-ignore
// the colours all of them share, once on the screen. across = the same from left to right, for what stands upright
const hardwareMetals = () =>
  `<svg class="tones" width="0" height="0" aria-hidden="true"><defs>${Object.entries(PICTURE_TONES)
    .flatMap(([name, stops]) =>
      [
        ['', 'x2="0" y2="1"'],
        ['-across', 'x2="1" y2="0"'],
      ].map(
        ([more, way]) =>
          `<linearGradient id="hw-${name}${more}" x1="0" y1="0" ${way}>${stops.map(([at, c]) => `<stop offset="${at}" stop-color="${c}"/>`).join('')}</linearGradient>`,
      ),
    )
    .join(
      '',
    )}<radialGradient id="hw-floor"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs></svg>`;

const HARDWARE_PICTURES = (() => {
  const fill = (tone) => `fill="url(#hw-${tone})"`,
    shape = (d, tone, more = '') => `<path d="${d}" ${fill(tone)} ${more}/>`,
    oval = (x, y, rx, ry, tone, more = '') =>
      `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${tone[0] === '#' ? `fill="${tone}"` : fill(tone)} ${more}/>`,
    bar = (x, y, w, h, r, tone) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${fill(tone)}/>`,
    floor = (x, y, rx, ry = 5) => oval(x, y, rx, ry, 'floor'),
    // a hole for a screw, with the lit lower edge of its countersink
    hole = (x, y, rx, ry = rx) => oval(x, y, rx, ry, 'shade') + oval(x, y + ry * 0.12, rx * 0.55, ry * 0.55, '#211614'),
    lit = (d, w = 1, o = 0.75) =>
      `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round"/>`;
  return {
    // two leaves, half open, and the pin with its knuckles between them
    hinges:
      floor(60, 70, 48) +
      shape('M57 14L18 20Q15 20.5 15 23.5V61Q15 64 18 64L57 66z', 'steel-across') +
      shape('M63 14l39 6q3 .5 3 3.500V61q0 3-3 3l-39 2z', 'shade-across') +
      shape('M63 14l39 6q3 .5 3 3.500V59.500q0 3-3 3L63 64.500z', 'steel-across') +
      [
        [27, 30, 3.6, 4.2],
        [41, 40, 3.8, 4.4],
        [27, 53, 3.6, 4.2],
        [93, 30, 3.6, 4.2],
        [79, 40, 3.8, 4.4],
        [93, 53, 3.6, 4.2],
      ]
        .map((h) => hole(...h))
        .join('') + // prettier-ignore
      [0, 1, 2, 3, 4].map((i) => bar(54, 11.5 + i * 11.4, 12, 10.8, 1.5, 'steel-across')).join('') +
      oval(60, 11.5, 5, 2, 'bright') +
      lit('M18.500 20.600L53 15.300'),
    // a bar on two posts, and a knob
    handles:
      floor(52, 50, 44, 4) +
      floor(97, 72, 17, 4) +
      shape('M21 30h9l3 17q-7 3-13 0z', 'shade-across') +
      shape('M71 30h9l3 17q-7 3-13 0z', 'shade-across') +
      bar(8, 20, 86, 12, 6, 'steel') +
      oval(90, 26, 4, 5.8, 'bright') +
      lit('M15 23h68', 1.5) +
      shape('M92 58h11l3 12q-8 3.500-17 0z', 'brass-across') +
      oval(97.5, 53, 15, 11, 'brass') +
      oval(95, 48.8, 8, 4, '#fff', 'opacity=".45"'),
    // one rail runs out of the other
    runners:
      floor(60, 66, 52) +
      shape('M6 41l70-21 6 3v22L12 66l-6-3z', 'shade') +
      shape('M12 44l70-21v22L12 66z', 'steel') +
      shape('M12 50l70-21v10L12 60z', 'shade') +
      shape('M34 45.500l74-22.200 4 2v11.500L38 59l-4-2z', 'shade') +
      shape('M38 47.500l74-22.200v11.500L38 59z', 'bright') +
      [
        [50, 49.6],
        [72, 43],
        [98, 35.2],
      ]
        .map(([x, y]) => hole(x, y, 3.4, 2.8))
        .join('') + // prettier-ignore
      lit('M12.500 44.300l69-20.700') +
      lit('M38.500 47.800l73-21.900'),
    // everybody's picture of one
    magnets:
      floor(60, 70, 34) +
      `<g transform="rotate(-18 60 40)">${shape('M35 66V37a25 25 0 0 1 50 0v29H70V37a10 10 0 0 0-20 0v29z', 'red-across')}${shape('M35 53h15v13H35z', 'bright-across')}${shape('M70 53h15v13H70z', 'steel-across')}${lit('M39 51V37a21 21 0 0 1 14-19.700', 2.5, 0.5)}${lit('M39 55.500v8', 2, 0.9)}</g>`,
    // a castor: plate, fork, wheel
    wheels:
      floor(60, 72, 36) +
      shape('M34 10l8-5h40l8 5z', 'bright') +
      bar(34, 10, 56, 6, 1.5, 'steel') +
      bar(52, 16, 18, 5, 1.5, 'shade') +
      oval(55, 50, 23, 23, 'rubber') +
      oval(55, 50, 15.5, 15.5, 'steel') +
      oval(55, 50, 11.5, 11.5, 'shade') +
      shape('M48 21h28q1 9-5 17l-10 15a7 7 0 0 1-12-5q2-13-1-27z', 'steel-across') +
      oval(55, 50, 4.5, 4.5, 'bright') +
      oval(55, 50, 2, 2, '#4a4541') +
      lit('M50.500 23q2.500 12 .6 23', 1.2),
    // an angle, screwed to a wall and a board
    brackets:
      floor(66, 69, 44) +
      shape('M34 8l20-4q2 0 2 2v40l-22 10z', 'steel-across') +
      shape('M30 9l4-1v48l-4-2z', 'bright-across') +
      shape('M34 56l22-10 50 8q2 1 0 2.500L85 67z', 'bright') +
      shape('M30 54l4 2 51 11v4L32 59q-2-1-2-3z', 'shade') +
      shape('M56 24v22l22 3.500z', 'shade-across') +
      hole(45, 15, 3.4, 4) +
      hole(45, 32, 3.4, 4) +
      hole(70, 57, 4.6, 2.3) +
      hole(90, 59.5, 4.6, 2.3) +
      lit('M34.500 8.500v46.500'),
    // felt pads and a hook
    other:
      floor(50, 66, 42) +
      [
        [34, 55],
        [62, 60],
        [45, 42],
      ]
        .map(([x, y]) => oval(x, y + 5, 18, 9, '#5d534b') + oval(x, y, 18, 9, 'felt'))
        .join('') + // prettier-ignore
      `<path d="M92 66V41" stroke="#8a6328" stroke-width="5" stroke-linecap="round"/><path d="M92 42V33a11 11 0 1 0-15-10" fill="none" stroke="url(#hw-brass-across)" stroke-width="5.500" stroke-linecap="round"/><path d="M88.800 48l6.500 2M88.800 53l6.500 2M88.800 58l6.500 2" stroke="#ffe2a0" stroke-width="1.600" stroke-linecap="round"/>`,
  };
})();
// a screw, a bolt and a nail, drawn by the same hand as those on the boxes
let fastenersDrawn = '';
function drawFasteners() {
  if (fastenersDrawn) return fastenersDrawn;
  const c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = 480;
  c.height = 320;
  g.scale(4, 4);
  g.shadowColor = '#0008';
  g.shadowBlur = 10;
  g.shadowOffsetY = 8;
  drawFastener(g, 30, 9, 0.52, 74, 3.4, 'nail', 'steel');
  drawFastener(g, 10, 20, 0.52, 82, 9, 'sunk', 'yellow');
  drawFastener(g, 15, 46, 0.52, 48, 11, 'hex', 'zinc', 1, 0.2);
  return (fastenersDrawn = c.toDataURL());
}
const hardwarePicture = (kind) =>
  kind === 'screws'
    ? `<img class="sketch" src="${drawFasteners()}" alt="">`
    : `<svg class="sketch" viewBox="0 0 120 80" aria-hidden="true">${HARDWARE_PICTURES[kind]}</svg>`;
