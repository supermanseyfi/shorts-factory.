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
  'pancreas-heart': [[305, 615], [275, 540], [312, 405]], 'heart-armL': [[312, 400], [170, 320], [92, 420], [64, 640]], 'heart-armR': [[312, 400], [430, 320], [508, 420], [536, 640]],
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
const hexv = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (c, k, a = 1) => { const v = hexv(c).map(x => Math.round(k > 0 ? x + (255 - x) * k : x * (1 + k))); return `rgba(${v[0]},${v[1]},${v[2]},${a})`; };
function shaded(pathFn, col, cx, cy, r, on, t) {            // a solid organ: lit from the upper left, dark rim, soft highlight
  g.save(); pathFn(); const gr = g.createRadialGradient(cx - r * .32, cy - r * .36, r * .08, cx, cy, r * 1.2); gr.addColorStop(0, mix(col, .5)); gr.addColorStop(.45, col); gr.addColorStop(1, mix(col, -.55));
  g.fillStyle = gr; if (on) { g.shadowColor = mix(col, .3); g.shadowBlur = 30 + 14 * Math.sin(t * 4); } g.fill(); g.shadowBlur = 0; g.clip();
  g.strokeStyle = 'rgba(20,0,10,.4)'; g.lineWidth = Math.max(5, r * .14); pathFn(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(cx - r * .3, cy - r * .42, r * .36, r * .16, -.5, 0, TAU); g.fill(); g.restore(); }
function tube(pathFn, w, col, on, t) {                      // a tubular organ or vessel: dark edge, body colour, highlight line
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; pathFn(); if (on) { g.shadowColor = mix(col, .3); g.shadowBlur = 26 + 12 * Math.sin(t * 4); } g.strokeStyle = mix(col, -.5); g.lineWidth = w; g.stroke(); g.shadowBlur = 0;
  g.strokeStyle = col; g.lineWidth = w * .74; g.stroke(); g.translate(-w * .13, -w * .13); pathFn(); g.strokeStyle = mix(col, .55, .55); g.lineWidth = w * .2; g.stroke(); g.restore(); }
const HS = 1.16, hy = y => 218 + (y - 218) * HS, hx = x => 300 + (x - 300) * HS;     // the head is drawn 16% larger around the chin, so the torso is three head-heights long
const headT = () => { g.translate(300, 218); g.scale(HS, HS); g.translate(-300, -218); };
for (const tb of [ORG, CAM]) for (const k of ['brain', 'mouth', 'head']) { tb[k][0] = hx(tb[k][0]); tb[k][1] = hy(tb[k][1]); }
for (const k in PATHS) PATHS[k] = PATHS[k].map(([x, y]) => y < 218 && Math.abs(x - 300) < 90 ? [hx(x), hy(y)] : [x, y]);
const ax = (x, y) => x + Math.max(0, y - 380) * .085, B = (a, b, c, d, e, f) => g.bezierCurveTo(ax(a, b), b, ax(c, d), d, ax(e, f), f);   // the arms hang slightly away from the body
const bodyHalf = () => { g.moveTo(-1, 219); g.lineTo(16, 218); g.quadraticCurveTo(50, 208, 61, 184); g.bezierCurveTo(60, 214, 61, 236, 66, 250);          // jaw line, neck
  g.bezierCurveTo(78, 270, 124, 278, 162, 286); g.bezierCurveTo(182, 289, 196, 290, 206, 294); g.bezierCurveTo(232, 302, 246, 334, 246, 376);                 // trapezius, shoulder, deltoid
  B(248, 440, 246, 520, 240, 590); B(238, 615, 240, 630, 244, 650); B(256, 700, 256, 770, 248, 840);                // upper arm, elbow, forearm
  B(245, 870, 242, 890, 243, 906); B(254, 940, 260, 990, 252, 1040); B(248, 1075, 240, 1100, 226, 1104);            // wrist, back of the hand, fingers
  B(212, 1106, 204, 1085, 202, 1050); B(201, 1030, 200, 1012, 196, 1000); B(186, 1004, 176, 990, 180, 966);          // palm, thumb
  B(184, 940, 190, 925, 192, 906); B(190, 830, 182, 730, 172, 652); B(168, 632, 168, 616, 167, 596);                // inner forearm, elbow
  B(163, 530, 162, 462, 168, 410); g.bezierCurveTo(174, 470, 162, 560, 151, 640); g.bezierCurveTo(146, 678, 148, 700, 152, 724);                // inner upper arm, armpit, chest, waist
  g.bezierCurveTo(160, 770, 176, 810, 180, 856); g.bezierCurveTo(188, 930, 184, 1020, 174, 1100); g.lineTo(12, 1100); g.bezierCurveTo(14, 1030, 10, 972, -1, 938); };   // hip, thigh, inner thigh
const headPath = () => { g.beginPath(); g.moveTo(300, 12); g.bezierCurveTo(342, 12, 369, 46, 369, 96); g.bezierCurveTo(369, 126, 366, 148, 358, 168); g.bezierCurveTo(352, 188, 334, 212, 314, 217); g.lineTo(286, 217);
  g.bezierCurveTo(266, 212, 248, 188, 242, 168); g.bezierCurveTo(234, 148, 231, 126, 231, 96); g.bezierCurveTo(231, 46, 258, 12, 300, 12); g.closePath(); };
function silhouette(a) {
  g.save(); g.globalAlpha = a; g.lineJoin = 'round'; g.lineCap = 'round';
  const skin = g.createLinearGradient(0, 0, 0, 1100); skin.addColorStop(0, 'rgba(46,104,170,.62)'); skin.addColorStop(.55, 'rgba(30,74,130,.58)'); skin.addColorStop(.86, 'rgba(22,54,100,.4)'); skin.addColorStop(1, 'rgba(14,34,64,0)');
  for (const s of [-1, 1]) { g.save(); g.translate(300, 0); g.scale(s, 1); g.beginPath(); bodyHalf(); g.closePath(); g.fillStyle = skin; g.fill();
    g.clip(); g.beginPath(); bodyHalf(); g.strokeStyle = 'rgba(150,225,255,.2)'; g.lineWidth = 46; g.shadowColor = 'rgba(150,225,255,.5)'; g.shadowBlur = 30; g.stroke(); g.restore();           // rim light gives the body volume
    g.save(); g.translate(300, 0); g.scale(s, 1); g.beginPath(); bodyHalf(); g.strokeStyle = 'rgba(160,230,255,.7)'; g.lineWidth = 2.5; g.shadowColor = 'rgba(100,210,255,.6)'; g.shadowBlur = 18; g.stroke(); g.restore(); }
  g.save(); headT();
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(300 + s * 71, 118, 8, 19, s * .12, 0, TAU); g.fillStyle = skin; g.fill(); g.strokeStyle = 'rgba(160,230,255,.55)'; g.lineWidth = 2; g.stroke(); }                // ears
  headPath(); g.fillStyle = skin; g.fill(); g.save(); g.clip(); headPath(); g.strokeStyle = 'rgba(150,225,255,.22)'; g.lineWidth = 40; g.shadowColor = 'rgba(150,225,255,.5)'; g.shadowBlur = 26; g.stroke(); g.restore();
  headPath(); g.strokeStyle = 'rgba(160,230,255,.7)'; g.lineWidth = 2.5; g.shadowColor = 'rgba(100,210,255,.6)'; g.shadowBlur = 18; g.stroke(); g.shadowBlur = 0;
  g.strokeStyle = 'rgba(214,236,255,.17)'; g.lineWidth = 4; g.beginPath(); for (const s of [-1, 1]) { g.ellipse(300 + s * 26, 110, 15, 12, 0, 0, TAU); g.moveTo(300 + s * 58, 150); g.quadraticCurveTo(300 + s * 50, 196, 300, 206); } g.moveTo(300, 130); g.lineTo(292, 152); g.lineTo(308, 152); g.closePath(); g.stroke(); g.restore();   // eye sockets, jaw, nose
  // skeleton, faint, like an X-ray under the skin
  g.strokeStyle = g.fillStyle = 'rgba(214,236,255,.17)'; g.lineWidth = 7;
  for (let y = 228, k = 0; y < 905; y += 23, k++) { g.beginPath(); g.roundRect(300 - 12 - k * .22, y, 24 + k * .44, 17, 5); g.fill(); }                                                   // spine
  g.beginPath(); g.roundRect(291, 300, 18, 150, 8); g.fill();                                                                                                                             // sternum
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(300 + s * 14, 294); g.quadraticCurveTo(300 + s * 90, 270, 300 + s * 192, 296); g.stroke();                                           // clavicle
    for (let i = 0; i < 10; i++) { const y = 300 + i * 23, wd = Math.min(150, 96 + i * 9) - (i > 7 ? (i - 7) * 14 : 0); g.beginPath(); g.moveTo(300 + s * 13, y); g.bezierCurveTo(300 + s * wd * .7, y - 14, 300 + s * wd, y + 4, 300 + s * wd, y + 28);
      if (i < 7) g.bezierCurveTo(300 + s * wd, y + 52, 300 + s * 60, y + 58, 300 + s * 12, y + 46 - i * 2.5); else g.bezierCurveTo(300 + s * wd, y + 48, 300 + s * (wd - 30), y + 62, 300 + s * (wd - 62), y + 62); g.stroke(); }                         // ribs
    g.beginPath(); g.moveTo(300 + s * 18, 838); g.bezierCurveTo(300 + s * 70, 800, 300 + s * 150, 800, 300 + s * 142, 868); g.bezierCurveTo(300 + s * 136, 915, 300 + s * 80, 930, 300 + s * 46, 965); g.bezierCurveTo(300 + s * 30, 985, 300 + s * 10, 975, 300 + s * 6, 950); g.stroke(); // pelvis
    g.lineWidth = 16; g.beginPath(); g.moveTo(300 + s * 198, 322); g.lineTo(300 + s * 224, 610); g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(300 + s * 218, 640); g.lineTo(300 + s * 252, 895); g.moveTo(300 + s * 236, 638); g.lineTo(300 + s * 274, 892); g.stroke(); g.lineWidth = 5; g.beginPath(); for (let f = 0; f < 4; f++) { g.moveTo(300 + s * (258 + f * 8), 925); g.lineTo(300 + s * (268 + f * 11), 1075 - Math.abs(f - 1.5) * 14); } g.stroke();   // arm bones
    g.lineWidth = 20; g.beginPath(); g.moveTo(300 + s * 118, 900); g.lineTo(300 + s * 86, 1100); g.stroke(); g.lineWidth = 7; }                                                           // femur
  g.restore();
}
const lungPath = s => () => { g.beginPath(); g.moveTo(300 + s * 22, 302); g.bezierCurveTo(300 + s * 70, 284, 300 + s * 124, 330, 300 + s * 137, 410); g.bezierCurveTo(300 + s * 145, 460, 300 + s * 140, 498, 300 + s * 132, 512);
  g.bezierCurveTo(300 + s * 96, 520, 300 + s * 54, 502, 300 + s * (s > 0 ? 52 : 26), 472); g.bezierCurveTo(300 + s * (s > 0 ? 66 : 18), 420, 300 + s * 18, 350, 300 + s * 22, 302); g.closePath(); };
