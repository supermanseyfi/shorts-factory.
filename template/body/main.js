// "What happens in your body" explainer (channel Gut Clock): a stylised body with organs, drawn on a 2D canvas (no footage, no photos).
// Each item is one step on a clock: `clock` (the gold chip), `focus` (organ the camera moves to), optional `label`, `flows` (moving particles),
// `fx` (sweat | flush | flame | beat | sparks | wave), `level` {label, value 0..1} (gauge under the clock) and `cues` (stat cards timed to a caption word).
const ep = await fetch('/build/episode.json').then(r => r.json());
const $ = id => document.getElementById(id), g = $('bg').getContext('2d'), W = 1080, H = 1920, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const prog = (t, t0, d) => clamp((t - t0) / d), eout = x => 1 - Math.pow(1 - x, 3), eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const eback = x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const segs = ep.segments, items = ep.items, TINT = ep.tint || '#ffd24d';
const font = (wt, px, ls = 0) => { g.font = `${wt} ${px}px Montserrat`; g.letterSpacing = ls + 'px'; };
const wordT = (si, re) => { const s = segs[si], w = s.words.find(w => re.test(w.w)); return w ? w.t0 - s.start : null; };

// ------------------------------------------------------------ body space (600 x 1100) and camera
const CAM = { body: [300, 560, .92], brain: [300, 120, 2.1], mouth: [300, 185, 2.2], head: [300, 150, 1.7], heart: [312, 400, 2.0], stomach: [360, 545, 1.9], liver: [245, 520, 1.9], pancreas: [310, 600, 1.9],
  intestine: [300, 770, 1.7], colon: [300, 790, 1.55], kidneys: [300, 665, 1.75], bladder: [300, 960, 1.9], skin: [300, 330, 1.25], gut: [300, 700, 1.3], muscles: [300, 470, 1.15] };
const ORG = { brain: [300, 95, 70], mouth: [300, 178, 30], head: [300, 110, 95], heart: [312, 400, 50], stomach: [372, 548, 70], liver: [240, 520, 95], pancreas: [305, 615, 80], intestine: [300, 775, 95],
  colon: [300, 790, 125], kidneys: [300, 660, 120], bladder: [300, 985, 38], skin: [300, 330, 220], gut: [300, 700, 190], muscles: [300, 470, 250], body: [300, 560, 300] };
const PATHS = { swallow: [[300, 178], [300, 300], [330, 440], [372, 540]], 'stomach-gut': [[372, 545], [335, 625], [300, 700], [300, 790]], 'gut-liver': [[275, 760], [245, 640], [240, 530]],
  'liver-heart': [[250, 480], [290, 440], [312, 402]], 'gut-heart': [[285, 750], [250, 600], [270, 470], [312, 402]], 'heart-brain': [[312, 380], [303, 250], [300, 100]],
  'heart-kidneyL': [[312, 420], [265, 540], [207, 650]], 'heart-kidneyR': [[312, 420], [370, 540], [393, 650]], 'kidneyL-bladder': [[207, 695], [265, 880], [300, 980]], 'kidneyR-bladder': [[393, 695], [335, 880], [300, 980]],
  'pancreas-heart': [[305, 615], [275, 540], [312, 405]], 'heart-armL': [[312, 400], [170, 320], [95, 420], [80, 640]], 'heart-armR': [[312, 400], [430, 320], [505, 420], [520, 640]],
  'heart-liver': [[312, 410], [280, 470], [240, 520]], colon: [[205, 870], [197, 705], [300, 688], [403, 700], [403, 860], [330, 905], [300, 945]],
  'mouth-brain': [[300, 178], [330, 150], [300, 95]], 'brain-body': [[300, 110], [300, 250], [312, 400]], 'gut-colon': [[300, 790], [370, 830], [403, 780]] };
const COL = { brain: '#f29bb4', heart: '#ee4b5e', lungs: '#6f93b8', liver: '#b5503a', stomach: '#eaa57c', pancreas: '#f1d37a', intestine: '#e7998b', colon: '#c8766a', kidneys: '#c0573f', bladder: '#f3d46b', mouth: '#ff8a6a' };
const focusOf = si => si === 0 || si === segs.length - 1 ? 'body' : (items[si - 1].focus || 'body');
function cam(si, lt) { const a = CAM[focusOf(Math.max(0, si - 1))] || CAM.body, b = CAM[focusOf(si)] || CAM.body, k = si === 0 ? 1 : eio(prog(lt, 0, .9)), dz = 1 + .03 * Math.sin(lt * .5);
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k) * dz]; }
let C = [300, 560, .92];
const sx = x => (x - C[0]) * C[2] + 540, sy = y => (y - C[1]) * C[2] + 770;
const along = (pts, u) => { const n = pts.length - 1, f = clamp(u) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; };

