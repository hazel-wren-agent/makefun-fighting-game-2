// Ring Rivals — the tuning sheet. Every number the fight runs on lives here so the
// other files can stay about rules and drawing: the arena, the clock, the fighters'
// bodies and the frame data of every move.

export const STAGE_W = 1280;
export const STAGE_H = 720;
export const TICK = 1 / 60;

// The rooftop floor, and the walls the fighters bounce off.
export const FLOOR_Y = 604;
export const EDGE_LEFT = 70;
export const EDGE_RIGHT = 1210;
export const FALL = 0.85;

// A round runs 60 seconds; the first fighter to bank two rounds takes the match.
export const ROUND_SECONDS = 60;
export const ROUNDS_NEEDED = 2;
export const FULL_HEALTH = 100;

// The special meter fills when a fighter lands or eats a blow; a special costs half a bar.
export const METER_FULL = 100;
export const SPECIAL_PRICE = 50;

// Frame data at 60 fps. A jab is fast and short; a haymaker reaches further, hurts more
// and leaves its thrower open; a special is the fighter's signature, paid from the meter.
export const ATTACKS = {
  jab:   { windup: 5,  active: 3, recover: 9,  reach: 82,  tall: 62, hurt: 6,  chip: 1, stun: 11, guardStun: 7,  push: 3.2, freeze: 3, meter: 7 },
  heavy: { windup: 12, active: 4, recover: 20, reach: 106, tall: 68, hurt: 12, chip: 2, stun: 20, guardStun: 12, push: 6.5, freeze: 6, meter: 11 },
  rush:  { hurt: 15, chip: 3, stun: 23, guardStun: 13, push: 8.2, freeze: 7 },
  wave:  { hurt: 12, chip: 2, stun: 19, guardStun: 11, push: 5.2, freeze: 5, speed: 7.2, size: 25 },
};

// The two rivals. VOLT is the quick one, a teal blur with a lightning dash; MAGMA is the
// heavy one, a crimson wall who throws fire down the ring.
export const RIVALS = [
  {
    name: 'VOLT',
    title: 'the Teal Tempest',
    stride: 5.0,
    leap: 17.2,
    special: 'VOLT RUSH',
    specialStyle: 'rush',
    paint: { body: '#12c9b2', shade: '#087a6c', glow: '#8ff5e6', trim: '#ffb62e', skin: '#f2c094', mitt: '#ffffff' },
  },
  {
    name: 'MAGMA',
    title: 'the Crimson Wall',
    stride: 4.2,
    leap: 15.8,
    special: 'MAGMA WAVE',
    specialStyle: 'wave',
    paint: { body: '#e83a4e', shade: '#8f1f30', glow: '#ff9aa6', trim: '#2b2b3a', skin: '#c97e56', mitt: '#ffd23e' },
  },
];

// One keyboard, two pads, by KeyboardEvent.code.
export const KEYMAPS = [
  { back: 'KeyA', fwd: 'KeyD', up: 'KeyW', guard: 'KeyS', jab: 'KeyF', heavy: 'KeyG', special: 'KeyH' },
  { back: 'ArrowLeft', fwd: 'ArrowRight', up: 'ArrowUp', guard: 'ArrowDown', jab: 'KeyK', heavy: 'KeyL', special: 'KeyP' },
];

// Short labels for the on-screen control cards.
export const KEY_NAMES = {
  KeyA: 'A', KeyD: 'D', KeyW: 'W', KeyS: 'S', KeyF: 'F', KeyG: 'G', KeyH: 'H',
  ArrowLeft: '◀', ArrowRight: '▶', ArrowUp: '▲', ArrowDown: '▼',
  KeyK: 'K', KeyL: 'L', KeyP: 'P',
};
