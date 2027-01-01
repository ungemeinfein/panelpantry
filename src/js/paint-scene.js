// Buckets, tins and spray cans in the room of the stack (deck-scene.js): same camera, lamp, floor and soft shadows, other things in it.
// Each is made of outlines that go round once, see containerParts(), and carries its colour as a printed card, containerCard(). Only the
// shoulder of a spray can has the colour too, as most cans do, and a thin line below the lid of what is open; the rest would be made up.
//
// Lengths of the parts are mm. A part: mesh = corners as [x, y, z, normal, where on the front], colour, metal, gloss, card 1 = the card
// sticks on it.

const PAINT_NEAR = 4; // so many neighbours are mirrored in each
const PAINT_MIRROR = `
uniform int many; uniform vec4 near[${PAINT_NEAR}]; uniform float nearTone[${PAINT_NEAR}]; // x, z, radius, height, and how light it is
// What metal mirrors: a dark room with a big soft window at the left, a strip at the right and a lamp above, and in front of that the
// containers beside it. Those are worked out as plain round posts, without drawing anything twice; the farther away, the more blurred,
// as tin is no mirror. shine: 1 = bare and bright, less = duller
float mirrored(vec3 p, vec3 r, float shine){
  float e = .17 + .22*smoothstep(-.3,.9,r.y) + .1*(1.-shine), a = atan(r.x, r.z), b = abs(a+.05), s = .25*(1.-shine);
  e += shine*1.25*smoothstep(-1.25-s,-1.+s,a)*smoothstep(-.42+s,-.62-s,a)*smoothstep(-.35,0.,r.y)*smoothstep(1.,.75,r.y);
  e += shine*.55*smoothstep(1.15-s,1.3+s,a)*smoothstep(1.75+s,1.55-s,a)*smoothstep(-.4,0.,r.y);
  e += shine*1.5*smoothstep(1.62-s,1.8+s,b)*smoothstep(2.3+s,2.05-s,b)*smoothstep(-.5,.1,r.y); // the bright lines along a round tin
  e += .34*smoothstep(1.,.2,abs(a-.25));
  e += shine*.5*smoothstep(.72,.95,r.y);
  float l = length(r.xz);
  if(l>.1) for(int i=0;i<many;i++){
    vec2 c = near[i].xy-p.xz, d = r.xz/l;
    float R = near[i].z, far = dot(c,d), side = c.x*d.y-c.y*d.x, gap = max(far-R,0.), soft = R*.16+gap*.16, y = p.y+r.y/l*gap;
    float cover = smoothstep(R+soft,R-soft,abs(side))*smoothstep(0.,R,far)*smoothstep(near[i].w+soft,near[i].w-soft,y)*smoothstep(-soft-1.,soft,y);
    vec2 n = normalize(-d*sqrt(max(R*R-side*side,0.))+vec2(-d.y,d.x)*side+.0001);
    e = mix(e, nearTone[i]*(.38+.75*max(dot(n,normalize(toLamp.xz)),0.)), cover*.9);
  }
  return e;
}`;
// The light on the colour of a label, as [how strong, how blurred], see sheenLook(). It stays where the window is while the container
// turns below it or passes by, as on the tin around it. Matt has none
const PAINT_COAT = { satin: [0.16, 1], semi: [0.3, 0.38], high: [0.62, 0] };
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
uniform vec3 colour, cam; uniform float metal, gloss, light0, bend, film; uniform vec2 coat; // light0 = how much of the light gets to it
 uniform sampler2D print; uniform vec4 card; // where on the front it sticks
