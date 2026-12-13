// Emberbanner main: game state, input, enemy phase, animation, screenshot staging.
import { W, H, CLASSES } from './config.js';
import { MAPS } from './maps.js';
import {
  createBattle, reachable, forecast, canHit, resolveAttack, healUnit, useAbility,
  abilityTiles, abilityArea, beginPhase, checkEnd, starsFor, alive, unitAt, terrainAt,
} from './engine.js';
import { planUnit } from './ai.js';
import { draw, TILE, OX, OY } from './render.js';
import { sfx, setMuted } from './audio.js';
import { makeRng, key } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 1280; canvas.height = 800;

const state = {
  screen: 'title', battle: null, selected: null, inspect: null, mode: 'idle',
  reach: null, targets: [], aimTiles: null, aimArea: null, aimNote: '',
  forecast: null, hover: { x: 0, y: 0 }, cursor: { x: 0, y: 0 }, mouse: { x: -9, y: -9 },
  log: [], floaters: [], particles: [], projectiles: [], buttons: [],
  banner: null, busy: false, help: false, muted: false, shake: 0,
  showThreat: false, threatTiles: new Set(), preMove: null, endStars: 0,
  progress: loadProgress(),
};
window.__game = state;

function loadProgress() {
  try {
    const p = JSON.parse(localStorage.getItem('emberbanner-v1'));
    if (p && Array.isArray(p.stars)) return p;
  } catch { /* fresh */ }
  return { unlocked: 0, stars: [0, 0, 0, 0, 0], levels: {} };
}
function saveProgress() {
  try { localStorage.setItem('emberbanner-v1', JSON.stringify(state.progress)); } catch { /* private mode */ }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const tileCenter = (x, y) => ({ x: OX + x * TILE + TILE / 2, y: OY + y * TILE + TILE / 2 });
function log(s) { state.log.push(s); if (state.log.length > 30) state.log.shift(); }
function banner(s, color = '#ffd166', ms = 1250) { state.banner = { s, color, until: performance.now() + ms }; }
function floater(unit, s, color, size = 22) {
  const c = tileCenter(unit.x, unit.y);
  state.floaters.push({ x: c.x, y: c.y - 34, s, color, size, life: 1.25 });
}
function burst(unit, color, n = 16, speed = 130) {
  const c = tileCenter(unit.x, unit.y);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.75);
    state.particles.push({ x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, r: 2 + Math.random() * 3.4, color, life: 0.75 + Math.random() * 0.4 });
  }
}
function projectile(from, to, color) {
  const a = tileCenter(from.x, from.y), b = tileCenter(to.x, to.y);
  state.projectiles.push({ x: a.x, y: a.y - 16, tx: b.x, ty: b.y - 10, vx: 0, vy: 0, color, t: 0, sx: a.x, sy: a.y - 16 });
}

function describeEvents(events, actor) {
  for (const e of events) {
    if (e.type === 'hit' || e.type === 'crit') {
      floater(e.unit, (e.type === 'crit' ? 'CRIT ' : '') + '-' + e.dmg, e.type === 'crit' ? '#ffd166' : '#ff8fa3', e.type === 'crit' ? 27 : 22);
      burst(e.unit, e.type === 'crit' ? '#ffd166' : '#ef476f', e.type === 'crit' ? 26 : 15);
      state.shake = e.type === 'crit' ? 7 : 3.5;
      log(`${e.by ? e.by.name : '?'} ${e.counter ? 'counters' : 'hits'} ${e.unit.name} for ${e.dmg}${e.type === 'crit' ? ' — CRITICAL!' : ''}.`);
      if (e.by && CLASSES[e.by.cls].ranged) { projectile(e.by, e.unit, '#ffd166'); sfx.bow(); } else sfx.sword();
    } else if (e.type === 'miss') {
      floater(e.unit, 'MISS', '#caf0f8', 19);
      log(`${e.by ? e.by.name : '?'} misses ${e.unit.name} — ${e.why} cover saves them.`);
      sfx.miss();
    } else if (e.type === 'die') {
      floater(e.unit, 'FALLEN', '#ef476f', 24);
      burst(e.unit, '#ffb703', 30, 170);
      log(`☠ ${e.unit.name} has fallen!`);
      sfx.die();
    } else if (e.type === 'heal') {
      floater(e.unit, '+' + e.dmg + ' HP', '#7bd88f', 21);
      burst(e.unit, '#7bd88f', 14, 80);
      log(`${e.by ? e.by.name + ' mends' : 'The shrine mends'} ${e.unit.name} (+${e.dmg} HP).`);
      sfx.heal();
    } else if (e.type === 'burn') {
      floater(e.unit, '-' + e.dmg + ' 🔥', '#ff8500', 20);
      burst(e.unit, '#ff8500', 14, 90);
      log(`🔥 The ember vent burns ${e.unit.name} for ${e.dmg}.`);
    } else if (e.type === 'guard') {
      floater(e.unit, '🛡 SHIELD WALL', '#caf0f8', 19);
      log(`${e.unit.name} raises Shield Wall (+5 DEF).`);
      sfx.select();
    } else if (e.type === 'blocked') {
      floater(e.unit, '🛡 BLOCKED', '#caf0f8', 18);
      log(`${e.unit.name}'s Shield Wall turns the counter aside.`);
    } else if (e.type === 'shadowstep') {
      burst(e.unit, '#c77dff', 22, 110);
      floater(e.unit, 'SHADOWSTEP', '#e0aaff', 18);
      log(`${e.unit.name} shadowsteps through the ash.`);
      sfx.magic();
    }
  }
}

