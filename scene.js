// 3D-модель Юли. Камера облетает её по мере скролла, модель дышит, моргает и смотрит в камеру.
// Как только в config.js появятся ролики, этот файл не загружается.
// Чтобы сменить движение камеры, правьте KEYS; чтобы сменить цвета, правьте COLORS.
const THREE = await import(window.THREE_URL || './vendor/three.module.min.js');
const COLORS = { skin: 0xe0ae93, cloth: 0x3f251c, trim: 0xf2e6d6, hair: 0x4a2a1a, brow: 0x1c0f0a, lips: 0xb4493f, iris: [0x3a1c0c, 0x140904] };

// at: доля скролла, y/z: куда смотрит камера, h/w: сколько фигуры в кадре, yaw: поворот, fov: угол объектива
const KEYS = [
  // pt, pb: какая часть фигуры видна на телефоне (верх и низ); tp, bp: доли экрана под текстом сверху и снизу
  { at: 0.00, y: 0.80, z: 0.00, h: 19.6, w: 8.00, yaw: -20, pitch: 2,  ox: .19, oy: 0,    pt: 8.60, pb: -5.0, tp: .285, bp: .21, fov: 38 }, // зал, Юля в полный рост
  { at: 0.05, y: 1.50, z: 0.00, h: 17.6, w: 7.40, yaw: -16, pitch: 2,  ox: .19, oy: 0,    pt: 8.60, pb: -4.4, tp: .275, bp: .22, fov: 37 }, // камера трогается
  { at: 0.17, y: 6.25, z: 0.45, h: 5.20, w: 3.30, yaw: -10, pitch: 0,  ox: .19, oy: -.02, pt: 8.45, pb: 4.10, tp: .13, bp: .29, fov: 24 }, // подлетели к лицу
  { at: 0.36, y: 4.55, z: 0.00, h: 10.2, w: 4.80, yaw: 90,  pitch: 0,  ox: 0,   oy: .15,  pt: 8.45, pb: -1.6, tp: .12, bp: .17, fov: 30 }, // бок
  { at: 0.57, y: 4.10, z: 0.00, h: 11.0, w: 5.00, yaw: 142, pitch: 0,  ox: .19, oy: .17,  pt: 8.45, pb: -2.0, tp: .12, bp: .17, fov: 31 }, // облёт
  { at: 0.79, y: 3.95, z: 0.00, h: 11.6, w: 5.30, yaw: 180, pitch: 0,  ox: .21, oy: .21,  pt: 8.45, pb: -1.9, tp: .12, bp: .29, fov: 31 }, // спина
  { at: 1.00, y: 1.90, z: 0.00, h: 7.60, w: 3.90, yaw: 236, pitch: 2,  ox: .19, oy: .10,  pt: 6.40, pb: -1.7, tp: .11, bp: .31, fov: 26 }, // приближение
];
// огромные слова за спиной. Черта в слове: место, где стоит Юля. p: кадр, под который подогнан размер, a и b: когда слово видно
// m и d: телефон и компьютер. w, h: ширина и высота в долях экрана, y: середина по высоте, gap: просвет для фигуры
const WORDS = [
  { t: 'Ю|ЛЯ',  p: 0,   a: -1,  b: .13, r: 26, night: 1, m: { w: 1.00, h: .15, y: .345, gap: .13 }, d: { w: .58, h: .40, y: .34, gap: .24 } },
  { t: 'СИ|ЛА', p: .36, a: .27, b: .47, r: 24, m: { w: 1.00, h: .20, y: .28, gap: .27 }, d: { w: .84, h: .42, y: .33, gap: .19 } },
  { t: 'ПЛ|АН', p: .57, a: .45, b: .69, r: 24, m: { w: 1.00, h: .20, y: .28, gap: .32 }, d: { w: .62, h: .36, y: .32, gap: .27 } },
  { t: 'ТЕ|ЛО', p: .79, a: .68, b: .92, r: 24, m: { w: 1.00, h: .20, y: .26, gap: .30 }, d: { w: .62, h: .36, y: .31, gap: .25 } },
];
const FLOOR = -8.38;

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const ST = 11; // x y z | rest x y z | ao | arm | сдвиг век при моргании
function unpack(m) {
  const v = new Int16Array(bytes(m.v).buffer), a = bytes(m.a), q = new Uint16Array(bytes(m.i).buffer);
  const P = new Float32Array(m.n * ST);
  for (let i = 0; i < m.n; i++) {
    for (let k = 0; k < 6; k++) P[i * ST + k] = v[i * 6 + k] / 3200;
    P[i * ST + 6] = a[i * 2] / 255; P[i * ST + 7] = a[i * 2 + 1] / 255;
  }
  for (const [i, x, y, z] of m.b || []) { P[i * ST + 8] = x; P[i * ST + 9] = y; P[i * ST + 10] = z; }
  return { P, Q: Uint32Array.from(q) };
}
// Сглаживание Катмулла — Кларка
function smooth({ P, Q }) {
  const nv = P.length / ST, nf = Q.length / 4, map = new Map(), E = [], ef = [], fe = new Uint32Array(Q.length);
  for (let f = 0; f < nf; f++) for (let k = 0; k < 4; k++) {
    const a = Q[f * 4 + k], b = Q[f * 4 + (k + 1) % 4], key = a < b ? a * nv + b : b * nv + a;
    let e = map.get(key);
    if (e === undefined) { e = ef.length; map.set(key, e); E.push(a, b); ef.push(0); }
    ef[e]++; fe[f * 4 + k] = e;
  }
  const ne = ef.length, N = new Float32Array((nv + nf + ne) * ST), F0 = nv * ST, E0 = (nv + nf) * ST;
  const val = new Float32Array(nv), ec = new Float32Array(nv), bc = new Uint8Array(nv);
  const Fs = new Float32Array(P.length), Es = new Float32Array(P.length), Bs = new Float32Array(P.length);
  for (let f = 0; f < nf; f++) {
    const tri = Q[f * 4 + 2] === Q[f * 4 + 3], c = tri ? 3 : 4;
    for (let d = 0; d < ST; d++) {
      let s = 0; for (let k = 0; k < c; k++) s += P[Q[f * 4 + k] * ST + d];
      s /= c; N[F0 + f * ST + d] = s;
      for (let k = 0; k < 4; k++) { Fs[Q[f * 4 + k] * ST + d] += s; N[E0 + fe[f * 4 + k] * ST + d] += s; }
    }
    for (let k = 0; k < 4; k++) val[Q[f * 4 + k]]++;
  }
  for (let e = 0; e < ne; e++) {
    const a = E[e * 2], b = E[e * 2 + 1], edge = ef[e] === 1; ec[a]++; ec[b]++;
    if (edge) bc[a] = bc[b] = 1;
    for (let d = 0; d < ST; d++) {
      const s = P[a * ST + d] + P[b * ST + d], m = s / 2, o = E0 + e * ST + d;
      N[o] = ef[e] === 2 ? (s + N[o]) / 4 : m;
      Es[a * ST + d] += m; Es[b * ST + d] += m;
      if (edge) { Bs[a * ST + d] += m; Bs[b * ST + d] += m; }
    }
  }
  for (let i = 0; i < nv; i++) for (let d = 0; d < ST; d++) {
    const j = i * ST + d, n = val[i];
    N[j] = bc[i] ? Bs[j] / 4 + P[j] / 2 : (Fs[j] / n + 2 * Es[j] / ec[i] + (n - 3) * P[j]) / n;
  }
  const R = new Uint32Array(Q.length * 4); let r = 0;
  for (let f = 0; f < nf; f++) for (let k = 0; k < 4; k++) {
    R[r++] = Q[f * 4 + k]; R[r++] = nv + nf + fe[f * 4 + k]; R[r++] = nv + f; R[r++] = nv + nf + fe[f * 4 + (k + 3) % 4];
  }
  return { P: N, Q: R };
}
function geom({ P, Q }) {
  const n = P.length / ST, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), rest = new Float32Array(n * 3), aux = new Float32Array(n * 2), lid = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[i * ST + k]; rest[i * 3 + k] = P[i * ST + 3 + k]; lid[i * 3 + k] = P[i * ST + 8 + k]; }
    aux[i * 2] = P[i * ST + 6]; aux[i * 2 + 1] = P[i * ST + 7];
  }
  const T = new Uint32Array(Q.length / 4 * 6);
  for (let f = 0, t = 0; f < Q.length; f += 4) { T[t++] = Q[f]; T[t++] = Q[f + 1]; T[t++] = Q[f + 2]; T[t++] = Q[f]; T[t++] = Q[f + 2]; T[t++] = Q[f + 3]; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('rest', new THREE.BufferAttribute(rest, 3));
  g.setAttribute('aux', new THREE.BufferAttribute(aux, 2)); g.setAttribute('lid', new THREE.BufferAttribute(lid, 3));
  g.setIndex(new THREE.BufferAttribute(T, 1)); g.computeVertexNormals();
  return g;
}

