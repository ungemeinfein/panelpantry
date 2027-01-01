// Buckets, tins and spray cans in the room of the stack (deck-scene.js): same camera, lamp, floor and soft shadows, other things in it.
// Each is made of outlines that go round once, see containerParts(), and carries its colour as a printed card, containerCard(). There is
// no other colour on them: what it says on the card is what the app knows, the rest would be made up.
//
// Lengths of the parts are mm. A part: mesh = corners as [x, y, z, normal, where on the front], colour, metal, gloss, card 1 = the card
// sticks on it.

const PAINT_MIRROR = `
// what shiny things mirror: a dark room with a big soft window at the left, a strip at the right and a lamp above
float mirrored(vec3 r){
  float e = .17 + .22*smoothstep(-.3,.9,r.y), a = atan(r.x, r.z), b = abs(a+.05);
  e += 1.25*smoothstep(-1.25,-1.,a)*smoothstep(-.42,-.62,a)*smoothstep(-.35,0.,r.y)*smoothstep(1.,.75,r.y);
  e += .55*smoothstep(1.15,1.3,a)*smoothstep(1.75,1.55,a)*smoothstep(-.4,0.,r.y);
  e += 1.5*smoothstep(1.62,1.8,b)*smoothstep(2.3,2.05,b)*smoothstep(-.5,.1,r.y); // the bright lines along a round tin
  e += .34*smoothstep(1.,.2,abs(a-.25));
  return e + .5*smoothstep(.72,.95,r.y);
}`;
const PAINT_PLACE = `
in vec3 q; in vec3 n; in vec2 uv; uniform vec4 at; uniform float scale; // at: x, z, cos and sin of its angle
vec3 turned(vec3 a){ return vec3(a.x*at.z+a.z*at.w, a.y, a.z*at.z-a.x*at.w); }
vec3 placed(){ return turned(q*scale) + vec3(at.x,0,at.y); }`;
const PAINT_PROGRAMS = {
  depth: [
    `#version 300 es
uniform mat4 lamp;${PAINT_PLACE}
void main(){ gl_Position = lamp*vec4(placed(),1); }`,
    `#version 300 es
precision mediump float; void main(){}`,
  ],
  thing: [
    `#version 300 es
uniform mat4 eye;${PAINT_PLACE}
out vec3 p; out vec3 nn; out vec2 t;
void main(){ p = placed(); nn = turned(n); t = uv; gl_Position = eye*vec4(p,1); }`,
    `#version 300 es
${SCENE_LIGHT}${PAINT_MIRROR}
in vec3 p; in vec3 nn; in vec2 t; out vec4 o;
uniform vec3 colour, cam; uniform float metal, gloss; uniform sampler2D print; uniform vec4 card; // where on the front it sticks
void main(){
  vec3 n = normalize(nn), v = normalize(cam-p);
  if(dot(n,v)<0.) n = -n;
  vec3 c = pow(colour, vec3(2.2)); float m = metal, g = gloss;
  if(card.z>0.){
    vec2 s = (t-card.xy)/card.zw, soft = fwidth(s), edge = smoothstep(vec2(0),soft,s)*smoothstep(vec2(0),soft,1.-s);
    float on = t.x>0. ? edge.x*edge.y : 0.;
    c = mix(c, pow(texture(print, vec2(s.x,1.-s.y)).rgb, vec3(2.2)), on); m *= 1.-on; g *= 1.-.75*on;
  }
  // little light gets down to the floor
  float open = 1.-.5*exp(-p.y/14.), sun = max(dot(n,toLamp),0.), here = sun>0. ? lit(p + n*.6, n, 18., 260.) : 0.;
  vec3 light = vec3(.40,.37,.36)*open*(.8+.2*n.y) + vec3(1.14,1.08,.99)*sun*here*.9,
    h = normalize(toLamp+v);
  float e = mirrored(reflect(-v,n))*open, rim = .04+.96*pow(1.-max(dot(n,v),0.),5.), glint = max(dot(n,h),0.);
  vec3 plain = c*light + vec3(1,.96,.9)*g*(rim*e*.9 + .35*pow(glint,90.)*here + .05*e),
    steel = c*(e*1.12 + .16*light + .5*pow(glint,60.)*here);
  o = vec4(pow(mix(plain,steel,m), vec3(1./2.2)),1);
}`,
  ],
};

// ---- the shapes

