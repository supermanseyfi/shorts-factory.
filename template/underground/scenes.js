// Scene drawing for the "underground" template: a map of Türkiye and cut-away cross-sections of underground cities.
// Everything is drawn with canvas 2D from the episode's `ug.sites` list; there is no footage and no photo.
// Segment order: 0 hook (map, all sites) · 1,3,5 "locate" (map zoom, then first look below ground) · 2,4,6 "detail" · 7 outro (map).
export function makeScenes(g, ep, map) {
  const W = 1080, H = 1920, TAU = Math.PI * 2, SURF = 640;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
  const prog = (t, t0, d) => clamp((t - t0) / d), eout = x => 1 - Math.pow(1 - x, 3), eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const sites = ep.ug.sites, segs = ep.segments;
  const wordT = (si, re, frac) => { const s = segs[si], w = s.words.find(w => re.test(w.w)); return w ? w.t0 - s.start : frac * (s.end - s.start); };
  const ap = (lt, t0, d = .4) => eout(prog(lt, t0, d));
  const font = (wt, px, ls = 0) => { g.font = `${wt} ${px}px Montserrat`; g.letterSpacing = ls + 'px'; };

  // ---------------------------------------------------------------- map
  const L0 = 35.2, P0 = 39.0, KX = Math.cos(P0 * Math.PI / 180);
  const proj = (lon, lat, k, cx, cy) => [cx + (lon - L0) * KX * k, cy - (lat - P0) * k];
  function mapBg() { const gr = g.createRadialGradient(540, 1000, 80, 540, 1000, 1300); gr.addColorStop(0, '#12305a'); gr.addColorStop(1, '#050b1c'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  function drawMap(k, cx, cy) {
    mapBg();
    g.save(); g.strokeStyle = 'rgba(140,190,240,.07)'; g.lineWidth = 1.5;
    for (let lon = 20; lon <= 50; lon += 2) { const [x] = proj(lon, 0, k, cx, cy); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let lat = 30; lat <= 48; lat += 2) { const [, y] = proj(0, lat, k, cx, cy); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (const pass of [0, 1]) for (const c of map) { const tr = String(c.id) === '792'; if (tr !== !!pass) continue;
      g.beginPath(); c.ring.forEach(([lo, la], i) => { const [x, y] = proj(lo, la, k, cx, cy); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
      if (tr) { const gr = g.createLinearGradient(0, cy - 4 * k, 0, cy + 4 * k); gr.addColorStop(0, '#2a8a86'); gr.addColorStop(1, '#17555c'); g.fillStyle = gr; g.shadowColor = 'rgba(127,240,255,.55)'; g.shadowBlur = 28; g.fill(); g.shadowBlur = 0; g.strokeStyle = 'rgba(160,245,255,.8)'; g.lineWidth = 3; g.stroke(); }
      else { g.fillStyle = '#0d1f38'; g.fill(); g.strokeStyle = 'rgba(140,190,240,.16)'; g.lineWidth = 1.5; g.stroke(); } }
    g.restore();
  }
  function pill(x, y, text, a, px = 30, gold = false) { if (a <= 0) return; g.save(); g.globalAlpha = a; font(800, px, 3); const w = g.measureText(text).width + px * 1.5, h = px * 1.9; x = Math.min(Math.max(x, w / 2 + 24), 1080 - w / 2 - 24);
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fillStyle = gold ? '#ffd24d' : 'rgba(7,18,36,.82)'; g.fill(); g.strokeStyle = gold ? '#ffd24d' : 'rgba(255,220,150,.55)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = gold ? '#10203a' : '#fff3cf'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + 1.5, y + 2); g.restore(); }
  function dot(x, y, a, t, big = 1) { if (a <= 0) return; g.save(); g.globalAlpha = a; const p = (t * .8) % 1;
    g.beginPath(); g.arc(x, y, (16 + 46 * p) * big, 0, TAU); g.strokeStyle = `rgba(255,210,77,${.8 * (1 - p)})`; g.lineWidth = 4; g.stroke();
    const gr = g.createRadialGradient(x, y, 0, x, y, 34 * big); gr.addColorStop(0, 'rgba(255,230,150,.9)'); gr.addColorStop(1, 'rgba(255,210,77,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 34 * big, 0, TAU); g.fill();
    g.beginPath(); g.arc(x, y, 11 * big * eout(a), 0, TAU); g.fillStyle = '#ffd24d'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#071224'; g.stroke(); g.restore(); }
  function stat(cx, y, big, small, a, px = 92) { if (a <= 0) return; g.save(); g.globalAlpha = clamp(a); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    const s = lerp(.8, 1, eout(clamp(a))); g.translate(cx, y); g.scale(s, s);
    font(900, px, -1); g.lineWidth = 16; g.strokeStyle = '#071224'; g.strokeText(big, 0, 0); g.fillStyle = '#ffd24d'; g.fillText(big, 0, 0);
    if (small) { font(800, 32, 4); g.lineWidth = 10; g.strokeText(small, 0, 54); g.fillStyle = '#fff'; g.fillText(small, 0, 54); } g.restore(); }
  function callout(px, py, lx, ly, text, a) { if (a <= 0) return; g.save(); g.globalAlpha = a; g.strokeStyle = '#ffd24d'; g.lineWidth = 3; g.beginPath(); g.moveTo(px, py); g.lineTo(lerp(px, lx, eout(a)), lerp(py, ly, eout(a))); g.stroke();
    g.beginPath(); g.arc(px, py, 7, 0, TAU); g.fillStyle = '#ffd24d'; g.fill(); g.restore(); pill(lx, ly, text, a, 28, true); }

  // ---------------------------------------------------------------- ground, sky, skylines
  const groundTex = {};
  function ground(seed) { if (groundTex[seed]) return groundTex[seed]; const c = document.createElement('canvas'); c.width = W; c.height = 1500; const x = c.getContext('2d'), r = rng(seed);
    const gr = x.createLinearGradient(0, 0, 0, 1500); gr.addColorStop(0, '#5b4230'); gr.addColorStop(.25, '#4a3526'); gr.addColorStop(.7, '#35261c'); gr.addColorStop(1, '#241a14'); x.fillStyle = gr; x.fillRect(0, 0, W, 1500);
    for (let b = 0; b < 16; b++) { const y0 = 30 + b * 92 + r() * 40, amp = 8 + r() * 16, ph = r() * 6, th = 14 + r() * 34; x.beginPath(); x.moveTo(0, y0);
      for (let px = 0; px <= W; px += 30) x.lineTo(px, y0 + Math.sin(px * .006 + ph) * amp + Math.sin(px * .021 + ph * 2) * amp * .3);
      for (let px = W; px >= 0; px -= 30) x.lineTo(px, y0 + th + Math.sin(px * .006 + ph + .4) * amp + Math.sin(px * .021 + ph * 2) * amp * .3);
      x.closePath(); x.fillStyle = r() > .5 ? 'rgba(255,214,160,.055)' : 'rgba(0,0,0,.14)'; x.fill(); }
    for (let i = 0; i < 900; i++) { x.beginPath(); x.ellipse(r() * W, r() * 1500, 1 + r() * 5, 1 + r() * 3, r() * 3, 0, TAU); x.fillStyle = r() > .5 ? 'rgba(255,220,170,.07)' : 'rgba(0,0,0,.2)'; x.fill(); }
    return groundTex[seed] = c; }
  const stars = (() => { const r = rng(5), a = []; for (let i = 0; i < 130; i++) a.push([r() * 3200 - 1060, r() * 560, .5 + r() * 1.6, r()]); return a; })();
  function sky(t) { const gr = g.createLinearGradient(0, -1200, 0, SURF); gr.addColorStop(0, '#040a18'); gr.addColorStop(.66, '#0a1a38'); gr.addColorStop(.9, '#26406e'); gr.addColorStop(1, '#6a5f86'); g.fillStyle = gr; g.fillRect(-1200, -1300, 3500, SURF + 1300);
    const gl = g.createRadialGradient(540, SURF, 10, 540, SURF, 620); gl.addColorStop(0, 'rgba(255,176,104,.36)'); gl.addColorStop(1, 'rgba(255,176,104,0)'); g.fillStyle = gl; g.fillRect(-1200, 0, 3500, SURF);
    for (const [x, y, s, p] of stars) { g.globalAlpha = .35 + .4 * Math.abs(Math.sin(t * 1.3 + p * 9)); g.fillStyle = '#dfeaff'; g.fillRect(x, y, s, s); } g.globalAlpha = 1; }
  function earth(seed) { const tx = ground(seed); for (let ix = -1; ix <= 1; ix++) for (let iy = 0; iy < 3; iy++) { g.save(); g.translate(ix * W + (ix % 2 ? W : 0), SURF + iy * 1500); if (ix % 2) g.scale(-1, 1); g.drawImage(tx, 0, 0); g.restore(); }
    g.fillStyle = '#1b2a1a'; g.fillRect(-1200, SURF - 5, 3500, 12); g.fillStyle = 'rgba(160,200,120,.35)'; g.fillRect(-1200, SURF - 5, 3500, 3); }
  const SIL = '#131a2e', WIN = '#ffd98a';
  function skyline(kind, t, x0 = -1100, x1 = 2200) { const r = rng(kind.length * 77 + 3); g.save();
    if (kind === 'plain') { g.fillStyle = '#16233a'; g.beginPath(); g.moveTo(x0, SURF); for (let x = x0; x <= x1; x += 40) g.lineTo(x, SURF - 26 - 20 * Math.sin(x * .004) - 12 * Math.sin(x * .011 + 1)); g.lineTo(x1, SURF); g.fill();
      for (let x = x0 + 60; x < x1; x += 150 + r() * 190) { const h = 46 + r() * 40; g.fillStyle = SIL; g.fillRect(x - 4, SURF - h, 8, h); g.beginPath(); g.arc(x, SURF - h - 16, 26 + r() * 12, 0, TAU); g.arc(x - 18, SURF - h, 18, 0, TAU); g.arc(x + 18, SURF - h, 18, 0, TAU); g.fill(); }
      g.fillStyle = SIL; g.fillRect(760, SURF - 46, 86, 46); g.beginPath(); g.moveTo(750, SURF - 46); g.lineTo(803, SURF - 82); g.lineTo(856, SURF - 46); g.fill(); g.fillStyle = WIN; g.fillRect(790, SURF - 30, 14, 16);
    } else { let x = x0; while (x < x1) { const w = 54 + r() * 70, h = (kind === 'oldtown' ? 60 : 44) + r() * (kind === 'oldtown' ? 90 : 60); g.fillStyle = SIL;
        g.fillRect(x, SURF - h, w, h);
        if (kind === 'town') { g.beginPath(); g.moveTo(x - 6, SURF - h); g.lineTo(x + w / 2, SURF - h - 22 - r() * 14); g.lineTo(x + w + 6, SURF - h); g.fill(); if (r() > .6) g.fillRect(x + w * .7, SURF - h - 34, 9, 30); }
        else { if (r() > .55) { g.beginPath(); g.arc(x + w / 2, SURF - h, w * .28, Math.PI, 0); g.fill(); } if (r() > .8) g.fillRect(x + w * .4, SURF - h - 80, 16, 80); for (let k = 0; k < w - 16; k += 14) g.fillRect(x + 4 + k, SURF - h - 6, 7, 6); }
        const wy = SURF - h + 14; for (let wx = x + 10; wx < x + w - 14; wx += 22) for (let yy = wy; yy < SURF - 22; yy += 30) if (r() > .45) { g.fillStyle = WIN; g.globalAlpha = .55 + .35 * Math.sin(t * 2 + wx); if (kind === 'oldtown') { g.beginPath(); g.arc(wx + 5, yy + 6, 5, Math.PI, 0); g.fill(); g.fillRect(wx, yy + 6, 10, 9); } else g.fillRect(wx, yy, 9, 12); g.globalAlpha = 1; g.fillStyle = SIL; }
        x += w + 4 + r() * 22; } }
    g.restore(); }

  // ---------------------------------------------------------------- cave primitives
  function room(x, y, w, h, lit, fl = 1) { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, Math.min(w, h) * .42); g.fillStyle = '#100905'; g.fill();
    if (lit > 0) { const L = lit * fl, gr = g.createRadialGradient(x, y + h * .12, 2, x, y, Math.max(w, h) * .64); gr.addColorStop(0, `rgba(255,228,164,${L})`); gr.addColorStop(.6, `rgba(218,142,66,${L * .92})`); gr.addColorStop(1, `rgba(96,52,24,${L * .85})`); g.fillStyle = gr; g.fill(); }
    g.lineWidth = 3; g.strokeStyle = lit > .05 ? `rgba(255,214,150,${.3 + .45 * lit})` : 'rgba(150,108,74,.5)'; g.stroke(); }
  function ghostRoom(x, y, w, h, a) { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, Math.min(w, h) * .42); g.fillStyle = `rgba(92,62,40,${.75 * a})`; g.fill(); g.setLineDash([16, 12]); g.lineWidth = 7; g.strokeStyle = `rgba(255,224,170,${.78 * a})`; g.stroke(); g.setLineDash([]); }
  function tunnel(pts, w, lit, a = 1) { g.save(); g.globalAlpha = a; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.lineWidth = w + 6; g.strokeStyle = lit > .05 ? `rgba(255,214,150,${.25 + .3 * lit})` : 'rgba(150,108,74,.45)'; g.stroke(); g.lineWidth = w; g.strokeStyle = '#100905'; g.stroke();
    if (lit > 0) { g.strokeStyle = `rgba(214,140,66,${lit * .85})`; g.stroke(); } g.restore(); }
  const along = (pts, f) => { const L = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); tot += d; } let d = clamp(f) * tot; for (let i = 0; i < L.length; i++) { if (d <= L[i]) return [lerp(pts[i][0], pts[i + 1][0], d / L[i]), lerp(pts[i][1], pts[i + 1][1], d / L[i])]; d -= L[i]; } return pts.at(-1); };
  function glow(x, y, r, col, a) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function person(x, y, h, col = '#071224') { g.fillStyle = col; g.beginPath(); g.arc(x, y - h * .9, h * .1, 0, TAU); g.fill(); g.beginPath(); g.roundRect(x - h * .12, y - h * .78, h * .24, h * .45, h * .08); g.fill(); g.fillRect(x - h * .11, y - h * .36, h * .09, h * .36); g.fillRect(x + h * .02, y - h * .36, h * .09, h * .36); }
  function bubble(cx, cy, r, a, inner) { if (a <= 0) return; g.save(); g.globalAlpha = clamp(a); const s = lerp(.6, 1, eout(clamp(a))); g.translate(cx, cy); g.scale(s, s);
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = '#2b1d14'; g.fill(); g.save(); g.clip(); inner(); g.restore(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.lineWidth = 7; g.strokeStyle = '#ffd24d'; g.stroke(); g.restore(); }
  function dim(x0, y0, x1, y1, text, side) { g.save(); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const a = Math.atan2(y1 - y0, x1 - x0); for (const [x, y, d] of [[x0, y0, 1], [x1, y1, -1]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + d * 12 * Math.cos(a) - 7 * Math.sin(a), y + d * 12 * Math.sin(a) + 7 * Math.cos(a)); g.lineTo(x + d * 12 * Math.cos(a) + 7 * Math.sin(a), y + d * 12 * Math.sin(a) - 7 * Math.cos(a)); g.fill(); }
    font(900, 34); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#2b1d14'; const mx = (x0 + x1) / 2 + (side === 'L' ? -46 : side === 'R' ? 46 : 0), my = (y0 + y1) / 2 + (side === 'B' ? 30 : 0); g.strokeText(text, mx, my); g.fillText(text, mx, my); g.restore(); }

  // ---------------------------------------------------------------- site layouts
  const A = { main: [[80, 800], [250, 800], [300, 842], [470, 842], [520, 790], [700, 790], [752, 852], [1000, 852]], rooms: [[176, 872, 96, 58, 250, 800], [392, 778, 84, 52, 400, 842], [610, 862, 104, 60, 610, 790], [858, 790, 92, 54, 860, 852], [936, 922, 84, 52, 940, 852]], vents: [250, 470, 700, 905] };
  const S = (() => { const r = rng(41), rooms = []; for (let tier = 0; tier < 3; tier++) for (let i = 0; i < 10; i++) rooms.push([112 + i * 95 + (r() - .5) * 40, 800 + tier * 118 + (r() - .5) * 64, 54 + r() * 40, 40 + r() * 24, tier, i]);
    const order = rooms.map((_, i) => i).sort((a, b) => (rooms[a][4] * 3 + Math.abs(rooms[a][5] - 1.5) * .9) - (rooms[b][4] * 3 + Math.abs(rooms[b][5] - 1.5) * .9)); const rank = []; order.forEach((ri, k) => rank[ri] = k); return { rooms, rank, links: [1, 4, 7, 8] }; })();
  const M = (() => { const r = rng(97), rooms = []; let guard = 0; while (rooms.length < 50 && guard++ < 6000) { const a = r() * TAU, q = Math.sqrt(r()), x = 540 + Math.cos(a) * q * 330, y = 905 + Math.sin(a) * q * 175, w = 42 + r() * 24, h = 30 + r() * 16;
      if (y - h / 2 < SURF + 70) continue; if (rooms.every(o => Math.abs(o[0] - x) > (o[2] + w) / 2 + 10 || Math.abs(o[1] - y) > (o[3] + h) / 2 + 10)) rooms.push([x, y, w, h]); }
    rooms.sort((a, b) => Math.hypot(a[0] - 540, a[1] - 760) - Math.hypot(b[0] - 540, b[1] - 760));
    const par = rooms.map((o, i) => { let b = -1, bd = 1e9; for (let j = 0; j < i; j++) { const d = Math.hypot(o[0] - rooms[j][0], o[1] - rooms[j][1]); if (d < bd) { bd = d; b = j; } } return b; });
    const ghosts = []; guard = 0; while (ghosts.length < 250 && guard++ < 30000) { const a = r() * TAU, q = Math.sqrt(r()), x = 540 + Math.cos(a) * q * 1520, y = 1640 + Math.sin(a) * q * 900, w = 60 + r() * 60, h = 42 + r() * 34;
      if (y - h / 2 < SURF + 90) continue; if (Math.abs(x - 540) < 400 && Math.abs(y - 905) < 240) continue; if (ghosts.every(o => Math.abs(o[0] - x) > (o[2] + w) / 2 + 26 || Math.abs(o[1] - y) > (o[3] + h) / 2 + 26)) ghosts.push([x, y, w, h]); }
    const gpar = ghosts.map((o, i) => { let b = -1, bd = 1e9; for (let j = 0; j < i; j++) { const d = Math.hypot(o[0] - ghosts[j][0], o[1] - ghosts[j][1]); if (d < bd) { bd = d; b = j; } } return bd < 420 ? b : -1; });
    return { rooms, par, ghosts, gpar }; })();

  // ---------------------------------------------------------------- scenes
  const MAPK = 58, MAPC = [540, 1090], zoomTo = (s, z) => { const [x, y] = proj(s.lon, s.lat, MAPK, ...MAPC), k = lerp(MAPK, 190, z), tx = lerp(x, 540, z), ty = lerp(y, 900, z); return [k, tx - (s.lon - L0) * KX * k, ty + (s.lat - P0) * k]; };
  const LABS = [[110, -62], [-150, 74], [70, 76], [-120, -64], [130, 30], [-140, 20]], LAB = sites.map((s, i) => s.label || LABS[i % LABS.length]), RING = ep.ug.ring === undefined ? { lon: 34.8, lat: 38.55, r: 62, text: 'CAPPADOCIA' } : ep.ug.ring;
  function hookScene(u, lt, d, t, outro) { drawMap(MAPK, ...MAPC);
    if (!outro && RING) { const [cx, cy] = proj(RING.lon, RING.lat, MAPK, ...MAPC), a = ap(lt, .5) * (1 - .45 * prog(lt, 2.4, .6)); g.save(); g.globalAlpha = a; g.setLineDash([10, 9]); g.strokeStyle = 'rgba(230,240,255,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, RING.r, 0, TAU); g.stroke(); g.setLineDash([]);
      font(800, 24, 3); g.fillStyle = 'rgba(230,240,255,.85)'; g.textAlign = 'center'; g.fillText(RING.text, cx, cy + RING.r + 34); g.restore(); }
    sites.forEach((s, i) => { const [x, y] = proj(s.lon, s.lat, MAPK, ...MAPC), a = outro ? ap(lt, .15 + i * .25) : ap(lt, (ep.ug.dotsAt ? wordT(0, new RegExp(ep.ug.dotsAt, 'i'), .3) : wordT(0, /^cappadocia/i, .3)) + .25 + i * .35); dot(x, y, a, t + i * .3); pill(x + LAB[i][0], y + LAB[i][1], (outro ? '#' + (sites.length - i) + '  ' : '') + s.name.toUpperCase(), a, 28); }); }
  function locate(si, i, u, lt, d, t) { const s = sites[i], cut = Math.min(d * .42, 3.0), z = eio(prog(lt, .25, cut - .5)), [k, cx, cy] = zoomTo(s, z);
    if (lt < cut + .35) { drawMap(k, cx, cy); const [x, y] = proj(s.lon, s.lat, k, cx, cy); dot(x, y, ap(lt, .1), t, 1 + z * .6); pill(x, y + 86 + z * 20, s.name.toUpperCase() + '  ·  ' + s.place.toUpperCase(), ap(lt, .35), 30); }
    const f = prog(lt, cut, .35); if (f > 0) { g.save(); g.globalAlpha = f; siteDraw(s, si, 'A', lt - cut, d - cut, t); g.restore(); } }
  function base(kind, seed, t) { g.fillStyle = '#241a14'; g.fillRect(0, 0, W, H); sky(t); earth(seed); skyline(kind, t); }
  const fl = (t, i) => .9 + .1 * Math.sin(t * 6.3 + i * 1.7);

  let ZS = 1.3, PAN = 0; const X = x => 540 + (x - 540) * ZS, Y = y => SURF + (y - SURF - PAN) * ZS;      // world -> screen for the current site zoom and vertical pan
  function world(fn, sc = ZS, cy = SURF) { g.save(); g.translate(540, cy); g.scale(sc, sc); g.translate(-540, -SURF - PAN); fn(); g.restore(); }
  const cross = {
    aydintepe(si, ph, lt, d, t) { ZS = 1.35; const B = ph === 'B', tf = B ? 99 : wordT(si, /^1988/, .5) - (segs[si].end - segs[si].start - d);   // time of the find, local to this part
      const digA = B ? 1 : prog(lt, Math.max(.2, tf - 1.0), .9), reach = B ? 2000 : eout(prog(lt, Math.max(.9, tf - .1), 1.6)) * 640;
      const drawNet = lit => { A.rooms.forEach(([x, y, w, h, jx, jy]) => tunnel([[x, y], [jx, jy]], 22, lit)); tunnel(A.main, 34, lit); A.rooms.forEach(([x, y, w, h], i) => room(x, y, w, h, lit, fl(t, i)));
        A.vents.forEach(vx => { const [, vy] = along(A.main, (vx - 80) / 920); g.beginPath(); g.moveTo(vx - 4, SURF + 2); g.lineTo(vx + 4, SURF + 2); g.lineTo(vx + 13, vy - 14); g.lineTo(vx - 13, vy - 14); g.closePath(); g.fillStyle = '#100905'; g.fill(); g.strokeStyle = lit > .05 ? 'rgba(190,225,255,.55)' : 'rgba(150,108,74,.45)'; g.lineWidth = 2.5; g.stroke();
          if (lit > .05) for (let k = 0; k < 3; k++) { const p = (t * .45 + k / 3 + vx * .01) % 1; g.fillStyle = `rgba(200,232,255,${.75 * Math.sin(p * Math.PI)})`; g.beginPath(); g.arc(vx + Math.sin(p * 9 + vx) * 3, lerp(vy - 18, SURF - 6, p), 3.2, 0, TAU); g.fill(); } }); };
      world(() => { base('town', 11, t); drawNet(0); g.save(); g.beginPath(); g.arc(610, 800, reach, 0, TAU); g.clip(); drawNet(1); g.restore();
        if (!B) { const dy = lerp(SURF, 772, eout(digA)); g.fillStyle = '#100905'; g.fillRect(596, SURF - 2, 28, dy - SURF + 2); g.strokeStyle = 'rgba(255,214,150,.5)'; g.lineWidth = 2; g.strokeRect(596, SURF - 2, 28, dy - SURF + 2);
          if (reach > 5) { const gr = g.createLinearGradient(0, SURF, 0, 800); gr.addColorStop(0, 'rgba(255,240,200,.75)'); gr.addColorStop(1, 'rgba(255,240,200,.15)'); g.fillStyle = gr; g.fillRect(599, SURF, 22, 150); glow(610, 792, 90, 'rgba(255,236,180,A)', .5); } }
        else { const [ex, ey] = along(A.main, (t * .11) % 1); glow(ex, ey, 46, 'rgba(255,255,230,A)', .9); } });
      if (!B) { const ba = ap(lt, Math.max(1.2, tf + .5)); if (ba > 0) { g.save(); g.globalAlpha = ba; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(58, SURF + 4); g.lineTo(38, SURF + 4); g.lineTo(38, Y(800)); g.lineTo(58, Y(800)); g.stroke(); g.restore(); pill(196, (SURF + Y(800)) / 2 - 22, '2–5 m DOWN', ba, 28); }
        stat(540, 1230, 'FOUND IN 1988', 'DURING BUILDING WORK', ap(lt, Math.max(.9, tf)), 88); }
      else { const t1 = wordT(si, /^kilomet/i, .08), t2 = wordT(si, /^wide/i, .45), t3 = wordT(si, /^round/i, .7);
        stat(540, 1220, 'ABOUT 1 KM', 'OF GALLERIES', ap(lt, t1) * (1 - prog(lt, t2 - .5, .35)), 104);
        callout(X(390), Y(842), 290, 1030, 'GALLERY', ap(lt, t2 - .25) * (1 - prog(lt, t3 + 2.6, .4)));
        bubble(290, 1215, 150, ap(lt, t2 - .25), () => { g.fillStyle = '#3a2a1e'; g.fillRect(-200, -200, 400, 400); g.translate(14, -6); g.scale(.84, .84); g.beginPath(); g.roundRect(-48, -104, 96, 192, [42, 42, 6, 6]); const gr = g.createLinearGradient(0, -104, 0, 88); gr.addColorStop(0, '#ffe2a0'); gr.addColorStop(1, '#c9853f'); g.fillStyle = gr; g.fill(); g.fillStyle = '#241a14'; g.fillRect(-260, 88, 520, 160); person(4, 88, 162); dim(-48, 112, 48, 112, '1 m', 'B'); dim(-78, -104, -78, 88, '2 m', 'L'); });
        bubble(790, 1215, 150, ap(lt, t3 - .15), () => { g.fillStyle = '#3a2a1e'; g.fillRect(-200, -200, 400, 400); g.beginPath(); g.roundRect(-42, -86, 84, 176, [36, 36, 4, 4]); g.fillStyle = '#e0a55a'; g.fill(); g.fillStyle = '#241a14'; g.fillRect(-200, 90, 400, 110);
          const p = eio(prog(lt, t3 + .25, 1.5)), dx = lerp(-150, 0, p), R = 92; g.save(); g.translate(dx, 90 - R); g.rotate(p * 2.6); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = '#8a7a6a'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#4a4038'; g.stroke(); g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fillStyle = '#2b1d14'; g.fill(); for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(Math.cos(k) * 26, Math.sin(k) * 26); g.lineTo(Math.cos(k) * 80, Math.sin(k) * 80); g.strokeStyle = 'rgba(60,50,42,.5)'; g.lineWidth = 4; g.stroke(); } g.restore(); });
        pill(290, 1396, '1 m WIDE · 2 m HIGH', ap(lt, t2 + .2), 26); pill(790, 1396, 'ROUND STONE DOOR', ap(lt, t3 + .2), 26); } },

    sarayini(si, ph, lt, d, t) { ZS = 1.15; const B = ph === 'B', n = B ? 30 : Math.floor(eout(prog(lt, .5, Math.max(1.6, d - 2.2))) * 30 + .001);
      const R = S.rooms, lit = i => B ? 1 : clamp(n - S.rank[i]), W_ = R[23], C_ = R[7], K_ = R[16], L_ = R[2];
      const tw = wordT(si, /^wells/i, .1), tk = wordT(si, /^workshops/i, .2), tc = wordT(si, /^chimneys/i, .3), tl = wordT(si, /^lamp/i, .4), tg = wordT(si, /^largest/i, .7);
      const wa = B ? ap(lt, tw - .2) : 0, ca = B ? ap(lt, tc - .2) : 0, ka = B ? ap(lt, tk - .2) : 0, la = B ? ap(lt, tl - .2) : 0;
      world(() => { base('plain', 23, t);
        for (let tier = 0; tier < 3; tier++) { const row = R.filter(r => r[4] === tier); tunnel(row.map(r => [r[0], r[1]]), 20, B ? 1 : n > tier * 9 ? .8 : 0); }
        S.links.forEach((li, k) => { const a = R[li], b = R[10 + li], c = R[20 + li]; tunnel([[a[0], a[1]], [b[0], b[1]], ...(k % 2 ? [] : [[c[0], c[1]]])], 18, B ? 1 : lit(10 + li)); });
        tunnel([[R[0][0], R[0][1]], [60, SURF + 4]], 22, B ? 1 : n > 0 ? 1 : 0);
        if (wa > 0) { g.save(); g.globalAlpha = wa; g.fillStyle = '#100905'; g.fillRect(W_[0] - 13, W_[1], 26, 150); g.strokeStyle = 'rgba(255,214,150,.5)'; g.lineWidth = 2.5; g.strokeRect(W_[0] - 13, W_[1], 26, 150); g.fillStyle = '#2f9fe0'; g.fillRect(W_[0] - 11, W_[1] + 150 - 46 - 4 * Math.sin(t * 2), 22, 46 + 4 * Math.sin(t * 2)); glow(W_[0], W_[1] + 120, 50, 'rgba(90,190,255,A)', .5); g.restore(); }
        if (ca > 0) { g.save(); g.globalAlpha = ca; g.fillStyle = '#100905'; g.fillRect(C_[0] - 9, SURF - 14, 18, C_[1] - SURF + 14); g.strokeStyle = 'rgba(255,214,150,.5)'; g.lineWidth = 2.5; g.strokeRect(C_[0] - 9, SURF - 14, 18, C_[1] - SURF + 14); for (let k = 0; k < 5; k++) { const p = (t * .3 + k / 5) % 1; g.fillStyle = `rgba(220,225,235,${.5 * (1 - p)})`; g.beginPath(); g.arc(C_[0] + Math.sin(p * 5 + k) * 16 * p, SURF - 20 - p * 190, 9 + p * 26, 0, TAU); g.fill(); } g.restore(); }
        R.forEach(([x, y, w, h], i) => room(x, y, w, h, lit(i), fl(t, i)));
        if (ka > 0) { const k = K_; g.save(); g.globalAlpha = ka; g.strokeStyle = '#ffd24d'; g.lineWidth = 4; g.beginPath(); g.roundRect(k[0] - k[2] / 2 - 8, k[1] - k[3] / 2 - 8, k[2] + 16, k[3] + 16, 22); g.stroke(); g.fillStyle = '#071224'; g.fillRect(k[0] - 18, k[1] + 2, 36, 7); g.fillRect(k[0] - 13, k[1] + 9, 5, 12); g.fillRect(k[0] + 8, k[1] + 9, 5, 12); g.restore(); }
        if (la > 0) [2, 5, 11, 14, 19, 22, 26, 28].forEach((ri, q) => { const r = R[ri]; glow(r[0] - r[2] * .3, r[1] - r[3] * .2, 20, 'rgba(255,250,210,A)', la * (.6 + .4 * Math.sin(t * 9 + q * 2))); g.fillStyle = `rgba(255,252,225,${la})`; g.beginPath(); g.arc(r[0] - r[2] * .3, r[1] - r[3] * .2, 4.5, 0, TAU); g.fill(); }); });
      if (!B) { const t2 = wordT(si, /^20,000/, .6) - (segs[si].end - segs[si].start - d); stat(280, 1330, String(n), n === 1 ? 'CHAMBER' : 'CHAMBERS', ap(lt, .5), 124); stat(760, 1330, '20,000 m²', 'UNCOVERED SO FAR', ap(lt, Math.max(1, t2)), 84); }
      else { const off = 1 - prog(lt, tg - .5, .35);
        callout(X(W_[0]) + 16, Y(W_[1] + 120), X(W_[0]) + 190, 1300, 'WELLS', wa * off); callout(X(K_[0] + K_[2] / 2 + 8), Y(K_[1]), 900, 1215, 'WORKSHOPS', ka * off);
        callout(X(C_[0]), SURF - 80, X(C_[0]) + 40, 450, 'CHIMNEYS', ca * off); callout(X(L_[0] - L_[2] * .3), Y(L_[1] - L_[3] * .2), 190, 1215, 'LAMP NICHES', la * off);
        stat(540, 1320, "TURKEY'S LARGEST?", 'BY FLOOR AREA, ARCHAEOLOGISTS SAY', ap(lt, tg - .15), 80); } },

    matiate(si, ph, lt, d, t) { ZS = 1.25; const B = ph === 'B', tz = B ? wordT(si, /^less/i, .45) - .1 : 1e9, z = B ? eio(prog(lt, tz, 1.5)) : 0, sc = lerp(ZS, .36, z), tf = B ? 0 : wordT(si, /^2020/, .7) - (segs[si].end - segs[si].start - d);
      const n = B ? Math.floor(eout(prog(lt, .2, Math.max(1.5, tz - .5))) * 50 + .001) : Math.floor(eout(prog(lt, Math.max(.8, tf - .2), 2.2)) * 12 + .001), first = M.rooms[0];
      g.fillStyle = '#241a14'; g.fillRect(0, 0, W, H);
      world(() => { sky(t); earth(37); skyline('oldtown', t);
        if (z > 0) { M.ghosts.forEach((o, i) => { const j = M.gpar[i]; if (j >= 0) tunnel([[o[0], o[1]], [M.ghosts[j][0], M.ghosts[j][1]]], 16, 0, .6 * z); }); M.ghosts.forEach(([x, y, w, h], i) => ghostRoom(x, y, w, h, z * clamp((z * 1.4 - Math.hypot(x - 540, y - 905) / 2200) * 3))); }
        M.rooms.forEach((o, i) => { const j = M.par[i]; if (j >= 0) tunnel([[o[0], o[1]], [M.rooms[j][0], M.rooms[j][1]]], 13, i < n ? 1 : 0); });
        tunnel([[first[0], first[1]], [540, SURF + 4]], 18, n > 0 ? 1 : 0);
        M.rooms.forEach(([x, y, w, h], i) => room(x, y, w, h, clamp(n - i), fl(t, i)));
        if (!B) { const beam = ap(lt, Math.max(.3, tf - .7), .6); if (beam > 0) { const gr = g.createLinearGradient(0, SURF, 0, first[1]); gr.addColorStop(0, `rgba(255,240,200,${.8 * beam})`); gr.addColorStop(1, `rgba(255,240,200,${.1 * beam})`); g.fillStyle = gr; g.beginPath(); g.moveTo(530, SURF); g.lineTo(550, SURF); g.lineTo(first[0] + 26, first[1]); g.lineTo(first[0] - 26, first[1]); g.fill(); } } }, sc, lerp(SURF, 520, z));
      if (!B) stat(540, 1330, 'FOUND IN 2020', 'UNDER THE OLD TOWN OF MIDYAT', ap(lt, Math.max(.8, tf)), 88);
      else { const tp = wordT(si, /^70,000/, .8); stat(540, 1330, 'ABOUT ' + n, 'ROOMS CLEARED', ap(lt, .4) * (1 - prog(lt, tz - .1, .4)), 104);
        const ba = ap(lt, tz + .9) * (1 - .0 * prog(lt, tp, .3)); if (ba > 0) { g.save(); g.globalAlpha = ba; const bx = 150, bw = 780, by = 1120; g.beginPath(); g.roundRect(bx, by, bw, 46, 23); g.fillStyle = 'rgba(7,18,36,.85)'; g.fill(); g.strokeStyle = 'rgba(255,220,150,.7)'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.roundRect(bx + 5, by + 5, (bw - 10) * .05 * eout(prog(lt, tz + 1.1, .6)) + 14, 36, 18); g.fillStyle = '#ffd24d'; g.fill(); g.restore();
          stat(540, 1096, 'UNDER 5% EXCAVATED', '', ba, 64); }
        const pa = ap(lt, tp - .2); stat(540, 1310, 'UP TO ' + Math.round(eout(prog(lt, tp - .2, 1.1)) * 70) + ',000', 'PEOPLE AT ITS PEAK (ESTIMATE)', pa, 108); } },
  };

  // ---------------------------------------------------------------- generic, data-driven sites (site.layout + site.A / site.B cue lists)
  const layouts = {};
  function layoutOf(s) { if (layouts[s.key]) return layouts[s.key]; const L = s.layout, r = rng(L.seed || 7), rooms = [], tunnels = [], lvl = []; let order = null, bottom = 1100, extra = {};
    const tree = (list) => list.forEach((o, i) => { let b = -1, bd = 1e9; for (let j = 0; j < i; j++) { const d = Math.hypot(o[0] - list[j][0], o[1] - list[j][1]); if (d < bd) { bd = d; b = j; } } if (b >= 0) tunnels.push({ pts: [[o[0], o[1]], [list[b][0], list[b][1]]], w: 13, room: i }); });
    if (L.type === 'galleries') { const y0 = L.y || 810, pts = [[70, y0]]; let x = 70; while (x < 1010) { const run = 130 + r() * 110, dy = (r() - .5) * 110; pts.push([Math.min(x + run, 1010), pts.at(-1)[1]]); x += run; if (x < 960) { pts.push([x + 46, clamp(pts.at(-1)[1] + dy, y0 - 50, y0 + 70)]); x += 46; } }
      tunnels.push({ pts, w: 34, main: true }); for (let i = 0; i < (L.rooms || 5); i++) { const f = (i + .5 + (r() - .5) * .5) / (L.rooms || 5), [jx, jy] = along(pts, f), up = r() > .5 ? -1 : 1, rx = jx + (r() - .5) * 60, ry = jy + up * (66 + r() * 22); rooms.push([rx, ry, 78 + r() * 34, 48 + r() * 16]); tunnels.push({ pts: [[rx, ry], [jx, jy]], w: 22, room: i }); }
      extra.vents = Array.from({ length: L.vents || 0 }, (_, i) => 150 + (i + .5) * 800 / (L.vents || 1) + (r() - .5) * 60); extra.main = pts; bottom = y0 + 160; }
    else if (L.type === 'grid') { const T = L.tiers || 3, C = L.cols || 10; for (let tier = 0; tier < T; tier++) for (let i = 0; i < C; i++) rooms.push([112 + i * (856 / (C - 1)) + (r() - .5) * 40, 800 + tier * 118 + (r() - .5) * 64, 54 + r() * 40, 40 + r() * 24, tier, i]);
      for (let tier = 0; tier < T; tier++) tunnels.push({ pts: rooms.filter(o => o[4] === tier).map(o => [o[0], o[1]]), w: 20, tier }); for (let c = 1; c < C; c += 3) for (let tier = 0; tier < T - 1; tier++) tunnels.push({ pts: [[rooms[tier * C + c][0], rooms[tier * C + c][1]], [rooms[(tier + 1) * C + c][0], rooms[(tier + 1) * C + c][1]]], w: 18, room: (tier + 1) * C + c });
      tunnels.push({ pts: [[rooms[0][0], rooms[0][1]], [60, SURF + 4]], w: 22, room: 0 }); order = rooms.map((_, i) => i).sort((a, b) => (rooms[a][4] * 3 + rooms[a][5] * .9) - (rooms[b][4] * 3 + rooms[b][5] * .9)); bottom = 800 + T * 118; }
    else if (L.type === 'cluster') { const n = L.count || 40, cy = L.cy || 905, rx = L.rx || 330, ry = L.ry || 175; let guard = 0; while (rooms.length < n && guard++ < 8000) { const a = r() * TAU, q = Math.sqrt(r()), x = 540 + Math.cos(a) * q * rx, y = cy + Math.sin(a) * q * ry, w = 42 + r() * 26, h = 30 + r() * 18;
        if (y - h / 2 < SURF + 70) continue; if (rooms.every(o => Math.abs(o[0] - x) > (o[2] + w) / 2 + 10 || Math.abs(o[1] - y) > (o[3] + h) / 2 + 10)) rooms.push([x, y, w, h]); }
      rooms.sort((a, b) => Math.hypot(a[0] - 540, a[1] - 760) - Math.hypot(b[0] - 540, b[1] - 760)); tree(rooms); tunnels.push({ pts: [[rooms[0][0], rooms[0][1]], [540, SURF + 4]], w: 18, room: 0 }); bottom = cy + ry + 40; }
    else if (L.type === 'levels') { const N = L.levels || 8, sp = L.spacing || 104; for (let k = 0; k < N; k++) { const y = SURF + 118 + k * sp, m = 3 + (r() > .5 ? 1 : 0), xs = []; for (let i = 0; i < m; i++) xs.push(190 + (i + .5) * 700 / m + (r() - .5) * 50); const ids = xs.map(x => { rooms.push([x, y + (r() - .5) * 14, 84 + r() * 44, 46 + r() * 12, k]); return rooms.length - 1; }); lvl.push(ids);
        tunnels.push({ pts: [[150, y], ...ids.map(i => [rooms[i][0], rooms[i][1]]), [930, y]], w: 20, level: k }); if (k) { const side = k % 2 ? 930 : 150; tunnels.push({ pts: [[side, y - sp], [side + (k % 2 ? 26 : -26), y - sp / 2], [side, y]], w: 18, level: k }); } }
      tunnels.push({ pts: [[rooms[0][0] - 60, rooms[0][1]], [110, SURF + 4]], w: 20, level: 0 }); extra.shaft = [L.shaftX || 540, SURF + 118 + (N - 1) * sp + 30]; extra.N = N; extra.sp = sp; bottom = SURF + 118 + (N - 1) * sp + 70; }
    else if (L.type === 'cistern') { const C = L.cols || 7, x0 = 150, x1 = 930, top = SURF + (L.depth || 110), h = L.height || 360; for (let i = 0; i < C; i++) rooms.push([x0 + 60 + i * (x1 - x0 - 120) / (C - 1), top + h / 2, 30, h]); extra.hall = [x0, top, x1 - x0, h]; extra.water = L.water === undefined ? .3 : L.water; bottom = top + h + 40; }
    const ghosts = [], gpar = []; if (L.ghosts) { let guard = 0; const cy = (L.cy || 905); while (ghosts.length < L.ghosts && guard++ < 30000) { const a = r() * TAU, q = Math.sqrt(r()), x = 540 + Math.cos(a) * q * 1520, y = 1640 + Math.sin(a) * q * 900, w = 60 + r() * 60, h = 42 + r() * 34;
        if (y - h / 2 < SURF + 90) continue; if (Math.abs(x - 540) < 420 && Math.abs(y - cy) < 260) continue; if (ghosts.every(o => Math.abs(o[0] - x) > (o[2] + w) / 2 + 26 || Math.abs(o[1] - y) > (o[3] + h) / 2 + 26)) ghosts.push([x, y, w, h]); }
      ghosts.forEach((o, i) => { let b = -1, bd = 1e9; for (let j = 0; j < i; j++) { const d = Math.hypot(o[0] - ghosts[j][0], o[1] - ghosts[j][1]); if (d < bd) { bd = d; b = j; } } gpar.push(bd < 420 ? b : -1); }); }
    const rank = []; (order || rooms.map((_, i) => i)).forEach((ri, k) => rank[ri] = k);
    return layouts[s.key] = { type: L.type, rooms, tunnels, lvl, rank, bottom, extra, ghosts, gpar }; }
  const POS = { mid: [540, 1330], left: [280, 1330], right: [770, 1330], upper: [540, 1120], top: [540, 520] };
  const fmt = n => Math.round(n).toLocaleString('en-US');
  function generic(s, si, ph, lt, d, t) { const Lx = layoutOf(s), R = Lx.rooms, B = ph === 'B', cues = (B ? s.B : s.A) || [], off = B ? 0 : (segs[si].end - segs[si].start - d);
    const at = c => typeof c.at === 'number' ? c.at : (c.at ? wordT(si, new RegExp(c.at, 'i'), .5) - off : 0), until = c => c.until ? wordT(si, new RegExp(c.until, 'i'), .9) - off : 1e9, vis = c => ap(lt, Math.max(.05, at(c) - .2)) * (1 - prog(lt, until(c) - .45, .35));
    ZS = s.zoom || 1.2; PAN = 0;
    // how much is lit: rooms (or levels / columns) come on over time
    const cnt = cues.find(c => c.cue === 'count' && c.light !== false), find = B ? null : (s.find || { kind: 'beam', x: 540 }), tf = find && find.at ? wordT(si, new RegExp(find.at, 'i'), .5) - off : 1.0;
    const total = Lx.type === 'levels' ? Lx.extra.N : R.length, startLit = B ? (s.litB === undefined ? (cnt ? 0 : total) : s.litB * total) : 0, aLit = (s.litA === undefined ? .3 : s.litA) * total;
    let nLit = B ? startLit : eout(prog(lt, Math.max(.5, tf - .1), 2.2)) * aLit; if (cnt) { const p = eout(prog(lt, Math.max(.05, at(cnt)), cnt.over || 3)); nLit = lerp(cnt.fromLit === undefined ? startLit : cnt.fromLit * total, total, p); }
    const zc = cues.find(c => c.cue === 'zoomout'), z = zc ? eio(prog(lt, at(zc), 1.5)) : 0, sc = lerp(ZS, .36, z);
    if (Lx.type === 'levels') { const cur = clamp(nLit - 1, 0, Lx.extra.N - 1), yCur = SURF + 118 + cur * Lx.extra.sp; PAN = Math.max(0, yCur - (SURF + (s.panAt || 430))); }
    const litRoom = i => Lx.type === 'levels' ? clamp(nLit - R[i][4]) : clamp(nLit - Lx.rank[i]), litTun = tn => tn.level !== undefined ? clamp(nLit - tn.level) : tn.tier !== undefined ? (nLit > tn.tier * (R.length / 3) ? 1 : 0) : tn.room !== undefined ? litRoom(tn.room) : (nLit > 0 ? 1 : 0);
    const feats = cues.filter(c => c.cue === 'callout' && c.feature), fa = k => { const c = feats.find(c => c.feature === k); return c ? [ap(lt, Math.max(.05, at(c) - .2)), c] : [0, null]; };
    g.fillStyle = '#241a14'; g.fillRect(0, 0, W, H);
    world(() => { sky(t); earth(s.layout.seed || 7); skyline(s.skyline || 'town', t);
      if (z > 0) { Lx.ghosts.forEach((o, i) => { const j = Lx.gpar[i]; if (j >= 0) tunnel([[o[0], o[1]], [Lx.ghosts[j][0], Lx.ghosts[j][1]]], 16, 0, .6 * z); }); Lx.ghosts.forEach(([x, y, w, h]) => ghostRoom(x, y, w, h, z * clamp((z * 1.4 - Math.hypot(x - 540, y - 905) / 2200) * 3))); }
      if (Lx.type === 'cistern') { const [hx, hy, hw, hh] = Lx.extra.hall, lit = clamp(nLit / R.length * 1.2), wl = hy + hh * (1 - Lx.extra.water);
        g.fillStyle = '#100905'; g.fillRect(hx, hy, hw, hh); const gr = g.createLinearGradient(0, hy, 0, hy + hh); gr.addColorStop(0, `rgba(120,70,36,${.9 * lit})`); gr.addColorStop(1, `rgba(214,140,66,${.85 * lit})`); g.fillStyle = gr; g.fillRect(hx, hy, hw, hh);
        tunnel([[hx + 30, hy + 60], [hx - 40, hy - 20], [hx - 70, SURF + 4]], 22, lit);
        if (Lx.extra.water) { const wg = g.createLinearGradient(0, wl, 0, hy + hh); wg.addColorStop(0, `rgba(60,160,220,${.35 + .5 * lit})`); wg.addColorStop(1, `rgba(12,50,90,${.6 + .35 * lit})`); g.fillStyle = wg; g.fillRect(hx, wl, hw, hy + hh - wl); }
        R.forEach(([x, , w], i) => { const L1 = clamp(nLit - i); g.fillStyle = L1 > 0 ? `rgba(${lerp(60, 236, L1)},${lerp(44, 214, L1)},${lerp(34, 176, L1)},1)` : '#3c2c22'; g.fillRect(x - w / 2, hy + 26, w, hh - 26); g.fillRect(x - w / 2 - 12, hy + 14, w + 24, 16); g.fillRect(x - w / 2 - 8, hy + hh - 14, w + 16, 14);
          if (s.layout.stacked) { g.fillRect(x - w / 2 - 9, hy + hh * .5 - 8, w + 18, 16); g.fillStyle = 'rgba(40,26,16,.55)'; g.fillRect(x - w / 2 - 9, hy + hh * .5 - 2, w + 18, 3); }
          if ((s.layout.heads || []).includes(i)) { const ha = cues.find(c => c.cue === 'callout' && c.feature === 'heads'), hv = ha ? ap(lt, Math.max(.05, at(ha) - .3)) : 0, bw = w + 34, bh = 46, by = hy + hh - bh; g.fillStyle = `rgba(${lerp(90, 255, hv)},${lerp(80, 214, hv)},${lerp(70, 110, hv)},1)`; g.beginPath(); g.roundRect(x - bw / 2, by, bw, bh, 8); g.fill(); g.fillStyle = 'rgba(50,30,14,.8)'; g.beginPath(); g.arc(x - 11, by + 30, 4, 0, TAU); g.arc(x + 11, by + 30, 4, 0, TAU); g.fill(); g.strokeStyle = 'rgba(50,30,14,.8)'; g.lineWidth = 3; g.beginPath(); g.arc(x, by + 26, 9, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); for (let q = -2; q <= 2; q++) { g.beginPath(); g.moveTo(x + q * 9, by + 44); g.quadraticCurveTo(x + q * 13 + 4 * Math.sin(t * 3 + q), by + 54, x + q * 12, by + 46 + 0); g.stroke(); } }
          if (Lx.extra.water) { g.fillStyle = `rgba(190,230,255,${.22 * L1 * (.7 + .3 * Math.sin(t * 2 + i))})`; g.fillRect(x - w / 2, wl, w, hy + hh - wl); } });
        g.strokeStyle = lit > .05 ? `rgba(255,214,150,${.3 + .4 * lit})` : 'rgba(150,108,74,.5)'; g.lineWidth = 4; for (let i = 0; i < R.length - 1; i++) { const xa = R[i][0], xb = R[i + 1][0]; g.beginPath(); g.arc((xa + xb) / 2, hy + 16, (xb - xa) / 2 - 12, Math.PI, 0); g.stroke(); }
        if (Lx.extra.water) for (let k = 0; k < 7; k++) { const yy = wl + 12 + k * ((hy + hh - wl - 16) / 7), ph2 = t * .6 + k; g.strokeStyle = `rgba(200,235,255,${.18 * lit})`; g.lineWidth = 2; g.beginPath(); g.moveTo(hx + 20 + 30 * Math.sin(ph2), yy); g.lineTo(hx + hw - 20 - 30 * Math.cos(ph2), yy); g.stroke(); }
        g.strokeStyle = lit > .05 ? `rgba(255,214,150,${.4 + .4 * lit})` : 'rgba(150,108,74,.55)'; g.lineWidth = 5; g.strokeRect(hx, hy, hw, hh); }
      else { if (Lx.extra.shaft) { const [sx, sy] = Lx.extra.shaft, sl = clamp(nLit / 2); g.fillStyle = '#100905'; g.fillRect(sx - 14, SURF - 2, 28, sy - SURF); g.strokeStyle = sl > .05 ? 'rgba(190,225,255,.6)' : 'rgba(150,108,74,.45)'; g.lineWidth = 2.5; g.strokeRect(sx - 14, SURF - 2, 28, sy - SURF);
          if (sl > .05) for (let k = 0; k < 6; k++) { const p = (t * .25 + k / 6) % 1; g.fillStyle = `rgba(200,232,255,${.7 * Math.sin(p * Math.PI)})`; g.beginPath(); g.arc(sx + Math.sin(p * 14 + k) * 5, lerp(SURF, sy, p), 3.4, 0, TAU); g.fill(); } }
        Lx.tunnels.forEach(tn => tunnel(tn.pts, tn.w, litTun(tn)));
        (Lx.extra.vents || []).forEach(vx => { const [, vy] = along(Lx.extra.main, (vx - 70) / 940), lit = nLit > 0; g.beginPath(); g.moveTo(vx - 4, SURF + 2); g.lineTo(vx + 4, SURF + 2); g.lineTo(vx + 13, vy - 14); g.lineTo(vx - 13, vy - 14); g.closePath(); g.fillStyle = '#100905'; g.fill(); g.strokeStyle = lit ? 'rgba(190,225,255,.55)' : 'rgba(150,108,74,.45)'; g.lineWidth = 2.5; g.stroke();
          if (lit) for (let k = 0; k < 3; k++) { const p = (t * .45 + k / 3 + vx * .01) % 1; g.fillStyle = `rgba(200,232,255,${.75 * Math.sin(p * Math.PI)})`; g.beginPath(); g.arc(vx + Math.sin(p * 9 + vx) * 3, lerp(vy - 18, SURF - 6, p), 3.2, 0, TAU); g.fill(); } });
        const [wa, wc] = fa('well'), [ca, cc] = fa('chimney');
        if (wa > 0) { const w = R[wc.room]; g.save(); g.globalAlpha = wa; g.fillStyle = '#100905'; g.fillRect(w[0] - 13, w[1], 26, 150); g.strokeStyle = 'rgba(255,214,150,.5)'; g.lineWidth = 2.5; g.strokeRect(w[0] - 13, w[1], 26, 150); g.fillStyle = '#2f9fe0'; g.fillRect(w[0] - 11, w[1] + 104 - 4 * Math.sin(t * 2), 22, 46 + 4 * Math.sin(t * 2)); glow(w[0], w[1] + 120, 50, 'rgba(90,190,255,A)', .5); g.restore(); }
        if (ca > 0) { const c = R[cc.room]; g.save(); g.globalAlpha = ca; g.fillStyle = '#100905'; g.fillRect(c[0] - 9, SURF - 14, 18, c[1] - SURF + 14); g.strokeStyle = 'rgba(255,214,150,.5)'; g.lineWidth = 2.5; g.strokeRect(c[0] - 9, SURF - 14, 18, c[1] - SURF + 14); for (let k = 0; k < 5; k++) { const p = (t * .3 + k / 5) % 1; g.fillStyle = `rgba(220,225,235,${.5 * (1 - p)})`; g.beginPath(); g.arc(c[0] + Math.sin(p * 5 + k) * 16 * p, SURF - 20 - p * 190, 9 + p * 26, 0, TAU); g.fill(); } g.restore(); }
        R.forEach(([x, y, w, h], i) => room(x, y, w, h, litRoom(i), fl(t, i)));
        const [la] = fa('lamps'); if (la > 0) R.forEach((r2, q) => { if (q % 3) return; glow(r2[0] - r2[2] * .3, r2[1] - r2[3] * .2, 20, 'rgba(255,250,210,A)', la * (.6 + .4 * Math.sin(t * 9 + q * 2))); g.fillStyle = `rgba(255,252,225,${la})`; g.beginPath(); g.arc(r2[0] - r2[2] * .3, r2[1] - r2[3] * .2, 4.5, 0, TAU); g.fill(); });
        feats.forEach(c => { if (['well', 'chimney', 'lamps'].includes(c.feature) || c.room === undefined) return; const a = vis(c), k = R[c.room]; if (a <= 0) return; g.save(); g.globalAlpha = a; g.strokeStyle = '#ffd24d'; g.lineWidth = 4; g.beginPath(); g.roundRect(k[0] - k[2] / 2 - 8, k[1] - k[3] / 2 - 8, k[2] + 16, k[3] + 16, 22); g.stroke();
          if (c.feature === 'door') { g.beginPath(); g.arc(k[0] + k[2] / 2 + 14, k[1], 17, 0, TAU); g.fillStyle = '#8a7a6a'; g.fill(); g.strokeStyle = '#4a4038'; g.lineWidth = 3; g.stroke(); } g.restore(); }); }
      if (find && lt > .1) { const fx = find.x || 540, first = Lx.type === 'cistern' ? [fx, Lx.extra.hall[1] + Lx.extra.hall[3] * .55] : (R[0] || [fx, SURF + 140]), digA = eout(prog(lt, Math.max(.2, tf - 1.0), .9)), on = ap(lt, Math.max(.3, tf - .3), .6);
        if (find.kind === 'shaft') { const [, ty] = Lx.extra.main ? along(Lx.extra.main, (fx - 70) / 940) : [0, first[1]], dy = lerp(SURF, ty - 14, digA); g.fillStyle = '#100905'; g.fillRect(fx - 14, SURF - 2, 28, dy - SURF + 2); g.strokeStyle = 'rgba(255,214,150,.5)'; g.lineWidth = 2; g.strokeRect(fx - 14, SURF - 2, 28, dy - SURF + 2); if (on > 0) { g.fillStyle = `rgba(255,240,200,${.5 * on})`; g.fillRect(fx - 11, SURF, 22, ty - SURF); glow(fx, ty, 90, 'rgba(255,236,180,A)', .5 * on); } }
        else if (find.kind === 'beam' && on > 0) { const gr = g.createLinearGradient(0, SURF, 0, first[1]); gr.addColorStop(0, `rgba(255,240,200,${.8 * on})`); gr.addColorStop(1, `rgba(255,240,200,${.1 * on})`); g.fillStyle = gr; g.beginPath(); g.moveTo(fx - 10, SURF); g.lineTo(fx + 10, SURF); g.lineTo(first[0] + 26, first[1]); g.lineTo(first[0] - 26, first[1]); g.fill(); } }
      const rc = cues.find(c => c.cue === 'ruler'); if (rc) { const a = ap(lt, Math.max(.05, at(rc) - .2)); if (a > 0) { const rx = 540 + (64 - 540) / ZS, yb = Lx.type === 'cistern' ? Lx.extra.hall[1] + Lx.extra.hall[3] : Lx.bottom - 40, ye = lerp(SURF, yb, eout(prog(lt, at(rc) - .2, 1.6))); g.save(); g.globalAlpha = a; g.strokeStyle = '#fff'; g.lineWidth = 4 / ZS * 1.2; g.beginPath(); g.moveTo(rx + 16, SURF + 3); g.lineTo(rx, SURF + 3); g.lineTo(rx, ye); g.lineTo(rx + 16, ye); g.stroke(); const nT = rc.ticks || 0; for (let k = 1; k < nT; k++) { const yy = lerp(SURF, yb, k / nT); if (yy < ye) { g.beginPath(); g.moveTo(rx, yy); g.lineTo(rx + 10, yy); g.stroke(); } } g.restore(); } }
    }, sc, lerp(SURF, 520, z));
    // overlays in screen space
    cues.forEach((c, ci) => { const a = vis(c); if (a <= 0 && c.cue !== 'zoomout') return; const [px, py] = Array.isArray(c.pos) ? c.pos : POS[c.pos || 'mid'];
      if (c.cue === 'stat') stat(px, py, c.big, c.small || '', a, c.size || 88);
      else if (c.cue === 'count') { const p = eout(prog(lt, Math.max(.05, at(c)), c.over || 3)), n = lerp(c.from || 0, c.to, p); stat(px, py, (c.big || '{n}').replace('{n}', fmt(c.step ? Math.round(n / c.step) * c.step : n)), c.small || '', a, c.size || 104); }
      else if (c.cue === 'ruler') { const yb = Lx.type === 'cistern' ? Lx.extra.hall[1] + Lx.extra.hall[3] : Lx.bottom - 40; pill(clamp(64 + 130 + (c.dx || 0), 150, 930), clamp(Y(lerp(SURF, yb, .5)), 700, 1380), c.label, a * prog(lt, at(c) + .5, .4), 28); }
      else if (c.cue === 'callout') { let tx, ty; if (c.target) [tx, ty] = [X(c.target[0]), Y(c.target[1])]; else { const k = R[c.room === undefined ? 0 : c.room]; tx = X(k[0]); ty = Y(k[1]); if (c.feature === 'well') ty = Y(k[1] + 120); if (c.feature === 'chimney') ty = SURF - 70; }
        const lab = c.label || [clamp(tx + (ci % 2 ? 150 : -150), 150, 930), c.feature === 'chimney' ? 450 : 1210 + (ci % 3) * 62]; callout(tx, ty, lab[0], lab[1], c.text, a); }
      else if (c.cue === 'bubble') { const bx = c.side === 'right' ? 790 : c.side === 'center' ? 540 : 290, by = 1215;
        if (c.kind === 'section') bubble(bx, by, 150, a, () => { g.fillStyle = '#3a2a1e'; g.fillRect(-200, -200, 400, 400); g.translate(14, -6); g.scale(.84, .84); const ww = c.wide ? 150 : 96; g.beginPath(); g.roundRect(-ww / 2, -104, ww, 192, [42, 42, 6, 6]); const gr = g.createLinearGradient(0, -104, 0, 88); gr.addColorStop(0, '#ffe2a0'); gr.addColorStop(1, '#c9853f'); g.fillStyle = gr; g.fill(); g.fillStyle = '#241a14'; g.fillRect(-260, 88, 520, 160); person(4, 88, c.personH || 162); if (c.w) dim(-ww / 2, 112, ww / 2, 112, c.w, 'B'); if (c.h) dim(-ww / 2 - 30, -104, -ww / 2 - 30, 88, c.h, 'L'); });
        else if (c.kind === 'door') bubble(bx, by, 150, a, () => { g.fillStyle = '#3a2a1e'; g.fillRect(-200, -200, 400, 400); g.beginPath(); g.roundRect(-42, -86, 84, 176, [36, 36, 4, 4]); g.fillStyle = '#e0a55a'; g.fill(); g.fillStyle = '#241a14'; g.fillRect(-200, 90, 400, 110);
          const p = eio(prog(lt, at(c) + .25, 1.5)), dx = lerp(-150, 0, p), RR = 92; g.save(); g.translate(dx, 90 - RR); g.rotate(p * 2.6); g.beginPath(); g.arc(0, 0, RR, 0, TAU); g.fillStyle = '#8a7a6a'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#4a4038'; g.stroke(); g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fillStyle = '#2b1d14'; g.fill(); for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(Math.cos(k) * 26, Math.sin(k) * 26); g.lineTo(Math.cos(k) * 80, Math.sin(k) * 80); g.strokeStyle = 'rgba(60,50,42,.5)'; g.lineWidth = 4; g.stroke(); } g.restore(); });
        if (c.label) pill(bx, by + 181, c.label, a * prog(lt, at(c) + .2, .4), 26); }
      else if (c.cue === 'zoomout' && c.bar) { const ba = ap(lt, at(c) + .9); if (ba > 0) { g.save(); g.globalAlpha = ba; const bx = 150, bw = 780, by = 1120; g.beginPath(); g.roundRect(bx, by, bw, 46, 23); g.fillStyle = 'rgba(7,18,36,.85)'; g.fill(); g.strokeStyle = 'rgba(255,220,150,.7)'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.roundRect(bx + 5, by + 5, (bw - 10) * (c.frac || .05) * eout(prog(lt, at(c) + 1.1, .6)) + 14, 36, 18); g.fillStyle = '#ffd24d'; g.fill(); g.restore(); stat(540, 1096, c.bar, '', ba, 64); } } }); }
  const siteDraw = (s, si, ph, lt, d, t) => s.layout ? generic(s, si, ph, lt, d, t) : cross[s.key](si, ph, lt, d, t);

  return function draw(si, u, lt, d, t) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.textBaseline = 'alphabetic'; g.letterSpacing = '0px';
    const last = segs.length - 1;
    if (si === 0) hookScene(u, lt, d, t, false); else if (si === last) hookScene(u, lt, d, t, true);
    else { const i = Math.floor((si - 1) / 2), s = sites[i]; if (si % 2) locate(si, i, u, lt, d, t); else siteDraw(s, si, 'B', lt, d, t); } };
}