const GL = `
varying vec3 vRest; varying vec2 vAux;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float archF(vec3 r){float x=r.x/.57,y=(r.y-6.5)/.95;return (sqrt(x*x+pow(max(y,0.),2.6))-1.)*.55;}
float hairF(vec3 r){float y=5.95+.45*smoothstep(-.25,.2,r.z)+.2*smoothstep(.2,.6,r.z);
 float ear=(length(vec2((r.z-.41)/.21,(r.y-6.66)/.3))-1.)*.2;
 return min(min(r.y-y,ear),r.z>.3?archF(r)-.03*smoothstep(7.45,7.2,r.y):9.);}
float legF(vec3 r){return min(1.95-r.y,r.y+6.9);}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
float braF(vec3 r){float x=abs(r.x),k=clamp((r.y-3.6)/1.2,0.,1.);
 float bk=1.-smoothstep(.1,.3,r.z);
 float xs=mix(.90,.80,bk);
 float strap=min(.055-abs(x-xs),r.y-3.3);
 float band=min(r.y-2.95,mix(3.95+.32*clamp(x-.1,0.,1.),3.72,bk)-r.y);
 return min(smax(strap,band,.09),r.y-2.95);}
float fb(vec3 p){return n3(p)*.5+n3(p*2.1+3.)*.27+n3(p*4.3+7.)*.15+n3(p*8.7+1.)*.08;}
vec3 bump(vec3 n,float h,vec3 vp){vec3 a=dFdx(vp),b=dFdy(vp);vec3 r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);
 vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}
`;
const U = { uTime: { value: 0 }, uBreath: { value: 0 }, uBlink: { value: 0 }, uSwing: { value: 0 } };
const VHEAD = '#include <common>\nattribute vec3 rest;attribute vec2 aux;attribute vec3 lid;varying vec3 vRest;varying vec2 vAux;uniform float uTime,uBreath,uBlink,uSwing;';
// дыхание поднимает грудь и плечи, моргание двигает веки, волосы качаются и отстают от поворота
const vlife = hair => `#include <begin_vertex>
vRest=rest;vAux=aux;transformed+=lid*uBlink;
{float cb=smoothstep(2.5,3.6,position.y)*(1.-smoothstep(4.9,5.6,position.y));
${hair ? `transformed+=-hs*aux.y*(rest.y*2.-1.)+cs*aux.y*(rest.y*2.-1.)*(.6+.4*abs(dot(hs,cs)));
float w=rest.z*rest.z;float an=-uSwing*w;transformed.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*transformed.xz;
transformed+=vec3(sin(uTime*.9+rest.x*.6),0.,cos(uTime*.7+rest.x*.9))*.028*w;` : 'transformed+=normal*(.017*uBreath*cb*(1.-aux.y));'}
transformed.y+=.015*uBreath*smoothstep(3.2,4.9,position.y);}`;
function patch(mat, { cut = '', color = '', rough = '', height = '', hair = false, spec = '' }) {
  mat.customProgramCacheKey = () => cut + color + rough + height + spec + hair;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', VHEAD + (hair ? 'attribute vec3 tang;varying vec3 vTan;' : ''))
      .replace('#include <begin_vertex>', vlife(hair) + (hair ? 'vTan=normalMatrix*tang;' : ''))
      // прядь всегда повёрнута к камере, иначе с ребра она превращается в нитку
      .replace('#include <beginnormal_vertex>', hair ? `vec3 hs=normalize(cross(normal,tang));vec3 co=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position;
vec3 cs=normalize(cross(co,tang)+1e-5);vec3 objectNormal=normalize(normal+cs*(rest.y*2.-1.)*.45);` : '#include <beginnormal_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (hair ? 'varying vec3 vTan;' : 'uniform float uBlink;') + GL)
      .replace('#include <color_fragment>', `vec3 r=vRest;${cut}\n${color}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;${rough}`)
      // лента повёрнута к камере, поэтому нормаль не переворачивается у «изнанки»
      .replace('#include <normal_fragment_begin>', hair ? 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;' : '#include <normal_fragment_begin>')
      .replace('#include <normal_fragment_maps>', height ? `{float H=0.;${height}\nnormal=bump(normal,H,-vViewPosition);}` : '')
      .replace('#include <emissivemap_fragment>', spec)
      .replace('#include <aomap_fragment>', `float occ=mix(.25,1.,vAux.x);reflectedLight.indirectDiffuse*=occ;reflectedLight.indirectSpecular*=occ*occ;reflectedLight.directDiffuse*=mix(.55,1.,vAux.x);reflectedLight.directSpecular*=occ;`);
  };
  return mat;
}
const clamp = x => Math.min(1, Math.max(0, x)), sst = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// убирает лишнюю ткань, чтобы она не отбрасывала тень
function trim({ P, Q }) {
  const keep = i => {
    const x = Math.abs(P[i * ST + 3]), y = P[i * ST + 4], z = P[i * ST + 5];
    if (P[i * ST + 7] > .5) return false;
    const b = 1 - sst(.1, .3, z), xs = .9 * (1 - b) + .8 * b;
    const band = Math.min(y - 2.95, (3.95 + .32 * clamp(x - .1)) * (1 - b) + 3.72 * b - y), strap = Math.min(.055 - Math.abs(x - xs), y - 3.3);
    return Math.max(Math.min(1.95 - y, y + 6.9), Math.min(Math.max(band, strap) + .075, y - 2.95)) > 0;
  };
  const R = []; for (let f = 0; f < Q.length; f += 4) { const q = Q.subarray(f, f + 4); if (q.some(keep)) R.push(...q); }
  return { P, Q: Uint32Array.from(R) };
}
const phys = o => new THREE.MeshPhysicalMaterial(o);

// тень от ткани и волос с тем же вырезом, что и у самой ткани
function depth(cut) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  d.customProgramCacheKey = () => cut;
  d.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', VHEAD).replace('#include <begin_vertex>', vlife(false));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GL).replace('#include <map_fragment>', `vec3 r=vRest;${cut}`);
  };
  return d;
}
const CLOTH_CUT = `float lf=legF(r),bf=braF(r),gd=max(lf,bf);if(gd<0.||vAux.y>.5)discard;`;

