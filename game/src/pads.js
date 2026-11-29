// Keyboard input for two players on one keyboard: which codes are held right now, and
// which were pressed since the last step (the edge an attack or a menu confirm fires
// on). Reads KeyboardEvent.code so the pads work on any layout, and swallows the game
// keys' defaults (arrow keys scrolling, and so on).
import { KEYMAPS } from './tuning.js';

const GAME_KEYS = new Set(['Enter', 'Escape', 'Space']);
for (const keys of KEYMAPS) for (const code of Object.values(keys)) GAME_KEYS.add(code);

export function createPads() {
  const held = new Set();
  let tapped = new Set();

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) {
      if (!held.has(event.code)) tapped.add(event.code);
      held.add(event.code);
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    tapped.clear();
  });

  return {
    /** One player's pad for this step: held directions/guard, edge-triggered buttons. */
    pad(slot) {
      const keys = KEYMAPS[slot];
      return {
        back: held.has(keys.back),
        fwd: held.has(keys.fwd),
        up: tapped.has(keys.up),
        guard: held.has(keys.guard),
        jab: tapped.has(keys.jab),
        heavy: tapped.has(keys.heavy),
        special: tapped.has(keys.special),
      };
    },
    /** Was this code tapped since the last step? (menus, pause, rematch) */
    tapped(code) {
      return tapped.has(code);
    },
    /** Call once per step, after every reader has had its edges. */
    endStep() {
      tapped = new Set();
    },
  };
}
