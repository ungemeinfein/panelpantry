// A close-up of one of the screws beside the box they come in: the shape of its head and its drive are the quickest way to know them again.
// Only of what was said about them: without either there is none. With the drive alone it is seen straight from above, as nobody knows the
// rest, and with the head alone it has no drive and is seen from farther down. A thick screw is a little larger in it than a thin one.
//
// It is in the same picture as the box (paint-scene.js), and the finger turns it too. There are no corners to it: for every dot of the
// picture the shader feels its way along the line of sight until it touches the screw. Everything is measured in thicknesses of the screw.

const HEAD_POINTS = 16,
  arc = (wide, high, many = 7) =>
    Array.from({ length: many }, (_, i) => {
      const a = ((i + 1) / many) * (Math.PI / 2);
      return [wide * Math.sin(a), high * (1 - Math.cos(a))];
    }),
  // Outlines from the middle of its top down: [half as wide, how far down], and how wide the drive is in it
  CLOSE_HEADS = {
    sunk: [[[0.97, 0], [1, 0.1], [0.42, 0.74]], 0.6],
    raised: [[...arc(1, 0.27), [1, 0.34], [0.42, 0.98]], 0.58],
    round: [[...arc(1, 0.72), [0.98, 0.78], [0.42, 0.8]], 0.56],
    washer: [[...arc(0.98, 0.42), [1.36, 0.5], [1.36, 0.6], [0.66, 0.68], [0.42, 1]], 0.6],
    hex: [[[0.42, 0.01]], 0.5],
    cylinder: [[[0.74, 0], [0.78, 0.05], [0.78, 0.9], [0.42, 0.94]], 0.56],
  }, // prettier-ignore
  CLOSE_DRIVES = ['', 'torx', 'pozi', 'phillips', 'inbus', 'slot', 'square'];

