import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";


const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOutBack = (x) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };


const THEMES = [
  { // LUMEN · perla + LCD cian
    accent: '#56ecff', bg: ['#0e5a6a', '#05242c', '#010a0e'],
    key: [0xfff0db, 1.4], rim: [0x39dfff, 2.0], fill: [0x6bb9ff, 3.2], warm: [0xffa25c, 1.2],
    screen: 0x3ce9ff, glow: 0x2ad8f0, bloom: 0.34, dust: 0x9ff8ff
  },
  { // PIXEL · arena + LED ámbar
    accent: '#ffb347', bg: ['#6a3412', '#2a1409', '#0a0402'],
    key: [0xfff1e0, 1.55], rim: [0xff8a3c, 1.9], fill: [0xffc27a, 2.4], warm: [0xff6a4d, 1.3],
    screen: 0xffa633, glow: 0xff9a3c, bloom: 0.3, dust: 0xffd29a
  },
  { // PRISMA · iridiscente + neón
    accent: '#c9a6ff', bg: ['#40227f', '#170c38', '#050214'],
    key: [0xf5ecff, 1.35], rim: [0xff6ad5, 2.2], fill: [0x6ad8ff, 3.4], warm: [0x9a7bff, 1.8],
    screen: 0xc07bff, glow: 0xb06bff, bloom: 0.46, dust: 0xe0b8ff
  },
  { // MOCHI · gato crema + pantalla rosa
    accent: '#ff9ec7', bg: ['#8a3560', '#32152c', '#0d050c'],
    key: [0xfff1e6, 1.5], rim: [0xff7fb0, 2.0], fill: [0xffc2a0, 2.6], warm: [0xff8fb0, 1.3],
    screen: 0xff8fc0, glow: 0xff7fb0, bloom: 0.34, dust: 0xffc6dc
  },
  { // POLAR · pingüino azul hielo
    accent: '#8fd3ff', bg: ['#2f78bf', '#0f3258', '#040d1a'],
    key: [0xf2f8ff, 1.5], rim: [0x7fd0ff, 2.2], fill: [0xa8d8ff, 3.0], warm: [0xdff4ff, 1.0],
    screen: 0x8fd0ff, glow: 0x7fc8ff, bloom: 0.36, dust: 0xd6efff
  }
];
const col = (h) => new THREE.Color(h);
const live = { // valores que se interpolan hacia el tema activo
  bg: THEMES[0].bg.map(col), key: col(THEMES[0].key[0]), keyI: THEMES[0].key[1],
  rim: col(THEMES[0].rim[0]), rimI: THEMES[0].rim[1], fill: col(THEMES[0].fill[0]), fillI: THEMES[0].fill[1],
  warm: col(THEMES[0].warm[0]), warmI: THEMES[0].warm[1], screen: col(THEMES[0].screen),
  glow: col(THEMES[0].glow), bloom: THEMES[0].bloom, dust: col(THEMES[0].dust)
};
let themeIdx = 0;



/* ═════════════ MOTOR DE EXPRESIONES ═════════════
   Todo se dibuja en un canvas 2D que se usa como mapa emisivo de la
   propia carcasa: la pantalla NO es otro objeto, es la misma superficie. */
const EYEK = ['w', 'h', 'top', 'bot', 'arcH', 'arcS', 'heart', 'star', 'x', 'spiral', 'dx', 'dy', 'a'];
const EYED = [0.085, 0.15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1];
const BASE = {
  sp: 0.27, ey: -0.05, rad: 0.72, lt: 0, tilt: 0,
  mA: 1, mc: 0.35, mo: 0, mw: 0.08, my: 0.2, mcat: 0,
  blush: 0, tear: 0, cry: 0, zzz: 0, q: 0, ex: 0, sweat: 0, spin: 0, scan: 0, sparks: 0, hearts: 0,
  bx: 0, bz: 0, pop: 0
};
for (const s of ['l', 'r']) EYEK.forEach((k, i) => { BASE[s + k] = EYED[i]; });
const PKEYS = Object.keys(BASE);

function mk(e = {}, l = {}, r = {}, m = {}, x = {}) {
  const P = { ...BASE };
  for (const k in e) { if (EYEK.includes(k)) { P['l' + k] = P['r' + k] = e[k]; } else P[k] = e[k]; }
  for (const k in l) P['l' + k] = l[k];
  for (const k in r) P['r' + k] = r[k];
  return Object.assign(P, m, x);
}
const EXPR = [
  { k: 'calm', label: 'Calma', P: mk({}, {}, {}, { mc: 0.35, mw: 0.07 }) },
  { k: 'happy', label: 'Feliz', P: mk({ arcH: 1, ey: -0.03, sp: 0.28 }, {}, {}, { mc: 1, mw: 0.1, mo: 0.5 }, { blush: 1, pop: 1 }) },
  { k: 'laugh', label: 'Risa', P: mk({ arcH: 1, ey: -0.05 }, {}, {}, { mc: 1.4, mw: 0.16, my: 0.19, mo: 1.7 }, { blush: 1, pop: 1, bx: -0.05 }) },
  { k: 'love', label: 'Enamorada', P: mk({ heart: 1, sp: 0.28, ey: -0.04 }, {}, {}, { mc: 1.1, mw: 0.09, my: 0.22, mo: 0.3 }, { blush: 1, hearts: 1, pop: 1 }) },
  { k: 'wink', label: 'Guiño', P: mk({}, {}, { arcH: 1 }, { mc: 1, mw: 0.1, mo: 0.4 }, { blush: 0.7, sparks: 0.7, bz: 0.08, pop: 0.6 }) },
  { k: 'star', label: 'Emocionada', P: mk({ star: 1, sp: 0.29, ey: -0.04 }, {}, {}, { mc: 1.2, mw: 0.12, my: 0.22, mo: 1 }, { sparks: 1, blush: 0.6, pop: 1.2 }) },
  { k: 'wow', label: 'Sorpresa', P: mk({ w: 0.1, h: 0.2, rad: 1, sp: 0.3, ey: -0.06 }, {}, {}, { mc: 0, mw: 0.05, my: 0.25, mo: 1.1 }, { bx: -0.1, pop: 1.4 }) },
  { k: 'think', label: 'Curiosa', P: mk({ ey: -0.04 }, { w: 0.065, h: 0.1, dy: 0.03 }, { w: 0.1, h: 0.19, dy: -0.04 }, { mc: -0.25, mw: 0.05, my: 0.24 }, { q: 1, bz: 0.12 }) },
  { k: 'sus', label: 'Sospecha', P: mk({ top: 0.5, w: 0.1, h: 0.17, rad: 0.3, dx: 0.035 }, {}, {}, { mc: 0, mw: 0.1, my: 0.22 }, { bz: -0.05 }) },
  { k: 'smug', label: 'Traviesa', P: mk({ h: 0.15, rad: 0.6, lt: 0.28 }, { top: 0.45 }, { top: 0.22 }, { mA: 0, mcat: 1, mw: 0.11, my: 0.2 }, { sparks: 0.4, bz: -0.07 }) },
  { k: 'angry', label: 'Enojo', P: mk({ lt: 0.42, top: 0.35, h: 0.17, w: 0.105, rad: 0.45 }, {}, {}, { mc: -0.9, mw: 0.1, my: 0.24 }, { bx: 0.05, pop: 0.8 }) },
  { k: 'sad', label: 'Triste', P: mk({ lt: -0.4, top: 0.35, h: 0.15, w: 0.09, rad: 0.8, ey: 0 }, {}, {}, { mc: -1, mw: 0.08, my: 0.25 }, { tear: 1, bx: 0.12 }) },
  { k: 'cry', label: 'Llorando', P: mk({ lt: -0.35, top: 0.2, h: 0.17, w: 0.1, rad: 0.9, ey: -0.03, sp: 0.29 }, {}, {}, { mc: -1.2, mw: 0.1, my: 0.26, mo: 0.8 }, { cry: 1, bx: 0.1 }) },
  { k: 'sleep', label: 'Dormida', P: mk({ arcS: 1, ey: 0 }, {}, {}, { mc: 0.1, mw: 0.05, my: 0.22, mo: 0.45 }, { zzz: 1, bx: 0.1 }) },
  { k: 'tired', label: 'Cansada', P: mk({ top: 0.55, lt: -0.15, h: 0.15, w: 0.09, rad: 0.7 }, {}, {}, { mc: 0, mw: 0.07, my: 0.24, mo: 1 }, { bx: 0.08 }) },
  { k: 'dizzy', label: 'Mareada', P: mk({ spiral: 1, sp: 0.3 }, {}, {}, { mc: -0.2, mw: 0.1, my: 0.24, mo: 0.3 }, { bz: 0.1 }) },
  { k: 'scan', label: 'Escaneo', P: mk({ a: 0 }, {}, {}, { mA: 0 }, { scan: 1 }) },
  { k: 'loading', label: 'Cargando', P: mk({ a: 0 }, {}, {}, { mA: 0 }, { spin: 1 }) }
];
const EXPR_BY = Object.fromEntries(EXPR.map((e) => [e.k, e]));

