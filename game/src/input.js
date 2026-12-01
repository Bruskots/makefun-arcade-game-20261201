// VOID SWARM — input.js
// Keyboard + mouse state, kept in one place so the game loop only ever
// reads clean booleans and a mouse position in arena coordinates.

export function createInput(canvas) {
  const keys = new Set();
  // Edge-trigger queue: a quick tap (keydown + keyup between two frames)
  // must still register as a press, so keydown records it separately
  // from the held-key set.
  const pressedQueue = new Set();
  const mouse = { x: canvas.width / 2, y: canvas.height / 2, down: false };

  // Keys the game cares about; everything else passes through untouched.
  const GAME_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Space', 'KeyP', 'Escape', 'KeyM', 'KeyR', 'Enter',
  ]);

  function onKeyDown(e) {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) {
      keys.add(e.code);
      pressedQueue.add(e.code);
    }
  }
  function onKeyUp(e) { keys.delete(e.code); }
  function onBlur() { keys.clear(); pressedQueue.clear(); mouse.down = false; }

  function updateMouse(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  }
  function onMouseMove(e) { updateMouse(e); }
  function onMouseDown(e) {
    updateMouse(e);
    if (e.button === 0) mouse.down = true;
  }
  function onMouseUp(e) { if (e.button === 0) mouse.down = false; }
  function onContextMenu(e) { e.preventDefault(); }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  // Movement vector from WASD / arrows, normalised.
  function moveVector() {
    let x = 0, y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { const inv = 1 / Math.hypot(x, y); x *= inv; y *= inv; }
    return { x, y };
  }

  return {
    keys,
    mouse,
    moveVector,
    isDown: (code) => keys.has(code),
    firing: () => mouse.down || keys.has('Space'),
    // One-shot edge trigger: true once per physical press, even for a tap
    // shorter than one frame.
    pressed(code) {
      if (pressedQueue.has(code)) { pressedQueue.delete(code); return true; }
      return false;
    },
  };
}