const ROUND = 96; // steps once round
// An outline that goes round an oval of w × d. profile: [[mm from the middle on the short side, height], ...]; where two pieces of it meet
// at a small angle it is smooth, else a sharp edge. front: [from, to], the heights between which the card can stick
function latheMesh(profile, w, d, front) {
  const out = [],
    rows = profile.slice(1).map((b, i) => [profile[i], b]).filter(([[r, y], [s, z]]) => Math.hypot(s - r, z - y) > 1e-6), // prettier-ignore
    normals = rows.map(([[r, y], [s, z]]) => unit([z - y, r - s])),
    smooth = (a, b) => (b && a[0] * b[0] + a[1] * b[1] > 0.76 ? unit([a[0] + b[0], a[1] + b[1]]) : a),
    short = Math.min(w, d) / 2,
    corner = ([r, y], [nr, ny], i) => {
      const turn = (i / ROUND) * Math.PI * 2,
        [c, s] = [Math.cos(turn), Math.sin(turn)],
        [rx, rz] = [w, d].map((v) => Math.max(0, v / 2 + r - short)),
        [x, z] = r > 0 ? [rx * c, rz * s] : [0, 0],
        far = Math.hypot(c * rz, s * rx) || 1,
        // −90° to 90° of the side towards the viewer as 0 to 1
        u = !front || (i > ROUND / 2 && i < ROUND) ? -1 : 0.5 + Math.atan2(c, s) / Math.PI;
      return [x, y, z, (nr * c * rz) / far, ny, (nr * s * rx) / far, u, front ? (y - front[0]) / (front[1] - front[0]) : 0]; // prettier-ignore
    };
  rows.forEach(([a, b], n) => {
    const na = smooth(normals[n], normals[n - 1]),
      nb = smooth(normals[n], normals[n + 1]);
    for (let i = 0; i < ROUND; i++) {
      const [p, q, r, s] = [corner(a, na, i), corner(a, na, i + 1), corner(b, nb, i + 1), corner(b, nb, i)];
      out.push(...p, ...q, ...r, ...p, ...r, ...s);
    }
  });
  return out;
}
// a wire or a pin along some points
function tubeMesh(points, thick) {
  const steps = 12,
    out = [],
    rings = points.map((p, i) => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]],
        along = unit(b.map((v, n) => v - a[n])),
        u = unit(cross(along, [0.01, 0.3, 1])),
        v = cross(along, u);
      return Array.from({ length: steps + 1 }, (_, n) => {
        const turn = (n / steps) * Math.PI * 2,
          side = u.map((x, m) => x * Math.cos(turn) + v[m] * Math.sin(turn));
        return [...p.map((x, m) => x + side[m] * thick), ...side, -1, 0];
      });
    });
  for (let i = 1; i < rings.length; i++)
    for (let n = 0; n < steps; n++) {
      const [p, q, r, s] = [rings[i - 1][n], rings[i - 1][n + 1], rings[i][n + 1], rings[i][n]];
      out.push(...p, ...q, ...r, ...p, ...r, ...s);
    }
  return out;
}
const discMesh = (y, z, r) =>
  Array.from(
    { length: 24 },
    (_, i) =>
    [[0, 0], [i, r], [i + 1, r]].flatMap(([n, far]) => [far * Math.cos((n / 12) * Math.PI), y + far * Math.sin((n / 12) * Math.PI), z, 0, 0, 1, -1, 0]), // prettier-ignore
  ).flat();

const PAINT_WHITE = '#e8e7e4', // plastic, never in the colour of the paint
  PAINT_BARE = { metal: 1, gloss: 1 };
