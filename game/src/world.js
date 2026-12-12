// The run itself: smooth lantern movement with wall collision, a map that
// fills as you explore, seal keys, stars, hunting wardens, and a clock and
// step counter that make every wrong turn cost something visible.

import {
  CATCH_PENALTY, CLEAR_POINTS, COMPASS_CHARGES, COMPASS_COST, FLARE_CHARGES,
  KEY_POINTS, LEVELS, PLAYER_RADIUS, PLAYER_SPEED, STAR_POINTS,
} from './config.js';
import { cellIndex, generateMaze, wallSegments } from './maze.js';
import { bfsDistances, bfsPath, nearestObjective } from './pathfind.js';
import { hashSeed, mulberry32 } from './random.js';

export function createWorld(levelIndex, seed, carriedScore = 0) {
  const level = LEVELS[levelIndex];
  const maze = generateMaze(level, hashSeed(level.name + ':' + seed));
  const world = {
    levelIndex, level, maze, seed,
    segments: wallSegments(maze),
    rng: mulberry32(hashSeed('run:' + level.name + ':' + seed)),
    time: 0, penalty: 0, steps: 0,
    score: carriedScore, levelScore: 0,
    keysHeld: 0, starsHeld: 0, catches: 0,
    compassLeft: COMPASS_CHARGES, flareLeft: FLARE_CHARGES,
    hintPath: null, hintUntil: 0, flareUntil: 0,
    player: {
      x: maze.start.x + 0.5, y: maze.start.y + 0.5,
      cellX: maze.start.x, cellY: maze.start.y,
      facing: 1, walkPhase: 0, invulnerableUntil: 0, path: null,
    },
    wardens: maze.wardenSpawns.map((spawn) => ({
      x: spawn.x + 0.5, y: spawn.y + 0.5, spawn, path: null, repathAt: 0,
      patrolTarget: null, phase: 0, hunting: false,
    })),
    seen: new Set(), trail: [],
    particles: [], floaters: [], events: [],
    finished: false, finishStats: null, message: '', messageUntil: 0,
  };
  revealAround(world, maze.start.x, maze.start.y, 2);
  world.trail.push({ x: maze.start.x, y: maze.start.y });
  say(world, level.note, 4.5);
  return world;
}

export function runClock(world) {
  return world.time + world.penalty;
}

export function say(world, text, seconds = 3) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

function revealAround(world, cx, cy, radius) {
  const { maze } = world;
  for (let y = Math.max(0, cy - radius); y <= Math.min(maze.rows - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(maze.cols - 1, cx + radius); x++) {
      world.seen.add(cellIndex(maze, x, y));
    }
  }
}

export function exploredShare(world) {
  return world.seen.size / (world.maze.cols * world.maze.rows);
}

function pushOutOfWalls(world, body, radius) {
  for (const seg of world.segments) {
    const minX = Math.min(seg.x1, seg.x2) - radius;
    const maxX = Math.max(seg.x1, seg.x2) + radius;
    const minY = Math.min(seg.y1, seg.y2) - radius;
    const maxY = Math.max(seg.y1, seg.y2) + radius;
    if (body.x < minX || body.x > maxX || body.y < minY || body.y > maxY) continue;
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const lengthSq = dx * dx + dy * dy;
    let t = lengthSq ? ((body.x - seg.x1) * dx + (body.y - seg.y1) * dy) / lengthSq : 0;
    t = Math.max(0, Math.min(1, t));
    const nearX = seg.x1 + t * dx;
    const nearY = seg.y1 + t * dy;
    let pushX = body.x - nearX;
    let pushY = body.y - nearY;
    const dist = Math.hypot(pushX, pushY);
    if (dist >= radius) continue;
    if (dist < 0.0001) {
      pushX = dy;
      pushY = -dx;
      const n = Math.hypot(pushX, pushY) || 1;
      body.x += (pushX / n) * radius;
      body.y += (pushY / n) * radius;
    } else {
      body.x = nearX + (pushX / dist) * radius;
      body.y = nearY + (pushY / dist) * radius;
    }
  }
}