function computeThreat() {
  const b = state.battle;
  const set = new Set();
  if (!b) { state.threatTiles = set; return; }
  for (const foe of alive(b, 'enemy')) {
    const c = CLASSES[foe.cls];
    for (const tile of reachable(b, foe).values()) {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const d = Math.abs(x - tile.x) + Math.abs(y - tile.y);
        const maxR = c.maxR + (c.ranged ? terrainAt(b, tile.x, tile.y).rng : 0);
        if (d >= c.minR && d <= maxR) set.add(key(x, y));
      }
    }
  }
  state.threatTiles = set;
}

function refreshTargets() {
  const b = state.battle, u = state.selected;
  state.targets = [];
  if (!b || !u || u.acted) return;
  state.targets = alive(b, 'enemy').filter(f => canHit(b, u, f));
}

function select(unit) {
  state.selected = unit;
  state.inspect = unit;
  state.forecast = null;
  state.aimTiles = null; state.aimArea = null;
  if (unit && unit.side === 'player' && !unit.acted && state.battle.phase === 'player' && !state.busy) {
    state.mode = unit.moved ? 'moved' : 'selected';
    state.reach = unit.moved ? null : reachable(state.battle, unit);
  } else {
    state.mode = 'idle'; state.reach = null;
  }
  refreshTargets();
  if (unit) sfx.select();
}
function deselect() {
  state.selected = null; state.mode = 'idle'; state.reach = null;
  state.targets = []; state.forecast = null; state.aimTiles = null; state.aimArea = null;
}

function startBattle(mapIdx, seed = (Date.now() % 100000) + 7) {
  state.battle = createBattle(mapIdx, seed, state.progress.levels);
  for (const u of state.battle.units) { u.rx = u.x; u.ry = u.y; u.animPath = null; }
  state.screen = 'battle';
  state.log = [];
  deselect(); state.inspect = null;
  log(`⚑ ${MAPS[mapIdx].name} — ${MAPS[mapIdx].brief}`);
  log('Click a hero (gold ▼), move on blue, strike red-ringed foes.');
  banner('⚑ YOUR PHASE', '#4cc9f0');
  computeThreat();
  sfx.phase();
}

function afterAction(unit) {
  const b = state.battle;
  checkEnd(b);
  computeThreat();
  if (b.over) { onBattleEnd(); return; }
  if (unit && unit.acted) {
    const next = alive(b, 'player').find(u => !u.acted);
    if (next && b.phase === 'player') select(next); else deselect();
  } else if (unit) select(unit);
}

function onBattleEnd() {
  const b = state.battle;
  deselect();
  if (b.over === 'victory') {
    state.endStars = starsFor(b);
    const firstClear = !state.progress.stars[b.mapIdx];
    state.progress.stars[b.mapIdx] = Math.max(state.progress.stars[b.mapIdx] || 0, state.endStars);
    state.progress.unlocked = Math.max(state.progress.unlocked, Math.min(MAPS.length - 1, b.mapIdx + 1));
    if (firstClear) {
      for (const u of alive(b, 'player')) state.progress.levels[u.cls] = (state.progress.levels[u.cls] || 0) + 1;
    }
    saveProgress();
    banner('⚑ VICTORY', '#ffd166', 1600);
    sfx.win();
  } else {
    banner('☠ DEFEAT', '#ef476f', 1600);
    sfx.lose();
  }
}

