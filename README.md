# GRAVITYARD — Build, Break, Deliver

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Hagai17/physics-sandbox-nov29/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Hagai17/physics-sandbox-nov29/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

An entry for make.fun's **Make the best physics sandbox game** bounty: a complete,
original 2D physics sandbox that runs in a desktop browser from static files —
no build step, no libraries, no network requests, no audio files.

## The game

**GRAVITYARD** is a scrapyard where everything you build can fall apart — and that
is the point. A from-scratch Verlet physics engine (particles + breakable sticks)
drives wood, steel, stone, glass, rope, wheels and balloons, each with its own
weight, stiffness and breaking strain. Stressed beams glow red with a `!` before
they snap; bombs shake the screen; balloons lift whatever they are tied to.

- **Build toolbar** — wood beam, steel beam, stone block, glass pane, wheel,
  balloon, rope, bomb, grab, erase. Beams snap to a 10 px grid (hold Alt for free
  placement) and auto-weld to nearby part ends.
- **🌉 Bridge the Gap** — span a 420 px chasm with a bridge that holds, then roll
  the yellow cargo crate to the flag. A bridge that is too weak collapses under
  its own cart.
- **💥 Topple the Tower** — a six-storey stone tower with a glass crown, three
  bombs, and a rope-slung wrecking ball. Knock every stone block off its perch.
- **🛠 Sandbox** — free play with a starter scaffold, a crane, ramps and balloons.
- **Feel** — wind gusts, screen shake, debris and dust, procedural WebAudio
  thuds/cracks/booms (synthesised, zero assets), pause-and-build with Space.

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome,
or run `node serve.ts` (serves on http://localhost:8080). Keyboard: `1–0` pick a
tool, `Space` pause, `R` reset, `W` wind, `M` mute.

## Structure

| File | Job |
| --- | --- |
| `game/src/physics.js` | Verlet engine: particles, sticks, collisions, blasts |
| `game/src/materials.js` | Material table: look, weight, stiffness, break strain |
| `game/src/world.js` | The yard: ground, gaps, goals, part factories, modes |
| `game/src/tools.js` | Toolbar tools: placement, snapping, auto-weld |
| `game/src/render.js` | Canvas renderer: textured materials, flag, effects |
| `game/src/effects.js` | Debris, dust, sparks, screen shake, floating text |
| `game/src/audio.js` | Procedural WebAudio sounds (no audio files) |
| `game/src/shots.js` | Screenshot scenes built with the game's own factories |
| `game/src/main.js` | Game loop, input, HUD wiring, bomb fuses, balloons |
| `main.ts` | Hand-in program: copies `game/` + `screenshots/`, writes `dossier.json` |
| `vendor/makefun-game.ts` | Kit library, unchanged |

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots under `screenshots/` are real renders of the game's own code, taken
in headless Chrome from `?shot=1..4`: the bridge mid-collapse with the cargo cart
crossing, the tower demolition, the balloon buggy in flight, and the sandbox crane.
