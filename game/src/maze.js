// Maze growing: a recursive-backtracker perfect maze, then "braiding" —
// knocking through a few extra walls so loops exist and a wrong turn is a
// detour, not always a dead stop. Later levels braid less, so route choice
// matters more. Exit, seal keys, stars and wardens are placed by BFS
// distance so every objective is a real journey, never a neighbour.

import { mulberry32, pickFar, shuffled } from './random.js';
import { bfsDistances } from './pathfind.js';

export const WALL_N = 1;
export const WALL_E = 2;
export const WALL_S = 4;
export const WALL_W = 8;
export const DIRS = [
  { dx: 0, dy: -1, wall: WALL_N, opposite: WALL_S, name: 'north' },
  { dx: 1, dy: 0, wall: WALL_E, opposite: WALL_W, name: 'east' },
  { dx: 0, dy: 1, wall: WALL_S, opposite: WALL_N, name: 'south' },
  { dx: -1, dy: 0, wall: WALL_W, opposite: WALL_E, name: 'west' },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inside(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

export function openNeighbours(maze, x, y) {
  const walls = maze.walls[cellIndex(maze, x, y)];
  const out = [];
  for (const dir of DIRS) {
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!(walls & dir.wall) && inside(maze, nx, ny)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

function carvePerfectMaze(cols, rows, rng) {
  const walls = new Array(cols * rows).fill(15);
  const visited = new Array(cols * rows).fill(false);
  const stack = [{ x: 0, y: 0 }];
  visited[0] = true;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, x: cell.x + dir.dx, y: cell.y + dir.dy }))
      .filter((o) => o.x >= 0 && o.y >= 0 && o.x < cols && o.y < rows && !visited[o.y * cols + o.x]);
    if (!options.length) {
      stack.pop();
      continue;
    }
    const next = options[Math.floor(rng() * options.length)];
    walls[cell.y * cols + cell.x] &= ~next.dir.wall;
    walls[next.y * cols + next.x] &= ~next.dir.opposite;
    visited[next.y * cols + next.x] = true;
    stack.push({ x: next.x, y: next.y });
  }
  return walls;
}

function braidLoops(maze, fraction, rng) {
  // Open a share of the remaining interior walls, preferring dead ends:
  // a loop at a dead end turns a trap into a choice.
  const deadEnds = [];
  const others = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const open = openNeighbours(maze, x, y).length;
      (open === 1 ? deadEnds : others).push({ x, y });
    }
  }
  let budget = Math.round(maze.cols * maze.rows * fraction);
  for (const cell of [...shuffled(deadEnds, rng), ...shuffled(others, rng)]) {
    if (budget <= 0) break;
    const closed = DIRS.filter((dir) => {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      return inside(maze, nx, ny) && (maze.walls[cellIndex(maze, cell.x, cell.y)] & dir.wall);
    });
    if (!closed.length) continue;
    const dir = closed[Math.floor(rng() * closed.length)];
    maze.walls[cellIndex(maze, cell.x, cell.y)] &= ~dir.wall;
    maze.walls[cellIndex(maze, cell.x + dir.dx, cell.y + dir.dy)] &= ~dir.opposite;
    budget--;
  }
}

function farthestCell(distances, cols) {
  let best = 0;
  for (let i = 0; i < distances.length; i++) {
    if (distances[i] > distances[best]) best = i;
  }
  return { x: best % cols, y: Math.floor(best / cols), dist: distances[best] };
}

export function generateMaze(level, seed) {
  const rng = mulberry32(seed);
  const maze = {
    cols: level.cols,
    rows: level.rows,
    walls: carvePerfectMaze(level.cols, level.rows, rng),
    start: { x: 0, y: level.rows - 1 },
  };
  braidLoops(maze, level.braid, rng);

  const fromStart = bfsDistances(maze, maze.start);
  maze.exit = farthestCell(fromStart, maze.cols);
  const fromExit = bfsDistances(maze, maze.exit);

  // Seal keys hide in dead ends that are far from both start and exit,
  // so collecting them bends the route instead of decorating it.
  const deadEnds = [];
  const remote = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const i = cellIndex(maze, x, y);
      const score = Math.min(fromStart[i], fromExit[i]);
      if (score < 6) continue;
      if (openNeighbours(maze, x, y).length === 1) deadEnds.push({ x, y, score });
      else remote.push({ x, y, score });
    }
  }
  deadEnds.sort((a, b) => b.score - a.score);
  remote.sort((a, b) => b.score - a.score);
  const keyPool = [...deadEnds.slice(0, 14), ...remote.slice(0, 8)];
  maze.keys = pickFar(keyPool, rng, level.keys, 7).map(({ x, y }) => ({ x, y, taken: false }));

  const occupied = new Set([
    cellIndex(maze, maze.start.x, maze.start.y),
    cellIndex(maze, maze.exit.x, maze.exit.y),
    ...maze.keys.map((k) => cellIndex(maze, k.x, k.y)),
  ]);
  const starPool = remote.filter((c) => !occupied.has(cellIndex(maze, c.x, c.y)));
  maze.stars = pickFar(starPool, rng, level.stars, 4).map(({ x, y }) => ({ x, y, taken: false }));
  for (const star of maze.stars) occupied.add(cellIndex(maze, star.x, star.y));

  const wardenPool = remote.filter(
    (c) => !occupied.has(cellIndex(maze, c.x, c.y)) && fromStart[cellIndex(maze, c.x, c.y)] > 10,
  );
  maze.wardenSpawns = pickFar(wardenPool, rng, level.wardens, 9).map(({ x, y }) => ({ x, y }));

  // Turnstones sit in closed walls whose two sides are a long walk apart.
  // Rotating one open is a shortcut the player chooses; the maze underneath
  // stays solvable with every stone shut, so a stone can never trap a run.
  maze.turnstones = [];
  if (level.turnstones > 0) {
    const candidates = [];
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        for (const dir of [DIRS[1], DIRS[2]]) {
          const nx = x + dir.dx;
          const ny = y + dir.dy;
          if (!inside(maze, nx, ny)) continue;
          if (!(maze.walls[cellIndex(maze, x, y)] & dir.wall)) continue;
          const between = bfsDistances(maze, { x, y })[cellIndex(maze, nx, ny)];
          if (between >= 9) candidates.push({ x, y, nx, ny, dir, between });
        }
      }
    }
    candidates.sort((a, b) => b.between - a.between);
    for (const stone of shuffled(candidates.slice(0, 24), rng)) {
      if (maze.turnstones.length >= level.turnstones) break;
      const far = maze.turnstones.every(
        (s) => Math.abs(s.x - stone.x) + Math.abs(s.y - stone.y) >= 6,
      );
      if (far) maze.turnstones.push({ ...stone, open: false, spin: 0 });
    }
  }
  maze.solutionLength = maze.exit.dist;
  return maze;
}

export function wallSegments(maze) {
  // Every wall as a segment in cell coordinates, for circle collision.
  const segments = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const walls = maze.walls[cellIndex(maze, x, y)];
      if (walls & WALL_N) segments.push({ x1: x, y1: y, x2: x + 1, y2: y });
      if (walls & WALL_W) segments.push({ x1: x, y1: y, x2: x, y2: y + 1 });
      if (y === maze.rows - 1 && walls & WALL_S) segments.push({ x1: x, y1: y + 1, x2: x + 1, y2: y + 1 });
      if (x === maze.cols - 1 && walls & WALL_E) segments.push({ x1: x + 1, y1: y, x2: x + 1, y2: y + 1 });
    }
  }
  return segments;
}
