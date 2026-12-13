// Canvas rendering: board, highlights, HUD, forecast, title/campaign, overlays.
// The cover screenshot must read instantly: grid, blue moves, red targets,
// a damage forecast, turn banner, objective — all on one screen.
import { W, H, CLASSES, TERRAIN } from './config.js';
import { MAPS } from './maps.js';
import { drawTerrain, drawUnit, shade } from './art.js';
import { alive } from './engine.js';

export const TILE = 62, OX = 28, OY = 94;
export const tilePx = (x, y) => ({ px: OX + x * TILE, py: OY + y * TILE });

const INK = '#f5ead6', DIM = '#c9b896', PANEL = 'rgba(26,20,16,0.92)', GOLD = '#ffb703';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,183,3,0.35)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function text(ctx, s, x, y, size = 15, color = INK, align = 'left', bold = false, font = 'Georgia') {
  ctx.fillStyle = color; ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size = 14, color = DIM, lh = 19) {
  ctx.font = `${size}px Georgia`; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) { ctx.fillText(line, x, yy); yy += lh; line = w; }
    else line = line ? line + ' ' + w : w;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lh;
}
export function button(state, ctx, x, y, w, h, id, label, opts = {}) {
  state.buttons.push({ x, y, w, h, id, disabled: !!opts.disabled });
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.fillStyle = opts.disabled ? 'rgba(80,70,58,0.55)' : opts.primary ? (hover ? '#e85d04' : '#c1440e') : hover ? 'rgba(255,183,3,0.28)' : 'rgba(255,240,210,0.10)';
  ctx.strokeStyle = opts.primary ? GOLD : 'rgba(255,214,165,0.45)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill(); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 16, opts.disabled ? '#8d7f68' : '#fff8e7', 'center', true);
}

function backdrop(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, 800);
  g.addColorStop(0, '#241a20'); g.addColorStop(0.55, '#33241e'); g.addColorStop(1, '#1d1410');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 800);
  // distant ember isles + drifting embers
  ctx.fillStyle = 'rgba(20,12,10,0.55)';
  for (const [x, y, w] of [[60, 60, 260], [900, 40, 340], [480, 26, 200]]) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w * 0.62, y + 44); ctx.lineTo(x + w * 0.3, y + 44); ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 46; i++) {
    const x = (i * 173 + t / 28 * (1 + (i % 5) * 0.22)) % 1280;
    const y = 800 - ((i * 97 + t / 16 * (1 + (i % 3) * 0.3)) % 820);
    ctx.fillStyle = `rgba(255,${150 + (i % 4) * 22},60,${0.25 + (i % 3) * 0.18})`;
    ctx.beginPath(); ctx.arc(x, y, 1.4 + (i % 3) * 0.7, 0, 7); ctx.fill();
  }
}

export function draw(state, ctx, t) {
  state.buttons = [];
  backdrop(ctx, t);
  if (state.screen === 'title') drawTitle(state, ctx, t);
  else drawBattle(state, ctx, t);
  if (state.help) drawHelp(state, ctx);
}

