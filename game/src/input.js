// Keyboard input for two players on one keyboard. Held keys steer and block; attack keys are
// one-shot presses, queued as flags and taken once by the loop, so a press between two frames
// is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const P1 = {
  left: new Set(['KeyA']),
  right: new Set(['KeyD']),
  down: new Set(['KeyS']),
  jump: new Set(['KeyW']),
  light: new Set(['KeyF']),
  heavy: new Set(['KeyG']),
  special: new Set(['KeyH']),
};
const P2 = {
  left: new Set(['ArrowLeft']),
  right: new Set(['ArrowRight']),
  down: new Set(['ArrowDown']),
  jump: new Set(['ArrowUp']),
  light: new Set(['KeyK']),
  heavy: new Set(['KeyL']),
  special: new Set(['Semicolon']),
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

function blankPressed() {
  return { light: false, heavy: false, special: false, jump: false };
}

export function createInput(target) {
  const held = [new Set(), new Set()];
  const pressed = [blankPressed(), blankPressed()];
  let actions = 0;

  function playerOf(code) {
    for (const [key, set] of Object.entries(P1)) if (set.has(code)) return [0, key];
    for (const [key, set] of Object.entries(P2)) if (set.has(code)) return [1, key];
    return null;
  }

  window.addEventListener('keydown', (event) => {
    const found = playerOf(event.code);
    if (found) {
      const [player, key] = found;
      held[player].add(key);
      if (!event.repeat && (key === 'light' || key === 'heavy' || key === 'special' || key === 'jump')) {
        pressed[player][key] = true;
      }
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const found = playerOf(event.code);
    if (found) held[found[0]].delete(found[1]);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held[0].clear();
    held[1].clear();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  /** This frame's input for both fighters: held keys plus this frame's presses. */
  function readInputs() {
    const out = [];
    for (let player = 0; player < 2; player += 1) {
      const h = held[player];
      const p = pressed[player];
      out.push({
        left: h.has('left'),
        right: h.has('right'),
        down: h.has('down'),
        jump: p.jump,
        block: h.has('down'),
        light: p.light,
        heavy: p.heavy,
        special: p.special,
      });
      pressed[player] = blankPressed();
    }
    return out;
  }

  return {
    readInputs,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