/* ── primitivas de dibujo (el contexto ya está escalado: 1 unidad = alto de pantalla) ── */
function rr(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w, h));
  c.beginPath();
  c.moveTo(x - w + r, y - h);
  c.arcTo(x + w, y - h, x + w, y + h, r);
  c.arcTo(x + w, y + h, x - w, y + h, r);
  c.arcTo(x - w, y + h, x - w, y - h, r);
  c.arcTo(x - w, y - h, x + w, y - h, r);
  c.closePath();
}
function glowAt(c, x, y, r, rgb, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore();
}
function heartPath(c, s) {
  c.beginPath(); c.moveTo(0, s * 0.9);
  c.bezierCurveTo(-s * 1.5, -s * 0.05, -s * 0.8, -s * 1.2, 0, -s * 0.45);
  c.bezierCurveTo(s * 0.8, -s * 1.2, s * 1.5, -s * 0.05, 0, s * 0.9);
  c.closePath();
}
function starPath(c, R, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r : R;
    i ? c.lineTo(Math.cos(a) * d, Math.sin(a) * d) : c.moveTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath();
}
function sparkPath(c, s) {
  c.beginPath(); c.moveTo(0, -s);
  c.quadraticCurveTo(0, 0, s, 0); c.quadraticCurveTo(0, 0, 0, s);
  c.quadraticCurveTo(0, 0, -s, 0); c.quadraticCurveTo(0, 0, 0, -s); c.closePath();
}
function glyph(c, ch, x, y, size, style) {
  c.save(); c.translate(x, y); c.scale(size / 100, size / 100);
  c.fillStyle = style; c.font = '700 100px ui-sans-serif, system-ui, Arial, sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, 0, 0); c.restore();
}

/* ── un ojo ── */
const B = 0.8;
function drawEye(c, P, s, sx, S, fx, t) {
  const g = (k) => P[s + k];
  const cx = sx * P.sp * S.spread + g('dx') + fx.lx * 0.05;
  const cy = P.ey + g('dy') + fx.ly * 0.035 + Math.sin(t * 1.3) * 0.004;
  const glyphW = clamp(g('arcH') + g('arcS') + g('heart') + g('star') + g('x') + g('spiral'), 0, 1);
  const nw = 1 - glyphW, w = Math.max(0.012, g('w') * S.es), h0 = Math.max(0.012, g('h') * S.es);
  c.save(); c.globalAlpha *= clamp(g('a'), 0, 1); c.translate(cx, cy);

  /* ojo normal (con párpados) */
  if (nw > 0.02) {
    const h = Math.max(0.014, h0 * (1 - fx.blink * 0.93));
    c.save(); c.globalAlpha *= nw; c.rotate(P.tilt * -sx);
    if (S.glow) glowAt(c, 0, 0, Math.max(w, h) * 2.7, S.glow, 0.5);
    rr(c, 0, 0, w, h, P.rad * Math.min(w, h)); c.clip();
    const top = clamp(g('top'), 0, 1.2), m = Math.tan(P.lt) * -sx;
    if (top > 0.005 || Math.abs(P.lt) > 0.01) {
      const y0 = -h + 2 * h * top;
      c.beginPath(); c.moveTo(-B, y0 - m * B); c.lineTo(B, y0 + m * B); c.lineTo(B, B); c.lineTo(-B, B); c.closePath(); c.clip();
    }
    const bot = clamp(g('bot'), 0, 1);
    if (bot > 0.005) {
      const R = w * 1.5, yc = h - 2 * h * bot + R;
      c.beginPath(); c.rect(-B, -B, 2 * B, 2 * B); c.moveTo(R, yc); c.arc(0, yc, R, 0, TAU); c.clip('evenodd');
    }
    c.fillStyle = S.eyeFill(c, w, h); c.fillRect(-B, -B, 2 * B, 2 * B);
    if (S.hl) {
      c.fillStyle = 'rgba(255,255,255,.95)';
      c.beginPath(); c.arc(-w * 0.32, -h * 0.42, w * 0.24, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.6)';
      c.beginPath(); c.arc(w * 0.34, h * 0.42, w * 0.11, 0, TAU); c.fill();
    }
    c.restore();
  }
  const R = Math.max(w, h0);
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = S.ink; c.lineWidth = S.lw * 1.3;
  /* ^  (alegre) */
  let a = clamp(g('arcH'), 0, 1);
  if (a > 0.01) {
    c.save(); c.globalAlpha *= a; if (S.glow) glowAt(c, 0, 0, w * 2.4, S.glow, 0.4);
    c.beginPath(); c.arc(0, w * 0.55, w * 1.15, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); c.restore();
  }
  /* ‿  (dormido / relajado) */
  a = clamp(g('arcS'), 0, 1);
  if (a > 0.01) {
    c.save(); c.globalAlpha *= a;
    c.beginPath(); c.arc(0, -w * 0.55, w * 1.15, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); c.restore();
  }
  /* corazón */
  a = clamp(g('heart'), 0, 1);
  if (a > 0.01) {
    c.save(); c.globalAlpha *= a; const sc = R * 1.15 * (1 + 0.1 * Math.sin(t * 7));
    if (S.glow) glowAt(c, 0, 0, sc * 2.5, S.heartGlow, 0.45);
    heartPath(c, sc); c.fillStyle = S.heart; c.fill(); c.restore();
  }
  /* estrella */
  a = clamp(g('star'), 0, 1);
  if (a > 0.01) {
    c.save(); c.globalAlpha *= a; c.rotate(Math.sin(t * 2.2 + sx) * 0.18);
    if (S.glow) glowAt(c, 0, 0, R * 3, S.starGlow, 0.5);
    const sc = R * 1.35 * (1 + 0.08 * Math.sin(t * 5)); starPath(c, sc, sc * 0.5);
    c.fillStyle = S.star; c.lineWidth = S.lw * 0.8; c.strokeStyle = S.star; c.fill(); c.stroke(); c.restore();
  }
  /* X */
  a = clamp(g('x'), 0, 1);
  if (a > 0.01) {
    c.save(); c.globalAlpha *= a; const d = R * 0.85;
    c.beginPath(); c.moveTo(-d, -d); c.lineTo(d, d); c.moveTo(d, -d); c.lineTo(-d, d); c.stroke(); c.restore();
  }
  /* espiral */
  a = clamp(g('spiral'), 0, 1);
  if (a > 0.01) {
    c.save(); c.globalAlpha *= a; c.rotate(t * 7 * -sx); c.lineWidth = S.lw;
    const k = R * 1.1 / (Math.PI * 3.2); c.beginPath();
    for (let th = 0.3; th < Math.PI * 3.2; th += 0.2) { const rad = th * k; c.lineTo(Math.cos(th) * rad, Math.sin(th) * rad); }
    c.stroke(); c.restore();
  }
  c.restore();
}

/* ── boca ── */
function drawMouth(c, P, S, t) {
  const nA = clamp(P.mA, 0, 1) * (1 - clamp(P.mcat, 0, 1)), cA = clamp(P.mcat, 0, 1);
  c.save(); c.translate(0, P.my); c.scale(S.ms, S.ms); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = S.mouth; c.fillStyle = S.mouth; c.lineWidth = S.lw / S.ms;
  if (nA > 0.01) {
    c.globalAlpha *= nA;
    const w = P.mw, d = P.mc * w * 0.3, o = clamp(P.mo, 0, 1.9) * 0.1;
    if (S.glow) glowAt(c, 0, 0, w * 2.2, S.glow, 0.18);
    c.beginPath(); c.moveTo(-w, -d);
    c.quadraticCurveTo(0, d - o * 0.55, w, -d);
    if (o > 0.012) { c.quadraticCurveTo(0, d + o * 1.5, -w, -d); c.closePath(); c.fill(); } else c.stroke();
    c.globalAlpha /= nA;
  }
  if (cA > 0.01) {
    c.globalAlpha *= cA; const w = P.mw;
    c.beginPath(); c.moveTo(-w, -0.015); c.quadraticCurveTo(-w * 0.5, 0.085, 0, -0.008); c.quadraticCurveTo(w * 0.5, 0.085, w, -0.015); c.stroke();
  }
  c.restore();
}

