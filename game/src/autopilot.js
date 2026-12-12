// A solver that plays by the real rules: it pathfinds to seal keys, stars
// and the exit and walks there through stepWorld, so screenshot scenes are
// genuine mid-run states — trail, explored map, timer and all.

import { bfsPath } from './pathfind.js';
import { stepWorld, useCompass, useFlare, walkTo } from './world.js';

const DT = 1 / 60;
const IDLE = { x: 0, y: 0 };

export function walkRoute(world, targets, maxSeconds = 240) {
  let elapsed = 0;
  for (const target of targets) {
    if (world.finished || elapsed > maxSeconds) break;
    // A warden catch sends the player back to the gate and clears the path;
    // a real player would set out again, so the autopilot does too.
    for (let attempt = 0; attempt < 6 && !world.finished; attempt++) {
      if (world.player.cellX === target.x && world.player.cellY === target.y) break;
      walkTo(world, target.x, target.y);
      let guard = 0;
      while (world.player.path && world.player.path.length && guard < 60 * 90) {
        stepWorld(world, DT, IDLE);
        elapsed += DT;
        guard++;
        if (world.finished) break;
      }
    }
  }
  return elapsed;
}

export function nearestUntaken(world, items) {
  const from = { x: world.player.cellX, y: world.player.cellY };
  let best = null;
  for (const item of items) {
    if (item.taken) continue;
    const path = bfsPath(world.maze, from, item);
    if (path && (!best || path.length < best.path.length)) best = { item, path };
  }
  return best;
}

export function playTowardsObjectives(world, options = {}) {
  const { keys = 99, stars = 0, exit = false, partialCells = 0 } = options;
  for (let i = 0; i < stars; i++) {
    const next = nearestUntaken(world, world.maze.stars);
    if (!next) break;
    walkRoute(world, [next.item]);
  }
  for (let i = 0; i < keys; i++) {
    const next = nearestUntaken(world, world.maze.keys);
    if (!next) break;
    walkRoute(world, [next.item]);
  }
  if (exit) {
    walkRoute(world, [world.maze.exit]);
  } else if (partialCells > 0) {
    const next = nearestUntaken(world, world.maze.keys) || { item: world.maze.exit };
    const from = { x: world.player.cellX, y: world.player.cellY };
    const path = bfsPath(world.maze, from, next.item);
    if (path && path.length > 2) {
      const stop = path[Math.min(partialCells, path.length - 2)];
      walkRoute(world, [stop]);
    }
  }
  return world;
}

export function settleShot(world, options = {}) {
  if (options.flare) useFlare(world);
  if (options.compass) useCompass(world);
  world.events.length = 0;
  return world;
}
