// Lanterndeep level table: six sunken mazes, each harder for a reason —
// bigger, fewer loops, more seal keys, and wardens that hunt faster.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const MAZE_BOX = { x: 34, y: 94, w: 900, h: 592 };
export const PANEL_X = 958;
export const PANEL_W = 288;

export const LEVELS = [
  {
    name: 'Mossgate', cols: 17, rows: 11, keys: 1, stars: 5, wardens: 0,
    braid: 0.22, par: 40, turnstones: 0, wardenSpeed: 0,
    note: 'Learn the lantern. One seal key opens the way out.',
    palette: { deep: '#0a1f1c', floor: '#12332c', floorAlt: '#0f2b25', wall: '#2e6b52', wallHi: '#57a87b', glow: '#ffd98a', accent: '#7fe0b2' },
  },
  {
    name: 'Cistern Steps', cols: 19, rows: 13, keys: 1, stars: 6, wardens: 1,
    braid: 0.17, par: 55, turnstones: 0, wardenSpeed: 2.05,
    note: 'A warden walks the water. Caught costs ten seconds.',
    palette: { deep: '#0a1a26', floor: '#122c3d', floorAlt: '#0f2636', wall: '#2c5f7c', wallHi: '#5599bd', glow: '#ffd98a', accent: '#7fd4e0' },
  },
  {
    name: 'Bell Hollow', cols: 21, rows: 13, keys: 2, stars: 7, wardens: 1,
    braid: 0.14, par: 75, turnstones: 2, wardenSpeed: 2.35,
    note: 'Two seals, and turnstones that rotate shortcuts open. Press E beside one.',
    palette: { deep: '#1c1426', floor: '#2b1f3d', floorAlt: '#251a36', wall: '#5b4380', wallHi: '#8d6fc0', glow: '#ffd98a', accent: '#c9a7ff' },
  },
  {
    name: 'Thorn Gallery', cols: 23, rows: 15, keys: 2, stars: 8, wardens: 1,
    braid: 0.11, par: 95, turnstones: 2, wardenSpeed: 2.6,
    note: 'Fewer loops. A wrong turn is a long walk back.',
    palette: { deep: '#221114', floor: '#381c20', floorAlt: '#30171b', wall: '#7c3a42', wallHi: '#b45f68', glow: '#ffe3a1', accent: '#ff9d9d' },
  },
  {
    name: 'The Drowned Library', cols: 25, rows: 15, keys: 3, stars: 9, wardens: 2,
    braid: 0.09, par: 120, turnstones: 3, wardenSpeed: 2.7,
    note: 'Three seals among the stacks. Two wardens read over your shoulder.',
    palette: { deep: '#101c14', floor: '#1d3320', floorAlt: '#182b1b', wall: '#476b3a', wallHi: '#73995c', glow: '#ffd98a', accent: '#b7e07f' },
  },
  {
    name: 'The Sunken Crown', cols: 27, rows: 17, keys: 3, stars: 10, wardens: 2,
    braid: 0.07, par: 150, turnstones: 3, wardenSpeed: 2.9,
    note: 'The last maze. The crown door only opens for a full ring of seals.',
    palette: { deep: '#1a1608', floor: '#332a12', floorAlt: '#2b230f', wall: '#7c652c', wallHi: '#b99a4a', glow: '#ffe9a8', accent: '#ffd76a' },
  },
];

export const PLAYER_SPEED = 5.4;      // cells per second
export const PLAYER_RADIUS = 0.31;    // in cells
export const CATCH_PENALTY = 10;      // seconds added when a warden catches you
export const COMPASS_COST = 5;        // seconds added per compass reading
export const COMPASS_CHARGES = 3;
export const FLARE_CHARGES = 2;
export const STAR_POINTS = 100;
export const KEY_POINTS = 150;
export const CLEAR_POINTS = 500;

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
