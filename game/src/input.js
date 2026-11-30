// Emberfall — keyboard and mouse input.
// Keys: WASD / arrows to move, E to gather, Space to attack, Q bandage, F eat berry,
// 1-4 craft, 5-7 build, R restart. Mouse: click a resource to gather it, click a wolf to hit it,
// click a HUD button to craft / build / eat.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    click: null, // { x, y } in canvas pixels, consumed by main.js
    mouse: { x: 0, y: 0 },
    pressed: new Set(), // keys pressed since last frame, consumed by main.js
  };

  function keyName(e) {
    if (e.key === ' ') return 'Space';
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.key)) e.preventDefault();
    if (!e.repeat) input.pressed.add(k);
    input.keys.add(k);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(keyName(e));
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.click = { x: e.clientX - r.left, y: e.clientY - r.top, button: e.button };
  });
  window.addEventListener('blur', () => input.keys.clear());
  return input;
}

/** Movement direction from held keys, each axis -1..1. */
export function moveDirection(input) {
  const k = input.keys;
  let dx = 0;
  let dy = 0;
  if (k.has('a') || k.has('ArrowLeft')) dx -= 1;
  if (k.has('d') || k.has('ArrowRight')) dx += 1;
  if (k.has('w') || k.has('ArrowUp')) dy -= 1;
  if (k.has('s') || k.has('ArrowDown')) dy += 1;
  return { dx, dy };
}

/** True once for a key pressed since the last call to consumePresses. */
export function consumePresses(input) {
  const out = input.pressed;
  input.pressed = new Set();
  return out;
}

/** Take and clear the pending mouse click, if any. */
export function consumeClick(input) {
  const c = input.click;
  input.click = null;
  return c;
}
