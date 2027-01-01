import * as THREE from 'three';
const W = 1080, H = 1920;
const [ep, map] = await Promise.all([fetch('/build/episode.json').then(r => r.json()), fetch('/build/map.json').then(r => r.json())]);
const $ = id => document.getElementById(id);

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const prog = (t, t0, d) => clamp((t - t0) / d);
const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const eout = x => 1 - Math.pow(1 - x, 3);
const eback = x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
function hash(x, y, s) { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }
function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
}
function fbm(x, y, s, o = 4) { let a = .5, f = 1, r = 0; for (let i = 0; i < o; i++) { r += a * vnoise(x * f, y * f, s + i * 13); a *= .5; f *= 2; } return r; }
function ridged(x, y, s, o = 4) { let a = .5, f = 1, r = 0; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(2 * vnoise(x * f, y * f, s + i * 7) - 1); r += a * n * n; a *= .5; f *= 2.1; } return r; }
function rng(seed) { let s = seed; return () => (s = (s * 16807 + 11) % 2147483647) / 2147483647; }
const [CLON, CLAT] = ep.map.center, KX = Math.cos(CLAT * Math.PI / 180), ALL = ep.map.highlight === 'all', HI = new Set(ALL ? [] : ep.map.highlight || []), LOC = ep.lang || 'en-US';
const MS = ep.map.scale || 1;   // world units per degree (use ~0.12 for whole-world topics)
const P = (lon, lat) => new THREE.Vector3((lon - CLON) * KX * MS, 0, -(lat - CLAT) * MS);

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const HORIZON = new THREE.Color('#2a4f7a');
scene.fog = new THREE.FogExp2(HORIZON, 0.028);
const camera = new THREE.PerspectiveCamera(30, W / H, 0.05, 400);

// sky dome
{
  const g = new THREE.SphereGeometry(180, 32, 24); const c = [];
  const top = new THREE.Color('#040816'), mid = new THREE.Color('#0d2146'), hor = new THREE.Color('#3a6798'), glow = new THREE.Color('#f3a35c');
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 180, x = pos.getX(i) / 180;
    const col = new THREE.Color();
    if (y > .25) col.lerpColors(mid, top, clamp((y - .25) / .5)); else col.lerpColors(hor, mid, clamp((y + .02) / .27));
    const w = clamp(1 - Math.abs(y) * 7) * clamp((-x - .2) * 1.2);   // warm glow low in the west
    col.lerp(glow, w * .55); c.push(col.r, col.g, col.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  window.SKY = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, toneMapped: false })); scene.add(window.SKY);   // follows the camera (see cameraAt) so far-away items stay inside the dome
}
scene.add(new THREE.HemisphereLight('#a9ccff', '#0d1a2e', 1.15));
const key = new THREE.DirectionalLight('#ffd9a6', 2.6); key.position.set(-6, 5, 4); scene.add(key);
const rim = new THREE.DirectionalLight('#58c8ff', 1.1); rim.position.set(6, 3, -6); scene.add(rim);

// sea + graticule
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#061a33', roughness: .35, metalness: .3 })));
{
  const pts = [];
  const st = Math.max(1, Math.round(1 / MS)), sp = Math.round(22 / MS), a = Math.round(CLON) - sp, b = Math.max(-88, Math.round(CLAT) - sp / 2), b2 = Math.min(88, b + sp);
  for (let lon = a; lon <= a + 2 * sp; lon += st) pts.push(P(lon, b).setY(.004), P(lon, b2).setY(.004));
  for (let lat = b; lat <= b2; lat += st) pts.push(P(a, lat).setY(.004), P(a + 2 * sp, lat).setY(.004));
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#3f86c9', transparent: true, opacity: .16 })));
}
// land
const LAND = new THREE.Color('#1f6a6e');
let trRing = null; const hiRings = [];
const shapeOf = ring => { const s = new THREE.Shape(); ring.forEach(([lo, la], i) => { const p = P(lo, la); i ? s.lineTo(p.x, -p.z) : s.moveTo(p.x, -p.z); }); return s; };
const otherMat = new THREE.MeshStandardMaterial({ color: '#0f2c4a', roughness: .95 });
const trMat = new THREE.MeshStandardMaterial({ color: LAND, roughness: .85, metalness: .05 });
const trSide = new THREE.MeshStandardMaterial({ color: '#0e3d4a', roughness: .9 });
const ringHas = (r, lon, lat) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if ((r[i][1] > lat) !== (r[j][1] > lat) && lon < (r[j][0] - r[i][0]) * (lat - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; } return c; };
const islMat = new THREE.MeshStandardMaterial({ color: '#2a8f8a', emissive: '#1fa7a0', emissiveIntensity: .55, roughness: .85 });
const islandPts = ep.items.filter(i => i.style === 'island').flatMap(i => [[i.lon, i.lat], ...(i.also || [])]);   // `island` items light up their own coastline on the map instead of a whole country
for (const poly of map) {
  const isIsl = islandPts.some(([lo, la]) => ringHas(poly.ring, lo, la));
  if (isIsl) { scene.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shapeOf(poly.ring), { depth: .035, bevelEnabled: false }).rotateX(-Math.PI / 2), [islMat, trSide])); continue; }   // low, like unhighlighted land, so small islands are not all cliff
  const isTR = ALL || HI.has(poly.id);
  const ext = poly.ring.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [999, 999, -999, -999]).reduce((a, v, k, b) => k === 2 ? Math.max(b[2] - b[0], b[3] - b[1]) : a, 0);
  const small = (MS < .5 && ext * MS < .5) || ext < (ep.map.flatIslands || 0);   // tiny highlighted islands on world maps stay low: at full height they read as towers; `map.flatIslands` (degrees) does the same at any scale, so a highlighted country's minor islands do not stand as blocks behind an `island` item's card (episode 060)
  const g = new THREE.ExtrudeGeometry(shapeOf(poly.ring), { depth: isTR && !small ? .16 : .035, bevelEnabled: false }).rotateX(-Math.PI / 2);
  scene.add(new THREE.Mesh(g, isTR ? [trMat, trSide] : otherMat));
  if (isTR) {
    hiRings.push(poly.ring); if (!trRing || poly.ring.length > trRing.length) trRing = poly.ring;
    const pts = poly.ring.map(([lo, la]) => P(lo, la).setY(small ? .043 : .168));
    if (!ALL) scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: .95 })));
  }
}
const GROUND = 0.16;
function inTR(lon, lat) { let c = false; for (const r of hiRings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if ((r[i][1] > lat) !== (r[j][1] > lat) && lon < (r[j][0] - r[i][0]) * (lat - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; } return c; }
// lakes (hand-placed stylised)
for (const [lon, lat, rx, rz, rot] of (ep.map.lakes || [])) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#0b3f78', roughness: .2, metalness: .4 }));
  m.scale.set(rx, 1, rz); m.rotation.y = rot; m.position.copy(P(lon, lat)).setY(GROUND + .004); scene.add(m);
}
if (!trRing) { const xs = ep.items.map(i => i.lon), ys = ep.items.map(i => i.lat); trRing = [[Math.min(...xs) - 3, Math.min(...ys) - 2], [Math.max(...xs) + 3, Math.max(...ys) + 2]]; }
const BB = ep.map.frame || trRing.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [999, 999, -999, -999]);
// relief hills (instanced), clustered with noise
{
  const r = rng(7), g = new THREE.ConeGeometry(1, 1, 5, 1).translate(0, .5, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), list = [];
  const lakeBoxes = ep.items.filter(i => i.style === 'lake').map(i => i.shape.flat().reduce((b, [x, y]) => [Math.min(b[0], x - .35), Math.min(b[1], y - .18), Math.max(b[2], x + .35), Math.max(b[3], y + .18)], [999, 999, -999, -999]));
  const avoid = ep.items.map(i => P(i.lon, i.lat)), wet = [];   // wet: points along `river` courses, kept free of hills so the water is never hidden
  for (const i of ep.items) if (i.style === 'river') for (let k = 0; k + 1 < i.path.length; k++) { const a = P(...i.path[k]), b = P(...i.path[k + 1]), n = Math.max(1, Math.ceil(a.distanceTo(b) / .05)); for (let q = 0; q < n; q++) wet.push(a.clone().lerp(b, q / n)); }
  for (let k = 0; k < 9000 && list.length < 1100; k++) {
    const lon = BB[0] + r() * (BB[2] - BB[0]), lat = BB[1] + r() * (BB[3] - BB[1]); if (!inTR(lon, lat)) continue;
    if (lakeBoxes.some(b => lon > b[0] && lon < b[2] && lat > b[1] && lat < b[3])) continue;   // no hills in or right beside a `lake` item: the water and its shore stay in view
    const east = fbm(lon * .35, lat * .35, 11), dens = .08 + 1.1 * fbm(lon * .9, lat * .9, 3) * east;
    if (r() > dens) continue;
    const p = P(lon, lat); if (avoid.some(a => a.distanceTo(p) < (wet.length ? .15 : .5)) || wet.some(a => Math.abs(a.x - p.x) < .13 && Math.abs(a.z - p.z) < .13)) continue;
    const h = (.03 + .16 * r() * r()) * (.6 + east * 1.0) * clamp(MS, .3, 1), w = h * (1.2 + r());   // smaller relief on zoomed-out maps
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28);
    list.push(m4.clone().compose(p.setY(GROUND - .002), q.clone(), new THREE.Vector3(w, h, w)));
  }
  const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#2a7f78', roughness: .9, flatShading: true }), list.length);
  list.forEach((m, i) => im.setMatrixAt(i, m)); scene.add(im);
}
// glow texture
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const sprite = (color, op = 1, add = true) => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false }));