// ------------------------------------------------------------ drawing: silhouette and organs (all in body space, under the camera transform)
function silhouette(a) {
  g.save(); g.globalAlpha = a; const gr = g.createLinearGradient(0, 0, 0, 1100); gr.addColorStop(0, '#1d4576'); gr.addColorStop(.6, '#153258'); gr.addColorStop(1, 'rgba(14,34,64,0)');
  g.fillStyle = gr; g.strokeStyle = 'rgba(140,225,255,.55)'; g.lineWidth = 3; g.shadowColor = 'rgba(100,210,255,.45)'; g.shadowBlur = 26; g.lineJoin = 'round';
  g.beginPath();                                                                   // arms
  for (const s of [-1, 1]) { g.moveTo(300 + s * 178, 290); g.bezierCurveTo(300 + s * 250, 300, 300 + s * 262, 420, 300 + s * 258, 560); g.lineTo(300 + s * 262, 1100); g.lineTo(300 + s * 196, 1100); g.lineTo(300 + s * 188, 420); g.closePath(); }
  g.fill(); g.stroke();
  g.beginPath(); g.moveTo(268, 195); g.lineTo(268, 238); g.bezierCurveTo(230, 262, 150, 262, 112, 300); g.bezierCurveTo(118, 420, 150, 560, 158, 700); g.bezierCurveTo(150, 800, 128, 900, 126, 1100);     // torso
  g.lineTo(474, 1100); g.bezierCurveTo(472, 900, 450, 800, 442, 700); g.bezierCurveTo(450, 560, 482, 420, 488, 300); g.bezierCurveTo(450, 262, 370, 262, 332, 238); g.lineTo(332, 195); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(300, 110, 80, 98, 0, 0, TAU); g.fill(); g.stroke();      // head
  g.restore();
}
function organStyle(name, focus, t) { const on = focus === name || (focus === 'gut' && (name === 'intestine' || name === 'stomach')) || (focus === 'head' && (name === 'brain' || name === 'mouth')), all = focus === 'body' || focus === 'skin' || focus === 'muscles';
  g.globalAlpha = on ? 1 : all ? .78 : .3; g.fillStyle = g.strokeStyle = COL[name]; g.shadowColor = COL[name]; g.shadowBlur = on ? 30 + 14 * Math.sin(t * 4) : 0; return on; }
