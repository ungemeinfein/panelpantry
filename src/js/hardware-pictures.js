// A small drawing for each kind of hardware, on the buttons of “What is it?”: fine lines as in an old technical handbook, a strong one for the
// outline, thin ones for edges and for the shade. They only show what the word means. None of them stands for a thing he has, so they are not
// on his list.
//
// Each is a mask, white lines on black, through which the colour of the text is seen. So what lies in front hides the lines behind it on any
// background, also when the button is picked.

const HARDWARE_PICTURES = (() => {
  const n = (v) => +v.toFixed(2),
    solid = (d) => `<path d="${d}"/>`, // an outline, which hides what is behind it
    thin = (d) => `<path class="thin" d="${d}"/>`,
    line = (x, y, x2, y2) => `M${n(x)} ${n(y)}L${n(x2)} ${n(y2)}`,
    oval = (x, y, rx, ry, c = '') => `<ellipse${c && ` class="${c}"`} cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`,
    hole = (x, y, rx, ry) => oval(x, y, rx, ry, 'thin') + oval(x, y, rx * 0.5, ry * 0.5, 'dark'),
    mix = ([a, b], [c, d], t) => [a + (c - a) * t, b + (d - b) * t],
    // shade on a flat side: lines from the edge a–b to the edge c–d, at these shares of both
    shade = (a, b, c, d, at) => thin(at.map((t) => line(...mix(a, b, t), ...mix(c, d, t))).join('')),
    even = (many, from = 0, to = 1) => Array.from({ length: many }, (_, i) => from + ((to - from) * (i + 0.5)) / many),
    // on something round they come closer together towards its edge
    ROUND_SHADE = [0.5, 0.66, 0.79, 0.89, 0.96],
    // Lying from left to right, its top at 0. head = corners of its upper half, from = where the thread begins, turn = from one turn to the next
    fastener = (head, core, len, from, turn, wide, pointed) => {
      const end = pointed ? len - wide * 1.9 : len,
        many = turn ? Math.floor((len - from - turn * (pointed ? 0.9 : 0.5)) / turn) : 0,
        r = (x, half) => (x < end ? half : half * Math.max(0, (len - x) / (len - end))),
        up = [],
        low = [],
        turns = [];
      for (let i = 0; i < many; i++) {
        // upright it would rise to the right, as all common screws do
        const x = from + (i + 0.5) * turn,
          [a, b] = [x - turn * 0.25, x + turn * 0.25];
        up.push([a - turn / 2, -r(a - turn / 2, core)], [a, -r(a, wide)]);
        low.push([b - turn / 2, r(b - turn / 2, core)], [b, r(b, wide)]);
        turns.push(line(a, -r(a, wide), b, r(b, wide)), line(a + turn * 0.34, -r(a + turn * 0.34, core), b + turn * 0.34, r(b + turn * 0.34, core))); // prettier-ignore
      }
      const tail = pointed ? [[end, core], [len, 0]] : [[len - 0.8, core], [len, core * 0.75]], // prettier-ignore
        last = many ? up.at(-1)[0] + turn / 2 : 0,
        upper = [...head.map(([x, y]) => [x, -y]), ...up, ...tail.filter(([x]) => x > last).map(([x, y]) => [x, -y])],
        lower = [...head, ...low, ...tail.filter(([x]) => x > last)].reverse();
      return (
        solid(`M${[...upper, ...lower].map((p) => p.map(n).join(' ')).join('L')}z`) +
        thin(turns.join('')) +
        thin(ROUND_SHADE.slice(1).map((s) => line(head.at(-1)[0] + 0.5, core * s, many ? from - turn * 0.2 : end, core * s)).join('')) // prettier-ignore
      );
    },
    turned = (x, y, drawn) => `<g transform="translate(${x} ${y}) rotate(30)">${drawn}</g>`;
  return {
    screws:
      turned(38, 7, fastener([[0, 3.4], [1, 3.4], [1.8, 1.5]], 1.5, 74, 0, 0, 1.5, 1)) + // prettier-ignore
      turned(
        14,
        17,
        fastener([[0, 8.4], [1, 8.6], [7, 3.1]], 3.1, 84, 31, 5, 4.7, 1) + thin('M1 -8.6V8.6' + ROUND_SHADE.slice(1, 4).map((s) => line(1.2, 8.6 * s, 7, 3.1 * s)).join('')), // prettier-ignore
      ) +
      turned(
        16,
        46,
        fastener([[0, 9], [1, 10], [8.6, 10], [8.6, 4.4]], 4.3, 48, 9.5, 2.6, 5.4, 0) + // prettier-ignore
          thin('M.6 -5H8.600M.6 5H8.600' + [6.2, 7.3, 8.3, 9.2].map((y) => `M1 ${y}H8.600`).join('')),
      ),
    // two leaves, half open, and the pin with its knuckles between them
    hinges:
      solid('M55 13L17 20q-2 .4-2 2.500v39q0 2 2 2.200L55 67z') +
      solid('M65 13l38 7q2 .4 2 2.500v39q0 2-2 2.200L65 67z') +
      thin('M15.500 64.800q.5 1 2 1.200L55 69.200M104.500 64.800q-.5 1-2 1.200L65 69.200') +
      shade([66, 15], [66, 65], [78, 17.2], [78, 64], even(17)) +
      [
        [27, 30],
        [41, 40],
        [27, 54],
        [93, 30],
        [84, 54],
      ]
        .map(([x, y]) => hole(x, y, 3.8, 4.6))
        .join('') + // prettier-ignore
      [0, 1, 2, 3, 4].map((i) => solid(`M54 ${n(12 + i * 11.4)}v11.400q6 3.200 12 0v-11.400q-6 3.200-12 0z`)).join('') +
      oval(60, 12, 6, 2.4) +
      oval(60, 12, 2.6, 1, 'thin') +
      thin(ROUND_SHADE.map((s) => line(60 + 6 * s, 15, 60 + 6 * s, 69)).join('')),
    // a bar on two posts, and a knob
    handles:
      [20, 68].map((x) => solid(`M${x} 30v17q5.500 3.500 11 0V30z`) + thin(ROUND_SHADE.map((s) => line(x + 5.5 + 5.5 * s, 33, x + 5.5 + 5.5 * s, 48)).join(''))).join('') + // prettier-ignore
      solid('M12 19h74v14H12a3.600 7 0 0 1 0-14z') +
      oval(86, 26, 3.6, 7) +
      oval(86, 26, 2.3, 4.8, 'thin') +
      thin(
        ROUND_SHADE.map((s) =>
          line(12 - 3.2 * Math.sqrt(1 - s * s), 26 + 7 * s, 86 - 3.6 * Math.sqrt(1 - s * s), 26 + 7 * s),
        ).join(''),
      ) + // prettier-ignore
      solid('M93 60q1 6-3 11q8 4 17 0q-4-5-3-11z') +
      thin('M100 62v10.500M102 62q.2 6 2 10M101 62q.1 6 1 10') +
      oval(98.5, 55, 14.5, 9.5) +
      thin(
        'M89 53.500q3-5.500 10-5.300M112 57q-4 6-13 6.200M111 59q-4 3.800-10 4M112.800 54.500q-1.500 5.500-9 7.200M112.200 51.500q.3 4.500-5 7',
      ),
    // one rail runs out of the other
    runners: (() => {
      // a strip that runs up to the right, h high, from x, y and w long
      const rail = (x, y, w, h) => `M${x} ${y}l${w} ${n(-w * 0.3)}v${h}l${-w} ${n(w * 0.3)}z`;
      return (
        solid(`M7 44l74-22.200 5 2.500v24L12 70.500l-5-2.500z`) +
        solid(rail(12, 46.5, 74, 24)) +
        thin(`M12 50l74-22.200M12 66.500l74-22.200M12 53l74-22.200`) +
        shade([12, 53.5], [12, 66], [34, 46.9], [34, 59.4], even(8)) +
        solid('M28 47.200l80-24 4 2v13L32 62.200l-4-2z') +
        solid(rail(32, 49.2, 80, 13)) +
        thin('M28 47.200v13M32 51.500l80-24M32 59.700l80-24') +
        [44, 66, 88].map((x) => hole(x, n(55.6 - (x - 32) * 0.3), 3.4, 2.7)).join('') +
        hole(103, 34.3, 2.2, 2.2)
      );
    })(),
    // everybody's picture of one
    magnets: (() => {
      const u = 'M34 67V36a25 25 0 0 1 50 0v31H69V36a10 10 0 0 0-20 0v31z';
      return `<g transform="rotate(-12 60 40)">${solid('M34 67V36a25 25 0 0 1 25-25h7a25 25 0 0 1 25 25v27l-7 4z')}${solid('M49 67V36a10 10 0 0 1 12-9.800q-5 3-5 9.800v27z')}${thin(
        even(9, 0.1, 1)
          .map((t) => line(49.5, 35 + 32 * t, 55.6, 31.5 + 31 * t))
          .join(''),
      )}${solid(u)}${thin(
        even(11)
          .map((t) => line(84, 36 + 31 * t, 91, 34 + 29 * t))
          .join(''),
      )}${thin('M34 54h15M69 54h15l7-3.500')}${thin([57, 59.5, 62, 64.5].map((y) => `M34 ${y}h15M69 ${y}h15`).join(''))}${thin('M81.500 52V36a22.500 22.500 0 0 0-10-18.700M79 52V36a20 20 0 0 0-6-14.300M76.500 52V36a17.500 17.500 0 0 0-3.500-10.500')}</g>`;
    })(),
    // a castor: plate, fork, wheel
    wheels:
      solid('M30 11l11-6h42l-7 6z') +
      solid('M30 11h46v4.500H30z') +
      solid('M76 11l7-6v4.500l-7 6z') +
      hole(41, 8.2, 2.6, 1.1) +
      hole(71, 8.2, 2.6, 1.1) +
      solid('M45 15.500v4q9 3 18 0v-4z') +
      solid('M66 27a22.500 22.500 0 0 1 2 43l-14 2V27z') +
      thin(
        even(9, -0.9, 0.95)
          .map((t) =>
            line(54 + 22.5 * Math.sqrt(1 - t * t), 49.5 + 22.5 * t, 60 + 22 * Math.sqrt(1 - t * t), 48.6 + 21.6 * t),
          )
          .join(''),
      ) + // prettier-ignore
      oval(54, 49.5, 22.5, 22.5) +
      oval(54, 49.5, 20.5, 20.5, 'thin') +
      oval(54, 49.5, 14.5, 14.5) +
      thin(
        'M41.500 57a14.500 14.500 0 0 0 23 2.500M43 59.800a14.500 14.500 0 0 0 19 2M39.800 64.300a20.500 20.500 0 0 0 30-2M42 62a17.800 17.800 0 0 0 26-2',
      ) +
      solid('M43 20q11 3.500 24 0q3 9-2 18L59.500 51.500a5.800 5.800 0 0 1-11-3.500q1.500-14-5.500-28z') +
      thin('M62 22q1.500 8-2 16l-3.500 9M64.500 21.700q1.800 8-2 16.500l-4 9') +
      oval(54, 49.5, 3.4, 3.4) +
      oval(54, 49.5, 1.4, 1.4, 'dark'),
    // an angle with a web in its corner
    brackets:
      solid('M30 9l20-5 4 1v41l42 8.500v4L76 69 30 58z') +
      solid('M34 10l20-5v41L34 54z') +
      solid('M34 54l20-8 42 8.500L76 65z') +
      thin('M30 9l4 1v44M30 54.300l46 10.700v4M76 65l20-10.500') +
      shade([30.3, 9.5], [30.3, 57], [33.8, 10.5], [33.8, 58], even(16)) +
      thin(
        even(15)
          .map((t) => line(34 + 42 * t, 54.3 + 10.7 * t, 34 + 42 * t, 58.6 + 10 * t))
          .join(''),
      ) + // prettier-ignore
      solid('M45 20L76 58.500 45 51.500z') +
      solid('M45 20l2.500-.8L78.500 57.500 76 58.500z') +
      shade([45, 24], [45, 51], [48, 24], [73, 57.5], even(10)) +
      hole(44.5, 13.5, 2.8, 3.6) +
      hole(84, 57.3, 4, 1.9),
    // felt pads and a hook to screw in
    other:
      [[32, 58], [60, 62], [45, 44]].map(([x, y]) => solid(`M${x - 18} ${y}v6a18 8.500 0 0 0 36 0v-6z`) + thin(even(13, -0.15, 0.96).map((t) => line(x + 18 * t, y + 8.5 * Math.sqrt(1 - t * t), x + 18 * t, y + 6 + 8.5 * Math.sqrt(1 - t * t))).join('')) + oval(x, y, 18, 8.5) + `<ellipse class="felt" cx="${x}" cy="${y}" rx="14" ry="6"/><ellipse class="felt" cx="${x}" cy="${y}" rx="8" ry="3.200"/>`).join('') + // prettier-ignore
      solid('M90 44h6V34.500a12.500 12.500 0 1 0-17.500-11.500l5.500.4a7 7 0 1 1 9 6.600q-3 1-3 4z') +
      thin('M94.500 43v-8q.2-1.500 2-2.300a11 11 0 0 0 5.500-9M93 43v-8.500q.2-2 2.500-3a9 9 0 0 0 5-7.500') +
      solid('M88.500 44h9v2.500h-9z') +
      `<g transform="translate(93 46.500) rotate(90)">${fastener([[0, 2.4]], 2.4, 28, 0.5, 4, 3.8, 1)}</g>`, // prettier-ignore
  };
})();
const hardwarePicture = (kind) =>
  `<svg class="sketch" viewBox="0 0 120 80" aria-hidden="true"><mask id="sketch-${kind}" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="80">${HARDWARE_PICTURES[kind]}</mask><rect width="120" height="80" mask="url(#sketch-${kind})"/></svg>`;