const CLOSE_PROGRAM = [
  `#version 300 es
in vec3 q; void main(){ gl_Position = vec4(gl_VertexID==1 ? 3. : -1., gl_VertexID==2 ? 3. : -1., 0., 1.); }`,
  `#version 300 es
precision highp float;
out vec4 o; uniform vec4 spot; uniform vec3 metal; uniform vec2 outline[${HEAD_POINTS}]; uniform int many, drive; uniform bool hex, bare; uniform float wide, turn, rise, lean; uniform vec4 thread; uniform float smooth1;
float box(vec2 p, vec2 b){ vec2 d = abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float six(vec2 p, float r){ p = abs(p); return max(p.x*.866+p.y*.5, p.y)-r; }
// the outline as a shape of its own, mirrored at the axis
float side(vec2 p){
  vec2 a = vec2(-1.,9.), b; float d = 1e5, s = 1.;
  for(int i=0;i<many+3;i++){
    b = i==0 ? vec2(-1.,0.) : i<=many ? outline[i-1] : i==many+1 ? vec2(.34, outline[many-1].y+.25) : vec2(.34,9.);
    vec2 e = a-b, w = p-b, c = w-e*clamp(dot(w,e)/dot(e,e),0.,1.);
    d = min(d, dot(c,c));
    bvec3 k = bvec3(p.y>=b.y, p.y<a.y, e.x*w.y>e.y*w.x);
    if(all(k) || all(not(k))) s = -s;
    a = b;
  }
  vec2 e = a-vec2(-1.,9.), w = p-vec2(-1.,9.), c = w-e*clamp(dot(w,e)/dot(e,e),0.,1.);
  bvec3 k = bvec3(p.y>=9., p.y<a.y, e.x*w.y>e.y*w.x);
  if(all(k) || all(not(k))) s = -s;
  return s*sqrt(min(d, dot(c,c)));
}
// how far it is to the hollow for the bit. q: seen from above, t: how deep, from 0 to 1
float hollow(vec3 p){
  vec2 q = p.xz/wide;
  float deep = drive==5 ? .34 : .62, t = clamp(-p.y/deep,0.,1.), d;
  if(drive==1) d = (length(q)-.84-.15*cos(6.*atan(q.y,q.x)))*.8+.05*t;
  else if(drive==2 || drive==3){
    float l = 1.-.5*t, h = .21-.06*t;
    d = min(box(q,vec2(l,h)), box(q,vec2(h,l)));
    vec2 r = vec2(q.x+q.y, q.y-q.x)*.7071;
    d = drive==2 ? min(min(d, box(q,vec2(.36-.1*t))), max(min(box(r,vec2(.8,.045)), box(r,vec2(.045,.8))), (-p.y-.1)/wide)) : min(d, box(r,vec2(.27-.1*t)));
  }
  else if(drive==4) d = six(q,.8);
  else if(drive==5) d = abs(q.y)-.17;
  else d = box(q,vec2(.66-.05*t));
  return max(d*wide, -p.y-deep);
}
float screw(vec3 p){
  float r = length(p.xz), down = -p.y, neck = outline[many-1].y+.45;
  float d = side(vec2(r,down))-.025;
  if(hex) d = min(d, max(six(p.xz,.84), max(-down, down-.78))-.02), d = max(d, dot(vec2(r,-down),vec2(.5,.866))-.475);
  // the thread winds round it and begins below the neck. Upright it rises to the right at the front, or it would be a left-handed screw
  float f = fract(down/thread.w-atan(p.z,p.x)/6.28318)-.5;
  d = min(d, max(r-thread.x-thread.y*max(0.,1.-abs(f)*thread.z), neck+smooth1-down)*.62);
  return drive>0 ? max(d, -hollow(p)) : d;
}
// what the steel mirrors: a dark room with a wide window above and a narrow light at the side
float room(vec3 d){
  return .1+.3*smoothstep(-.5,1.,d.y)+.95*smoothstep(.62,.86,dot(d,normalize(vec3(-.45,.75,.5))))+.5*smoothstep(.86,.95,dot(d,normalize(vec3(.85,.2,.45))));
}
mat2 by(float a){ float c = cos(a), s = sin(a); return mat2(c,s,-s,c); }
void main(){
  vec2 at = (gl_FragCoord.xy-spot.xy)/spot.z;
  float far = length(at), dot1 = 1./spot.z, in1 = clamp((1.-far)/dot1,0.,1.);
  if(in1<=0.) discard;
  vec3 back = mix(vec3(.365,.262,.25), vec3(.16,.088,.082), smoothstep(.0,1.1,length(at-vec2(-.25,.35))));
  vec2 v = by(lean)*at*spot.w;
  vec3 look = vec3(0,-sin(rise),-cos(rise)), up = vec3(0,cos(rise),-sin(rise)), right = vec3(1,0,0);
  vec3 from = right*v.x+up*(v.y-.34*cos(rise))-look*4.;
  mat2 spin = by(turn);
  float z = 0., near = 1e5, d = 1.; vec3 p;
  for(int i=0;i<80;i++){
    p = from+look*z; p.xz = spin*p.xz;
    d = screw(p);
    near = min(near, d);
    if(d<.0015 || z>9.) break;
    z += d*.85;
  }
  float hit = d<.01 ? 1. : clamp(1.-near/(dot1*spot.w*1.2),0.,1.);
  vec3 tone = back;
  if(hit>0.){
    vec2 h = vec2(.004,0);
    vec3 n = normalize(vec3(screw(p+h.xyy)-screw(p-h.xyy), screw(p+h.yxy)-screw(p-h.yxy), screw(p+h.yyx)-screw(p-h.yyx)));
    float open = clamp(.35+.65*min(screw(p+n*.12)/.12, screw(p+n*.3)/.3),0.,1.);
    if(drive>0 && hollow(p)<.02 && p.y<-.05) open *= .55;
    n.xz = n.xz*spin; // back from the screw to the room
    vec3 seen = vec3(dot(n,right), dot(n,up), dot(n,-look));
    seen.xy = by(-lean)*seen.xy; // the light leans with nothing
    vec3 mirror = reflect(vec3(0,0,-1), seen);
    float light = .62*room(mirror)+.38*(.2+.8*max(0.,dot(seen,normalize(vec3(-.4,.7,.6)))));
    vec3 steel = pow(min(vec3(1.),light*open*metal),vec3(.8));
    if(bare){ o = vec4(min(vec3(1.),steel*1.45),1.)*hit; return; }
    tone = mix(back, steel, hit);
  }
  if(bare) discard;
  float ring = smoothstep(1.-3.2*dot1*spot.z/60.,1.-2.*dot1*spot.z/60.,far);
  tone = mix(tone, vec3(.70,.60,.59), ring);
  o = vec4(tone,1.)*in1;
}`,
];

