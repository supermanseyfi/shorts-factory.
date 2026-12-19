#!/usr/bin/env python3
"""Detailed coastline of metropolitan France for `map.detail` (episode 075, `data/coast-250.json`).

    python3 tools/coast_france.py geoBoundaries-FRA-ADM1.geojson data/coast-250.json [mainland tolerance 0.002] [island tolerance 0.0004] [min island km2 0.3]
    python3 tools/coast_france.py geoBoundaries-FRA-ADM1.geojson --list 20

geoBoundaries' FRA ADM0 file is a coarse outline of the mainland and Corsica with no small islands, so tools/coast_detail.py cannot be used.
This reads the ADM1 (regions) file instead (https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/FRA/ADM1/geoBoundaries-FRA-ADM1.geojson,
72 MB, source IGN ADMIN EXPRESS, Etalab Open Licence 2.0), keeps the polygons in Europe, and merges the regions into one outline, so the
region borders and inland exclaves (Enclave des Papes, the Occitanie exclaves in the Pyrenees) disappear and only real islands remain as separate rings.
Writes {"250": [rings]} like coast_detail.py. --list prints the outline areas of the largest islands as a cross-check of published areas."""
import json, sys, math
from shapely.geometry import Polygon
from shapely.ops import unary_union
def area(r):
    cy = sum(p[1] for p in r) / len(r); a = sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1))
    return abs(a) / 2 * 111.2 ** 2 * math.cos(math.radians(cy))
polys = []
for f in json.load(open(sys.argv[1], encoding="utf-8"))["features"]:
    g = f["geometry"]
    for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
        r = p[0]
        if -6 < r[0][0] < 10.5 and 41 < r[0][1] < 52: polys.append(Polygon(r).simplify(.0002, preserve_topology=True).buffer(0))
u = unary_union(polys).buffer(.0015).buffer(-.0015)      # close slivers between neighbouring regions
rings = sorted((list(g.exterior.coords) for g in (u.geoms if u.geom_type == "MultiPolygon" else [u])), key=area, reverse=True)
if sys.argv[2] == "--list":
    for r in rings[:int(sys.argv[3]) + 1]:
        c = Polygon(r).representative_point(); print(f"{area(r):10.2f} km2   inside point lon {c.x:.3f} lat {c.y:.3f}")
    sys.exit()
out = sys.argv[2]
tm = float(sys.argv[3]) if len(sys.argv) > 3 else .002; ti = float(sys.argv[4]) if len(sys.argv) > 4 else .0004; mini = float(sys.argv[5]) if len(sys.argv) > 5 else .3
res = []
for r in rings:
    a = area(r)
    if a < mini: continue
    s = Polygon(r).simplify(tm if a > 2000 else ti, preserve_topology=True)
    res.append([[round(x, 4), round(y, 4)] for x, y in s.exterior.coords])
json.dump({"250": res}, open(out, "w"), separators=(",", ":"))
print(len(res), "rings,", sum(map(len, res)), "points ->", out)