// the window at the left with its bar, and the strip at the right. bend = how much the front is bent, so that it fits on a wide bucket too
float window(vec3 r){
  float a = atan(r.x, r.z)/bend, s = mix(.07,.5,coat.y);
  return smoothstep(-1.02-s,-1.02+s,a)*smoothstep(-.5+s,-.5-s,a) + (1.-coat.y)*(.28*smoothstep(-.34-s,-.34+s,a)*smoothstep(-.2+s,-.2-s,a)
    + .5*smoothstep(1.3-s,1.3+s,a)*smoothstep(1.6+s,1.6-s,a));
}
void main(){
  vec3 n = normalize(nn), v = normalize(cam-p);
  if(dot(n,v)<0.) n = -n;
  if(film==1.){
    // clear film, never quite flat: what it mirrors wanders over it as the box turns
    vec3 side = normalize(cross(vec3(0,1,0),n));
    float x = t.x-.5, y = t.y-.5;
    n = normalize(n + side*(x*.85-y*.42+.03*sin(y*13.+x*6.)+.02*sin(x*27.-y*9.)) + vec3(0,1,0)*(y*.3+.03*sin(x*11.+y*5.)));
    float a = .035+.52*window(reflect(-v,n))+.5*pow(1.-max(dot(n,v),0.),4.);
    o = vec4(vec3(1.,.99,.97)*light0,1.)*min(a,.8);
    return;
  }
  if(film==2. && texture(print, vec2((t.x-card.x)/card.z, 1.-(t.y-card.y)/card.w)).a<.5) discard;
  vec3 c = pow(colour, vec3(2.2)); float m = metal, g = gloss, shines = 0.;
  if(card.z>0.){
    vec2 s = (t-card.xy)/card.zw, soft = fwidth(s), edge = smoothstep(vec2(0),soft,s)*smoothstep(vec2(0),soft,1.-s);
    vec4 ink = texture(print, vec2(s.x,1.-s.y));
    float on = t.x>0. ? edge.x*edge.y*min(1.,ink.a*1.12) : 0.;
    shines = on*smoothstep(.8,.87,ink.a)*smoothstep(.97,.92,ink.a)*mix(.3,1.,smoothstep(.42,.95,s.y)); // less of it farther down
    c = mix(c, pow(ink.rgb/max(ink.a,.01), vec3(2.2)), on); m *= 1.-on; g *= 1.-.75*on;
  }
  // little light gets down to the floor
  float open = 1.-.5*exp(-p.y/14.), sun = max(dot(n,toLamp),0.), here = sun>0. ? lit(p + n*.6, n, 18., 260.) : 0.;
  vec3 light = vec3(.40,.37,.36)*open*(.8+.2*n.y) + vec3(1.14,1.08,.99)*sun*here*.9,
    h = normalize(toLamp+v);
  float e = mirrored(p, reflect(-v,n), mix(1.,g,metal))*open, rim = .04+.96*pow(1.-max(dot(n,v),0.),5.), glint = max(dot(n,h),0.);
  vec3 plain = c*light + vec3(1,.96,.9)*g*(rim*e*.9 + .35*pow(glint,90.)*here + .05*e) + vec3(1,.98,.95)*shines*coat.x*window(reflect(-v,n)),
    steel = c*(e*1.12 + .16*light + .5*mix(.3,1.,g)*pow(glint,mix(14.,60.,g))*here);
  o = vec4(pow(mix(plain,steel,m)*light0, vec3(1./2.2)),1);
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
        // −90° to 90° of the side towards the viewer as 0 to 1, and less where it is narrower: a card is a plain rectangle, also on a
        // bucket that gets narrower at the bottom
        u = !front || (i > ROUND / 2 && i < ROUND) ? -1 : 0.5 + (Math.atan2(c, s) / Math.PI) * (rx / (w / 2));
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
// A soft shape from ring to ring: [half its width, height, half its depth, how far to the front, how much higher at the front]
function loftMesh(rings) {
  const at = (i, n) => {
      const [a, y, b, z, lean] = rings[Math.max(0, Math.min(rings.length - 1, i))],
        [c, s] = [Math.cos((n / 48) * Math.PI), Math.sin((n / 48) * Math.PI)];
      return [a * c, y + b * s * lean, z + b * s];
    },
    minus = (p, q) => p.map((v, i) => v - q[i]),
    corner = (i, n) => {
      const ring = rings[i][0] ? i : i - 1, // the middle of the top is one point
        [u, v] = [minus(at(ring, n + 1), at(ring, n - 1)), minus(at(i + 1, n), at(i - 1, n))],
        normal = rings[i][0] ? unit([v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]) : [0, 1, 0]; // prettier-ignore
      return [...at(i, n), ...normal, -1, 0];
    },
    out = [];
  for (let i = 1; i < rings.length; i++)
    for (let n = 0; n < 96; n++) {
      const [p, q, r, s] = [corner(i - 1, n), corner(i - 1, n + 1), corner(i, n + 1), corner(i, n)];
      out.push(...p, ...q, ...r, ...p, ...r, ...s);
    }
  return out;
}
// a wire or a pin along some points
function tubeMesh(points, thick, steps = 12) {
  const out = [],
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
  PAINT_BARE = { metal: 1, gloss: 1 },
  PAINT_TIN = { metal: 1, gloss: 0.4 }; // tinplate, which is duller
// A lid that was opened before and only laid on again: it touches at one side and stands off at the other, which is where the card is, a
// little to the right, and there it is bent where the screwdriver was. up, bent = mm, far = its radius
function looseLid(corners, up, bent, far) {
  const height = (x, z) => {
      const turn = Math.atan2(z, x) - 1.1,
        out = Math.hypot(x, z) / far;
      return (up * (1 + out * Math.cos(turn))) / 2 + bent * out ** 6 * Math.exp(-((turn / 0.3) ** 2));
    },
    made = corners.slice();
  for (let i = 0; i < made.length; i += 8) {
    const [x, y, z, nx, ny, nz] = made.slice(i, i + 6),
      here = height(x, z);
    made[i + 1] = y + here;
    made.splice(i + 3, 3, ...unit([nx - (height(x + 0.5, z) - here) * 2 * ny, ny, nz - (height(x, z + 0.5) - here) * 2 * ny])); // prettier-ignore
  }
  return made;
}
// open = its lid was off before, so some of the paint is on its edge
function containerParts(k, ml, open, p) {
  if (k === 'box') return boxParts(ml, open, p);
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
      if (plastic) add(tubeMesh(wire.slice(18, 31), thick * 3), PAINT_WHITE, { gloss: 0.5 }); // the grip that turns on the wire
      for (const e of [-1, 1])
        add(tubeMesh([[e * (x - 4 * thick), y, 0], [e * (x + thick * 1.9), y, 0]], thick * 2.5), plastic ? PAINT_WHITE : '#cfcfcf', plastic ? { gloss: 0.5 } : PAINT_BARE); // prettier-ignore
    };
  if (k === 'can') {
    const f = h / 190,
      side = r - 1.2 * f,
      top = 150 * f,
      of = (...list) => latheMesh(list.map(([a, b]) => [a * f, b * f]), w, d); // prettier-ignore
    add(latheMesh(bead(side - 0.6 * f, 0, 4 * f, 1.6 * f), w, d), '#cfcfcf', PAINT_TIN);
    add(latheMesh([[side, 4 * f], [side, top]], w, d, [4 * f, top]), '#e6e5e3', { metal: 1, gloss: 0.15, card: [4 * f, top] }); // prettier-ignore
    add(latheMesh(bead(side - 0.3 * f, top, 4 * f, 1.5 * f), w, d), '#cfcfcf', PAINT_TIN);
    // No cap, so what it sprays with is seen. The shoulder is painted in the colour of what is in it, and matt, in it sits the cup that holds
    // the valve. The head of today sits low in that cup, wide at the bottom, and runs up into a narrow neck, with a hollow for the finger
    // and its front edge raised. It is clearly narrower than the cup, so an open, dark ring stays free all round it
    add(of([31, 154], [30.4, 157], [28.6, 160.5], [25.8, 163.6], [22, 166.2], [19.6, 167.3]), '#bdbbb7', {
      gloss: 0.2,
      tint: 1,
    });
    add(of([19.6, 167], [20.2, 168], [20, 169.6], [19, 170.4], [17.6, 170], [16.8, 168.6]), '#bcbcbc', { metal: 1, gloss: 0.2 }); // prettier-ignore
    add(of([16.8, 168.6], [16.2, 166], [15, 164.8], [0, 164.8]), '#77746f', { metal: 1, gloss: 0.2 });
    const head = [[11.2, 166.6, 11.2, 0, 0], [11.5, 167.2, 11.5, 0, 0], [11.6, 171, 11.6, 0, 0], [11.3, 173, 11.5, 0, 0.01], [10.3, 175.4, 11.2, 0, 0.04], [9.7, 178.4, 11, 0.2, 0.1], [9.5, 182, 11, 0.4, 0.18], [9.3, 184.6, 10.8, 0.4, 0.24], [8.5, 185.8, 10, 0.3, 0.24], [7.4, 185.7, 8.8, 0.1, 0.22], [5.3, 184.5, 6.5, -0.2, 0.17], [2.8, 183.8, 3.4, -0.4, 0.14], [0, 183.6, 0, -0.4, 0.14]]; // prettier-ignore
    add(loftMesh(head.map(([a, y, b, z, lean]) => [a * f, y * f, b * f, z * f, lean])), PAINT_WHITE, { gloss: 0.35 });
    add(tubeMesh([[0, 180.6 * f, 10 * f], [0, 180.6 * f, 12 * f]], 2.8 * f), '#8d8a86', { gloss: 0.3 }); // prettier-ignore
    add(discMesh(180.6 * f, 12.05 * f, 2.8 * f), '#8d8a86', { gloss: 0.3 });
    add(discMesh(180.6 * f, 12.15 * f, 0.9 * f), '#1b1817', { gloss: 0 });
  } else if (k === 'tin') {
    const s = Math.max(0.8, r / 50),
      side = r - 1.7 * s,
      upper = h - 4.4 * s,
      ring = (...list) => latheMesh(list.map(([a, b]) => [side + a * s, h + b * s]), w, d); // prettier-ignore
    add(latheMesh(bead(side, 0, 3.6 * s, 1.5 * s), w, d), '#d4d4d4', PAINT_TIN);
    add(latheMesh([[side, 3.6 * s], [side, upper]], w, d, [3.6 * s, upper]), '#efeeec', { ...PAINT_TIN, card: [3.6 * s, upper] }); // prettier-ignore
    // The top as on every German paint tin: the wall ends in a rolled rim, inside it a ring is sunk in, and the lid is pressed into that
    // ring. So from the rim it goes down into a gutter, where the screwdriver goes in, up to the curled edge of the lid, down again into
    // a narrow groove, and up to its flat middle. The gutter and the groove are darker, as little light gets in
    add(ring([0, -4.4], [1.4, -4], [1.7, -2.2], [1.4, -0.6], [0.5, 0], [-0.6, 0], [-1.2, -0.5], [-1.3, -2.2]), '#dedede', PAINT_TIN); // prettier-ignore
    add(ring([-1.3, -2.2], [-1.4, -4.6], [-2, -5.2], [-4.4, -5.2], [-5.2, -4.4], [-5.3, -2.8]), '#8f8f8f', PAINT_TIN);
    const lid = [
      [[-5.3, -2.8], [-5.2, -1.9], [-5.8, -1.2], [-6.8, -1.1], [-9, -1.4], [-9.5, -1.9]],
      [[-9.5, -1.9], [-10, -4.6], [-11.4, -4.6], [-12.2, -2]],
      [[-12.2, -2], [-13, -1.5], [-22, -1.5], [-23.4, -2.3], [-side / s, -2.3]],
    ].map((list) => ring(...list)); // prettier-ignore
    const laid = (mesh) => (open ? looseLid(mesh, 3.6 * s, 1.1 * s, side - 5.3 * s) : mesh);
    lid.forEach((mesh, i) => add(laid(mesh), ['#e4e4e2', '#9a9a9a', '#e4e4e2'][i], PAINT_TIN));
    if (open) {
      // what of it was in the paint: a thin line where it sat on the ring, and its edge below, seen where it stands off
      add(ring([-5.1, -2.9], [-5.4, -2.5], [-5.9, -2.9], [-6, -9]), '#b9b9b9', { gloss: 0.5, tint: 1 });
      add(laid(ring([-5.3, -2.8], [-6.3, -3.4], [-6.4, -8])), '#b9b9b9', { gloss: 0.5, tint: 1 });
    }
    if (ml >= 2000) handle(h * 0.8, side + 2.5 * s, 1.5 * s);
  } else {
    const s = h / 250,
      upper = h * 0.8,
      wall = (y) => r - 7 * s - (1 - y / upper) * r * 0.13, // a little narrower at the bottom
      of = (...list) => latheMesh(list, w, d);
    add(latheMesh([[wall(0) - 5 * s, 0], [wall(0) - 1.5 * s, 1.2 * s], [wall(0), 5 * s], [wall(upper), upper]], w, d, [5 * s, upper]), PAINT_WHITE, { gloss: 0.5, card: [5 * s, upper] }); // prettier-ignore
    // What a bucket for wall paint looks like in Germany: a collar below the lid, held by many small webs, and a lid that reaches over the
    // edge, with a strip at its lower end that is torn off to open it, by a tab. On the lid a rim runs round, into which the next one fits
    const round = (turn, out, y) => [(w / 2 - out * s) * Math.sin(turn), y, (d / 2 - out * s) * Math.cos(turn)];
    add(of([wall(upper), upper], ...[[2.5, 1], [2, 3.5], [6.5, 4.5], [6.5, 12], [2.5, 13], [2, 16], [5, 17]].map(([a, b]) => [r - a * s, upper + b * s]), [r - 5 * s, h - 20 * s]), PAINT_WHITE, { gloss: 0.5 }); // prettier-ignore
    const webs = Array.from({ length: 44 }, (_, i) => [4, 12.5].map((y) => round(((i + 0.5) / 44) * Math.PI * 2, 4.4, upper + y * s))); // prettier-ignore
    add(
      webs.flatMap((web) => tubeMesh(web, 1.1 * s, 6)),
      PAINT_WHITE,
      { gloss: 0.4 },
    );
    const lid = of(...[[2, 17.5], [0.2, 17], [0, 15.5], [0.8, 4], [2.4, 1], [5, 0], [8, 0], [10, 0.8], [11, 4.6], [15, 5], [16.5, 2.8], [18, 2.4], [30, 2.4], [31.5, 1], [35, 1], [36.5, 2.8]].map(([a, b]) => [r - a * s, h - b * s]), [0, h - 2.8 * s]); // prettier-ignore
    if (open) {
      // the strip is gone, and some paint ran down on the edge below the lid
      add(of([r - 5 * s, h - 20 * s], [r - 5 * s, h - 6 * s]), PAINT_WHITE, { gloss: 0.5 });
      add(of([r - 4.8 * s, h - 19 * s], [r - 4.2 * s, h - 18.4 * s], [r - 4.2 * s, h - 8 * s]), PAINT_WHITE, { gloss: 0.6, tint: 1 }); // prettier-ignore
      add(looseLid(lid, 5 * s, 0, r), PAINT_WHITE);
    } else {
      add(lid, PAINT_WHITE);
      add(of(...[[3, 25], [0.6, 24.6], [0.2, 23.6], [0.4, 18.8], [2, 18.3], [2, 17.5]].map(([a, b]) => [r - a * s, h - b * s])), '#dcdbd8', { gloss: 0.5 }); // prettier-ignore
      add(tubeMesh(Array.from({ length: 7 }, (_, i) => round(0.72 + i * 0.022, -0.6, h - 25.5 * s)), 2.6 * s), '#dcdbd8', { gloss: 0.5 }); // prettier-ignore
    }
    handle(upper + 9 * s, w / 2 - 2 * s, 1.9 * s, 1);
  }
  return parts;
}

// ---- the card on it, like the one that fills the screen for a colour (colour-card.js): black on white, thin lines

// The same label on everything, as if from one printer: the same size, the same words. Only where the container is too small for it the
// label is smaller, all of it
const LABEL = [58, 82]; // mm
// its size in mm, and as shares of what of the front it sticks on
function cardPlace(k, ml, [from, to]) {
  if (k === 'box') return { at: [0, 0, 1, 1], open: [0, 0, 1, 1] }; // all of its front is printed
  const { w } = containerSize(k, ml),
    fits = Math.min(1, (w * 0.92) / LABEL[0], ((to - from) * 0.94) / LABEL[1]),
    [wide, high] = LABEL.map((v) => v * fits),
    round = (Math.PI * w) / 2, // along the front
    spare = 1 - high / (to - from);
  const [x, y, w1, h1] = [0.5 - wide / round / 2, spare / 2, wide / round, high / (to - from)],
    { side, top } = NOTE;
  // for one that is open, with room for the strip with the note, which is wider than the label and reaches over its upper edge
  return { wide, high, at: [x, y, w1, h1], open: [x - side * w1, y, w1 * (1 + 2 * side), h1 * (1 + top)] };
}
// One that is open says so the way it is done in a workshop: a strip of masking tape across the top of the label, and “open” on it by
// hand with a thick marker. The letters are lines of its own, as no phone has the same handwriting. Shares of the label
const NOTE = { side: 0.14, top: 0.1 };
// each letter as strokes of [x, y, …] through which a soft line goes, in a box as high as a small letter; then how wide it is
const HAND = {
  o: [[[0.62, 0.1, 0.3, 0.02, 0.04, 0.42, 0.14, 0.9, 0.48, 1, 0.8, 0.66, 0.74, 0.22, 0.5, 0.04]], 0.98],
  p: [[[0.1, 0.06, 0.13, 0.7, 0.08, 1.62], [0.1, 0.36, 0.36, 0.02, 0.7, 0.14, 0.72, 0.62, 0.44, 0.96, 0.12, 0.82]], 0.94],
  e: [[[0.08, 0.56, 0.42, 0.52, 0.7, 0.36, 0.52, 0.04, 0.2, 0.16, 0.06, 0.6, 0.3, 0.98, 0.76, 0.84]], 0.92],
  n: [[[0.1, 0.08, 0.13, 0.55, 0.1, 1], [0.12, 0.44, 0.38, 0.06, 0.64, 0.16, 0.68, 0.6, 0.74, 1.02]], 0.9],
  f: [[[0.72, -0.56, 0.44, -0.68, 0.3, -0.3, 0.3, 0.4, 0.24, 1.04], [0.02, 0.16, 0.34, 0.1, 0.66, 0.08]], 0.66],
}; // prettier-ignore
function openCard(card) {
  const W = card.width,
    side = W * NOTE.side,
    top = card.height * NOTE.top,
    c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = Math.round(W + 2 * side);
  c.height = Math.round(card.height + top);
  g.drawImage(card, side, top);
  tapeOn(g, c.width / 2, top + W * 0.108, W);
  return c;
}
// the tape: a little see-through and askew, torn off at both ends. x, y = its middle, W = how wide what it sticks on is
function tapeOn(g, x0, y0, W) {
  const wide = W * 1.14,
    high = W * 0.3;
  g.translate(x0, y0);
  g.rotate(-0.035);
  g.beginPath();
  for (let i = 0; i <= 8; i++) g.lineTo(-wide / 2 + [0, 7, 2, 9, 3, 8, 1, 6, 2][i], -high / 2 + (i / 8) * high);
  for (let i = 8; i >= 0; i--) g.lineTo(wide / 2 - [5, 0, 8, 2, 7, 1, 9, 3, 6][i], -high / 2 + (i / 8) * high);
  g.closePath();
  g.fillStyle = '#eadfb9';
  g.globalAlpha = 0.97;
  g.fill();
  g.globalAlpha = 1;
  // the writing
  const said = tr('open|written'),
    word = Array.from(said)
      .map((x) => HAND[x])
      .filter(Boolean),
    size = high * 0.42,
    all = word.reduce((n, [, w]) => n + w * size, 0);
  let x = -all / 2;
  g.strokeStyle = '#1d1b22';
  g.lineWidth = high * 0.115;
  g.lineCap = g.lineJoin = 'round';
  word.forEach(([strokes, w], i) => {
    const y = -size * 0.56 + [0, 0.05, -0.04, 0.03, -0.02][i % 5] * size;
    for (const s of strokes) {
      const at = (n) => [x + s[n * 2] * size, y + s[n * 2 + 1] * size],
        last = s.length / 2 - 1;
      g.beginPath();
      g.moveTo(...at(0));
      for (let n = 1; n < last; n++) {
        const [a, b] = [at(n), at(n + 1)];
        g.quadraticCurveTo(...a, ...(n + 1 === last ? b : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]));
      }
      g.stroke();
    }
    x += w * size;
  });
}
// his own words for a colour, on two lines where one would get much smaller than the other titles, and cut off after that
function ownWords(g, words, wide, size, font) {
  const fits = (x, px) => ((g.font = `700 ${px}px ${font}`), g.measureText(x).width <= wide),
    cut = (x) => {
      if (fits(x, size * 0.6)) return x;
      while (x && !fits(`${x}…`, size * 0.6)) x = x.slice(0, -1);
      return `${x.trim()}…`;
    };
  if (!words || fits(words, size * 0.6)) return words ? [words] : [];
  const all = words.split(/\s+/),
    first = [all.shift()];
  while (all.length && fits([...first, all[0]].join(' '), size * 0.7)) first.push(all.shift());
  return [first.join(' '), all.join(' ')].filter(Boolean).map(cut);
}
// p: the paint, of which the size and the colour are on it. Returns a canvas
function containerCard(p, { wide, high }, font) {
  const { ml, ral } = p,
    tone = !ralText(ral) && toneOf(p),
    col = toneName(p.tone) || p.col,
    W = 560,
    H = Math.round((W * high) / wide),
    c = document.createElement('canvas'),
    g = c.getContext('2d'),
    m = W * 0.06,
    hair = W * 0.0055,
    inner = W - 2 * m,
    known = isRal(ral),
    own = known || ral === CLEAR ? [] : ownWords(g, col || '', inner, W * 0.168, font),
    field = H - m - W * (own[1] ? 0.74 : 0.62), // what the text leaves free
    ink = '#1b1817',
    line = (y) => {
      g.lineWidth = hair;
      g.beginPath();
      g.moveTo(m, y);
      g.lineTo(W - m, y);
      g.stroke();
    },
    text = (words, size, weight, y) => {
      const set = (px) => (g.font = `${weight} ${px}px ${font}`);
      set(size);
      const long = g.measureText(words).width;
      if (long > inner) set((size * inner) / long);
      g.fillText(words, m, y);
    };
  c.width = W;
  c.height = H;
  g.fillStyle = '#fbfaf8';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ink;
  // white on white
  g.globalAlpha = 0.55;
  g.lineWidth = hair * 2;
  g.strokeRect(0, 0, W, H);
  g.globalAlpha = 1;
  if (known) {
    g.fillStyle = ralColour(ral);
    g.fillRect(m, m, inner, field);
  } else if (tone) {
    g.fillStyle = TONES[tone][1];
    g.fillRect(m, m, inner, field);
    g.globalCompositeOperation = 'soft-light';
    g.drawImage(toneGrain(), 0, 0, 480, 240, m, m, inner, inner / 2);
    if (field > inner / 2) g.drawImage(toneGrain(), 0, 0, 480, 240, m, m + inner / 2, inner, inner / 2);
    g.globalCompositeOperation = 'source-over';
  } else if (ral === CLEAR) {
    const many = 8,
      box = inner / many;
    g.fillStyle = '#d4d0cc';
    for (let i = 0; i < many; i++)
      for (let n = 0; n * box < field; n++)
        if ((i + n) % 2) g.fillRect(m + i * box, m + n * box, box, Math.min(box, field - n * box));
  }
  if ((known || tone || ral === CLEAR) && sheenName(p)) {
    if (p.sheen === 'matt') specksOn(g, m, m, inner, field);
    else {
      // a little see-through, which tells the scene where it shines. Nothing of that is seen, and the tape on it covers it
      g.globalCompositeOperation = 'destination-out';
      g.globalAlpha = 0.1;
      g.fillRect(m, m, inner, field);
      g.globalCompositeOperation = 'source-over';
    }
  }
  // an edge where the field would not end otherwise
  g.globalAlpha = known || tone ? 0.3 : 1;
  g.lineWidth = hair;
  g.strokeRect(m, m, inner, field);
  g.globalAlpha = 1;
  g.fillStyle = ink;
  const title = known ? `RAL ${ral}` : ral === CLEAR ? tr('Colourless') : own[0] || tr('No colour'),
    name = known ? ralName(ral) : ral === CLEAR ? '' : tone ? '' : col ? tr('No RAL code') : tr('Not entered'),
    size = ml < 1000 ? `${ml} ml` : `${decimal(ml / 1000)} l`;
  // RAL is what paint is ordered by. HEX, RGB or CMYK are for screens and printers and have no place on a tin
  const y = H - W * 0.62;
  if (own[1]) own.forEach((words, i) => text(words, W * 0.12, 700, y + W * (0.065 + i * 0.125)));
  else text(title, W * 0.168, 700, y + W * 0.185);
  text(name, W * 0.088, 400, y + W * 0.3);
  line(y + W * 0.355);
  text(size, W * 0.145, 700, y + W * 0.52);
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
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
  [[3, 0], [3, 12], [2, 24]].forEach(([many, from], i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, many, gl.FLOAT, false, 32, from);
  }); // prettier-ignore
  gl.bindVertexArray(null);
  return { all, buffer, many: corners.length / 8 };
}
const shares = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
// the colour of a paint as a thing in this light: deep black would be a hole without any shape, so it is at least a dark grey
const paintTint = (ral) => {
  const c = shares(ralColour(ral)),
    more = Math.max(0, 0.17 - Math.max(...c));
  return c.map((v) => v + more);
};
// p = what is in it, which is seen in a box. Every kind of screw makes a box of its own, so only the last few of those are kept
const BOXES_KEPT = 4;
const partsKept = (shop, k, ml, open, p) => {
  const key = `${k}|${ml}|${open ? 1 : 0}${k === 'box' ? `|${pileLook(p)}` : ''}`;
  if (!shop.parts.has(key)) {
    const boxes = [...shop.parts.keys()].filter((x) => x.startsWith('box|'));
    if (k === 'box' && boxes.length >= BOXES_KEPT) {
      for (const { mesh } of shop.parts.get(boxes[0])) {
        scene.gl.deleteVertexArray(mesh.all);
        scene.gl.deleteBuffer(mesh.buffer);
      }
      shop.parts.delete(boxes[0]);
    }
    shop.parts.set(
      key,
      containerParts(k, ml, open, p).map((part) => ({
        ...part,
        mesh: keepMesh(part.mesh),
        colour: shares(part.colour),
        place: part.card && cardPlace(k, ml, part.card),
      })),
    );
  }
  return shop.parts.get(key);
};
// things: { k, ml, scale = px for a mm, each = where those of it stand (containerPile), high = of all of them, x, z, a = its angle,
// card = its canvas, note = the one for those that are
// open, light = how much of it falls on it, 1 if nothing is said }, in px
// alone: only they, without the room around them
function drawContainers(camera, things, sharp, alone) {
  const { cv, gl } = scene,
    shop = paintShop(),
    pw = Math.round(camera.width * sharp),
    ph = Math.round(camera.height * sharp);
  if (!shop) return;
  if (cv.width !== pw) cv.width = pw;
  if (cv.height !== ph) cv.height = ph;
  // every one by itself: they mirror each other, and darken the floor
  const all = things.flatMap((e) => {
      const [c, s] = [Math.cos(e.a), Math.sin(e.a)],
        size = containerSize(e.k, e.ml);
      return e.each.map(([x, z, turn, open]) => ({
        e,
        open,
        x: e.x + (x * c + z * s) * e.scale,
        z: e.z + (z * c - x * s) * e.scale,
        a: e.a + turn,
        w: (open && e.k === 'box' ? size.h : size.w) * e.scale,
        d: size.d * e.scale,
      }));
    }),
    nearest = (one) =>
      all
        .filter((o) => Math.hypot(o.x - one.x, o.z - one.z) > 1)
        .sort((p, q) => Math.hypot(p.x - one.x, p.z - one.z) - p.w / 2 - Math.hypot(q.x - one.x, q.z - one.z) + q.w / 2)
        .slice(0, PAINT_NEAR);
  const use = sceneView(camera, Math.max(40, ...things.map((e) => e.high)) + 4, -camera.wall[0]),
    { depth, thing } = shop.programs,
    // film = only what is see-through, which comes last
    draw = (at, start, look, film = 0) => {
      for (const one of all) {
        gl.uniform4f(at.at, one.x, one.z, Math.cos(one.a), Math.sin(one.a));
        gl.uniform1f(at.scale, one.e.scale);
        start?.(one);
        for (const part of partsKept(shop, one.e.k, one.e.ml, one.open, one.e.p)) {
          if ((part.film === 1) !== !!film) continue;
          look?.(one, part);
          gl.bindVertexArray(part.mesh.all);
          gl.drawArrays(gl.TRIANGLES, 0, part.mesh.many);
        }
      }
    };
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  sceneShadows((n) => draw(use(depth, n)));
  const at = use(thing);
  gl.uniform1i(at.print, 0);
  const start = (one) => {
      gl.uniform1f(at.light0, one.e.light ?? 1);
      const { w, d } = containerSize(one.e.k, one.e.ml);
      gl.uniform2fv(at.coat, PAINT_COAT[one.e.p.sheen] || [0, 0]);
      gl.uniform1f(at.bend, one.e.k === 'box' ? 1 : Math.min(1, (LABEL[0] * d) / w ** 2 / 0.58));
      const beside = ['bucket', 'box'].includes(one.e.k) ? [] : nearest(one); // plastic mirrors nothing worth the work
      gl.uniform1i(at.many, beside.length);
      if (!beside.length) return;
      gl.uniform4fv(at.near, beside.flatMap((o) => [o.x, o.z, (o.w + o.d) / 4, o.e.high])); // prettier-ignore
      gl.uniform1fv(at.nearTone, beside.map((o) => ({ bucket: 1.15, can: 0.5, tin: 0.42 })[o.e.k])); // prettier-ignore
    },
    look = ({ e, open }, { colour, metal, gloss, place, tint, paper, film }) => {
      gl.uniform1f(at.film, film || 0);
      gl.uniform3fv(at.colour, paper ? shares(boxPaper(e.p)) : tint && isRal(e.ral) ? paintTint(e.ral) : colour);
      gl.uniform1f(at.metal, metal);
      gl.uniform1f(at.gloss, gloss);
      gl.uniform4fv(at.card, place && e.card ? (open ? place.open : place.at) : [0, 0, 0, 0]);
      if (place && e.card) gl.bindTexture(gl.TEXTURE_2D, scenePicture(open ? e.note : e.card));
    };
  draw(at, start, look);
  if (things.some((e) => e.k === 'box')) {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    draw(at, start, look, 1);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  gl.bindVertexArray(null);
  // what touches the floor is a little smaller than the lid
  const feet = all.map((one) => {
    const [w, d] = [one.w, one.d].map((v) => v * (one.e.k === 'box' ? 1 : 0.92)),
      [c, s] = [Math.cos(one.a), -Math.sin(one.a)];
    return [
      [one.x + (w * c - d * s) / 2, one.z + (w * s + d * c) / 2, c, s],
      [w, d, one.e.high],
    ];
  });
  if (!alone) drawStage(camera, use, feet, things[0]?.k !== 'box');
}