function burst(world, x, y, colour, count = 16) {
  for (let i = 0; i < count; i++) {
    const angle = world.rng() * Math.PI * 2;
    const speed = 0.8 + world.rng() * 2.2;
    world.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.6,
      born: world.time, life: 0.55 + world.rng() * 0.5, colour,
    });
  }
}

function floater(world, x, y, text, colour) {
  world.floaters.push({ x, y, text, colour, born: world.time });
}

function addScore(world, points, x, y, label) {
  world.score += points;
  world.levelScore += points;
  floater(world, x, y, label, '#ffe9a8');
}

export function useCompass(world) {
  if (world.finished || world.compassLeft <= 0) return false;
  const from = { x: world.player.cellX, y: world.player.cellY };
  const objective = nearestObjective(world.maze, from, world.keysHeld, world.level.keys);
  const path = bfsPath(world.maze, from, objective);
  if (!path) return false;
  world.compassLeft--;
  world.penalty += COMPASS_COST;
  world.hintPath = path;
  world.hintUntil = world.time + 4;
  for (const cell of path) world.seen.add(cellIndex(world.maze, cell.x, cell.y));
  floater(world, world.player.x, world.player.y - 0.7, '+' + COMPASS_COST + 's COMPASS', '#9fd8ff');
  say(world, objective.kind === 'key'
    ? 'The compass needle settles on a seal key, ' + objective.dist
      + (objective.dist === 1 ? ' corridor' : ' corridors') + ' away.'
    : 'The ring is full. The compass points at the way out.', 3.5);
  world.events.push('compass');
  return true;
}

export function useFlare(world) {
  if (world.finished || world.flareLeft <= 0) return false;
  world.flareLeft--;
  world.flareUntil = world.time + 1.2;
  revealAround(world, world.player.cellX, world.player.cellY, 5);
  burst(world, world.player.x, world.player.y, '#bfe9ff', 26);
  say(world, 'A flare blooms. The map remembers what the light touched.', 3);
  world.events.push('flare');
  return true;
}

export function nearestTurnstone(world) {
  let best = null;
  for (const stone of world.maze.turnstones) {
    const cx = (stone.x + stone.nx) / 2 + 0.5;
    const cy = (stone.y + stone.ny) / 2 + 0.5;
    const dist = Math.hypot(world.player.x - cx, world.player.y - cy);
    if (dist < 1.35 && (!best || dist < best.dist)) best = { stone, cx, cy, dist };
  }
  return best;
}

export function turnNearestStone(world) {
  // Rotating a turnstone opens or shuts its shortcut wall. The base maze
  // is connected either way, so this is pure route choice, never a trap.
  const near = nearestTurnstone(world);
  if (!near || world.finished) return false;
  const { stone } = near;
  const a = cellIndex(world.maze, stone.x, stone.y);
  const b = cellIndex(world.maze, stone.nx, stone.ny);
  if (stone.open) {
    world.maze.walls[a] |= stone.dir.wall;
    world.maze.walls[b] |= stone.dir.opposite;
    stone.open = false;
  } else {
    world.maze.walls[a] &= ~stone.dir.wall;
    world.maze.walls[b] &= ~stone.dir.opposite;
    stone.open = true;
  }
  stone.spin = world.time;
  world.segments = wallSegments(world.maze);
  world.player.path = null;
  for (const warden of world.wardens) {
    warden.path = null;
    warden.repathAt = 0;
  }
  burst(world, near.cx, near.cy, '#c9a7ff', 20);
  floater(world, near.cx, near.cy - 0.6, stone.open ? 'TURNSTONE OPEN' : 'TURNSTONE SHUT', '#c9a7ff');
  say(world, stone.open
    ? 'The turnstone grinds round. A shortcut stands open — for you, and for the warden.'
    : 'The turnstone grinds shut. The long way is the only way again.', 3.5);
  world.events.push('turnstone');
  return true;
}

