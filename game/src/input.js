// Keyboard + mouse state, kept separate from the simulation so the world
// module can run headless in Node. The browser main loop feeds it events;
// the world only ever reads the plain `held` / `pressed` fields.
export function createInput() {
  return {
    held: new Set(),       // keys currently down, by e.code
    pressed: new Set(),    // keys pressed since the last frame was consumed
    mouseX: 480,
    mouseY: 300,
    mouseDown: false,
    mouseClicked: false,   // set on mousedown, cleared by consumeClicks()
    usingMouse: false,
  };
}

export function attachInput(input, target) {
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!input.held.has(e.code)) input.pressed.add(e.code);
    input.held.add(e.code);
  };
  const up = (e) => input.held.delete(e.code);
  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  target.addEventListener('blur', () => {
    input.held.clear();
    input.pressed.clear();
  });
  return () => {
    target.removeEventListener('keydown', down);
    target.removeEventListener('keyup', up);
  };
}

export function attachMouse(input, canvas) {
  const move = (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 960;
    input.mouseY = ((e.clientY - r.top) / r.height) * 540;
    input.usingMouse = true;
  };
  const down = (e) => {
    move(e);
    input.mouseDown = true;
    input.mouseClicked = true;
  };
  const up = () => { input.mouseDown = false; };
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mousedown', down);
  window.addEventListener('mouseup', up);
}

// True while the key is held, or was pressed this frame (for one-shot keys).
export function keyDown(input, code) {
  return input.held.has(code);
}

export function keyPressed(input, code) {
  return input.pressed.has(code);
}

// Call once per frame after the world has read the input.
export function endFrame(input) {
  input.pressed.clear();
  input.mouseClicked = false;
}