const hasCloseUp = (s) => !!(headName(s) || driveName(s));
// after the box, in the same picture. at = its middle from the top left corner and its radius, in px, turn = how far the finger turned it.
// thick = only the screw, straight from above, and so many px thick
function drawCloseUp(s, [x, y, radius], camera, sharp, turn, thick) {
  const { gl, cv } = scene;
  scene.close ??= sceneProgram(gl, CLOSE_PROGRAM) || 0;
  if (!scene.close || !hasCloseUp(s)) return false; // the phone can't, or nothing is known
  const { pr, at } = scene.close,
    head = headName(s) ? s.head : '',
    [outline, wide] = CLOSE_HEADS[head || (isBolts(s) ? 'cylinder' : 'sunk')],
    drive = driveName(s) ? CLOSE_DRIVES.indexOf(s.drive) : 0,
    r = radius * sharp,
    [cx, cy] = [x * sharp, cv.height - y * sharp],
    size = Math.max(0.84, Math.min(1.12, 0.94 + ((toNumber(s.d) || 4) - 4) * 0.06));
  gl.useProgram(pr);
  gl.viewport(Math.floor(cx - r - 1), Math.floor(cy - r - 1), Math.ceil(2 * r + 3), Math.ceil(2 * r + 3));
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform4f(at.spot, cx, cy, r, thick ? radius / thick : (head === 'washer' ? 1.66 : 1.42) / size);
  gl.uniform1i(at.bare, thick ? 1 : 0);
  gl.uniform3fv(at.metal, METALS[metalOf(s)][0]);
  gl.uniform2fv(at.outline, outline.flat());
  gl.uniform1i(at.many, outline.length);
  gl.uniform1i(at.drive, drive);
  gl.uniform1i(at.hex, head === 'hex' ? 1 : 0);
  // how thick it is without its thread, how far that stands out, how steep it is, and how far apart its turns are
  gl.uniform4f(at.thread, ...(isBolts(s) ? [0.42, 0.09, 2, boltThread(s)] : [0.34, 0.19, 4.5, 0.62]));
  const [len, thick0] = [toNumber(s.len) || 30, toNumber(s.d) || 4];
  gl.uniform1f(at.smooth1, (len / thick0) * smoothPart(len, thick0, isBolts(s)));
  gl.uniform1f(at.wide, wide);
  gl.uniform1f(at.turn, thick ? 0 : turn + 0.3);
  gl.uniform1f(at.rise, !head || thick ? Math.PI / 2 : drive ? 0.8 : 0.3);
  gl.uniform1f(at.lean, head && !thick ? 0.3 : 0);
  gl.bindVertexArray(null);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.BLEND);
  return true;
}
// The same one by itself, straight from above, for a screw that is so many px thick: a canvas with side = its size and air = what is free
// around the head, in px. Nothing if the phone can't
function headFromAbove(s, thick) {
  if (!getScene()) return null;
  const { cv, gl } = scene,
    radius = Math.ceil(thick * 1.5) + 2,
    side = 2 * radius,
    sharp = Math.min(devicePixelRatio || 1, 3),
    c = document.createElement('canvas'),
    wide = { hex: 0.97, cylinder: 0.8, washer: 1.39 }[headName(s) ? s.head : ''] || 1.03;
  c.width = c.height = cv.width = cv.height = Math.round(side * sharp);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const drawn = drawCloseUp(s, [radius, radius, radius], null, sharp, 0, thick);
  if (drawn) c.getContext('2d').drawImage(cv, 0, 0);
  if (pageThing) paintPage(pageThing.yaw); // the page behind it is drawn by the same scene
  return drawn ? Object.assign(c, { side, air: radius - wide * thick }) : null;
}