export function walkTo(world, cellX, cellY) {
  if (world.finished) return false;
  const from = { x: world.player.cellX, y: world.player.cellY };
  const path = bfsPath(world.maze, from, { x: cellX, y: cellY });
  if (!path || path.length < 2) return false;
  world.player.path = path.slice(1);
  return true;
}

function followPath(body, dt, speed) {
  if (!body.path || !body.path.length) return false;
  const target = body.path[0];
  const tx = target.x + 0.5;
  const ty = target.y + 0.5;
  const dx = tx - body.x;
  const dy = ty - body.y;
  const dist = Math.hypot(dx, dy);
  const step = speed * dt;
  if (dist <= Math.max(step, 0.03)) {
    body.x = tx;
    body.y = ty;
    body.path.shift();
  } else {
    body.x += (dx / dist) * step;
    body.y += (dy / dist) * step;
  }
  return true;
}

function movePlayer(world, dt, input) {
  const player = world.player;
  let mx = input.x;
  let my = input.y;
  if (mx !== 0 || my !== 0) {
    player.path = null;
    const n = Math.hypot(mx, my);
    mx /= n;
    my /= n;
    player.x += mx * PLAYER_SPEED * dt;
    player.y += my * PLAYER_SPEED * dt;
    if (mx !== 0) player.facing = Math.sign(mx);
    player.walkPhase += dt * 11;
  } else if (followPath(player, dt, PLAYER_SPEED)) {
    player.walkPhase += dt * 11;
    const target = player.path && player.path[0];
    if (target && target.x + 0.5 !== player.x) player.facing = Math.sign(target.x + 0.5 - player.x);
  }
  pushOutOfWalls(world, player, PLAYER_RADIUS);
  player.x = Math.max(PLAYER_RADIUS, Math.min(world.maze.cols - PLAYER_RADIUS, player.x));
  player.y = Math.max(PLAYER_RADIUS, Math.min(world.maze.rows - PLAYER_RADIUS, player.y));

  const cellX = Math.floor(player.x);
  const cellY = Math.floor(player.y);
  if (cellX !== player.cellX || cellY !== player.cellY) {
    player.cellX = cellX;
    player.cellY = cellY;
    world.steps++;
    world.trail.push({ x: cellX, y: cellY });
    if (world.trail.length > 900) world.trail.shift();
    revealAround(world, cellX, cellY, 2);
    world.events.push('step');
  }
}

function collectPickups(world) {
  const { player, maze } = world;
  for (const key of maze.keys) {
    if (!key.taken && Math.hypot(player.x - key.x - 0.5, player.y - key.y - 0.5) < 0.55) {
      key.taken = true;
      world.keysHeld++;
      addScore(world, KEY_POINTS, key.x + 0.5, key.y, 'SEAL KEY +' + KEY_POINTS);
      burst(world, key.x + 0.5, key.y + 0.5, '#ffd76a', 22);
      world.events.push('key');
      say(world, world.keysHeld >= world.level.keys
        ? 'The ring is full — the way out stands open. Follow the gold light.'
        : 'Seal key ' + world.keysHeld + ' of ' + world.level.keys + '. The exit stays shut.', 3.5);
    }
  }
  for (const star of maze.stars) {
    if (!star.taken && Math.hypot(player.x - star.x - 0.5, player.y - star.y - 0.5) < 0.5) {
      star.taken = true;
      world.starsHeld++;
      addScore(world, STAR_POINTS, star.x + 0.5, star.y, '+' + STAR_POINTS);
      burst(world, star.x + 0.5, star.y + 0.5, '#fff3b0', 14);
      world.events.push('star');
    }
  }
}