function drawTitle(state, ctx, t) {
  text(ctx, '✦  E M B E R B A N N E R  ✦', 640, 66, 54, GOLD, 'center', true);
  text(ctx, 'Turn-based tactics on the burning isles — position, flank, forecast, strike.', 640, 108, 19, INK, 'center');
  text(ctx, 'Six banner heroes. Five maps. Terrain that changes the plan.', 640, 134, 16, DIM, 'center');

  // campaign cards
  MAPS.forEach((m, i) => {
    const x = 70 + i * 232, y = 168, w = 216, h = 252;
    const unlocked = i <= state.progress.unlocked;
    const stars = state.progress.stars[i] || 0;
    panel(ctx, x, y, w, h, 14);
    // mini map preview from the real terrain rows
    const mw = w - 24, mh = 118, tw = mw / W, th = mh / H;
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
      const ch = m.rows[yy][xx];
      ctx.fillStyle = { '.': '#52483c', f: '#2d5a3d', '^': '#857052', '~': '#e85d04', '#': '#33302e', v: '#b33a12', s: '#e0a458', g: '#ffb703' }[ch];
      ctx.fillRect(x + 12 + xx * tw, y + 14 + yy * th, tw - 0.6, th - 0.6);
    }
    for (const [, ux, uy] of m.player) { ctx.fillStyle = '#4cc9f0'; ctx.beginPath(); ctx.arc(x + 12 + (ux + 0.5) * tw, y + 14 + (uy + 0.5) * th, 3.4, 0, 7); ctx.fill(); }
    for (const [, ux, uy] of m.enemy) { ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.arc(x + 12 + (ux + 0.5) * tw, y + 14 + (uy + 0.5) * th, 3.4, 0, 7); ctx.fill(); }
    if (!unlocked) { ctx.fillStyle = 'rgba(12,8,6,0.62)'; ctx.fillRect(x + 4, y + 4, w - 8, h - 8); }
    text(ctx, m.name, x + w / 2, y + 152, 16.5, unlocked ? INK : DIM, 'center', true);
    const obj = m.objective === 'rout' ? 'Rout the ash host' : m.objective === 'seize' ? 'Seize the Banner Gate' : 'Defeat the Warlord';
    text(ctx, obj, x + w / 2, y + 176, 14, GOLD, 'center');
    text(ctx, '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars), x + w / 2, y + 202, 20, stars ? GOLD : DIM, 'center');
    if (unlocked) button(state, ctx, x + 28, y + h - 42, w - 56, 34, 'map:' + i, stars ? 'Replay map' : '▶  Battle', { primary: i === state.progress.unlocked });
    else text(ctx, '🔒 locked', x + w / 2, y + h - 25, 15, DIM, 'center');
  });

  // roster strip
  panel(ctx, 70, 444, 1140, 174, 14);
  text(ctx, 'THE BANNER', 96, 470, 17, GOLD, 'left', true);
  const roster = ['knight', 'lancer', 'rogue', 'archer', 'mage', 'cleric'];
  roster.forEach((cls, i) => {
    const cx = 168 + i * 188, cy = 528;
    const fake = { id: i + 1, cls, side: 'player', hp: CLASSES[cls].hp, maxHp: CLASSES[cls].hp, guard: 0 };
    drawUnit(ctx, fake, cx, cy, 74, t, {});
    text(ctx, CLASSES[cls].name, cx, cy + 52, 15.5, INK, 'center', true);
    const c = CLASSES[cls];
    text(ctx, `MOV ${c.mov} · RNG ${c.minR}-${c.maxR}`, cx, cy + 71, 12.5, DIM, 'center');
  });
  panel(ctx, 70, 628, 1140, 132, 14);
  text(ctx, 'HOW TO PLAY', 96, 652, 16, GOLD, 'left', true);
  wrap(ctx, 'Click a hero → blue tiles are movement, red rings are targets. Click a foe to see the damage forecast (Hit / Crit / counter) before you commit — click again to strike. Woods give cover, hills extend bow & spell range, vents burn, shrines heal. Flank a foe between two heroes for +15 Hit and +10 Crit. Each hero has an ability on cooldown (Q).', 96, 680, 1088, 15.5, INK, 22);
  text(ctx, 'Mouse + keyboard: arrows/WASD cursor · Enter select · Tab next hero · Q ability · E end turn · H help · M mute', 640, 736, 14.5, DIM, 'center');
  const totalStars = state.progress.stars.reduce((a, b) => a + b, 0);
  if (totalStars) text(ctx, `Campaign stars: ${totalStars} / 15`, 640, 786, 15, GOLD, 'center', true);
}

