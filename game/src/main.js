// Lanterndeep entry point: screens (title / play / paused / cleared),
// the fixed-step loop, and wiring keys, clicks and panel buttons to the
// world. Best campaign score is the only thing kept, in localStorage.

import { createAudio } from './audio.js';
import { LEVELS } from './config.js';
import { createInput } from './input.js';
import { bfsPath } from './pathfind.js';
import {
  CLEAR_NEXT, TITLE_START, cellAtPoint, drawScene, padDirectionAt, panelButtons,
} from './render.js';
import { parseShot, shotScene } from './shots.js';
import {
  createWorld, stepWorld, turnNearestStone, useCompass, useFlare, walkTo,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const shot = parseShot(window.location.search);

const state = {
  screen: 'title',
  world: createWorld(0, 1),
  levelIndex: 0,
  seed: 1,
  carriedScore: 0,
  muted: false,
  best: 0,
  optimalPath: null,
};
try {
  state.best = Number(window.localStorage.getItem('lanterndeep-best') || 0) || 0;
} catch {
  state.best = 0;
}

if (shot) {
  const scene = shotScene(shot.name, shot.seed);
  state.screen = scene.screen;
  state.world = scene.world;
  state.levelIndex = scene.world.levelIndex;
  state.optimalPath = scene.optimalPath || null;
}

function startLevel(levelIndex, carriedScore) {
  state.levelIndex = levelIndex;
  state.carriedScore = carriedScore;
  state.world = createWorld(levelIndex, state.seed + levelIndex * 101, carriedScore);
  state.optimalPath = null;
  state.screen = 'play';
}

function startCampaign() {
  state.seed = 1 + Math.floor(Math.random() * 100000);
  startLevel(0, 0);
}

function finishLevel() {
  state.screen = 'clear';
  state.optimalPath = bfsPath(state.world.maze, state.world.maze.start, state.world.maze.exit);
  if (state.world.levelIndex >= LEVELS.length - 1 && state.world.score > state.best) {
    state.best = state.world.score;
    try {
      window.localStorage.setItem('lanterndeep-best', String(state.best));
    } catch {
      // A browser that refuses storage still plays the whole game.
    }
  }
}

function nextAfterClear() {
  if (state.world.levelIndex >= LEVELS.length - 1) startCampaign();
  else startLevel(state.world.levelIndex + 1, state.world.score);
}

function drainEvents() {
  for (const event of state.world.events) {
    if (event !== 'step' || Math.random() < 0.5) audio.play(event);
  }
  state.world.events.length = 0;
}

function onKey(key) {
  audio.unlock();
  if (key === 'm') {
    state.muted = audio.toggleMute();
    return;
  }
  if (state.screen === 'title' && (key === 'enter' || key === ' ')) {
    audio.play('click');
    startCampaign();
    return;
  }
  if (state.screen === 'clear' && (key === 'enter' || key === ' ')) {
    audio.play('click');
    nextAfterClear();
    return;
  }
  if (key === 'p' || key === 'escape') {
    if (state.screen === 'play') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'play';
    return;
  }
  if (state.screen !== 'play') return;
  if (key === 'h') useCompass(state.world);
  else if (key === 'f') useFlare(state.world);
  else if (key === 'e') turnNearestStone(state.world);
  else if (key === 'r') startLevel(state.levelIndex, state.carriedScore);
  drainEvents();
}

function insideRect(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function onTap(x, y) {
  audio.unlock();
  if (state.screen === 'title') {
    if (insideRect(TITLE_START, x, y)) {
      audio.play('click');
      startCampaign();
    }
    return;
  }
  if (state.screen === 'clear') {
    if (insideRect(CLEAR_NEXT, x, y)) {
      audio.play('click');
      nextAfterClear();
    }
    return;
  }
  for (const button of panelButtons()) {
    if (!insideRect(button, x, y)) continue;
    if (button.id === 'compass' && state.screen === 'play') useCompass(state.world);
    else if (button.id === 'flare' && state.screen === 'play') useFlare(state.world);
    else if (button.id === 'pause') {
      if (state.screen === 'play') state.screen = 'paused';
      else if (state.screen === 'paused') state.screen = 'play';
    } else if (button.id === 'sound') state.muted = audio.toggleMute();
    drainEvents();
    return;
  }
  if (state.screen !== 'play') return;
  const cell = cellAtPoint(state.world, x, y);
  if (cell) walkTo(state.world, cell.x, cell.y);
}

const input = createInput(canvas, { onKey, onTap, padDirectionAt });

let last = performance.now();
let accumulator = 0;
function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shot && state.screen === 'play') {
    accumulator += elapsed;
    const step = 1 / 60;
    while (accumulator >= step) {
      stepWorld(state.world, step, input);
      accumulator -= step;
      if (state.world.finished) {
        finishLevel();
        break;
      }
    }
    drainEvents();
  }
  drawScene(ctx, state);
  if (shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for play-testing: the live state, nothing more.
window.__lanterndeep = state;
