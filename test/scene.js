// 3D-модель Юли. Камера облетает её по мере скролла.
// Как только в config.js появятся ролики, этот файл не загружается.
// Чтобы сменить движение камеры, правьте KEYS; чтобы сменить цвета, правьте COLORS.
const THREE = await import(window.THREE_URL || './vendor/three.module.min.js');
const COLORS = { skin: 0xe0ae93, cloth: 0x3f251c, trim: 0xf2e6d6, hair: 0x4a2a1a, brow: 0x1c0f0a, lips: 0xb4493f, iris: [0x3a1c0c, 0x140904] };

// at: доля скролла, y/z: куда смотрит камера, h/w: сколько фигуры в кадре, yaw: поворот
const KEYS = [
  // pt, pb: какая часть фигуры видна на телефоне (верх и низ); tp, bp: доли экрана под текстом сверху и снизу
  { at: 0.00, y: 6.62, z: 0.60, h: 3.70, w: 2.30, yaw: -18, pitch: 0,  ox: .19, oy: -.02, pt: 8.45, pb: 5.30, tp: .23, bp: .20 }, // лицо
  { at: 0.14, y: 6.72, z: 0.80, h: 2.75, w: 1.95, yaw: 8,   pitch: 0,  ox: .19, oy: -.02, pt: 8.35, pb: 5.60, tp: .22, bp: .22 }, // ближе
  { at: 0.34, y: 4.30, z: 0.00, h: 9.00, w: 4.60, yaw: 90,  pitch: -2, ox: 0,   oy: .17,  pt: 8.35, pb: -1.5, tp: .12, bp: .17 }, // бок
  { at: 0.55, y: 3.60, z: 0.00, h: 10.2, w: 4.90, yaw: 142, pitch: -4, ox: .19, oy: .19,  pt: 8.35, pb: -1.9, tp: .12, bp: .17 }, // облёт
  { at: 0.78, y: 3.10, z: 0.00, h: 10.6, w: 5.20, yaw: 180, pitch: -4, ox: .21, oy: .23,  pt: 8.35, pb: -1.9, tp: .12, bp: .20 }, // спина
  { at: 1.00, y: 1.90, z: 0.00, h: 7.40, w: 3.90, yaw: 236, pitch: -2, ox: .19, oy: .10,  pt: 6.30, pb: -1.7, tp: .11, bp: .31 }, // приближение
];

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const ST = 8; // x y z | rest x y z | ao | arm
function unpack(m) {
  const v = new Int16Array(bytes(m.v).buffer), a = bytes(m.a), q = new Uint16Array(bytes(m.i).buffer);
  const P = new Float32Array(m.n * ST);
  for (let i = 0; i < m.n; i++) {
    for (let k = 0; k < 6; k++) P[i * ST + k] = v[i * 6 + k] / 3200;
    P[i * ST + 6] = a[i * 2] / 255; P[i * ST + 7] = a[i * 2 + 1] / 255;
  }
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
  const n = P.length / ST, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), rest = new Float32Array(n * 3), aux = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[i * ST + k]; rest[i * 3 + k] = P[i * ST + 3 + k]; }
    aux[i * 2] = P[i * ST + 6]; aux[i * 2 + 1] = P[i * ST + 7];
  }
  const T = new Uint32Array(Q.length / 4 * 6);
  for (let f = 0, t = 0; f < Q.length; f += 4) { T[t++] = Q[f]; T[t++] = Q[f + 1]; T[t++] = Q[f + 2]; T[t++] = Q[f]; T[t++] = Q[f + 2]; T[t++] = Q[f + 3]; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('rest', new THREE.BufferAttribute(rest, 3));
  g.setAttribute('aux', new THREE.BufferAttribute(aux, 2));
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
float hairF(vec3 r){float z=r.z;
 float y=5.95+.45*smoothstep(-.25,.2,z)+.2*smoothstep(.2,.6,z)+.45*smoothstep(.6,.78,z)+.4*smoothstep(.78,1.2,z);
 float ear=(length(vec2((z-.41)/.21,(r.y-6.66)/.3))-1.)*.2;
 return min(r.y-y,ear);}
float legF(vec3 r){return min(1.95-r.y,r.y+6.9);}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
float braF(vec3 r){float x=abs(r.x),k=clamp((r.y-3.6)/1.2,0.,1.);
 float bk=1.-smoothstep(.1,.3,r.z);
 float xs=mix(.90,.80,bk);
 float strap=min(.055-abs(x-xs),r.y-3.3);
 float band=min(r.y-2.95,mix(3.95+.32*clamp(x-.1,0.,1.),3.72,bk)-r.y);
 return min(smax(strap,band,.09),r.y-2.95);}
float fb(vec3 p){return n3(p)*.5+n3(p*2.1+3.)*.27+n3(p*4.3+7.)*.15+n3(p*8.7+1.)*.08;}
uniform float uScan;
float scan(vec3 r){float d=abs(r.y-uScan+.16*(n3(r*vec3(2.2,.6,2.2))-.5)+.05*(n3(r*9.)-.5));
 float core=smoothstep(.03,.0,d-.02*n3(r*40.)),halo=exp(-d*7.)*.22;return core*(.55+.9*n3(r*26.))+halo;}
vec3 bump(vec3 n,float h,vec3 vp){vec3 a=dFdx(vp),b=dFdy(vp);vec3 r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);
 vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}