/* ── extras: lágrimas, zzz, ?, chispas, cargando… ── */
function drawExtras(c, P, S, t, fx) {
  const sp = P.sp * S.spread;
  let a = clamp(P.blush, 0, 1);
  if (a > 0.01) {
    for (const sx of [-1, 1]) {
      const x = sx * (sp + 0.04), y = P.ey + 0.19, g = c.createRadialGradient(x, y, 0, x, y, 0.1);
      g.addColorStop(0, `rgba(${S.blush},${0.6 * a})`); g.addColorStop(1, `rgba(${S.blush},0)`);
      c.fillStyle = g; c.fillRect(x - 0.1, y - 0.1, 0.2, 0.2);
    }
  }
  a = clamp(P.tear, 0, 1);
  if (a > 0.01) {
    for (const sx of [-1, 1]) {
      const k = ((t * 0.55 + (sx > 0 ? 0.4 : 0)) % 1), x = sx * (sp + 0.02), y = P.ey + 0.15 + k * 0.17;
      c.save(); c.globalAlpha *= a * Math.sin(Math.min(1, k * 1.15) * Math.PI) ; c.translate(x, y);
      c.fillStyle = S.tear; c.beginPath(); c.arc(0, 0.012, 0.022, 0, TAU); c.moveTo(0, -0.04); c.lineTo(-0.019, 0.002); c.lineTo(0.019, 0.002); c.fill(); c.restore();
    }
  }
  a = clamp(P.cry, 0, 1);
  if (a > 0.01) {
    for (const sx of [-1, 1]) {
      const x = sx * (sp + 0.015), y0 = P.ey + 0.15;
      const g = c.createLinearGradient(0, y0, 0, y0 + 0.28);
      g.addColorStop(0, `rgba(${S.tearRGB},${0.8 * a})`); g.addColorStop(1, `rgba(${S.tearRGB},0)`);
      c.fillStyle = g; rr(c, x, y0 + 0.14, 0.014 + Math.sin(t * 9 + sx) * 0.002, 0.14, 0.012); c.fill();
      const k = (t * 0.9 + (sx > 0 ? 0.5 : 0)) % 1; c.save(); c.globalAlpha *= a * (1 - k);
      c.fillStyle = S.tear; c.beginPath(); c.arc(x, y0 + 0.1 + k * 0.28, 0.016, 0, TAU); c.fill(); c.restore();
    }
  }
  a = clamp(P.zzz, 0, 1);
  if (a > 0.01) {
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.45 + i / 3) % 1;
      c.save(); c.globalAlpha *= a * Math.sin(k * Math.PI); glyph(c, i ? 'Z' : 'z', 0.38 + k * 0.1, 0.02 - k * 0.34, 0.07 + 0.09 * k, S.ink); c.restore();
    }
  }
  a = clamp(P.q, 0, 1);
  if (a > 0.01) { c.save(); c.globalAlpha *= a; glyph(c, '?', sp + 0.2, -0.2 + Math.sin(t * 2.6) * 0.018, 0.3, S.ink); c.restore(); }
  a = clamp(P.ex, 0, 1);
  if (a > 0.01) { c.save(); c.globalAlpha *= a; glyph(c, '!', sp + 0.2, -0.2 + Math.sin(t * 5) * 0.015, 0.3, S.ink); c.restore(); }
  a = clamp(P.sweat, 0, 1);
  if (a > 0.01) {
    const k = (t * 0.5) % 1; c.save(); c.globalAlpha *= a * Math.sin(k * Math.PI); c.translate(sp + 0.15, -0.26 + k * 0.2);
    c.fillStyle = S.tear; c.beginPath(); c.arc(0, 0.01, 0.022, 0, TAU); c.moveTo(0, -0.04); c.lineTo(-0.019, 0); c.lineTo(0.019, 0); c.fill(); c.restore();
  }
  a = clamp(P.spin, 0, 1);
  if (a > 0.01) {
    c.save(); c.globalAlpha *= a; c.translate(0, -0.02);
    for (let i = 0; i < 10; i++) {
      const f = i / 10, an = f * TAU + t * 5.5;
      c.globalAlpha = a * (0.12 + 0.88 * f); c.fillStyle = S.ink;
      c.beginPath(); c.arc(Math.cos(an) * 0.14, Math.sin(an) * 0.14, 0.016 + 0.016 * f, 0, TAU); c.fill();
    }
    c.restore();
  }
  a = clamp(P.scan, 0, 1);
  if (a > 0.01) {
    c.save(); c.globalAlpha *= a; c.translate(0, P.ey);
    const p = Math.sin(t * 2.3) * 0.5;
    c.globalAlpha *= 0.3; rr(c, 0, 0, 0.46, 0.018, 0.018); c.fillStyle = S.ink; c.fill(); c.globalAlpha /= 0.3;
    if (S.glow) glowAt(c, p * 0.8, 0, 0.2, S.glow, 0.7);
    rr(c, p * 0.8, 0, 0.1, 0.034, 0.034); c.fillStyle = S.eyeFill(c, 0.1, 0.034); c.fill();
    c.restore();
  }
  a = clamp(P.sparks, 0, 1);
  if (a > 0.01) {
    const pts = [[-0.44, -0.26], [0.48, -0.2], [0.4, 0.27], [-0.5, 0.18], [0.0, -0.4]];
    pts.forEach(([x, y], i) => {
      const sc = Math.max(0, Math.sin(t * 3 + i * 1.7));
      if (sc < 0.02) return;
      c.save(); c.globalAlpha *= a * sc; c.translate(x * Math.min(1, S.spread * 0.9 + 0.1), y); c.fillStyle = S.star; sparkPath(c, 0.018 + 0.035 * sc); c.fill(); c.restore();
    });
  }
  a = clamp(P.hearts, 0, 1);
  if (a > 0.01) {
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.33 + i / 3) % 1;
      c.save(); c.globalAlpha *= a * Math.sin(k * Math.PI); c.translate((i - 1) * 0.3 + Math.sin(t * 2 + i) * 0.03, 0.14 - k * 0.52);
      heartPath(c, 0.03 + 0.012 * i); c.fillStyle = S.heart; c.fill(); c.restore();
    }
  }
}

function drawFeatures(c, P, S, t, fx) {
  drawExtras(c, P, S, t, fx);
  drawEye(c, P, 'l', -1, S, fx, t);
  drawEye(c, P, 'r', 1, S, fx, t);
  drawMouth(c, P, S, t);
}

