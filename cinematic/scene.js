// Серый манекен: временная замена роликов. Камера облетает его по мере скролла.
// Как только в config.js появятся ролики, этот файл не загружается.
// Чтобы сменить движение камеры, правьте KEYS; чтобы сменить цвета, правьте COLORS.
const THREE = await import(window.THREE_URL || 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
const COLORS = { skin: 0x9d9b9c, cloth: 0x3f4046, hair: 0x4b4446, lips: 0x7f7776, iris: [0x4a4243, 0x1c1718] };

// at: доля скролла, y/z: куда смотрит камера, h/w: сколько фигуры в кадре, yaw: поворот
const KEYS = [
  { at: 0.00, y: 6.80, z: 1.10, h: 0.95, w: 0.98, yaw: 0,   pitch: 0,  ox: .19,  oy: .10, up: .10 }, // глаза
  { at: 0.13, y: 6.55, z: 0.60, h: 3.30, w: 2.30, yaw: -10, pitch: 0,  ox: .15,  oy: .10 }, // лицо
  { at: 0.34, y: 4.20, z: 0.00, h: 8.20, w: 4.40, yaw: 90,  pitch: -2, ox: 0,    oy: .16 }, // бок
  { at: 0.55, y: 3.70, z: 0.00, h: 9.40, w: 4.80, yaw: 142, pitch: -4, ox: .17,  oy: .16 }, // облёт
  { at: 0.78, y: 3.30, z: 0.00, h: 9.60, w: 5.20, yaw: 180, pitch: -4, ox: .20,  oy: .23 }, // спина
  { at: 1.00, y: 1.90, z: 0.00, h: 7.00, w: 3.90, yaw: 236, pitch: -2, ox: .17,  oy: .23 }, // приближение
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
 float xs=mix(.92,.12+.78*pow(k,1.2),bk);
 float strap=min(.17-abs(x-xs),r.y-3.3);
 float band=min(r.y-2.95,mix(4.0+.25*clamp(x-.2,0.,1.),3.55,bk)-r.y);
 return min(smax(strap,band,.3),r.y-2.95);}
vec3 bump(vec3 n,float h,vec3 vp){vec3 a=dFdx(vp),b=dFdy(vp);vec3 r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);
 vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}