function drawBattle(state, ctx, t) {
  const b = state.battle;
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);

  // header
  panel(ctx, 20, 12, 1240, 68, 12);
  text(ctx, '✦ EMBERBANNER', 40, 36, 21, GOLD, 'left', true);
  text(ctx, b.map.name, 40, 62, 15, INK, 'left', true);
  const obj = b.map.objective === 'rout' ? 'Objective: rout the ash host' : b.map.objective === 'seize' ? 'Objective: seize the Banner Gate ✦' : 'Objective: defeat the Ash Warlord ★';
  text(ctx, obj, 420, 36, 17, INK, 'left', true);
  text(ctx, b.map.brief, 420, 62, 13.5, DIM, 'left');
  const phaseCol = b.phase === 'player' ? '#4cc9f0' : '#ef476f';
  ctx.fillStyle = phaseCol; ctx.beginPath(); ctx.roundRect(1010, 22, 228, 48, 10); ctx.fill();
  text(ctx, b.over ? (b.over === 'victory' ? 'VICTORY' : 'DEFEAT') : (b.phase === 'player' ? '⚑ YOUR PHASE' : '☠ ENEMY PHASE'), 1124, 40, 19, '#1c1210', 'center', true);
  text(ctx, `Turn ${b.turn} · par ${b.map.par} · foes ${alive(b, 'enemy').length}`, 1124, 62, 13, '#1c1210', 'center', true);

  // board frame
  ctx.fillStyle = '#171008'; ctx.beginPath(); ctx.roundRect(OX - 8, OY - 8, W * TILE + 16, H * TILE + 16, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,183,3,0.4)'; ctx.stroke();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const { px, py } = tilePx(x, y);
    drawTerrain(ctx, b.map.rows[y][x], px, py, TILE, x, y, t);
  }

  // threat overlay (T): every tile any foe could strike next phase
  if (state.showThreat) {
    ctx.fillStyle = 'rgba(239,71,111,0.20)';
    for (const k of state.threatTiles) {
      const [x, y] = k.split(',').map(Number);
      const { px, py } = tilePx(x, y);
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
  }
  // movement range
  if (state.reach && state.mode === 'selected') {
    for (const tile of state.reach.values()) {
      const { px, py } = tilePx(tile.x, tile.y);
      ctx.fillStyle = 'rgba(76,201,240,0.34)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,230,255,0.65)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
    // path preview to hover
    const hov = state.reach.get(state.hover.x + ',' + state.hover.y);
    if (hov && hov.path.length > 1) {
      ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 4; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
      ctx.beginPath();
      hov.path.forEach((p, i) => {
        const { px, py } = tilePx(p.x, p.y);
        if (i === 0) ctx.moveTo(px + TILE / 2, py + TILE / 2); else ctx.lineTo(px + TILE / 2, py + TILE / 2);
      });
      ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // ability aim tiles + area
  if (state.mode === 'ability' && state.aimTiles) {
    for (const tile of state.aimTiles) {
      const { px, py } = tilePx(tile.x, tile.y);
      ctx.fillStyle = 'rgba(255,133,0,0.30)'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,183,3,0.8)'; ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
    if (state.aimArea) for (const p of state.aimArea) {
      const { px, py } = tilePx(p.x, p.y);
      ctx.fillStyle = 'rgba(255,60,30,0.5)'; ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
    }
  }
  // attackable targets
  if (state.targets && (state.mode === 'selected' || state.mode === 'moved')) {
    for (const foe of state.targets) {
      const { px, py } = tilePx(foe.x, foe.y);
      const pulse = 2 + Math.sin(t / 180) * 1.2;
      ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(px + 3 - pulse / 2, py + 3 - pulse / 2, TILE - 6 + pulse, TILE - 6 + pulse, 8); ctx.stroke();
      text(ctx, '⚔', px + TILE - 11, py + 12, 15, '#ffd6e0', 'center', true);
    }
  }
  // hover / cursor
  {
    const { px, py } = tilePx(state.cursor.x, state.cursor.y);
    ctx.strokeStyle = 'rgba(255,248,231,0.9)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3, 7); ctx.stroke();
  }
  if (state.selected) {
    const u = state.selected;
    const { px, py } = tilePx(u.x, u.y);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4;
    const c = 13;
    for (const [cx, cy, dx, dy] of [[px + 2, py + 2, 1, 1], [px + TILE - 2, py + 2, -1, 1], [px + 2, py + TILE - 2, 1, -1], [px + TILE - 2, py + TILE - 2, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c); ctx.stroke();
    }
  }

  // units (sorted by row for overlap)
  const units = b.units.filter(u => u.hp > 0).sort((a, z) => (a.ry ?? a.y) - (z.ry ?? z.y));
  for (const u of units) {
    const cx = OX + (u.rx ?? u.x) * TILE + TILE / 2;
    const cy = OY + (u.ry ?? u.y) * TILE + TILE / 2 + 2;
    drawUnit(ctx, u, cx, cy, TILE, t, { acted: u.side === 'player' && u.acted && b.phase === 'player' });
    if (u.side === 'player' && !u.acted && b.phase === 'player' && !b.over) {
      ctx.fillStyle = '#ffd166';
      const bounce = Math.sin(t / 220 + u.id) * 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy - TILE * 0.66 + bounce); ctx.lineTo(cx + 6, cy - TILE * 0.66 + bounce); ctx.lineTo(cx, cy - TILE * 0.54 + bounce);
      ctx.closePath(); ctx.fill();
    }
  }

  // particles + floaters + projectiles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const pr of state.projectiles) {
    ctx.strokeStyle = pr.color; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(pr.x - pr.vx * 0.045, pr.y - pr.vy * 0.045); ctx.lineTo(pr.x, pr.y); ctx.stroke();
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(pr.x, pr.y, 3.4, 0, 7); ctx.fill();
  }
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    text(ctx, f.s, f.x, f.y, f.size || 21, f.color, 'center', true);
  }
  ctx.globalAlpha = 1;

  drawSidePanel(state, ctx, t);
  drawBottom(state, ctx, t);

  // phase banner
  if (state.banner && t < state.banner.until) {
    const remain = (state.banner.until - t) / 1000;
    ctx.globalAlpha = Math.min(1, remain * 2.4);
    ctx.fillStyle = 'rgba(16,10,8,0.78)'; ctx.fillRect(20, 100, 752, 54);
    ctx.fillStyle = state.banner.color; ctx.fillRect(20, 100, 752, 3); ctx.fillRect(20, 151, 752, 3);
    text(ctx, state.banner.s, 396, 128, 34, state.banner.color, 'center', true);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  if (b.over) drawEnd(state, ctx, t);
}

function drawSidePanel(state, ctx, t) {
  const b = state.battle;
  const x = 792, w = 468;
  panel(ctx, x, OY - 8, w, H * TILE + 16, 12);
  const sel = state.selected || state.inspect;
  let y = OY + 16;
  if (sel && sel.hp > 0) {
    const c = CLASSES[sel.cls];
    drawUnit(ctx, sel, x + 58, y + 56, 72, t, { still: true });
    text(ctx, sel.name, x + 118, y + 12, 23, INK, 'left', true);
    text(ctx, `${c.name}${sel.level ? ' · Lv' + (sel.level + 1) : ''} · ${sel.side === 'player' ? 'Banner' : 'Ash host'}`, x + 118, y + 38, 15, sel.side === 'player' ? '#4cc9f0' : '#ef476f', 'left', true);
    // hp bar
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x + 118, y + 52, 300, 16);
    const frac = sel.hp / sel.maxHp;
    ctx.fillStyle = frac > 0.5 ? '#7bd88f' : frac > 0.25 ? '#ffd166' : '#ef476f';
    ctx.fillRect(x + 119, y + 53, 298 * frac, 14);
    text(ctx, `HP ${sel.hp} / ${sel.maxHp}`, x + 268, y + 61, 14, '#14100c', 'center', true);
    const stats = [['ATK', sel.atk], ['DEF', sel.def], ['MOV', c.mov], ['RNG', `${c.minR}-${c.maxR}`], ['SKL', c.skl], ['SPD', c.spd]];
    stats.forEach(([k, v], i) => {
      const sx = x + 118 + (i % 3) * 104, sy = y + 92 + Math.floor(i / 3) * 26;
      text(ctx, k, sx, sy, 13, DIM, 'left', true);
      text(ctx, String(v), sx + 44, sy, 16, INK, 'left', true);
    });
    y += 158;
    // ability card
    ctx.fillStyle = 'rgba(255,183,3,0.10)'; ctx.beginPath(); ctx.roundRect(x + 16, y, w - 32, 64, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,183,3,0.4)'; ctx.stroke();
    text(ctx, `✦ ${c.ability}${sel.cd ? `  (cooldown ${sel.cd})` : '  READY'}`, x + 30, y + 18, 16, sel.cd ? DIM : GOLD, 'left', true);
    wrap(ctx, c.abDesc, x + 30, y + 42, w - 60, 13.5, DIM, 17);
    y += 76;
  } else {
    text(ctx, 'Select a hero', x + 24, y + 16, 21, INK, 'left', true);
    y += wrap(ctx, 'Gold ▼ marks heroes who can still act. Click one to see movement (blue) and targets (red). Click any unit or tile to inspect it.', x + 24, y + 48, w - 48, 15, DIM, 21) + 6;
  }

  // forecast box — the decision panel
  if (state.forecast) {
    const { attacker, target, f } = state.forecast;
    ctx.fillStyle = 'rgba(127,29,45,0.35)'; ctx.beginPath(); ctx.roundRect(x + 16, y, w - 32, 118, 10); ctx.fill();
    ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, '⚔ FORECAST', x + 30, y + 20, 16, '#ffd6e0', 'left', true);
    text(ctx, `${attacker.name} → ${target.name}`, x + w - 30, y + 20, 15, INK, 'right', true);
    text(ctx, `Damage ${f.dmg}${f.kills ? '  ☠ LETHAL' : ''}`, x + 30, y + 48, 19, f.kills ? '#ffd166' : INK, 'left', true);
    text(ctx, `Hit ${f.hit}%`, x + 240, y + 48, 19, INK, 'left', true);
    text(ctx, `Crit ${f.crit}% (×2)`, x + 30, y + 76, 16, DIM, 'left');
    text(ctx, f.flank ? 'FLANKED +15 Hit' : `${f.terrain} cover`, x + 240, y + 76, 16, f.flank ? GOLD : DIM, 'left', f.flank);
    text(ctx, f.counter ? `Counter: ${f.counterDmg} dmg · ${f.counterHit}% hit` : 'No counterattack', x + 30, y + 102, 15, f.counter ? '#ffb4a2' : '#7bd88f', 'left');
    y += 130;
    button(state, ctx, x + 16, y, w - 32, 44, 'strike', '⚔  STRIKE!  (click foe again)', { primary: true, size: 18 });
    y += 56;
  } else if (state.mode === 'ability' && state.selected) {
    const c = CLASSES[state.selected.cls];
    ctx.fillStyle = 'rgba(255,133,0,0.16)'; ctx.beginPath(); ctx.roundRect(x + 16, y, w - 32, 74, 10); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.stroke();
    text(ctx, `✦ ${c.ability} — choose a target`, x + 30, y + 22, 17, GOLD, 'left', true);
    wrap(ctx, state.aimNote || c.abDesc, x + 30, y + 48, w - 60, 14, INK, 18);
    y += 86;
  }

  // terrain inspector (skipped when the forecast box fills the panel)
  if (y < OY + H * TILE - 190) {
  const hovCh = b.map.rows[state.cursor.y][state.cursor.x];
  const terr = TERRAIN[hovCh];
  text(ctx, `▦ ${terr.name} (${state.cursor.x + 1},${state.cursor.y + 1})`, x + 24, y + 10, 15.5, INK, 'left', true);
  y += wrap(ctx, terr.desc, x + 24, y + 34, w - 48, 13.5, DIM, 18) + 4;
  }

  // action buttons pinned to panel bottom
  const by = OY + H * TILE - 58;
  const canAct = state.selected && state.selected.side === 'player' && !state.selected.acted && b.phase === 'player' && !b.over && !state.busy;
  button(state, ctx, x + 16, by, 140, 46, 'ability', '✦ Ability (Q)', { disabled: !(canAct && state.selected.cd === 0), size: 15 });
  button(state, ctx, x + 166, by, 120, 46, 'wait', 'Wait', { disabled: !canAct, size: 16 });
  button(state, ctx, x + 296, by, 156, 46, 'endturn', 'End Turn (E)', { primary: b.phase === 'player' && !b.over, disabled: b.phase !== 'player' || !!b.over || state.busy, size: 16 });
  button(state, ctx, x + 16, by - 54, 140, 40, 'threat', state.showThreat ? 'Threat: ON (T)' : 'Threat (T)', { size: 14.5 });
  button(state, ctx, x + 166, by - 54, 120, 40, 'help', 'Help (H)', { size: 14.5 });
  button(state, ctx, x + 296, by - 54, 156, 40, 'mute', state.muted ? '🔇 Sound off' : '🔊 Sound on', { size: 14.5 });
}