const liverPath = () => { g.beginPath(); g.moveTo(148, 500); g.bezierCurveTo(165, 455, 250, 448, 300, 462); g.bezierCurveTo(330, 468, 345, 480, 342, 496); g.bezierCurveTo(325, 520, 285, 545, 240, 572); g.bezierCurveTo(205, 592, 165, 590, 152, 560); g.bezierCurveTo(144, 540, 144, 518, 148, 500); g.closePath(); };
const stomachPath = () => { g.beginPath(); g.moveTo(345, 468); g.bezierCurveTo(350, 438, 396, 436, 419, 468); g.bezierCurveTo(446, 505, 441, 570, 410, 605); g.bezierCurveTo(385, 632, 340, 640, 312, 622); g.bezierCurveTo(299, 612, 304, 596, 318, 592); g.bezierCurveTo(350, 590, 362, 560, 352, 520); g.bezierCurveTo(348, 500, 344, 485, 345, 468); g.closePath(); };
const brainPath = () => { g.beginPath(); for (let k = 0; k <= 72; k++) { const a = k / 72 * TAU, b = 1 + .045 * Math.sin(a * 11) + .03 * Math.sin(a * 17 + 1); const x = 300 + Math.cos(a) * 60 * b, y = 88 + Math.sin(a) * 47 * b; k ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); };
const sip = (() => { const p = []; for (let k = 0; k <= 180; k++) { const s = k / 180; p.push([300 + 74 * Math.sin(s * 29) * (.75 + .25 * Math.sin(s * 7.3 + 1)) + 10 * Math.sin(s * 61), 716 + 138 * s + 15 * Math.sin(s * 47 + .6)]); } return p; })();
const colonPts = (() => { const p = [], P = PATHS.colon; for (let k = 0; k <= 46; k++) p.push(along(P, k / 46)); return p; })();
function organs(focus, t, beat) {
  const all = focus === 'body' || focus === 'skin' || focus === 'muscles';
  const isOn = n => focus === n || (focus === 'gut' && (n === 'intestine' || n === 'stomach')) || (focus === 'head' && (n === 'brain' || n === 'mouth'));
  const al = n => isOn(n) ? 1 : all ? .9 : .34, ctx = k => all ? k : k * .45;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  // trachea and lungs
  g.globalAlpha = ctx(.7); for (const s of [-1, 1]) shaded(lungPath(s), '#c48a98', 300 + s * 84, 400, 110, false, t);
  tube(() => { g.beginPath(); g.moveTo(300, 206); g.lineTo(300, 318); }, 17, '#d9c2c0', false, t);
  g.strokeStyle = 'rgba(60,30,40,.35)'; g.lineWidth = 2; g.beginPath(); for (let y = 214; y < 316; y += 9) { g.moveTo(293, y); g.lineTo(307, y); } g.stroke();
  g.strokeStyle = 'rgba(255,236,236,.55)'; g.lineWidth = 6; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(300, 316); g.quadraticCurveTo(300 + s * 30, 338, 300 + s * 58, 372); g.moveTo(300 + s * 40, 350); g.lineTo(300 + s * 86, 352); g.moveTo(300 + s * 58, 372); g.lineTo(300 + s * 100, 420); g.moveTo(300 + s * 58, 372); g.lineTo(300 + s * 62, 440); } g.stroke();
  // oesophagus (behind the windpipe, shows below it)
  g.globalAlpha = ctx(.8); tube(() => { g.beginPath(); g.moveTo(304, 300); g.bezierCurveTo(306, 400, 338, 420, 347, 470); }, 13, '#dd9c88', false, t);
  // great vessels: aorta (red) and vena cava (blue) with branches to the kidneys and legs
  g.globalAlpha = ctx(.75); tube(() => { g.beginPath(); g.moveTo(292, 440); g.lineTo(290, 850); g.lineTo(256, 940); g.moveTo(290, 850); g.lineTo(326, 940); g.moveTo(291, 655); g.lineTo(222, 662); }, 9, '#4f73c9', false, t);
  tube(() => { g.beginPath(); g.moveTo(308, 440); g.lineTo(306, 846); g.lineTo(272, 940); g.moveTo(306, 846); g.lineTo(342, 940); g.moveTo(307, 650); g.lineTo(378, 658); g.moveTo(307, 650); g.lineTo(240, 655); g.moveTo(296, 300); g.lineTo(286, 214); g.moveTo(316, 300); g.lineTo(316, 214); }, 9, '#d8423f', false, t);
  // kidneys and ureters
  g.globalAlpha = al('kidneys'); for (const s of [-1, 1]) { const cx = 300 + s * 98; tube(() => { g.beginPath(); g.moveTo(cx - s * 20, 672); g.bezierCurveTo(cx - s * 30, 780, 300 + s * 40, 880, 300 + s * 16, 968); }, 6, '#e6d6a2', false, t);
    shaded(() => { g.beginPath(); g.ellipse(cx, 660, 26, 44, s * -.16, 0, TAU); }, '#a8452f', cx, 660, 44, isOn('kidneys'), t); g.fillStyle = 'rgba(60,10,10,.55)'; g.beginPath(); g.ellipse(cx - s * 20, 662, 8, 17, 0, 0, TAU); g.fill(); }
  // spleen
  g.globalAlpha = ctx(.85); shaded(() => { g.beginPath(); g.ellipse(446, 528, 15, 34, .38, 0, TAU); }, '#7c4170', 446, 528, 34, false, t);
  // small intestine: one long coiled tube
  g.globalAlpha = al('intestine'); for (let i = 0; i < sip.length - 1; i += 6) tube(() => { g.beginPath(); for (let k = i; k <= Math.min(sip.length - 1, i + 7); k++) k === i ? g.moveTo(sip[k][0], sip[k][1]) : g.lineTo(sip[k][0], sip[k][1]); }, 21, '#e39c8c', isOn('intestine') && i % 24 === 0, t);   // drawn in short pieces so each loop overlaps the one before it
  // large intestine: pouched (haustra), framing the small intestine; caecum and appendix lower left, rectum at the bottom
  g.globalAlpha = al('colon'); const con = isOn('colon'); tube(() => { g.beginPath(); g.moveTo(196, 892); g.quadraticCurveTo(186, 915, 200, 930); }, 7, '#c97f6b', false, t);
  g.save(); if (con) { g.shadowColor = '#e2a08c'; g.shadowBlur = 28 + 12 * Math.sin(t * 4); } g.fillStyle = mix('#c97f6b', -.5); g.beginPath(); colonPts.forEach(([x, y], k) => { const r = (k < 3 ? 23 : 18) + (k % 2) * 2.5; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }); g.fill(); g.restore();
  for (const [k, [x, y]] of colonPts.entries()) { const r = (k < 3 ? 20 : 15) + (k % 2) * 2.5, gr = g.createRadialGradient(x - r * .35, y - r * .4, 1, x, y, r); gr.addColorStop(0, mix('#c97f6b', .45)); gr.addColorStop(.6, '#c97f6b'); gr.addColorStop(1, mix('#c97f6b', -.3)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  // pancreas (lumpy, head on the left tucked into the duodenum)
  g.globalAlpha = al('pancreas'); shaded(() => { g.beginPath(); for (let k = 0; k <= 9; k++) { const u = k / 9, x = lerp(258, 398, u), y = lerp(630, 588, u) + 5 * Math.sin(u * 9), r = lerp(21, 10, u) + 2 * Math.sin(k * 2.3); g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } }, '#e7c264', 320, 612, 75, isOn('pancreas'), t);
  // duodenum, then liver and gallbladder
  g.globalAlpha = al('intestine'); tube(() => { g.beginPath(); g.moveTo(314, 607); g.bezierCurveTo(262, 612, 250, 668, 290, 700); }, 17, '#e39c8c', false, t);
  g.globalAlpha = al('liver'); shaded(() => { g.beginPath(); g.ellipse(262, 570, 10, 21, .55, 0, TAU); }, '#5d9a48', 262, 570, 21, false, t);
  shaded(liverPath, '#8f3b2c', 240, 515, 105, isOn('liver'), t); g.strokeStyle = 'rgba(40,5,5,.45)'; g.lineWidth = 3; g.beginPath(); g.moveTo(272, 456); g.bezierCurveTo(262, 490, 268, 530, 256, 562); g.stroke();
  // stomach with folds
  g.globalAlpha = al('stomach'); shaded(stomachPath, '#e3a183', 382, 535, 88, isOn('stomach'), t); g.strokeStyle = 'rgba(120,50,40,.4)'; g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 3; k++) { g.moveTo(372 + k * 14, 480 + k * 6); g.bezierCurveTo(398 + k * 12, 520, 392 + k * 8, 580, 350 + k * 10, 612 - k * 4); } g.stroke();
  // bladder
  g.globalAlpha = al('bladder'); shaded(() => { g.beginPath(); g.ellipse(300, 985, 30, 26, 0, 0, TAU); }, '#e8c95e', 300, 985, 30, isOn('bladder'), t);
  // heart with aorta, pulmonary artery and vena cava
  const hon = isOn('heart'); g.globalAlpha = al('heart'); const hs = 1 + (hon || all ? .08 : .04) * Math.pow(Math.max(0, Math.sin(t * Math.PI * beat)), 6);
  g.save(); g.translate(312, 404); g.scale(hs, hs); g.rotate(.12);
  tube(() => { g.beginPath(); g.moveTo(-28, -22); g.lineTo(-30, -84); }, 13, '#4f73c9', false, t);
  tube(() => { g.beginPath(); g.moveTo(6, -30); g.bezierCurveTo(2, -92, 54, -92, 50, -26); }, 17, '#d8423f', false, t);
  tube(() => { g.beginPath(); g.moveTo(-8, -30); g.bezierCurveTo(-10, -66, -40, -64, -58, -58); }, 14, '#5d7fd0', false, t);
  shaded(() => { g.beginPath(); g.moveTo(-34, -26); g.bezierCurveTo(-60, -4, -46, 40, 8, 64); g.bezierCurveTo(42, 44, 58, 6, 43, -24); g.bezierCurveTo(28, -46, -12, -48, -34, -26); g.closePath(); }, '#c9303f', 0, 8, 58, hon, t);
  g.strokeStyle = 'rgba(90,5,20,.55)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(2, -34); g.bezierCurveTo(-10, 0, 0, 30, 8, 58); g.moveTo(-2, -8); g.lineTo(-30, 14); g.moveTo(1, 8); g.lineTo(28, 22); g.stroke(); g.restore();
  // brain: two hemispheres with folds, cerebellum and brain stem
  g.save(); headT();
  const bon = isOn('brain'); g.globalAlpha = al('brain'); tube(() => { g.beginPath(); g.moveTo(300, 132); g.lineTo(300, 166); }, 15, '#e2b3a6', false, t);
  shaded(() => { g.beginPath(); g.ellipse(300, 138, 36, 13, 0, 0, TAU); }, '#d98aa0', 300, 138, 30, false, t);
  shaded(brainPath, '#f0a3b8', 300, 88, 60, bon, t);
  g.save(); brainPath(); g.clip(); g.strokeStyle = 'rgba(120,40,70,.5)'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(300, 38); g.bezierCurveTo(296, 70, 304, 100, 300, 138);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const y = 50 + k * 15; g.moveTo(300 + s * 8, y + 4); g.bezierCurveTo(300 + s * 20, y - 12, 300 + s * 30, y + 14, 300 + s * 42, y); g.bezierCurveTo(300 + s * 50, y - 8, 300 + s * 56, y + 6, 300 + s * 66, y + 2);
    g.moveTo(300 + s * (16 + k * 7), 42 + (k % 3) * 30); g.quadraticCurveTo(300 + s * (24 + k * 7), 56 + (k % 3) * 30, 300 + s * (14 + k * 7), 66 + (k % 3) * 30); } g.stroke(); g.restore();
  // mouth: teeth always, lips when in focus
  g.globalAlpha = isOn('mouth') ? 1 : .4; g.fillStyle = '#f4f1e6'; for (let k = -4; k < 4; k++) { g.beginPath(); g.roundRect(300 + k * 6.6 + .6, 172, 5.4, 7, 1.5); g.roundRect(300 + k * 6.6 + .6, 180, 5.4, 6, 1.5); g.fill(); }
  if (isOn('mouth')) { g.strokeStyle = '#ff8a6a'; g.shadowColor = '#ff8a6a'; g.shadowBlur = 18; g.lineWidth = 5; g.beginPath(); g.ellipse(300, 179, 32, 13, 0, 0, TAU); g.stroke(); }
  g.restore();
  g.restore();
}
function flows(list, t, a) { if (!list || a <= 0) return; g.save();
  for (const [fi, f] of list.entries()) { const pts = typeof f.path === 'string' ? PATHS[f.path] : f.path, n = f.n || 12, sp = f.speed || .28, col = f.color || TINT, r = f.size || 7;
    for (let k = 0; k < n; k++) { const u = ((t * sp + k / n + fi * .13) % 1 + 1) % 1, [x, y] = along(pts, u), j = Math.sin(k * 7.3 + t * 2.2) * 9, j2 = Math.cos(k * 4.1 + t * 1.7) * 9;
      g.globalAlpha = a * Math.min(1, u * 6, (1 - u) * 6); g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 16; g.beginPath(); g.arc(x + j, y + j2, r * (.7 + .5 * ((k * 37) % 10) / 10), 0, TAU); g.fill(); } }
  g.restore(); }