// ---------- mountains ----------
const MAXV = Math.max(...ep.items.map(i => i.value));
const rock1 = new THREE.Color('#3b4657'), rock2 = new THREE.Color('#8b8f9a'), snow = new THREE.Color('#f4fbff'), warm = new THREE.Color('#7a5a48');
const forest1 = new THREE.Color('#1f7a4a'), forest2 = new THREE.Color('#3f9a4f');
function buildMountain(it, idx) {
  if (it.style === 'column') return buildColumn(it, idx);
  if (it.style === 'stadium') return buildStadium(it, idx);
  if (it.style === 'dam') return buildDam(it, idx);
  if (it.style === 'bridge') return buildBridge(it, idx);
  if (it.style === 'city') return buildCity(it, idx);
  if (it.style === 'island') return buildIsland(it, idx);
  if (it.style === 'river') return buildRiver(it, idx);
  if (it.style === 'lake') return buildLake(it, idx);
  if (it.style === 'lighthouse') return buildLighthouse(it, idx);
  if (it.style === 'airport') return buildAirport(it, idx);
  const VM = it.value * (ep.metersPerUnit || 1);   // value in metres (set metersPerUnit: 0.3048 when the unit is feet)
  const Hh = it.value / MAXV * 1.3, R = it.radius || ({ volcano: .66, jagged: .68, massif: .74, tepui: .64 }[it.style] * Math.sqrt(VM / 4000));
  const noSnow = (it.snow !== undefined ? it.snow : ep.snow) === false;   // per-item `snow` overrides the episode's (episode 121: jungle peaks next to Andean giants)
  const N = 72, seed = idx * 31 + 5;
  const g = new THREE.PlaneGeometry(2 * R, 2 * R, N, N).rotateX(-Math.PI / 2), pos = g.attributes.position, hs = new Float32Array(pos.count);
  let mx = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / R, z = pos.getZ(i) / R, a = Math.atan2(z, x);
    const rr = Math.hypot(x, z) * (1 + .16 * (fbm(Math.cos(a) * 1.3 + 5, Math.sin(a) * 1.3 + 5, seed) - .5));
    const b = clamp(1 - rr); let h;
    if (it.style === 'volcano') {
      h = Math.pow(b, 1.9);
      h *= 1 - .22 * Math.abs(Math.sin(a * 7 + 4 * fbm(x * 1.5, z * 1.5, seed))) * rr * b * 3;
      h += .05 * (fbm(x * 5, z * 5, seed + 1) - .5) * b;
      h = Math.min(h, .955 + .05 * vnoise(x * 9, z * 9, seed));
    } else if (it.style === 'tepui') {   // table mountain: a talus skirt, sheer cliffs all round and a wide, almost flat top (Mount Roraima, episode 121)
      const c = clamp((b - .2) / .07), cl = c * c * (3 - 2 * c);
      h = .3 * Math.pow(clamp(b / .2), 1.3) + .66 * cl * (1 - .12 * Math.abs(Math.sin(a * 9 + 5 * fbm(x * 2, z * 2, seed))) * (1 - cl));
      h += cl * .04 * vnoise(x * 6, z * 6, seed);
    } else {
      const f = it.style === 'jagged' ? 2.0 : 1.5, k = it.style === 'jagged' ? .8 : .5;
      h = Math.pow(b, 1.45) * (1 - k * .5 + k * ridged(x * f + 3, z * f + 3, seed)) + .1 * Math.pow(b, 6);
    }
    hs[i] = Math.max(0, h); mx = Math.max(mx, hs[i]);
  }
  const snowLine = it.snowLine || clamp(.93 - (VM - 3000) / 3600, .4, .8), col = [];   // per-item `snowLine` (0-1 of the peak's height) for a high peak with little snow
  for (let i = 0; i < pos.count; i++) {
    const f = hs[i] / mx; pos.setY(i, f * Hh);
    const x = pos.getX(i), z = pos.getZ(i), n = fbm(x * 7, z * 7, seed + 9), c = new THREE.Color();
    c.lerpColors(LAND, rock1, clamp(f / .16)); c.lerp(rock2, clamp((f - .2) / .6) * .8); c.lerp(warm, n * .3 * clamp(1 - f * 1.4));
    if (noSnow) { c.lerpColors(LAND, forest1, clamp(f / .12)); c.lerp(forest2, clamp((f - .15) / .55) * .85); c.lerp(rock2, clamp((f - .82 + (n - .5) * .3) / .14) * .55); c.lerp(warm, n * .22); }   // `snow: false`: tropical peaks, forest to the top and bare rock only at the summit (episode 104)
    else c.lerp(snow, clamp((f - snowLine + (n - .5) * .22) / .07));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  let ng = g.toNonIndexed();
  if (noSnow) {   // drop the flat corners of the square patch, so a peak on a small island does not stand on a square of land in the sea
    const p0 = ng.attributes.position.array, c0 = ng.attributes.color.array, pa = [], ca = [];
    for (let i = 0; i < p0.length; i += 9) if (p0[i + 1] > 1e-5 || p0[i + 4] > 1e-5 || p0[i + 7] > 1e-5) for (let k = 0; k < 9; k++) { pa.push(p0[i + k]); ca.push(c0[i + k]); }
    ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); ng.setAttribute('color', new THREE.Float32BufferAttribute(ca, 3));
  }
  ng.computeVertexNormals();
  const mesh = new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .82, metalness: 0 }));
  const grp = new THREE.Group(); grp.add(mesh); grp.position.copy(P(it.lon, it.lat)).setY(GROUND - .001);
  // peak position
  let pk = new THREE.Vector3(); for (let i = 0; i < pos.count; i++) if (hs[i] === mx) pk.set(pos.getX(i), Hh, pos.getZ(i));
  const dot = sprite(it.rank <= 3 ? '#ffd24d' : '#7ff0ff', 1); dot.position.copy(pk); grp.add(dot);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: it.rank <= 3 ? '#ffd24d' : '#7ff0ff', transparent: true, opacity: .9, fog: false }));
  beam.position.copy(pk); grp.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.position.y = .012; grp.add(ring);
  const halo = sprite(it.rank === 1 ? '#ffcf70' : '#59c9ff', 0); halo.position.set(0, Hh * .55, 0); grp.add(halo);
  const clouds = [], r = rng(seed + 3);
  for (let k = 0; k < 6; k++) { const s = sprite('#dfeeff', 0, false); s.material.fog = true; s.userData = { a: r() * 6.28, rad: R * (.45 + r() * .5), y: Hh * (.28 + r() * .35), sp: (.05 + r() * .08) * (r() > .5 ? 1 : -1), sc: R * (.55 + r() * .6) }; grp.add(s); clouds.push(s); }
  // snow / dust burst
  const NP = 140, pp = new Float32Array(NP * 3), pv = [];
  for (let k = 0; k < NP; k++) { const a = r() * 6.28, sp = .25 + r() * .9; pv.push([Math.cos(a) * sp, .5 + r() * 1.6, Math.sin(a) * sp, r()]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, color: '#e8f7ff', size: .05, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending }));
  grp.add(pts);
  scene.add(grp);
  return { it, grp, mesh, Hh, R, pk, dot, beam, ring, halo, clouds, pts, pv, base: grp.position.clone(), solo: ep.solo };   // episode-level `solo` also hides mountains that stand close to the one on screen (episode 098)
}
function buildColumn(it, idx) {   // generic 3D bar for non-mountain rankings (cities, lakes, buildings...)
  const Hh = Math.pow(it.value / MAXV, ep.heightPow || 1) * 1.5, R = it.radius || .13, top = it.rank <= 3;   // heightPow < 1 keeps small values visible when the range is huge
  const g = new THREE.CylinderGeometry(R, R * 1.08, Hh + GROUND, 6).translate(0, (Hh - GROUND) / 2, 0), col = [], pos = g.attributes.position;   // base reaches sea level so columns on water or unhighlighted land don't float
  const c0 = new THREE.Color('#0d5d86'), c1 = new THREE.Color(top ? '#ffd24d' : '#7ff0ff');
  for (let i = 0; i < pos.count; i++) { const c = new THREE.Color().lerpColors(c0, c1, Math.pow(clamp(pos.getY(i) / Hh), 1.5)); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .35, metalness: .2, emissive: top ? '#6b4a00' : '#0a4a66', emissiveIntensity: .7 }));
  const grp = new THREE.Group(); grp.add(mesh); grp.position.copy(P(it.lon, it.lat)).setY(GROUND - .001);
  const pk = new THREE.Vector3(0, Hh, 0), color = top ? '#ffd24d' : '#7ff0ff';
  const dot = sprite(color, 1); dot.position.copy(pk); grp.add(dot);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, fog: false })); beam.position.copy(pk); grp.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ring.position.y = .012; grp.add(ring);
  const halo = sprite(it.rank === 1 ? '#ffcf70' : '#59c9ff', 0); halo.position.set(0, Hh * .55, 0); grp.add(halo);
  const r = rng(idx * 31 + 8), NP = 140, pv = []; for (let k = 0; k < NP; k++) { const a = r() * 6.28, sp = .25 + r() * .9; pv.push([Math.cos(a) * sp, .5 + r() * 1.6, Math.sin(a) * sp, r()]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, color: '#e8f7ff', size: .05, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending })); grp.add(pts);
  scene.add(grp);
  return { it, grp, mesh, Hh, R: R * 3.2, pk, dot, beam, ring, halo, clouds: [], pts, pv, base: grp.position.clone(), solo: ep.solo };   // episode-level `solo` (map units): columns closer than that hide while one is on screen
}

