// Battle engine: pure rules, no DOM. The UI, the enemy AI and the headless
// balance bot all drive the same functions, so what tests prove is what ships.
import { W, H, TERRAIN, CLASSES, NAMES } from './config.js';
import { MAPS } from './maps.js';
import { makeRng, clamp, dist, key } from './rng.js';

let nextId = 1;
export function makeUnit(cls, side, x, y, level = 0) {
  const c = CLASSES[cls];
  const hp = c.hp + level * 2;
  return {
    id: nextId++, cls, side, x, y, hp, maxHp: hp,
    atk: c.atk + Math.floor(level / 2), def: c.def + Math.floor(level / 3),
    name: side === 'player' ? (NAMES[cls] || c.name) : c.name,
    acted: false, moved: 0, cd: 0, guard: 0, level,
  };
}

export function createBattle(mapIdx, seed = 1, levels = {}) {
  const map = MAPS[mapIdx];
  const units = [];
  for (const [cls, x, y] of map.player) units.push(makeUnit(cls, 'player', x, y, levels[cls] || 0));
  for (const [cls, x, y] of map.enemy) units.push(makeUnit(cls, 'enemy', x, y, Math.floor(mapIdx / 2)));
  return {
    mapIdx, map, units, turn: 1, phase: 'player', over: null,
    rng: makeRng(seed), log: [], kills: 0, losses: 0,
  };
}

export const terrainAt = (b, x, y) => TERRAIN[b.map.rows[y][x]];
export const unitAt = (b, x, y) => b.units.find(u => u.hp > 0 && u.x === x && u.y === y);
export const alive = (b, side) => b.units.filter(u => u.hp > 0 && u.side === side);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

// Dijkstra over terrain costs. Enemies block; allies can be passed, not landed on.
export function reachable(b, unit) {
  const c = CLASSES[unit.cls];
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, z) => a[0] - z[0]);
    const [d, x, y] = queue.shift();
    if (d > cost.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(b, nx, ny);
      if (t.move >= 99) continue;
      const occ = unitAt(b, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const nd = d + t.move;
      if (nd > c.mov) continue;
      if (nd < (cost.get(key(nx, ny)) ?? 99)) {
        cost.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(x, y));
        queue.push([nd, nx, ny]);
      }
    }
  }
  const tiles = new Map();
  for (const [k, d] of cost) {
    const [x, y] = k.split(',').map(Number);
    if (unitAt(b, x, y) && !(x === unit.x && y === unit.y)) continue;
    const path = [];
    let cur = k;
    while (cur) { const [px, py] = cur.split(',').map(Number); path.unshift({ x: px, y: py }); cur = prev.get(cur); }
    tiles.set(k, { x, y, cost: d, path });
  }
  return tiles;
}

export function rangeOf(b, unit, x = unit.x, y = unit.y) {
  const c = CLASSES[unit.cls];
  const bonus = c.ranged ? terrainAt(b, x, y).rng : 0;
  return { min: c.minR, max: c.maxR + bonus };
}
export const canHit = (b, unit, target, x = unit.x, y = unit.y) => {
  const r = rangeOf(b, unit, x, y);
  const d = Math.abs(x - target.x) + Math.abs(y - target.y);
  return d >= r.min && d <= r.max;
};

// Flanking: an ally of the attacker standing on the far side of the target.
export function isFlanked(b, attacker, target) {
  const dx = Math.sign(target.x - attacker.x), dy = Math.sign(target.y - attacker.y);
  if (Math.abs(target.x - attacker.x) + Math.abs(target.y - attacker.y) !== 1) return false;
  const o = unitAt(b, target.x + dx, target.y + dy);
  return !!(o && o.side === attacker.side && o.id !== attacker.id);
}

// The forecast the UI shows before you commit — same math resolveAttack uses.
export function forecast(b, attacker, target, opts = {}) {
  const ac = CLASSES[attacker.cls], tc = CLASSES[target.cls];
  const terr = terrainAt(b, target.x, target.y);
  const flank = isFlanked(b, attacker, target);
  let dmg = Math.max(1, attacker.atk + (opts.bonusDmg || 0) - target.def - terr.def - (target.guard ? 5 : 0));
  if (opts.scale) dmg = Math.max(1, Math.round(dmg * opts.scale));
  const hit = clamp(78 + (attacker.skl ?? ac.skl) * 2 - tc.spd * 2 - terr.avo + (flank ? 15 : 0), 30, 100);
  const crit = clamp(4 + ((attacker.skl ?? ac.skl) - 6) * 2 + (attacker.cls === 'rogue' || attacker.cls === 'wraith' ? 14 : 0) + (flank ? 10 : 0), 0, 60);
  const counter = !opts.noCounter && target.hp > dmg && canHit(b, target, attacker);
  let counterDmg = 0, counterHit = 0;
  if (counter) {
    const aTerr = terrainAt(b, attacker.x, attacker.y);
    counterDmg = Math.max(1, target.atk - attacker.def - aTerr.def - (attacker.guard ? 5 : 0));
    counterHit = clamp(78 + tc.skl * 2 - ac.spd * 2 - aTerr.avo, 30, 100);
  }
  return { dmg, hit, crit, flank, counter, counterDmg, counterHit, kills: dmg >= target.hp, terrain: terr.name };
}

// One strike. Returns event list for animation/log: {type:'hit'|'miss'|'crit'|'die', unit, dmg}
export function strike(b, attacker, target, opts = {}) {
  const f = forecast(b, attacker, target, { ...opts, noCounter: true });
  const events = [];
  if (b.rng() * 100 >= f.hit) {
    events.push({ type: 'miss', unit: target, by: attacker, why: f.terrain });
    return events;
  }
  const crit = b.rng() * 100 < f.crit;
  const dmg = crit ? f.dmg * 2 : f.dmg;
  target.hp = Math.max(0, target.hp - dmg);
  events.push({ type: crit ? 'crit' : 'hit', unit: target, by: attacker, dmg });
  if (target.hp <= 0) {
    events.push({ type: 'die', unit: target, by: attacker });
    if (target.side === 'enemy') b.kills++; else b.losses++;
  }
  return events;
}