function effects(list, focus, t, a) { if (!list || a <= 0) return; g.save(); const [ox, oy, or] = ORG[focus] || ORG.body;
  for (const fx of list) {
    if (fx === 'flush') { const gr = g.createRadialGradient(300, hy(120), 10, 300, hy(120), 135); gr.addColorStop(0, `rgba(255,70,60,${.55 * a})`); gr.addColorStop(1, 'rgba(255,70,60,0)'); g.fillStyle = gr; g.beginPath(); g.arc(300, hy(120), 135, 0, TAU); g.fill(); }
    if (fx === 'flame') { const fl = .7 + .3 * Math.sin(t * 17) * Math.sin(t * 7.3), gr = g.createRadialGradient(300, hy(178), 4, 300, hy(178), 70 * fl); gr.addColorStop(0, `rgba(255,230,120,${.95 * a})`); gr.addColorStop(.4, `rgba(255,110,40,${.7 * a})`); gr.addColorStop(1, 'rgba(255,60,20,0)'); g.fillStyle = gr; g.beginPath(); g.arc(300, hy(178), 70, 0, TAU); g.fill(); }
    if (fx === 'sweat') { g.fillStyle = '#8fdcff'; g.shadowColor = '#8fdcff'; g.shadowBlur = 10; for (let k = 0; k < 14; k++) { const u = (t * .45 + k * .173) % 1, x0 = k < 6 ? 236 + k * 26 : k < 10 ? 110 + (k - 6) * 24 : 418 + (k - 10) * 24, y0 = k < 6 ? hy(34) + (k % 3) * 14 : 284;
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
  if (hook) { const y = lerp(0, 1100, (lt / 2.4) % 1), gr = g.createLinearGradient(40, 0, 560, 0); gr.addColorStop(0, 'rgba(127,240,255,0)'); gr.addColorStop(.5, 'rgba(160,245,255,.8)'); gr.addColorStop(1, 'rgba(127,240,255,0)'); g.fillStyle = gr; g.fillRect(40, y, 520, 4); }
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
