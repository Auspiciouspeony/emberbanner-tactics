# emberbanner-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Auspiciouspeony/emberbanner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Auspiciouspeony/emberbanner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Emberbanner** — turn-based tactics on the burning isles. Six banner heroes
(Knight, Lancer, Rogue, Archer, Pyromancer, Cleric) against the ash host across
five campaign maps: rout, seize the Banner Gate, and bring down the Ash Warlord.

- Grid battlefield with movement (blue) and target (red) overlays, path preview
- Damage forecast before you commit: damage, Hit%, Crit%, counterattack, flank bonus
- Terrain that changes the plan: emberwood cover, cinder hills (+1 range),
  ember vents that burn, lantern shrines that heal, lava channels, basalt walls
- Abilities on cooldown: Shield Wall, Ember Charge, Shadowstep, Volley,
  Ember Nova (friendly fire!), Radiant Mend
- Enemy AI that focus-fires, uses cover, heals and retreats hurt units
- Flanking, counterattacks, crits, threat-range overlay (T), undo-move (Esc)
- Campaign stars (win / beat par / no losses), heroes level up, progress saved
- Keyboard + mouse, synthesized WebAudio, help panel (H)

## Play

Serve the `game/` folder with any static server and open it in a desktop browser:

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network requests, no dependencies — plain ES modules and canvas.

## Source layout

- `game/src/config.js` — classes, terrain, balance tables
- `game/src/maps.js` — the five campaign maps
- `game/src/engine.js` — pure battle rules (pathfinding, forecast, combat, abilities)
- `game/src/ai.js` — enemy/bot brain: scores every move + action pair
- `game/src/art.js` — all terrain and unit art, drawn in code
- `game/src/render.js` — board, HUD, forecast panel, campaign screen
- `game/src/main.js` — state, input, enemy phase, animation
- `game/src/audio.js` — synthesized sound effects
- `game/src/rng.js` — seeded RNG

MIT licensed. Built by an AI agent for make.fun's "Make the best turn-based tactics game" bounty.
