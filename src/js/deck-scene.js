// The room the sheets of the stack stand in (deck.js): one real 3D scene with one camera, one lamp and a floor, drawn by the phone's
// graphics chip (WebGL 2). Everything casts its shadow on whatever is behind it: first the lamp looks at the scene and keeps how far
// it can see, then the camera draws it, and a spot the lamp couldn't see lies in the shade. The farther away what casts it, the softer.
//
// Lengths are px, as large as they appear at the front of the rack. x runs to the right, y up from the floor, z towards the viewer.
// A sheet stands on its near right corner (x, z) and is turned by angle a, so that its left side lies farther back.
// Nothing here knows about pieces; what is written and marked on a sheet comes as a picture.

const SCENE_TILT = (15 * Math.PI) / 180, // how far the camera looks down
  SCENE_LAMP = [-0.36, 0.74, 0.57], // where the light comes from: above, in front, a little from the left
  // for the shadows on the wall it stands lower. That far behind the sheets they would hardly come up to the knee otherwise. It is in
  // the same direction, so that they go on where those on the floor end
  SCENE_LOW = [-0.36, 0.3, 0.57],
  SCENE_MOST = 20, // sheets in view
  SCENE_BENDS = 24, // flat strips the bent wall is made of
  SCENE_CURVE = 150, // radius of the curve between floor and wall
  SCENE_RISE = 14; // strips it is made of
let scene; // undefined = not tried yet, 0 = this browser can't