async function animateMove(unit, path) {
  unit.animPath = path.slice(1).map(p => ({ x: p.x, y: p.y }));
  sfx.move();
  await sleep(Math.max(160, path.length * 105));
}

async function doAttack(attacker, target, opts = {}) {
  state.busy = true;
  const events = resolveAttack(state.battle, attacker, target, opts);
  describeEvents(events, attacker);
  state.forecast = null;
  await sleep(430);
  state.busy = false;
  afterAction(attacker);
}

async function endTurn() {
  const b = state.battle;
  if (!b || b.phase !== 'player' || b.over || state.busy) return;
  deselect();
  state.busy = true;
  banner('☠ ENEMY PHASE', '#ef476f');
  sfx.enemy();
  await sleep(780);
  describeEvents(beginPhase(b, 'enemy'));
  checkEnd(b);
  const rng = makeRng(b.turn * 331 + 17);
  for (const unit of [...alive(b, 'enemy')]) {
    if (b.over) break;
    if (unit.hp <= 0 || unit.acted) continue;
    state.inspect = unit;
    const plan = planUnit(b, unit, rng);
    if (!plan) { unit.acted = true; continue; }
    if (plan.moveTo && (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y)) {
      unit.moved = plan.moveTo.path.length - 1;
      const path = plan.moveTo.path;
      unit.x = plan.moveTo.x; unit.y = plan.moveTo.y;
      await animateMove(unit, path);
    }
    const a = plan.action;
    if (a.kind === 'attack' && a.target.hp > 0) {
      log(`☠ ${unit.name} attacks ${a.target.name}!`);
      describeEvents(resolveAttack(b, unit, a.target), unit);
      await sleep(520);
    } else if (a.kind === 'heal' && a.target.hp > 0) {
      describeEvents(healUnit(b, unit, a.target), unit);
      await sleep(420);
    } else if (a.kind === 'ability') {
      log(`☠ ${unit.name} uses ${CLASSES[unit.cls].ability}!`);
      describeEvents(useAbility(b, unit, a.tx, a.ty), unit);
      if (!unit.acted) unit.acted = true;
      sfx.magic();
      await sleep(560);
    } else {
      unit.acted = true;
      await sleep(140);
    }
    checkEnd(b);
    computeThreat();
  }
  state.busy = false;
  if (b.over) { onBattleEnd(); return; }
  b.turn++;
  describeEvents(beginPhase(b, 'player'));
  checkEnd(b);
  computeThreat();
  if (b.over) { onBattleEnd(); return; }
  banner('⚑ YOUR PHASE', '#4cc9f0');
  sfx.phase();
  log(`— Turn ${b.turn}: your phase. —`);
  const first = alive(b, 'player').find(u => !u.acted);
  if (first) select(first);
}

function startAbility() {
  const u = state.selected, b = state.battle;
  if (!u || u.cd > 0 || u.acted || state.busy) { sfx.error(); return; }
  state.forecast = null;
  if (u.cls === 'knight') {
    describeEvents(useAbility(b, u, u.x, u.y), u);
    afterAction(u);
    return;
  }
  state.mode = 'ability';
  if (u.cls === 'lancer') {
    state.aimTiles = alive(b, 'enemy').filter(f => canHit(b, u, f)).map(f => ({ x: f.x, y: f.y }));
    state.aimNote = u.moved >= 3 ? 'Charge ready: +5 damage!' : 'Move 3+ tiles first for +5 damage (now +2).';
  } else {
    state.aimTiles = abilityTiles(b, u);
    state.aimNote = CLASSES[u.cls].abDesc;
  }
  if (!state.aimTiles.length) { log('No valid ability target from here.'); sfx.error(); state.mode = u.moved ? 'moved' : 'selected'; }
  else sfx.select();
}

async function confirmAbility(tx, ty) {
  const u = state.selected, b = state.battle;
  state.busy = true;
  log(`✦ ${u.name} uses ${CLASSES[u.cls].ability}!`);
  const events = useAbility(b, u, tx, ty);
  describeEvents(events, u);
  if (u.cls === 'archer' || u.cls === 'mage') { burst({ x: tx, y: ty }, '#ff8500', 34, 200); state.shake = 6; sfx.magic(); }
  state.aimTiles = null; state.aimArea = null;
  await sleep(460);
  state.busy = false;
  afterAction(u); // shadowstep leaves acted=false, so the rogue may still strike
}