function organs(focus, t, beat) {
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  // vessels
  g.globalAlpha = .35; g.strokeStyle = '#ff6b7a'; g.lineWidth = 5; for (const p of ['gut-liver', 'liver-heart', 'heart-brain', 'heart-kidneyL', 'heart-kidneyR']) { g.beginPath(); PATHS[p].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
  // lungs (context only)
  g.globalAlpha = focus === 'body' ? .4 : .2; g.fillStyle = COL.lungs; g.shadowBlur = 0; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(300 + s * 82, 390, 52, 92, s * .12, 0, TAU); g.fill(); }
  // oesophagus
  g.globalAlpha = .55; g.strokeStyle = '#e9a58f'; g.lineWidth = 11; g.beginPath(); g.moveTo(300, 185); g.lineTo(300, 300); g.bezierCurveTo(300, 400, 335, 420, 345, 475); g.stroke();
  // kidneys
  organStyle('kidneys', focus, t); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(300 + s * 95, 660, 25, 42, s * -.18, 0, TAU); g.fill(); }
  // colon
  organStyle('colon', focus, t); g.lineWidth = 30; g.beginPath(); g.moveTo(205, 870); g.lineTo(197, 725); g.quadraticCurveTo(195, 690, 240, 690); g.lineTo(365, 690); g.quadraticCurveTo(405, 690, 403, 730); g.lineTo(403, 850); g.quadraticCurveTo(400, 900, 330, 905); g.quadraticCurveTo(300, 910, 300, 945); g.stroke();
  // small intestine
  organStyle('intestine', focus, t); g.lineWidth = 20; g.beginPath(); g.moveTo(330, 640); for (let r = 0; r < 5; r++) { const y = 728 + r * 30, d = r % 2 ? -1 : 1; g.bezierCurveTo(300 + d * 95, y - 30, 300 + d * 95, y, 300, y); g.bezierCurveTo(300 - d * 20, y, 300 - d * 70, y + 2, 300 - d * 60, y + 16); } g.stroke();
  g.globalAlpha *= .5; g.strokeStyle = '#fff'; g.lineWidth = 3; g.shadowBlur = 0; g.beginPath(); for (let r = 0; r < 5; r++) { const y = 724 + r * 30; g.moveTo(262, y); g.lineTo(338, y); } g.stroke();
  // pancreas
  organStyle('pancreas', focus, t); g.beginPath(); g.ellipse(305, 615, 78, 15, -.14, 0, TAU); g.fill();
  // liver
  organStyle('liver', focus, t); g.beginPath(); g.moveTo(150, 492); g.bezierCurveTo(190, 452, 300, 458, 338, 492); g.bezierCurveTo(332, 532, 262, 562, 216, 582); g.bezierCurveTo(174, 592, 148, 552, 150, 492); g.closePath(); g.fill();
  // stomach
  organStyle('stomach', focus, t); g.beginPath(); g.moveTo(338, 470); g.bezierCurveTo(396, 464, 438, 510, 427, 566); g.bezierCurveTo(416, 616, 356, 636, 318, 609); g.bezierCurveTo(300, 594, 318, 576, 335, 570); g.bezierCurveTo(352, 558, 346, 510, 338, 470); g.closePath(); g.fill();
  // bladder
  organStyle('bladder', focus, t); g.beginPath(); g.ellipse(300, 985, 32, 27, 0, 0, TAU); g.fill();
  // heart
  const hon = organStyle('heart', focus, t), hs = 1 + (hon || focus === 'body' ? .09 : .04) * Math.pow(Math.max(0, Math.sin(t * Math.PI * beat)), 6);
  g.save(); g.translate(312, 402); g.scale(hs, hs); g.beginPath(); g.moveTo(0, 38); g.bezierCurveTo(-62, -6, -40, -52, 0, -22); g.bezierCurveTo(40, -52, 62, -6, 0, 38); g.closePath(); g.fill(); g.restore();
  // brain
  organStyle('brain', focus, t); g.beginPath(); g.ellipse(300, 92, 60, 46, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(318, 136, 22, 13, 0, 0, TAU); g.fill();
  g.globalAlpha *= .55; g.strokeStyle = '#7a2f4a'; g.lineWidth = 3.5; g.shadowBlur = 0; g.beginPath(); g.moveTo(300, 48); g.bezierCurveTo(290, 70, 312, 90, 300, 136);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const y = 68 + k * 24; g.moveTo(300 + s * 12, y); g.bezierCurveTo(300 + s * 28, y - 14, 300 + s * 40, y + 10, 300 + s * 54, y - 4); } g.stroke();
  // mouth
  if (organStyle('mouth', focus, t)) { g.beginPath(); g.ellipse(300, 178, 24, 9, 0, 0, TAU); g.fill(); }
  g.restore();
}
function flows(list, t, a) { if (!list || a <= 0) return; g.save();
  for (const [fi, f] of list.entries()) { const pts = typeof f.path === 'string' ? PATHS[f.path] : f.path, n = f.n || 12, sp = f.speed || .28, col = f.color || TINT, r = f.size || 7;
    for (let k = 0; k < n; k++) { const u = ((t * sp + k / n + fi * .13) % 1 + 1) % 1, [x, y] = along(pts, u), j = Math.sin(k * 7.3 + t * 2.2) * 9, j2 = Math.cos(k * 4.1 + t * 1.7) * 9;
      g.globalAlpha = a * Math.min(1, u * 6, (1 - u) * 6); g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 16; g.beginPath(); g.arc(x + j, y + j2, r * (.7 + .5 * ((k * 37) % 10) / 10), 0, TAU); g.fill(); } }
  g.restore(); }
