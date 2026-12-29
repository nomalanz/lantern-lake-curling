// Raw keyboard, mouse and wheel state in the game's logical 1280x720 coordinates: which keys are
// held, which were pressed since the last frame, where the pointer is, the clicks and the wheel
// notches. The browser's own Space, arrow and right-click behaviour is held back over the game.

const HELD_BACK = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

/** Listen on `canvas`; `toLogical(clientX, clientY)` maps page pixels to logical ones; `onGesture` fires on every key or click. */
export function createInputDevices(canvas, toLogical, onGesture) {
  const held = new Set();
  const pressed = [];
  const clicks = [];
  const mouse = { x: 640, y: 360, left: false, right: false, moved: false };
  let wheel = 0;

  window.addEventListener('keydown', (event) => {
    if (HELD_BACK.has(event.code)) event.preventDefault();
    if (!event.repeat) pressed.push(event.code);
    held.add(event.code);
    onGesture();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    mouse.left = false;
    mouse.right = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.moved = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    if (event.button === 0) mouse.left = true;
    if (event.button === 2) mouse.right = true;
    clicks.push({ button: event.button, x: p.x, y: p.y });
    canvas.setPointerCapture?.(event.pointerId);
    onGesture();
  });
  canvas.addEventListener('pointerup', (event) => {
    if (event.button === 0) mouse.left = false;
    if (event.button === 2) mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      wheel += Math.sign(event.deltaY);
    },
    { passive: false },
  );

  return {
    mouse,
    isHeld: (code) => held.has(code),
    takePressed: () => pressed.splice(0),
    takeClicks: () => clicks.splice(0),
    takeWheel: () => {
      const notches = wheel;
      wheel = 0;
      return notches;
    },
    takeMoved: () => {
      const moved = mouse.moved;
      mouse.moved = false;
      return moved;
    },
  };
}
