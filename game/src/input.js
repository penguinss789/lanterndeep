// Keyboard, mouse and touch: arrows/WASD walk, a click on a corridor
// pathfinds there, and the on-screen pad holds a direction for touch.

export function createInput(canvas, handlers) {
  const keys = new Set();
  const pad = { x: 0, y: 0 };
  const input = {
    get x() {
      let x = pad.x;
      if (keys.has('arrowleft') || keys.has('a')) x -= 1;
      if (keys.has('arrowright') || keys.has('d')) x += 1;
      return Math.max(-1, Math.min(1, x));
    },
    get y() {
      let y = pad.y;
      if (keys.has('arrowup') || keys.has('w')) y -= 1;
      if (keys.has('arrowdown') || keys.has('s')) y += 1;
      return Math.max(-1, Math.min(1, y));
    },
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    handlers.onKey(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  let padPointer = null;
  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    const padDir = handlers.padDirectionAt(point.x, point.y);
    if (padDir) {
      pad.x = padDir.x;
      pad.y = padDir.y;
      padPointer = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    handlers.onTap(point.x, point.y);
  });
  function releasePad(event) {
    if (event.pointerId === padPointer) {
      pad.x = 0;
      pad.y = 0;
      padPointer = null;
    }
  }
  canvas.addEventListener('pointerup', releasePad);
  canvas.addEventListener('pointercancel', releasePad);
  return input;
}
