// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts 60 seconds; first fighter to 2 round wins takes the match. */
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

export const GRAVITY = 2600;
export const JUMP_SPEED = 980;

/** Health and meter. */
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;

/**
 * One move: frames at 60 fps, reach in pixels from the attacker's front edge,
 * damage, how long the victim is stuck, and how far they are shoved.
 */
export const MOVES = {
  light: { startup: 5, active: 4, recovery: 8, reach: 0, damage: 6, hitstun: 13, blockstun: 9, pushback: 26, hitstop: 0.055, meterGain: 9 },
  heavy: { startup: 12, active: 5, recovery: 18, reach: 0, damage: 14, hitstun: 21, blockstun: 13, pushback: 64, hitstop: 0.09, meterGain: 14 },
  special: { startup: 14, active: 1, recovery: 20, reach: 0, damage: 10, hitstun: 16, blockstun: 10, pushback: 40, hitstop: 0.06, meterGain: 0 },
};

/** Ember is fire: stocky, quick on his feet, short arms. Gale is wind: tall, thin, long reach. */
export const FIGHTERS = {
  ember: {
    name: 'Ember',
    title: 'the Firebrand',
    width: 66,
    height: 148,
    walkSpeed: 310,
    jumpSpeed: 940,
    lightReach: 74,
    heavyReach: 108,
    projectileSpeed: 560,
    projectileSize: { width: 52, height: 34 },
    primary: '#ff7b2f',
    secondary: '#ffb347',
    dark: '#c22e12',
    glow: '#ff5a1f',
    accent: '#ffd23f',
  },
  gale: {
    name: 'Gale',
    title: 'the Sky Dancer',
    width: 50,
    height: 186,
    walkSpeed: 265,
    jumpSpeed: 1010,
    lightReach: 92,
    heavyReach: 148,
    projectileSpeed: 500,
    projectileSize: { width: 58, height: 30 },
    primary: '#2fd4e8',
    secondary: '#7ef0ff',
    dark: '#0f6f8f',
    glow: '#19b8d8',
    accent: '#e8fbff',
  },
};

export const PALETTE = {
  backdrop: '#14101f',
  skyTop: '#2b1d4e',
  skyMid: '#6b2d5e',
  skyLow: '#e0703c',
  sun: '#ffd23f',
  sunGlow: 'rgba(255, 190, 80, 0.35)',
  cloud: 'rgba(255, 190, 160, 0.16)',
  rockFar: '#3a2a55',
  rockNear: '#4a3560',
  floorTop: '#ffb35c',
  floorFace: '#7a4a2e',
  floorDark: '#4a2c1c',
  floorEdge: '#ffd9a0',
  text: '#fff6ea',
  muted: '#c9b8d8',
  panel: 'rgba(20, 12, 34, 0.88)',
  panelBorder: '#ff9a4d',
  chip: '#8f7ba8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