/* ── estilos de pantalla ── */
const STYLE_LCD = {
  id: 'lcd', cols: ['#1b8799', '#0b5566', '#042b36'], es: 1.5, ms: 1.5, spread: 1.15, lw: 0.04, ink: '#d2fcff', mouth: '#b4f8ff', glow: '70,235,255',
  heart: '#ff7aa5', heartGlow: '255,90,150', star: '#fff0b8', starGlow: '255,220,120',
  blush: '255,125,175', tear: '#a8ecff', tearRGB: '120,230,255', hl: false,
  eyeFill(c, w, h) { const g = c.createLinearGradient(0, -h, 0, h); g.addColorStop(0, '#f8ffff'); g.addColorStop(0.5, '#a2f7ff'); g.addColorStop(1, '#44dff5'); return g; },
  bg(c, sw, sh, t) {
    const g = c.createRadialGradient(0, -sh * 0.1, 0, 0, 0, sw * 0.6);
    g.addColorStop(0, this.cols[0]); g.addColorStop(0.5, this.cols[1]); g.addColorStop(1, this.cols[2]);
    c.fillStyle = g; c.fillRect(-sw / 2, -sh / 2, sw, sh);
    const g2 = c.createLinearGradient(0, -sh / 2, 0, 0);
    g2.addColorStop(0, 'rgba(255,255,255,.09)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g2; c.fillRect(-sw / 2, -sh / 2, sw, sh / 2);
    c.fillStyle = 'rgba(0,25,35,.13)';
    for (let y = -sh / 2; y < sh / 2; y += 4) c.fillRect(-sw / 2, y, sw, 1.3);
    const sweep = ((t * 0.12) % 1.6 - 0.3) * sw - sw / 2;
    const g3 = c.createLinearGradient(sweep - 60, 0, sweep + 60, 0);
    g3.addColorStop(0, 'rgba(255,255,255,0)'); g3.addColorStop(0.5, 'rgba(255,255,255,.05)'); g3.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g3; c.fillRect(-sw / 2, -sh / 2, sw, sh);
  },
  after(c, sw, sh) {
    const g = c.createRadialGradient(0, 0, sh * 0.35, 0, 0, sw * 0.62);
    g.addColorStop(0, 'rgba(0,18,26,0)'); g.addColorStop(1, 'rgba(0,18,26,.55)');
    c.fillStyle = g; c.fillRect(-sw / 2, -sh / 2, sw, sh);
  },
  rim: () => 'rgba(190,252,255,.55)'
};

const STYLE_ICE = Object.assign({}, STYLE_LCD, {
  id: 'ice', cols: ['#2a68b8', '#103a74', '#071b40'], glow: '150,215,255', ink: '#e8f7ff', mouth: '#d2efff', es: 1.4, ms: 1.35,
  eyeFill(c, w, h) { const g = c.createLinearGradient(0, -h, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#c6eaff'); g.addColorStop(1, '#7fc4ff'); return g; },
  rim: () => 'rgba(200,235,255,.6)'
});
const STYLE_CAT = Object.assign({}, STYLE_LCD, {
  id: 'cat', cat: true, cols: ['#c85a96', '#7a326f', '#38143c'], glow: '255,160,205', ink: '#ffe8f2', mouth: '#ffdcec', hl: true,
  blush: '255,120,160', es: 1.3, ms: 1.4,
  eyeFill(c, w, h) { const g = c.createLinearGradient(0, -h, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#ffd3e6'); g.addColorStop(1, '#ff9fca'); return g; },
  rim: () => 'rgba(255,214,232,.6)',
  bg(c, sw, sh, t) { // fondo LCD + bigotes dibujados en la propia pantalla
    STYLE_LCD.bg.call(this, c, sw, sh, t);
    c.lineWidth = sh * 0.013; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,214,232,.5)';
    for (const s of [-1, 1]) for (const k of [-1, 0, 1]) {
      c.beginPath(); c.moveTo(s * sh * 0.6, sh * (0.12 + k * 0.045)); c.lineTo(s * sh * 0.86, sh * (0.1 + k * 0.1)); c.stroke();
    }
  }
});

const STYLE_MATRIX = {
  id: 'matrix', es: 1, ms: 1.3, matrix: true, cols: 44, rows: 32, spread: 1.0, lw: 0.062, ink: '#ffc04d', mouth: '#ffc04d', glow: null,
  heart: '#ff5b4a', heartGlow: '', star: '#ffe487', starGlow: '', blush: '255,112,84', tear: '#8fd8ff', tearRGB: '143,216,255', hl: false,
  eyeFill: () => '#ffc04d',
  makeGrid(sw, sh, cols, rows) {
    const cv = document.createElement('canvas'); cv.width = Math.ceil(sw); cv.height = Math.ceil(sh);
    const c = cv.getContext('2d'), cell = sw / cols;
    const g = c.createRadialGradient(sw / 2, sh * 0.45, 0, sw / 2, sh / 2, sw * 0.62);
    g.addColorStop(0, '#4a2610'); g.addColorStop(0.6, '#2b1409'); g.addColorStop(1, '#170a04');
    c.fillStyle = g; c.fillRect(0, 0, sw, sh);
    c.fillStyle = 'rgba(120,64,24,.55)';
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { c.beginPath(); c.arc((i + 0.5) * cell, (j + 0.5) * cell, cell * 0.3, 0, TAU); c.fill(); }
    return cv;
  },
  bg(c, sw, sh, t, f) { c.drawImage(f.grid, -sw / 2, -sh / 2, sw, sh); },
  after(c, sw, sh) {
    const g = c.createLinearGradient(0, -sh / 2, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(-sw / 2, -sh / 2, sw, sh / 2);
  },
  rim: null
};

const STYLE_NEON = {
  id: 'neon', es: 1.3, ms: 1.35, spread: 1.05, lw: 0.036, ink: '#ffe3fb', mouth: '#ffd2f5', glow: '255,130,230', hl: true,
  heart: '#ff6fb8', heartGlow: '255,90,190', star: '#fff6c2', starGlow: '255,235,150',
  blush: '255,110,200', tear: '#b6f3ff', tearRGB: '150,235,255',
  eyeFill(c, w, h) { const g = c.createLinearGradient(0, -h, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#ffb7ee'); g.addColorStop(1, '#8f8cff'); return g; },
  bg(c, sw, sh, t) {
    const g = c.createRadialGradient(0, sh * 0.1, 0, 0, 0, sw * 0.62);
    g.addColorStop(0, '#2c2090'); g.addColorStop(0.55, '#170e5c'); g.addColorStop(1, '#0a0636');
    c.fillStyle = g; c.fillRect(-sw / 2, -sh / 2, sw, sh);
    c.save(); c.globalCompositeOperation = 'lighter';
    [['40,255,215', -0.22, 0.9, 0], ['255,70,200', 0.06, 1.25, 2.1], ['130,110,255', 0.26, 0.8, 4.2]].forEach(([rgb, yb, sp, ph]) => {
      const top = [], bot = [], th = sh * 0.2;
      for (let x = -sw / 2; x <= sw / 2 + 12; x += 12) {
        const y = yb * sh + Math.sin(x / sw * 5 + t * sp + ph) * sh * 0.1 + Math.sin(x / sw * 11 - t * sp * 1.3) * sh * 0.03;
        top.push([x, y - th]); bot.push([x, y + th * 0.9]);
      }
      const gr = c.createLinearGradient(0, -sh * 0.4, 0, sh * 0.5);
      gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(0.5, `rgba(${rgb},.2)`); gr.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = gr; c.beginPath();
      top.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      for (let i = bot.length - 1; i >= 0; i--) c.lineTo(bot[i][0], bot[i][1]);
      c.closePath(); c.fill();
    });
    c.fillStyle = '#fff';
    for (let i = 0; i < 16; i++) {
      const x = ((i * 0.6180339) % 1 - 0.5) * sw, y = ((i * 0.7548776) % 1 - 0.5) * sh, a = 0.25 + 0.5 * Math.max(0, Math.sin(t * 1.6 + i * 2.3));
      c.globalAlpha = a * 0.7; c.beginPath(); c.arc(x, y, 1.1 + (i % 3) * 0.5, 0, TAU); c.fill();
    }
    c.restore();
  },
  after(c, sw, sh) {
    const g = c.createRadialGradient(0, 0, sh * 0.4, 0, 0, sw * 0.62);
    g.addColorStop(0, 'rgba(8,4,40,0)'); g.addColorStop(1, 'rgba(8,4,40,.5)');
    c.fillStyle = g; c.fillRect(-sw / 2, -sh / 2, sw, sh);
  },
  rim(c, sw, sh) { const g = c.createLinearGradient(-sw / 2, 0, sw / 2, 0); g.addColorStop(0, 'rgba(60,255,225,.85)'); g.addColorStop(0.5, 'rgba(255,120,225,.85)'); g.addColorStop(1, 'rgba(150,120,255,.85)'); return g; }
};

/* ── la cara viva: resortes entre expresiones + parpadeo + mirada ── */
class Face {
  constructor(style, canvas, dims) {
    Object.assign(this, { S: style, canvas, c: canvas.getContext('2d') }, dims);
    this.W = canvas.width; this.H = canvas.height;
    this.P = { ...BASE }; this.T = { ...BASE }; this.V = {};
    PKEYS.forEach((k) => { this.V[k] = 0; });
    this.blink = 0; this.bk = -1; this.nb = 1.5; this.dbl = false;
    this.lx = 0; this.ly = 0; this.sx = 0; this.sy = 0; this.ns = 2;
    this.name = 'calm'; this.react = 0;
    if (style.matrix) {
      this.low = document.createElement('canvas'); this.low.width = style.cols; this.low.height = style.rows;
      this.lc = this.low.getContext('2d', { willReadFrequently: true });
      this.grid = style.makeGrid(this.sw, this.sh, style.cols, style.rows);
      const h = document.createElement('canvas'); h.width = h.height = 64;
      const hc = h.getContext('2d'), g = hc.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,190,90,.9)'); g.addColorStop(0.35, 'rgba(255,150,50,.35)'); g.addColorStop(1, 'rgba(255,120,30,0)');
      hc.fillStyle = g; hc.fillRect(0, 0, 64, 64); this.halo = h;
    }
  }
  set(name) { this.name = name; this.T = EXPR_BY[name].P; }
  step(dt, t, look) {
    dt = Math.min(dt, 1 / 30);
    for (const k of PKEYS) {
      const a = (this.T[k] - this.P[k]) * 190 - this.V[k] * 17;
      this.V[k] += a * dt; this.P[k] += this.V[k] * dt;
    }
    if (this.bk < 0 && t > this.nb) { this.bk = 0; this.dbl = Math.random() < 0.2; }
    if (this.bk >= 0) {
      this.bk += dt / 0.17;
      if (this.bk >= 1) { this.bk = -1; this.nb = this.dbl ? t + 0.13 : t + 2 + Math.random() * 3.5; this.dbl = false; }
    }
    this.blink = this.bk < 0 ? 0 : Math.sin(this.bk * Math.PI);
    if (t > this.ns) { this.sx = (Math.random() - 0.5) * 0.7; this.sy = (Math.random() - 0.5) * 0.45; this.ns = t + 1.1 + Math.random() * 2.6; }
    const k = 1 - Math.exp(-dt * 9);
    this.lx += (look.x * 0.9 + this.sx * 0.5 - this.lx) * k;
    this.ly += (-look.y * 0.9 + this.sy * 0.5 - this.ly) * k;
  }
  draw(t) {
    const { c, W, H, sw, sh, sr, S, P } = this;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    c.save(); c.translate(W / 2, H / 2);
    rr(c, 0, 0, sw / 2, sh / 2, sr); c.clip();
    S.bg(c, sw, sh, t, this);
    const fx = { blink: this.blink, lx: this.lx, ly: this.ly };
    let Pd = P;
    if (S.cat) {
      Pd = Object.assign({}, P);
      const w = clamp(1 - P.mo * 2.5, 0, 1) * clamp((P.mc + 0.5) / 0.5, 0, 1) * clamp(P.mA, 0, 1);
      Pd.mcat = Math.max(P.mcat, w); Pd.mA = P.mA * (1 - Pd.mcat);
    }
    if (S.matrix) this.drawMatrix(c, t, fx);
    else { c.save(); c.scale(sh, sh); drawFeatures(c, Pd, S, t, fx); c.restore(); }
    if (S.after) S.after(c, sw, sh);
    if (S.rim) { c.lineWidth = 2.5; c.strokeStyle = S.rim(c, sw, sh); rr(c, 0, 0, sw / 2 - 1.8, sh / 2 - 1.8, sr - 1.8); c.stroke(); }
    c.restore();
  }
  drawMatrix(c, t, fx) {
    const { S, lc, low, sw, sh } = this, cols = S.cols, rows = S.rows, cell = sw / cols;
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, cols, rows);
    lc.setTransform(rows, 0, 0, rows, cols / 2, rows / 2);
    drawFeatures(lc, this.P, S, t, fx);
    const d = lc.getImageData(0, 0, cols, rows).data;
    c.save(); c.translate(-sw / 2, -sh / 2);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const o = (j * cols + i) * 4, a = d[o + 3] / 255;
        if (a < 0.05) continue;
        const x = (i + 0.5) * cell, y = (j + 0.5) * cell, br = Math.pow(a, 0.8);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = br * 0.9;
        c.drawImage(this.halo, x - cell * 1.1, y - cell * 1.1, cell * 2.2, cell * 2.2);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        c.fillStyle = `rgba(${d[o]},${d[o + 1]},${d[o + 2]},${br})`;
        c.beginPath(); c.arc(x, y, cell * 0.4, 0, TAU); c.fill();
        if (br > 0.65) { c.fillStyle = `rgba(255,244,214,${(br - 0.6) * 1.7})`; c.beginPath(); c.arc(x, y, cell * 0.17, 0, TAU); c.fill(); }
      }
    }
    c.restore();
  }
}

/* ═════════════ PANTALLA INTEGRADA EN LA CARCASA ═════════════
   El cuerpo es UNA sola malla. Un segundo set de UV proyecta la cara en plano
   desde el frente; ahí viven: color, rugosidad, relieve (bisel) y el mapa
   emisivo animado. No hay óvalo aparte ni líneas negras: es la misma pieza. */
function rrAdd(c, x, y, w, h, r) {
  r = Math.min(r, w, h);
  c.moveTo(x - w + r, y - h);
  c.arcTo(x + w, y - h, x + w, y + h, r); c.arcTo(x + w, y + h, x - w, y + h, r);
  c.arcTo(x - w, y + h, x - w, y - h, r); c.arcTo(x - w, y - h, x + w, y - h, r); c.closePath();
}
function planarUV(geo, rect) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    let u = (p.getX(i) - rect.cx) / rect.w + 0.5;
    const v = (p.getY(i) - rect.cy) / rect.h + 0.5;
    if (p.getZ(i) < 0) u += 8; // la espalda queda fuera de la ventana: solo carcasa
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv1', new THREE.BufferAttribute(uv, 2));
}
function makeFace(spec, style) {
  const W = 1024, H = Math.round(1024 * spec.rect.h / spec.rect.w), k = W / spec.rect.w;
  const sw = spec.screen.w * k, sh = spec.screen.h * k, sr = spec.screen.r * k, cx = W / 2, cy = H / 2;
  const mkc = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const tex = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.channel = 1; t.anisotropy = 8; return t; };
  // color base: carcasa + cristal de la pantalla
  const A = mkc(), a = A.getContext('2d');
  a.fillStyle = spec.shell; a.fillRect(0, 0, W, H);
  const gg = a.createLinearGradient(0, cy - sh / 2, 0, cy + sh / 2); gg.addColorStop(0, spec.glass[0]); gg.addColorStop(1, spec.glass[1]);
  rr(a, cx, cy, sw / 2, sh / 2, sr); a.fillStyle = gg; a.fill();
  // rugosidad (G) y metal (B): el cristal es mucho más liso que la cerámica
  const O = mkc(), o = O.getContext('2d');
  o.fillStyle = `rgb(255,${(spec.rough * 255) | 0},${(spec.metal * 255) | 0})`; o.fillRect(0, 0, W, H);
  rr(o, cx, cy, sw / 2, sh / 2, sr); o.fillStyle = 'rgb(70,46,50)'; o.fill(); // R = laca (clearcoat), G = rugosidad, B = metal
  // relieve: labio suave alrededor y cristal ligeramente hundido (bisel real, sin líneas)
  const Bc = mkc(), b = Bc.getContext('2d');
  b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
  b.save(); b.beginPath(); b.rect(0, 0, W, H); rrAdd(b, cx, cy, sw / 2, sh / 2, sr); b.clip('evenodd');
  rr(b, cx, cy, sw / 2, sh / 2, sr);
  for (let i = 1; i <= 8; i++) { b.lineWidth = i * 3.6; b.strokeStyle = 'rgba(255,255,255,.04)'; b.stroke(); }
  b.restore();
  b.save(); rr(b, cx, cy, sw / 2, sh / 2, sr); b.clip(); b.fillStyle = '#6c6c6c'; b.fillRect(0, 0, W, H);
  rr(b, cx, cy, sw / 2, sh / 2, sr);
  for (let i = 1; i <= 6; i++) { b.lineWidth = i * 3; b.strokeStyle = 'rgba(0,0,0,.05)'; b.stroke(); }
  b.restore();
  const E = mkc(), emTex = tex(E, true);
  const face = new Face(style, E, { sw, sh, sr });
  face.tex = emTex;
  const ormTex = tex(O, false);
  const material = new THREE.MeshPhysicalMaterial(Object.assign({
    color: 0xffffff, map: tex(A, true), roughnessMap: ormTex, metalnessMap: ormTex, clearcoatMap: ormTex, roughness: 1, metalness: 1,
    bumpMap: tex(Bc, false), bumpScale: spec.bump || 1.5,
    emissive: 0xffffff, emissiveMap: emTex, emissiveIntensity: spec.emI
  }, spec.mat));
  if (spec.irid) irid(material);
  return { material, face };
}
function irid(m) { // compatible con versiones de three viejas y nuevas
  if ('iridescenceThicknessMinimum' in m) { m.iridescenceThicknessMinimum = 200; m.iridescenceThicknessMaximum = 800; } else m.iridescenceThicknessRange = [200, 800];
}

function roundedBox(w, h, d, r, seg) { // caja de esquinas suaves con normales analíticas
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const p = g.attributes.position, n = g.attributes.normal;
  const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r, v = new THREE.Vector3(), c = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(clamp(v.x, -ix, ix), clamp(v.y, -iy, iy), clamp(v.z, -iz, iz));
    o.subVectors(v, c); const len = o.length();
    if (len > 1e-6) { o.divideScalar(len); v.copy(c).addScaledVector(o, r); n.setXYZ(i, o.x, o.y, o.z); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
function glowMat(hex, intensity) {
  return new THREE.MeshStandardMaterial({ color: 0x021014, emissive: hex, emissiveIntensity: intensity, roughness: 0.3 });
}
function shadowed(m) { m.castShadow = true; m.receiveShadow = true; return m; }
const unitSphere = new THREE.SphereGeometry(1, 96, 72);

/* ───── 01 · LUMEN : huevo de cerámica perlada, pantalla LCD cian ───── */
function buildLumen() {
  const spec = {
    rect: { w: 1.34, h: 0.9, cx: 0, cy: 0.16 }, screen: { w: 1.06, h: 0.54, r: 0.27 },
    shell: '#dde7ed', glass: ['#0f5666', '#06303b'], rough: 0.28, metal: 0, emI: 1.55, bump: 1.6,
    mat: { clearcoat: 0.75, clearcoatRoughness: 0.08, sheen: 0.3, sheenColor: new THREE.Color(0x9fe6f2), envMapIntensity: 0.9 }
  };
  const fm = makeFace(spec, STYLE_LCD);
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 160, 112); geo.scale(0.8, 1.04, 0.66); planarUV(geo, spec.rect);
  g.add(shadowed(new THREE.Mesh(geo, fm.material)));
  const pearl = new THREE.MeshPhysicalMaterial({ color: 0xe6ddd0, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.14, envMapIntensity: 0.8 });
  const plasma = glowMat(0x35e7ff, 3), soft = glowMat(0x1ac9e8, 1.6);
  for (const s of [-1, 1]) {
    const pod = shadowed(new THREE.Mesh(unitSphere, pearl)); pod.scale.set(0.13, 0.27, 0.2); pod.position.set(s * 0.84, 0.02, 0); pod.rotation.z = s * 0.1; g.add(pod);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.0055, 8, 96), plasma); belt.scale.set(0.72, 1, 1); belt.rotation.y = Math.PI / 2; belt.position.set(s * 0.845, 0.02, 0); g.add(belt);
  }
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.0065, 8, 200), plasma);
  seam.position.y = -0.4; seam.rotation.x = Math.PI / 2; seam.scale.set(1, 0.824, 1); g.add(seam);
  return {
    name: 'Lumen', group: g, face: fm.face, baseY: 0.18, scale: 1, bob: 0.065,
    update(t) {
      plasma.emissiveIntensity = 2.6 + Math.sin(t * 1.8) * 0.5;
    }
  };
}