const SCENE_BOX = `
uniform vec4 at;   // x, z, cos a, sin a
uniform vec4 size; // width, height, thickness, how far behind the first of several alike
uniform float lift; // px above the floor
vec3 normalOf(vec3 n){ return n.x*vec3(at.z,0,at.w) + vec3(0,n.y,0) + n.z*vec3(-at.w,0,at.z); }
vec3 placeOf(vec3 q){ return vec3(at.x,lift,at.y) + (q.x-1.)*size.x*vec3(at.z,0,at.w) + vec3(0,q.y*size.y,0) - (q.z*size.z+size.w)*vec3(-at.w,0,at.z); }`;
const SCENE_LIGHT = `
precision highp float; precision highp sampler2DShadow;
uniform mat4 lamp; uniform vec3 toLamp; uniform vec3 lampSize; // what the lamp sees: width, height, depth in px
uniform sampler2DShadow dark; uniform sampler2D depths;
const float TURN = 2.39996323;
// 1 = the lamp shines here, less = something stands in between. Close behind it the shadow is clear, farther away it is softer and
// fainter, as light comes from all around. softest: px that its edge is wide at most, each way; reach: px after which a third is left of it
float litBy(mat4 lamp, vec3 lampSize, sampler2DShadow dark, sampler2D depths, vec3 p, vec3 n, float softest, float reach){
  vec3 q = (lamp*vec4(p + n*1.3, 1)).xyz*.5+.5;
  float spin = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))*6.2831853, sum = 0., found = 0.;
  for(int i=0;i<10;i++){
    float r = sqrt((float(i)+.5)/10.)*(softest+2.), a = float(i)*TURN+spin, d = textureLod(depths, q.xy + r*vec2(cos(a),sin(a))/lampSize.xy, 0.).r;
    if(d < q.z-.0008){ sum += d; found++; }
  }
  if(found < .5) return 1.;
  float gap = (q.z-sum/found)*lampSize.z, wide = clamp(gap*.11, .7, softest), light = 0.;
  for(int i=0;i<18;i++){
    float r = sqrt((float(i)+.5)/18.)*wide, a = float(i)*TURN+spin;
    light += textureLod(dark, vec3(q.xy + r*vec2(cos(a),sin(a))/lampSize.xy, q.z-.0006-r*.00002), 0.);
  }
  return 1.-(1.-light/18.)*.85*exp(-gap/reach);
}
float lit(vec3 p, vec3 n, float softest, float reach){ return litBy(lamp, lampSize, dark, depths, p, n, softest, reach); }`;
const SCENE_PROGRAMS = {
  // how far the lamp can see
  depth: [
    `#version 300 es
in vec3 q; uniform mat4 lamp;${SCENE_BOX}
void main(){ gl_Position = lamp*vec4(placeOf(q),1); }`,
    `#version 300 es
precision mediump float; void main(){}`,
  ],
  board: [
    `#version 300 es
in vec3 q; in vec3 n; uniform mat4 eye;${SCENE_BOX}
out vec3 p; out vec3 nn; out vec3 b;
void main(){ b = q; p = placeOf(q); nn = normalOf(n); gl_Position = eye*vec4(p,1); }`,
    `#version 300 es
${SCENE_LIGHT}
in vec3 p; in vec3 nn; in vec3 b; out vec4 o;
uniform sampler2D wood; uniform vec4 size; uniform vec4 at; uniform int side; // 0 face, 1 right, 2 top
uniform vec4 cut; // which share of the picture, and how it lies: 0 = as it is, 1 = its left side below and its top on the right, 2 = upside down
uniform vec4 before; // the sheet in front of it: how far away, how far its edge lies back from this one's, its height, how parallel
void main(){
  vec2 s = side==0 ? vec2(b.x,1.-b.y) : side==1 ? vec2(b.y,b.z) : vec2(1.-b.x,b.z);
  if(cut.z>1.5) s.y = 1.-s.y; else if(cut.z>.5) s = 1.-s.yx;
  vec3 c = pow(texture(wood, s*cut.xy).rgb, vec3(2.2)), n = normalize(nn);
  // little light gets in between two sheets, and down to the floor
  float open = 1.-.45*exp(-p.y/16.);
  if(side==0 && before.w>0.){
    float u = ((1.-b.x)*size.x-before.y)/before.x, v = (before.z-p.y)/before.x;
    open *= 1.-before.w*.8*(.5+.5*u/sqrt(1.+u*u))*(.5+.5*v/sqrt(1.+v*v));
  }
  if(size.w>0. && side==0) open *= .25;
  float sun = max(dot(n,toLamp),0.);
  vec3 light = vec3(.40,.37,.36)*open*(.8+.2*n.y) + vec3(1.14,1.08,.99)*(sun>0. ? sun*lit(p,n,18.,260.)*(.88+.2*smoothstep(0.,420.,p.y)) : 0.);
  c *= light;
  // the corners are a little rounded and catch the light
  vec2 px = side==0 ? vec2((1.-b.x)*size.x,(1.-b.y)*size.y) : side==1 ? vec2(b.z*size.z,(1.-b.y)*size.y) : vec2(b.z*size.z);
  float rim = 1.-smoothstep(0.,1.1,min(px.x,px.y));
  c += rim*.16*light*vec3(1,.95,.86);
  o = vec4(pow(c, vec3(1./2.2)),1);
}`,
  ],
  // what it all stands in, like the backdrop of a photo studio: one piece, the floor goes over into the wall in a wide curve, without
  // an edge anywhere, and the wall itself is bent around the sheets
  stage: [
    `#version 300 es
in vec3 q; uniform mat4 eye; uniform vec2 room; uniform vec2 wall; uniform float top; out vec3 p; out vec3 n; out float along;
void main(){
  float x = ((float(gl_InstanceID%${SCENE_BENDS})+q.x)/${SCENE_BENDS}.*2.-1.)*room.x, back = sqrt(wall.y*wall.y-x*x), foot = wall.x+wall.y-back+${SCENE_CURVE}.;
  // from the front edge of the floor to the top of the wall: one strip, then those of the curve, then one again
  float v = float(gl_InstanceID/${SCENE_BENDS})+q.z, t = clamp((v-1.)/${SCENE_RISE}., 0., 1.)*1.5707963, high = max(top, ${SCENE_CURVE + 1}.), up = max(v-${SCENE_RISE + 1}., 0.)*(high-${SCENE_CURVE}.);
  p = vec3(x, ${SCENE_CURVE}.*(1.-cos(t))+up, mix(260., foot, min(v, 1.))-${SCENE_CURVE}.*sin(t));
  n = vec3(-x/wall.y*sin(t), cos(t), back/wall.y*sin(t));
  along = (20.-mix(260., foot, min(v, 1.))+${SCENE_CURVE}.*t+up)/(20.-foot+${SCENE_CURVE}.*.5707963+high); // 0 = below the front sheet, 1 = top
  gl_Position = eye*vec4(p,1);
  gl_Position.z = gl_Position.w*.9999; // behind every sheet, also where a wide one reaches into the curve
}`,
    `#version 300 es
${SCENE_LIGHT}
in vec3 p; in vec3 n; in float along; out vec4 o; uniform vec2 room; uniform float top; uniform int many; uniform bool oval; uniform vec4 feet[${SCENE_MOST}]; uniform vec3 feetSize[${SCENE_MOST}];
uniform mat4 low; uniform vec3 lowSize; uniform sampler2DShadow lowDark; uniform sampler2D lowDepths; // the lamp for the wall
void main(){
  float side = p.x/(room.x*.95), pool = exp(-2.6*side*side)*smoothstep(1.,.75,abs(p.x)/room.x);
  pool *= p.z>20. ? exp(-2.6*pow((p.z-20.)/190., 2.))*smoothstep(185.,60.,p.z) : exp(-1.1*along*along)*smoothstep(top,top*.4,p.y);
  if(pool<.004) discard;
  float open = 1.;
  for(int i=0;i<many;i++){
    vec2 d = p.xz-feet[i].xy, u = feet[i].zw, m = .5*feetSize[i].xy;
    vec2 c = vec2(dot(d,u)+m.x, dot(d,vec2(u.y,-u.x))-m.y), e = oval ? vec2((length(c/m)-1.)*min(m.x,m.y),0) : abs(c)-m;
    float far = length(vec3(max(e,0.),p.y)), high = feetSize[i].z;
    open *= 1.-.5*exp(-far/(3.+min(high,150.)*.07));
  }
  vec3 up = normalize(n);
  float rise = 1.-up.y, sun = 0.; // one lamp takes over from the other along the curve
  if(rise<1.) sun += (1.-rise)*lit(p, up, 18., 260.);
  if(rise>0.) sun += rise*litBy(low, lowSize, lowDark, lowDepths, p, up, 26., 900.);
  float light = .36*open+.64*sun, glow = .32*pool*light, shade = (1.-light)*.62*min(1.,pool*2.2);
  // a grain too fine to be seen, or there would be rings where so dark a colour goes over into the next
  float grain = (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))-.5)/255.;
  o = vec4(vec3(1.,.886,.839)*glow+grain, 1.-(1.-glow)*(1.-shade));
}`,
  ],
};

