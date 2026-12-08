// Keyboard and mouse state, kept as plain booleans the world reads each step.
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    // Held while a shot is being charged; released to strike.
    shootHeld: false,
    shootReleased: false,
    passPressed: false,
    sprint: false,
    // Any key or click that should advance a menu screen.
    confirmPressed: false,
    restartPressed: false,
    mouseX: 0,
    mouseY: 0,
    mouseClicked: false,
  };
}

const KEY_MAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
};

/** Wire the listeners; call once from main.js. */
export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    const field = KEY_MAP[event.code];
    if (field) {
      input[field] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      if (!event.repeat) input.shootHeld = true;
      event.preventDefault();
    } else if (event.code === 'KeyX' || event.code === 'KeyK') {
      if (!event.repeat) input.passPressed = true;
    } else if (event.code === 'Enter') {
      if (!event.repeat) input.confirmPressed = true;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) input.restartPressed = true;
    }
  });
  window.addEventListener('keyup', (event) => {
    const field = KEY_MAP[event.code];
    if (field) input[field] = false;
    if (event.code === 'Space') {
      input.shootHeld = false;
      input.shootReleased = true;
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.mouseClicked = true;
  });
  // Losing the window must not leave a key stuck down.
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.shootHeld = false;
    input.sprint = false;
  });
}

/** Edge-triggered flags are consumed once per step. */
export function consumeEdges(input) {
  input.shootReleased = false;
  input.passPressed = false;
  input.confirmPressed = false;
  input.restartPressed = false;
  input.mouseClicked = false;
}