/* ───── 02 · PIXEL : cabeza redondeada arena, matriz de LEDs ámbar ───── */
function buildPixel() {
  const spec = {
    rect: { w: 1.44, h: 1.12, cx: 0, cy: 0.04 }, screen: { w: 1.1, h: 0.8, r: 0.2 },
    shell: '#ece5d8', glass: ['#4a2610', '#1d0e06'], rough: 0.5, metal: 0, emI: 2.0, bump: 1.4,
    mat: { clearcoat: 0.3, clearcoatRoughness: 0.3, envMapIntensity: 0.85 }
  };
  const fm = makeFace(spec, STYLE_MATRIX);
  const g = new THREE.Group();
  const geo = roundedBox(1.9, 1.5, 1.0, 0.42, 72); planarUV(geo, spec.rect);
  g.add(shadowed(new THREE.Mesh(geo, fm.material)));
  const coral = new THREE.MeshPhysicalMaterial({ color: 0xff7a59, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  for (const s of [-1, 1]) {
    const ear = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.17, 10, 28), coral));
    ear.rotation.z = Math.PI / 2; ear.position.set(s * 1.0, 0.02, 0); g.add(ear);
  }
  const stem = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.36, 14), new THREE.MeshPhysicalMaterial({ color: 0xece5d8, roughness: 0.4 })));
  stem.position.set(0.32, 0.92, -0.05); g.add(stem);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x2a1204, emissive: 0xffa633, emissiveIntensity: 3, roughness: 0.3 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 32, 24), bulbMat); bulb.position.set(0.32, 1.13, -0.05); g.add(bulb);
  return {
    name: 'Pixel', group: g, face: fm.face, baseY: -0.02, scale: 1.08, bob: 0.05,
    update(t) { bulbMat.emissiveIntensity = 2.4 + Math.sin(t * 3.2) * 1.1; }
  };
}

