#!/usr/bin/env python3
"""Detailed coastline of one country for `map.detail`, so small islands that Natural Earth leaves out can be `island` markers.

    python3 tools/coast_detail.py geoBoundaries-TUR-ADM0.geojson 792 data/coast-792.json [mainland tolerance, default 0.002] [island tolerance, default 0.0003] [min island km2, default 0.3]
    python3 tools/coast_detail.py geoBoundaries-TUR-ADM0.geojson --list 20      # the 20 largest islands: outline area, centre

Input: the ADM0 file of geoBoundaries gbOpen (https://github.com/wmgeolab/geoBoundaries, releaseData/gbOpen/<ISO3>/ADM0/, stored with git-lfs:
download through https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/TUR/ADM0/geoBoundaries-TUR-ADM0.geojson).
The Türkiye file is derived from OpenStreetMap (ODbL). Writes {"<id>": [[[lon, lat], ...], ...]}: every polygon above the minimum size,
simplified (needs shapely). engine/prep_map.mjs swaps these rings in for the country's Natural Earth polygons when the episode sets
`map.detail: "data/coast-792.json"`. The outline areas printed by --list are a useful cross-check of published island areas."""
import json, sys, math
from shapely.geometry import Polygon
g = json.load(open(sys.argv[1], encoding="utf-8"))["features"][0]["geometry"]
polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
def area(r):
    cy = sum(p[1] for p in r) / len(r); a = sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1))
    return abs(a) / 2 * 111.2 ** 2 * math.cos(math.radians(cy))
rings = sorted((p[0] for p in polys), key=area, reverse=True)
if sys.argv[2] == "--list":
    for r in rings[:int(sys.argv[3]) + 2]:
        c = Polygon(r).representative_point(); print(f"{area(r):10.2f} km2   inside point lon {c.x:.3f} lat {c.y:.3f}")
    sys.exit()
cid, out = sys.argv[2], sys.argv[3]
tm = float(sys.argv[4]) if len(sys.argv) > 4 else .002; ti = float(sys.argv[5]) if len(sys.argv) > 5 else .0003; mini = float(sys.argv[6]) if len(sys.argv) > 6 else .3
res = []
for r in rings:
    a = area(r)
    if a < mini: continue
    s = Polygon(r).simplify(tm if a > 2000 else ti, preserve_topology=True)
    res.append([[round(x, 4), round(y, 4)] for x, y in s.exterior.coords])
json.dump({cid: res}, open(out, "w"), separators=(",", ":"))
print(len(res), "rings,", sum(map(len, res)), "points ->", out)