async function clickTile(x, y) {
  const b = state.battle;
  if (!b || state.busy || b.over || b.phase !== 'player') return;
  state.cursor = { x, y };
  const clicked = unitAt(b, x, y);
  const sel = state.selected;

  if (state.mode === 'ability' && sel) {
    if (state.aimTiles && state.aimTiles.some(t => t.x === x && t.y === y)) { await confirmAbility(x, y); return; }
    state.mode = sel.moved ? 'moved' : 'selected';
    state.aimTiles = null; state.aimArea = null;
    return;
  }
  // strike a forecast target on second click
  if (sel && clicked && clicked.side === 'enemy' && state.targets.includes(clicked)) {
    if (state.forecast && state.forecast.target === clicked) { await doAttack(sel, clicked); return; }
    state.forecast = { attacker: sel, target: clicked, f: forecast(b, sel, clicked) };
    state.inspect = clicked;
    sfx.select();
    return;
  }
  // cleric mends a wounded ally by clicking them
  if (sel && sel.cls === 'cleric' && !sel.acted && clicked && clicked.side === 'player' && clicked.hp < clicked.maxHp &&
      Math.abs(clicked.x - sel.x) + Math.abs(clicked.y - sel.y) <= 2) {
    state.busy = true;
    describeEvents(healUnit(b, sel, clicked), sel);
    await sleep(400);
    state.busy = false;
    afterAction(sel);
    return;
  }
  // move along blue tiles
  if (sel && state.mode === 'selected' && state.reach && state.reach.has(key(x, y)) && !(x === sel.x && y === sel.y)) {
    const tile = state.reach.get(key(x, y));
    state.preMove = { x: sel.x, y: sel.y };
    sel.moved = tile.path.length - 1;
    sel.x = x; sel.y = y;
    state.busy = true;
    await animateMove(sel, tile.path);
    state.busy = false;
    state.mode = 'moved'; state.reach = null; state.forecast = null;
    refreshTargets();
    if (!state.targets.length) log(`${sel.name} moves. No foe in range — Wait, ability, or Esc to undo.`);
    return;
  }
  if (clicked) {
    if (clicked.side === 'player' && !clicked.acted) select(clicked);
    else { state.inspect = clicked; if (!sel || sel.acted) deselect(), state.inspect = clicked; sfx.select(); }
    return;
  }
  state.inspect = null;
  if (state.mode !== 'moved') deselect();
}

function pressButton(id) {
  if (id.startsWith('map:')) { startBattle(Number(id.slice(4))); return; }
  if (id === 'help') { state.help = !state.help; return; }
  if (id === 'mute') { state.muted = !state.muted; setMuted(state.muted); return; }
  if (id === 'threat') { state.showThreat = !state.showThreat; computeThreat(); return; }
  if (id === 'endturn') { endTurn(); return; }
  if (id === 'ability') { startAbility(); return; }
  if (id === 'wait' && state.selected) {
    const u = state.selected;
    u.acted = true;
    log(`${u.name} waits${state.battle.map.rows[u.y][u.x] === 'g' ? ' on the Banner Gate!' : '.'}`);
    checkEnd(state.battle);
    afterAction(u);
    return;
  }
  if (id === 'strike' && state.forecast) { doAttack(state.forecast.attacker, state.forecast.target); return; }
  if (id === 'next') { startBattle(Math.min(MAPS.length - 1, state.battle.mapIdx + 1)); return; }
  if (id === 'retry') { startBattle(state.battle.mapIdx); return; }
  if (id === 'title') { state.screen = 'title'; state.battle = null; deselect(); return; }
}

