// Keyboard and mouse input, read once a frame: thrust directions, the mouse position in
// viewport coordinates (for aiming and clicking), and edge-triggered actions (fire, scan,
// confirm, pause, mute) so holding a key never repeats an action.
export const ACTION_FIRE = 1;
export const ACTION_SCAN = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_PAUSE = 8;
export const ACTION_MUTE = 16;

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, inside: false };
  let actions = 0;

  function codeOf(event) {
    return event.code;
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(codeOf(event));
    keys.add(codeOf(event));
  }

  function onKeyUp(event) {
    keys.delete(codeOf(event));
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
  }

  function onMouseDown(event) {
    if (event.button === 0) pressed.add('MouseFire');
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });

  function takeActions() {
    let next = 0;
    if (pressed.has('Space') || pressed.has('MouseFire')) next |= ACTION_FIRE;
    if (pressed.has('KeyE')) next |= ACTION_SCAN;
    if (pressed.has('Enter') || pressed.has('Space') || pressed.has('MouseFire')) next |= ACTION_CONFIRM;
    if (pressed.has('KeyP') || pressed.has('Escape')) next |= ACTION_PAUSE;
    if (pressed.has('KeyM')) next |= ACTION_MUTE;
    pressed.clear();
    actions = next;
    return next;
  }

  /** -1, 0 or 1 on each axis from WASD or the arrow keys. */
  function thrustDirection() {
    const left = keys.has('KeyA') || keys.has('ArrowLeft');
    const right = keys.has('KeyD') || keys.has('ArrowRight');
    const up = keys.has('KeyW') || keys.has('ArrowUp');
    const down = keys.has('KeyS') || keys.has('ArrowDown');
    return {
      x: (right ? 1 : 0) - (left ? 1 : 0),
      y: (down ? 1 : 0) - (up ? 1 : 0),
    };
  }

  function firing() {
    return keys.has('Space') || false;
  }

  return { takeActions, thrustDirection, firing, mouse, get actions() { return actions; } };
}