function drawBottom(state, ctx, t) {
  const b = state.battle;
  panel(ctx, 20, 668, 752, 118, 12);
  // turn-order strip: every living unit by speed, acted dimmed
  text(ctx, 'TURN ORDER', 40, 688, 13, GOLD, 'left', true);
  const order = b.units.filter(u => u.hp > 0).sort((a, z) => CLASSES[z.cls].spd - CLASSES[a.cls].spd);
  order.forEach((u, i) => {
    const cx = 148 + i * 39, cy = 690;
    ctx.globalAlpha = (u.side === 'player' && u.acted) ? 0.35 : 1;
    ctx.fillStyle = u.side === 'player' ? '#16425f' : '#7f1d2d';
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 7); ctx.fill();
    ctx.strokeStyle = state.selected === u ? GOLD : CLASSES[u.cls].trim; ctx.lineWidth = state.selected === u ? 3 : 1.6; ctx.stroke();
    text(ctx, CLASSES[u.cls].glyph, cx, cy + 1, 15, '#fff8e7', 'center', true);
    ctx.globalAlpha = 1;
  });
  text(ctx, `⚑ ${alive(b, 'player').length} heroes · ☠ ${alive(b, 'enemy').length} foes`, 752, 688, 14, DIM, 'right');
  // log, newest last
  const lines = state.log.slice(-3);
  lines.forEach((s, i) => text(ctx, s, 40, 722 + i * 22, 15, i === lines.length - 1 ? INK : DIM, 'left'));
  panel(ctx, 792, 668, 468, 118, 12);
  text(ctx, 'TACTICS', 816, 688, 13, GOLD, 'left', true);
  wrap(ctx, 'Flank for +15 Hit · hills +1 range · woods −20 enemy Hit · forecast shows the counter before you commit. Stars: win + beat par + no losses.', 816, 716, 424, 14, DIM, 20);
}