/* ───── 03 · PRISMA : orbe iridiscente, pantalla neón con aurora ───── */
function buildPrisma() {
  const spec = {
    rect: { w: 1.5, h: 1.0, cx: 0, cy: 0.06 }, screen: { w: 1.12, h: 0.62, r: 0.31 },
    shell: '#ece8ff', glass: ['#2a1a78', '#120a40'], rough: 0.2, metal: 0.2, emI: 1.6, bump: 1.5, irid: true,
    mat: { clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 1, iridescenceIOR: 1.6, envMapIntensity: 1.7, sheen: 0.5, sheenColor: new THREE.Color(0xc9a6ff) }
  };
  const fm = makeFace(spec, STYLE_NEON);
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 160, 112); geo.scale(0.98, 0.94, 0.9); planarUV(geo, spec.rect);
  g.add(shadowed(new THREE.Mesh(geo, fm.material)));
  return {
    name: 'Prisma', group: g, face: fm.face, baseY: 0.1, scale: 1, bob: 0.07,
    update() {}
  };
}

/* ═════════ PERSONAJES DE UNA SOLA PIEZA ═════════
   Cabeza, cuerpo, brazos, orejas, patas, cola y bufanda se funden en UNA malla continua
   (campo de distancias + surface nets) y se mueven con un esqueleto: no hay piezas pegadas,
   solo piel que se dobla. La pantalla sigue siendo parte de la misma superficie. */