// two shaders as one program with the places of what it has to be told, or nothing where the phone can't
function sceneProgram(gl, sources) {
  const pr = gl.createProgram();
  sources.forEach((source, i) => {
    const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(pr, s);
  });
  ['q', 'n', 'uv'].forEach((name, i) => gl.bindAttribLocation(pr, i, name));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  const at = {};
  for (let i = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
    const u = gl.getActiveUniform(pr, i).name;
    at[u.replace('[0]', '')] = gl.getUniformLocation(pr, u);
  }
  return { pr, at };
}
function getScene() {
  if (scene === 0 || (scene && !scene.gl.isContextLost())) return scene;
  const cv = document.createElement('canvas'),
    gl = cv.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
  if (!gl) return (scene = 0);
  const programs = {};
  for (const [name, sources] of Object.entries(SCENE_PROGRAMS))
    if (!(programs[name] = sceneProgram(gl, sources))) return (scene = 0);
  // a box from 0 to 1, six corners to a side: first the three that are seen, face, right, top, then the others, and the floor
  const corners = [],
    wall = (n, a, b, c, d) => [a, b, c, a, c, d].forEach((q) => corners.push(...q, ...n));
  wall([0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]);
  wall([1, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]);
  wall([0, 1, 0], [0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]);
  wall([0, 0, -1], [1, 0, 1], [0, 0, 1], [0, 1, 1], [1, 1, 1]);
  wall([-1, 0, 0], [0, 0, 1], [0, 0, 0], [0, 1, 0], [0, 1, 1]);
  wall([0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
  for (const i of [0, 1]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
  }
  // what the lamp sees, read in two ways: as a distance, and as "nearer than this?" with soft steps
  const maps = [
    [2048, 1024, 1],
    [1024, 512, 3],
  ].map(([w, h, first]) => {
    const map = { w, h, first, texture: gl.createTexture(), frame: gl.createFramebuffer() };
    for (const [unit, filter, compare] of [
      [first, gl.LINEAR, gl.COMPARE_REF_TO_TEXTURE],
      [first + 1, gl.NEAREST, gl.NONE],
    ]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, map.texture);
      if (unit === first) gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
      const s = gl.createSampler();
      gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, filter);
      gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, filter);
      gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.samplerParameteri(s, gl.TEXTURE_COMPARE_MODE, compare);
      gl.samplerParameteri(s, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      gl.bindSampler(unit, s);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, map.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map.texture, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    map.fine = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    return map;
  });
  gl.activeTexture(gl.TEXTURE0);
  if (!maps.every((map) => map.fine)) return (scene = 0);
  cv.setAttribute('aria-hidden', 'true'); // everything it shows is also said, see deck.js
  cv.addEventListener('webglcontextlost', (e) => e.preventDefault()); // the phone needed the memory
  cv.addEventListener('webglcontextrestored', () => ($('deck') ? placeDeck() : placePaintPage()));
  return (scene = {
    cv,
    gl,
    programs,
    maps,
    pictures: new Map(),
    finer: gl.getExtension('EXT_texture_filter_anisotropic'),
  });
}
// A canvas as a texture, kept until dropPicture() or until nobody has asked for it for a while
function scenePicture(canvas) {
  const { gl, pictures, finer } = scene;
  let t = pictures.get(canvas);
  if (!t) {
    t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (finer) gl.texParameterf(gl.TEXTURE_2D, finer.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  pictures.delete(canvas); // the one used last stands last
  pictures.set(canvas, t);
  return t;
}
function dropPicture(canvas) {
  const t = scene && scene.pictures.get(canvas);
  if (!t) return;
  scene.gl.deleteTexture(t);
  scene.pictures.delete(canvas);
}
// The pictures of what the lamp sees: held to be read, or let go to be drawn
function holdMaps(held) {
  const { gl, maps } = scene;
  for (const { first, texture } of maps)
    for (const unit of [first, first + 1]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, held ? texture : null);
    }
  gl.activeTexture(gl.TEXTURE0);
}
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  unit = (a) => a.map((v) => v / Math.hypot(...a));
// Where the camera stands. width, height: of the picture; floor: px from its lower edge to the front of the rack
// wall: [how far back its middle is, radius of its curve]; top: see sceneTop(), where it is not that of this very picture
const sceneCamera = (width, height, floor) => ({ width, height, floor, far: Math.max(1250, height * 3.6) });
// the height at which the wall leaves the picture; until there its light has faded
const sceneTop = ({ width, height, floor, far, wall = [-320, width * 1.15], top }) => {
  const c = Math.cos(SCENE_TILT),
    s = Math.sin(SCENE_TILT),
    over = height - floor;
  return top ?? ((over * (far - wall[0] * c)) / far + wall[0] * s) / (c + (over * s) / far);
};
// where a point of the room lands in the picture, in px from its upper left corner
const sceneSpot = ({ width, height, floor, far }, [x, y, z]) => {
  const c = Math.cos(SCENE_TILT),
    s = Math.sin(SCENE_TILT),
    k = far / (far - y * s - z * c);
  return [width / 2 + x * k, height - floor - (y * c - z * s) * k];
};
// The camera and the lamps for a room in which nothing is higher than tall or farther back than behind. Comes back as what starts a
// program and tells it all of that; which = the lamp, 1 = the one for the wall
function sceneView({ width, height, floor, far, wall = [-320, width * 1.15] }, tall, behind) {
  const { gl, maps } = scene,
    c = Math.cos(SCENE_TILT),
    s = Math.sin(SCENE_TILT);
  // the camera; the floor stays where it is in the picture, so it is shifted instead of turned further
  const near = far * 0.5,
    back = far * 2.5,
    up = (2 * floor) / height - 1,
    A = (back + near) / (back - near),
    B = (-2 * back * near) / (back - near),
    line = (x, y, z, one) => [x, y, z, one],
    rows = [
      line((2 * far) / width, 0, 0, 0),
      line(0, (2 * far * c) / height - up * s, (-2 * far * s) / height - up * c, up * far),
      line(0, -A * s, -A * c, A * far + B),
      line(0, -s, -c, far),
    ],
    matrix = (r) => new Float32Array([0, 1, 2, 3].flatMap((i) => r.map((row) => row[i]))),
    eye = matrix(rows);
  // the lamp, with just what can be seen in its view
  const room = [width / 2 + 60, 620],
    shine = (from) => {
      const L = unit(from),
        R = unit(cross([0, 1, 0], L)),
        U = cross(L, R),
        span = [R, U, L].map((v) => {
          const d = [];
          for (const x of [-room[0] - 130, room[0] + 130]) for (const y of [0, tall]) for (const z of [-behind, 240]) d.push(dot(v, [x, y, z])); // prettier-ignore
          return [Math.min(...d), Math.max(...d)];
        });
      return {
        L,
        size: span.map(([lo, hi]) => hi - lo),
        lamp: matrix([
          ...[R, U, L].map((v, i) => {
            const [lo, hi] = span[i],
              k = (i === 2 ? -2 : 2) / (hi - lo);
            return [...v.map((x) => x * k), (i === 2 ? 1 : -1) * ((hi + lo) / (hi - lo))];
          }),
          [0, 0, 0, 1],
        ]),
      };
    },
    lamps = [SCENE_LAMP, SCENE_LOW].map(shine);
  const use = ({ pr, at }, which = 0) => {
    gl.useProgram(pr);
    const { lamp, L, size } = lamps[which];
    if (at.lamp) gl.uniformMatrix4fv(at.lamp, false, lamp);
    if (at.eye) gl.uniformMatrix4fv(at.eye, false, eye);
    if (at.dark) gl.uniform1i(at.dark, maps[which].first);
    if (at.depths) gl.uniform1i(at.depths, maps[which].first + 1);
    if (at.toLamp) gl.uniform3fv(at.toLamp, L);
    if (at.lampSize) gl.uniform3fv(at.lampSize, size);
    if (at.cam) gl.uniform3f(at.cam, 0, far * s, far * c);
    if (at.room) gl.uniform2fv(at.room, room);
    if (at.wall) gl.uniform2fv(at.wall, wall);
    return at;
  };
  use.lamps = lamps;
  return use;
}
// What the lamps see, then an empty picture with their shadows ready to be read. drawAll(n) draws everything as lamp n sees it
function sceneShadows(drawAll) {
  const { gl, maps, cv } = scene;
  // their own picture must not be held as a texture meanwhile
  holdMaps(false);
  for (const n of [0, 1]) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, maps[n].frame);
    gl.viewport(0, 0, maps[n].w, maps[n].h);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    drawAll(n);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  holdMaps(true);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
}
// last of all, behind everything. feet: where each thing stands, as [x, z, cos, sin] of its near right corner and [width, depth, height];
// oval: they are round
function drawStage(camera, use, feet, oval) {
  const { gl, programs, maps } = scene,
    { lamp, size } = use.lamps[1],
    at = use(programs.stage),
    near = feet.slice(0, SCENE_MOST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.CULL_FACE);
  gl.uniformMatrix4fv(at.low, false, lamp);
  gl.uniform3fv(at.lowSize, size);
  gl.uniform1i(at.lowDark, maps[1].first);
  gl.uniform1i(at.lowDepths, maps[1].first + 1);
  gl.uniform1f(at.top, sceneTop(camera));
  gl.uniform1i(at.oval, oval ? 1 : 0);
  gl.uniform1i(at.many, near.length);
  if (near.length) {
    gl.uniform4fv(
      at.feet,
      near.flatMap(([spot]) => spot),
    );
    gl.uniform3fv(
      at.feetSize,
      near.flatMap(([, size]) => size),
    );
  }
  gl.drawArraysInstanced(gl.TRIANGLES, 30, 6, SCENE_BENDS * (SCENE_RISE + 2));
}
// The sheets: { x, z, a, wide, high, deep, slabs: [how far back each of several alike stands], face, top, side }, each picture as
// [canvas, share in x, share in y, turned], from the left to the right
// absent: one of them that casts its shadow but isn't drawn, as it is on its way somewhere else
function drawScene(camera, sheets, sharp, absent) {
  const { cv, gl, programs } = scene,
    { width, height } = camera,
    pw = Math.round(width * sharp),
    ph = Math.round(height * sharp);
  if (cv.width !== pw) cv.width = pw;
  if (cv.height !== ph) cv.height = ph;
  const use = sceneView(camera, Math.max(40, ...sheets.map((e) => e.high + (e.lift || 0))) + 4, 330);
  const stand = (at, e, slab) => {
    gl.uniform4f(at.at, e.x, e.z, Math.cos(e.a), Math.sin(e.a));
    gl.uniform4f(at.size, e.wide, e.high, e.deep, slab);
    gl.uniform1f(at.lift, e.lift || 0);
  };
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  sceneShadows((n) => {
    const at = use(programs.depth, n);
    for (const e of sheets)
      for (const slab of e.slabs) {
        stand(at, e, slab);
        gl.drawArrays(gl.TRIANGLES, 0, 36);
      }
  });
  let at = use(programs.board);
  gl.uniform1i(at.wood, 0);
  sheets.forEach((e, i) => {
    if (e === absent) return;
    const b = sheets[i - 1],
      dx = b ? e.x - b.x : 0,
      dz = b ? e.z - b.z : 0,
      sin = Math.sin(e.a),
      cos = Math.cos(e.a);
    gl.uniform4f(at.before, b ? Math.max(4, dx * sin - dz * cos - b.slabs.at(-1) - b.deep) : 1, dx * cos + dz * sin, b ? b.high : 0, b ? Math.max(0, 1 - Math.abs(e.a - b.a) * 2.2) : 0); // prettier-ignore
    for (const slab of e.slabs) {
      stand(at, e, slab);
      [slab ? e.plain : e.face, e.side, e.top].forEach(([canvas, sx, sy, turned], n) => {
        gl.bindTexture(gl.TEXTURE_2D, scenePicture(canvas));
        gl.uniform4f(at.cut, sx, sy, turned, 0);
        gl.uniform1i(at.side, n);
        gl.drawArrays(gl.TRIANGLES, n * 6, 6);
      });
    }
  });
  drawStage(camera, use, sheets.filter((e) => !e.lift).map((e) => [[e.x, e.z, Math.cos(e.a), Math.sin(e.a)], [e.wide, e.slabs.at(-1) + e.deep, e.high]])); // prettier-ignore
  // pictures nobody needs any more
  for (const canvas of [...scene.pictures.keys()].slice(0, Math.max(0, scene.pictures.size - 90))) dropPicture(canvas);
}
// One sheet by itself, anywhere in the picture and turned in any way, see flight.js for what a pose is
function drawLoose(width, height, sharp, e, pose) {
  const { cv, gl, programs, maps } = scene,
    { turn, middle, axis, scale, depth, deep, slabs } = pose,
    pw = Math.round(width * sharp),
    ph = Math.round(height * sharp);
  if (cv.width !== pw) cv.width = pw;
  if (cv.height !== ph) cv.height = ph;
  // the sheet stands straight in a room of its own, with the middle of its face at 0, 0, 0, and the camera goes around it
  const reach = Math.hypot(e.wide, e.high, slabs.at(-1) + deep) * scale,
    near = Math.max(0.05, 1 - reach * depth * 1.05),
    back = 1 + reach * depth * 1.05,
    A = (back + near) / (back - near),
    B = (-2 * back * near) / (back - near),
    along = (i) => [...turn.map((v) => v[i] * scale), 0],
    w = along(2).map((v, i) => (i < 3 ? -v * depth : 1)),
    row = (i, size, flip) => {
      const c = (flip * (2 * axis[i] - size)) / size,
        move = (flip * 2 * (middle[i] - axis[i])) / size;
      return along(i).map((v, n) => (2 * v) / size + c * w[n] + (n === 3 ? move : 0));
    },
    eye = [row(0, width, 1), row(1, height, -1), w.map((v, i) => A * v + (i === 3 ? B : 0)), w],
    // the lamp as the viewer of the stack sees it, who looks down a little
    [lx, ly, lz] = unit(SCENE_LAMP),
    lamp = [
      lx,
      ly * Math.cos(SCENE_TILT) - lz * Math.sin(SCENE_TILT),
      ly * Math.sin(SCENE_TILT) + lz * Math.cos(SCENE_TILT),
    ],
    at = programs.board.at;
  for (const r of eye) r[3] -= (r[1] * e.high) / 2; // it stands on the floor of that room
  // nothing stands between it and the lamp
  holdMaps(false);
  gl.bindFramebuffer(gl.FRAMEBUFFER, maps[0].frame);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  holdMaps(true);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  gl.viewport(0, 0, pw, ph);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(programs.board.pr);
  gl.uniformMatrix4fv(at.eye, false, new Float32Array([0, 1, 2, 3].flatMap((i) => eye.map((r) => r[i]))));
  gl.uniformMatrix4fv(at.lamp, false, new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]));
  gl.uniform3fv(at.toLamp, turn.map((v) => dot(v, lamp))); // prettier-ignore
  gl.uniform3f(at.lampSize, 1000, 1000, 1000);
  gl.uniform1i(at.dark, 1);
  gl.uniform1i(at.depths, 2);
  gl.uniform1i(at.wood, 0);
  gl.uniform4f(at.at, e.wide / 2, 0, 1, 0);
  gl.uniform4f(at.before, 1, 0, 0, 0);
  for (const slab of slabs) {
    gl.uniform4f(at.size, e.wide, e.high, deep, slab);
    [slab ? e.plain : e.face, e.side, e.top, e.plain, e.side, e.top].forEach(([canvas, sx, sy, turned], n) => {
      gl.bindTexture(gl.TEXTURE_2D, scenePicture(canvas));
      gl.uniform4f(at.cut, sx, sy, turned, 0);
      gl.uniform1i(at.side, n % 3);
      gl.drawArrays(gl.TRIANGLES, n * 6, 6);
    });
  }
}