function moveWardens(world, dt) {
  const { maze, player } = world;
  for (const warden of world.wardens) {
    const wardenCell = { x: Math.floor(warden.x), y: Math.floor(warden.y) };
    const distances = bfsDistances(maze, wardenCell);
    const playerDist = distances[cellIndex(maze, player.cellX, player.cellY)];
    warden.hunting = playerDist >= 0 && playerDist <= 6;
    if (world.time >= warden.repathAt || !warden.path || !warden.path.length) {
      warden.repathAt = world.time + 0.45;
      let target;
      if (warden.hunting) {
        target = { x: player.cellX, y: player.cellY };
      } else if (!warden.patrolTarget
        || (wardenCell.x === warden.patrolTarget.x && wardenCell.y === warden.patrolTarget.y)) {
        const far = [];
        for (let i = 0; i < distances.length; i++) {
          if (distances[i] >= 8 && distances[i] <= 18) far.push(i);
        }
        const at = far.length ? far[Math.floor(world.rng() * far.length)] : 0;
        warden.patrolTarget = { x: at % maze.cols, y: Math.floor(at / maze.cols) };
        target = warden.patrolTarget;
      } else {
        target = warden.patrolTarget;
      }
      const path = bfsPath(maze, wardenCell, target);
      warden.path = path ? path.slice(1) : null;
    }
    const speed = world.level.wardenSpeed * (warden.hunting ? 1.0 : 0.8);
    if (followPath(warden, dt, speed)) warden.phase += dt * 7;
    pushOutOfWalls(world, warden, 0.3);

    const caught = Math.hypot(player.x - warden.x, player.y - warden.y) < 0.44;
    if (caught && world.time >= player.invulnerableUntil && !world.finished) {
      world.catches++;
      world.penalty += CATCH_PENALTY;
      player.x = maze.start.x + 0.5;
      player.y = maze.start.y + 0.5;
      player.cellX = maze.start.x;
      player.cellY = maze.start.y;
      player.path = null;
      player.invulnerableUntil = world.time + 3;
      // The warden returns to its post, so one catch cannot chain into three.
      warden.x = warden.spawn.x + 0.5;
      warden.y = warden.spawn.y + 0.5;
      warden.path = null;
      warden.patrolTarget = null;
      warden.repathAt = world.time + 1;
      burst(world, player.x, player.y, '#ff9d9d', 24);
      floater(world, player.x, player.y - 0.8, 'CAUGHT +' + CATCH_PENALTY + 's', '#ff9d9d');
      say(world, 'The warden puts out your lantern and walks you back to the gate. +' + CATCH_PENALTY + ' seconds.', 4);
      world.events.push('caught');
    }
  }
}

function checkExit(world) {
  const { player, maze } = world;
  const atExit = Math.hypot(player.x - maze.exit.x - 0.5, player.y - maze.exit.y - 0.5) < 0.52;
  if (!atExit || world.finished) return;
  if (world.keysHeld < world.level.keys) {
    if (!world.exitWarnedAt || world.time - world.exitWarnedAt > 4) {
      world.exitWarnedAt = world.time;
      say(world, 'The way out is sealed. It wants ' + world.level.keys + ' seal keys; you carry ' + world.keysHeld + '.', 3.5);
      world.events.push('sealed');
    }
    return;
  }
  world.finished = true;
  const clock = runClock(world);
  const timeBonus = Math.max(0, Math.round((world.level.par - clock) * 10));
  const starBonus = world.starsHeld === world.level.stars ? 250 : 0;
  const gained = CLEAR_POINTS + timeBonus + starBonus;
  world.score += gained;
  world.levelScore += gained;
  world.finishStats = {
    clock, steps: world.steps, stars: world.starsHeld, starsTotal: world.level.stars,
    keys: world.keysHeld, catches: world.catches, explored: exploredShare(world),
    clearPoints: CLEAR_POINTS, timeBonus, starBonus, gained,
    score: world.score, par: world.level.par,
  };
  burst(world, maze.exit.x + 0.5, maze.exit.y + 0.5, '#ffe9a8', 46);
  world.events.push('clear');
}

export function stepWorld(world, dt, input) {
  if (world.finished) {
    world.time += dt;
    return;
  }
  world.time += dt;
  movePlayer(world, dt, input);
  collectPickups(world);
  moveWardens(world, dt);
  checkExit(world);
  world.particles = world.particles.filter((p) => world.time - p.born < p.life);
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 2.4 * dt;
  }
  world.floaters = world.floaters.filter((f) => world.time - f.born < 1.6);
}
