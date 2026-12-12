# lanterndeep

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/penguinss789/lanterndeep/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/penguinss789/lanterndeep/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lanterndeep — The Sunken Maze.** Six procedurally grown mazes under a
drowned city. Your lantern lights the corridors you walk and the map panel
fills in as you explore; gold seal keys hide in the dead ends, and the way
out only opens for a full ring of them. Wardens hunt the corridors — caught
costs ten seconds — and every run is timed and step-counted against par.
Built for the make.fun competition
[best-maze-game-20261212-1200](https://make.fun/bounty/best-maze-game-20261212-1200).

## The game

- **Explore by lantern light.** Unexplored corridors stay dim, walked ones
  glow, your cyan trail shows every wrong turn, and the minimap fills in
  with an explored percentage.
- **Seal keys bend the route.** Keys sit in dead ends far from start and
  exit, so collecting them is a decision, not a decoration. The exit beacon
  is always visible; the door is not always open.
- **Wardens make wrong turns cost.** From the second maze a warden patrols,
  hunts within six corridors (red dashed ring), and walks you back to the
  gate for +10 seconds when it catches you.
- **Tools change the route.** A compass (H, three charges, +5s each) draws
  the true path to the next objective; a flare (F) reveals the map around
  you; turnstones (E, from level 3) rotate shortcut walls open — for you
  and for the warden.
- **Six mazes, harder for a reason.** Mossgate to The Sunken Crown: bigger
  grids, fewer braided loops, more seals, faster wardens. Stars, par times
  and a clear screen that lays your route against the shortest way.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080). No network, no build step.

| Input | Action |
| --- | --- |
| WASD / arrows | Walk |
| Mouse click | Pathfind to that corridor |
| Touch pad | Hold a direction (on-screen pad) |
| H | Compass — true route to the next objective (+5s) |
| F | Flare — reveal the map around you |
| E | Rotate a turnstone shortcut open or shut |
| P / Esc | Pause · R restart maze · M sound |

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

## Files

- `game/` — the playable game (plain canvas, no library): `index.html` plus
  `src/` split by job (`config`, `random`, `maze`, `pathfind`, `world`,
  `input`, `audio`, `render`, `autopilot`, `shots`, `main`).
- `screenshots/` — renders of the game itself: a Bell Hollow run mid-route,
  the title and how-to-play, The Sunken Crown, and a cleared maze with your
  route against the shortest way.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`.
- `shots.json` — the four screenshot scenes (`?shot=play|start|deep|clear&seed=1`).

## License

MIT — see `LICENSE`.