function figure() {
  const M = window.MESH, G = new THREE.Group();
  const add = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; G.add(o); return o; };
  const lip = new THREE.Color(COLORS.lips), hc = new THREE.Color(COLORS.hair), v3 = c => `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;
  // кожа
  add(geom(smooth(unpack(M.body))), patch(phys({ color: COLORS.skin, roughness: .5, sheen: .35, sheenRoughness: .5, sheenColor: 0xff9a78, clearcoat: .12, clearcoatRoughness: .45 }), {
    color: `
     float ax=abs(r.x);
     float mo=fb(r*3.);diffuseColor.rgb*=mix(vec3(.95,.9,.88),vec3(1.04,1.03,1.02),mo);float fine=n3(r*90.);diffuseColor.rgb*=.975+.05*fine;
     // брови
     float bt=clamp((ax-.1)/.46,0.,1.); float by=6.985+.05*sin(bt*2.4)-.004*bt; float bw=.062*(1.-.58*bt)*smoothstep(0.,.12,bt);
     float hair=n1((ax*1.1+(r.y-by)*(1.2-bt*1.6))*230.);
     float brow=(1.-smoothstep(bw*.2,bw*1.35,abs(r.y-by)+hair*.012))*step(.75,r.z)*smoothstep(.99,.8,bt);
     diffuseColor.rgb=mix(diffuseColor.rgb,${v3(new THREE.Color(COLORS.brow))},brow*(.88-.3*bt));
     // губы и румянец
     float u=ax/.225; float up=6.248+.112*pow(max(0.,1.-u*u),.85)-.016*exp(-u*u*55.); float lo=6.2-.105*(1.-u*u);
     float lipm=smoothstep(-.012,.012,up-r.y)*smoothstep(-.02,.02,r.y-lo)*smoothstep(1.02,.92,u)*step(.95,r.z);
     diffuseColor.rgb=mix(diffuseColor.rgb,${v3(lip)}*(.85+.3*n1(r.x*150.))*mix(1.,.80,smoothstep(6.24,6.262,r.y)),lipm*.70);diffuseColor.rgb*=1.-.55*exp(-pow((r.y-6.25-.012*u*u)/.0075,2.))*smoothstep(1.06,.8,u)*step(1.2,r.z);
     float ch=exp(-(pow((ax-.42)/.2,2.)+pow((r.y-6.5)/.16,2.)))*step(.6,r.z);diffuseColor.rgb*=mix(vec3(1.),vec3(1.1,.80,.76),ch*.75);
     // тень под линией волос
     float hf=hairF(r); diffuseColor.rgb=mix(diffuseColor.rgb,${v3(new THREE.Color(0x2c1e16))},.9*smoothstep(-.05,.03,hf-.03*n1(r.x*170.)));diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.64,.60),smoothstep(-.20,.02,hf)*step(.2,r.z));`,
    rough: `roughnessFactor+= .1*(n3(r*40.)-.5)-lipm*.14;`,
    height: `H=.0006*n3(r*75.);`,
  }));
  // форма
  add(geom(trim(smooth(smooth(unpack(M.cloth))))), patch(phys({ color: COLORS.cloth, roughness: .74, sheen: .22, sheenRoughness: .45, sheenColor: 0xb07a60, side: THREE.DoubleSide }), {
    cut: CLOTH_CUT,
    color: `float seam=smoothstep(.012,.0,abs(lf-.62+.16*smoothstep(.9,.0,abs(r.x))))*step(0.,lf);
      float bandz=step(0.,lf)*step(lf,.46)+step(0.,bf)*step(r.y,3.2);
      float rib=sin((r.x+r.z*.6)*150.);float piping=smoothstep(.05,.042,gd)*(1.-step(r.y,-5.));diffuseColor.rgb*=1.-.5*min(seam,1.);diffuseColor.rgb*=1.+.12*bandz;diffuseColor.rgb=mix(diffuseColor.rgb,${v3(new THREE.Color(COLORS.trim))},piping);`,
    rough: `roughnessFactor+=.12*bandz;`,
    height: `H=.0012*n3(r*vec3(120.,60.,120.))-.005*min(seam,1.)+.010*piping;`,
  })).customDepthMaterial = depth(CLOTH_CUT);
  // волосы: облегающая шапка с прядями к узлу коса
  const cap = smooth(unpack(M.head)), cg = geom(cap), p = cg.attributes.position, nrm = cg.attributes.normal, rs = cg.attributes.rest;
  const st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let i = 0; i < p.count; i++) {
    const x = rs.getX(i), y = rs.getY(i), z = rs.getZ(i);
    const yh = 5.95 + .45 * st(-.25, .2, z) + .2 * st(.2, .6, z), arch = z > .3 ? (Math.sqrt((x / .57) ** 2 + Math.max(0, (y - 6.5) / .95) ** 2.6) - 1) * .55 : 9;
    const f = Math.min(y - yh, (Math.hypot((z - .41) / .21, (y - 6.66) / .3) - 1) * .2, arch), t = .004 + .03 * st(0, .3, f);
    p.setXYZ(i, p.getX(i) + nrm.getX(i) * t, p.getY(i) + nrm.getY(i) * t, p.getZ(i) + nrm.getZ(i) * t);
  }
  cg.computeVertexNormals();
  const hairM = o => phys({ color: COLORS.hair, roughness: .8, specularIntensity: .15, ...o });
  const capMesh = add(cg, patch(hairM({ color: 0x241a14, alphaTest: .5, alphaToCoverage: true }), {
    cut: `float an=r.z*1.5+.25*abs(r.x);float hf=hairF(r);float fine=n1(an*40.);float hl=n1(r.x*170.);diffuseColor.a=smoothstep(.0,.07,hf-.05*hl);`,
    color: `float s1=n1(an*30.+2.*n1(r.z*2.)),s2=n1(an*84.);diffuseColor.rgb*=(.6+.5*s1+.35*s2)*1.1;`,
    rough: `roughnessFactor=.85;`,
  }));
  G.userData.cap = capMesh; capMesh.customDepthMaterial = depth(`if(hairF(r)<.03)discard;`);
  // Причёска: вокруг каждой направляющей собран локон из нескольких лент, шейдер делит ленту на тонкие волоски.
  // У корней прядь гладкая, с уровня глаз завивается. Поверх идёт пух из одиночных волосков.
  const lk = M.locks, lp = new Int16Array(bytes(lk.p).buffer), small = innerWidth < 700, SEG = small ? 40 : 56, COPY = small ? 4 : 6, FUZZ = small ? 220 : 380;
  const LP = [], LN = [], LR = [], LA = [], LT = [], LI = [], W3 = () => new THREE.Vector3();
  const v1 = W3(), t1 = W3(), R1 = W3(), O1 = W3(), S1 = W3(), H1 = W3(), N1 = W3();
  const curves = Array.from({ length: lk.m }, (_, k) => new THREE.CatmullRomCurve3(Array.from({ length: lk.n }, (_, i) => new THREE.Vector3().fromArray(lp, (k * lk.n + i) * 3).multiplyScalar(1 / 3200))));
  const front = lk.t.map((t, i) => t < 6 ? i : -1).filter(i => i >= 0);
  for (let k0 = 0; k0 < lk.m * COPY + FUZZ; k0++) {
    const fuzz = k0 >= lk.m * COPY, tw = fuzz ? 0 : k0 % COPY;
    const h = x => { const q = Math.sin((k0 + 1) * x) * 43758.5453; return q - Math.floor(q); };
    const wisp = fuzz && k0 % 5 === 0, k = fuzz ? (wisp ? front[Math.floor(h(5.1) * front.length)] : Math.floor(h(5.1) * lk.m)) : Math.floor(k0 / COPY);   // каждый пятый волосок пуха выбивается у лица
    const g = x => { const q = Math.sin((k + 1) * x) * 43758.5453; return q - Math.floor(q); };
    const lay = lk.v[k] / 100, t = lk.t[k] / 100, face = Math.exp(-((t / .13) ** 2)), c = curves[k], seg = fuzz ? 48 : SEG;
    const u0 = .27 + .19 * g(7.7), side = c.points[8].x > 0 ? 1 : -1, turns = 3.4 + 1.7 * g(78.2) + (h(6.6) - .5) * (fuzz ? 3 : 1.1), dir = (g(3.7) > .14 ? 1 : -1) * side, ph = t * 10 + lay * 1.6 + (g(12.9) - .5) * 1.9 + (h(4.4) - .5) * (fuzz ? 5 : 1.5);
    const amp = (.045 + .075 * g(9.1) ** 1.3) * (fuzz ? 1.5 : .7 + .6 * h(8.8)), wid = fuzz ? .0042 : ((small ? .031 : .027) + .022 * h(5.3)) * (tw ? 1 : 1.25);
    const ox = wisp ? (c.points[8].x > 0 ? 1 : -1) * (.03 + .06 * h(8.1)) : fuzz ? 0 : (h(2.3) - .5) * .11, oy = fuzz ? .02 + .10 * h(3.1) ** 2 : (h(9.7) - .35) * .035, us = fuzz ? h(1.9) * .5 : 0, ue = fuzz ? Math.min(1, us + .25 + .5 * h(2.7)) : 1 - .10 * h(6.1);
    const at = w0 => fuzz ? us + (ue - us) * w0 : (w0 < .2 ? w0 / .2 * u0 : u0 + (w0 - .2) / .8 * (ue - u0));   // на завиток больше точек
    const Q = [], RR = [], OO = [];
    for (let i = 0; i <= seg; i++) {
      const w0 = i / seg, u = at(w0); c.getPoint(u, v1); c.getTangent(u, t1);
      O1.set(v1.x, v1.y > 6.7 ? (v1.y - 6.7) * .9 : 0, v1.z - .42); O1.addScaledVector(t1, -O1.dot(t1)).normalize(); S1.crossVectors(O1, t1);
      const q = Math.max(0, (u - u0) / (1 - u0)), an = ph + dir * turns * 6.283 * q ** 1.15, w = amp * Math.min(1, q * 3.2) * (1 + .25 * q);
      R1.copy(S1).multiplyScalar(Math.cos(an) * 1.1).addScaledVector(O1, Math.sin(an) * .38);   // волна, сплюснутая к голове
      const sp = 1 - .45 * Math.min(1, q * 2), lift = fuzz ? oy * Math.sin(Math.PI * Math.min(1, w0 * 1.3 + .1)) + .014 * Math.sin(u * 23 + ph) * w0 : oy;
      v1.addScaledVector(R1, w).addScaledVector(S1, ox * sp * (1 - (wisp ? 0 : .75) * face) + .010 * Math.sin(u * 17 + ph)).addScaledVector(O1, lift + .035 * face * (tw / COPY) * (1 - q));
      Q.push(v1.clone()); RR.push(R1.clone().multiplyScalar(Math.min(1, q * 3))); OO.push(O1.clone());
    }
    const base = LP.length / 3;
    for (let i = 0; i <= seg; i++) {
      const w0 = i / seg, u = at(w0); H1.subVectors(Q[Math.min(seg, i + 1)], Q[Math.max(0, i - 1)]).normalize();
      N1.copy(OO[i]).addScaledVector(RR[i], .42); N1.addScaledVector(H1, -N1.dot(H1)).normalize(); S1.crossVectors(N1, H1).normalize();
      const wd = wid * (fuzz ? 1 : (1 + .35 * (1 - Math.min(1, u * 3))) * Math.min(1, .45 + u * 14) * (1 - .85 * Math.max(0, (w0 - .78) / .22) ** 1.4));
      const deep = Math.min(1, u * 3), tipl = Math.max(0, (u - .72) / .28), ao = fuzz ? .85 : 1 - deep * (.55 * (1 - lay) ** 1.2) * (1 - .6 * tipl) - .30 * deep * (1 - RR[i].dot(OO[i])) * (1 - .4 * tipl);
      for (const e of [-1, 1]) {
        const p = Q[i]; LP.push(p.x + S1.x * wd * e, p.y + S1.y * wd * e, p.z + S1.z * wd * e); LN.push(N1.x, N1.y, N1.z);
        LR.push(fuzz ? -1 - k0 : k0, (e + 1) / 2, u); LA.push(Math.max(.1, ao), wd); LT.push(H1.x, H1.y, H1.z);
      }
      if (i < seg) { const q = base + i * 2; LI.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
  }
  const lgeo = new THREE.BufferGeometry(), f32 = (a, n) => new THREE.Float32BufferAttribute(a, n);
  lgeo.setAttribute('position', f32(LP, 3)); lgeo.setAttribute('normal', f32(LN, 3)); lgeo.setAttribute('rest', f32(LR, 3)); lgeo.setAttribute('aux', f32(LA, 2)); lgeo.setAttribute('tang', f32(LT, 3)); lgeo.setIndex(LI);
  G.userData.hair = add(lgeo, patch(new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, alphaTest: .5, alphaToCoverage: true }), { hair: true,
    color: `float kd=h1(r.x),kc=h1(r.x+77.);float px=fwidth(r.y);float vv=r.y+.10*sin(r.z*11.+kd*6.);
      float fq=clamp(1.5-px*9.,0.,1.),gq=clamp(1.4-px*3.,0.,1.);
      float fine=mix(.5,n1(vv*13.+kd*91.+.6*n1(r.z*20.+kd*9.)),fq),wide=mix(.5,n1(vv*5.+kd*37.),gq);
      float cen=1.-abs(r.y*2.-1.),tip=smoothstep(.8,1.,r.z);
      diffuseColor.a=r.x<0.?1.:mix(1.,smoothstep(0.,.5,cen*2.1+(fine-.45)*(1.2+.8*tip)-.25*tip-smoothstep(.045,0.,r.z)*(.3+2.6*n1(r.y*19.+kd*53.))),gq);
      vec3 hr=mix(${v3(new THREE.Color(0x241a14))},${v3(new THREE.Color(0x3b291d))},smoothstep(.08,.5,r.z+.12*kc));hr=mix(hr,${v3(new THREE.Color(0x6b4c37))},smoothstep(.45,1.,r.z+.2*kc-.1)*.75);
      hr=mix(hr,vec3(dot(hr,vec3(.35,.45,.2))),.14);diffuseColor.rgb=hr*(.86+.28*kd)*(.55+.55*fine+.35*wide)*(.12+1.15*vAux.x*vAux.x);`,
    spec: `{totalEmissiveRadiance+=diffuseColor.rgb*(.42+.22*normal.y);vec3 L=normalize(vec3(-.45,.75,.6)),V=normalize(vViewPosition),T=normalize(vTan+normal*(.28*(fine-.5)));float td=dot(T,normalize(L+V)),s0=sqrt(max(0.,1.-td*td));
      totalEmissiveRadiance+=vec3(1.,.72,.5)*(pow(s0,60.)*.15+pow(s0,14.)*.035)*(.25+1.5*fine*fine)*vAux.x*vAux.x*smoothstep(-.1,.8,dot(normal,L));}` }));
  // глаза
  G.userData.eyes = [];
  for (const [x, y, z, r, zf] of M.eyes) {
    const g = new THREE.SphereGeometry(r * .985, 64, 48); g.rotateX(Math.PI / 2);
    const m = phys({ color: 0xffffff, roughness: .16, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: .55 });
    const q = g.attributes.position; g.setAttribute('rest', new THREE.BufferAttribute(new Float32Array(q.array), 3)); g.setAttribute('aux', new THREE.BufferAttribute(new Float32Array(q.count * 2).fill(1), 2));
    patch(m, { color: `float R=length(r.xy)/${(r).toFixed(4)};float an=atan(r.y,r.x);
      vec3 w=mix(vec3(.72,.66,.62),vec3(.42,.25,.2),smoothstep(.6,1.,R));
      vec3 ir=mix(${v3(new THREE.Color(COLORS.iris[0]))}*2.2,${v3(new THREE.Color(COLORS.iris[1]))}*2.,smoothstep(.2,.45,R))*(.6+.8*n1(an*22.)*n1(an*9.+4.)+.25);
      ir=mix(ir,vec3(.015),smoothstep(.4,.475,R));
      vec3 c=mix(ir,w,smoothstep(.455,.5,R));c=mix(vec3(.004),c,smoothstep(.185,.215,R));
      c*=mix(.28,1.,smoothstep(.62,.12,r.y/${r.toFixed(4)}));c+=vec3(1.,.86,.76)*2.2*smoothstep(.1,.05,length(r.xy/${r.toFixed(4)}-vec2(-.17,.2)));diffuseColor.rgb=c;` });
    const e = add(g, m, false); e.position.set(x, y, zf - r); G.userData.eyes.push(e);
  }
  // ресницы
  const lg = geom(unpack(M.lash)); add(lg, patch(phys({ color: 0x2a1710, roughness: .9, side: THREE.DoubleSide }), {
    cut: `vec2 q=vec2(abs(r.x)-.286,r.y-6.836);float up=step(0.,q.y);float a=atan(q.y,q.x);
      float len=clamp((length(q*vec2(.62,1.))-.075)/.075,0.,1.);
      if(n1(a*mix(34.,26.,up)+len*2.*sign(q.x))<mix(1.2,.2+1.0*len,up)||len>1.-.75*uBlink)discard;` }), false);
  return G;
}

const hs = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
// парящий инвентарь
function gear() {
  const m = (color, o = {}) => phys({ color, roughness: .42, clearcoat: .5, clearcoatRoughness: .3, ...o });
  const dark = m(0x2b1a14), cream = m(0xf1e4d3), lime = m(0xb9ea74), steel = phys({ color: 0xdfe3da, metalness: 1, roughness: .24 }), rubber = m(0x3f251c, { roughness: .6, clearcoat: .15 });
  const lathe = (pts, mat, ten = .08) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', ten); return new THREE.Mesh(new THREE.LatheGeometry(c.getPoints(90).map(v => new THREE.Vector2(Math.max(0, v.x), v.y)), 72), mat); };
  const G = (...a) => { const g = new THREE.Group(); a.forEach(x => { x.castShadow = false; g.add(x); }); return g; };
  const at = (o, x, y, rz = 0) => { o.position.set(x, y, 0); o.rotation.z = rz; return o; };
  const head = mat => lathe([[0, -.27], [.36, -.27], [.4, -.31], [.52, -.31], [.58, -.24], [.58, .24], [.52, .31], [.4, .31], [.36, .27], [0, .27]], mat);
  const bell = (a, ring) => {
    const g = G(at(head(a), -.74, 0, Math.PI / 2), at(head(a), .74, 0, Math.PI / 2), at(lathe([[0, -.5], [.1, -.5], [.12, -.3], [.15, 0], [.12, .3], [.1, .5], [0, .5]], steel), 0, 0, Math.PI / 2));
    for (const x of [-1.056, 1.056]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.45, .018, 12, 72), ring); t.position.x = x; t.rotation.y = Math.PI / 2; g.add(t); }
    return g;
  };
  const kettle = mat => G(at(lathe([[0, -.62], [.42, -.62], [.62, -.4], [.72, -.05], [.62, .34], [.36, .56], [0, .6]], mat, .5), 0, 0),
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-.34, .42], [-.44, .78], [-.3, 1.06], [0, 1.12], [.3, 1.06], [.44, .78], [.34, .42]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 60, .1, 18), mat));
  const plate = (mat, hub) => G(lathe([[.12, -.09], [.3, -.12], [.38, -.05], [.68, -.05], [.76, -.13], [.94, -.13], [.96, 0], [.94, .13], [.76, .13], [.68, .05], [.38, .05], [.3, .12], [.12, .09], [.12, -.09]], mat), lathe([[.11, -.13], [.2, -.13], [.2, .13], [.11, .13], [.11, -.13]], hub));
const ball = (mat, line) => { const g = G(new THREE.Mesh(new THREE.SphereGeometry(.8, 64, 48), mat)); for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.797, .016, 10, 120), line); t.rotation.set(x, y, 0); g.add(t); } return g; };
  // персик: привет от @YuliaPeachBot
  const peach = () => {
    const g = new THREE.SphereGeometry(.78, 96, 72), p = g.attributes.position, col = [], a = new THREE.Color(0xffb27a), b = new THREE.Color(0xf0604d), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = Math.atan2(x, z), q = Math.min(1, Math.hypot(x, z) / .78), crease = Math.exp(-((f / .2) ** 2)) * q ** .7;
      const k = 1 - .17 * crease - .2 * Math.exp(-(((.78 - y) / .13) ** 2)) + .07 * Math.max(0, -y / .78) ** 3; p.setXYZ(i, x * k * 1.06, y * k * .96, z * k);
      c.copy(a).lerp(b, Math.min(1, Math.max(0, .5 + x * .75 + y * .25 + .25 * crease))); col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const leaf = new THREE.SphereGeometry(.42, 40, 20), l = leaf.attributes.position; for (let i = 0; i < l.count; i++) { const x = l.getX(i), z = l.getZ(i); l.setXYZ(i, x, l.getY(i) * .06 - x * x * .9 + Math.abs(z) * .25, z * .42 * (1 - .5 * Math.abs(x) / .42)); } leaf.computeVertexNormals();
    const lf = new THREE.Mesh(leaf, m(0x8fc552, { roughness: .5 })); lf.position.set(.3, .78, 0); lf.rotation.set(.2, .5, .25);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(.035, .05, .3, 14), dark); st.position.y = .72; st.rotation.z = -.15;
    return G(new THREE.Mesh(g, phys({ vertexColors: true, roughness: .62, sheen: 1, sheenRoughness: .4, sheenColor: 0xffc9a0 })), lf, st);
  };
  // fx, fy: место в кадре; s: размер; d: глубина; v: скорость; m: место на телефоне
  return [
    { o: bell(rubber, lime), fx: .43, fy: .06, s: .11, d: -1.2, v: .9, r: [.5, .4, .5], m: .37 },
    { o: peach(), fx: -.36, fy: .05, s: .095, d: -.7, v: 1.05, r: [.25, .5, -.2], m: -.36 },
    { o: ball(lime, dark), fx: -.09, fy: .16, s: .045, d: -1.5, v: .6, r: [1, .3, 0], m: -.33 },
    { o: plate(dark, steel), fx: .45, fy: .37, s: .075, d: -1.4, v: 1.1, r: [1.1, .2, .5], m: .39 },
    { o: kettle(cream), fx: .32, fy: .75, s: .06, d: -1, v: 1.5, r: [.1, .9, -.2], m: .34 },
    { o: bell(cream, dark), fx: -.33, fy: -.72, s: .07, d: -1.7, v: .8, r: [-.3, .7, -.6], m: -.36 },
    { o: peach(), fx: .40, fy: .62, s: .045, d: -1.6, v: .5, r: [-.2, 2.2, .3], m: .36 },
    { o: ball(cream, rubber), fx: -.44, fy: .50, s: .035, d: -1.8, v: .7, r: [.4, 1.3, 0], m: -.42 },
  ];
}
// туман: два экранных слоя, за фигурой и перед ней
function mist(front) {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N);
  const h = (i, j, m, s) => hs(((i % m) + m) % m, ((j % m) + m) % m, s), f = t => t * t * (3 - 2 * t);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let v = 0, a = .55; for (let o = 0, m = 4; o < 4; o++, m *= 2, a *= .5) { const u = i / N * m, w = j / N * m, I = Math.floor(u), K = Math.floor(w), p = f(u - I), q = f(w - K); v += a * ((h(I, K, m, o) * (1 - p) + h(I + 1, K, m, o) * p) * (1 - q) + (h(I, K + 1, m, o) * (1 - p) + h(I + 1, K + 1, m, o) * p) * q); }
    const k = (j * N + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = Math.min(255, v * 255); im.data[k + 3] = 255;
  }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.ShaderMaterial({
    transparent: !!front, depthTest: false, depthWrite: false, uniforms: { t: { value: t }, a: { value: 0 }, b: { value: 0 }, dy: { value: 0 }, cx: { value: .5 }, x: { value: 0 }, s: { value: 0 }, ar: { value: 1 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D t;uniform float a,b,x,s,ar,dy,cx;
      void main(){vec2 u=vec2(v.x*ar,v.y);float n=texture2D(t,u*.42+vec2(x*.5+s*.010,-x*.2)).r*.6+texture2D(t,u*.9+vec2(x*.9-s*.016,.3)).r*.4;
      float low=${front ? 'smoothstep(.24,-.08,v.y)*.42' : '.55'};float d=clamp(smoothstep(.28,.72,n)*(a*low+b*1.6)+b*b*.75,0.,1.);
      ${front ? 'gl_FragColor=vec4(.76,.785,.75,d);' : `
      vec3 night=mix(vec3(.063,.122,.075),vec3(.115,.205,.13),exp(-dot(vec2((v.x-cx)*ar*1.1,v.y-.52),vec2((v.x-cx)*ar*1.1,v.y-.52))*5.));
      vec3 sky=mix(vec3(.875,.89,.86),vec3(.70,.735,.69),smoothstep(0.,1.,v.y));sky+=.07*exp(-dot(vec2((v.x-cx)*ar,v.y-.5),vec2((v.x-cx)*ar,v.y-.5))*4.);
      float dn=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
      gl_FragColor=vec4(mix(mix(night,sky,dy),vec3(.86,.878,.845),d*.75)+dn*.012,1.);`}}` });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.renderOrder = front ? 10 : -10; return o;
}

