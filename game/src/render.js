// Drawing Lanterndeep: a dim sunken maze that lights where you have walked,
// a gold exit beacon you can always find, a map panel that fills in, and
// HUD chips that keep the timed, counted run in front of the player.

import { LEVELS, MAZE_BOX, PANEL_W, PANEL_X, VIEW_H, VIEW_W, formatTime } from './config.js';
import { WALL_E, WALL_N, WALL_S, WALL_W, cellIndex } from './maze.js';
import { exploredShare, nearestTurnstone, runClock } from './world.js';

export function mazeGeometry(world) {
  const cell = Math.floor(Math.min(MAZE_BOX.w / world.maze.cols, MAZE_BOX.h / world.maze.rows));
  const w = cell * world.maze.cols;
  const h = cell * world.maze.rows;
  return { cell, w, h, ox: MAZE_BOX.x + (MAZE_BOX.w - w) / 2, oy: MAZE_BOX.y + (MAZE_BOX.h - h) / 2 };
}

export function cellAtPoint(world, px, py) {
  const g = mazeGeometry(world);
  const x = Math.floor((px - g.ox) / g.cell);
  const y = Math.floor((py - g.oy) / g.cell);
  if (x < 0 || y < 0 || x >= world.maze.cols || y >= world.maze.rows) return null;
  return { x, y };
}

export const TITLE_START = { id: 'start', x: 440, y: 566, w: 400, h: 62 };
export const CLEAR_NEXT = { id: 'next', x: 490, y: 578, w: 300, h: 56 };

export function panelButtons() {
  return [
    { id: 'compass', x: PANEL_X + 16, y: 404, w: PANEL_W - 32, h: 46 },
    { id: 'flare', x: PANEL_X + 16, y: 458, w: PANEL_W - 32, h: 46 },
    { id: 'pause', x: PANEL_X + 16, y: 520, w: 76, h: 42 },
    { id: 'sound', x: PANEL_X + PANEL_W - 92, y: 520, w: 76, h: 42 },
  ];
}

const PAD = [
  { x: 0, y: -1, label: '▲', cx: PANEL_X + PANEL_W / 2, cy: 540 },
  { x: -1, y: 0, label: '◀', cx: PANEL_X + PANEL_W / 2 - 52, cy: 592 },
  { x: 1, y: 0, label: '▶', cx: PANEL_X + PANEL_W / 2 + 52, cy: 592 },
  { x: 0, y: 1, label: '▼', cx: PANEL_X + PANEL_W / 2, cy: 644 },
];