export function resolveAttack(b, attacker, target, opts = {}) {
  const events = strike(b, attacker, target, opts);
  const f = forecast(b, attacker, target, opts);
  if (target.hp > 0 && f.counter && !attacker.guard) {
    events.push(...strike(b, target, attacker, {}).map(e => ({ ...e, counter: true })));
  } else if (target.hp > 0 && f.counter && attacker.guard) {
    events.push({ type: 'blocked', unit: attacker, by: target });
  }
  attacker.acted = true;
  checkEnd(b);
  return events;
}

export function healUnit(b, healer, target, amount = 14) {
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  healer.acted = true;
  return [{ type: 'heal', unit: target, by: healer, dmg: healed }];
}

// Ability tiles: where the ability can be aimed from the unit's position.
export function abilityTiles(b, unit) {
  const tiles = [];
  const cls = unit.cls;
  if (cls === 'archer' || cls === 'slinger') {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= 2 && d <= 3) tiles.push({ x, y });
    }
  } else if (cls === 'mage' || cls === 'hexer' || cls === 'warlord') {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= 1 && d <= 2) tiles.push({ x, y });
    }
  } else if (cls === 'cleric') {
    for (const u of alive(b, unit.side)) if (dist(unit, u) <= 3 && u.hp < u.maxHp) tiles.push({ x: u.x, y: u.y, unit: u });
  } else if (cls === 'rogue' || cls === 'wraith') {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= 1 && d <= 3 && terrainAt(b, x, y).move < 99 && !unitAt(b, x, y)) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function abilityArea(unit, tx, ty) {
  if (unit.cls === 'archer' || unit.cls === 'slinger') {
    const out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
      if (inBounds(tx + dx, ty + dy)) out.push({ x: tx + dx, y: ty + dy });
    return out;
  }
  return [{ x: tx, y: ty }, { x: tx + 1, y: ty }, { x: tx - 1, y: ty }, { x: tx, y: ty + 1 }, { x: tx, y: ty - 1 }]
    .filter(p => inBounds(p.x, p.y));
}

// Fire an ability at a tile. Returns events; sets cooldown and acted (except
// Shadowstep / Shield Wall timing handled by caller flags in the event list).
export function useAbility(b, unit, tx, ty) {
  const cls = unit.cls;
  const events = [];
  unit.cd = CLASSES[cls].cd;
  if (cls === 'knight' || cls === 'brute') {
    unit.guard = 1; unit.acted = true;
    events.push({ type: 'guard', unit });
  } else if (cls === 'lancer') {
    const target = unitAt(b, tx, ty);
    if (target) events.push(...resolveAttack(b, unit, target, { bonusDmg: unit.moved >= 3 ? 5 : 2 }));
  } else if (cls === 'rogue' || cls === 'wraith') {
    unit.x = tx; unit.y = ty; unit.moved = 99; // may still attack, may not move again
    events.push({ type: 'shadowstep', unit });
  } else if (cls === 'cleric') {
    const target = unitAt(b, tx, ty);
    if (target) events.push(...healUnit(b, unit, target, 16));
  } else { // volley / nova: area damage, no counters
    const scale = (cls === 'archer' || cls === 'slinger') ? 0.6 : 1;
    for (const p of abilityArea(unit, tx, ty)) {
      const t = unitAt(b, p.x, p.y);
      if (!t) continue;
      if (scale === 1 && t.side === unit.side && t.id === unit.id) continue;
      events.push(...strike(b, unit, t, { scale, noCounter: true }));
    }
    unit.acted = true;
    checkEnd(b);
  }
  return events;
}

export function checkEnd(b) {
  if (b.over) return b.over;
  const players = alive(b, 'player'), enemies = alive(b, 'enemy');
  if (players.length === 0) b.over = 'defeat';
  else if (b.map.objective === 'boss' && !enemies.some(u => u.cls === 'warlord')) b.over = 'victory';
  else if (enemies.length === 0) b.over = 'victory';
  else if (b.map.objective === 'seize' && players.some(u => b.map.rows[u.y][u.x] === 'g' && u.acted)) b.over = 'victory';
  return b.over;
}

// Start-of-phase upkeep: vents burn, shrines heal, cooldowns tick, flags reset.
export function beginPhase(b, side) {
  b.phase = side;
  const events = [];
  for (const u of alive(b, side)) {
    u.acted = false; u.moved = 0;
    if (u.cd > 0) u.cd--;
    if (side === 'player') u.guard = 0;
    const t = b.map.rows[u.y][u.x];
    if (t === 'v') {
      u.hp = Math.max(0, u.hp - 4);
      events.push({ type: 'burn', unit: u, dmg: 4 });
      if (u.hp <= 0) { events.push({ type: 'die', unit: u }); if (u.side === 'enemy') b.kills++; else b.losses++; }
    }
    if (t === 's' && u.hp > 0 && u.hp < u.maxHp) {
      const healed = Math.min(6, u.maxHp - u.hp);
      u.hp += healed;
      events.push({ type: 'heal', unit: u, dmg: healed });
    }
  }
  if (side === 'enemy') for (const u of alive(b, 'enemy')) u.guard = 0;
  checkEnd(b);
  return events;
}

export function starsFor(b) {
  if (b.over !== 'victory') return 0;
  let s = 1;
  if (b.turn <= b.map.par) s++;
  if (b.losses === 0) s++;
  return s;
}
