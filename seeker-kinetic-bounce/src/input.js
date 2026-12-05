// Pointer and keyboard as a queue of actions. main.js decides what an action means on each screen.
// onAction is called as soon as an action is queued, still inside the browser's own event:
// only there do browsers allow fullscreen and the start of sound.
export const KEYS = ['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape', 'KeyP', 'KeyR', 'KeyT', 'KeyM', 'KeyF', 'KeyH'];

export function createInput(canvas, getView, onAction = () => {}) {
  const queue = [], pointers = new Set();               // the pointers that are down: fingers, or the mouse
  window.addEventListener('keydown', (e) => {
    if (!KEYS.includes(e.code) || e.ctrlKey || e.altKey || e.metaKey) return;      // the browser keeps its shortcuts
    e.preventDefault();
    if (e.repeat) return;
    queue.push({ type: 'key', code: e.code });
    onAction();
  });
  // A pointer that goes down while the browser knows of no other is the first (isPrimary): any
  // pointer still remembered then is one whose lift the browser never told (a prompt() opened
  // under the finger, the page lost the gesture), and it is forgotten.
  const down = (e) => { if (e.isPrimary === true) pointers.clear(); pointers.add(e.pointerId); };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.button > 0) return;                             // only the first mouse button is the button
    down(e);
    const r = canvas.getBoundingClientRect(), v = getView();
    queue.push({
      type: 'tap',
      x: Math.floor((e.clientX - r.left) / r.width * v.w),
      y: Math.floor((e.clientY - r.top) / r.height * v.h),
      ...(e.pointerType === 'touch' ? { touch: true } : {}),      // a finger: the help speaks of taps then
    });
    onAction();
  });
  // The button coming up: a key of the game let go, or the last pointer lifted anywhere. With
  // two fingers down, lifting one lets nothing go.
  window.addEventListener('keyup', (e) => {
    if (!KEYS.includes(e.code)) return;
    queue.push({ type: 'up', code: e.code });
    onAction();
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (e = {}) => {
      pointers.delete(e.pointerId);
      if (pointers.size) return;
      queue.push({ type: 'up' });
      onAction();
    });
  }
  // Beside the picture the window shows only the backdrop. A tap there is a tap at no place
  // of the picture: in a run it launches, on a window it meets no item.
  window.addEventListener('pointerdown', (e) => {
    if (e.target === canvas || e.button > 0) return;      // that one the canvas has heard itself; and only the first mouse button
    down(e);
    queue.push({ type: 'tap', x: -1, y: -1, ...(e.pointerType === 'touch' ? { touch: true } : {}) });
    onAction();
  });
  return {
    take() { return queue.splice(0); },
    // Every pointer counts as up from now on (after a prompt(), whose finger may never be told
    // to lift): the next lift lets go. It tells nothing itself.
    release() { pointers.clear(); },
  };
}
