"""Best place for a US state inside a country, both drawn at one scale (equal-area outlines from tools/fit_shapes.mjs).
  node tools/fit_shapes.mjs build/fit_shapes.json     # once
  from tools.fit_pairs import best_fit; best_fit(shapes, "c:380", "s:36") -> (overlap 0..1, dx km, dy km)
overlap = share of the state's outline that lies inside the country at the best position (no rotation, north stays up)."""
import json, numpy as np
from PIL import Image, ImageDraw
from scipy.signal import fftconvolve
def _mask(sh, pxkm):
    P = sh["paths"]; xs = [x for p in P for x, y in p]; ys = [y for p in P for x, y in p]
    x0, y0 = min(xs), min(ys); w = int((max(xs) - x0) / pxkm) + 3; h = int((max(ys) - y0) / pxkm) + 3
    im = Image.new("1", (w, h)); dr = ImageDraw.Draw(im)
    for p in P: dr.polygon([((x - x0) / pxkm + 1, (y - y0) / pxkm + 1) for x, y in p], fill=1)
    return np.array(im, dtype=np.float32), (x0, y0)
def best_fit(shapes, cid, sid, res=260):
    C, S = shapes[cid], shapes[sid]; pxkm = max(.5, (C["kept"] ** .5) / res)
    cm, co = _mask(C, pxkm); sm, so = _mask(S, pxkm)
    pad = np.pad(cm, ((sm.shape[0], sm.shape[0]), (sm.shape[1], sm.shape[1])))
    cc = fftconvolve(pad, sm[::-1, ::-1], mode="valid"); i = np.unravel_index(cc.argmax(), cc.shape)
    return float(cc[i] / sm.sum()), (i[1] - sm.shape[1]) * pxkm + co[0] - so[0], (i[0] - sm.shape[0]) * pxkm + co[1] - so[1]
