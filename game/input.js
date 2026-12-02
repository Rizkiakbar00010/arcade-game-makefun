// Beaconkeeper II: Stormlight — keyboard, mouse and touch. The keeper moves
// with WASD or the arrow keys, or by dragging anywhere on the field (mouse or
// touch): the keeper chases the drag point. Space fires a flare, 1/2/3 pick an
// upgrade card, P pauses, M mutes, R restarts, Enter starts. Pressed keys are
// queued and taken once per step, so a tap is never lost between frames.
import { VIEW } from './config.js';

export function createInput(canvas) {
  const input = {
    keyUp: false,
    keyDown: false,
    keyLeft: false,
    keyRight: false,
    dragging: false,
    dragX: 0,
    dragY: 0,
    mouseDown: false,
    pressed: new Set(),
    lastClick: null, // { x, y } in canvas pixels, consumed by takeClick()
    takePressed() {
      const out = new Set(input.pressed);
      input.pressed.clear();
      return out;
    },
    takeClick() {
      const click = input.lastClick;
      input.lastClick = null;
      return click;
    },
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  // Pointer events cover mouse and touch with one set of handlers.
  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPoint(event);
    input.mouseDown = true;
    input.lastClick = p;
    if (event.button === 2) {
      input.pressed.add('flare'); // right-click is a second way to flare
      return;
    }
    input.dragging = true;
    input.dragX = p.x;
    input.dragY = p.y;
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!input.dragging) return;
    const p = canvasPoint(event);
    input.dragX = p.x;
    input.dragY = p.y;
  });
  window.addEventListener('pointerup', () => {
    input.dragging = false;
    input.mouseDown = false;
  });
  window.addEventListener('pointercancel', () => {
    input.dragging = false;
    input.mouseDown = false;
  });
  // No context menu on right-click: it is a second way to fire a flare.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'ArrowUp' || event.code === 'KeyW') input.keyUp = true;
    else if (event.code === 'ArrowDown' || event.code === 'KeyS') input.keyDown = true;
    else if (event.code === 'ArrowLeft' || event.code === 'KeyA') input.keyLeft = true;
    else if (event.code === 'ArrowRight' || event.code === 'KeyD') input.keyRight = true;
    else if (event.code === 'Space') {
      input.pressed.add('flare');
      event.preventDefault();
    } else if (event.code === 'Enter') input.pressed.add('start');
    else if (event.code === 'KeyP' || event.code === 'Escape') input.pressed.add('pause');
    else if (event.code === 'KeyM') input.pressed.add('mute');
    else if (event.code === 'KeyR') input.pressed.add('restart');
    else if (event.code === 'Digit1' || event.code === 'Numpad1') input.pressed.add('choice1');
    else if (event.code === 'Digit2' || event.code === 'Numpad2') input.pressed.add('choice2');
    else if (event.code === 'Digit3' || event.code === 'Numpad3') input.pressed.add('choice3');
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'ArrowUp' || event.code === 'KeyW') input.keyUp = false;
    else if (event.code === 'ArrowDown' || event.code === 'KeyS') input.keyDown = false;
    else if (event.code === 'ArrowLeft' || event.code === 'KeyA') input.keyLeft = false;
    else if (event.code === 'ArrowRight' || event.code === 'KeyD') input.keyRight = false;
  });
  return input;
}