function containerParts(k, ml) {
  const { w, d, h } = containerSize(k, ml),
    r = Math.min(w, d) / 2,
    parts = [],
    add = (mesh, colour, look) => parts.push({ mesh, colour, metal: 0, gloss: 0.6, ...look }),
    // the rolled edge of a tin
    bead = (at, y, high, out) => [[at, y], [at + out * 0.8, y + high * 0.2], [at + out, y + high * 0.5], [at + out * 0.8, y + high * 0.8], [at, y + high]], // prettier-ignore
    // it hangs down behind, close to the wall, so only its two ends are seen
    handle = (y, x, thick, plastic) => {
      const drop = Math.min(y * 0.82, x * 0.9),
        wire = Array.from({ length: 49 }, (_, i) => {
          const [c, s] = [Math.cos((i / 48) * Math.PI), Math.sin((i / 48) * Math.PI)];
          return [c * (x + thick * 1.2), y - s * drop, -s * (d / 2 + thick * 2)];
        });
      add(tubeMesh(wire, thick), '#cfcfcf', PAINT_BARE);
      for (const e of [-1, 1])
        add(tubeMesh([[e * (x - 4 * thick), y, 0], [e * (x + thick * 1.9), y, 0]], thick * 2.5), plastic ? PAINT_WHITE : '#cfcfcf', plastic ? { gloss: 0.5 } : PAINT_BARE); // prettier-ignore
    };
  if (k === 'can') {
    const f = h / 190,
      side = r - 1.2 * f,
      top = 150 * f,
      of = (...list) => latheMesh(list.map(([a, b]) => [a * f, b * f]), w, d); // prettier-ignore
    add(latheMesh(bead(side - 0.6 * f, 0, 4 * f, 1.6 * f), w, d), '#d9d9d9', PAINT_BARE);
    add(latheMesh([[side, 4 * f], [side, top]], w, d, [4 * f, top]), '#efeeec', { ...PAINT_BARE, card: [4 * f, top] }); // prettier-ignore
    add(latheMesh(bead(side - 0.3 * f, top, 4 * f, 1.5 * f), w, d), '#dcdcdc', PAINT_BARE);
    // no cap, so what it sprays with is seen: the shoulder, the cup that holds the valve, the button, and the hole in it
    add(of([31, 154], [30.4, 157], [28.6, 160.5], [25.8, 163.6], [22, 166.2], [18, 168], [17.4, 168.2]), '#dcdcdc', PAINT_BARE); // prettier-ignore
    add(of([16.6, 168], [17.6, 169], [17.8, 170.4], [17, 171.8], [15.4, 172.2], [14, 171.4], [13, 169.4], [8, 169], [6.4, 170.4], [5.6, 173.5], [4, 174]), '#cfcfcf', PAINT_BARE); // prettier-ignore
    add(of([2.6, 173], [2.6, 178]), PAINT_WHITE, { gloss: 0.5 });
    add(of([8.6, 176.4], [9, 177], [9, 186.4], [8.5, 188.6], [7.2, 189.8], [5.4, 189.6], [3, 188.7], [0, 188.4]), PAINT_WHITE, { gloss: 0.7 }); // prettier-ignore
    add(tubeMesh([[0, 183.4 * f, 7.5 * f], [0, 183.4 * f, 9.7 * f]], 2.5 * f), '#b9b4ae', { gloss: 0.5 }); // prettier-ignore
    add(discMesh(183.4 * f, 9.75 * f, 2.5 * f), '#b9b4ae', { gloss: 0.5 });
    add(discMesh(183.4 * f, 9.85 * f, 0.9 * f), '#1b1817', { gloss: 0 });
  } else if (k === 'tin') {
    const s = Math.max(0.8, r / 50),
      side = r - 1.5 * s,
      top = h - 9 * s,
      upper = top - 3 * s;
    add(latheMesh(bead(side, 0, 4 * s, 1.5 * s), w, d), '#d4d4d4', PAINT_BARE);
    add(latheMesh([[side, 4 * s], [side, upper]], w, d, [4 * s, upper]), '#efeeec', { ...PAINT_BARE, card: [4 * s, upper] }); // prettier-ignore
    add(latheMesh(bead(side, upper, 4 * s, 1.7 * s), w, d), '#d4d4d4', PAINT_BARE);
    // the lid goes over the edge, with a ring pressed into it
    add(latheMesh([...[[0.4, 0.6 - 9], [1.3, 1.2 - 9], [1.3, -2], [0.7, -0.6], [-0.6, 0], [-4, 0], [-5, -0.8], [-6.4, -2.6], [-7.4, -2.8]].map(([a, b]) => [side + a * s, h + b * s]), [0, h - 2.8 * s]], w, d), '#efeeec', { metal: 1, gloss: 0.9 }); // prettier-ignore
    if (ml >= 2000) handle(h * 0.8, side + 2.5 * s, 1.5 * s);
  } else {
    const s = h / 250,
      upper = h * 0.8,
      wall = (y) => r - 7 * s - (1 - y / upper) * r * 0.13, // a little narrower at the bottom
      of = (...list) => latheMesh(list, w, d);
    add(latheMesh([[wall(0) - 5 * s, 0], [wall(0) - 1.5 * s, 1.2 * s], [wall(0), 5 * s], [wall(upper), upper]], w, d, [5 * s, upper]), PAINT_WHITE, { gloss: 0.5, card: [5 * s, upper] }); // prettier-ignore
    // two ribs below the lid, as on every such bucket
    add(of([wall(upper), upper], ...[[2.5, 1], [2, 3.5], [5, 4.5], [6, 12], [2.5, 13], [2, 16], [5, 17]].map(([a, b]) => [r - a * s, upper + b * s]), [r - 5 * s, h - 20 * s]), PAINT_WHITE, { gloss: 0.5 }); // prettier-ignore
    add(of(...[[3, 21], [0.3, 20], [0, 18], [0.8, 4], [2.4, 1], [5, 0], [10, 0], [13, 0.6], [18, 2.6], [22, 3]].map(([a, b]) => [r - a * s, h - b * s]), [0, h - 3 * s]), PAINT_WHITE); // prettier-ignore
    handle(upper + 9 * s, w / 2 - 2 * s, 1.9 * s, 1);
  }
  return parts;
}

