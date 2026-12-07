// Keyboard and mouse state, translated into match actions by main.js.
export function makeInput(canvas) {
  const keys = new Set();
  const mouse = { x: 1000, y: 385, down: false };
  const pressed = new Set();
  window.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
  });
  window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
  function toGame(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) / rect.width * canvas.width;
    mouse.y = (event.clientY - rect.top) / rect.height * canvas.height;
  }
  canvas.addEventListener('mousemove', toGame);
  canvas.addEventListener('mousedown', event => {
    toGame(event);
    if (event.button === 0) { mouse.down = true; pressed.add('mouse0'); }
    if (event.button === 2) pressed.add('mouse2');
  });
  window.addEventListener('mouseup', event => {
    if (event.button === 0 && mouse.down) { mouse.down = false; pressed.add('mouse0up'); }
  });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  return {
    mouse,
    axis() {
      return {
        x: (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0),
        y: (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0),
        sprint: keys.has('shift'),
      };
    },
    held(key) { return keys.has(key); },
    take(key) {
      if (!pressed.has(key)) return false;
      pressed.delete(key);
      return true;
    },
    clearPressed() { pressed.clear(); },
  };
}