export function padDirectionAt(px, py) {
  for (const pad of PAD) {
    if (Math.abs(px - pad.cx) <= 24 && Math.abs(py - pad.cy) <= 24) return { x: pad.x, y: pad.y };
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, colour, align = 'left', weight = '600', font = 'system-ui, sans-serif') {
  ctx.fillStyle = colour;
  ctx.font = weight + ' ' + size + 'px ' + font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function drawBackground(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#0b1622');
  grad.addColorStop(0.55, world.level.palette.deep);
  grad.addColorStop(1, '#050b12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Drifting motes, fixed by index so a screenshot never changes.
  ctx.fillStyle = 'rgba(255,233,168,0.16)';
  for (let i = 0; i < 70; i++) {
    const x = (i * 173 + 41) % VIEW_W;
    const y = (i * 97 + 23) % VIEW_H;
    ctx.beginPath();
    ctx.arc(x, y, i % 5 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTopBar(ctx, state) {
  const { world } = state;
  text(ctx, '◆ LANTERNDEEP', 34, 30, 25, '#ffe9a8', 'left', '800', 'Georgia, serif');
  text(ctx, 'Level ' + (world.levelIndex + 1) + ' of ' + LEVELS.length + ' · ' + world.level.name,
    34, 60, 16, '#b9cdd8');
  const chips = [
    ['TIME', formatTime(runClock(world)) + ' / par ' + formatTime(world.level.par)],
    ['STEPS', String(world.steps)],
    ['SCORE', String(world.score)],
  ];
  chips.forEach(([label, value], i) => {
    const x = 606 + i * 216;
    ctx.fillStyle = 'rgba(10,24,36,0.88)';
    roundRect(ctx, x, 14, 204, 58, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.35)';
    ctx.stroke();
    text(ctx, label, x + 16, 32, 12, '#8fb4c7', 'left', '700');
    text(ctx, value, x + 16, 56, 23, '#ffffff', 'left', '800');
  });
  text(ctx, 'WASD / arrows walk · click a corridor to pathfind · H compass · F flare · E turnstone · P pause · M sound',
    34, 704, 14, '#7e9aab');
}

function drawFloorAndWalls(ctx, world, revealAll) {
  const g = mazeGeometry(world);
  const pal = world.level.palette;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#04101a';
  roundRect(ctx, g.ox - 10, g.oy - 10, g.w + 20, g.h + 20, 16);
  ctx.fill();
  ctx.restore();

  for (let y = 0; y < world.maze.rows; y++) {
    for (let x = 0; x < world.maze.cols; x++) {
      const seen = revealAll || world.seen.has(cellIndex(world.maze, x, y));
      ctx.fillStyle = seen
        ? ((x + y) % 2 ? pal.floor : pal.floorAlt)
        : ((x + y) % 2 ? '#0a1620' : '#08131c');
      ctx.fillRect(g.ox + x * g.cell, g.oy + y * g.cell, g.cell, g.cell);
      if (seen) {
        ctx.fillStyle = 'rgba(255,217,138,0.05)';
        ctx.fillRect(g.ox + x * g.cell, g.oy + y * g.cell, g.cell, g.cell);
      }
    }
  }

  const drawWallPass = (width, colourFor) => {
    ctx.lineCap = 'round';
    for (let y = 0; y < world.maze.rows; y++) {
      for (let x = 0; x < world.maze.cols; x++) {
        const walls = world.maze.walls[cellIndex(world.maze, x, y)];
        const seen = revealAll || world.seen.has(cellIndex(world.maze, x, y));
        ctx.strokeStyle = colourFor(seen);
        ctx.lineWidth = width;
        const px = g.ox + x * g.cell;
        const py = g.oy + y * g.cell;
        ctx.beginPath();
        if (walls & WALL_N) { ctx.moveTo(px, py); ctx.lineTo(px + g.cell, py); }
        if (walls & WALL_W) { ctx.moveTo(px, py); ctx.lineTo(px, py + g.cell); }
        if (y === world.maze.rows - 1 && walls & WALL_S) { ctx.moveTo(px, py + g.cell); ctx.lineTo(px + g.cell, py + g.cell); }
        if (x === world.maze.cols - 1 && walls & WALL_E) { ctx.moveTo(px + g.cell, py); ctx.lineTo(px + g.cell, py + g.cell); }
        ctx.stroke();
      }
    }
  };
  drawWallPass(Math.max(5, g.cell * 0.2), (seen) => (seen ? pal.wall : '#1d3446'));
  drawWallPass(Math.max(2, g.cell * 0.07), (seen) => (seen ? pal.wallHi : '#2a465c'));
  return g;
}

function pathPoints(world, g, cells) {
  return cells.map((c) => ({ x: g.ox + (c.x + 0.5) * g.cell, y: g.oy + (c.y + 0.5) * g.cell }));
}

function traceCells(ctx, cells, pointFor) {
  // A warden catch teleports the player to the gate; the trail must break
  // there instead of drawing a diagonal across the maze.
  ctx.beginPath();
  cells.forEach((cell, i) => {
    const p = pointFor(cell);
    const prev = cells[i - 1];
    const joined = prev && Math.abs(prev.x - cell.x) + Math.abs(prev.y - cell.y) === 1;
    if (i && joined) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  });
  ctx.stroke();
}

function drawTrailAndHint(ctx, world, g) {
  if (world.trail.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(94,234,255,0.85)';
    ctx.lineWidth = Math.max(3, g.cell * 0.11);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(94,234,255,0.8)';
    ctx.shadowBlur = 8;
    traceCells(ctx, world.trail, (c) => ({
      x: g.ox + (c.x + 0.5) * g.cell, y: g.oy + (c.y + 0.5) * g.cell,
    }));
    ctx.restore();
  }
  if (world.hintPath && world.time < world.hintUntil) {
    const pts = pathPoints(world, g, world.hintPath);
    ctx.save();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = Math.max(3, g.cell * 0.12);
    ctx.setLineDash([10, 7]);
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(255,215,106,0.9)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();
  }
}

function drawStar(ctx, cx, cy, r, colour) {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.shadowColor = colour;
  ctx.shadowBlur = 9;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 ? r * 0.45 : r;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawKey(ctx, cx, cy, r, colour = '#ffd76a') {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = Math.max(2.5, r * 0.24);
  ctx.shadowColor = colour;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(cx - r * 0.45, cy - r * 0.25, r * 0.48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.1, cy + r * 0.1);
  ctx.lineTo(cx + r * 0.85, cy + r * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.45, cy + r * 0.45);
  ctx.lineTo(cx + r * 0.85, cy + r * 0.35);
  ctx.moveTo(cx + r * 0.7, cy + r * 0.7);
  ctx.lineTo(cx + r * 1.05, cy + r * 0.6);
  ctx.stroke();
  ctx.restore();
}

function drawExit(ctx, world, g) {
  const { exit } = world.maze;
  const cx = g.ox + (exit.x + 0.5) * g.cell;
  const cy = g.oy + (exit.y + 0.5) * g.cell;
  const open = world.keysHeld >= world.level.keys;
  const pulse = 0.75 + Math.sin(world.time * 3.2) * 0.25;
  ctx.save();
  const beam = ctx.createLinearGradient(cx, g.oy - 6, cx, cy);
  beam.addColorStop(0, 'rgba(110,255,178,0)');
  beam.addColorStop(1, 'rgba(110,255,178,' + (0.34 * pulse) + ')');
  ctx.fillStyle = beam;
  ctx.fillRect(cx - g.cell * 0.22, g.oy - 6, g.cell * 0.44, cy - g.oy + 6);
  ctx.shadowColor = open ? '#6effb2' : '#ffd76a';
  ctx.shadowBlur = 22 * pulse;
  ctx.fillStyle = open ? '#123d2a' : '#3a2f12';
  ctx.strokeStyle = open ? '#6effb2' : '#ffd76a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - g.cell * 0.36, cy + g.cell * 0.42);
  ctx.lineTo(cx - g.cell * 0.36, cy - g.cell * 0.05);
  ctx.arc(cx, cy - g.cell * 0.05, g.cell * 0.36, Math.PI, 0);
  ctx.lineTo(cx + g.cell * 0.36, cy + g.cell * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = open ? 'rgba(190,255,220,0.95)' : 'rgba(255,233,168,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy + g.cell * 0.08, g.cell * 0.2, world.time * 2, world.time * 2 + Math.PI * 1.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy + g.cell * 0.08, g.cell * 0.11, -world.time * 2.6, -world.time * 2.6 + Math.PI * 1.3);
  ctx.stroke();
  text(ctx, open ? 'EXIT OPEN' : 'EXIT · SEALED', cx, cy - g.cell * 0.62, Math.max(11, g.cell * 0.34),
    open ? '#6effb2' : '#ffd76a', 'center', '800');
  for (let i = 0; i < world.level.keys; i++) {
    ctx.beginPath();
    ctx.arc(cx + (i - (world.level.keys - 1) / 2) * g.cell * 0.34, cy + g.cell * 0.58,
      Math.max(3, g.cell * 0.09), 0, Math.PI * 2);
    ctx.fillStyle = i < world.keysHeld ? '#ffd76a' : 'rgba(255,255,255,0.22)';
    ctx.fill();
  }
  ctx.restore();
}

function drawTurnstones(ctx, world, g) {
  const near = nearestTurnstone(world);
  for (const stone of world.maze.turnstones) {
    const cx = g.ox + ((stone.x + stone.nx) / 2 + 0.5) * g.cell;
    const cy = g.oy + ((stone.y + stone.ny) / 2 + 0.5) * g.cell;
    const r = g.cell * 0.42;
    ctx.save();
    ctx.shadowColor = '#c9a7ff';
    ctx.shadowBlur = stone.open ? 16 : 7;
    ctx.fillStyle = stone.open ? '#3d2a63' : '#241a3d';
    ctx.strokeStyle = '#c9a7ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    const spin = stone.open ? Math.PI / 2 : 0;
    ctx.strokeStyle = '#e6d7ff';
    ctx.lineWidth = 2.5;
    for (const offset of [0, Math.PI]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.62, spin + offset + 0.4, spin + offset + Math.PI * 0.82);
      ctx.stroke();
      const a = spin + offset + Math.PI * 0.82;
      const hx = cx + Math.cos(a) * r * 0.62;
      const hy = cy + Math.sin(a) * r * 0.62;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx - Math.cos(a - 0.55) * r * 0.34, hy - Math.sin(a - 0.55) * r * 0.34);
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx - Math.cos(a + 0.55) * r * 0.34, hy - Math.sin(a + 0.55) * r * 0.34);
      ctx.stroke();
    }
    ctx.fillStyle = stone.open ? '#6effb2' : '#c9a7ff';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    if (near && near.stone === stone) {
      text(ctx, 'E · TURN', cx, cy - r - 12, 12, '#e6d7ff', 'center', '800');
    }
    ctx.restore();
  }
}

function drawPickups(ctx, world, g) {
  for (const star of world.maze.stars) {
    if (star.taken) continue;
    const cx = g.ox + (star.x + 0.5) * g.cell;
    const cy = g.oy + (star.y + 0.5) * g.cell;
    drawStar(ctx, cx, cy, g.cell * 0.3, '#fff3b0');
  }
  for (const key of world.maze.keys) {
    if (key.taken) continue;
    const cx = g.ox + (key.x + 0.5) * g.cell;
    const cy = g.oy + (key.y + 0.5) * g.cell + Math.sin(world.time * 2.6 + key.x) * 2;
    ctx.save();
    ctx.fillStyle = 'rgba(255,215,106,0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, g.cell * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawKey(ctx, cx, cy, g.cell * 0.36);
    text(ctx, 'SEAL KEY', cx, cy - g.cell * 0.58, Math.max(10, g.cell * 0.3), '#ffd76a', 'center', '800');
  }
  const start = world.maze.start;
  text(ctx, 'START', g.ox + (start.x + 0.5) * g.cell, g.oy + (start.y + 0.5) * g.cell - g.cell * 0.34,
    Math.max(10, g.cell * 0.3), '#9fd8ff', 'center', '800');
}

function drawWarden(ctx, world, g, warden) {
  const cx = g.ox + warden.x * g.cell;
  const cy = g.oy + warden.y * g.cell;
  const r = g.cell * 0.36;
  ctx.save();
  if (warden.hunting) {
    ctx.strokeStyle = 'rgba(255,82,109,0.75)';
    ctx.fillStyle = 'rgba(255,82,109,0.10)';
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, g.cell * 1.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, '!', cx, cy - r - 16, 20, '#ff526d', 'center', '900');
  }
  ctx.shadowColor = 'rgba(255,82,109,0.75)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#1c0f1e';
  ctx.strokeStyle = '#ff526d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + r * 1.05);
  ctx.quadraticCurveTo(cx - r * 1.05, cy - r * 0.7, cx, cy - r * 1.15);
  ctx.quadraticCurveTo(cx + r * 1.05, cy - r * 0.7, cx + r, cy + r * 1.05);
  ctx.quadraticCurveTo(cx + r * 0.45, cy + r * 0.72, cx, cy + r * 1.05);
  ctx.quadraticCurveTo(cx - r * 0.45, cy + r * 0.72, cx - r, cy + r * 1.05);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff526d';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * r * 0.34, cy - r * 0.28, Math.max(2.2, r * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, 'WARDEN', cx, cy + r + 13, Math.max(10, g.cell * 0.3), '#ff8fa3', 'center', '800');
  ctx.restore();
}

function drawPlayer(ctx, world, g) {
  const player = world.player;
  const cx = g.ox + player.x * g.cell;
  const cy = g.oy + player.y * g.cell;
  const r = g.cell * 0.34;
  const bob = Math.sin(player.walkPhase) * g.cell * 0.045;
  ctx.save();
  const glowR = g.cell * (world.time < world.flareUntil ? 5.2 : 2.7);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowR);
  glow.addColorStop(0, 'rgba(255,220,150,0.42)');
  glow.addColorStop(0.45, 'rgba(255,205,120,0.16)');
  glow.addColorStop(1, 'rgba(255,205,120,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
  ctx.fill();
  if (world.time < player.invulnerableUntil && Math.floor(world.time * 9) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#14586b';
  ctx.strokeStyle = '#9fe8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.85, cy + r * 1.05 + bob);
  ctx.quadraticCurveTo(cx - r, cy - r * 0.75 + bob, cx, cy - r * 1.18 + bob);
  ctx.quadraticCurveTo(cx + r, cy - r * 0.75 + bob, cx + r * 0.85, cy + r * 1.05 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe3c2';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.42 + bob, r * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17323d';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * r * 0.17 + player.facing * r * 0.07, cy - r * 0.46 + bob, Math.max(1.8, r * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  const lx = cx + player.facing * r * 1.12;
  const ly = cy + r * 0.42 + bob;
  ctx.strokeStyle = '#8a6a2f';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx + player.facing * r * 0.55, cy + r * 0.1 + bob);
  ctx.lineTo(lx, ly - r * 0.42);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.shadowColor = '#ffd76a';
  ctx.shadowBlur = 16;
  roundRect(ctx, lx - r * 0.3, ly - r * 0.42, r * 0.6, r * 0.78, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#6b4d16';
  ctx.stroke();
  ctx.restore();
}

function drawParticlesAndFloaters(ctx, world, g) {
  for (const p of world.particles) {
    const age = (world.time - p.born) / p.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - age);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(g.ox + p.x * g.cell, g.oy + p.y * g.cell, 3.2 * (1 - age) + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const f of world.floaters) {
    const age = world.time - f.born;
    text(ctx, f.text, g.ox + f.x * g.cell, g.oy + f.y * g.cell - age * 34,
      16, f.colour, 'center', '900');
  }
}

function drawMinimap(ctx, world) {
  const box = { x: PANEL_X + 22, y: 142, w: PANEL_W - 44, h: 156 };
  const cell = Math.min(box.w / world.maze.cols, box.h / world.maze.rows);
  const w = cell * world.maze.cols;
  const h = cell * world.maze.rows;
  const ox = box.x + (box.w - w) / 2;
  const oy = box.y + (box.h - h) / 2;
  ctx.fillStyle = '#06121d';
  roundRect(ctx, box.x - 4, box.y - 4, box.w + 8, box.h + 8, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(143,180,199,0.35)';
  ctx.stroke();
  for (let y = 0; y < world.maze.rows; y++) {
    for (let x = 0; x < world.maze.cols; x++) {
      if (!world.seen.has(cellIndex(world.maze, x, y))) continue;
      ctx.fillStyle = '#274b63';
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  ctx.strokeStyle = 'rgba(94,234,255,0.9)';
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';
  traceCells(ctx, world.trail, (c) => ({
    x: ox + (c.x + 0.5) * cell, y: oy + (c.y + 0.5) * cell,
  }));
  for (const key of world.maze.keys) {
    if (!key.taken && world.seen.has(cellIndex(world.maze, key.x, key.y))) {
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(ox + (key.x + 0.5) * cell, oy + (key.y + 0.5) * cell, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const exit = world.maze.exit;
  ctx.save();
  ctx.translate(ox + (exit.x + 0.5) * cell, oy + (exit.y + 0.5) * cell);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#6effb2';
  ctx.shadowColor = '#6effb2';
  ctx.shadowBlur = 8;
  ctx.fillRect(-4.5, -4.5, 9, 9);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#5eeaff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + world.player.x * cell, oy + world.player.y * cell, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawPanel(ctx, state) {
  const { world } = state;
  ctx.fillStyle = 'rgba(8,20,32,0.92)';
  roundRect(ctx, PANEL_X, 94, PANEL_W, 592, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(143,180,199,0.3)';
  ctx.stroke();
  const explored = Math.round(exploredShare(world) * 100);
  text(ctx, 'MAP — fills as you explore', PANEL_X + 16, 116, 15, '#d7ecf5', 'left', '800');
  text(ctx, explored + '%', PANEL_X + PANEL_W - 16, 116, 16, '#5eeaff', 'right', '900');
  drawMinimap(ctx, world);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, PANEL_X + 16, 312, PANEL_W - 32, 9, 5);
  ctx.fill();
  ctx.fillStyle = '#5eeaff';
  roundRect(ctx, PANEL_X + 16, 312, (PANEL_W - 32) * exploredShare(world), 9, 5);
  ctx.fill();

  text(ctx, 'OBJECTIVE', PANEL_X + 16, 342, 12, '#8fb4c7', 'left', '800');
  for (let i = 0; i < world.level.keys; i++) {
    drawKey(ctx, PANEL_X + 34 + i * 42, 368, 15, i < world.keysHeld ? '#ffd76a' : 'rgba(255,255,255,0.25)');
  }
  text(ctx, world.keysHeld + '/' + world.level.keys + ' seal keys', PANEL_X + 34 + world.level.keys * 42, 368,
    15, '#ffffff', 'left', '700');
  drawStar(ctx, PANEL_X + 30, 392, 11, '#fff3b0');
  text(ctx, world.starsHeld + '/' + world.level.stars + ' stars · then reach the EXIT',
    PANEL_X + 50, 392, 15, '#ffffff', 'left', '700');

  const labels = {
    compass: '🧭 COMPASS  [H]   ' + '●'.repeat(world.compassLeft) + '○'.repeat(3 - world.compassLeft) + '  (+5s)',
    flare: '✦ FLARE  [F]   ' + '●'.repeat(world.flareLeft) + '○'.repeat(2 - world.flareLeft) + '  (reveals map)',
    pause: state.screen === 'paused' ? '▶ RESUME' : '❚❚ PAUSE',
    sound: state.muted ? 'SOUND OFF' : 'SOUND ON',
  };
  for (const button of panelButtons()) {
    const disabled = (button.id === 'compass' && world.compassLeft <= 0)
      || (button.id === 'flare' && world.flareLeft <= 0);
    ctx.fillStyle = disabled ? 'rgba(255,255,255,0.05)' : 'rgba(30,64,88,0.95)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 11);
    ctx.fill();
    ctx.strokeStyle = disabled ? 'rgba(255,255,255,0.12)' : 'rgba(94,234,255,0.45)';
    ctx.stroke();
    text(ctx, labels[button.id], button.x + button.w / 2, button.y + button.h / 2,
      button.w > 120 ? 16 : 13, disabled ? '#6d8798' : '#ffffff', 'center', '800');
  }
  for (const pad of PAD) {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(ctx, pad.cx - 23, pad.cy - 23, 46, 46, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.stroke();
    text(ctx, pad.label, pad.cx, pad.cy, 17, '#cfe6f2', 'center', '800');
  }
}

function drawMessage(ctx, world) {
  if (!world.message || world.time > world.messageUntil) return;
  ctx.save();
  ctx.font = '600 16px system-ui, sans-serif';
  const w = Math.min(860, ctx.measureText(world.message).width + 44);
  ctx.fillStyle = 'rgba(5,14,24,0.88)';
  roundRect(ctx, 34 + (900 - w) / 2, 640, w, 38, 19);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.4)';
  ctx.stroke();
  text(ctx, world.message, 34 + 900 / 2, 660, 16, '#f3e9cf', 'center', '600');
  ctx.restore();
}

function drawMazeScene(ctx, state, revealAll = false) {
  const { world } = state;
  const g = drawFloorAndWalls(ctx, world, revealAll);
  drawTrailAndHint(ctx, world, g);
  drawTurnstones(ctx, world, g);
  drawPickups(ctx, world, g);
  drawExit(ctx, world, g);
  for (const warden of world.wardens) drawWarden(ctx, world, g, warden);
  drawPlayer(ctx, world, g);
  drawParticlesAndFloaters(ctx, world, g);
  return g;
}

function drawTitle(ctx, state) {
  drawMazeScene(ctx, state);
  drawPanel(ctx, state);
  ctx.fillStyle = 'rgba(4,10,18,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'LANTERNDEEP', 470, 128, 74, '#ffe9a8', 'center', '900', 'Georgia, serif');
  text(ctx, 'THE SUNKEN MAZE', 470, 178, 24, '#5eeaff', 'center', '800');
  text(ctx, 'Six drowned mazes. Seal keys in the dead ends, wardens in the corridors,',
    470, 222, 19, '#e8f2f7', 'center', '600');
  text(ctx, 'and a gold way out that only opens for a full ring of keys.',
    470, 250, 19, '#e8f2f7', 'center', '600');

  ctx.fillStyle = 'rgba(8,22,36,0.94)';
  roundRect(ctx, 150, 292, 640, 238, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.45)';
  ctx.stroke();
  const lines = [
    ['WALK', 'WASD / arrows, touch pad, or click a corridor to pathfind'],
    ['EXPLORE', 'your lantern lights the maze; the map fills as you go'],
    ['SEAL KEYS', 'gold keys hide in dead ends — all of them open the EXIT'],
    ['WARDENS', 'red eyes hunt within six corridors; caught is +10 seconds'],
    ['TOOLS', 'H compass (+5s) · F flare · E rotates a turnstone'],
    ['SCORE', 'stars, keys, beating par; every step and second counts'],
  ];
  lines.forEach(([label, body], i) => {
    const y = 326 + i * 34;
    text(ctx, label, 182, y, 15, '#ffd76a', 'left', '900');
    text(ctx, body, 292, y, 15.5, '#e8f2f7', 'left', '600');
  });
  ctx.fillStyle = '#1d6b4f';
  roundRect(ctx, TITLE_START.x, TITLE_START.y, TITLE_START.w, TITLE_START.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#6effb2';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, '▶  ENTER THE MAZE  [Enter]', 640, TITLE_START.y + 32, 22, '#ffffff', 'center', '900');
  if (state.best > 0) text(ctx, 'Best campaign score: ' + state.best, 640, 656, 16, '#9fd8ff', 'center', '700');
}

function drawClear(ctx, state) {
  const { world } = state;
  const g = drawMazeScene(ctx, state, true);
  if (state.optimalPath) {
    const pts = pathPoints(world, g, state.optimalPath);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,215,106,0.95)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([9, 7]);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();
  }
  drawPanel(ctx, state);
  ctx.fillStyle = 'rgba(4,10,18,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Redraw both routes over the dim so the comparison survives the panel.
  drawTrailAndHint(ctx, world, g);
  if (state.optimalPath) {
    const pts = pathPoints(world, g, state.optimalPath);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,215,106,0.95)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([9, 7]);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();
  }
  const stats = world.finishStats;
  const last = world.levelIndex >= LEVELS.length - 1;
  ctx.fillStyle = 'rgba(8,22,36,0.90)';
  roundRect(ctx, 330, 108, 620, 448, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,255,178,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, last ? '👑 THE SUNKEN CROWN IS YOURS' : '✦ MAZE CLEARED ✦', 640, 152, 34,
    '#6effb2', 'center', '900', 'Georgia, serif');
  text(ctx, world.level.name + ' · cyan is your route, gold dashes are the shortest way',
    640, 190, 16, '#b9cdd8', 'center', '600');
  const rows = [
    ['Time', formatTime(stats.clock) + '  (par ' + formatTime(stats.par) + ')'],
    ['Steps counted', String(stats.steps)],
    ['Stars', stats.stars + ' / ' + stats.starsTotal + (stats.starBonus ? '  · full set +' + stats.starBonus : '')],
    ['Map explored', Math.round(stats.explored * 100) + '%'],
    ['Warden catches', String(stats.catches)],
    ['Clear bonus', '+' + stats.clearPoints + (stats.timeBonus ? '  · time bonus +' + stats.timeBonus : '')],
    ['Score', String(stats.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 238 + i * 38;
    text(ctx, label, 410, y, 18, '#8fb4c7', 'left', '700');
    text(ctx, value, 870, y, 19, '#ffffff', 'right', '800');
  });
  ctx.fillStyle = '#1d6b4f';
  roundRect(ctx, CLEAR_NEXT.x, CLEAR_NEXT.y, CLEAR_NEXT.w, CLEAR_NEXT.h, 15);
  ctx.fill();
  ctx.strokeStyle = '#6effb2';
  ctx.stroke();
  text(ctx, last ? '▶  PLAY AGAIN  [Enter]' : '▶  NEXT MAZE  [Enter]', 640, CLEAR_NEXT.y + 29,
    20, '#ffffff', 'center', '900');
}

export function drawScene(ctx, state) {
  drawBackground(ctx, state.world);
  drawTopBar(ctx, state);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  if (state.screen === 'clear') {
    drawClear(ctx, state);
    return;
  }
  drawMazeScene(ctx, state);
  drawPanel(ctx, state);
  drawMessage(ctx, state.world);
  if (state.screen === 'paused') {
    ctx.fillStyle = 'rgba(4,10,18,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'PAUSED', 640, 330, 54, '#ffe9a8', 'center', '900', 'Georgia, serif');
    text(ctx, 'P or the RESUME button to keep walking · R restarts this maze', 640, 382, 18, '#e8f2f7', 'center', '600');
  }
}
