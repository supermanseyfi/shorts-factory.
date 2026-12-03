#!/usr/bin/env python3
"""Real river courses for the `river` marker style, from Natural Earth (public domain).

    python3 tools/river_path.py rivers.geojson "Rhein,Rhin,Rhine,Waal" 8.71,46.62 4.08,51.84 [extra "lon,lat" points appended after the mouth]

rivers.geojson: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_rivers_lake_centerlines.geojson
Takes every centreline whose `name` is in the list, stitches them from the point nearest the source to the point nearest the
mouth (small gaps such as deltas and reservoirs are bridged), simplifies, and prints a JSON `path` [[lon, lat], ...] (source -> mouth)
to paste into the episode item."""
import json, sys, math, heapq
fn, names, src, mouth = sys.argv[1], set(sys.argv[2].split(",")), *[tuple(map(float, a.split(","))) for a in sys.argv[3:5]]
extra = [list(map(float, a.split(","))) for a in sys.argv[5:]]
lines = []
for f in json.load(open(fn, encoding="utf-8"))["features"]:
    if (f["properties"].get("name") or "") in names and f["geometry"]:
        g = f["geometry"]; lines += [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
lines = [[(p[0], p[1]) for p in l] for l in lines if len(l) > 1]
d = lambda a, b: math.hypot((a[0] - b[0]) * math.cos(math.radians((a[1] + b[1]) / 2)), a[1] - b[1])
ends = [l[0] for l in lines] + [l[-1] for l in lines]; n = len(lines); adj = {i: [] for i in range(2 * n)}
for i, l in enumerate(lines):
    L = sum(d(l[k], l[k + 1]) for k in range(len(l) - 1)); adj[i].append((i + n, L, (i, 1))); adj[i + n].append((i, L, (i, -1)))
for a in range(2 * n):
    for b in range(2 * n):
        if a != b and a % n != b % n and d(ends[a], ends[b]) < 1.0: adj[a].append((b, d(ends[a], ends[b]) * 6 + 1e-6, None))   # joins and gaps (bridged, but expensive)
s = min(range(2 * n), key=lambda i: d(ends[i], src)); e = min(range(2 * n), key=lambda i: d(ends[i], mouth))
dist, prev, pq = {s: 0}, {}, [(0, s)]
while pq:
    c, u = heapq.heappop(pq)
    if c > dist.get(u, 1e18): continue
    for v, w, tag in adj[u]:
        if c + w < dist.get(v, 1e18): dist[v] = c + w; prev[v] = (u, tag); heapq.heappush(pq, (c + w, v))
if e not in dist: sys.exit("no connected course between source and mouth")
steps = []; u = e
while u != s: u, tag = prev[u]; steps.append(tag)
path = []
for tag in reversed(steps):
    if tag: path += lines[tag[0]][::tag[1]]
path += [tuple(p) for p in extra]
def simplify(pts, tol):   # Douglas-Peucker
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; k = math.cos(math.radians(a[1])); bx, by = (b[0] - a[0]) * k, b[1] - a[1]; L = math.hypot(bx, by) or 1e-9; best, bi = 0, 0
    for i in range(1, len(pts) - 1):
        px, py = (pts[i][0] - a[0]) * k, pts[i][1] - a[1]; t = max(0, min(1, (px * bx + py * by) / L / L)); x = math.hypot(px - bx * t, py - by * t)
        if x > best: best, bi = x, i
    return [a, b] if best < tol else simplify(pts[:bi + 1], tol)[:-1] + simplify(pts[bi:], tol)
out = [path[0]] + [p for i, p in enumerate(path[1:]) if d(p, path[i]) > 1e-6]
out = simplify(out, 0.02)
km = sum(d(out[k], out[k + 1]) for k in range(len(out) - 1)) * 111.2
print(json.dumps([[round(x, 2), round(y, 2)] for x, y in out], separators=(",", ":")))
print(f"{len(out)} points, about {km:.0f} km along the simplified line", file=sys.stderr)