// ---- the card on it, like the one that fills the screen for a colour (colour-card.js): black on white, thin lines

// its size in mm, and as shares of what of the front it sticks on
function cardPlace(k, ml, [from, to]) {
  const { w } = containerSize(k, ml),
    [share, most, ratio, down] = { can: [0.8, 0.8, 1.95, 0.5], tin: [0.68, 0.94, 1.5, 0.5], bucket: [0.42, 0.92, 1.42, 0.45] }[k], // prettier-ignore
    wide = w * share,
    high = Math.min((to - from) * most, wide * ratio),
    round = (Math.PI * w) / 2, // along the front
    spare = 1 - high / (to - from);
  return { wide, high, at: [0.5 - wide / round / 2, spare * (1 - down), wide / round, high / (to - from)] };
}
// ral: a code, CLEAR or nothing. Returns a canvas
function containerCard({ k, ml, ral }, { wide, high }, font) {
  const W = 560,
    H = Math.round((W * high) / wide),
    c = document.createElement('canvas'),
    g = c.getContext('2d'),
    big = k === 'bucket',
    m = W * 0.06,
    hair = W * 0.0055,
    inner = W - 2 * m,
    field = H - m - W * { bucket: 0.6, can: 0.68, tin: 0.56 }[k], // what the text leaves free
    known = isRal(ral),
    ink = '#1b1817',
    line = (y, wide) => {
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(m, y);
      g.lineTo(W - m, y);
      g.stroke();
    },
    text = (words, size, weight, y, { x = m, right, most = inner } = {}) => {
      const set = (px) => (g.font = `${weight} ${px}px ${font}`);
      set(size);
      const long = g.measureText(words).width;
      if (long > most) set((size * most) / long);
      g.textAlign = right ? 'right' : 'left';
      g.fillText(words, right ? W - m : x, y);
    };
  c.width = W;
  c.height = H;
  g.fillStyle = '#fbfaf8';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ink;
  if (big) {
    // white on white
    g.globalAlpha = 0.55;
    g.lineWidth = hair * 2;
    g.strokeRect(0, 0, W, H);
    g.globalAlpha = 1;
  }
  if (known) {
    g.fillStyle = ralColour(ral);
    g.fillRect(m, m, inner, field);
  } else if (ral === CLEAR) {
    const many = 8,
      box = inner / many;
    g.fillStyle = '#d4d0cc';
    for (let i = 0; i < many; i++)
      for (let n = 0; n * box < field; n++)
        if ((i + n) % 2) g.fillRect(m + i * box, m + n * box, box, Math.min(box, field - n * box));
  }
  // an edge where the field would not end otherwise
  g.globalAlpha = known ? 0.3 : 1;
  g.lineWidth = hair;
  g.strokeRect(m, m, inner, field);
  g.globalAlpha = 1;
  g.fillStyle = ink;
  const title = known ? `RAL ${ral}` : ral === CLEAR ? tr('Transparent') : tr('No colour'),
    name = known ? ralName(ral) : ral === CLEAR ? '' : tr('Not entered'),
    size = ml < 1000 ? `${ml} ml` : `${decimal(ml / 1000)} l`;
  let y = m + field;
  if (big) {
    y += W * 0.145;
    text(title, W * 0.12, 700, y, { most: inner * 0.66 });
    text(size, W * 0.12, 700, y, { right: 1, most: inner * 0.32 });
    y += W * 0.09;
    text(name, W * 0.066, 400, y);
    y += W * 0.04;
    line(y, hair);
    const values = known ? colourValues(ral) : [['HEX'], ['RGB'], ['CMYK']],
      row = W * 0.092;
    values.slice(0, 3).forEach(([what, value = '–'], i) => {
      text(what, W * 0.06, 400, y + row * (i + 0.74));
      text(value, W * 0.06, 500, y + row * (i + 0.74), { x: m + inner * 0.34, most: inner * 0.66 });
      if (i < 2) line(y + row * (i + 1), hair * 0.6);
    });
  } else {
    const q = k === 'can' ? 1.2 : 1;
    y += W * 0.155 * q;
    text(title, W * 0.14 * q, 700, y);
    y += W * 0.11 * q;
    text(name, W * 0.085 * q, 400, y);
    y += W * 0.045 * q;
    line(y, hair);
    text(size, W * 0.14 * q, 700, y + W * 0.165 * q);
  }
  return c;
}