const C = (h) => new THREE.Color(h);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
function dCone(s, x, y, z) { // cono redondeado (extremidades, orejas, aletas, cola); sq aplasta en Z
  const a = s.a, b = s.b; z = (z - a[2]) * (s.sq || 1) + a[2];
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz, rr = s.r1 - s.r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const px = x - a[0], py = y - a[1], pz = z - a[2], yy = px * bx + py * by + pz * bz, zz = yy - l2;
  const qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy;
  const x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2, k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - s.r2;
  if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - s.r1;
  return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - s.r1;
}
function dPrim(s, x, y, z) {
  if (s.t === 'box') {
    const c = s.c, h = s.h, r = s.r, qx = Math.abs(x - c[0]) - (h[0] - r), qy = Math.abs(y - c[1]) - (h[1] - r), qz = Math.abs(z - c[2]) - (h[2] - r);
    const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
    return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - r;
  }
  if (s.t === 'ell') {
    const c = s.c, r = s.r, px = (x - c[0]) / r[0], py = (y - c[1]) / r[1], pz = (z - c[2]) / r[2];
    const k0 = Math.sqrt(px * px + py * py + pz * pz); if (k0 < 1e-6) return -Math.min(r[0], r[1], r[2]);
    const k1 = Math.sqrt(px * px / (r[0] * r[0]) + py * py / (r[1] * r[1]) + pz * pz / (r[2] * r[2]));
    return k0 * (k0 - 1) / k1;
  }
  if (s.t === 'tor') { const c = s.c, px = x - c[0], pz = (z - c[2]) / s.zs, q = Math.sqrt(px * px + pz * pz) - s.R, py = y - c[1]; return Math.sqrt(q * q + py * py) - s.r; }
  return dCone(s, x, y, z);
}
function surfaceNets(f, mn, mx, h) {
  const nx = Math.ceil((mx[0] - mn[0]) / h) + 1, ny = Math.ceil((mx[1] - mn[1]) / h) + 1, nz = Math.ceil((mx[2] - mn[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz); let n = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[n++] = f(mn[0] + i * h, mn[1] + j * h, mn[2] + k * h);
  const at = (i, j, k) => F[i + nx * (j + ny * k)];
  const cx = nx - 1, cy = ny - 1, cell = new Int32Array(cx * cy * (nz - 1)).fill(-1), pos = [], v = new Array(8);
  const CO = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0;
    for (let c = 0; c < 8; c++) { v[c] = at(i + CO[c][0], j + CO[c][1], k + CO[c][2]); if (v[c] < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (const [a, b] of ED) if ((v[a] < 0) !== (v[b] < 0)) {
      const t = v[a] / (v[a] - v[b]);
      sx += CO[a][0] + t * (CO[b][0] - CO[a][0]); sy += CO[a][1] + t * (CO[b][1] - CO[a][1]); sz += CO[a][2] + t * (CO[b][2] - CO[a][2]); cnt++;
    }
    cell[i + cx * (j + cy * k)] = pos.length / 3;
    pos.push(mn[0] + (i + sx / cnt) * h, mn[1] + (j + sy / cnt) * h, mn[2] + (k + sz / cnt) * h);
  }
  const idx = [], dim = [nx, ny, nz];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (let a = 0; a < 3; a++) {
    const p = [i, j, k]; if (p[a] >= dim[a] - 1) continue;
    const b = (a + 1) % 3, c = (a + 2) % 3;
    if (p[b] < 1 || p[c] < 1 || p[b] > dim[b] - 2 || p[c] > dim[c] - 2) continue;
    const q = [i, j, k]; q[a]++;
    const f0 = at(i, j, k), f1 = at(q[0], q[1], q[2]);
    if ((f0 < 0) === (f1 < 0)) continue;
    const g = (db, dc) => { const m = [i, j, k]; m[b] += db; m[c] += dc; return cell[m[0] + cx * (m[1] + cy * m[2])]; };
    const c0 = g(-1, -1), c1 = g(0, -1), c2 = g(0, 0), c3 = g(-1, 0);
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) continue;
    if (f0 < 0) idx.push(c0, c1, c2, c0, c2, c3); else idx.push(c0, c3, c2, c0, c2, c1);
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}
/* malla + colores por zona + pesos de esqueleto + UV de la pantalla, todo en una pasada */
function buildChar(def, spec, style) {
  const fm = makeFace(spec, style), solids = def.solids, bd = def.bones, h = def.h || 0.028;
  const sdf = (x, y, z) => { let d = dPrim(solids[0], x, y, z); for (let i = 1; i < solids.length; i++) d = smin(d, dPrim(solids[i], x, y, z), solids[i].k); return d; };
  const net = surfaceNets(sdf, def.mn, def.mx, h), P = net.pos, I = net.idx, n = P.length / 3;
  const N = new Float32Array(n * 3), Col = new Float32Array(n * 3), UV = new Float32Array(n * 2), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
  const bw = new Float32Array(bd.length), e = 0.005, tmp = new THREE.Color(), r = spec.rect;
  for (let i = 0; i < n; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    const f = sdf(x, y, z), gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e);
    const gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1, nx = gx / gl, ny = gy / gl, nz = gz / gl;
    x -= f * nx; y -= f * ny; z -= f * nz; // apoya el vértice sobre la superficie exacta
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; N[i * 3] = nx; N[i * 3 + 1] = ny; N[i * 3 + 2] = nz;
    bw.fill(0); let cr = 0, cg = 0, cb = 0, cw = 0;
    for (const s of solids) {
      const d = Math.max(dPrim(s, x, y, z), 0); bw[s.bone] += Math.exp(-d / 0.05);
      const w = Math.exp(-d / 0.008); cr += s.col.r * w; cg += s.col.g * w; cb += s.col.b * w; cw += w;
    }
    tmp.setRGB(cr / cw, cg / cw, cb / cw);
    for (const p of def.paints || []) tmp.lerp(p.col, 1 - THREE.MathUtils.smoothstep(dPrim(p, x, y, z), -0.01, 0.03));
    if (def.post) def.post(x, y, z, tmp);
    Col[i * 3] = tmp.r; Col[i * 3 + 1] = tmp.g; Col[i * 3 + 2] = tmp.b;
    const order = [...bw.keys()].sort((a, b) => bw[b] - bw[a]).slice(0, 4); let sum = 0; order.forEach((o) => { sum += bw[o]; });
    for (let m = 0; m < 4; m++) { SI[i * 4 + m] = order[m] || 0; SW[i * 4 + m] = m < order.length ? bw[order[m]] / sum : 0; }
    UV[i * 2] = (x - r.cx) / r.w + 0.5 + (z < 0 ? 8 : 0); UV[i * 2 + 1] = (y - r.cy) / r.h + 0.5;
  }
  let vol = 0; // por si el orden de caras saliera invertido
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    vol += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
  }
  if (vol < 0) for (let t = 0; t < I.length; t += 3) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(Col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); geo.setAttribute('uv1', new THREE.BufferAttribute(UV, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  const bones = bd.map(() => new THREE.Bone());
  bd.forEach((d, i) => { const pp = d.p < 0 ? [0, 0, 0] : bd[d.p].v; bones[i].position.set(d.v[0] - pp[0], d.v[1] - pp[1], d.v[2] - pp[2]); if (d.p >= 0) bones[d.p].add(bones[i]); });
  const sm = new THREE.SkinnedMesh(geo, fm.material); sm.add(bones[0]); sm.updateMatrixWorld(true); sm.bind(new THREE.Skeleton(bones));
  sm.castShadow = sm.receiveShadow = true; sm.frustumCulled = false;
  return { sm, bones, face: fm.face };
}

/* ───── 04 · MOCHI : gatito chonky de una pieza ───── */
function buildMochi() {
  const cream = C('#f8eddc'), pink = C('#ff9fbd');
  const solids = [
    { t: 'box', c: [0, -0.55, -0.02], h: [0.51, 0.46, 0.43], r: 0.4, k: 0, bone: 0, col: cream },
    { t: 'box', c: [0, 0.5, 0], h: [0.85, 0.61, 0.56], r: 0.52, k: 0.13, bone: 1, col: cream }
  ], paints = [], T = [[0, -0.85, -0.35], [0.3, -0.95, -0.55], [0.7, -0.8, -0.55], [0.92, -0.4, -0.4], [0.85, 0.02, -0.2]];
  for (const s of [-1, 1]) {
    solids.push({ t: 'cone', a: [s * 0.5, 0.88, -0.04], b: [s * 0.66, 1.42, -0.04], r1: 0.24, r2: 0.06, sq: 1.9, k: 0.09, bone: s < 0 ? 2 : 3, col: cream });
    solids.push({ t: 'cone', a: [s * 0.36, -0.3, 0.14], b: [s * 0.62, -0.62, 0.26], r1: 0.12, r2: 0.105, k: 0.06, bone: s < 0 ? 4 : 5, col: cream });
    solids.push({ t: 'ell', c: [s * 0.28, -1.0, 0.3], r: [0.2, 0.11, 0.26], k: 0.1, bone: 0, col: cream });
    paints.push({ t: 'ell', c: [s * 0.585, 1.12, 0.03], r: [0.12, 0.22, 0.1], col: pink }, { t: 'ell', c: [s * 0.63, -0.66, 0.33], r: [0.06, 0.05, 0.05], col: pink }, { t: 'ell', c: [s * 0.28, -1.07, 0.4], r: [0.1, 0.04, 0.12], col: pink });
  }
  [6, 7, 8, 8].forEach((bn, i) => solids.push({ t: 'cone', a: T[i], b: T[i + 1], r1: 0.09, r2: i === 3 ? 0.1 : 0.09, k: i ? 0.05 : 0.1, bone: bn, col: cream }));
  solids.push({ t: 'tor', c: [0, -0.16, -0.02], R: 0.47, r: 0.062, zs: 0.86, k: 0.04, bone: 0, col: pink });
  const spec = {
    rect: { w: 1.24, h: 0.76, cx: 0, cy: 0.5 }, screen: { w: 1.1, h: 0.56, r: 0.28 },
    shell: '#ffffff', glass: ['#52224f', '#260d28'], rough: 0.42, metal: 0, emI: 1.6, bump: 1.5,
    mat: { vertexColors: true, clearcoat: 0.5, clearcoatRoughness: 0.2, sheen: 0.6, sheenColor: new THREE.Color(0xffc9d9), envMapIntensity: 0.85 }
  };
  const ch = buildChar({
    solids, paints, mn: [-1.1, -1.2, -0.8], mx: [1.12, 1.55, 0.72],
    bones: [{ p: -1, v: [0, 0, 0] }, { p: 0, v: [0, 0, 0] }, { p: 1, v: [-0.5, 0.88, -0.04] }, { p: 1, v: [0.5, 0.88, -0.04] }, { p: 0, v: [-0.36, -0.3, 0.14] }, { p: 0, v: [0.36, -0.3, 0.14] }, { p: 0, v: T[0] }, { p: 6, v: T[1] }, { p: 7, v: T[2] }]
  }, spec, STYLE_CAT);
  const BN = ch.bones, g = new THREE.Group(); g.add(ch.sm);
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc94d, metalness: 1, roughness: 0.25 });
  const bell = shadowed(new THREE.Mesh(unitSphere, gold)); bell.scale.setScalar(0.07); bell.position.set(0, -0.2, 0.44); g.add(bell);
  const whisk = new THREE.MeshStandardMaterial({ color: 0xfff1e6, emissive: 0xffc9d9, emissiveIntensity: 0.5, roughness: 0.5 });
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) {
    const w = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0025, 0.34, 6), whisk); m.position.y = 0.17; w.add(m);
    w.position.set(s * 0.8, 0.45 + k * 0.07, 0.24); w.rotation.set(0, -s * 0.45, -s * Math.PI / 2 + k * s * 0.2); BN[1].add(w);
  }
  let waveK = 0;
  return {
    name: 'Mochi', group: g, face: ch.face, baseY: 0.2, scale: 0.92, bob: 0.06,
    update(t, face, dt) {
      const P = face.P, lt = Math.abs(P.lt), ex = clamp(P.sparks * 0.7 + P.hearts * 0.8 + P.pop * 0.55, 0, 1.4);
      waveK += ((ex > 0.55 ? 1 : 0) - waveK) * (1 - Math.exp(-dt * 6));
      BN[1].rotation.set(P.bx * 0.5 + Math.sin(t * 1.1) * 0.015, Math.sin(t * 0.6) * 0.04, Math.sin(t * 0.9) * 0.03 + P.bz * 0.55);
      BN[0].scale.y = 1 + Math.sin(t * 1.6) * 0.012;
      [2, 3].forEach((bi, i) => { const s = i ? 1 : -1, flick = Math.pow(Math.max(0, Math.sin(t * (0.9 + i * 0.17) + i * 2)), 24) * 0.25; BN[bi].rotation.z = -s * 0.7 * lt + s * flick; });
      const w = t * (2.2 + ex * 3), amp = 0.22 + ex * 0.15;
      BN[6].rotation.set(0, Math.sin(w) * amp, Math.sin(t * 1.7) * 0.05); BN[7].rotation.y = Math.sin(w - 0.7) * amp * 1.2; BN[8].rotation.y = Math.sin(w - 1.4) * amp * 1.4;
      BN[5].rotation.z = lerp(Math.sin(t * 1.3) * 0.03, 1.85 + Math.sin(t * 10) * 0.3, waveK);
      BN[4].rotation.z = -Math.sin(t * 1.3 + 1) * 0.03;
    }
  };
}

/* ───── 05 · POLAR : pingüino chonky de una pieza (con bufanda incluida) ───── */
function buildPolar() {
  const navy = C('#1d3354'), white = C('#f4f8fc'), orange = C('#ff9a3d'), coral = C('#ff6b6b'), ice = C('#cdeeff');
  const solids = [
    { t: 'box', c: [0, -0.5, 0], h: [0.575, 0.5, 0.475], r: 0.42, k: 0, bone: 0, col: navy },
    { t: 'box', c: [0, 0.44, 0], h: [0.775, 0.55, 0.5], r: 0.44, k: 0.16, bone: 1, col: navy }
  ];
  for (const s of [-1, 1]) {
    solids.push({ t: 'cone', a: [s * 0.5, -0.1, 0], b: [s * 0.86, -0.62, 0], r1: 0.13, r2: 0.06, sq: 2.2, k: 0.05, bone: s < 0 ? 2 : 3, col: navy });
    solids.push({ t: 'ell', c: [s * 0.3, -1.0, 0.3], r: [0.2, 0.065, 0.27], k: 0.06, bone: 0, col: orange });
  }
  solids.push({ t: 'ell', c: [0, 0.03, 0.55], r: [0.1, 0.06, 0.13], k: 0.03, bone: 1, col: orange });
  [-0.17, 0, 0.17].forEach((x) => solids.push({ t: 'cone', a: [x, 0.9, 0], b: [x * 1.5, 1.2, 0], r1: 0.09, r2: 0.05, sq: 1.5, k: 0.04, bone: 1, col: ice }));
  solids.push({ t: 'tor', c: [0, -0.13, 0], R: 0.5, r: 0.08, zs: 0.84, k: 0.04, bone: 0, col: coral });
  solids.push({ t: 'box', c: [-0.26, -0.36, 0.42], h: [0.1, 0.2, 0.04], r: 0.035, k: 0.03, bone: 0, col: coral });
  const spec = {
    rect: { w: 1.2, h: 0.76, cx: 0, cy: 0.44 }, screen: { w: 1.0, h: 0.5, r: 0.25 },
    shell: '#ffffff', glass: ['#7fa8dc', '#4d77b4'], rough: 0.3, metal: 0, emI: 1.0, bump: 1.5,
    mat: { vertexColors: true, clearcoat: 0.85, clearcoatRoughness: 0.1, envMapIntensity: 0.95 }
  };
  const ch = buildChar({
    solids, h: 0.026, mn: [-1.02, -1.2, -0.65], mx: [1.02, 1.4, 0.78],
    bones: [{ p: -1, v: [0, 0, 0] }, { p: 0, v: [0, 0, 0] }, { p: 0, v: [-0.48, -0.12, 0] }, { p: 0, v: [0.48, -0.12, 0] }],
    post(x, y, z, c) { // vientre blanco pintado en la misma piel
      const d = Math.sqrt((x / 0.46) ** 2 + ((y + 0.72) / 0.4) ** 2), keep = 1 - Math.min(1, Math.max(0, (c.r - 0.2) * 5)); // no pintar bufanda ni patas
      const m = (1 - THREE.MathUtils.smoothstep(d, 0.88, 1)) * THREE.MathUtils.smoothstep(z, 0.2, 0.4) * keep;
      if (m > 0) c.lerp(white, m);
    }
  }, spec, STYLE_ICE);
  const BN = ch.bones, g = new THREE.Group(); g.add(ch.sm);
  let waveK = 0;
  return {
    name: 'Polar', group: g, face: ch.face, baseY: 0.22, scale: 1, bob: 0.06,
    update(t, face, dt) {
      const P = face.P, ex = clamp(P.sparks * 0.7 + P.hearts * 0.8 + P.pop * 0.55, 0, 1.4);
      waveK += ((ex > 0.55 ? 1 : 0) - waveK) * (1 - Math.exp(-dt * 6));
      BN[1].rotation.set(P.bx * 0.5 + Math.sin(t * 1.1) * 0.015, Math.sin(t * 0.6) * 0.04, Math.sin(t * 0.9) * 0.03 + P.bz * 0.55);
      BN[0].scale.y = 1 + Math.sin(t * 1.6) * 0.012;
      BN[3].rotation.z = lerp(Math.sin(t * 1.6) * 0.05, 1.9 + Math.sin(t * 10) * 0.3, waveK);
      BN[2].rotation.z = -(Math.sin(t * 1.6 + 1) * 0.05 + Math.sin(t * 12) * 0.22 * ex);
    }
  };
}


