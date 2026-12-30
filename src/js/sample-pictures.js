// Simple drawings for the samples of hardware and paint, so that nobody's photos are needed. Painted here once and then kept
// as pictures like any other, because the backup only takes real pictures.
//
// Each takes the canvas, 600 × 600, and the colour or colours of the sample.

const INK = '#33191c';
const STEEL = ['#eef1f0', '#a9b2b1'];
const BRASS = ['#f0d894', '#b98f3c'];
const DRAWINGS = {
  // a big plastic bucket with a handle
  bucket(c, paint) {
    shade(c, 'M150 190 L450 190 L418 500 Q300 530 182 500 Z', ['#ffffff', '#c9cfcd']);
    shade(c, 'M165 300 L435 300 L423 425 Q300 445 177 425 Z', [paint, paint]);
    line(c, 'M152 215 Q300 420 448 215', 9, '#7d8785');
    shade(c, 'M135 160 Q300 130 465 160 L465 196 Q300 222 135 196 Z', ['#ffffff', '#b9c1bf']);
    dot(c, 152, 215, 13, '#7d8785');
    dot(c, 448, 215, 13, '#7d8785');
  },
  // a metal tin, its lid closed
  tin(c, paint) {
    shade(c, 'M165 185 L435 185 L435 480 Q300 520 165 480 Z', STEEL);
    shade(c, 'M165 245 Q300 280 435 245 L435 430 Q300 468 165 430 Z', [paint, paint]);
    shade(c, oval(300, 185, 145, 42), ['#f7f9f8', '#8f9998']);
    shade(c, oval(300, 183, 108, 27), ['#c5cccb', '#eef1f0']);
  },
  // a square canister with a screw cap
  canister(c, paint) {
    shade(
      c,
      'M170 205 Q170 180 195 180 L405 180 Q430 180 430 205 L430 490 Q430 510 410 510 L190 510 Q170 510 170 490 Z',
      STEEL,
    );
    shade(c, 'M170 270 L430 270 L430 440 L170 440 Z', [paint, paint]);
    shade(c, 'M215 110 L285 110 L285 180 L215 180 Z', [INK, INK]);
    line(c, 'M320 178 Q320 135 360 135 Q400 135 400 178', 14, '#7d8785');
  },
  // a box of screws with one of them on the label
  box(c, metal) {
    shade(c, 'M110 250 L300 320 L300 520 L110 440 Z', ['#c79b69', '#b58755']);
    shade(c, 'M300 320 L490 250 L490 440 L300 520 Z', ['#dbb486', '#cda374']);
    shade(c, 'M110 250 L300 185 L490 250 L300 320 Z', ['#ecccA3', '#dfb98b']);
    c.save();
    c.translate(300, 150);
    c.rotate(-0.35);
    screw(c, metal);
    c.restore();
  },
  // for kitchen doors: the cup on the left, the arm on the right
  concealed(c) {
    shade(c, 'M250 255 L470 255 Q490 255 490 275 L490 325 Q490 345 470 345 L250 345 Z', STEEL);
    shade(
      c,
      'M120 200 Q120 180 140 180 L260 180 Q280 180 280 200 L280 400 Q280 420 260 420 L140 420 Q120 420 120 400 Z',
      STEEL,
    );
    shade(c, oval(200, 300, 62, 62), ['#8f9998', '#d8dddc']);
    for (const [x, y] of [[200, 208], [200, 392], [350, 300], [440, 300]]) hole(c, x, y); // prettier-ignore
  },
  // two leaves and the pin between them
  butt(c, metal) {
    leaves(c, metal, 150, 450, 140, 460);
    for (const y of [190, 300, 410]) for (const x of [205, 395]) hole(c, x, y);
  },
  // the same, long and narrow
  piano(c, metal) {
    c.translate(300, 300);
    c.rotate(0.6);
    c.translate(-300, -300);
    leaves(c, metal, 235, 365, 45, 555);
    for (let y = 85; y < 540; y += 72) for (const x of [260, 340]) hole(c, x, y, 7);
  },
  // two rails, pulled apart
  runner(c) {
    c.translate(300, 300);
    c.rotate(-0.3);
    c.translate(-300, -300);
    shade(c, 'M60 250 L390 250 L390 350 L60 350 Z', STEEL);
    shade(c, 'M230 272 L550 272 L550 328 L230 328 Z', ['#ffffff', '#8f9998']);
    for (const x of [105, 175, 480, 520]) hole(c, x, 300, 10);
  },
  // for shelves: three of them
  pins(c, metal) {
    for (const [x, y] of [
      [190, 235],
      [340, 300],
      [215, 400],
    ]) {
      shade(c, `M${x} ${y - 17} L${x + 135} ${y - 17} L${x + 135} ${y + 17} L${x} ${y + 17} Z`, metal);
      shade(c, `M${x - 22} ${y - 42} L${x + 8} ${y - 42} L${x + 8} ${y + 42} L${x - 22} ${y + 42} Z`, metal);
    }
  },
  handle(c, colour) {
    shade(c, 'M130 300 L175 300 L175 390 L130 390 Z', colour);
    shade(c, 'M425 300 L470 300 L470 390 L425 390 Z', colour);
    shade(
      c,
      'M110 250 Q110 235 125 235 L475 235 Q490 235 490 250 L490 285 Q490 300 475 300 L125 300 Q110 300 110 285 Z',
      colour,
    );
  },
};
const oval = (x, y, a, b) => `M${x - a} ${y} A${a} ${b} 0 1 0 ${x + a} ${y} A${a} ${b} 0 1 0 ${x - a} ${y} Z`;
// lighter on the left, darker on the right, with an outline
function shade(c, path, [light, dark]) {
  const p = new Path2D(path),
    g = c.createLinearGradient(110, 0, 490, 0);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  c.fillStyle = g;
  c.fill(p);
  c.lineWidth = 6;
  c.strokeStyle = INK;
  c.stroke(p);
}
function line(c, path, width, colour) {
  c.lineWidth = width;
  c.strokeStyle = colour;
  c.stroke(new Path2D(path));
}
function dot(c, x, y, r, colour) {
  c.fillStyle = colour;
  c.fill(new Path2D(oval(x, y, r, r)));
}
const hole = (c, x, y, r = 14) => dot(c, x, y, r, INK);
function leaves(c, metal, left, right, top, bottom) {
  shade(c, `M${left} ${top} L${right} ${top} L${right} ${bottom} L${left} ${bottom} Z`, metal);
  shade(c, `M282 ${top - 12} L318 ${top - 12} L318 ${bottom + 12} L282 ${bottom + 12} Z`, metal);
  for (let k = 1; k < 5; k++)
    line(c, `M282 ${top + ((bottom - top) * k) / 5} L318 ${top + ((bottom - top) * k) / 5}`, 5, INK);
}
function screw(c, metal) {
  shade(c, 'M-110 -13 L120 -13 L165 0 L120 13 L-110 13 Z', metal);
  for (let x = -45; x < 125; x += 21) line(c, `M${x} -20 L${x + 11} 20`, 6, INK);
  shade(c, 'M-155 -38 L-140 -38 L-105 -13 L-105 13 L-140 38 L-155 38 Z', metal);
}
// [drawing, colours], see sampleSupplies()
function drawSample([name, colours]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 600;
  const c = canvas.getContext('2d');
  c.fillStyle = '#dcebe3';
  c.fillRect(0, 0, 600, 600);
  c.lineJoin = c.lineCap = 'round';
  DRAWINGS[name](c, colours);
  return canvas.toDataURL('image/png');
}
