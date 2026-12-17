#!/usr/bin/env python3
"""Coastlines of Great Britain, Ireland and the Isle of Man for episode 066 (`map.detail: "data/coast-britain-ireland.json"`).

    python3 tools/coast_britain_ireland.py geoBoundaries-GBR-ADM0.geojson geoBoundaries-IRL-ADM0.geojson geoBoundaries-IMN-ADM0.geojson data/coast-britain-ireland.json

Like tools/coast_detail.py, but the island of Ireland becomes ONE outline: Northern Ireland (in the GBR file, Eurostat, CC BY 4.0) is merged
with the Republic's mainland (IRL file, OpenStreetMap, ODbL), because the two sources do not share border points and an `island` marker would
otherwise show the land border as a coast. The merged ring is stored under id "372" and the rest of the UK under "826", so this file is for
island episodes with an empty `map.highlight`, not for highlighting the two countries. Isle of Man: IMN file (Sentinel-2 land cover, CC BY 4.0)."""
import json, sys, math
from shapely.geometry import Polygon
from shapely.ops import unary_union
def rings(path):
    g = json.load(open(path, encoding="utf-8"))["features"][0]["geometry"]
    return [p[0] for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"])]
def area(r):
    cy = sum(p[1] for p in r) / len(r); a = sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1))
    return abs(a) / 2 * 111.2 ** 2 * math.cos(math.radians(cy))
gbr, irl, imn, out = sys.argv[1:5]
uk = sorted(rings(gbr), key=area, reverse=True); ie = sorted(rings(irl), key=area, reverse=True)
ni = next(r for r in uk if Polygon(r).contains(Polygon(r).representative_point()) and 12000 < area(r) < 16000 and r[0][0] < -5); uk.remove(ni)
whole = unary_union([Polygon(ni).buffer(0), Polygon(ie[0]).buffer(0), Polygon(ni).buffer(.012).intersection(Polygon(ie[0]).buffer(.012))])   # close the sliver between the two sources along the border
if whole.geom_type != "Polygon": whole = max(whole.geoms, key=lambda g: g.area)
whole = Polygon(whole.exterior)
def simp(r, mini=1.0):
    a = area(r)
    if a < mini: return None
    s = Polygon(r).simplify(.002 if a > 2000 else .0005, preserve_topology=True)
    return [[round(x, 4), round(y, 4)] for x, y in s.exterior.coords]
res = {"826": [x for x in map(simp, uk) if x], "372": [simp(list(whole.exterior.coords))] + [x for x in map(simp, ie[1:]) if x], "833": [x for x in map(simp, rings(imn)) if x]}
json.dump(res, open(out, "w"), separators=(",", ":"))
for k, v in res.items(): print(k, len(v), "rings,", sum(map(len, v)), "points; largest", round(area(v[0])), "km2")