function toCanvas(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * 1280 / r.width, y: (e.clientY - r.top) * 800 / r.height };
}
canvas.addEventListener('mousemove', e => {
  const p = toCanvas(e);
  state.mouse = p;
  const tx = Math.floor((p.x - OX) / TILE), ty = Math.floor((p.y - OY) / TILE);
  if (tx >= 0 && ty >= 0 && tx < W && ty < H && state.screen === 'battle') {
    state.hover = { x: tx, y: ty };
    state.cursor = { x: tx, y: ty };
    if (state.mode === 'ability' && state.selected &&
        (state.selected.cls === 'archer' || state.selected.cls === 'mage')) {
      state.aimArea = state.aimTiles && state.aimTiles.some(t => t.x === tx && t.y === ty)
        ? abilityArea(state.selected, tx, ty) : null;
    }
  }
});
canvas.addEventListener('click', e => {
  const p = toCanvas(e);
  for (const btn of [...state.buttons].reverse()) {
    if (!btn.disabled && p.x >= btn.x && p.x <= btn.x + btn.w && p.y >= btn.y && p.y <= btn.y + btn.h) {
      pressButton(btn.id);
      return;
    }
  }
  if (state.screen !== 'battle' || state.help) return;
  const tx = Math.floor((p.x - OX) / TILE), ty = Math.floor((p.y - OY) / TILE);
  if (tx >= 0 && ty >= 0 && tx < W && ty < H) clickTile(tx, ty);
});

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'h') { state.help = !state.help; return; }
  if (k === 'm') { pressButton('mute'); return; }
  if (state.screen !== 'battle' || state.help) return;
  const moves = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
  if (moves[k]) {
    state.cursor.x = Math.max(0, Math.min(W - 1, state.cursor.x + moves[k][0]));
    state.cursor.y = Math.max(0, Math.min(H - 1, state.cursor.y + moves[k][1]));
    state.hover = { ...state.cursor };
    e.preventDefault();
  } else if (k === 'enter' || k === ' ') { clickTile(state.cursor.x, state.cursor.y); e.preventDefault(); }
  else if (k === 'tab') {
    const ready = alive(state.battle, 'player').filter(u => !u.acted);
    if (ready.length) {
      const idx = ready.indexOf(state.selected);
      select(ready[(idx + 1) % ready.length]);
    }
    e.preventDefault();
  } else if (k === 'q' || k === '1') startAbility();
  else if (k === 'e') endTurn();
  else if (k === 't') pressButton('threat');
  else if (k === 'escape') {
    const sel = state.selected;
    if (state.mode === 'ability') { state.mode = sel && sel.moved ? 'moved' : 'selected'; state.aimTiles = null; state.aimArea = null; }
    else if (sel && state.mode === 'moved' && !sel.acted && state.preMove) {
      sel.x = state.preMove.x; sel.y = state.preMove.y; sel.rx = sel.x; sel.ry = sel.y; sel.moved = 0;
      state.preMove = null;
      select(sel);
      log(`${sel.name} steps back. Move undone.`);
    } else deselect();
  }
});

