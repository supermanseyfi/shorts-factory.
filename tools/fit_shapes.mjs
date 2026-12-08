import fs from 'fs'; import { feature } from 'topojson-client';
const W = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-50m.json')), U = JSON.parse(fs.readFileSync('node_modules/us-atlas/states-10m.json'));
const src = { c: feature(W, W.objects.countries).features, s: feature(U, U.objects.states).features };
const R = 6371, rad = d => d * Math.PI / 180, wrap = d => ((d + 540) % 360) - 180, out = {};
const ringArea = r => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += rad(wrap(r[i + 1][0] - r[i][0])) * (2 + Math.sin(rad(r[i][1])) + Math.sin(rad(r[i + 1][1]))); return Math.abs(a * R * R / 2); };
for (const k of ['c', 's']) for (const f of src[k]) { if (f.id == null || !f.geometry) continue; if (k === 's' && +f.id > 56) continue;
  let polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => ({ r: p[0], a: ringArea(p[0]) - p.slice(1).reduce((s, h) => s + ringArea(h), 0) })).sort((a, b) => b.a - a.a);
  const all = polys.reduce((s, p) => s + p.a, 0);
  const cen = p => { let x = 0, y = 0; const l0 = p.r[0][0]; for (const q of p.r) { x += wrap(q[0] - l0); y += q[1]; } return [l0 + x / p.r.length, y / p.r.length]; };
  const c0 = cen(polys[0]); const dist = p => { const c = cen(p); return Math.hypot(wrap(c[0] - c0[0]) * Math.cos(rad(c0[1])), c[1] - c0[1]) * 111; };
  polys = polys.filter((p, i) => i === 0 || (p.a > polys[0].a * .012 && dist(p) < 2600));
  polys = polys.filter((p, i) => i === 0 || !(dist(p) > 700 && p.a < polys[0].a * .05));   // fit quiz: far-off small islands (Galápagos) would shrink the country on screen
  const kept = polys.reduce((s, p) => s + p.a, 0);
  const la0 = rad(c0[1]);
  const pr = q => { const la = rad(q[1]), dl = rad(wrap(q[0] - c0[0])); const kk = Math.sqrt(2 / (1 + Math.sin(la0) * Math.sin(la) + Math.cos(la0) * Math.cos(la) * Math.cos(dl))); return [R * kk * Math.cos(la) * Math.sin(dl), -R * kk * (Math.cos(la0) * Math.sin(la) - Math.sin(la0) * Math.cos(la) * Math.cos(dl))]; };
  out[k + ':' + (+f.id)] = { name: f.properties.name, all: Math.round(all), kept: Math.round(kept), paths: polys.map(p => p.r.map(pr).map(([x, y]) => [+x.toFixed(1), +y.toFixed(1)])) }; }
fs.writeFileSync(process.argv[2], JSON.stringify(out)); console.log(Object.keys(out).length);