function effects(list, focus, t, a) { if (!list || a <= 0) return; g.save(); const [ox, oy, or] = ORG[focus] || ORG.body;
  for (const fx of list) {
    if (fx === 'flush') { const gr = g.createRadialGradient(300, 120, 10, 300, 120, 120); gr.addColorStop(0, `rgba(255,70,60,${.55 * a})`); gr.addColorStop(1, 'rgba(255,70,60,0)'); g.fillStyle = gr; g.beginPath(); g.arc(300, 120, 120, 0, TAU); g.fill(); }
    if (fx === 'flame') { const fl = .7 + .3 * Math.sin(t * 17) * Math.sin(t * 7.3), gr = g.createRadialGradient(300, 178, 4, 300, 178, 70 * fl); gr.addColorStop(0, `rgba(255,230,120,${.95 * a})`); gr.addColorStop(.4, `rgba(255,110,40,${.7 * a})`); gr.addColorStop(1, 'rgba(255,60,20,0)'); g.fillStyle = gr; g.beginPath(); g.arc(300, 178, 70, 0, TAU); g.fill(); }
    if (fx === 'sweat') { g.fillStyle = '#8fdcff'; g.shadowColor = '#8fdcff'; g.shadowBlur = 10; for (let k = 0; k < 14; k++) { const u = (t * .45 + k * .173) % 1, x0 = k < 6 ? 236 + k * 26 : k < 10 ? 130 + (k - 6) * 22 : 400 + (k - 10) * 22, y0 = k < 6 ? 30 + (k % 3) * 14 : 290;
        g.globalAlpha = a * Math.min(1, u * 5) * (1 - u); const y = y0 + u * 90; g.beginPath(); g.moveTo(x0, y - 11); g.quadraticCurveTo(x0 + 8, y + 3, x0, y + 7); g.quadraticCurveTo(x0 - 8, y + 3, x0, y - 11); g.fill(); } }
    if (fx === 'beat') { g.strokeStyle = '#ff8a96'; g.lineWidth = 4; for (let k = 0; k < 3; k++) { const u = (t * 1.5 + k / 3) % 1; g.globalAlpha = a * (1 - u) * .8; g.beginPath(); g.arc(312, 402, 50 + u * 90, 0, TAU); g.stroke(); } }
    if (fx === 'sparks') { g.strokeStyle = '#fff3b0'; g.lineWidth = 4; g.lineCap = 'round'; g.shadowColor = '#ffd24d'; g.shadowBlur = 14; for (let k = 0; k < 12; k++) { const an = k / 12 * TAU + .3 * Math.sin(t + k), u = (t * 1.1 + k * .37) % 1, r0 = or * (.95 + u * .5);
        g.globalAlpha = a * (1 - u); g.beginPath(); g.moveTo(ox + Math.cos(an) * r0, oy + Math.sin(an) * r0 * .85); g.lineTo(ox + Math.cos(an) * (r0 + 16), oy + Math.sin(an) * (r0 + 16) * .85); g.stroke(); } }
    if (fx === 'wave') { for (let k = 0; k < 3; k++) { const u = (t * .3 + k / 3) % 1, [x, y] = along(PATHS.colon, u); g.globalAlpha = a * Math.min(1, u * 5, (1 - u) * 5); g.fillStyle = '#ffe9b0'; g.shadowColor = '#ffd24d'; g.shadowBlur = 22; g.beginPath(); g.arc(x, y, 17, 0, TAU); g.fill(); } }
  } g.restore(); }

// ------------------------------------------------------------ screen-space pieces
function bg(t) { const gr = g.createRadialGradient(540, 760, 60, 540, 760, 1300); gr.addColorStop(0, '#143660'); gr.addColorStop(1, '#040916'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.save(); g.strokeStyle = 'rgba(140,190,240,.05)'; g.lineWidth = 1.5; for (let x = 60; x < W; x += 120) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 40; y < H; y += 120) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  for (let k = 0; k < 40; k++) { const x = (k * 263.7) % W, y = ((k * 487.3 - t * (8 + k % 5 * 4)) % H + H) % H; g.globalAlpha = .12 + .1 * Math.sin(t + k); g.fillStyle = '#9fe8ff'; g.beginPath(); g.arc(x, y, 2 + k % 3, 0, TAU); g.fill(); } g.restore(); }
function pill(x, y, text, a, px = 34) { if (a <= 0) return; g.save(); g.globalAlpha = clamp(a); font(800, px, 3); const w = g.measureText(text).width + px * 1.5, h = px * 1.9; x = Math.min(Math.max(x, w / 2 + 24), W - w / 2 - 24);
  g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fillStyle = 'rgba(7,18,36,.86)'; g.fill(); g.strokeStyle = 'rgba(255,220,150,.6)'; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = '#fff3cf'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + 1.5, y + 2); g.restore(); }