// ---- screenshot staging: real battle states, posed mid-action ----
function stage(shot) {
  if (shot === 'campaign') {
    state.progress = { unlocked: 4, stars: [3, 2, 3, 1, 0], levels: {} };
    state.screen = 'title';
    return;
  }
  if (shot === 'cover') {
    startBattle(2, 4242);
    const b = state.battle;
    const place = (cls, side, x, y, hp) => {
      const u = b.units.find(v => v.cls === cls && v.side === side);
      u.x = x; u.y = y; u.rx = x; u.ry = y; if (hp) u.hp = hp;
      return u;
    };
    place('knight', 'player', 6, 4, 27); // on the Banner Gate, far side of the brute
    const lancer = place('lancer', 'player', 6, 2, 24);
    place('rogue', 'player', 3, 5, 19);
    place('archer', 'player', 3, 2, 24);
    place('mage', 'player', 3, 6, 22);
    place('cleric', 'player', 2, 4, 25);
    const brute = place('brute', 'enemy', 6, 3, 17);
    place('hexer', 'enemy', 9, 4, 22);
    place('wraith', 'enemy', 8, 6, 24);
    const slingers = b.units.filter(v => v.cls === 'slinger');
    slingers[0].x = 9; slingers[0].y = 1; slingers[0].rx = 9; slingers[0].ry = 1;
    slingers[1].x = 9; slingers[1].y = 7; slingers[1].rx = 9; slingers[1].ry = 7; slingers[1].hp = 19;
    const brute2 = b.units.filter(v => v.cls === 'brute')[1];
    brute2.x = 8; brute2.y = 2; brute2.rx = 8; brute2.ry = 2; brute2.hp = 30;
    b.turn = 3;
    state.log = [
      '☠ Ash Brute hits Ser Brann for 5.',
      '⚑ Yara volleys the Cinder Slinger for 4.',
      '— Turn 3: your phase. Pell has the flank! —',
    ];
    select(lancer);
    state.forecast = { attacker: lancer, target: brute, f: forecast(b, lancer, brute) };
    state.cursor = { x: 6, y: 3 }; state.hover = { x: 6, y: 3 };
    banner('⚑ YOUR PHASE', '#4cc9f0', 60000);
    computeThreat();
    return;
  }
  if (shot === 'nova') {
    startBattle(4, 777);
    const b = state.battle;
    const place = (cls, side, x, y, hp) => {
      const u = b.units.find(v => v.cls === cls && v.side === side);
      u.x = x; u.y = y; u.rx = x; u.ry = y; if (hp) u.hp = hp;
      return u;
    };
    place('knight', 'player', 5, 5, 30);
    place('lancer', 'player', 4, 2, 28);
    place('rogue', 'player', 5, 7, 21);
    place('archer', 'player', 4, 4, 24);
    const mage = place('mage', 'player', 6, 4, 22);
    place('cleric', 'player', 3, 4, 25);
    place('warlord', 'enemy', 9, 4, 38);
    const brutes = b.units.filter(v => v.cls === 'brute');
    brutes[0].x = 8; brutes[0].y = 3; brutes[0].rx = 8; brutes[0].ry = 3; brutes[0].hp = 26;
    brutes[1].x = 8; brutes[1].y = 5; brutes[1].rx = 8; brutes[1].ry = 5; brutes[1].hp = 31;
    place('wraith', 'enemy', 7, 4, 18);
    place('hexer', 'enemy', 10, 2, 22);
    place('slinger', 'enemy', 10, 6, 23);
    b.turn = 4;
    state.log = [
      '☠ The Ash Warlord blasts Ser Brann for 8.',
      '✦ Sister Miri mends Ser Brann (+14 HP).',
      '— Turn 4: Odo lines up the Ember Nova… —',
    ];
    select(mage);
    startAbility();
    state.aimArea = abilityArea(mage, 8, 4);
    state.cursor = { x: 8, y: 4 }; state.hover = { x: 8, y: 4 };
    banner('✦ EMBER NOVA', '#ffb703', 60000);
    computeThreat();
    return;
  }
  if (shot === 'victory') {
    startBattle(0, 99);
    const b = state.battle;
    b.turn = 5; b.kills = 4; b.losses = 0;
    for (const u of alive(b, 'enemy')) u.hp = 0;
    const knight = b.units.find(u => u.cls === 'knight');
    knight.x = 8; knight.y = 4; knight.rx = 8; knight.ry = 4; knight.hp = 29;
    const lancer = b.units.find(u => u.cls === 'lancer');
    lancer.x = 7; lancer.y = 6; lancer.rx = 7; lancer.ry = 6;
    const archer = b.units.find(u => u.cls === 'archer');
    archer.x = 6; archer.y = 3; archer.rx = 6; archer.ry = 3;
    state.log = ['⚔ Pell hits Ash Brute for 9 — CRITICAL!', '☠ Ash Brute has fallen!', '⚑ The ford is ours.'];
    b.over = 'victory';
    state.endStars = 3;
    state.banner = null;
    state.cursor = { x: 8, y: 4 };
    return;
  }
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stage(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.battle) {
    for (const u of state.battle.units) {
      if (u.animPath && u.animPath.length) {
        const target = u.animPath[0];
        const dx = target.x - u.rx, dy = target.y - u.ry;
        const d = Math.hypot(dx, dy);
        const step = dt * 7.5;
        if (d <= step) { u.rx = target.x; u.ry = target.y; u.animPath.shift(); }
        else { u.rx += dx / d * step; u.ry += dy / d * step; }
      } else { u.rx += (u.x - u.rx) * Math.min(1, dt * 14); u.ry += (u.y - u.ry) * Math.min(1, dt * 14); }
    }
  }
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }
  state.particles = state.particles.filter(p => p.life > 0);
  for (const f of state.floaters) { f.y -= 34 * dt; f.life -= dt; }
  state.floaters = state.floaters.filter(f => f.life > 0);
  for (const pr of state.projectiles) {
    pr.t += dt * 3.2;
    pr.x = pr.sx + (pr.tx - pr.sx) * pr.t;
    pr.y = pr.sy + (pr.ty - pr.sy) * pr.t - Math.sin(Math.min(1, pr.t) * Math.PI) * 42;
    pr.vx = pr.tx - pr.sx; pr.vy = pr.ty - pr.sy;
  }
  state.projectiles = state.projectiles.filter(p => p.t < 1);
  state.shake = Math.max(0, state.shake - dt * 26);
  draw(state, ctx, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