const BUILDERS = [buildLumen, buildPixel, buildPrisma, buildMochi, buildPolar];
const DESIGN_NAMES = ["lumen", "pixel", "prisma", "mochi", "polar"];
const FIT = { lumen: 2.3, pixel: 2.3, prisma: 2.15, mochi: 2.8, polar: 2.8 };
const STATE_EXPR = {
  idle: "calm", thinking: "think", searching: "scan", listening: "think", speaking: "happy",
  working: "loading", happy: "happy", error: "angry", sleeping: "sleep",
  calm: "calm", laugh: "laugh", love: "love", wink: "wink", star: "star", wow: "wow",
  curious: "think", sus: "sus", smug: "smug", angry: "angry", sad: "sad", cry: "cry",
  tired: "tired", dizzy: "dizzy", scan: "scan", loading: "loading"
};

class Head {
  constructor(o = {}) {
    this.box = o.box || 130;
    this.dprCap = Math.max(1, o.dprCap || 1);
    this.shape = DESIGN_NAMES.includes(o.shape) ? o.shape : "lumen";
    this.state = o.state || "idle";
    this.speed = o.speed || 1;
    this.t = 0;
    this.tiltX = 0;
    this.tiltZ = 0;
    this.pointer = new THREE.Vector2();
    this.pointerT = new THREE.Vector2();
    this.canvas = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.variant = null;
    this.screenLight = null;
    this.lights = null;
    this._theme = null;
    this._design = null;
    this._px = 0;
    this._ready = false;
  }

  setState(s) {
    this.state = s;
    if (this.variant) this.variant.face.set(STATE_EXPR[s] || "calm");
  }

  setColors() {}

  setOptions(o) {
    if (o.shape && DESIGN_NAMES.includes(o.shape) && o.shape !== this.shape) {
      this.shape = o.shape;
      this._design = null;
    }
    if (o.box) this.box = o.box;
    if (o.dprCap) this.dprCap = Math.max(1, o.dprCap);
    if (typeof o.speed === "number" && o.speed > 0) this.speed = o.speed;
  }

  _setup(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setClearAlpha(0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = parseInt(THREE.REVISION) < 180 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.72;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(31, 1, 0.1, 100);
    this.camera.position.set(0.85, 0.75, 7.6);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    room.dispose();
    pmrem.dispose();

    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(-4.5, 5.5, 4.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { near: 0.5, far: 18, left: -4, right: 4, top: 4, bottom: -4 });
    key.shadow.bias = -0.0004;
    key.shadow.radius = 5;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0xffffff, 2);
    rim.position.set(3.5, 2.5, -4.5);
    this.scene.add(rim);

    const fill = new THREE.PointLight(0xffffff, 3, 10, 2);
    fill.position.set(4, 1.2, 3.5);
    this.scene.add(fill);

    const warm = new THREE.PointLight(0xffffff, 1.2, 8, 2);
    warm.position.set(-4.5, 0.2, 2.5);
    this.scene.add(warm);

    const hemi = new THREE.HemisphereLight(0x72eaff, 0x02090c, 0.1);
    this.scene.add(hemi);

    const screenLight = new THREE.PointLight(0xffffff, 1.2, 3.6, 2);
    screenLight.position.set(0, 0.1, 1.5);
    this.scene.add(screenLight);

    this.lights = { key, rim, fill, warm, hemi };
    this.screenLight = screenLight;

    this._ready = true;
  }

  _applyTheme(i) {
    const T = THEMES[i];
    this._theme = T;
    const L = this.lights;
    L.key.color.setHex(T.key[0]); L.key.intensity = T.key[1];
    L.rim.color.setHex(T.rim[0]); L.rim.intensity = T.rim[1];
    L.fill.color.setHex(T.fill[0]); L.fill.intensity = T.fill[1];
    L.warm.color.setHex(T.warm[0]); L.warm.intensity = T.warm[1];
    this.screenLight.color.setHex(T.screen);
  }

  _build() {
    if (this.variant) {
      this.scene.remove(this.variant.group);
      this.variant = null;
    }
    const i = DESIGN_NAMES.indexOf(this.shape);
    const v = BUILDERS[i]();
    v.group.visible = true;
    v.face.set(STATE_EXPR[this.state] || "calm");
    v.group.position.y = v.baseY;
    v.group.scale.setScalar(v.scale);
    v.group.updateMatrixWorld(true);
    this.scene.add(v.group);
    this.variant = v;
    this._design = this.shape;
    this._applyTheme(i);

    const box = new THREE.Box3().setFromObject(v.group);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 2;
    const fit = FIT[this.shape] || maxDim;
    const dist = (fit / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)))) * 1.08;
    this.camera.position.set(center.x + dist * 0.1, center.y + dist * 0.06, center.z + dist);
    this.camera.near = Math.max(0.1, dist / 100);
    this.camera.far = dist * 10;
    this.camera.lookAt(center);
    this.camera.updateProjectionMatrix();

    this.screenLight.position.set(center.x, v.group.position.y - 0.95, 1.2);
  }

  update(dt) {
    if (!this._ready) return;
    if (this._design !== this.shape) this._build();
    const t = this.t += dt * this.speed;
    const v = this.variant;
    if (!v) return;

    const P = v.face.P;
    const k = 1 - Math.exp(-dt * 5);
    this.tiltX += (P.bx - this.tiltX) * k;
    this.tiltZ += (P.bz - this.tiltZ) * k;
    this.pointer.lerp(this.pointerT, 1 - Math.exp(-dt * 4));

    v.group.position.y = v.baseY + Math.sin(t * 0.72) * v.bob;
    v.group.rotation.set(
      Math.cos(t * 0.45) * 0.025 - this.pointer.y * 0.07 + this.tiltX,
      Math.sin(t * 0.32) * 0.06 + this.pointer.x * 0.16,
      this.tiltZ + Math.sin(t * 0.5) * 0.012
    );
    v.group.scale.setScalar(v.scale);
    v.update(t, v.face, dt);
    v.face.step(dt, t, this.pointer);
    v.face.draw(t);
    v.face.tex.needsUpdate = true;

    this.screenLight.intensity = 1.4 + Math.sin(t * 2.2) * 0.15;
    this.screenLight.position.y = v.group.position.y - 0.95;
  }

  draw(canvas) {
    if (!canvas) return;
    if (!this._ready) this._setup(canvas);
    if (this._design !== this.shape) this._build();
    const dpr = Math.min(this.dprCap, window.devicePixelRatio || 1);
    const px = Math.max(1, Math.round(this.box * dpr));
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
    if (this._px !== px) {
      this._px = px;
      this.renderer.setSize(px, px, false);
      this.camera.aspect = 1;
      this.camera.updateProjectionMatrix();
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (!this.renderer) return;
    if (this.variant) this.scene.remove(this.variant.group);
    this.variant = null;
    this.renderer.dispose();
    if (this.renderer.forceContextLoss) this.renderer.forceContextLoss();
    this.renderer = null;
    this._ready = false;
  }
}

export { Head, DESIGN_NAMES as shapes };
