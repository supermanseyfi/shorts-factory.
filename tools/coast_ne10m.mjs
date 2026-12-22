// Detailed coastlines for `map.detail` from Natural Earth's 10m countries (node_modules/world-atlas/countries-10m.json, public domain),
// for islands that are too coarse in the 50m map but need no survey-grade outline (a few hundred km² and up).
//   node tools/coast_ne10m.mjs data/coast-africa-islands.json "-30,-40,65,40" 450 887 174 834 480 226 250
// Arguments: output file, bounding box lonMin,latMin,lonMax,latMax (polygons outside it are dropped, e.g. France's other overseas lands), ISO numeric ids.
// Writes {"<id>": [[[lon, lat], ...], ...]} like tools/coast_detail.py and prints every polygon under 700,000 km² with its area and centre as a cross-check.
import fs from 'fs'; import { feature } from 'topojson-client';
const [out, boxS, ...ids] = process.argv.slice(2); const box = boxS.split(',').map(Number);
const topo = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-10m.json'));
const fc = feature(topo, topo.objects.countries); const res = {};
const area = r => { const cy = r.reduce((s, p) => s + p[1], 0) / r.length; let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(a) / 2 * 111.2 ** 2 * Math.cos(cy * Math.PI / 180); };
for (const f of fc.features) {
  if (!ids.includes(String(f.id))) continue;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  res[f.id] = [];
  for (const p of polys) {
    const ring = p[0]; if (!ring.some(([x, y]) => x > box[0] && x < box[2] && y > box[1] && y < box[3])) continue;
    res[f.id].push(ring.map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]));
    const a = area(ring); if (a > (+process.env.MIN_KM2 || 300) && a < 7e5) console.log(f.properties.name.padEnd(18), a.toFixed(0).padStart(8), 'km2  centre', (ring.reduce((s, p) => s + p[0], 0) / ring.length).toFixed(2), (ring.reduce((s, p) => s + p[1], 0) / ring.length).toFixed(2), ring.length, 'pts');
  }
}
fs.writeFileSync(out, JSON.stringify(res)); console.log(Object.entries(res).map(([k, v]) => k + ': ' + v.length + ' rings').join(', '), '->', out);
