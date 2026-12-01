// Beaconkeeper — keyboard and mouse input. The beam aims at the mouse the same
// frame it moves; arrow keys aim too, Space (or right click) fires a flare,
// P pauses, M mutes, R restarts, Enter starts. Nothing here touches game rules.
import { LIGHTHOUSE, VIEW } from './config.js';

export function createInput(canvas) {
  const input = {
    mouseX: VIEW.width / 2,
    mouseY: 60,
    mouseDown: false,
    firing: false,
    aimAngle: -Math.PI / 2,
    keyLeft: false,
    keyRight: false,
    pressed: new Set(), // keys pressed since last read, consumed by the game
    canvasX: 0,
    canvasY: 0,
    scale: 1,
  };

  function updateTransform() {
    const rect = canvas.getBoundingClientRect();
    input.scale = VIEW.width / rect.width;
    input.canvasX = rect.left;
    input.canvasY = rect.top;
  }
  updateTransform();
  window.addEventListener('resize', updateTransform);

  function pointFromEvent(event) {
    updateTransform();
    return {
      x: (event.clientX - input.canvasX) * input.scale,
      y: (event.clientY - input.canvasY) * input.scale,
    };
  }

  function aimAt(x, y) {
    input.mouseX = x;
    input.mouseY = y;
    input.aimAngle = Math.atan2(y - LIGHTHOUSE.y, x - LIGHTHOUSE.x);
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = pointFromEvent(event);
    aimAt(p.x, p.y);
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) {
      input.mouseDown = true;
      input.firing = true;
    }
    if (event.button === 2) input.pressed.add('flare');
    const p = pointFromEvent(event);
    aimAt(p.x, p.y);
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) {
      input.mouseDown = false;
      input.firing = false;
    }
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') input.keyLeft = true;
    if (key === 'arrowright' || key === 'd') input.keyRight = true;
    if (key === ' ') {
      input.pressed.add('flare');
      event.preventDefault();
    }
    if (key === 'enter') input.pressed.add('start');
    if (key === 'r') input.pressed.add('restart');
    if (key === 'p' || key === 'escape') input.pressed.add('pause');
    if (key === 'm') input.pressed.add('mute');
    if (key === 'arrowup' || key === 'arrowdown') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') input.keyLeft = false;
    if (key === 'arrowright' || key === 'd') input.keyRight = false;
  });

  // The game calls this once per frame; it returns and clears pressed keys.
  input.takePressed = function takePressed() {
    const out = input.pressed;
    input.pressed = new Set();
    return out;
  };
  return input;
}
