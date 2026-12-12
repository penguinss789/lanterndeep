// Breadth-first search over open corridors. One routine powers the
// compass hint, click-to-walk, warden hunting and the screenshot autopilot,
// so every route the game shows is a route the player could really walk.

import { cellIndex, openNeighbours } from './maze.js';

export function bfsDistances(maze, from) {
  const distances = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [from];
  distances[cellIndex(maze, from.x, from.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const d = distances[cellIndex(maze, cell.x, cell.y)];
    for (const next of openNeighbours(maze, cell.x, cell.y)) {
      const i = cellIndex(maze, next.x, next.y);
      if (distances[i] === -1) {
        distances[i] = d + 1;
        queue.push(next);
      }
    }
  }
  return distances;
}

export function bfsPath(maze, from, to) {
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const cameFrom = new Array(maze.cols * maze.rows).fill(-2);
  const queue = [from];
  cameFrom[cellIndex(maze, from.x, from.y)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell.x === to.x && cell.y === to.y) break;
    for (const next of openNeighbours(maze, cell.x, cell.y)) {
      const i = cellIndex(maze, next.x, next.y);
      if (cameFrom[i] === -2) {
        cameFrom[i] = cellIndex(maze, cell.x, cell.y);
        queue.push(next);
      }
    }
  }
  const target = cellIndex(maze, to.x, to.y);
  if (cameFrom[target] === -2) return null;
  const path = [];
  for (let at = target; at !== -1; at = cameFrom[at]) {
    path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
  }
  return path.reverse();
}

export function nearestObjective(maze, from, keysHeld, keysNeeded) {
  // The compass points at the next thing the run actually needs:
  // an unclaimed seal key first, the exit once the ring is full.
  const distances = bfsDistances(maze, from);
  let best = null;
  if (keysHeld < keysNeeded) {
    for (const key of maze.keys) {
      if (key.taken) continue;
      const d = distances[cellIndex(maze, key.x, key.y)];
      if (d >= 0 && (!best || d < best.dist)) best = { x: key.x, y: key.y, dist: d, kind: 'key' };
    }
  }
  if (!best) {
    best = {
      x: maze.exit.x, y: maze.exit.y,
      dist: distances[cellIndex(maze, maze.exit.x, maze.exit.y)], kind: 'exit',
    };
  }
  return best;
}
