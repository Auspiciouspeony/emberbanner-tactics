// Enemy (and bot) brain: score every move+action pair, take the best.
// Values kills, expected damage, healing, terrain safety and closing distance;
// discounts standing where several foes can hit back. Same brain drives the
// ash host in game and both sides in the headless balance bot.
import { CLASSES, TERRAIN } from './config.js';
import { reachable, forecast, canHit, alive, terrainAt, abilityTiles, abilityArea, unitAt } from './engine.js';
import { dist } from './rng.js';

function exposure(b, unit, x, y) {
  let threat = 0;
  for (const foe of alive(b, unit.side === 'player' ? 'enemy' : 'player')) {
    const r = { min: CLASSES[foe.cls].minR, max: CLASSES[foe.cls].maxR + CLASSES[foe.cls].mov };
    const d = Math.abs(foe.x - x) + Math.abs(foe.y - y);
    if (d >= r.min && d <= r.max) threat += foe.atk;
  }
  return threat;
}

function tileScore(b, unit, x, y) {
  const t = terrainAt(b, x, y);
  let s = t.def * 2.2 + t.avo * 0.06;
  if (b.map.rows[y][x] === 'v') s -= 14;
  if (b.map.rows[y][x] === 's') s += unit.hp < unit.maxHp ? 6 : 2;
  if (b.map.rows[y][x] === 'g' && unit.side === 'player') s += 60;
  const foes = alive(b, unit.side === 'player' ? 'enemy' : 'player');
  const nearest = Math.min(...foes.map(f => Math.abs(f.x - x) + Math.abs(f.y - y)));
  s -= nearest * 2.1;
  const hurt = 1 - unit.hp / unit.maxHp;
  s -= exposure(b, unit, x, y) * (0.09 + hurt * 0.22);
  return s;
}

// Returns {moveTo:{x,y,path}|null, action:{kind, target?, tx, ty}|null}
export function planUnit(b, unit, rng) {
  const foes = alive(b, unit.side === 'player' ? 'enemy' : 'player');
  const tiles = [...reachable(b, unit).values()];
  let best = null;
  const consider = (score, moveTo, action) => {
    score += rng() * 0.6;
    if (!best || score > best.score) best = { score, moveTo, action };
  };

  for (const tile of tiles) {
    const base = tileScore(b, unit, tile.x, tile.y);
    const movedTiles = tile.path.length - 1;
    // plain wait on this tile
    consider(base - 2, tile, { kind: 'wait' });
    // attacks from this tile (forecast needs unit virtually there)
    const ox = unit.x, oy = unit.y;
    unit.x = tile.x; unit.y = tile.y;
    for (const foe of foes) {
      if (!canHit(b, unit, foe)) continue;
      const f = forecast(b, unit, foe);
      let s = base + (f.dmg * f.hit) / 100 * 3.4 + f.crit * 0.05;
      if (f.kills) s += 26 + foe.atk;
      if (foe.cls === 'cleric' || foe.cls === 'mage' || foe.cls === 'hexer') s += 4;
      if (f.counter) s -= (f.counterDmg * f.counterHit) / 100 * 1.5;
      consider(s, tile, { kind: 'attack', target: foe });
    }
    // healer: mend the most wounded ally in reach
    if (CLASSES[unit.cls].healer) {
      for (const ally of alive(b, unit.side)) {
        if (ally.hp >= ally.maxHp || dist(tile, ally) > 2) continue;
        consider(base + Math.min(14, ally.maxHp - ally.hp) * 2.2, tile, { kind: 'heal', target: ally });
      }
    }
    // abilities, when off cooldown
    if (unit.cd === 0) {
      if (unit.cls === 'knight' || unit.cls === 'brute') {
        if (exposure(b, unit, tile.x, tile.y) > 12) consider(base + 7, tile, { kind: 'ability', tx: tile.x, ty: tile.y });
      } else if (unit.cls === 'lancer') {
        for (const foe of foes) if (canHit(b, unit, foe)) {
          const f = forecast(b, unit, foe, { bonusDmg: movedTiles >= 3 ? 5 : 2 });
          consider(base + (f.dmg * f.hit) / 100 * 3.4 + (f.kills ? 26 : 0), tile, { kind: 'ability', tx: foe.x, ty: foe.y });
        }
      } else if (unit.cls === 'archer' || unit.cls === 'slinger' || unit.cls === 'mage' || unit.cls === 'hexer' || unit.cls === 'warlord') {
        for (const aim of abilityTiles(b, unit)) {
          let s = base - 1, hits = 0;
          for (const p of abilityArea(unit, aim.x, aim.y)) {
            const t = unitAt(b, p.x, p.y);
            if (!t || t.id === unit.id) continue;
            const f = forecast(b, unit, t, { scale: unit.cls === 'archer' || unit.cls === 'slinger' ? 0.6 : 1, noCounter: true });
            const v = (f.dmg * f.hit) / 100 * 3.4 + (f.kills ? 24 : 0);
            s += t.side !== unit.side ? v : -v * 1.6;
            if (t.side !== unit.side) hits++;
          }
          if (hits >= 2 || (hits === 1 && unit.cls !== 'archer' && unit.cls !== 'slinger')) {
            consider(s, tile, { kind: 'ability', tx: aim.x, ty: aim.y });
          }
        }
      }
    }
    unit.x = ox; unit.y = oy;
  }
  return best;
}