// ---- drawing

// what the graphics chip keeps for it: programs, and the corners of each kind and size that was seen so far
function paintShop() {
  const { gl } = scene;
  if (scene.paint) return scene.paint;
  const programs = {};
  for (const [name, sources] of Object.entries(PAINT_PROGRAMS))
    if (!(programs[name] = sceneProgram(gl, sources))) return null;
  return (scene.paint = { programs, parts: new Map() });
}
function keepMesh(corners) {
  const { gl } = scene,
    all = gl.createVertexArray();
  gl.bindVertexArray(all);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
  [[3, 0], [3, 12], [2, 24]].forEach(([many, from], i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, many, gl.FLOAT, false, 32, from);
  }); // prettier-ignore
  gl.bindVertexArray(null);
  return { all, many: corners.length / 8 };
}
const partsKept = (shop, k, ml) => {
  const key = `${k}|${ml}`;
  if (!shop.parts.has(key)) {
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    shop.parts.set(
      key,
      containerParts(k, ml).map((part) => ({
        ...part,
        mesh: keepMesh(part.mesh),
        colour: rgb(part.colour),
        place: part.card && cardPlace(k, ml, part.card),
      })),
    );
  }
  return shop.parts.get(key);
};
// things: { k, ml, scale = px for a mm, wide, high, deep in px, x, z, a = its angle, card = its canvas }
function drawContainers(camera, things, sharp) {
  const { cv, gl } = scene,
    shop = paintShop(),
    pw = Math.round(camera.width * sharp),
    ph = Math.round(camera.height * sharp);
  if (!shop) return;
  if (cv.width !== pw) cv.width = pw;
  if (cv.height !== ph) cv.height = ph;
  const use = sceneView(camera, Math.max(40, ...things.map((e) => e.high)) + 4, -camera.wall[0]),
    { depth, thing } = shop.programs,
    each = (at, look) => {
      for (const e of things) {
        gl.uniform4f(at.at, e.x, e.z, Math.cos(e.a), Math.sin(e.a));
        gl.uniform1f(at.scale, e.scale);
        for (const part of partsKept(shop, e.k, e.ml)) {
          look?.(e, part);
          gl.bindVertexArray(part.mesh.all);
          gl.drawArrays(gl.TRIANGLES, 0, part.mesh.many);
        }
      }
    };
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  sceneShadows((n) => each(use(depth, n)));
  const at = use(thing);
  gl.uniform1i(at.print, 0);
  each(at, (e, { colour, metal, gloss, place }) => {
    gl.uniform3fv(at.colour, colour);
    gl.uniform1f(at.metal, metal);
    gl.uniform1f(at.gloss, gloss);
    gl.uniform4fv(at.card, place && e.card ? place.at : [0, 0, 0, 0]);
    if (place && e.card) gl.bindTexture(gl.TEXTURE_2D, scenePicture(e.card));
  });
  gl.bindVertexArray(null);
  // what touches the floor is a little smaller than the lid
  const feet = things.map((e) => {
    const [w, d] = [e.wide * 0.92, e.deep * 0.92],
      [c, s] = [Math.cos(e.a), -Math.sin(e.a)];
    return [
      [e.x + (w * c - d * s) / 2, e.z + (w * s + d * c) / 2, c, s],
      [w, d, e.high],
    ];
  });
  drawStage(camera, use, feet, true);
}
