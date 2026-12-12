// Screenshot scenes (?shot=play|start|deep|clear&seed=N): seeded worlds
// played by the autopilot under the real rules, frozen at the good moment.
// Same seed, same pixels — window.__shotReady tells the camera it is set.

import { playTowardsObjectives, settleShot, walkRoute } from './autopilot.js';
import { bfsPath } from './pathfind.js';
import { createWorld, turnNearestStone } from './world.js';

export function shotScene(name, seed) {
  if (name === 'start') {
    const world = createWorld(0, seed);
    playTowardsObjectives(world, { stars: 0, keys: 0, partialCells: 5 });
    world.message = '';
    world.floaters.length = 0;
    return { screen: 'title', world: settleShot(world) };
  }
  if (name === 'deep') {
    const world = createWorld(5, seed, 4200);
    playTowardsObjectives(world, { stars: 3, keys: 1, partialCells: 14 });
    return { screen: 'play', world: settleShot(world, { flare: true }) };
  }
  if (name === 'clear') {
    const world = createWorld(2, seed, 1600);
    playTowardsObjectives(world, { stars: 4, keys: 99, exit: true });
    const optimalPath = bfsPath(world.maze, world.maze.start, world.maze.exit);
    return { screen: 'clear', world: settleShot(world), optimalPath };
  }
  // The cover: Bell Hollow mid-run — one seal key carried, the second still
  // out there, a turnstone rotated open, the compass route glowing, the
  // warden closing in and the map about half filled.
  const world = createWorld(2, seed, 900);
  playTowardsObjectives(world, { stars: 2, keys: 1 });
  const stone = world.maze.turnstones[0];
  if (stone && !stone.open) {
    const keep = { x: world.player.x, y: world.player.y, cellX: world.player.cellX, cellY: world.player.cellY };
    world.player.x = stone.x + 0.5;
    world.player.y = stone.y + 0.5;
    world.player.cellX = stone.x;
    world.player.cellY = stone.y;
    turnNearestStone(world);
    world.player.x = keep.x;
    world.player.y = keep.y;
    world.player.cellX = keep.cellX;
    world.player.cellY = keep.cellY;
    world.player.path = null;
  }
  // Head for the exit for a while — the compass then has a real route to
  // draw back to the second seal key.
  const toExit = bfsPath(world.maze, { x: world.player.cellX, y: world.player.cellY }, world.maze.exit);
  if (toExit && toExit.length > 3) walkRoute(world, [toExit[Math.min(7, toExit.length - 2)]]);
  return { screen: 'play', world: settleShot(world, { compass: true }) };
}

export function parseShot(search) {
  const params = new URLSearchParams(search);
  const name = params.get('shot');
  if (!name) return null;
  const seed = Number(params.get('seed') || 1) || 1;
  return { name, seed };
}