function stat(y, big, small, a, px = 88) { if (a <= 0) return; g.save(); g.globalAlpha = clamp(a); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; const s = lerp(.8, 1, eback(clamp(a))); g.translate(540, y); g.scale(s, s);
  font(900, px, -1); while (g.measureText(big).width > 980 && px > 40) { px -= 4; font(900, px, -1); } g.lineWidth = 16; g.strokeStyle = '#071224'; g.strokeText(big, 0, 0); g.fillStyle = '#ffd24d'; g.fillText(big, 0, 0);
  if (small) { font(800, 32, 4); g.lineWidth = 10; g.strokeText(small, 0, 54); g.fillStyle = '#fff'; g.fillText(small, 0, 54); } g.restore(); }
function gauge(si, lt, a) { const it = items[si - 1]; if (!it || !it.level || a <= 0) return; let prev = 0; for (let k = si - 2; k >= 0; k--) if (items[k].level && items[k].level.label === it.level.label) { prev = items[k].level.value; break; }
  const v = lerp(prev, it.level.value, eio(prog(lt, .3, 1.4))), x0 = 240, w = 600, y = 286; g.save(); g.globalAlpha = a; font(800, 26, 4); g.textAlign = 'center'; g.fillStyle = '#cfe6ff'; g.fillText(it.level.label, 540, y - 16);
  g.beginPath(); g.roundRect(x0, y, w, 22, 11); g.fillStyle = 'rgba(7,18,36,.85)'; g.fill(); g.strokeStyle = 'rgba(160,210,255,.4)'; g.lineWidth = 2; g.stroke();
  if (v > .01) { const gr = g.createLinearGradient(x0, 0, x0 + w, 0); gr.addColorStop(0, '#7ff0ff'); gr.addColorStop(1, TINT); g.beginPath(); g.roundRect(x0 + 3, y + 3, (w - 6) * v, 16, 8); g.fillStyle = gr; g.shadowColor = TINT; g.shadowBlur = 14; g.fill(); } g.restore(); }
function steps(si, a) { const n = items.length, w = 56, gap = 12, x0 = 540 - (n * w + (n - 1) * gap) / 2; g.save(); for (let k = 0; k < n; k++) { g.globalAlpha = a * (k < si ? 1 : .3); g.fillStyle = k === si - 1 ? '#ffd24d' : k < si ? '#7ff0ff' : '#9fb6d6'; g.beginPath(); g.roundRect(x0 + k * (w + gap), 96, w, 8, 4); g.fill(); } g.restore(); }

function scene(si, lt, d, t) {
  const hook = si === 0, outro = si === segs.length - 1, it = hook || outro ? null : items[si - 1], focus = focusOf(si); C = cam(si, lt); bg(t);
  const fade = hook ? .6 : outro ? .5 : 1, inA = prog(lt, .35, .5) * (1 - prog(lt, d - .2, .2));
  g.save(); g.translate(540 - C[0] * C[2], 770 - C[1] * C[2]); g.scale(C[2], C[2]);
  silhouette(fade); g.globalAlpha = fade; organs(hook ? 'body' : focus, t, it && it.bpm ? it.bpm / 60 : 1.1);
  if (hook) { const y = lerp(0, 1100, (lt / 2.2) % 1); const gr = g.createLinearGradient(0, y - 60, 0, y + 6); gr.addColorStop(0, 'rgba(127,240,255,0)'); gr.addColorStop(1, 'rgba(127,240,255,.5)'); g.fillStyle = gr; g.fillRect(40, y - 60, 520, 66); }
  if (it) { flows(it.flows, t, inA); effects(it.fx, focus, t, inA); }
  g.restore();
  // fade the lower part of the frame so cards and captions read
  const gr = g.createLinearGradient(0, 1090, 0, 1330); gr.addColorStop(0, 'rgba(4,9,22,0)'); gr.addColorStop(1, 'rgba(4,9,22,.93)'); g.fillStyle = gr; g.fillRect(0, 1090, W, H - 1090);
  const gt = g.createLinearGradient(0, 0, 0, 380); gt.addColorStop(0, 'rgba(4,9,22,.85)'); gt.addColorStop(1, 'rgba(4,9,22,0)'); g.fillStyle = gt; g.fillRect(0, 0, W, 380);
  if (it) { steps(si, 1); gauge(si, lt, prog(lt, .2, .4));
    if (it.label) { const [ox, oy, or] = ORG[focus] || ORG.body, ly = it.labelY || Math.max(400, sy(oy) - or * C[2] * .85 - 56); pill(it.labelX || sx(ox), ly, it.label, prog(lt, .7, .35) * (1 - prog(lt, d - .25, .2))); }
    for (const c of it.cues || []) { const t0 = c.at ? wordT(si, new RegExp(c.at, 'i')) : .5; if (t0 == null) continue; const t1 = c.until ? wordT(si, new RegExp(c.until, 'i')) : null;
      stat(c.y || 1270, c.big, c.small, prog(lt, t0, .3) * (t1 != null ? 1 - prog(lt, t1 - .15, .15) : 1) * (1 - prog(lt, d - .2, .2)), c.size || 88); } }
  if (outro && ep.note) { g.save(); g.globalAlpha = prog(lt, .5, .4); font(700, 28, 1); g.textAlign = 'center'; g.fillStyle = '#cfe0f5'; ep.note.forEach((l, i) => g.fillText(l, 540, 1250 + i * 40)); g.restore(); }
}