const pitchTex = (() => { const c = document.createElement('canvas'); c.width = 420; c.height = 272; const x = c.getContext('2d');
  for (let k = 0; k < 10; k++) { x.fillStyle = k % 2 ? '#2f9a48' : '#38ad52'; x.fillRect(k * 42, 0, 42, 272); }
  x.strokeStyle = '#f4fff4'; x.lineWidth = 5; x.strokeRect(8, 8, 404, 256); x.beginPath(); x.moveTo(210, 8); x.lineTo(210, 264); x.stroke();
  x.beginPath(); x.arc(210, 136, 38, 0, 6.3); x.stroke(); x.strokeRect(8, 66, 62, 140); x.strokeRect(350, 66, 62, 140); x.strokeRect(8, 104, 22, 64); x.strokeRect(390, 104, 22, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
function buildStadium(it, idx) {   // oval bowl with tiers, roof ring, pitch and floodlights; overall size follows the value (capacity)
  const BMN = ep.barMin || 0, f = clamp((it.value - BMN) / (MAXV - BMN)), Ro = (it.radius || .2) * lerp(.72, 1.12, Math.sqrt(f)), OV = 1.22, top = it.rank <= 3;
  const Hh = Ro * .5, seat = new THREE.Color(it.color || (top ? '#e0a52a' : '#2f8fd0')), seat2 = seat.clone().multiplyScalar(.62), wall = new THREE.Color('#9fb0c0'), dark = new THREE.Color('#3a4a5c');
  const mesh = new THREE.Group();
  // stands: lathe profile (radius, height) in units of Ro -> lower tier, walkway, upper tier, outer wall
  const prof = [[.5, .0], [.5, .06], [.7, .2], [.74, .2], [.74, .25], [.97, .44], [1.0, .44], [1.0, .0]].map(([r, y]) => new THREE.Vector2(r * Ro, y * Ro * (.5 / .44)));
  const bg = new THREE.LatheGeometry(prof, 72).toNonIndexed(), bp = bg.attributes.position, col = [];
  for (let i = 0; i < bp.count; i += 3) {   // colour per face: seat rows striped by height, concrete walls
    const cy = (bp.getY(i) + bp.getY(i + 1) + bp.getY(i + 2)) / 3 / Hh, cr = (Math.hypot(bp.getX(i), bp.getZ(i)) + Math.hypot(bp.getX(i + 1), bp.getZ(i + 1)) + Math.hypot(bp.getX(i + 2), bp.getZ(i + 2))) / 3 / Ro;
    const a = Math.atan2(bp.getZ(i) + bp.getZ(i + 1) + bp.getZ(i + 2), bp.getX(i) + bp.getX(i + 1) + bp.getX(i + 2));
    let c = wall; if (cr > .985) c = (Math.floor((a + Math.PI) / 6.2832 * 36) % 2) ? wall : dark; else if (cr > .51 && (cr < .7 || cr > .745)) c = (Math.floor((a + Math.PI) / 6.2832 * 24) % 6 === 0) ? wall : (cr < .7 ? seat : seat2); else if (cy < .15 && cr <= .51) c = dark;
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  }
  bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); bg.computeVertexNormals();
  const bowl = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .7, metalness: .05, side: THREE.DoubleSide, emissive: seat, emissiveIntensity: .04 })); bowl.scale.x = OV; mesh.add(bowl);
  // roof ring over the upper tier
  const rp = [[.8, .56], [1.06, .5], [1.06, .47], [.8, .53], [.8, .56]].map(([r, y]) => new THREE.Vector2(r * Ro, y * Ro * (.5 / .44)));
  const roof = new THREE.Mesh(new THREE.LatheGeometry(rp, 72), new THREE.MeshStandardMaterial({ color: '#b9c6d2', roughness: .7, metalness: .1, flatShading: true, side: THREE.DoubleSide })); roof.scale.x = OV; mesh.add(roof);
  for (let k = 0; k < 20; k++) { const a = k / 20 * 6.2832, m = new THREE.Mesh(new THREE.CylinderGeometry(Ro * .008, Ro * .008, Ro * .16, 4), new THREE.MeshStandardMaterial({ color: '#dfe8ef' })); m.position.set(Math.cos(a) * Ro * 1.0 * OV, Ro * .5, Math.sin(a) * Ro * 1.0); mesh.add(m); }
  // pitch
  const turf = new THREE.Mesh(new THREE.CircleGeometry(Ro * .5, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2a7f40', roughness: .9 })); turf.scale.x = OV; turf.position.y = Ro * .012; mesh.add(turf);
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(Ro * .86, Ro * .56).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pitchTex, roughness: .85, emissive: '#1d6b30', emissiveIntensity: .1 })); pitch.position.y = Ro * .02; mesh.add(pitch);
  // floodlights
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => { const l = sprite('#fff6d0', .7); l.scale.setScalar(Ro * .2); l.position.set(sx * Ro * .78 * OV, Ro * .66, sz * Ro * .78); mesh.add(l); });
  const grp = new THREE.Group(); grp.add(mesh); grp.rotation.y = (it.rot || 0) * Math.PI / 180; grp.position.copy(P(it.lon, it.lat)).setY(GROUND - .001);
  const pk = new THREE.Vector3(0, Hh * 1.25, 0), color = top ? '#ffd24d' : '#7ff0ff';
  const dot = sprite(color, 1); dot.position.copy(pk); dot.visible = false; grp.add(dot);   // no beam through the pitch
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, fog: false })); beam.position.copy(pk); beam.visible = false; grp.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ring.position.y = .012; grp.add(ring);
  const halo = sprite(it.rank === 1 ? '#ffcf70' : '#59c9ff', 0); halo.position.set(0, Hh * .55, 0); grp.add(halo);
  const r = rng(idx * 31 + 8), NP = 140, pv = []; for (let k = 0; k < NP; k++) { const a = r() * 6.28, sp = .25 + r() * .9; pv.push([Math.cos(a) * sp, .5 + r() * 1.6, Math.sin(a) * sp, r()]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, color: '#e8f7ff', size: .05, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending })); grp.add(pts);
  scene.add(grp);
  return { it, grp, mesh, Hh: Hh * 1.25, R: Ro * .8, pk, dot, beam, ring, halo, clouds: [], pts, pv, base: grp.position.clone(), stadium: Ro };
}
function buildDam(it, idx) {   // concrete arch dam in a rock gorge with its reservoir behind it; wall height follows the value
  const BMN = ep.barMin || 0, f = clamp((it.value - BMN) / (MAXV - BMN)), Rt = it.radius || .3, Hd = Rt * lerp(.55, 1.15, f), top = it.rank <= 3, seed = idx * 31 + 11;
  const sst = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mesh = new THREE.Group();
  // gorge terrain: local +x is downstream, the valley closes upstream so the reservoir is a basin
  const N = 56, g = new THREE.PlaneGeometry(2 * Rt, 2 * Rt, N, N).rotateX(-Math.PI / 2), pos = g.attributes.position, col = [];
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / Rt, v = pos.getZ(i) / Rt, r = Math.hypot(u, v), n = fbm(u * 3 + 7, v * 3 + 7, seed);
    const fl = 1 + 1.1 * Math.max(u, 0), env = sst(1 - r, 0, .4), valley = Math.max(sst(Math.abs(v) + .06 * (n - .5), (it.kind === 'embankment' ? .2 : .08) * fl, (it.kind === 'embankment' ? .64 : .42) * fl), sst(-u, .5, .8));   // embankment dams sit in a wider valley
    const h = Hd * 1.2 * env * valley * (.86 + .3 * n) * (1 - .4 * sst(u, .15, .9)) + .012 * n * env;
    pos.setY(i, h);
    const q = h / (Hd * 1.2), c = new THREE.Color().lerpColors(LAND, rock1, clamp(q / .2)); c.lerp(rock2, clamp((q - .3) / .7) * .7); c.lerp(warm, n * .35);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const tg = g.toNonIndexed(); tg.computeVertexNormals();
  mesh.add(new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .85, metalness: 0 })));
  // arch wall (convex towards the reservoir), thicker at the base
  // it.kind: default thin arch | 'gravity' (thick, almost straight concrete wall) | 'embankment' (broad sloped earth-and-rock fill, no concrete)
  const kind = it.kind || 'arch', emb = kind === 'embankment';
  const HA = emb ? .16 : kind === 'gravity' ? .24 : .62, Wc = (emb ? .72 : .5) * Rt, Rc = Wc / Math.sin(HA), ax = -.03 * Rt, cx = ax + Rc, tT = (emb ? .05 : .035) * Rt, tB = (emb ? .88 : kind === 'gravity' ? .3 : .1) * Rt;
  const lathe = (pts, half, mat) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 28, 1.5 * Math.PI - half, 2 * half), mat); m.position.x = cx; mesh.add(m); return m; };
  if (emb) {   // stepped fill: two benches on the downstream slope, a gentler slope into the reservoir
    const dn = y => Rc - tT - (tB - tT) * (1 - y), b = .035 * Rt;
    lathe([[dn(0), 0], [dn(.34) - b, Hd * .34], [dn(.34), Hd * .34], [dn(.68) - b, Hd * .68], [dn(.68), Hd * .68], [Rc - tT, Hd], [Rc + tT, Hd], [Rc + .45 * Rt, 0]], HA, new THREE.MeshStandardMaterial({ color: '#a8977a', roughness: .95, metalness: 0, flatShading: true, side: THREE.DoubleSide, emissive: '#4a3f30', emissiveIntensity: .25 }));
  } else lathe([[Rc - tB, 0], [Rc - tT, Hd], [Rc + tT, Hd], [Rc + tT * 1.4, 0]], HA, new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: .75, metalness: .05, flatShading: true, side: THREE.DoubleSide, emissive: '#5a6570', emissiveIntensity: .25 }));
  const accent = top ? '#ffd24d' : '#7ff0ff';
  lathe([[Rc - tT * 1.25, Hd], [Rc - tT * 1.25, Hd + tT * .5], [Rc + tT * 1.25, Hd + tT * .5], [Rc + tT * 1.25, Hd]], HA, new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: .8, roughness: .4, side: THREE.DoubleSide }));   // crest road, coloured by rank
  if (!emb) lathe([[Rc - tB - .004, .01], [Rc - tT - .004, Hd * .93]], .086 * Wc / Rc, new THREE.MeshStandardMaterial({ color: '#eaf8ff', emissive: '#9fdcff', emissiveIntensity: .7, roughness: .3, side: THREE.DoubleSide }));   // spillway water down the downstream face
  // reservoir surface, bounded by the wall's upstream face
  const sh = new THREE.Shape(), K = 20;
  const Ww = Math.min(Wc, .5 * Rt), HAw = Math.asin(Ww / (Rc + tT));
  for (let k = 0; k <= K; k++) { const a = -HAw + 2 * HAw * k / K, x = cx - (Rc + tT) * Math.cos(a), z = (Rc + tT) * Math.sin(a); k ? sh.lineTo(x, z) : sh.moveTo(x, z); }
  for (let k = 1; k < K; k++) { const a = Math.PI * k / K; sh.lineTo(-.02 * Rt - .68 * Rt * Math.sin(a), Ww * Math.cos(a)); }
  const water = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2aa3e6', emissive: '#0d6fb5', emissiveIntensity: .55, roughness: .15, metalness: .3, side: THREE.DoubleSide }));
  water.position.y = Hd * .9; mesh.add(water);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(Rt * .95, Rt * .07).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#58c4f5', emissive: '#1d8fd0', emissiveIntensity: .6, roughness: .2 }));
  river.position.set(Rt * .47, .02, 0); mesh.add(river);
  // face the downstream side towards where this item's camera orbit sits (see itemPose)
  const ca = it.camAngle != null ? it.camAngle : it.rank === 1 ? -2.48 : (-2.1 + idx * .47) + .16 * (idx % 2 ? -1 : 1);
  const grp = new THREE.Group(); grp.add(mesh); grp.rotation.y = -(ca + (it.rot != null ? it.rot * Math.PI / 180 : emb ? .5 : .3)); grp.position.copy(P(it.lon, it.lat)).setY(GROUND - .001);
  const pk = new THREE.Vector3(0, Hd * 1.2, 0);
  const dot = sprite(accent, 1); dot.position.copy(pk); dot.visible = false; grp.add(dot);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .9, fog: false })); beam.position.copy(pk); beam.visible = false; grp.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ring.position.y = .012; grp.add(ring);
  const halo = sprite(it.rank === 1 ? '#ffcf70' : '#59c9ff', 0); halo.position.set(0, Hd * .55, 0); grp.add(halo);
  const r = rng(idx * 31 + 8), NP = 140, pv = []; for (let k = 0; k < NP; k++) { const a = r() * 6.28, sp = .25 + r() * .9; pv.push([Math.cos(a) * sp, .5 + r() * 1.6, Math.sin(a) * sp, r()]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, color: '#e8f7ff', size: .05, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending })); grp.add(pts);
  scene.add(grp);
  return { it, grp, mesh, Hh: Hd * 1.2, R: Rt * .8, pk, dot, beam, ring, halo, clouds: [], pts, pv, base: grp.position.clone(), stadium: Rt * .8 * Math.max(1, Hd / (.95 * Rt)), el: .36, lift: Rt * .58, solo: 2.2 };   // tall walls get a little more distance so the gorge stays below the rank number; close neighbours hide while one is on screen
}
function buildBridge(it, idx) {   // suspension bridge over its own strait: two towers, sagging main cables, hangers, deck; span length is proportional to the value
  const Rt = it.radius || .3, top = it.rank <= 3, seed = idx * 31 + 17, accent = top ? '#ffd24d' : '#7ff0ff';
  const L = 1.9 * Rt * Math.pow(it.value / MAXV, ep.spanPow || 1),   /* spanPow < 1 keeps short spans readable when the longest is over twice the shortest */ S = .27 * L, Ht = .2 * L, yd = .06 * L, wd = .05 * L, Rd = L / 2 + S + .05;
  const sst = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mesh = new THREE.Group();
  // round diorama: water channel under the main span, a bank at each end (plane corners are pulled onto the circle)
  const N = 48, g = new THREE.PlaneGeometry(2 * Rd, 2 * Rd, N, N).rotateX(-Math.PI / 2), pos = g.attributes.position, col = [];
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z) / Rd; if (r > 1) { x /= r; z /= r; r = 1; pos.setX(i, x); pos.setZ(i, z); }
    const n = fbm(x * 9 + 3, z * 9 + 3, seed), shore = L / 2 + S * .25 + .05 * (n - .5) + .04 * Math.sin(z * 14 + idx);
    const h = yd * 1.05 * sst(Math.abs(x), shore, shore + S * .55) * sst(1 - r, 0, .1) * (.8 + .5 * n);
    pos.setY(i, h);
    const q = h / yd, c = new THREE.Color().lerpColors(LAND, rock1, clamp(q / .5) * .6); c.lerp(warm, n * .3); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const tg = g.toNonIndexed(); tg.computeVertexNormals();
  mesh.add(new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .85 })));
  const water = new THREE.Mesh(new THREE.CircleGeometry(Rd * .995, 56).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1c86d8', emissive: '#0a5fae', emissiveIntensity: .6, roughness: .15, metalness: .35 }));
  water.position.y = .004; mesh.add(water);
  const steel = new THREE.MeshStandardMaterial({ color: it.color || '#e6edf3', emissive: it.color || '#8fa3b5', emissiveIntensity: .3, roughness: .5, metalness: .2, flatShading: true });
  const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); mesh.add(m); return m; };
  // towers: two legs and cross beams, standing in the water
  const tw = .028 * L, zc = wd * .62;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(tw, Ht, tw, sx * L / 2, Ht / 2, sz * zc, steel);
    for (const y of [yd - tw * .7, Ht * .62, Ht * .97]) box(tw * .8, tw * .8, 2 * zc, sx * L / 2, y, 0, steel);
    box(tw * 2.2, tw * .9, 2 * zc + tw * 2.4, sx * L / 2, tw * .45, 0, new THREE.MeshStandardMaterial({ color: '#b9c4cd', roughness: .8, flatShading: true }));   // pier
  }
  // deck with a glowing roadway, coloured by rank
  box(L + 2 * S, .014 * L, wd, 0, yd, 0, new THREE.MeshStandardMaterial({ color: '#dfe6ec', emissive: '#56636f', emissiveIntensity: .35, roughness: .6, flatShading: true }));
  box(L + 2 * S, .004 * L, wd * .55, 0, yd + .009 * L, 0, new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: .9, roughness: .4 }));
  // main cables (parabola between the tower tops, straight backstays to the anchorages) + hangers
  const cab = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: .75, roughness: .4 }), ys = yd + .022 * L, cy = x => ys + (Ht - ys) * Math.pow(2 * x / L, 2), hp = [];
  for (const sz of [-1, 1]) {
    const z = sz * zc, mid = []; for (let k = 0; k <= 32; k++) { const x = -L / 2 + L * k / 32; mid.push(new THREE.Vector3(x, cy(x), z)); }
    mesh.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mid), 48, .0065 * L, 6), cab));
    for (const sx of [-1, 1]) mesh.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(sx * L / 2, Ht, z), new THREE.Vector3(sx * (L / 2 + S), yd, z)), 1, .0065 * L, 6), cab));
    for (let k = 1; k < 28; k++) { const x = -L / 2 + L * k / 28; hp.push(new THREE.Vector3(x, cy(x), z), new THREE.Vector3(x, yd, z)); }
    for (const sx of [-1, 1]) for (let k = 1; k < 7; k++) { const x = sx * (L / 2 + S * k / 7); hp.push(new THREE.Vector3(x, lerp(Ht, yd, k / 7), z), new THREE.Vector3(x, yd, z)); }
  }
  mesh.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(hp), new THREE.LineBasicMaterial({ color: '#eaf6ff', transparent: true, opacity: .85 })));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = sprite('#ff5a4d', .9); l.scale.setScalar(L * .05); l.position.set(sx * L / 2, Ht * 1.03, sz * zc); mesh.add(l); }   // aircraft warning lights
  const grp = new THREE.Group(); grp.add(mesh);
  grp.add(new THREE.Mesh(new THREE.CylinderGeometry(Rd, Rd, GROUND + .012, 56, 1, true).translate(0, -(GROUND + .012) / 2, 0), new THREE.MeshStandardMaterial({ color: '#0e3d4a', roughness: .9 })));   // plinth down to sea level, so a bridge placed over open water does not float
  // show the bridge side-on (three-quarter view) to where this item's camera orbit sits (see itemPose)
  const ca = it.camAngle != null ? it.camAngle : it.rank === 1 ? -2.48 : (-2.1 + idx * .47) + .16 * (idx % 2 ? -1 : 1);
  grp.rotation.y = Math.PI / 2 - (ca + (it.rot != null ? it.rot * Math.PI / 180 : .5)); grp.position.copy(P(it.lon, it.lat)).setY(GROUND + .012);   // just above the coastline outlines
  const pk = new THREE.Vector3(0, Ht * 1.1, 0);
  const dot = sprite(accent, 1); dot.position.copy(pk); dot.visible = false; grp.add(dot);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .9, fog: false })); beam.position.copy(pk); beam.visible = false; grp.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ring.position.y = .012; grp.add(ring);
  const halo = sprite(it.rank === 1 ? '#ffcf70' : '#59c9ff', 0); halo.position.set(0, Ht * .55, 0); grp.add(halo);
  const r = rng(idx * 31 + 8), NP = 140, pv = []; for (let k = 0; k < NP; k++) { const a = r() * 6.28, sp = .25 + r() * .9; pv.push([Math.cos(a) * sp, .5 + r() * 1.6, Math.sin(a) * sp, r()]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, color: '#e8f7ff', size: .05, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending })); grp.add(pts);
  scene.add(grp);
  return { it, grp, mesh, Hh: Ht * 1.1, R: Rd * .7, pk, dot, beam, ring, halo, clouds: [], pts, pv, base: grp.position.clone(), stadium: Rt * .8, el: .3, lift: Rt * .45, solo: 1.4 };
}
function buildCity(it, idx) {   // town on a rock plateau: plateau height follows the value (elevation), a cluster of lit houses and a few towers on the flat top
  const BMN = ep.barMin || 0, f = clamp((it.value - BMN) / (MAXV - BMN)), Rt = it.radius || .3, Hp = Rt * lerp(.45, 1.3, f), top = it.rank <= 3, seed = idx * 31 + 23, accent = top ? '#ffd24d' : '#7ff0ff';
  const sst = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mesh = new THREE.Group();
  // plateau: steep rocky flanks, flat top (plane corners are pulled onto the circle)
  const N = 56, g = new THREE.PlaneGeometry(2 * Rt, 2 * Rt, N, N).rotateX(-Math.PI / 2), pos = g.attributes.position, col = [];
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z) / Rt; if (r > 1) { x /= r; z /= r; r = 1; pos.setX(i, x); pos.setZ(i, z); }
    const n = fbm(x / Rt * 3 + 5, z / Rt * 3 + 5, seed), edge = .68 + .08 * (n - .5), q = sst(1 - r, 0, 1 - edge), h = Hp * (q * (.93 + .07 * sst(q, .9, 1)) + .05 * (n - .5) * q * (1 - q) * 4);
    pos.setY(i, h);
    const c = new THREE.Color().lerpColors(LAND, rock1, clamp(q / .25)); c.lerp(rock2, clamp((q - .2) / .6) * .85); c.lerp(warm, n * .35); if (q > .97) c.lerp(new THREE.Color('#5d8f6a'), .55);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const tg = g.toNonIndexed(); tg.computeVertexNormals();
  mesh.add(new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .85 })));
  // the town: houses with pitched roofs, a few taller blocks, lit windows
  const r = rng(seed), wall = new THREE.MeshStandardMaterial({ color: '#f1e7d6', emissive: '#ffcf7a', emissiveIntensity: .45, roughness: .7, flatShading: true }), roof = new THREE.MeshStandardMaterial({ color: '#c8553d', emissive: '#7a2a1a', emissiveIntensity: .35, roughness: .7, flatShading: true });
  const blk = new THREE.MeshStandardMaterial({ color: '#dfe6ec', emissive: accent, emissiveIntensity: .35, roughness: .6, flatShading: true }), Rc = Rt * .56, placed = [];
  for (let k = 0; k < 400 && placed.length < 60; k++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * Rc, x = Math.cos(a) * d, z = Math.sin(a) * d, w = Rt * (.05 + .035 * r());
    if (placed.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + w) * .8)) continue; placed.push([x, z, w]);
    const tall = d < Rc * .45 && r() < .35, h = tall ? w * (1.8 + 1.4 * r()) : w * (.6 + .4 * r()), rot = r() * 3.14;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * (tall ? 1 : 1.3)), tall ? blk : wall); b.position.set(x, Hp + h / 2, z); b.rotation.y = rot; mesh.add(b);
    if (!tall) { const rf = new THREE.Mesh(new THREE.ConeGeometry(w * .86, w * .5, 4).rotateY(Math.PI / 4).scale(1, 1, 1.3), roof); rf.position.set(x, Hp + h + w * .25, z); rf.rotation.y = rot; mesh.add(rf); }
  }
  for (let k = 0; k < 14; k++) { const p = placed[(k * 3) % placed.length], l = sprite('#ffd98a', .8); l.scale.setScalar(Rt * .09); l.position.set(p[0], Hp + p[2] * .7, p[1]); mesh.add(l); }   // street lights
  const rim = new THREE.Mesh(new THREE.TorusGeometry(Rc * 1.12, Rt * .008, 6, 64).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: .9 })); rim.position.y = Hp + Rt * .012; mesh.add(rim);   // ring road, coloured by rank
  const grp = new THREE.Group(); grp.add(mesh); grp.position.copy(P(it.lon, it.lat)).setY(GROUND - .001);
  const pk = new THREE.Vector3(0, Hp + Rt * .3, 0);
  const dot = sprite(accent, 1); dot.position.copy(pk); dot.visible = false; grp.add(dot);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .9, fog: false })); beam.position.copy(pk); beam.visible = false; grp.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ring.position.y = .012; grp.add(ring);
  const halo = sprite(it.rank === 1 ? '#ffcf70' : '#59c9ff', 0); halo.position.set(0, Hp * .55, 0); grp.add(halo);
  const r2 = rng(idx * 31 + 8), NP = 140, pv = []; for (let k = 0; k < NP; k++) { const a = r2() * 6.28, sp = .25 + r2() * .9; pv.push([Math.cos(a) * sp, .5 + r2() * 1.6, Math.sin(a) * sp, r2()]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, color: '#e8f7ff', size: .05, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending })); grp.add(pts);
  scene.add(grp);
  return { it, grp, mesh, Hh: Hp + Rt * .3, R: Rt * .8, pk, dot, beam, ring, halo, clouds: [], pts, pv, base: grp.position.clone(), stadium: Rt * .8, el: .34, lift: Rt * .5, solo: 3.6 };
}
function buildIsland(it, idx) {   // the island itself: its real coastline from the map data raised out of the sea, with a beach rim, shallow water and hills inside; drawn at true map scale, so bigger islands are bigger
  const top = it.rank <= 3, seed = idx * 31 + 29, accent = top ? '#ffd24d' : '#7ff0ff', c0 = P(it.lon, it.lat);
  const sst = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const want = [[it.lon, it.lat], ...(it.also || [])];   // `also`: points inside further map polygons that belong to the same island (Cyprus is two polygons in Natural Earth)
  const rings = map.filter(p => want.some(([lo, la]) => ringHas(p.ring, lo, la))).map(p => { const r = p.ring.map(([lo, la]) => { const q = P(lo, la); return [q.x - c0.x, q.z - c0.z]; }); if (r.length > 1 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 1e-6) r.pop(); return r; });
  if (!rings.length) throw new Error('island: no map polygon contains ' + it.name);
  const all = rings.flat(), same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 2e-3;
  // coast = ring edges that are not shared with another piece of the same island
  const coast = []; rings.forEach((r, k) => r.forEach((a, i) => { const b = r[(i + 1) % r.length]; if (!rings.some((o, j) => j !== k && o.some(q => same(q, a)) && o.some(q => same(q, b)))) coast.push([a, b]); }));
  const bx = all.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [9e9, 9e9, -9e9, -9e9]);
  const cx = (bx[0] + bx[2]) / 2, cz = (bx[1] + bx[3]) / 2, half = Math.max(bx[2] - bx[0], bx[3] - bx[1]) / 2, IG = .035, TOP = Math.min(.022, half * .06), Hr = half * .3;
  const inside = (x, z) => rings.some(r => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; } return c; });
  const dCoast = (x, z) => { let d = 9e9; for (const [a, b] of coast) { const ux = b[0] - a[0], uz = b[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1)); d = Math.min(d, Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t)); } return d; };
  const mesh = new THREE.Group();
  const flat = r => { const s = new THREE.Shape(); r.forEach(([x, z], i) => i ? s.lineTo(x, -z) : s.moveTo(x, -z)); return s; };
  // shallow water around the coast
  const sea = new THREE.MeshStandardMaterial({ color: '#27b3d6', emissive: '#0f86b8', emissiveIntensity: .55, roughness: .2, metalness: .2, transparent: true, opacity: .5, depthWrite: false });
  for (const r of rings) { const m = new THREE.Mesh(new THREE.ShapeGeometry(flat(r.map(([x, z]) => [cx + (x - cx) * 1.16, cz + (z - cz) * 1.16]))).rotateX(-Math.PI / 2), sea); m.position.y = -IG + .008; mesh.add(m); }
  // slab with the exact coastline: sand cliffs, green coastal plain on top
  const sand = new THREE.MeshStandardMaterial({ color: '#ead9a0', emissive: '#8a7a45', emissiveIntensity: .35, roughness: .8 }), plain = new THREE.MeshStandardMaterial({ color: '#4fae6a', emissive: '#1d5a34', emissiveIntensity: .3, roughness: .85 });
  for (const r of rings) mesh.add(new THREE.Mesh(new THREE.ExtrudeGeometry(flat(r), { depth: IG + TOP, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -IG, 0), [plain, sand]));
  // hills: a height field that rises with the distance from the coast (hidden under the slab top at the shore and outside)
  const N = 72, g = new THREE.PlaneGeometry(bx[2] - bx[0], bx[3] - bx[1], N, Math.max(8, Math.round(N * (bx[3] - bx[1]) / (bx[2] - bx[0])))).rotateX(-Math.PI / 2).translate(cx, 0, cz), pos = g.attributes.position, col = [];
  let dmax = 1e-6; const dd = new Float32Array(pos.count); for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); dd[i] = inside(x, z) ? dCoast(x, z) : 0; dmax = Math.max(dmax, dd[i]); }
  let pk = new THREE.Vector3(cx, TOP, cz), hm = 0; const green = new THREE.Color('#3f9a5c'), dry = new THREE.Color('#b9a56a');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), q = dd[i] / dmax, n = ridged(x / half * 2.2 + 3, z / half * 2.2 + 3, seed), n2 = fbm(x / half * 5, z / half * 5, seed + 4);
    const h = Hr * sst(q, .04, .85) * (.35 + .95 * n) * (.8 + .4 * n2);
    pos.setY(i, TOP * .8 + h); if (h > hm) { hm = h; pk.set(x, TOP + h, z); }
    const f = h / Hr, c = new THREE.Color().lerpColors(green, dry, clamp(f / .35) * .7); c.lerp(rock1, clamp((f - .3) / .4) * .8); c.lerp(rock2, clamp((f - .6) / .4)); c.lerp(warm, n2 * .25); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const ng = g.toNonIndexed(), np = ng.attributes.position, nc = ng.attributes.color, kp = [], kc = [];   // keep only the triangles that lie inside the coastline
  for (let i = 0; i < np.count; i += 3) { if (![0, 1, 2].every(k => inside(np.getX(i + k), np.getZ(i + k)))) continue; for (let k = 0; k < 3; k++) { kp.push(np.getX(i + k), np.getY(i + k), np.getZ(i + k)); kc.push(nc.getX(i + k), nc.getY(i + k), nc.getZ(i + k)); } }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(kp, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(kc, 3)); tg.computeVertexNormals();
  mesh.add(new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .85 })));
  // glowing coastline, coloured by rank
  const lp = []; for (const [a, b] of coast) lp.push(new THREE.Vector3(a[0], TOP + .003, a[1]), new THREE.Vector3(b[0], TOP + .003, b[1]));
  mesh.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: .95 })));
  const grp = new THREE.Group(); grp.add(mesh); grp.position.copy(c0).setY(IG);
  const Hh = TOP + hm;
  const dot = sprite(accent, 1); dot.position.copy(pk); dot.visible = false; grp.add(dot);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .9, fog: false })); beam.position.copy(pk); beam.visible = false; grp.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ring.position.set(cx, .03, cz); grp.add(ring);
  const halo = sprite(it.rank === 1 ? '#ffcf70' : '#59c9ff', 0); halo.position.set(cx, Hh * .55, cz); grp.add(halo);
  const r2 = rng(idx * 31 + 8), NP = 140, pv = []; for (let k = 0; k < NP; k++) { const a = r2() * 6.28, sp = .25 + r2() * .9; pv.push([Math.cos(a) * sp, .5 + r2() * 1.6, Math.sin(a) * sp, r2()]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, color: '#e8f7ff', size: .05, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending })); pts.position.set(cx, 0, cz); grp.add(pts);
  scene.add(grp);
  const base = grp.position.clone(); base.x += cx; base.z += cz;   // the camera orbits the middle of the island, not the lookup point
  return { it, grp, mesh, Hh, R: half * .8, pk: new THREE.Vector3(pk.x - cx, pk.y, pk.z - cz), dot, beam, ring, halo, clouds: [], pts, pv, base, stadium: Math.max(.16, Math.max((bx[2] - bx[0]) / 2, (bx[3] - bx[1]) / 2 * 1.3) * (it.fit || .8)), el: .72, lift: Math.max(half * .4, (bx[3] - bx[1]) / 2 * .75), solo: 2.6 };   // tall north-south islands need more distance than wide ones in a vertical frame
}
function buildRiver(it, idx) {   // the river itself: its real course (`path` [[lon, lat], ...] source -> mouth, see tools/river_path.py) as a glowing ribbon on the map at true map scale, widening towards the mouth, drawn from source to mouth with light running downstream
  const top = it.rank <= 3, accent = top ? '#ffd24d' : '#7ff0ff', c0 = P(it.lon, it.lat);   // lat/lon = the mouth (the outro pin lands there)
  const raw = it.path.map(([lo, la]) => { const q = P(lo, la); return [q.x - c0.x, q.z - c0.z]; });
  // camera fit: seen from `camAngle` (default: from the south, north up), the course must fit the free window between the rank number and the name card
  const ang = it.camAngle != null ? it.camAngle : Math.PI / 2, el = .85, vx = -Math.cos(ang), vz = -Math.sin(ang), rx = -vz, rz = vx;
  let r0 = 9e9, r1 = -9e9, d0 = 9e9, d1 = -9e9; for (const [x, z] of raw) { const a = x * rx + z * rz, b = x * vx + z * vz; r0 = Math.min(r0, a); r1 = Math.max(r1, a); d0 = Math.min(d0, b); d1 = Math.max(d1, b); }
  const dist = Math.max(4.6 * (r1 - r0), 7.2 * (d1 - d0), 3) * (it.fit || 1), cr = (r0 + r1) / 2, cd = (d0 + d1) / 2, cx = cr * rx + cd * vx, cz = cr * rz + cd * vz;
  const w0 = .0052 * dist;   // ribbon width follows the camera distance, so every river reads the same on screen and longer rivers are wider on the overview
  // resample evenly and smooth, so meanders tighter than the ribbon is wide do not fold over themselves
  const step = w0 * .4, pts = [raw[0]]; let carry = 0;
  for (let i = 0; i + 1 < raw.length; i++) { const [ax, az] = raw[i], [bx, bz] = raw[i + 1], L = Math.hypot(bx - ax, bz - az); let s = step - carry; while (s <= L) { pts.push([ax + (bx - ax) * s / L, az + (bz - az) * s / L]); s += step; } carry = L - (s - step); }
  pts.push(raw[raw.length - 1]);
  for (let pass = 0; pass < 3; pass++) for (let i = 1; i + 1 < pts.length; i++) pts[i] = [(pts[i - 1][0] + 2 * pts[i][0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * pts[i][1] + pts[i + 1][1]) / 4];
  const n = pts.length, mesh = new THREE.Group(), strips = [];
  const strip = (wk, y, mat, order) => { const pos = [], ix = [];
    for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, u = i / (n - 1), hw = w0 * wk * (.3 + .7 * Math.pow(u, .7)) / 2;
      pos.push(pts[i][0] - tz / l * hw, y, pts[i][1] + tx / l * hw, pts[i][0] + tz / l * hw, y, pts[i][1] - tx / l * hw); if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.renderOrder = order; m.frustumCulled = false; mesh.add(m); strips.push(g); };
  const mat = (color, opacity, add) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
  strip(3.4, w0 * .10, mat('#1c8dff', .30, true), 1);    // glow on the land
  strip(1.25, w0 * .16, mat('#06284f', .95, false), 2);  // dark banks, so the water separates from the land
  strip(1, w0 * .22, mat('#35b8ff', 1, false), 3);       // water
  strip(.36, w0 * .28, mat('#dff8ff', .95, false), 4);   // bright thread down the middle
  const src = sprite('#ffffff', .95); src.position.set(pts[0][0], w0 * .5, pts[0][1]); src.scale.setScalar(w0 * 4.5); mesh.add(src);   // the source
  const flow = []; for (let k = 0; k < 16; k++) { const s = sprite('#ffffff', 0); s.scale.setScalar(w0 * 3.2); mesh.add(s); flow.push(s); }   // light running downstream
  const reveal = (a, t) => { const seg = Math.floor((n - 1) * clamp(a)); for (const g of strips) g.setDrawRange(0, seg * 6);
    flow.forEach((s, k) => { const u = (t * .11 + k / flow.length) % 1, i = Math.min(n - 1, Math.floor(u * (n - 1))); s.position.set(pts[i][0], w0 * .45, pts[i][1]); s.material.opacity = u < a ? .85 * Math.sin(u * Math.PI) ** .5 : 0; }); };
  const grp = new THREE.Group(); grp.add(mesh); grp.position.copy(c0).setY(GROUND);
  const Hh = w0 * .6;
  const dot = sprite(accent, 1); dot.position.set(0, Hh, 0); grp.add(dot);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .9, fog: false })); beam.position.set(0, Hh, 0); grp.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ring.position.y = .012; grp.add(ring);   // ripples out from the mouth
  const halo = sprite(it.rank === 1 ? '#ffcf70' : '#59c9ff', 0); halo.position.set(cx, .05, cz); halo.material.depthTest = false; grp.add(halo);   // low over flat land: without this the map cuts the glow in half
  const r2 = rng(idx * 31 + 8), NP = 140, pv = []; for (let k = 0; k < NP; k++) { const a = r2() * 6.28, sp = .25 + r2() * .9; pv.push([Math.cos(a) * sp, .5 + r2() * 1.6, Math.sin(a) * sp, r2()]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const ptsM = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, color: '#e8f7ff', size: .05, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending })); grp.add(ptsM);
  scene.add(grp);
  const base = grp.position.clone(); base.x += cx; base.z += cz;   // the camera looks at the middle of the course, not at the mouth
  return { it, grp, mesh, Hh, R: Math.max(r1 - r0, d1 - d0) * .22, pk: new THREE.Vector3(-cx, Hh, -cz), dot, beam, ring, halo, clouds: [], pts: ptsM, pv, base, stadium: (dist - .8) / 11, el, ang, lift: .052 * dist, solo: 1e9, reveal };   // solo: only the river being told is on screen; all ten return for the outro
}
function buildLake(it, idx) {   // the lake itself: its real shoreline (`shape` [[[lon, lat], ...], ...] and island `holes`, see tools/lake_shape.py) as water set into the map at true map scale: sand shore, shallow rim fading to deep blue, islands, forest around it, a few sailing boats
  const top = it.rank <= 3, seed = idx * 31 + 37, accent = top ? '#ffd24d' : '#7ff0ff', c0 = P(it.lon, it.lat), r = rng(seed);
  const sst = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const loc = ring => ring.map(([lo, la]) => { const q = P(lo, la); return [q.x - c0.x, q.z - c0.z]; });
  const rings = it.shape.map(loc), holes = (it.holes || []).map(loc), all = rings.flat();
  const bx = all.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [9e9, 9e9, -9e9, -9e9]);
  const cx = (bx[0] + bx[2]) / 2, cz = (bx[1] + bx[3]) / 2, half = Math.max(bx[2] - bx[0], bx[3] - bx[1]) / 2;
  const inRing = (q, x, z) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; } return c; };
  const inside = (x, z) => rings.some(q => inRing(q, x, z)) && !holes.some(q => inRing(q, x, z));
  const shore = []; for (const q of [...rings, ...holes]) q.forEach((a, i) => shore.push([a, q[(i + 1) % q.length]]));
  const dShore = (x, z) => { let d = 9e9; for (const [a, b] of shore) { const ux = b[0] - a[0], uz = b[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1)); d = Math.min(d, Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t)); } return d; };
  const flat = q => { const s = new THREE.Shape(); q.forEach(([x, z], i) => i ? s.lineTo(x, -z) : s.moveTo(x, -z)); return s; };
  const waterShape = q => { const s = flat(q); for (const h of holes) if (inRing(q, h[0][0], h[0][1])) { const pth = new THREE.Path(); h.forEach(([x, z], i) => i ? pth.lineTo(x, -z) : pth.moveTo(x, -z)); s.holes.push(pth); } return s; };
  // the lake on the map before (and under) its marker: quiet dark water, so the overview already shows where the lakes are
  for (const q of rings) { const m = new THREE.Mesh(new THREE.ShapeGeometry(waterShape(q)).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#0d4a8a', roughness: .25, metalness: .35 })); m.position.copy(c0).setY(GROUND + .0015); scene.add(m); }
  const mesh = new THREE.Group(), SH = new THREE.Color('#45cdf2'), DP = new THREE.Color('#0e56b8');
  // sand shore: a band along every shoreline (the water covers its inner half)
  { const wb = clamp(half * .035, .006, .03), pos = []; for (const [a, b] of shore) { const ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz) || 1, nx = -uz / l * wb, nz = ux / l * wb, ex = ux / l * wb * .5, ez = uz / l * wb * .5;
      pos.push(a[0] - ex + nx, 0, a[1] - ez + nz, b[0] + ex + nx, 0, b[1] + ez + nz, b[0] + ex - nx, 0, b[1] + ez - nz, a[0] - ex + nx, 0, a[1] - ez + nz, b[0] + ex - nx, 0, b[1] + ez - nz, a[0] - ex - nx, 0, a[1] - ez - nz); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#f0e2ae', emissive: '#8a7a45', emissiveIntensity: .45, roughness: .8, side: THREE.DoubleSide })); m.position.y = .001; mesh.add(m); }
  // islands: green, with the sand band as their beach
  for (const h of holes) { const m = new THREE.Mesh(new THREE.ShapeGeometry(flat(h)).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3f9a5c', emissive: '#1d5a34', emissiveIntensity: .35, roughness: .85 })); m.position.y = .0005; mesh.add(m); }
  // water with the exact shoreline (shallow colour) ...
  const wmat = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: .18, metalness: .3, emissive: '#0a4f9a', emissiveIntensity: .55 }, o));
  for (const q of rings) { const m = new THREE.Mesh(new THREE.ShapeGeometry(waterShape(q)).rotateX(-Math.PI / 2), wmat({ color: SH })); m.position.y = .002; mesh.add(m); }
  // ... and a grid on top that darkens with the distance from the shore, so the lake has depth
  const w = bx[2] - bx[0], h = bx[3] - bx[1], N = 84, nx = Math.max(8, Math.round(N * w / Math.max(w, h))), nz = Math.max(8, Math.round(N * h / Math.max(w, h)));
  const g = new THREE.PlaneGeometry(w, h, nx, nz).rotateX(-Math.PI / 2).translate(cx, .003, cz), pos = g.attributes.position, dd = new Float32Array(pos.count), col = []; let dmax = 1e-6; const deepPts = [];
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); dd[i] = inside(x, z) ? dShore(x, z) : -1; dmax = Math.max(dmax, dd[i]); }
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), q = Math.max(0, dd[i]) / dmax, n = fbm(x / half * 6 + 2, z / half * 6 + 2, seed), c = new THREE.Color().lerpColors(SH, DP, sst(q, .0, .55) * (.85 + .3 * (n - .5))); col.push(c.r, c.g, c.b); if (q > .22) deepPts.push([x, z, q]); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  { const ng = g.toNonIndexed(), np = ng.attributes.position, nc = ng.attributes.color, kp = [], kc = [], cell = Math.max(w / nx, h / nz);
    for (let i = 0; i < np.count; i += 3) { if (![0, 1, 2].every(k => inside(np.getX(i + k), np.getZ(i + k)) && dShore(np.getX(i + k), np.getZ(i + k)) > cell * .15)) continue; for (let k = 0; k < 3; k++) { kp.push(np.getX(i + k), np.getY(i + k), np.getZ(i + k)); kc.push(nc.getX(i + k), nc.getY(i + k), nc.getZ(i + k)); } }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(kp, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(kc, 3)); tg.computeVertexNormals();
    mesh.add(new THREE.Mesh(tg, wmat({ vertexColors: true }))); }
  // optional stylised islets (`islets`: count) for island-filled lakes whose map outline is one sheet of water (Saimaa)
  const isl = new THREE.MeshStandardMaterial({ color: '#3f9a5c', emissive: '#1d5a34', emissiveIntensity: .35, roughness: .85, flatShading: true });
  for (let k = 0, n = 0; k < 4000 && n < (it.islets || 0); k++) { const x = bx[0] + r() * w, z = bx[1] + r() * h; if (!inside(x, z)) continue; const d = dShore(x, z), rad = half * (.012 + .022 * r()); if (d < rad * 1.3) continue;
    const m = new THREE.Mesh(new THREE.ConeGeometry(rad, rad * .5, 7), isl); m.scale.set(1 + r() * .9, 1, 1); m.rotation.y = r() * 3.14; m.position.set(x, .003 + rad * .25, z); mesh.add(m); n++; }
  // forest around the shore and on the islands
  { const th = clamp(half * .05, .012, .034), band = Math.max(.03, half * .13), cum = []; let L = 0; for (const [a, b] of shore) { L += Math.hypot(b[0] - a[0], b[1] - a[1]); cum.push(L); }
    const list = [], m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion();
    for (let k = 0; k < 2600 && list.length < 520; k++) { const u = r() * L, e = shore[cum.findIndex(c => c >= u)], t = r(), ux = e[1][0] - e[0][0], uz = e[1][1] - e[0][1], l = Math.hypot(ux, uz) || 1, off = (.012 + band * r() * r()) * (r() > .5 ? 1 : -1);
      const x = e[0][0] + ux * t - uz / l * off, z = e[0][1] + uz * t + ux / l * off; if (inside(x, z) || dShore(x, z) < .008) continue;
      const hh = th * (.6 + .8 * r()); list.push(m4.clone().compose(new THREE.Vector3(x, 0, z), q4, new THREE.Vector3(hh * .42, hh, hh * .42))); }
    const im = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: '#2c8a57', emissive: '#12402a', emissiveIntensity: .4, roughness: .9, flatShading: true }), list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m)); mesh.add(im); }
  // sailing boats and glints on the deep water
  const boats = [], glints = [], bs = clamp(half * .05, .014, .04), white = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#cfe9ff', emissiveIntensity: .6, roughness: .5, flatShading: true });
  for (let k = 0; k < 6 && deepPts.length; k++) { const [x, z] = deepPts[Math.floor(r() * deepPts.length)], b = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(bs * 1.1, bs * .16, bs * .34), white); hull.position.y = bs * .08; b.add(hull);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(bs * .36, bs * 1.15, 3), white); sail.position.y = bs * .74; sail.scale.z = .25; b.add(sail);
    b.position.set(x, .004, z); b.rotation.y = r() * 6.28; b.userData = { x, z, a: r() * 6.28, sp: (.25 + r() * .3) * (r() > .5 ? 1 : -1), rad: Math.min(dShore(x, z) * .5, bs * 1.6) }; mesh.add(b); boats.push(b); }
  for (let k = 0; k < 14 && deepPts.length; k++) { const [x, z] = deepPts[Math.floor(r() * deepPts.length)], s = sprite('#ffffff', 0); s.position.set(x, .012, z); s.scale.setScalar(clamp(half * .09, .03, .1)); s.userData = r() * 6.28; mesh.add(s); glints.push(s); }
  const tick = t => { boats.forEach(b => { const d = b.userData, a = d.a + t * d.sp; b.position.set(d.x + Math.cos(a) * d.rad, .004, d.z + Math.sin(a) * d.rad); b.rotation.y = -a - Math.PI / 2 * Math.sign(d.sp); }); glints.forEach(s => { s.material.opacity = .75 * Math.pow(Math.max(0, Math.sin(t * 2.3 + s.userData)), 6); }); };
  // glowing shoreline, coloured by rank
  const lp = []; for (const q of rings) q.forEach((a, i) => { const b = q[(i + 1) % q.length]; lp.push(new THREE.Vector3(a[0], .005, a[1]), new THREE.Vector3(b[0], .005, b[1])); });
  mesh.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: .95 })));
  const grp = new THREE.Group(); grp.add(mesh); grp.position.copy(c0).setY(GROUND + .003);
  const Hh = .03;
  const dot = sprite(accent, 1); dot.position.set(cx, Hh, cz); dot.visible = false; grp.add(dot);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .9, fog: false })); beam.position.set(cx, Hh, cz); beam.visible = false; grp.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ring.position.set(cx, .03, cz); grp.add(ring);
  const halo = sprite(it.rank === 1 ? '#ffcf70' : '#59c9ff', 0); halo.position.set(cx, .05, cz); halo.material.depthTest = false; grp.add(halo);
  const r2 = rng(idx * 31 + 8), NP = 140, pv = []; for (let k = 0; k < NP; k++) { const a = r2() * 6.28, sp = .25 + r2() * .9; pv.push([Math.cos(a) * sp, .5 + r2() * 1.6, Math.sin(a) * sp, r2()]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, color: '#e8f7ff', size: .05, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending })); pts.position.set(cx, 0, cz); grp.add(pts);
  scene.add(grp);
  const base = grp.position.clone(); base.x += cx; base.z += cz;   // the camera looks at the middle of the lake, not at the lookup point
  const dist = Math.max(6.8 * h, 5 * w, 2.4) * (it.fit || 1);   // camera distance that fits the lake into the free window between the rank number and the name card (`fit` > 1 = further away)
  return { it, grp, mesh, Hh, R: half * .8, pk: new THREE.Vector3(0, Hh, 0), dot, beam, ring, halo, clouds: [], pts, pv, base, stadium: (dist - .8) / 11, el: .8, ang: Math.PI / 2, lift: .058 * dist, solo: 2.4, tick, flat: true };   // seen from the south, north up, like the rivers; bright neighbours hide while one is on screen (their quiet map outline stays)
}
function lighthouseTex(pattern, c1, c2) {   // daymark painted on the tower: u runs around it, v from the ground (0) to the gallery (1)
  const w = 256, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h);
  const A = new THREE.Color(c1), B = new THREE.Color(c2 || c1), fr = v => v - Math.floor(v);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i / w, v = 1 - j / h; let b = false;
    if (pattern === 'spiral') b = fr(u * 2 + v * 3.2) < .5;                                   // barber-pole stripes (Cape Hatteras, St. Augustine)
    else if (pattern === 'bands') b = Math.floor(v * 4) % 2 === 1;                            // four horizontal bands (Fire Island)
    else if (pattern === 'halves') b = v > .5;                                                // two-tone (Barnegat)
    else if (pattern === 'midband') b = v > .36 && v < .64;                                   // one band round the middle (Absecon)
    else if (pattern === 'diamonds') b = (Math.floor(u * 2 + v * 2.5) + Math.floor(u * 2 - v * 2.5 + 8)) % 2 === 0;   // diagonal checkers (Cape Lookout)
    else if (pattern === 'checker') b = (Math.floor(u * 8) + (v > .5 ? 1 : 0)) % 2 === 0;      // faces alternate, flipped half-way up (Cape Henry)
    const q = b ? B : A, n = pattern === 'solid' ? .9 + .1 * hash(i >> 2, j >> 2, 3) : 1, k = (j * w + i) * 4;   // unpainted brick gets a little grain
    im.data[k] = q.r * 255 * n; im.data[k + 1] = q.g * 255 * n; im.data[k + 2] = q.b * 255 * n; im.data[k + 3] = 255;
  }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;   // colours are written as linear values, so no sRGB flag
}
function buildLighthouse(it, idx) {   // lighthouse on its own sandy point: tapered tower painted with the real daymark (`pattern` + `colors`), gallery, lit lantern room and two turning beams; tower height is proportional to the value
  const Rt = it.radius || .3, top = it.rank <= 3, seed = idx * 31 + 37, accent = top ? '#ffd24d' : '#7ff0ff';
  const HM = 2.1 * Rt, Ht = HM * it.value / MAXV, rb = .085 * HM, rt = rb * .56, Rd = Rt * .95, yb = .035 * Rt, sides = it.sides || 40;
  const sst = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mesh = new THREE.Group();
  // sandy point with dune grass in a round patch of sea (plane corners are pulled onto the circle)
  const N = 48, g = new THREE.PlaneGeometry(2 * Rd, 2 * Rd, N, N).rotateX(-Math.PI / 2), pos = g.attributes.position, col = [], sand = new THREE.Color('#d9c692'), grass = new THREE.Color('#5f8f5a');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z) / Rd; if (r > 1) { x /= r; z /= r; r = 1; pos.setX(i, x); pos.setZ(i, z); }
    const a = Math.atan2(z, x), n = fbm(x / Rt * 4 + 3, z / Rt * 4 + 3, seed), shore = .62 + .16 * (fbm(Math.cos(a) * 1.4 + 5, Math.sin(a) * 1.4 + 5, seed) - .5) + .2 * sst(Math.cos(a - 1.1), .2, 1);
    const q = sst(shore - r, 0, .2), h = -.004 + (yb + .004) * q + .03 * Rt * (n - .5) * q * sst(r, .22, .4);
    pos.setY(i, h);
    const c = new THREE.Color().lerpColors(new THREE.Color('#bfae7c'), sand, q); c.lerp(grass, sst(n, .5, .62) * q * sst(r, .2, .3) * .8); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const tg = g.toNonIndexed(); tg.computeVertexNormals();
  mesh.add(new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .9 })));
  const water = new THREE.Mesh(new THREE.CircleGeometry(Rd * .995, 56).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1c86d8', emissive: '#0a5fae', emissiveIntensity: .6, roughness: .15, metalness: .35 })); water.position.y = .003; mesh.add(water);
  const cyl = (r1, r0, h, y, mat, seg = 32, open = false) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open), mat); m.position.y = y + h / 2; mesh.add(m); return m; };
  const dark = new THREE.MeshStandardMaterial({ color: it.lantern || '#20242b', emissive: it.lantern || '#000000', emissiveIntensity: .35, roughness: .5, metalness: .3, flatShading: true });
  const white = new THREE.MeshStandardMaterial({ color: '#f1f4f6', emissive: '#aab4bd', emissiveIntensity: .35, roughness: .6, flatShading: true });
  const [c1, c2] = it.colors || ['#f4f4f0', '#17181b'];
  if (it.kind === 'skeletal') {   // iron skeleton tower: a central stair cylinder inside eight braced legs (Cape Charles)
    const iron = new THREE.MeshStandardMaterial({ color: c1, emissive: c1, emissiveIntensity: .3, roughness: .5, metalness: .2, flatShading: true });
    cyl(rt * .5, rt * .5, Ht, yb, iron, 12);
    const R0 = rb * 1.9, R1 = rt * 1.05, lv = 7, rad = k => lerp(R0, R1, k / lv), yy = k => yb + Ht * k / lv;
    const strut = (a, b, w) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(w, w, a.distanceTo(b), 5), iron); m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); mesh.add(m); };
    const pt = (j, k) => new THREE.Vector3(Math.cos(j / 8 * 6.2832) * rad(k), yy(k), Math.sin(j / 8 * 6.2832) * rad(k));
    for (let j = 0; j < 8; j++) { strut(pt(j, 0), pt(j, lv), rb * .075); for (let k = 0; k < lv; k++) { strut(pt(j, k + 1), pt(j + 1, k + 1), rb * .04); strut(pt(j, k), pt(j + 1, k + 1), rb * .028); strut(pt(j + 1, k), pt(j, k + 1), rb * .028); } }
  } else {
    const tex = lighthouseTex(it.pattern || 'solid', c1, c2);
    cyl(rt, rb, Ht, yb, new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .28, roughness: .75, flatShading: sides < 12 }), sides);
    cyl(rb * 1.12, rb * 1.3, Ht * .055, yb, new THREE.MeshStandardMaterial({ color: it.base || '#b9b3a6', emissive: it.base || '#5a564e', emissiveIntensity: .25, roughness: .8, flatShading: true }), it.sides || 8);   // plinth
    for (let k = 1; k < 6; k++) { const wdw = new THREE.Mesh(new THREE.BoxGeometry(rb * .16, Ht * .035, rb * .1), dark), a = k * 2.2, rr = lerp(rb, rt, k / 6.3); wdw.position.set(Math.cos(a) * rr, yb + Ht * k / 6.3, Math.sin(a) * rr); wdw.rotation.y = -a + Math.PI / 2; mesh.add(wdw); }   // stair windows
  }
  // gallery, lantern room, roof
  const yg = yb + Ht, hl = .07 * HM, rl = rt * .72;
  cyl(rt * 1.55, rt * 1.2, hl * .22, yg - hl * .22, dark, 24);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(rt * 1.5, rb * .03, 5, 32).rotateX(Math.PI / 2), dark); rail.position.y = yg + hl * .3; mesh.add(rail);
  for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832, m = new THREE.Mesh(new THREE.CylinderGeometry(rb * .02, rb * .02, hl * .3, 4), dark); m.position.set(Math.cos(a) * rt * 1.5, yg + hl * .15, Math.sin(a) * rt * 1.5); mesh.add(m); }
  cyl(rl, rl, hl, yg, new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd66b', emissiveIntensity: 1.5, roughness: .2 }), 12);   // glass, lit from inside
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832, m = new THREE.Mesh(new THREE.CylinderGeometry(rb * .03, rb * .03, hl, 4), dark); m.position.set(Math.cos(a) * rl * 1.02, yg + hl / 2, Math.sin(a) * rl * 1.02); mesh.add(m); }   // glazing bars
  cyl(.02 * rl, rl * 1.18, hl * .6, yg + hl, dark, 12);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(rl * .22, 8, 6), dark); ball.position.y = yg + hl * 1.62; mesh.add(ball);
  const yl = yg + hl * .5, lamp = sprite('#fff1b8', .95); lamp.position.y = yl; lamp.scale.setScalar(HM * .2); mesh.add(lamp);
  // two beams sweeping round
  const rot = new THREE.Group(); rot.position.y = yl; mesh.add(rot); const BL = Rt * 2.3;
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(hl * .95, hl * .12, BL, 14, 1, true).rotateZ(Math.PI / 2 * sx).translate(-sx * BL / 2, 0, 0), new THREE.MeshBasicMaterial({ color: '#ffe9a6', transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); rot.add(b); }
  const tick = t => { rot.rotation.y = t * 1.1 + idx; lamp.material.opacity = .8 + .15 * Math.sin(t * 2.2 + idx); };
  // keeper's house
  { const hw = Rt * .15, wall = new THREE.MeshStandardMaterial({ color: '#f1ece0', emissive: '#ffcf7a', emissiveIntensity: .3, roughness: .7, flatShading: true }), roof = new THREE.MeshStandardMaterial({ color: '#b5493a', emissive: '#6a2318', emissiveIntensity: .3, roughness: .7, flatShading: true });
    const hx = -Rt * .2, hz = Rt * .24, b = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.5, hw * .6, hw), wall); b.position.set(hx, yb + hw * .3, hz); b.rotation.y = .5; mesh.add(b);
    const rf = new THREE.Mesh(new THREE.CylinderGeometry(hw * .62, hw * .62, hw * 1.56, 3).rotateZ(Math.PI / 2).scale(1, .55, 1), roof); rf.position.set(hx, yb + hw * .6 + hw * .17, hz); rf.rotation.y = .5; mesh.add(rf); }
  const grp = new THREE.Group(); grp.add(mesh);
  grp.add(new THREE.Mesh(new THREE.CylinderGeometry(Rd, Rd, GROUND + .012, 56, 1, true).translate(0, -(GROUND + .012) / 2, 0), new THREE.MeshStandardMaterial({ color: '#0e3d4a', roughness: .9 })));   // plinth down to sea level
  grp.position.copy(P(it.lon, it.lat)).setY(GROUND + .012);
  const Hh = yb + Ht + hl * 1.8, pk = new THREE.Vector3(0, Hh, 0);
  const dot = sprite(accent, 1); dot.position.copy(pk); dot.visible = false; grp.add(dot);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .9, fog: false })); beam.position.copy(pk); beam.visible = false; grp.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ring.position.y = .012; grp.add(ring);
  const halo = sprite(it.rank === 1 ? '#ffcf70' : '#59c9ff', 0); halo.position.set(0, Hh * .55, 0); grp.add(halo);
  const r2 = rng(idx * 31 + 8), NP = 140, pv = []; for (let k = 0; k < NP; k++) { const a = r2() * 6.28, sp = .25 + r2() * .9; pv.push([Math.cos(a) * sp, .5 + r2() * 1.6, Math.sin(a) * sp, r2()]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, color: '#e8f7ff', size: .05, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending })); grp.add(pts);
  scene.add(grp);
  return { it, grp, mesh, Hh, R: Rt * .8, pk, dot, beam, ring, halo, clouds: [], pts, pv, base: grp.position.clone(), stadium: Rt * 1.35, el: .2, lift: Rt * .45, solo: 40, tick };   // close neighbours hide while one is on screen
}
const runwayTex = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#2a2f36'; x.fillRect(0, 0, 1024, 64); x.fillStyle = '#f3f5f6';
  x.fillRect(0, 2, 1024, 2); x.fillRect(0, 60, 1024, 2);   // edge lines
  for (let k = 0; k < 6; k++) { x.fillRect(16, 9 + k * 8.4, 54, 4.5); x.fillRect(954, 9 + k * 8.4, 54, 4.5); }   // threshold "piano keys"
  for (const sx of [96, 890]) { x.fillRect(sx, 14, 38, 9); x.fillRect(sx, 41, 38, 9); }   // aiming-point marks
  for (let k = 0; k < 15; k++) x.fillRect(170 + k * 47, 30, 28, 4);   // centre line
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
function buildAirport(it, idx) {   // airport on its own round airfield: runways with painted markings and edge lights, apron, terminal with parked airliners, a control tower and a jet taking off; tower height, terminal length, the number of runways and of parked jets follow the value
  const BMN = ep.barMin || 0, f = clamp((it.value - BMN) / (MAXV - BMN)), sf = Math.sqrt(f), Rt = it.radius || .27, top = it.rank <= 3, accent = top ? '#ffd24d' : '#7ff0ff', seed = idx * 31 + 41;
  const Rd = Rt, yb = .006 * Rt + .002, nr = it.runways || (f > .45 ? 3 : f > .08 ? 2 : 1);
  const mesh = new THREE.Group(), std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, flatShading: true, ...o });
  const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w * Rt, h * Rt, d * Rt), mat); m.position.set(x * Rt, yb + (y + h / 2) * Rt, z * Rt); mesh.add(m); return m; };
  // airfield: mown grass, patchy
  { const g = new THREE.CircleGeometry(Rd, 64).rotateX(-Math.PI / 2), pos = g.attributes.position, col = [], g1 = new THREE.Color('#4e8a4c'), g2 = new THREE.Color('#7fa659');
    for (let i = 0; i < pos.count; i++) { const c = new THREE.Color().lerpColors(g1, g2, fbm(pos.getX(i) / Rt * 3 + 2, pos.getZ(i) / Rt * 3 + 2, seed)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, emissive: '#234a26', emissiveIntensity: .25 })); m.position.y = yb; mesh.add(m); }
  // runways (x runs along them), taxiways, apron
  const tarmac = std('#4a515b'), concrete = std('#99a2ab', { emissive: '#3c4650', emissiveIntensity: .3 });
  const rws = [[.5, 1.5], [-.58, 1.4], [.76, 1.05]].slice(0, nr), lights = [];
  for (const [z, L] of rws) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(L * Rt, .1 * Rt).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: runwayTex, roughness: .7, emissive: '#ffffff', emissiveMap: runwayTex, emissiveIntensity: .22 })); m.position.set(0, yb + .004 * Rt + .001, z * Rt); mesh.add(m);
    for (let k = 0; k <= 14; k++) for (const s of [-1, 1]) lights.push((k / 14 - .5) * L * Rt, yb + .012 * Rt, (z + s * .062) * Rt);
  }
  box(1.02, .003, .36, 0, 0, .14, concrete);   // apron in front of the terminal
  box(.05, .003, .2, -.56, 0, .4, tarmac); box(.05, .003, .2, .56, 0, .4, tarmac); box(1.17, .003, .05, 0, 0, .385, tarmac);   // taxiways out to the main runway
  if (nr > 1) { box(.05, .003, .5, -.62, 0, -.3, tarmac); box(.05, .003, .5, .62, 0, -.3, tarmac); }
  { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3));
    mesh.add(new THREE.Points(lg, new THREE.PointsMaterial({ map: glowTex, color: '#fff4c8', size: .05 * Rt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); }
  // terminal: long hall with a glass front and a curved roof
  const Lt = lerp(.42, .96, sf), tz = -.13, glass = new THREE.MeshStandardMaterial({ color: '#bfeaff', emissive: '#6fd0ff', emissiveIntensity: .9, roughness: .2, metalness: .3 }), white = std('#eef2f5', { emissive: '#8a98a6', emissiveIntensity: .3 });
  box(Lt, .07, .15, 0, 0, tz, white); box(Lt * .97, .045, .012, 0, .012, tz + .078, glass); box(Lt * .97, .045, .012, 0, .012, tz - .078, glass);
  { const m = new THREE.Mesh(new THREE.CylinderGeometry(.095 * Rt, .095 * Rt, Lt * 1.03 * Rt, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), std('#dfe7ee', { flatShading: false, emissive: '#7d8b99', emissiveIntensity: .3, metalness: .2, roughness: .5 })); m.scale.y = .42; m.position.set(0, yb + .068 * Rt, tz * Rt); mesh.add(m); }
  // airliners: fuselage along x (nose +x), swept wings, tail fin
  const jetW = std('#f6f8fa', { flatShading: false, emissive: '#9aa7b4', emissiveIntensity: .35, roughness: .45 }), fin = std(it.color || (top ? '#e0a52a' : '#d8333a'), { emissive: it.color || (top ? '#7a5200' : '#7a1218'), emissiveIntensity: .5 }), eng = std('#5a6570');
  const jet = s => { const g = new THREE.Group(), add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x * s, y * s, z * s); m.rotation.y = ry; g.add(m); return m; };
    add(new THREE.CapsuleGeometry(.085 * s, .8 * s, 4, 10).rotateZ(Math.PI / 2), jetW, 0, .14, 0);
    for (const sd of [-1, 1]) { add(new THREE.BoxGeometry(.2 * s, .022 * s, .52 * s), jetW, -.04 - .09, .12, sd * .3, sd * .42); add(new THREE.CylinderGeometry(.036 * s, .036 * s, .15 * s, 8).rotateZ(Math.PI / 2), eng, .03, .07, sd * .2); add(new THREE.BoxGeometry(.1 * s, .016 * s, .2 * s), jetW, -.44, .17, sd * .11, sd * .4); }
    const fn = add(new THREE.BoxGeometry(.16 * s, .2 * s, .02 * s), fin, -.42, .3, 0); fn.geometry.translate(0, 0, 0); fn.rotation.z = .35;
    return g; };
  const JS = .17 * Rt, np = Math.round(lerp(2, 7, sf));
  for (let k = 0; k < np; k++) { const j = jet(JS); j.position.set(((k + .5) / np - .5) * Lt * .96 * Rt, yb + .004 * Rt, (tz + .2) * Rt); j.rotation.y = Math.PI / 2; mesh.add(j);   // parked nose-in at the gates
    box(.018, .018, .07, ((k + .5) / np - .5) * Lt * .96 + .03, .03, tz + .11, white); }   // jet bridges
  // control tower: its height follows the value (`heightPow` compresses a wide range)
  const HM = 1.0 * Rt, Ht = HM * Math.pow(it.value / MAXV, ep.heightPow || 1), tx = -(Lt / 2 + .13) * Rt, tzz = (tz - .02) * Rt, rs = .024 * Rt;
  const cyl = (r1, r0, h, y, mat, seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), mat); m.position.set(tx, yb + y + h / 2, tzz); mesh.add(m); return m; };
  cyl(rs * .8, rs * 1.25, Ht, 0, std('#e8edf1', { flatShading: false, emissive: '#8f9ba8', emissiveIntensity: .35 }));
  const hc = .055 * Rt; cyl(rs * 2.5, rs * 1.3, hc * .5, Ht, white); cyl(rs * 2.7, rs * 2.2, hc, Ht + hc * .5, glass, 10); cyl(rs * .4, rs * 2.9, hc * .35, Ht + hc * 1.5, std('#39424d'), 10); cyl(rs * .12, rs * .12, hc * 1.1, Ht + hc * 1.85, std('#39424d'), 5);
  const Hh = Ht + hc * 2.95, bea = sprite('#ff5a4a', .95); bea.position.set(tx, yb + Hh, tzz); bea.scale.setScalar(.11 * Rt); mesh.add(bea);
  // one jet taking off from the main runway, over and over
  const fly = jet(JS * 1.08); mesh.add(fly);
  const tick = t => { const u = ((t * .2 + idx * .37) % 1), k = clamp((u - .5) / .5), x = lerp(-.62, 1.0, Math.pow(u, 1.5)), sc = clamp(u / .06) * clamp((1 - u) / .12);
    fly.position.set(x * Rt, yb + .004 * Rt + Math.pow(k, 1.6) * .75 * Rt, .5 * Rt); fly.rotation.z = Math.min(.3, k * 1.6); fly.scale.setScalar(Math.max(.001, sc)); bea.material.opacity = (t * 1.2 + idx * .3) % 1 < .5 ? .95 : .15; };
  const grp = new THREE.Group(); grp.add(mesh);
  grp.add(new THREE.Mesh(new THREE.CylinderGeometry(Rd, Rd, GROUND + .004, 56, 1, true).translate(0, -(GROUND + .004) / 2, 0), new THREE.MeshStandardMaterial({ color: '#0e3d4a', roughness: .9 })));   // plinth down to sea level
  grp.rotation.y = (it.rot || 0) * Math.PI / 180; grp.position.copy(P(it.lon, it.lat)).setY(GROUND + .004);
  const pk = new THREE.Vector3(0, Hh, 0);
  const dot = sprite(accent, 1); dot.position.copy(pk); dot.visible = false; grp.add(dot);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .9, fog: false })); beam.position.copy(pk); beam.visible = false; grp.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ring.position.y = .012; grp.add(ring);
  const halo = sprite(it.rank === 1 ? '#ffcf70' : '#59c9ff', 0); halo.position.set(0, Hh * .55, 0); grp.add(halo);
  const r2 = rng(idx * 31 + 8), NP = 140, pv = []; for (let k = 0; k < NP; k++) { const a = r2() * 6.28, sp = .25 + r2() * .9; pv.push([Math.cos(a) * sp, .5 + r2() * 1.6, Math.sin(a) * sp, r2()]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, color: '#e8f7ff', size: .05, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending })); grp.add(pts);
  scene.add(grp);
  return { it, grp, mesh, Hh, R: Rt * .8, pk, dot, beam, ring, halo, clouds: [], pts, pv, base: grp.position.clone(), stadium: Rt * .8, el: .5, lift: Rt * .5, solo: 1.2, tick };   // close neighbours hide while one is on screen
}
const mts = ep.items.map(buildMountain);
// teaser beams (hook)
const teasers = ep.items.map(it => { const s = sprite('#7ff0ff', 0); s.position.copy(P(it.lon, it.lat)).setY(GROUND + .1); scene.add(s); return s; });
// drifting motes
const motes = (() => { const n = 500, a = new Float32Array(n * 3), r = rng(99), seeds = []; for (let i = 0; i < n; i++) seeds.push([r() * 22 - 11, r() * 4 + .2, r() * 12 - 6, r()]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, color: '#cfe9ff', size: .035, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(p); return { p, a, seeds }; })();

// ---------- camera choreography ----------
const segs = ep.segments;
const CB = ep.map.frame || BB, bA = P(CB[0], CB[1]), bB = P(CB[2], CB[3]), MC = bA.clone().add(bB).multiplyScalar(.5), WX = bB.x - bA.x;   // highlighted country extent
scene.fog.density = 0.028 * clamp(15 / WX, WX > 90 ? .08 : .2, 1);
const FOG0 = scene.fog.density;   // `map.adaptFog`: see cameraAt
{ const k = Math.max(1, WX / 90); window.SKY.scale.setScalar(k); camera.far = 400 * k; camera.updateProjectionMatrix(); }   // very wide overviews (continent-long ranges): keep the camera inside the sky dome and the far plane
const OVER_A = { pos: new THREE.Vector3(MC.x, 1.8 * WX, MC.z + 1.28 * WX), look: new THREE.Vector3(MC.x, 0, MC.z - .2 * WX), fov: 46 };
const OVER_B = { pos: new THREE.Vector3(MC.x + .08 * WX, 1.42 * WX, MC.z + 1.08 * WX), look: new THREE.Vector3(MC.x + .08 * WX, 0, MC.z - .15 * WX), fov: 46 };
const IC = mts.reduce((a, m) => a.add(m.base), new THREE.Vector3()).multiplyScalar(1 / mts.length), SP = Math.max(2.5, ...mts.map(m => m.base.distanceTo(IC)));   // items centroid / spread
const OZ = ep.map.outroZoom || 1;   // >1 pulls the outro camera back when the items are spread far apart
const OUT_A = { pos: new THREE.Vector3(IC.x + (SP * 1.25 + 2.2) * OZ, (SP * .45 + 2.2) * OZ, IC.z + (SP * .9 + 2.2) * OZ), look: new THREE.Vector3(IC.x + .6, .3, IC.z), fov: 40 };
const OUT_B = { pos: new THREE.Vector3(IC.x + (SP * 1.45 + 2.6) * OZ, (SP * .65 + 2.6) * OZ, IC.z + (SP * 1.1 + 2.8) * OZ), look: new THREE.Vector3(IC.x + .3, .3, IC.z), fov: 40 };
if (ep.map.outro === 'overview') { Object.assign(OUT_A, OVER_B); Object.assign(OUT_B, OVER_A); }   // wide maps: end on the top-down overview so every pin is in frame
function itemPose(m, k, idx) {   // k: 0..1 through the segment
  const top = m.it.rank === 1, ca = m.it.camAngle != null ? m.it.camAngle : m.ang, ang = ca != null ? ca + (m.reveal ? .22 : .32) * k * (idx % 2 ? -1 : 1) : top ? -2.95 + .95 * k : (-2.1 + idx * 0.47) + .32 * k * (idx % 2 ? -1 : 1);   // item.camAngle (radians): override the orbit start, e.g. to look inland from a coastal item
  const st = m.stadium, d = (st ? 11 * st + .8 : 2.9 * m.Hh + 3.3) * (1 - .1 * k) * (top ? 1.06 : 1), el = (st ? (m.el || .62) : .30) - .05 * k;   // stadiums: closer and from above, so the bowl and pitch read
  const c = m.base;
  return { pos: new THREE.Vector3(c.x + Math.cos(ang) * Math.cos(el) * d, GROUND + Math.sin(el) * d + m.Hh * .3, c.z + Math.sin(ang) * Math.cos(el) * d), look: new THREE.Vector3(c.x, GROUND + m.Hh * .5 - (m.lift || 0), c.z), fov: 30 };   // lift: raise the model above the name card
}
function segPose(i, t) {
  const s = segs[i], k = prog(t, s.start, s.end - s.start);
  if (s.kind === 'hook') return mix(OVER_A, OVER_B, eout(k));
  if (s.kind === 'outro') return mix(OUT_A, OUT_B, eout(k));
  return itemPose(mts[s.item], k, s.item);
}
function mix(a, b, k) { return { pos: a.pos.clone().lerp(b.pos, k), look: a.look.clone().lerp(b.look, k), fov: lerp(a.fov, b.fov, k) }; }
const FLY = 0.85;
function cameraAt(t, i) {
  let p = segPose(i, t);
  if (i > 0 && t < segs[i].start + FLY) {
    const k = eio(prog(t, segs[i].start, FLY)), prev = segPose(i - 1, segs[i].start);
    const dist = prev.look.distanceTo(p.look);
    p = mix(prev, p, k); p.pos.y += Math.sin(k * Math.PI) * Math.min(2.2, dist * .22);
  }
  camera.position.copy(p.pos); camera.fov = p.fov; camera.near = Math.max(.05, p.pos.y * .15);   /* high overviews: push the near plane out so map layers do not z-fight */ window.SKY.position.set(p.pos.x, 0, p.pos.z);
  camera.setViewOffset(W, H, 0, H * 0.04, W, H);   // lift subject above centre (leave room for captions)
  if (ep.map.adaptFog) scene.fog.density = FOG0 * Math.min(1, 9 / p.pos.distanceTo(p.look));   // thin the haze when the camera stands far back, so an island hundreds of times bigger than the smallest one does not wash out (episode 066)
  camera.lookAt(p.look); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

// ---------- HUD ----------
$('series').textContent = ep.series;
$('dots').innerHTML = ep.items.map(() => '<i><b></b></i>').join('');
const dotEls = [...document.querySelectorAll('#dots b')];
$('title').innerHTML = ep.title.map((l, k) => `<div style="font-size:${Math.min(k === 2 ? 176 : 118, 1160 / l.length)}px">${l}</div>`).join('');
$('outro').innerHTML = ep.outroLines.map((l, k) => `<div style="font-size:${Math.min(k ? 70 : 100, (k ? 1000 : 1200) / l.length)}px">${l}</div>`).join('');
$('pins').innerHTML = ep.items.map(i => `<div class="pin ${i.rank <= 3 ? 'g' : ''}">${i.rank}</div>`).join('');
const pinEls = [...document.querySelectorAll('.pin')];
const BMIN = ep.barMin || 0, DEC = ep.decimals || 0, fmt = n => DEC && n < 100 ? n.toLocaleString(LOC, { minimumFractionDigits: DEC, maximumFractionDigits: DEC }) : Math.round(n).toLocaleString(LOC);   // `decimals`: 1 shows values under 100 as 6.7 (small islands)
{ let step = Math.pow(10, Math.floor(Math.log10(MAXV - BMIN))); if ((MAXV - BMIN) / step < 3) step /= 2; const tk = []; for (let v = Math.ceil((BMIN + step * .2) / step) * step; v <= MAXV; v += step) tk.push(v);
  $('bar').insertAdjacentHTML('beforeend', tk.map(v => `<span style="left:${(v - BMIN) / (MAXV - BMIN) * 100}%">${v >= 1e6 ? v / 1e6 + 'M' : v >= 1e5 ? v / 1e3 + 'K' : Number.isInteger(v) ? v.toLocaleString(LOC) : fmt(v)}</span>`).join('')); }
const set = (el, o, tf) => { el.style.opacity = o; if (tf !== undefined) el.style.transform = tf; };
// caption chunks
const chunks = [];
for (const s of segs) { let cur = []; const flush = () => { if (cur.length) { chunks.push({ words: cur, t0: cur[0].t0, t1: cur[cur.length - 1].t1 }); cur = []; } };
  for (const w of s.words) { cur.push(w); const len = cur.reduce((a, b) => a + b.w.length + 1, 0); if (/[.!?:,]$/.test(w.w) || cur.length >= 3 || len > 12) flush(); } flush(); }
chunks.forEach((c, i) => { c.end = Math.min(c.t1 + .35, i + 1 < chunks.length ? chunks[i + 1].t0 - .02 : 1e9); });
let capKey = -1;
function captions(t) {
  const i = chunks.findIndex(c => t >= c.t0 - .06 && t < c.end), el = $('cap');
  if (i < 0) { el.style.opacity = 0; return; }
  const c = chunks[i];
  if (capKey !== i) { capKey = i; el.innerHTML = c.words.map(w => `<span>${w.w.toLocaleUpperCase(LOC)}</span>`).join(''); }
  const pop = eback(prog(t, c.t0 - .06, .16));
  const L = c.words.reduce((a, b) => a + b.w.length + 1, 0); set(el, clamp(pop * 2), `scale(${(.82 + .18 * pop) * Math.min(1, 19 / L)})`);
  [...el.children].forEach((sp, k) => { const w = c.words[k], on = t >= w.t0 - .03 && (k === c.words.length - 1 || t < c.words[k + 1].t0 - .03), said = t >= w.t0 - .03;
    sp.style.color = on ? '#ffd24d' : said ? '#fff' : 'rgba(255,255,255,.55)'; sp.style.transform = `scale(${on ? 1.1 : 1}) translateY(${on ? -6 : 0}px)`; });
}
const v3 = new THREE.Vector3();
function toScreen(p) { v3.copy(p).project(camera); return [(v3.x * .5 + .5) * W, (-v3.y * .5 + .5) * H, v3.z < 1]; }

// ---------- frame ----------
function frame(t) {
  let i = segs.findIndex(s => t < s.end); if (i < 0) i = segs.length - 1;
  const s = segs[i], u = t - s.start, left = s.end - t;
  cameraAt(t, i);
  // motes
  motes.seeds.forEach((m, k) => { motes.a[k * 3] = camera.position.x * .0 + m[0] + Math.sin(t * .2 + m[3] * 9) * .4; motes.a[k * 3 + 1] = m[1] + ((t * .06 + m[3]) % 1) * .8; motes.a[k * 3 + 2] = m[2] + Math.cos(t * .17 + m[3] * 7) * .4; }); motes.p.geometry.attributes.position.needsUpdate = true;
  // mountains state
  mts.forEach((m, k) => {
    const sg = segs[k + 1], lu = t - sg.start, a = prog(lu, .28, .8), up = lu < 0 ? 0 : eback(a);
    m.grp.visible = lu > .2 && !(m.solo && s.kind === 'item' && k !== s.item && m.base.distanceTo(mts[s.item].base) < m.solo);   // solo: wide markers (bridges) hide while a close neighbour is on screen
    m.mesh.scale.set(lerp(.55, 1, eout(a)), Math.max(.001, up), lerp(.55, 1, eout(a)));
    if (m.flat) { const e = eout(prog(lu, .28, .9)); m.mesh.scale.set(1, Math.max(.001, e), 1); m.mesh.position.y = (1 - e) * -.02; }   // lakes are not scaled sideways: the shoreline stays on the map and the scene rises into it
    if (m.tick) m.tick(t);
    if (m.reveal) { m.mesh.scale.set(1, 1, 1); m.reveal(lu < 0 ? 0 : eio(prog(lu, .3, 1.7)), t); }   // rivers are not scaled up: they run from source to mouth
    const cur = k === s.item && s.kind === 'item';
    const g = eout(prog(lu, .75, .5)), pulse = .75 + .25 * Math.sin(t * 5 + k);
    m.dot.position.y = m.Hh * up; m.dot.scale.setScalar((cur ? .34 : .2) * g * pulse + .0001);
    m.beam.position.y = m.Hh * up; m.beam.scale.set(1, Math.max(.001, g * (cur ? .3 : .15)), 1);
    const rp = prog(lu, .6, 1.1); m.ring.scale.setScalar(.2 + eout(rp) * m.R * 2.4); m.ring.material.opacity = rp > 0 && rp < 1 ? (1 - rp) * .9 : 0;
    m.halo.scale.setScalar(m.R * 5.5); m.halo.material.opacity = cur ? .16 * g * (m.it.rank === 1 ? 2.4 : 1) : 0;
    m.clouds.forEach(c => { const d = c.userData, an = d.a + t * d.sp; c.position.set(Math.cos(an) * d.rad, d.y, Math.sin(an) * d.rad); c.scale.set(d.sc * 1.8, d.sc * .7, 1); c.material.opacity = .2 * g; });
    const bp = prog(lu, .62, 1.6); m.pts.material.opacity = bp > 0 && bp < 1 ? (1 - bp) * .95 : 0;
    if (bp > 0 && bp < 1) { const a3 = m.pts.geometry.attributes.position, tt = bp * 1.6; m.pv.forEach((v, q) => { a3.setXYZ(q, v[0] * tt * m.R * 1.6, Math.max(0, .05 + v[1] * tt * .5 - 1.1 * tt * tt * .5 + m.Hh * .15 * v[3]), v[2] * tt * m.R * 1.6); }); a3.needsUpdate = true; }
  });
  // teaser sprites in hook
  teasers.forEach((sp, k) => { const a = s.kind === 'hook' ? prog(t, 1.0 + k * .22, .35) : 0, out = s.kind === 'hook' ? 1 : 0; sp.material.opacity = eout(a) * out * .95; const sc = .25 + .5 * eback(a) + .08 * Math.sin(t * 6 + k); sp.scale.set(sc, sc * 2.2, 1); sp.position.y = GROUND + .25; });
  islMat.emissiveIntensity = s.kind === 'item' ? .12 : .6; islMat.color.set(s.kind === 'item' ? '#17525c' : '#2a8f8a');   // island outlines glow on the overviews, stay quiet behind the cards
  renderer.render(scene, camera);

  // HUD ---------------------------------------------------
  const isItem = s.kind === 'item', it = isItem ? ep.items[s.item] : null;
  const showTop = s.kind !== 'hook' ? eout(prog(t, segs[1].start + .1, .5)) : 0;
  set($('top'), showTop * (s.kind === 'outro' ? clamp(1 - u / .4) : 1), `translateY(${(1 - showTop) * -40}px)`);
  dotEls.forEach((d, k) => { const sg = segs[k + 1]; d.style.width = (t >= sg.end ? 100 : t > sg.start ? prog(t, sg.start, sg.end - sg.start) * 100 : 0) + '%'; });
  const outK = isItem ? clamp(left / .16) : 0;
  if (isItem) {
    const a = eback(prog(u, .06, .34));
    $('rank').className = 'abs' + (it.rank <= 3 ? ' gold' : ''); $('rank').lastElementChild.textContent = it.rank;
    set($('rank'), clamp(a * 3) * outK, `scale(${lerp(2.2, 1, a)}) rotate(${(1 - a) * -6}deg)`);
    const b = eout(prog(u, .36, .4)); $('name').textContent = it.name; $('name').style.fontSize = (it.name.length > 18 ? 70 : it.name.length > 13 ? 84 : 98) + 'px';
    set($('name'), b * outK, `translateY(${(1 - b) * 60}px)`);
    const c = eout(prog(u, .52, .4)); $('sub').textContent = it.sub; set($('sub'), c * outK, `translateY(${(1 - c) * 40}px)`);
    const nm = s.words.findIndex(w => /[,!]$/.test(w.w)), nw = s.words.find((w, k) => k > nm && /^\d/.test(w.w)) || s.words.find(w => /^\d/.test(w.w)),   // skip digits inside the name (e.g. "432 Park Avenue,")
      n0 = nw ? nw.t0 - .25 : s.start + 1.2;
    const d = eout(prog(t, n0, .3)), cnt = eout(prog(t, n0 + .05, .95));
    $('altnum').innerHTML = `${fmt(lerp(it.value * .55, it.value, cnt))}<em>${ep.unit}</em>`;
    set($('alt'), d * outK, `translateY(${(1 - d) * 50}px) scale(${1 + .06 * Math.sin(clamp(prog(t, n0 + 1.0, .25)) * Math.PI)})`);
    $('barfill').style.width = clamp((lerp(BMIN, it.value, cnt) - BMIN) / (MAXV - BMIN)) * 100 + '%';
    const fw = s.words.findIndex(w => /,$/.test(w.w)), f0 = fw >= 0 && fw + 1 < s.words.length ? s.words[fw + 1].t0 : s.start + 1.6, e = eback(prog(t, f0, .3));
    $('fact').firstElementChild.textContent = it.fact; set($('fact'), clamp(e * 2) * outK, `scale(${.6 + .4 * e}) rotate(-2deg)`);
  } else ['rank', 'name', 'sub', 'alt', 'fact'].forEach(id => set($(id), 0));
  // title (hook)
  if (s.kind === 'hook') { const out = clamp(left / .25); [...$('title').children].forEach((d, k) => { const a = eback(prog(u, .12 + k * .16, .4)); set(d, clamp(a * 2), `translateY(${(1 - a) * 90}px) scale(${.8 + .2 * a})`); }); set($('title'), out, `scale(${1 + (1 - out) * .25})`); } else set($('title'), 0);
  // outro
  if (s.kind === 'outro') {
    [...$('outro').children].forEach((d, k) => { const a = eback(prog(u, .5 + k * .3, .4)); set(d, clamp(a * 2), `translateY(${(1 - a) * 70}px) scale(${.8 + .2 * a}) rotate(${k ? -2 : 0}deg)`); }); set($('outro'), 1);
    const pp = mts.map(m => toScreen(v3.set(m.base.x + m.pk.x, GROUND + m.Hh + .16, m.base.z + m.pk.z).clone()));
    for (let it = 0; it < 60; it++) for (let a = 0; a < pp.length; a++) for (let b = a + 1; b < pp.length; b++) {   // fan out pins that land on top of each other (clustered peaks on a wide map)
      const ra = ep.items[a].rank <= 3 ? 44 : 34, rb = ep.items[b].rank <= 3 ? 44 : 34, dx = pp[b][0] - pp[a][0], dy = pp[b][1] - pp[a][1], d = Math.hypot(dx, dy), need = ra + rb + 4;
      if (d < need) { const ang = d > .01 ? Math.atan2(dy, dx) : (a * 2.4 + b), push = (need - d) / 2; pp[a][0] -= Math.cos(ang) * push; pp[a][1] -= Math.sin(ang) * push; pp[b][0] += Math.cos(ang) * push; pp[b][1] += Math.sin(ang) * push; }
    }
    pinEls.forEach((p, k) => { const [x, y, ok] = pp[k]; const a = eback(prog(u, .9 + (9 - k) * .07, .3)); set(p, ok ? clamp(a * 2) : 0, `translate(${x}px,${y}px) scale(${a})`); });
  } else { set($('outro'), 0); pinEls.forEach(p => set(p, 0)); }
  // flash on each transition, bigger for #1
  let fl = 0; segs.forEach((sg, k) => { if (k === 0) return; const big = sg.kind === 'item' && ep.items[sg.item].rank === 1; const x = t - (sg.start + .6); if (sg.kind === 'item' && x > -.08 && x < .5) fl = Math.max(fl, (x < 0 ? (x + .08) / .08 : 1 - x / .5) * (big ? .75 : .2)); });
  $('flash').style.opacity = fl;
  captions(t);
}
window.EP = { duration: ep.duration, segments: segs.map(s => [s.start, s.end]) };
window.renderFrame = t => { frame(t); return true; };
await document.fonts.ready; frame(0); window.READY = true;
