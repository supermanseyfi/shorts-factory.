#!/usr/bin/env python3
"""Real lake outlines for the `lake` marker style, from Natural Earth (public domain).

    python3 tools/lake_shape.py lakes.geojson "Lake Peipus,Lake Pskov" [tolerance in degrees, default 0.012] [min island km2, default 15] [clip lonMin,latMin,lonMax,latMax]
    python3 tools/lake_shape.py lakes.geojson --list 5,44,45,70      # names and rough areas of the lakes inside lonMin,latMin,lonMax,latMax

lakes.geojson: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_lakes.geojson
Takes every polygon whose `name` is in the list (a lake stored in several pieces, e.g. Peipus + Pskov, becomes several rings), simplifies the
shores, keeps islands above the minimum size as `holes`, and prints `"shape": [[[lon, lat], ...], ...], "holes": [...]` to paste into the
episode item, plus the centre of the outline for `lat`/`lon` and the area of the drawn outline to compare with the sourced figure.
Natural Earth draws some lake systems as one polygon (Saimaa runs on into Kallavesi, Päijänne into Keitele): the optional clip box cuts the
outline down to the lake that is being ranked."""
import json, sys, math
fn = sys.argv[1]; feats = json.load(open(fn, encoding="utf-8"))["features"]
def area(r):   # km2, good enough to compare outlines
    cy = sum(p[1] for p in r) / len(r); a = sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1))
    return abs(a) / 2 * 111.2 ** 2 * math.cos(math.radians(cy))
def polys(f):
    g = f["geometry"]; return [] if not g else [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
if sys.argv[2] == "--list":
    b = list(map(float, sys.argv[3].split(",")))
    for f in feats:
        for p in polys(f):
            cx = sum(q[0] for q in p[0]) / len(p[0]); cy = sum(q[1] for q in p[0]) / len(p[0])
            if b[0] < cx < b[2] and b[1] < cy < b[3] and area(p[0]) > 300: print(f"{f['properties'].get('name')!s:30} {area(p[0]) - sum(map(area, p[1:])):8.0f} km2  {f['properties'].get('featurecla')}")
    sys.exit()
names = set(sys.argv[2].split(",")); tol = float(sys.argv[3]) if len(sys.argv) > 3 else .012; mini = float(sys.argv[4]) if len(sys.argv) > 4 else 15
box = list(map(float, sys.argv[5].split(","))) if len(sys.argv) > 5 else None
def clip(r):   # Sutherland-Hodgman against the clip box
    if not box: return r
    r = [tuple(p[:2]) for p in r]
    for ax, v, keep in ((0, box[0], 1), (0, box[2], -1), (1, box[1], 1), (1, box[3], -1)):
        out = []; ins = lambda p: (p[ax] - v) * keep >= 0
        for i in range(len(r)):
            a, b = r[i - 1], r[i]
            if ins(a) != ins(b): t = (v - a[ax]) / (b[ax] - a[ax]); out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            if ins(b): out.append(b)
        r = out
        if len(r) < 3: return []
    return r + [r[0]]
def simplify(pts, tol):   # Douglas-Peucker
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; k = math.cos(math.radians(a[1])); bx, by = (b[0] - a[0]) * k, b[1] - a[1]; L = math.hypot(bx, by) or 1e-9; best, bi = 0, 0
    for i in range(1, len(pts) - 1):
        px, py = (pts[i][0] - a[0]) * k, pts[i][1] - a[1]; t = max(0, min(1, (px * bx + py * by) / L / L)); x = math.hypot(px - bx * t, py - by * t)
        if x > best: best, bi = x, i
    return [a, b] if best < tol else simplify(pts[:bi + 1], tol)[:-1] + simplify(pts[bi:], tol)
def ring(r):   # closed ring -> simplified open ring (split in two halves so the closing point does not collapse it)
    r = [(p[0], p[1]) for p in r]; h = len(r) // 2; s = simplify(r[:h + 1], tol)[:-1] + simplify(r[h:], tol)[:-1]
    return [[round(x, 3), round(y, 3)] for x, y in s]
shape, holes, tot = [], [], 0
for f in feats:
    if (f["properties"].get("name") or "") not in names: continue
    for p in polys(f):
        o = clip(p[0])
        if not o: continue
        shape.append(ring(o)); tot += area(o)
        for h in map(clip, p[1:]):
            if not h: continue
            if area(h) >= mini: holes.append(ring(h))
            tot -= area(h)
if not shape: sys.exit("no lake with that name")
xs = [p[0] for r in shape for p in r]; ys = [p[1] for r in shape for p in r]
print(json.dumps({"shape": shape, "holes": holes}, separators=(",", ":"))[1:-1])
print(f"{sum(map(len, shape))} shore points, {len(holes)} islands, outline area about {tot:.0f} km2, bbox centre lon {(min(xs) + max(xs)) / 2:.2f} lat {(min(ys) + max(ys)) / 2:.2f}", file=sys.stderr)