function drawEnd(state, ctx, t) {
  const b = state.battle;
  const win = b.over === 'victory';
  ctx.fillStyle = 'rgba(10,6,5,0.62)'; ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 340, 168, 600, 430, 18);
  text(ctx, win ? '⚑ VICTORY' : '☠ DEFEAT', 640, 232, 52, win ? GOLD : '#ef476f', 'center', true);
  text(ctx, b.map.name, 640, 278, 19, INK, 'center', true);
  if (win) {
    const stars = state.endStars || 1;
    text(ctx, '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars), 640, 330, 52, GOLD, 'center');
    text(ctx, `Cleared in ${b.turn} turns (par ${b.map.par}) · ${b.kills} foes felled · ${b.losses} heroes lost`, 640, 382, 17, INK, 'center');
    text(ctx, stars === 3 ? 'A flawless banner. The isles remember.' : b.losses ? 'Win with no losses for the third star.' : 'Beat par for another star.', 640, 414, 15.5, DIM, 'center');
    text(ctx, 'Surviving heroes gain a level.', 640, 442, 15.5, '#7bd88f', 'center');
  } else {
    text(ctx, `The banner fell on turn ${b.turn}.`, 640, 340, 18, INK, 'center');
    text(ctx, 'Use cover, check the forecast, and do not let', 640, 382, 16, DIM, 'center');
    text(ctx, 'the ash host focus one hero down.', 640, 408, 16, DIM, 'center');
  }
  if (win && b.mapIdx < MAPS.length - 1) button(state, ctx, 440, 478, 190, 50, 'next', 'Next map ▶', { primary: true, size: 18 });
  else if (win) button(state, ctx, 440, 478, 190, 50, 'title', 'Campaign ✦', { primary: true, size: 18 });
  button(state, ctx, 650, 478, 190, 50, 'retry', win ? 'Replay' : 'Retry map', { size: 18 });
  if (!(win && b.mapIdx === MAPS.length - 1)) button(state, ctx, 540, 540, 200, 42, 'title', 'Campaign map', { size: 16 });
}

