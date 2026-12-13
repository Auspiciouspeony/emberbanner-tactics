// All art is drawn in code: terrain tiles and chibi unit figures whose
// silhouette + weapon + colour say the class at a glance, even shrunk.
import { CLASSES } from './config.js';

const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; };

export function drawTerrain(ctx, ch, px, py, s, x, y, t) {
  const r = hash(x, y);
  // base ashfield checker with warm variation
  const base = (x + y) % 2 ? '#574c3e' : '#605343';
  ctx.fillStyle = ch === '~' ? '#3a1c10' : base;
  ctx.fillRect(px, py, s, s);
  ctx.fillStyle = `rgba(255,214,165,${0.03 + r * 0.05})`;
  ctx.fillRect(px + r * s * 0.6, py + ((r * 7) % 1) * s * 0.7, s * 0.3, 3);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
  if (ch === '.') { // ash speckles + a crack, deterministic per tile
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let i = 0; i < 4; i++) {
      const sx = px + ((r * (i + 3) * 37) % 1) * (s - 10) + 5;
      const sy = py + ((r * (i + 5) * 53) % 1) * (s - 10) + 5;
      ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, 7); ctx.fill();
    }
    if (r > 0.72) {
      ctx.strokeStyle = 'rgba(255,120,40,0.35)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(px + s * 0.2, py + s * 0.8);
      ctx.lineTo(px + s * 0.45, py + s * 0.55); ctx.lineTo(px + s * 0.7, py + s * 0.66); ctx.stroke();
    }
  }

  if (ch === 'f') { // emberwood: layered pines with ember tips
    for (const [ox, oy, sc] of [[0.3, 0.62, 1], [0.68, 0.5, 0.8], [0.5, 0.78, 0.66]]) {
      const cx = px + s * ox, cy = py + s * oy, h = s * 0.52 * sc;
      ctx.fillStyle = '#5b3a29'; ctx.fillRect(cx - 2, cy - 4, 4, 8);
      for (let i = 0; i < 3; i++) {
        const w = s * 0.34 * sc * (1 - i * 0.24), yy = cy - 4 - i * h * 0.3;
        ctx.fillStyle = ['#2d5a3d', '#35704a', '#3f8557'][i];
        ctx.beginPath(); ctx.moveTo(cx - w / 2, yy); ctx.lineTo(cx + w / 2, yy); ctx.lineTo(cx, yy - h * 0.42); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ffb703';
      ctx.beginPath(); ctx.arc(cx, cy - 4 - h * 0.92, 2.2, 0, 7); ctx.fill();
    }
  } else if (ch === '^') { // cinder hill
    ctx.fillStyle = '#6b5b45';
    ctx.beginPath(); ctx.moveTo(px + 6, py + s - 10); ctx.lineTo(px + s / 2, py + 10); ctx.lineTo(px + s - 6, py + s - 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#857052';
    ctx.beginPath(); ctx.moveTo(px + s / 2, py + 10); ctx.lineTo(px + s - 6, py + s - 10); ctx.lineTo(px + s / 2, py + s - 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8dcc3';
    ctx.beginPath(); ctx.moveTo(px + s / 2 - 8, py + 24); ctx.lineTo(px + s / 2, py + 10); ctx.lineTo(px + s / 2 + 8, py + 24); ctx.lineTo(px + s / 2, py + 30); ctx.closePath(); ctx.fill();
  } else if (ch === '~') { // lava channel, animated
    const g = ctx.createLinearGradient(px, py, px, py + s);
    g.addColorStop(0, '#ff7b00'); g.addColorStop(0.55, '#e85d04'); g.addColorStop(1, '#9d0208');
    ctx.fillStyle = g; ctx.fillRect(px + 2, py + 2, s - 4, s - 4);
    ctx.fillStyle = 'rgba(255,214,90,0.85)';
    for (let i = 0; i < 3; i++) {
      const bx = px + s * (0.22 + 0.28 * i) + Math.sin(t / 480 + x * 2 + i * 2.1) * 3;
      const by = py + s * (0.3 + 0.22 * ((i + y) % 3));
      ctx.beginPath(); ctx.ellipse(bx, by, 7, 3, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(40,16,8,0.55)';
    ctx.beginPath(); ctx.ellipse(px + s * (0.3 + r * 0.4), py + s * 0.62, 10, 4, 0.4, 0, 7); ctx.fill();
  } else if (ch === '#') { // basalt wall block
    ctx.fillStyle = '#33302e'; ctx.fillRect(px + 3, py + 8, s - 6, s - 11);
    ctx.fillStyle = '#4a4642'; ctx.fillRect(px + 3, py + 8, s - 6, 12);
    ctx.fillStyle = '#5c5751'; ctx.fillRect(px + 3, py + 8, s - 6, 4);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.moveTo(px + s / 2, py + 20); ctx.lineTo(px + s / 2, py + s - 3);
    ctx.moveTo(px + 3, py + s * 0.58); ctx.lineTo(px + s - 3, py + s * 0.58); ctx.stroke();
    ctx.fillStyle = 'rgba(255,140,60,0.5)';
    ctx.fillRect(px + 8 + r * 30, py + s - 12, 5, 2);
  } else if (ch === 'v') { // ember vent
    ctx.fillStyle = '#2e2118';
    ctx.beginPath(); ctx.ellipse(px + s / 2, py + s / 2 + 6, s * 0.34, s * 0.22, 0, 0, 7); ctx.fill();
    const pulse = 0.7 + Math.sin(t / 300 + x + y) * 0.3;
    const g = ctx.createRadialGradient(px + s / 2, py + s / 2 + 6, 2, px + s / 2, py + s / 2 + 6, s * 0.34);
    g.addColorStop(0, `rgba(255,209,102,${pulse})`); g.addColorStop(0.5, 'rgba(244,96,30,0.9)'); g.addColorStop(1, 'rgba(120,20,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(px + s / 2, py + s / 2 + 6, s * 0.34, s * 0.22, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 3; i++) {
      const fy = py + s * 0.55 - ((t / 22 + i * 17 + x * 9) % 26);
      ctx.globalAlpha = 0.85 - ((t / 22 + i * 17) % 26) / 34;
      ctx.beginPath(); ctx.arc(px + s / 2 + Math.sin(i * 2.4 + t / 260) * 8, fy, 2, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (ch === 's') { // lantern shrine
    ctx.fillStyle = '#6d5c43'; ctx.fillRect(px + s * 0.2, py + s - 14, s * 0.6, 7);
    ctx.fillRect(px + s * 0.3, py + s - 20, s * 0.4, 6);
    ctx.fillStyle = '#4a3a28'; ctx.fillRect(px + s / 2 - 2, py + 20, 4, s - 40);
    const glow = ctx.createRadialGradient(px + s / 2, py + 18, 2, px + s / 2, py + 18, 26);
    glow.addColorStop(0, 'rgba(255,224,150,0.95)'); glow.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px + s / 2, py + 18, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9b0'; ctx.fillRect(px + s / 2 - 6, py + 11, 12, 14);
    ctx.strokeStyle = '#8a6d3b'; ctx.strokeRect(px + s / 2 - 6, py + 11, 12, 14);
    ctx.fillStyle = '#a4133c';
    ctx.beginPath(); ctx.moveTo(px + s / 2 - 10, py + 11); ctx.lineTo(px + s / 2 + 10, py + 11); ctx.lineTo(px + s / 2, py + 3); ctx.closePath(); ctx.fill();
  } else if (ch === 'g') { // banner gate
    ctx.fillStyle = 'rgba(255,183,3,0.18)'; ctx.fillRect(px + 3, py + 3, s - 6, s - 6);
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2; ctx.strokeRect(px + 4, py + 4, s - 8, s - 8);
    ctx.fillStyle = '#5b3a29'; ctx.fillRect(px + s / 2 - 2, py + 6, 4, s - 14);
    const wave = Math.sin(t / 240) * 3;
    ctx.fillStyle = '#c1121f';
    ctx.beginPath(); ctx.moveTo(px + s / 2 + 2, py + 8);
    ctx.quadraticCurveTo(px + s / 2 + 16, py + 10 + wave, px + s / 2 + 24, py + 16 + wave);
    ctx.quadraticCurveTo(px + s / 2 + 14, py + 20, px + s / 2 + 2, py + 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('✦', px + s / 2 + 12, py + 20 + wave * 0.5);
  }
}

function weapon(ctx, cls, cx, cy, s, trim, flip) {
  const d = flip ? -1 : 1;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(d, 1);
  ctx.lineCap = 'round';
  if (cls === 'knight' || cls === 'brute' || cls === 'warlord') {
    // sword up-right + shield left
    ctx.strokeStyle = '#d9dee6'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(s * 0.2, -s * 0.05); ctx.lineTo(s * 0.42, -s * 0.44); ctx.stroke();
    ctx.strokeStyle = trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(s * 0.13, -s * 0.13); ctx.lineTo(s * 0.28, -s * 0.02); ctx.stroke();
    ctx.fillStyle = cls === 'knight' ? '#2f5d8a' : '#571c1c';
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, -s * 0.18); ctx.lineTo(-s * 0.12, -s * 0.18); ctx.lineTo(-s * 0.12, s * 0.1);
    ctx.quadraticCurveTo(-s * 0.23, s * 0.3, -s * 0.34, s * 0.1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = trim; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = trim; ctx.beginPath(); ctx.arc(-s * 0.23, -s * 0.02, 3.4, 0, 7); ctx.fill();
  } else if (cls === 'lancer') {
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.3); ctx.lineTo(s * 0.4, -s * 0.5); ctx.stroke();
    ctx.fillStyle = '#d9dee6';
    ctx.beginPath(); ctx.moveTo(s * 0.4, -s * 0.5); ctx.lineTo(s * 0.3, -s * 0.36); ctx.lineTo(s * 0.46, -s * 0.34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a9d8f';
    ctx.beginPath(); ctx.moveTo(s * 0.34, -s * 0.42); ctx.lineTo(s * 0.12, -s * 0.34); ctx.lineTo(s * 0.3, -s * 0.26); ctx.closePath(); ctx.fill();
  } else if (cls === 'rogue' || cls === 'wraith') {
    ctx.strokeStyle = '#e6e6fa'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(s * 0.18, s * 0.08); ctx.lineTo(s * 0.4, -s * 0.1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.18, s * 0.12); ctx.lineTo(-s * 0.38, -s * 0.04); ctx.stroke();
  } else if (cls === 'archer' || cls === 'slinger') {
    ctx.strokeStyle = '#7f4f24'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(s * 0.16, -s * 0.12, s * 0.3, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,220,0.9)'; ctx.lineWidth = 1.4;
    const bx = s * 0.16 + Math.cos(1.25) * s * 0.3, by = Math.sin(1.25) * s * 0.3;
    ctx.beginPath(); ctx.moveTo(bx, -s * 0.12 - by); ctx.lineTo(bx, -s * 0.12 + by); ctx.stroke();
    ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx - s * 0.2, -s * 0.12); ctx.lineTo(bx + s * 0.16, -s * 0.12); ctx.stroke();
  } else if (cls === 'mage' || cls === 'hexer') {
    ctx.strokeStyle = '#6f4518'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(s * 0.26, s * 0.32); ctx.lineTo(s * 0.34, -s * 0.4); ctx.stroke();
    const g = ctx.createRadialGradient(s * 0.35, -s * 0.46, 1, s * 0.35, -s * 0.46, 11);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.45, cls === 'mage' ? '#ff8500' : '#c77dff'); g.addColorStop(1, 'rgba(255,100,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s * 0.35, -s * 0.46, 11, 0, 7); ctx.fill();
    ctx.fillStyle = cls === 'mage' ? '#ffb703' : '#e0aaff';
    ctx.beginPath(); ctx.arc(s * 0.35, -s * 0.46, 4.4, 0, 7); ctx.fill();
  } else if (cls === 'cleric') {
    ctx.strokeStyle = '#a98467'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(s * 0.26, s * 0.32); ctx.lineTo(s * 0.32, -s * 0.38); ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(s * 0.32, -s * 0.52); ctx.lineTo(s * 0.32, -s * 0.34);
    ctx.moveTo(s * 0.23, -s * 0.45); ctx.lineTo(s * 0.41, -s * 0.45); ctx.stroke();
  }
  ctx.restore();
}

// Draw a unit centred at (cx, cy) with tile size s. opts: acted, selected, flip, bob
export function drawUnit(ctx, unit, cx, cy, s, t, opts = {}) {
  const c = CLASSES[unit.cls];
  const enemy = unit.side === 'enemy';
  const bob = opts.still ? 0 : Math.sin(t / 420 + unit.id * 1.7) * 1.6;
  const scale = c.boss ? 1.3 : 1.12;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(scale, scale);
  if (opts.acted) ctx.globalAlpha = 0.55;
  // shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.36 - bob, s * 0.3, s * 0.1, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = enemy ? 'rgba(239,71,111,0.85)' : 'rgba(76,201,240,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, s * 0.36 - bob, s * 0.32, s * 0.11, 0, 0, 7); ctx.stroke();
  // cloak body
  const body = ctx.createLinearGradient(0, -s * 0.3, 0, s * 0.38);
  body.addColorStop(0, c.color); body.addColorStop(1, shade(c.color, -38));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-s * 0.17, -s * 0.24);
  ctx.quadraticCurveTo(0, -s * 0.33, s * 0.17, -s * 0.24);
  ctx.lineTo(s * 0.26, s * 0.34);
  ctx.quadraticCurveTo(0, s * 0.42, -s * 0.26, s * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  // sash / trim
  ctx.strokeStyle = c.trim; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-s * 0.15, -s * 0.08); ctx.lineTo(s * 0.16, s * 0.16); ctx.stroke();
  ctx.fillStyle = c.trim; ctx.fillRect(-s * 0.2, s * 0.2, s * 0.4, 3.4);
  // head
  const hy = -s * 0.38;
  ctx.fillStyle = enemy ? '#c9a189' : '#f2c79b';
  ctx.beginPath(); ctx.arc(0, hy, s * 0.155, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.2; ctx.stroke();
  // eyes
  ctx.fillStyle = enemy ? '#ff2e4d' : '#26221f';
  ctx.beginPath(); ctx.arc(-s * 0.055, hy, 1.9, 0, 7); ctx.arc(s * 0.055, hy, 1.9, 0, 7); ctx.fill();
  // headgear by class — the silhouette cue
  ctx.fillStyle = shade(c.color, -18);
  if (unit.cls === 'knight' || unit.cls === 'brute' || unit.cls === 'warlord') {
    ctx.beginPath(); ctx.arc(0, hy - 1, s * 0.17, Math.PI, 0); ctx.fill();
    ctx.fillRect(-s * 0.17, hy - 3, s * 0.34, 4);
    ctx.fillStyle = c.trim;
    ctx.beginPath(); ctx.moveTo(-2.5, hy - s * 0.17); ctx.quadraticCurveTo(s * 0.16, hy - s * 0.3, s * 0.2, hy - s * 0.12);
    ctx.quadraticCurveTo(s * 0.06, hy - s * 0.16, 2.5, hy - s * 0.15); ctx.closePath(); ctx.fill();
    if (enemy) { // horns
      ctx.strokeStyle = '#e8dcc3'; ctx.lineWidth = 3.4;
      for (const d of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(d * s * 0.14, hy - s * 0.1);
        ctx.quadraticCurveTo(d * s * 0.3, hy - s * 0.2, d * s * 0.27, hy - s * 0.34); ctx.stroke();
      }
    }
  } else if (unit.cls === 'mage' || unit.cls === 'hexer') {
    ctx.beginPath(); ctx.moveTo(-s * 0.24, hy - s * 0.06); ctx.lineTo(s * 0.24, hy - s * 0.06);
    ctx.quadraticCurveTo(s * 0.05, hy - s * 0.34, -s * 0.1, hy - s * 0.52);
    ctx.quadraticCurveTo(-s * 0.02, hy - s * 0.3, -s * 0.24, hy - s * 0.06); ctx.fill();
    ctx.fillStyle = c.trim; ctx.fillRect(-s * 0.24, hy - s * 0.1, s * 0.48, 4);
  } else if (unit.cls === 'rogue' || unit.cls === 'wraith' || unit.cls === 'archer' || unit.cls === 'slinger') {
    ctx.strokeStyle = shade(c.color, -18); ctx.lineWidth = s * 0.1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, hy, s * 0.17, Math.PI * 0.92, Math.PI * 2.08); ctx.stroke();
    ctx.fillStyle = shade(c.color, -18);
    ctx.beginPath(); ctx.moveTo(-s * 0.2, hy + s * 0.02); ctx.lineTo(-s * 0.1, hy + s * 0.2); ctx.lineTo(-s * 0.24, hy + s * 0.22); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * 0.2, hy + s * 0.02); ctx.lineTo(s * 0.1, hy + s * 0.2); ctx.lineTo(s * 0.24, hy + s * 0.22); ctx.closePath(); ctx.fill();
    if (unit.cls === 'archer') { ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(s * 0.13, hy - s * 0.2, 3, 0, 7); ctx.fill(); }
  } else if (unit.cls === 'cleric') {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, hy - s * 0.24, s * 0.14, s * 0.045, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath(); ctx.arc(0, hy - s * 0.05, s * 0.16, Math.PI, 0); ctx.fill();
  } else if (unit.cls === 'lancer') {
    ctx.beginPath(); ctx.arc(0, hy - 1, s * 0.165, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#2a9d8f';
    ctx.beginPath(); ctx.moveTo(0, hy - s * 0.16); ctx.quadraticCurveTo(-s * 0.26, hy - s * 0.24, -s * 0.3, hy - s * 0.02);
    ctx.quadraticCurveTo(-s * 0.12, hy - s * 0.1, 0, hy - s * 0.08); ctx.closePath(); ctx.fill();
  }
  weapon(ctx, unit.cls, 0, 0, s, c.trim, enemy);
  ctx.restore();

  // HP bar + class glyph badge (not dimmed by acted)
  const bw = s * 0.72, bx = cx - bw / 2, by = cy + s * 0.42;
  ctx.fillStyle = 'rgba(10,8,6,0.72)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 8);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#7bd88f' : frac > 0.25 ? '#ffd166' : '#ef476f';
  ctx.fillRect(bx, by, bw * frac, 6);
  ctx.fillStyle = enemy ? '#7f1d2d' : '#16425f';
  ctx.beginPath(); ctx.arc(cx - s * 0.36, cy - s * 0.42, 9.5, 0, 7); ctx.fill();
  ctx.strokeStyle = c.trim; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#fff8e7'; ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(c.glyph, cx - s * 0.36, cy - s * 0.41);
  if (unit.guard) {
    ctx.font = '13px Georgia'; ctx.fillText('🛡', cx + s * 0.37, cy - s * 0.42);
  }
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}