`;
function patch(mat, { cut = '', color = '', rough = '', height = '' }) {
  mat.customProgramCacheKey = () => cut + color + rough + height;
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest;attribute vec2 aux;varying vec3 vRest;varying vec2 vAux;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;vAux=aux;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GL)
      .replace('#include <color_fragment>', `vec3 r=vRest;${cut}\n${color}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;${rough}`)
      .replace('#include <normal_fragment_maps>', height ? `{float H=0.;${height}\nnormal=bump(normal,H,-vViewPosition);}` : '')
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
    const k = clamp((y - 3.6) / 1.2), b = 1 - sst(.1, .3, z), xs = .92 * (1 - b) + (.12 + .78 * k ** 1.2) * b;
    const band = Math.min(y - 2.95, (4 + .25 * clamp(x - .2)) * (1 - b) + 3.55 * b - y), strap = Math.min(.17 - Math.abs(x - xs), y - 3.3);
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
  add(geom(smooth(unpack(M.body))), patch(phys({ color: COLORS.skin, roughness: .5, clearcoat: .22, clearcoatRoughness: .42 }), {
    color: `
     float ax=abs(r.x);
     float mott=n3(r*9.)*.5+n3(r*31.)*.5; diffuseColor.rgb*=.93+.14*mott;
     // брови
     float bt=clamp((ax-.1)/.46,0.,1.); float by=6.985+.062*sin(bt*2.5)-.015*bt; float bw=.047*(1.-.66*bt)*smoothstep(0.,.12,bt);
     float hair=n1((ax*1.1+(r.y-by)*(1.2-bt*1.6))*230.);
     float brow=(1.-smoothstep(bw*.35,bw*1.25,abs(r.y-by)+hair*.012))*step(.75,r.z)*smoothstep(1.,.93,bt);
     diffuseColor.rgb=mix(diffuseColor.rgb,${v3(hc)}*1.3,brow*.86);
     // губы и румянец
     float u=ax/.225; float up=6.205+.062*(1.-u*u)-.02*exp(-u*u*50.); float lo=6.2-.105*(1.-u*u);
     float lipm=smoothstep(-.012,.012,up-r.y)*smoothstep(-.02,.02,r.y-lo)*smoothstep(1.02,.92,u)*step(.95,r.z);
     diffuseColor.rgb=mix(diffuseColor.rgb,${v3(lip)},lipm*.62);
     float ch=exp(-(pow((ax-.42)/.2,2.)+pow((r.y-6.5)/.16,2.)))*step(.6,r.z);diffuseColor.rgb*=mix(vec3(1.),vec3(.9),ch*.6);
     // тень под линией волос
     float hf=hairF(r); diffuseColor.rgb*=mix(.35,1.,smoothstep(0.,-.14,hf-.03*n1(r.x*60.)))*1.0;`,
    rough: `roughnessFactor+= .1*(n3(r*40.)-.5)-lipm*.14;`,
    height: `H=.0009*n3(r*60.);`,
  }));
  // форма
  add(geom(trim(smooth(smooth(unpack(M.cloth))))), patch(phys({ color: COLORS.cloth, roughness: .66, sheen: .5, sheenRoughness: .45, sheenColor: 0xb0a4a4, side: THREE.DoubleSide }), {
    cut: CLOTH_CUT,
    color: `float seam=smoothstep(.012,.0,abs(lf-.46))*step(0.,lf)+smoothstep(.01,.0,abs(bf-.05))*step(0.,bf);
      float bandz=step(0.,lf)*step(lf,.46)+step(0.,bf)*step(r.y,3.2);
      diffuseColor.rgb*=1.-.55*min(seam,1.);diffuseColor.rgb*=1.+.12*bandz;diffuseColor.rgb*=.6+.4*smoothstep(0.,.03,gd);`,
    rough: `roughnessFactor+=.12*bandz;`,
    height: `H=.0007*sin(r.y*95.)*bandz-.006*min(seam,1.)-.008*smoothstep(.03,0.,gd);`,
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
  const hairM = o => phys({ color: COLORS.hair, roughness: .55, sheen: .5, sheenRoughness: .35, sheenColor: 0xa09494, ...o });
  const capMesh = add(cg, patch(hairM({}), {
    cut: `float an=atan(r.x,r.y-7.05);float hf=hairF(r);float fine=n1(an*90.);if(hf<.02+.05*fine-.02*n1(an*33.))discard;`,
    color: `float s1=n1(an*30.+2.*n1(r.z*2.)),s2=n1(an*84.);diffuseColor.rgb*=.6+.5*s1+.35*s2;`,
    height: `H=.012*s1+.003*s2;`,
  }));
  capMesh.customDepthMaterial = depth(`if(hairF(r)<.03)discard;`);
  // коса
  const back = M.back, bz = y => { let k = 0; while (k < back.length - 2 && back[k + 1][0] > y) k++; const [a, b] = [back[k], back[k + 1]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (a[0] - y) / (a[0] - b[0]))); };
  const path = new THREE.CatmullRomCurve3([[7.12, -.46], [7.2, -.66], [7.0, -.84], [6.6, -.82], [6.0, -.7], [5.4, -.66], [4.8, bz(4.8) - .22], [4.2, bz(4.2) - .21], [3.6, bz(3.6) - .2], [3.05, bz(3.05) - .18]].map(([y, z], i) => new THREE.Vector3(.05 * Math.sin(i * .7) * (i > 3 ? 1 : 0), y, z)));
  const tube = (fn, rad, n, m) => {
    const pos = [], rest = [], aux = [], idx = [], c = [], X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(), Z = new THREE.Vector3(), t = new THREE.Vector3();
    for (let i = 0; i <= n; i++) c.push(fn(i / n));
    for (let i = 0; i <= n; i++) {
      t.subVectors(c[Math.min(n, i + 1)], c[Math.max(0, i - 1)]).normalize(); Z.crossVectors(X, t).normalize(); Y.crossVectors(t, Z);
      const R = rad(i / n);
      for (let j = 0; j <= m; j++) {
        const a = j / m * Math.PI * 2, q = c[i].clone().addScaledVector(Y, Math.cos(a) * R).addScaledVector(Z, Math.sin(a) * R);
        pos.push(q.x, q.y, q.z); rest.push(i / n, j / m, 0); aux.push(1, 0);
        if (i < n && j < m) { const k = i * (m + 1) + j; idx.push(k, k + m + 1, k + 1, k + 1, k + m + 1, k + m + 2); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('rest', new THREE.Float32BufferAttribute(rest, 3)); g.setAttribute('aux', new THREE.Float32BufferAttribute(aux, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const strand = patch(hairM({ side: THREE.DoubleSide }), {
    color: `float s1=n1(r.y*26.+r.x*22.),s2=n1(r.y*80.+r.x*60.);diffuseColor.rgb*=.5+.6*s1+.35*s2;`, height: `H=.008*s1;` });
  const taper = u => 1 - .5 * u;
  for (let k = 0; k < 3; k++) {
    const ph = k * Math.PI * 2 / 3, turns = 5.2;
    add(tube(u => { const c = path.getPoint(u), a = u * turns * Math.PI * 2 + ph, w = taper(u) * Math.min(1, u * 9 + .25);
      return c.add(new THREE.Vector3(.15 * w * Math.sin(a), 0, .065 * w * Math.sin(2 * a))); }, u => .118 * taper(u), 260, 14), strand);
  }
  const end = path.getPoint(1), tie = phys({ color: COLORS.cloth, roughness: .5 });
  const tie1 = add(new THREE.TorusGeometry(.085, .035, 12, 32), tie); tie1.position.copy(end); tie1.rotation.x = Math.PI / 2;
  const tie2 = add(new THREE.TorusGeometry(.15, .045, 12, 32), tie); tie2.position.set(0, 7.17, -.6); tie2.rotation.x = .25;
  add(tube(u => new THREE.Vector3(end.x + .02 * u, end.y - .62 * u, end.z + .03 * u), u => .02 + .1 * Math.sin(Math.PI * Math.min(1, .25 + u * .75)) * (1 - u * .5), 40, 18), strand);
  // глаза
  for (const [x, y, z, r, zf] of M.eyes) {
    const g = new THREE.SphereGeometry(r * .985, 64, 48); g.rotateX(Math.PI / 2);
    const m = phys({ color: 0xffffff, roughness: .16, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: .55 });
    const q = g.attributes.position; g.setAttribute('rest', new THREE.BufferAttribute(new Float32Array(q.array), 3)); g.setAttribute('aux', new THREE.BufferAttribute(new Float32Array(q.count * 2).fill(1), 2));
    patch(m, { color: `float R=length(r.xy)/${(r).toFixed(4)};float an=atan(r.y,r.x);
      vec3 w=mix(vec3(.56),vec3(.3),smoothstep(.6,1.,R));
      vec3 ir=mix(${v3(new THREE.Color(COLORS.iris[0]))}*2.2,${v3(new THREE.Color(COLORS.iris[1]))}*2.,smoothstep(.2,.45,R))*(.6+.8*n1(an*22.)*n1(an*9.+4.)+.25);
      ir=mix(ir,vec3(.015),smoothstep(.4,.475,R));
      vec3 c=mix(ir,w,smoothstep(.455,.5,R));c=mix(vec3(.004),c,smoothstep(.185,.215,R));
      c*=mix(.28,1.,smoothstep(.62,.12,r.y/${r.toFixed(4)}));c+=vec3(1.,.86,.76)*2.2*smoothstep(.1,.05,length(r.xy/${r.toFixed(4)}-vec2(-.17,.2)));diffuseColor.rgb=c;` });
    const e = add(g, m, false); e.position.set(x, y, zf - r);
  }
  // ресницы
  const lg = geom(unpack(M.lash)); add(lg, patch(phys({ color: 0x171213, roughness: .8, side: THREE.DoubleSide }), {
    cut: `vec2 q=vec2(abs(r.x)-.286,r.y-6.836);float up=step(0.,q.y);float a=atan(q.y,q.x);
      float len=clamp((length(q*vec2(.62,1.))-.075)/.075,0.,1.);
      if(n1(a*mix(34.,26.,up)+len*2.*sign(q.x))<mix(.76+.6*len,.12+.9*len,up))discard;` }), false);
  return G;
}

function studio(renderer) {
  const s = new THREE.Scene(), box = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(0x12030a);
  box(0xffd9c4, 7, 5, 8, -8, 5, 5); box(0xff8a7a, 5, 2.2, 12, 9, 1, -4); box(0xffb8a8, 5, 2.2, 12, -8, 1, -7); box(0x6a1028, 1.2, 20, 20, 0, -9, 0);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .03).texture; g.dispose(); return t;
}

export function start(canvas, still) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!still, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, .3, 120), body = figure();
  scene.add(body); scene.environment = studio(renderer); scene.environmentIntensity = .62;
  const key = new THREE.DirectionalLight(0xffe2cf, 3.3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0006; key.shadow.normalBias = .025; key.shadow.radius = 7;
  const rimR = new THREE.DirectionalLight(0xff9a80, 3.6), rimL = new THREE.DirectionalLight(0xffc2ad, 3.2);
  for (const l of [key, rimR, rimL]) scene.add(l, l.target);
  const tan = Math.tan(cam.fov * Math.PI / 360), T = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const pos = KEYS.map(k => k.at), names = ['y', 'z', 'h', 'w', 'yaw', 'pitch', 'ox', 'oy', 'up'];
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
    names.forEach((n, j) => { const { v, m } = curve[j]; const r = (2 * t3 - 3 * t2 + 1) * v[i] + (t3 - 2 * t2 + t) * H * m[i] + (-2 * t3 + 3 * t2) * v[i + 1] + (t3 - t2) * H * m[i + 1]; o[n] = n === 'h' || n === 'w' ? Math.exp(r) : r; });
    return o;
  };
  let W = 1, H = 1;
  function size(w, h, dpr) { W = w; H = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; }
  function frame(k, mx = 0, my = 0) {
    const portrait = W / H < 1, vh = Math.max(k.h * (portrait ? 1 : 1), k.w / (W / H)), dist = vh / 2 / tan;
    body.rotation.y = (k.yaw + mx * 5) * Math.PI / 180;
    T.set(0, k.y, k.z).applyAxisAngle(UP, body.rotation.y);
    const pt = (k.pitch + my * 3) * Math.PI / 180;
    cam.position.set(T.x, T.y - Math.sin(pt) * dist, T.z + Math.cos(pt) * dist); cam.lookAt(T);
    const sx = portrait ? 0 : -k.ox * W, sy = (portrait ? k.oy : k.up) * H; cam.setViewOffset(W, H, sx, sy, W, H);
    key.position.set(T.x - 7, T.y + 7, T.z + 8); key.target.position.copy(T);
    rimR.position.set(T.x + 9, T.y + 3, T.z - 7); rimR.target.position.copy(T);
    rimL.position.set(T.x - 8, T.y + 2, T.z - 9); rimL.target.position.copy(T);
    const e = Math.min(9, Math.max(1.6, vh * .62)), c = key.shadow.camera;
    c.left = c.bottom = -e; c.right = c.top = e; c.near = 1; c.far = 30; c.updateProjectionMatrix();
    renderer.render(scene, cam);
  }
  return { size, frame, at };
}