// Зал: светящиеся арки, ниши в стенах, стойка с гантелями и персиковый круг в конце. Вечером горит свет, днём светло.
const HU = { dy: { value: 0 }, cx: { value: .5 }, ar: { value: 1 }, res: { value: new THREE.Vector2(1, 1) }, tm: { value: 0 }, nf: { value: 17 }, eye: { value: new THREE.Vector3() } };
const HG = `uniform float dy,cx,ar,tm,nf;uniform vec2 res;uniform vec3 eye;varying vec3 wp;
vec3 BG(){vec2 v=gl_FragCoord.xy/res;vec2 q=vec2((v.x-cx)*ar,v.y-.5);
 vec3 night=mix(vec3(.050,.100,.062),vec3(.098,.178,.112),exp(-dot(q,q)*3.));
 vec3 sky=mix(vec3(.845,.87,.82),vec3(.755,.79,.73),smoothstep(0.,1.,v.y))+.05*exp(-dot(q,q)*4.);
 return mix(night,sky,dy);}
float dither(){return (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;}
float far(){float d=distance(wp,cameraPosition);return 1.-exp(-max(0.,d-46.)/mix(120.,95.,dy));}`;
const HV = 'varying vec3 wp;varying vec3 lp;varying vec3 ln;';
const hallMat = (fs, o = {}, head = '', vs = '') => new THREE.ShaderMaterial({
  uniforms: HU, vertexShader: `${HV}${head}void main(){vec4 q=vec4(position,1.);ln=normal;
#ifdef USE_INSTANCING
q=instanceMatrix*q;ln=mat3(instanceMatrix)*normal;
#endif
lp=q.xyz;${vs}vec4 w=modelMatrix*q;wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: HG + HV.replace('varying vec3 wp;', '') + head.replace(/attribute[^;]*;/g, '') + `void main(){${fs}}`, ...o });
function hall() {
  const G = new THREE.Group(), add = (g, m, ro) => { const o = new THREE.Mesh(g, m); o.renderOrder = ro; o.frustumCulled = false; G.add(o); return o; };
  const Hw = 46, Hc = 30, Hl = 170, STEP = 24;
  // стены и потолок
  const shell = new THREE.BoxGeometry(Hw * 2, Hc - FLOOR, Hl * 2); shell.translate(0, (Hc + FLOOR) / 2, 0);
  add(shell, hallMat(`vec3 n=abs(ln);if(n.y>.5&&ln.y<0.)discard;
    float h=(lp.y-(${FLOOR.toFixed(2)}))/38.4;vec3 day=vec3(.775,.81,.745),nig=vec3(.060,.118,.074);float glow=0.;vec3 add=vec3(0.);
    if(n.x>.5){ // боковые стены: ряд арочных ниш
      float z=mod(lp.z,${STEP}.)-${STEP / 2}.;vec2 q=vec2(abs(z),lp.y-9.);float R=8.2;float d=q.y>0.?length(q)-R:max(q.x-R,-(lp.y+2.6));
      float in_=smoothstep(.12,-.12,d),e=exp(-abs(d)*1.5),e2=exp(-abs(d)*.32);
      vec3 sky=mix(vec3(.845,.872,.81),vec3(.915,.93,.885),smoothstep(-2.,17.,lp.y));vec3 nw=mix(vec3(.075,.150,.094),vec3(.15,.27,.17),smoothstep(17.,-3.,lp.y));
      day=mix(day*(.93+.07*h),sky,in_);nig=mix(nig*(.75+.6*h),nw,in_);
      add=vec3(.62,.80,.40)*(e*.55+e2*.16)*(1.-dy)+vec3(1.)*e*.30*dy;
      float fl=.5+.5*cos(lp.z*3.1416/.75),px=fwidth(lp.z);day-=.028*fl*(1.-in_)*smoothstep(.5,.1,px);nig-=.012*fl*(1.-in_)*smoothstep(.5,.1,px);
    }else if(n.z>.5){ // торец: персиковый круг
      float d=length(vec2(lp.x,lp.y-9.))-15.;float in_=smoothstep(.25,-.25,d);float g=smoothstep(26.,-8.,lp.y);
      vec3 pe=mix(vec3(.985,.80,.66),vec3(.945,.50,.37),g);
      day=mix(day,mix(vec3(.99,.88,.79),vec3(.965,.72,.58),g),in_);nig=mix(nig,pe,in_);
      add=vec3(.95,.52,.34)*exp(-max(d,0.)*.17)*(1.-in_)*mix(.34,.16,dy);
    }else{ // потолок: световые линии вдоль зала
      float x=abs(abs(lp.x)-27.);add=vec3(.70,.86,.50)*(exp(-x*2.2)*1.1+exp(-x*.35)*.18)*(1.-dy)+exp(-x*1.6)*.14*dy;day=vec3(.80,.832,.775);nig*=.8;}
    if(n.z<.5)add+=vec3(.95,.52,.34)*exp(-(170.-abs(lp.z))*.045-abs(lp.y-9.)*.05)*mix(.13,.06,dy);
    vec3 c=mix(nig,day,dy)+add;c*=mix(1.,.90+.10*smoothstep(0.,.35,h),dy);
    float f=far();if(n.z>.5)f=mix(f,f*.35,smoothstep(26.,0.,length(vec2(lp.x,lp.y-9.))-14.));gl_FragColor=vec4(mix(c,BG(),f)+dither(),1.);`, { side: THREE.BackSide }), -8);
  // арки: сердцевина светится, вокруг мягкий ореол; ниже пола лежит их отражение
  const pts = [], yc = 10.4, R = 15.4; for (let y = FLOOR; y < yc - .01; y += (yc - FLOOR) / 6) pts.push([-R, y, -1, 0]); for (let i = 0; i <= 40; i++) { const a = Math.PI - i / 40 * Math.PI; pts.push([Math.cos(a) * R, yc + Math.sin(a) * R, Math.cos(a), Math.sin(a)]); } for (let i = 5; i >= 0; i--) pts.push([R, FLOOR + (yc - FLOOR) / 6 * i, 1, 0]);
  const build = mir => {
    const P = [], N = [], U2 = [], I = [];
    for (const s of [-1, 1]) for (let k = 5; k >= 0; k--) {
      const z = s * (30 + STEP * k);
      for (const flat of mir ? [1] : [0, 1]) { const b = P.length / 3; // 0: обод в глубину, 1: лицевая лента
        pts.forEach(([x, y, nx, ny], i) => { for (const e of [-1, 1]) {
          const w = flat ? 5.2 * e : 0; P.push(x + nx * w, mir ? 2 * FLOOR - Math.max(FLOOR, y + ny * w) : Math.max(FLOOR, y + ny * w), z + (flat ? 0 : 1.1 * e)); N.push(nx, ny, flat); U2.push(e, k);
          if (e > 0 && i) { const q = b + i * 2; I.push(q - 2, q - 1, q, q - 1, q + 1, q); } } }); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uu', new THREE.Float32BufferAttribute(U2, 2)); g.setIndex(I); return g;
  };
  const arch = mir => hallMat(`float a=abs(vu.x);float nr=smoothstep(nf*.42,nf,distance(wp,cameraPosition)),f=far();vec3 lime=vec3(.80,.97,.60);vec3 c;float al;
    if(ln.z<.5){c=mix(vec3(.12,.21,.13),vec3(.955,.965,.935),dy);al=nr*(1.-f*.9);c=mix(c,lime*.9+.1,(1.-dy)*.55)*al;}
    else{float px=fwidth(vu.x);float core=smoothstep(.055+px,.055-px,a),rim=smoothstep(.16+px,.16-px,a);float halo=exp(-a*7.)*.55+exp(-a*2.8)*.20*smoothstep(1.,.55,a);
      al=rim*nr*(1.-f*.85);c=mix(mix(vec3(.085,.16,.10),vec3(.885,.91,.855),dy),mix(vec3(.96,1.,.88),vec3(1.),dy),core)*al;
      c+=mix(lime*halo,vec3(1.)*halo*.16,dy)*(1.-rim*.7)*nr*(1.-f*.8);}
    ${mir ? `float k=exp(-(${FLOOR.toFixed(2)}-lp.y)*.085)*.55;c*=k;al*=k;` : ''}gl_FragColor=vec4(c,al);`,
    { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, 'attribute vec2 uu;varying vec2 vu;', 'vu=uu;');
  add(build(true), arch(true), -5);
  // пол: глянцевый, под ногами мягкая тень
  const fl = new THREE.PlaneGeometry(Hw * 2, Hl * 2); fl.rotateX(-Math.PI / 2); fl.translate(0, FLOOR, 0);
  add(fl, hallMat(`float d=length(lp.xz),f=far();vec3 V=normalize(wp-cameraPosition);float fr=pow(1.-abs(V.y),4.);
    float px=fwidth(lp.x)+fwidth(lp.z);float run=smoothstep(.12+px,.12-px,abs(abs(lp.x)-9.5));float j=smoothstep(.07+px,.07-px,abs(mod(lp.z,6.)-3.))*step(abs(lp.x),9.5)*smoothstep(1.2,.3,px);
    vec3 day=vec3(.745,.785,.715)-.03*j+.11*run,nig=vec3(.043,.085,.054)+.02*j+vec3(.30,.42,.20)*run*.55;vec3 c=mix(nig,day,dy);
    vec3 R=reflect(V,vec3(0.,1.,0.));float t=(9.-lp.y)/max(R.y,.02);
    c+=mix(vec3(.13,.17,.09),vec3(.10),dy)*fr;c*=1.-.62*exp(-pow(d/6.4,2.))*mix(1.,.55,dy);
    gl_FragColor=vec4(mix(c,BG(),f)+dither(),mix(.80,1.,f)*mix(1.,.93,fr));`, { transparent: true, depthWrite: true }), -4);
  add(build(false), arch(false), -3);
  // подиум со светящимся кантом
  const pod = new THREE.CylinderGeometry(8.2, 8.2, .5, 96); pod.translate(0, FLOOR - .02, 0);
  add(pod, hallMat(`float d=length(lp.xz);float top=step(.5,ln.y);vec3 c=mix(mix(vec3(.10,.185,.12),vec3(.93,.945,.90),dy),mix(vec3(.80,.97,.60),vec3(.79,.93,.62),dy),max(1.-top,smoothstep(7.7,7.85,d)));
    c*=1.-top*(.58*exp(-pow(length(lp.xz-vec2(0.,.3))/3.2,2.)));gl_FragColor=vec4(mix(c,BG(),far())+dither(),1.);`), -2);
  // стойка с гантелями вдоль стены
  const cyl = (r, l, x, seg) => { const g = new THREE.CylinderGeometry(r, r, l, seg); g.rotateZ(Math.PI / 2); g.translate(x, 0, 0); return g.toNonIndexed(); };
  const parts = [cyl(.95, 1.05, -1.25, 16), cyl(.95, 1.05, 1.25, 16), cyl(.26, 1.6, 0, 8)], dg = new THREE.BufferGeometry();
  for (const a of ['position', 'normal']) dg.setAttribute(a, new THREE.Float32BufferAttribute(parts.flatMap(p => [...p.attributes[a].array]), 3));
  const solid = `vec3 L=normalize(vec3(-.4,.8,.25));float sh=.62+.38*max(0.,dot(normalize(ln),L))+.10*ln.y;`;
  const rows = [-6.4, -3.7, -1.0], cnt = 44, bells = new THREE.InstancedMesh(dg, hallMat(`${solid}vec3 c=mix(vc*.42,vc,dy)*sh+(1.-dy)*vec3(.05,.08,.03)*max(0.,ln.y);gl_FragColor=vec4(mix(c,BG(),far())+dither(),1.);`, {}, 'attribute vec3 ic;varying vec3 vc;', 'vc=ic;'), rows.length * cnt * 2);
  const M4 = new THREE.Matrix4(), ic = [], tint = [[.79, .94, .60], [.95, .92, .85], [.30, .185, .14]]; let n = 0;
  for (const sx of [1, -1]) rows.forEach((y, r) => { for (let i = 0; i < cnt; i++) { M4.makeTranslation(sx * (40.4 - r * -.9), y, (i - (cnt - 1) / 2) * 2.5); bells.setMatrixAt(n++, M4); ic.push(...tint[(r + (i % 11 === 7 ? 1 : 0)) % 3]); } });
  dg.setAttribute('ic', new THREE.InstancedBufferAttribute(new Float32Array(ic), 3)); bells.frustumCulled = false; bells.renderOrder = -7; G.add(bells);
  const shelf = new THREE.InstancedMesh(new THREE.BoxGeometry(3.6, .28, cnt * 2.5 + 2), hallMat(`${solid}vec3 c=mix(vec3(.09,.16,.10),vec3(.93,.94,.90),dy)*sh;gl_FragColor=vec4(mix(c,BG(),far())+dither(),1.);`), 6);
  [1, -1].forEach((sx, k) => rows.forEach((y, r) => { M4.makeTranslation(sx * (40.4 + r * .9), y - 1.1, 0); shelf.setMatrixAt(k * 3 + r, M4); })); shelf.frustumCulled = false; shelf.renderOrder = -7; G.add(shelf);
  return G;
}
// огромные слова в пространстве за фигурой
function words(at, G) {
  return WORDS.map(w => {
    const c = document.createElement('canvas'), x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); c.width = 2048; c.height = 512; tex.anisotropy = 8;
    const [A, B] = w.t.split('|'), box = t => { const m = x.measureText(t); return { l: m.actualBoundingBoxLeft, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent }; };
    w.draw = gap => { // буквы занимают холст целиком, между половинами остаётся просвет
      w.gap = gap; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 2048, 512); x.font = '800 400px Unbounded, Arial'; x.fillStyle = '#fff';
      const p = box(A), q = box(B), a = Math.max(p.a, q.a), d = Math.max(p.d, q.d), half = 1016 * (1 - gap), sx = half / p.w, s2 = half / q.w, sy = 496 / (a + d), x2 = 1024 + 1016 * gap;
      x.setTransform(sx, 0, 0, sy, 8 + p.l * sx, 8 + a * sy); x.fillText(A, 0, 0); x.setTransform(s2, 0, 0, sy, x2 + q.l * s2, 8 + a * sy); x.fillText(B, 0, 0);
      w.asp = (p.w + q.w) / (a + d); tex.needsUpdate = true; };
    w.draw(w.m.gap); document.fonts?.load('800 400px Unbounded', w.t).then(() => { w.draw(w.gap); w.fit?.(); }, () => {});
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: tex }, o: { value: 0 }, c: { value: new THREE.Color() }, k: { value: 0 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform float o,k;uniform vec3 c;void main(){float a=texture2D(t,v).a;float s=smoothstep(k*1.25-.25,k*1.25,1.-v.y);gl_FragColor=vec4(c,a*o*mix(.80,1.,v.y)*(k>0.?1.-s:1.));}' });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m), yaw = at(w.p).yaw * Math.PI / 180; o.renderOrder = -1; o.frustumCulled = false;
    o.rotation.y = -yaw; w.dir = [Math.sin(yaw), -Math.cos(yaw)]; const hub = new THREE.Group(); w.yaw = yaw; hub.add(o); G.add(hub); return { w, o, hub, u: m.uniforms };
  });
}

function studio(renderer) {
  const s = new THREE.Scene(), box = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(0x3a4038);
  box(0xffffff, 7, 6, 8, -8, 6, 5); box(0xe9ffd2, 4.5, 2.4, 12, 9, 1, -4); box(0xffffff, 4, 2.4, 12, -8, 1, -7); box(0x2c3a1e, 1, 20, 20, 0, -9, 0); box(0xf2f5ee, 1.6, 20, 20, 0, 10, 0);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .03).texture; g.dispose(); return t;
}

export function start(canvas, still) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: !!still, powerPreference: 'high-performance' });
  const gl = renderer.getContext();
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, .5, 420), body = figure(), room = hall();
  const items = gear(), fogB = mist(false), fogF = mist(true); items.forEach(i => scene.add(i.o)); scene.add(fogB, fogF);
  scene.add(body, room); scene.environment = studio(renderer); scene.environmentIntensity = .62;
  const key = new THREE.DirectionalLight(0xffeadb, 2.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0006; key.shadow.normalBias = .025; key.shadow.radius = 7;
  const rimR = new THREE.DirectionalLight(0xffd2a8, 3.2), rimL = new THREE.DirectionalLight(0xeaf6df, 2.8);
  for (const l of [key, rimR, rimL]) scene.add(l, l.target);
  const T = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const pos = KEYS.map(k => k.at), names = ['y', 'z', 'h', 'w', 'yaw', 'pitch', 'ox', 'oy', 'up', 'pt', 'pb', 'tp', 'bp', 'fov'];
  // монотонная кубическая интерполяция: камера не останавливается между ключами
  const curve = names.map(n => {
    const v = KEYS.map(k => n === 'h' || n === 'w' ? Math.log(k[n]) : k[n] || 0), d = [], m = [];
    for (let i = 0; i < v.length - 1; i++) d.push((v[i + 1] - v[i]) / (pos[i + 1] - pos[i]));
    for (let i = 0; i < v.length; i++) m.push(i === 0 || i === v.length - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    return { v, m };
  });
  const at = p => {
    let i = 0; while (i < pos.length - 2 && p > pos[i + 1]) i++;
    const H = pos[i + 1] - pos[i], t = Math.min(1, Math.max(0, (p - pos[i]) / H)), t2 = t * t, t3 = t2 * t, o = {};
    names.forEach((n, j) => { const { v, m } = curve[j]; const r = (2 * t3 - 3 * t2 + 1) * v[i] + (t3 - 2 * t2 + t) * H * m[i] + (-2 * t3 + 3 * t2) * v[i + 1] + (t3 - t2) * H * m[i + 1]; o[n] = n === 'h' || n === 'w' ? Math.exp(r) : r; }); o.p = p;
    return o;
  };
  let W = 1, H = 1; const type = words(at, room);
  // сколько фигуры видно в кадре: на телефоне она вписана в место между меню и текстом
  const view = k => {
    const portrait = W / H < 1 && k.pt !== undefined; let vh = Math.max(k.h, k.w / (W / H)), sh = k.oy;
    if (portrait) { const room = 1 - k.tp - k.bp; vh = (k.pt - k.pb) / room; sh = .5 - (k.tp + room / 2) - ((k.pt + k.pb) / 2 - k.y) / vh; }
    return { portrait: W / H < 1, vh, sh, dist: vh / 2 / Math.tan((k.fov || 22) * Math.PI / 360) };
  };
  function size(w, h, dpr) {
    W = w; H = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; HU.res.value.set(w * dpr, h * dpr);
    for (const { w: d, o } of type) (d.fit = () => { // размер и место слова считаются по его кадру, дальше оно живёт в пространстве
      const k = at(d.p), { portrait, vh, sh, dist } = view(k), f = portrait ? d.m : d.d, z = (dist + d.r) / dist, ww = f.w * vh * W / H * z; if (d.gap !== f.gap) d.draw(f.gap);
      const hh = Math.min(f.h * vh * z, ww * (1 - f.gap) / d.asp * 2.6), up = portrait ? sh : k.up || 0;
      o.scale.set(ww, hh, 1); o.position.set(d.dir[0] * d.r, k.y + (.5 - f.y - up) * vh * z, d.dir[1] * d.r);
    })();
  }
  const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // дыхание, моргание, взгляд в камеру и инерция волос
  let lastT = 0, lastYaw = null, sw = 0, sv = 0, nextBlink = 2.4;
  const eyes = body.userData.eyes, eyeY = eyes.map(e => e.position.y), gaze = { x: 0, y: 0 };
  function alive(k, time) {
    const dt = Math.min(.05, Math.max(0, time - lastT)); lastT = time; U.uTime.value = time;
    const br = Math.sin(time * 1.35) * .5 + .5; U.uBreath.value = time ? br : .4; eyes.forEach((e, i) => { e.position.y = eyeY[i] + .015 * U.uBreath.value; });
    if (time > nextBlink + .26) nextBlink = time + 2.2 + (Math.sin(time * 91.7) * .5 + .5) * 3.4;
    const b = (time - nextBlink) / .26; U.uBlink.value = k.blink ?? (b > 0 && b < 1 ? Math.sin(Math.PI * Math.min(1, b * 1.15)) ** .8 : 0);
    if (lastYaw === null) lastYaw = k.yaw; const vy = dt ? (k.yaw - lastYaw) / dt * Math.PI / 180 : 0; lastYaw = k.yaw;
    sv += ((vy * .16 - sw) * 60 - sv * 9) * dt; sw = Math.max(-.4, Math.min(.4, sw + sv * dt)); U.uSwing.value = dt ? sw : 0;
    const yaw = body.rotation.y, near = 1 - ss(.6, 1.15, Math.abs(yaw)), lim = (v, m) => Math.max(-m, Math.min(m, v));
    const gx = lim(-yaw, .5) * near, gy = 0, f = dt ? 1 - Math.exp(-dt * 9) : 1; gaze.x += (gx - gaze.x) * f; gaze.y += (gy - gaze.y) * f;
    for (const e of eyes) { e.rotation.set(-gaze.y, gaze.x, 0); }
  }
  function frame(k, mx = 0, my = 0, time = 0) {
    const p = k.p ?? 0, day = ss(.21, .30, p) * (1 - ss(.89, .96, p)), burst = 0;
    scene.environmentIntensity = .62 + .2 * day; key.intensity = 2.7 + .5 * day;
    const { portrait, vh, sh, dist } = view(k); if (cam.fov !== (k.fov || 22)) { cam.fov = k.fov || 22; }
    body.rotation.y = (k.yaw + mx * 5 + (time ? Math.sin(time * .42) * 1.1 : 0)) * Math.PI / 180;
    alive(k, time); const far = vh > 8;
    room.rotation.y = (k.yaw + mx * 3) * Math.PI / 180; room.visible = !k.solo;
    HU.dy.value = day; HU.nf.value = 17 + 34 * ss(.86, .97, p); HU.cx.value = portrait ? .5 : .5 + k.ox; HU.ar.value = W / H; HU.tm.value = time;
    for (const { w, o, hub, u } of type) { hub.rotation.y = (w.yaw - room.rotation.y) * (portrait ? .78 : .5); const i = ss(w.a, w.a + .06, p), e = ss(w.b - .06, w.b, p); u.o.value = i * (1 - e); o.visible = u.o.value > .004; u.k.value = w.a < 0 ? 0 : 1 - i; if (w.night) u.c.value.setRGB(.79, .957, .561); else u.c.value.setRGB(.60, .80, .36); } if (body.userData.hair.castShadow !== far) { body.userData.hair.castShadow = body.userData.cap.castShadow = far; frame.sig = 1e9; }
    T.set(0, k.y, k.z).applyAxisAngle(UP, body.rotation.y);
    const pt = (k.pitch + my * 3) * Math.PI / 180;
    cam.position.set(T.x, T.y - Math.sin(pt) * dist, T.z + Math.cos(pt) * dist); cam.lookAt(T);
    const sx = portrait ? 0 : -k.ox * W, sy = (portrait ? sh : k.up) * H; cam.setViewOffset(W, H, sx, sy, W, H);
    key.position.set(T.x - 7, T.y + 7, T.z + 8); key.target.position.copy(T);
    rimR.position.set(T.x + 9, T.y + 3, T.z - 7); rimR.target.position.copy(T);
    rimL.position.set(T.x - 8, T.y + 2, T.z - 9); rimL.target.position.copy(T);
    const e = Math.min(10.5, Math.max(1.6, vh * .62)), c = key.shadow.camera;
    c.left = c.bottom = -e; c.right = c.top = e; c.near = 1; c.far = 30; c.updateProjectionMatrix();
    const vw = vh * W / H;
    for (const [i, it] of items.entries()) {
      const fy = ((it.fy + p * it.v + .85) % 1.7 + 1.7) % 1.7 - .85, z = it.d * vh * .5, per = 1 - z / dist;
      it.o.visible = !k.solo; const fx = portrait ? it.m : it.fx;
      it.o.position.set(T.x + (fx * vw + (portrait ? 0 : -k.ox * vw)) * per - mx * vh * .02 * (i % 3 + 1), T.y - fy * vh * per + (portrait ? -sh * vh : 0) * per + Math.sin(time * .5 + i * 1.7) * vh * .012, T.z + z);
      const size = it.s * vh * (portrait ? .5 : 1) * per; const low = FLOOR + size * 1.15; if (it.o.position.y < low) { it.o.position.y = low; if (portrait || it.fx < 0) it.o.visible = false; } it.o.scale.setScalar(size); it.o.rotation.set(it.r[0] + time * .05 + p * 1.6, it.r[1] + time * .07 + p * 2.4, it.r[2]);
    }
    for (const f of [fogB, fogF]) { const u = f.material.uniforms; u.a.value = day; u.dy.value = day; u.cx.value = portrait ? .5 : .5 + k.ox; u.b.value = f === fogF ? burst : 0; u.x.value = p * 1.6; u.s.value = time; u.ar.value = W / H; }
    const sig = body.rotation.y + vh * 7 + T.y; if (Math.abs(sig - (frame.sig ?? 1e9)) > .004 || !((frame.n = (frame.n || 0) + 1) % 5)) { renderer.shadowMap.needsUpdate = true; frame.sig = sig; }
    renderer.render(scene, cam);
    // сглаженные края прядей пишут в холст прозрачность, и сквозь них видна страница: возвращаем холсту непрозрачность
    gl.colorMask(false, false, false, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.colorMask(true, true, true, true);
  }
  return { size, frame, at };
}