// ------------------------------------------------------------ HUD (same as the story templates): title, clock chip, word-by-word captions, outro card
const ERAS = ['', ...items.map(i => i.clock || ''), ''];
$('title').innerHTML = ep.title.map(l => `<div>${l}</div>`).join(''); $('outro').innerHTML = ep.outroLines.map(l => `<div>${l}</div>`).join('');
const chunks = []; for (const s of segs) { let cur = []; for (const w of s.words) { cur.push(w); if (cur.length >= 3 || /[.!?,:;]$/.test(w.w)) { chunks.push(cur); cur = []; } } if (cur.length) chunks.push(cur); }
let lastChunk = null;
function hud(t, si) { const s = segs[si], d = s.end - s.start, lt = t - s.start;
  $('dip').style.opacity = si === 0 ? 1 - prog(t, 0, .35) : (lt < .16 ? (1 - lt / .16) * .6 : 0);
  const era = $('era'); era.firstChild.textContent = ERAS[si]; era.style.opacity = ERAS[si] && si > 0 ? prog(lt, .1, .25) * (1 - prog(lt, d - .2, .18)) : 0; era.style.transform = `scale(${lerp(.7, 1, eback(prog(lt, .1, .4)))})`;
  const ti = $('title'); ti.style.opacity = si === 0 ? prog(t, .2, .3) * (1 - prog(t, s.end - .35, .3)) : 0; ti.style.transform = `scale(${lerp(.86, 1, eback(prog(t, .2, .5)))})`;
  const last = si === segs.length - 1, ou = $('outro'); ou.style.opacity = last ? prog(lt, .2, .35) : 0; ou.style.transform = `scale(${lerp(.86, 1, eback(prog(lt, .2, .5)))})`;
  const ch = chunks.find(c => t >= c[0].t0 - .05 && t < c.at(-1).t1 + .22), cap = $('cap');
  if (ch !== lastChunk) { cap.innerHTML = ch ? ch.map(w => `<span>${w.w.toUpperCase()}</span>`).join('') : ''; lastChunk = ch; }
  if (ch) { const tw = ch.reduce((a, w) => a + w.w.length, 0); cap.style.fontSize = tw > 21 ? '52px' : tw > 16 ? '60px' : '70px';
    [...cap.children].forEach((el, i) => { const w = ch[i], on = t >= w.t0 && t < w.t1 + .04, done = t >= w.t1; el.style.color = on ? '#ffd24d' : done ? '#fff' : 'rgba(255,255,255,.55)'; el.style.transform = `translateY(${on ? -8 : 0}px)`; }); } }
await document.fonts.load('900 60px Montserrat'); await document.fonts.load('700 30px Montserrat'); await document.fonts.ready;
window.EP = { duration: ep.duration, segments: segs.map(s => [s.start, s.end]) };
window.renderFrame = async t => { let si = segs.findIndex(s => t < s.end); if (si < 0) si = segs.length - 1; const s = segs[si]; scene(si, t - s.start, s.end - s.start, t); hud(t, si); };
await window.renderFrame(0); window.READY = true;