`;
const U = { uScan: { value: 99 } };
function patch(mat, { cut = '', color = '', rough = '', height = '', glow = true }) {
  mat.customProgramCacheKey = () => cut + color + rough + height + glow;
  mat.onBeforeCompile = s => {
    s.uniforms.uScan = U.uScan;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest;attribute vec2 aux;varying vec3 vRest;varying vec2 vAux;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;vAux=aux;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GL)
      .replace('#include <color_fragment>', `vec3 r=vRest;${cut}\n${color}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;${rough}`)
      .replace('#include <normal_fragment_maps>', height ? `{float H=0.;${height}\nnormal=bump(normal,H,-vViewPosition);}` : '')
      .replace('#include <emissivemap_fragment>', glow ? `` : '')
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
    s.uniforms.uScan = U.uScan;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest;attribute vec2 aux;varying vec3 vRest;varying vec2 vAux;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;vAux=aux;');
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
     float u=ax/.225; float up=6.205+.062*(1.-u*u)-.02*exp(-u*u*50.); float lo=6.2-.105*(1.-u*u);
     float lipm=smoothstep(-.012,.012,up-r.y)*smoothstep(-.02,.02,r.y-lo)*smoothstep(1.02,.92,u)*step(.95,r.z);
     diffuseColor.rgb=mix(diffuseColor.rgb,${v3(lip)}*(.85+.3*n1(r.x*150.)),lipm*.72);
     float ch=exp(-(pow((ax-.42)/.2,2.)+pow((r.y-6.5)/.16,2.)))*step(.6,r.z);diffuseColor.rgb*=mix(vec3(1.),vec3(1.1,.80,.76),ch*.75);
     // тень под линией волос
     float hf=hairF(r); diffuseColor.rgb=mix(diffuseColor.rgb,${v3(hc)}*1.1,.85*smoothstep(-.09,.0,hf-.03*n1((r.x+r.z)*22.)));`,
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
    const y = rs.getY(i), z = rs.getZ(i);
    const yh = 5.95 + .45 * st(-.25, .2, z) + .2 * st(.2, .6, z) + .45 * st(.6, .78, z) + .4 * st(.78, 1.2, z);
    const f = Math.min(y - yh, (Math.hypot((z - .41) / .21, (y - 6.66) / .3) - 1) * .2), t = .006 + .085 * st(-.02, .4, f);
    p.setXYZ(i, p.getX(i) + nrm.getX(i) * t, p.getY(i) + nrm.getY(i) * t, p.getZ(i) + nrm.getZ(i) * t);
  }
  cg.computeVertexNormals();
  const hairM = o => phys({ color: COLORS.hair, roughness: .58, sheen: .18, sheenRoughness: .4, sheenColor: 0xc07a48, ...o });
  const capMesh = add(cg, patch(hairM({}), {
    cut: `float an=r.z*1.5+.25*abs(r.x);float hf=hairF(r);float fine=n1(an*40.);if(hf<.015+.012*fine)discard;`,
    color: `float s1=n1(an*30.+2.*n1(r.z*2.)),s2=n1(an*84.);diffuseColor.rgb*=(.6+.5*s1+.35*s2)*.55;`,
    rough: `roughnessFactor=.85;`,
  }));
  capMesh.customDepthMaterial = depth(`if(hairF(r)<.03)discard;`);
  // длинные кудри: каждая прядь — спираль вокруг своей линии
  const lk = M.locks, lp = new Int16Array(bytes(lk.p).buffer), small = innerWidth < 700, SEG = small ? 72 : 84, RAD = small ? 3 : 4, COPY = 2, LP = [], LR = [], LA = [], LI = [];
  const v1 = new THREE.Vector3(), t1 = new THREE.Vector3(), a1 = new THREE.Vector3(), b1 = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  for (let k0 = 0; k0 < lk.m * COPY; k0++) {
    const k = k0 % lk.m;
    const pts = []; for (let i = 0; i < lk.n; i++) { const o = (k * lk.n + i) * 3; pts.push(new THREE.Vector3(lp[o] / 3200, lp[o + 1] / 3200, lp[o + 2] / 3200)); }
    const c = new THREE.CatmullRomCurve3(pts), h = x => { const q = Math.sin((k0 + 1) * x) * 43758.5453; return q - Math.floor(q); };
    const ph = h(12.9) * 6.283, turns = 4 + h(78.2) * 2.2, dir = h(3.7) > .5 ? 1 : -1, amp = .035 + .075 * h(9.1), rad = .02 + .02 * h(5.3), line = [];
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG; c.getPoint(u, v1); c.getTangent(u, t1); a1.crossVectors(t1, up).normalize(); b1.crossVectors(t1, a1);
      const w = amp * Math.min(1, .15 + u * 2.6) * (1 + .5 * u), an = ph + dir * turns * 6.283 * u ** .92;
      line.push(v1.clone().addScaledVector(a1, Math.cos(an) * w).addScaledVector(b1, Math.sin(an) * w));
    }
    const base = LP.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG; t1.subVectors(line[Math.min(SEG, i + 1)], line[Math.max(0, i - 1)]).normalize(); a1.crossVectors(t1, up).normalize(); b1.crossVectors(t1, a1);
      const R = rad * Math.min(1, .5 + u * 4) * (1 - .82 * Math.max(0, (u - .72) / .28) ** 1.6);
      for (let j = 0; j <= RAD; j++) {
        const an = j / RAD * 6.283; v1.copy(line[i]).addScaledVector(a1, Math.cos(an) * R).addScaledVector(b1, Math.sin(an) * R);
        LP.push(v1.x, v1.y, v1.z); LR.push(k0 + u, j / RAD, u); LA.push(.55 + .45 * h(2.3), 0);
        if (i < SEG && j < RAD) { const q = base + i * (RAD + 1) + j; LI.push(q, q + 1, q + RAD + 1, q + 1, q + RAD + 2, q + RAD + 1); }
      }
    }
  }
  const lgeo = new THREE.BufferGeometry(); lgeo.setAttribute('position', new THREE.Float32BufferAttribute(LP, 3)); lgeo.setAttribute('rest', new THREE.Float32BufferAttribute(LR, 3)); lgeo.setAttribute('aux', new THREE.Float32BufferAttribute(LA, 2)); lgeo.setIndex(LI); lgeo.computeVertexNormals();
  add(lgeo, patch(hairM({ side: THREE.DoubleSide }), { glow: false,
    color: `float s1=n1(r.y*11.+floor(r.x)*7.),s2=n1(r.y*24.+floor(r.x)*3.);diffuseColor.rgb*=(.55+.7*s1+.35*s2)*(.8+.5*h1(floor(r.x)))*(.85+.35*r.z);` }));
  // глаза
  for (const [x, y, z, r, zf] of M.eyes) {
    const g = new THREE.SphereGeometry(r * .985, 64, 48); g.rotateX(Math.PI / 2);
    const m = phys({ color: 0xffffff, roughness: .16, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: .55 });
    const q = g.attributes.position; g.setAttribute('rest', new THREE.BufferAttribute(new Float32Array(q.array), 3)); g.setAttribute('aux', new THREE.BufferAttribute(new Float32Array(q.count * 2).fill(1), 2));
    patch(m, { glow: false, color: `float R=length(r.xy)/${(r).toFixed(4)};float an=atan(r.y,r.x);
      vec3 w=mix(vec3(.72,.66,.62),vec3(.42,.25,.2),smoothstep(.6,1.,R));
      vec3 ir=mix(${v3(new THREE.Color(COLORS.iris[0]))}*2.2,${v3(new THREE.Color(COLORS.iris[1]))}*2.,smoothstep(.2,.45,R))*(.6+.8*n1(an*22.)*n1(an*9.+4.)+.25);
      ir=mix(ir,vec3(.015),smoothstep(.4,.475,R));
      vec3 c=mix(ir,w,smoothstep(.455,.5,R));c=mix(vec3(.004),c,smoothstep(.185,.215,R));
      c*=mix(.28,1.,smoothstep(.62,.12,r.y/${r.toFixed(4)}));c+=vec3(1.,.86,.76)*2.2*smoothstep(.1,.05,length(r.xy/${r.toFixed(4)}-vec2(-.17,.2)));diffuseColor.rgb=c;` });
    const e = add(g, m, false); e.position.set(x, y, zf - r);
  }
  // ресницы
  const lg = geom(unpack(M.lash)); add(lg, patch(phys({ color: 0x2a1710, roughness: .9, side: THREE.DoubleSide }), {
    cut: `vec2 q=vec2(abs(r.x)-.286,r.y-6.836);float up=step(0.,q.y);float a=atan(q.y,q.x);
      float len=clamp((length(q*vec2(.62,1.))-.075)/.075,0.,1.);
      if(n1(a*mix(34.,26.,up)+len*2.*sign(q.x))<mix(1.2,.2+1.0*len,up))discard;` }), false);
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
  // fx, fy: место в кадре; s: размер; d: глубина; v: скорость; m: место на телефоне
  return [
    { o: bell(rubber, lime), fx: .43, fy: -.17, s: .12, d: -1.2, v: .9, r: [.5, .4, .5], m: .35 },
    { o: kettle(cream), fx: -.37, fy: .04, s: .095, d: -.7, v: 1.05, r: [.2, .8, -.25], m: -.37 },
    { o: ball(lime, dark), fx: -.09, fy: .14, s: .055, d: -1.5, v: .6, r: [1, .3, 0], m: -.33 },
    { o: plate(dark, steel), fx: .44, fy: .27, s: .08, d: -1.4, v: 1.1, r: [1.1, .2, .5], m: .37 },
    { o: ball(cream, rubber), fx: .30, fy: -.66, s: .05, d: -1, v: 1.5, r: [.4, 1.3, 0], m: .3 },
    { o: bell(cream, dark), fx: -.33, fy: -.72, s: .07, d: -1.7, v: .8, r: [-.3, .7, -.6], m: -.34 },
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
    transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: t }, a: { value: 0 }, b: { value: 0 }, x: { value: 0 }, s: { value: 0 }, ar: { value: 1 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D t;uniform float a,b,x,s,ar;
      void main(){vec2 u=vec2(v.x*ar,v.y);float n=texture2D(t,u*.42+vec2(x*.5+s*.010,-x*.2)).r*.6+texture2D(t,u*.9+vec2(x*.9-s*.016,.3)).r*.4;
      float low=${front ? 'smoothstep(.24,-.08,v.y)*.75' : '.55'};float d=clamp(smoothstep(.28,.72,n)*(a*low+b*1.6)+b*b*.75,0.,1.);
      gl_FragColor=vec4(vec3(${front ? '.76,.785,.75' : '.84,.86,.83'}),d);}` });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.renderOrder = front ? 10 : -10; return o;
}

function studio(renderer) {
  const s = new THREE.Scene(), box = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(0x3a4038);
  box(0xffffff, 7, 6, 8, -8, 6, 5); box(0xe9ffd2, 4.5, 2.4, 12, 9, 1, -4); box(0xffffff, 4, 2.4, 12, -8, 1, -7); box(0x2c3a1e, 1, 20, 20, 0, -9, 0); box(0xf2f5ee, 1.6, 20, 20, 0, 10, 0);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .03).texture; g.dispose(); return t;
}

export function start(canvas, still) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!still, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, .3, 120), body = figure();
  const items = gear(), fogB = mist(false), fogF = mist(true); items.forEach(i => scene.add(i.o)); scene.add(fogB, fogF);
  scene.add(body); scene.environment = studio(renderer); scene.environmentIntensity = .62;
  const key = new THREE.DirectionalLight(0xffeadb, 2.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0006; key.shadow.normalBias = .025; key.shadow.radius = 7;
  const rimR = new THREE.DirectionalLight(0xffd2a8, 3.2), rimL = new THREE.DirectionalLight(0xeaf6df, 2.8);
  for (const l of [key, rimR, rimL]) scene.add(l, l.target);
  const tan = Math.tan(cam.fov * Math.PI / 360), T = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const pos = KEYS.map(k => k.at), names = ['y', 'z', 'h', 'w', 'yaw', 'pitch', 'ox', 'oy', 'up', 'pt', 'pb', 'tp', 'bp'];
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
  let W = 1, H = 1;
  function size(w, h, dpr) { W = w; H = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; }
  const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  function frame(k, mx = 0, my = 0, time = 0) {
    const p = k.p ?? 0, day = ss(.17, .27, p) * (1 - ss(.88, .96, p)), burst = Math.max(Math.exp(-(((p - .215) / .03) ** 2)), .8 * Math.exp(-(((p - .915) / .022) ** 2)));
    U.uScan.value = k.scan ?? (p < .4 ? 9.5 : 6.2 - 6.4 * ss(.42, .97, p)); scene.environmentIntensity = .78 + .3 * day;
    const portrait = W / H < 1;
    let vh = Math.max(k.h, k.w / (W / H)), sh = k.oy;
    if (portrait && k.pt !== undefined) { // фигура вписана в место между меню и текстом
      const room = 1 - k.tp - k.bp; vh = (k.pt - k.pb) / room;
      sh = .5 - (k.tp + room / 2) - ((k.pt + k.pb) / 2 - k.y) / vh;
    }
    const dist = vh / 2 / tan;
    body.rotation.y = (k.yaw + mx * 5) * Math.PI / 180;
    T.set(0, k.y, k.z).applyAxisAngle(UP, body.rotation.y);
    const pt = (k.pitch + my * 3) * Math.PI / 180;
    cam.position.set(T.x, T.y - Math.sin(pt) * dist, T.z + Math.cos(pt) * dist); cam.lookAt(T);
    const sx = portrait ? 0 : -k.ox * W, sy = (portrait ? sh : k.up) * H; cam.setViewOffset(W, H, sx, sy, W, H);
    key.position.set(T.x - 7, T.y + 7, T.z + 8); key.target.position.copy(T);
    rimR.position.set(T.x + 9, T.y + 3, T.z - 7); rimR.target.position.copy(T);
    rimL.position.set(T.x - 8, T.y + 2, T.z - 9); rimL.target.position.copy(T);
    const e = Math.min(9, Math.max(1.6, vh * .62)), c = key.shadow.camera;
    c.left = c.bottom = -e; c.right = c.top = e; c.near = 1; c.far = 30; c.updateProjectionMatrix();
    const vw = vh * W / H;
    for (const [i, it] of items.entries()) {
      const fy = ((it.fy + p * it.v + .85) % 1.7 + 1.7) % 1.7 - .85, z = it.d * vh * .5, per = 1 - z / dist;
      it.o.visible = !k.solo; const fx = portrait ? it.m : it.fx;
      it.o.position.set(T.x + (fx * vw + (portrait ? 0 : -k.ox * vw)) * per - mx * vh * .02 * (i % 3 + 1), T.y - fy * vh * per + (portrait ? -sh * vh : 0) * per + Math.sin(time * .5 + i * 1.7) * vh * .012, T.z + z);
      it.o.scale.setScalar(it.s * vh * (portrait ? .5 : 1) * per); it.o.rotation.set(it.r[0] + time * .05 + p * 1.6, it.r[1] + time * .07 + p * 2.4, it.r[2]);
    }
    for (const f of [fogB, fogF]) { const u = f.material.uniforms; f.visible = !k.solo; u.a.value = day; u.b.value = f === fogF ? burst : 0; u.x.value = p * 1.6; u.s.value = time; u.ar.value = W / H; }
    renderer.render(scene, cam);
  }
  return { size, frame, at };
}