function drawHelp(state, ctx) {
  ctx.fillStyle = 'rgba(10,6,5,0.72)'; ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 290, 92, 700, 616, 18);
  text(ctx, 'HOW TO PLAY', 640, 140, 34, GOLD, 'center', true);
  const lines = [
    ['Goal', 'Rout the ash host, seize the Banner Gate, or fell the Warlord — the header says which.'],
    ['Your phase', 'Each hero moves once and acts once: attack, ability, heal, or Wait. Gold ▼ = can still act.'],
    ['Forecast', 'Click a red-ringed foe: damage, Hit%, Crit% and the counterattack, before you commit. Click again to strike.'],
    ['Flanking', 'Attack a foe with an ally on its far side: +15 Hit, +10 Crit.'],
    ['Terrain', 'Emberwood cover (+2 DEF, −20 to be hit) · Cinder Hill (+1 range for bows/spells) · Ember Vent burns 4 · Lantern Shrine heals 6 · lava & walls block.'],
    ['Abilities (Q)', 'Shield Wall · Ember Charge · Shadowstep · Volley 3×3 · Ember Nova plus-blast (friendly fire!) · Radiant Mend. Cooldowns tick each phase.'],
    ['Threat (T)', 'Paints every tile the ash host could strike next phase. Do not end a hero there lightly.'],
    ['Keys', 'Arrows/WASD cursor · Enter select/confirm · Tab next hero · Q ability · E end turn · Esc cancel/undo move · H help · M mute.'],
    ['Stars', '★ win · ★ beat par turns · ★ no heroes lost. Survivors level up between maps.'],
  ];
  let y = 188;
  for (const [k, v] of lines) {
    text(ctx, k, 340, y, 16, GOLD, 'left', true);
    y = wrap(ctx, v, 486, y, 452, 15, INK, 20) + 12;
  }
  button(state, ctx, 540, 640, 200, 46, 'help', 'Close (H)', { primary: true, size: 17 });
}
export { shade };
