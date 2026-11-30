// One fighter: body, state machine and the moves it can do. No drawing and no input here —
// the world drives this, the renderer paints it, so the same code runs the live game and the
// screenshot autopilot.
import { FIELD, FIGHTERS, GRAVITY, MAX_HEALTH, MAX_METER, MOVES, SPECIAL_COST } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_CROUCH = 'crouch';
export const STATE_BLOCK = 'block';
export const STATE_ATTACK = 'attack';
export const STATE_HIT = 'hit';
export const STATE_BLOCKSTUN = 'blockstun';
export const STATE_KO = 'ko';

/** Frames of an attack: wind-up, the frames the fist can connect, then recovery. */
export function attackFrames(move, kind) {
  return {
    startup: move.startup,
    active: move.active,
    recovery: move.recovery,
    kind,
    hitDone: false,
    fired: false,
  };
}

export function createFighter(kind, x, facing) {
  const spec = FIGHTERS[kind];
  return {
    kind,
    spec,
    name: spec.name,
    x,
    y: FIELD.groundY,
    vy: 0,
    facing,
    width: spec.width,
    height: spec.height,
    health: MAX_HEALTH,
    meter: 0,
    wins: 0,
    state: STATE_IDLE,
    stateTime: 0,
    attack: null,
    attackKind: null,
    grounded: true,
    crouching: false,
    blocking: false,
    walkPhase: 0,
    koTime: 0,
  };
}

/** Back to neutral at the start of a round, keeping the round wins. */
export function resetFighterForRound(fighter, x, facing) {
  fighter.x = x;
  fighter.y = FIELD.groundY;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.health = MAX_HEALTH;
  fighter.meter = 0;
  fighter.state = STATE_IDLE;
  fighter.stateTime = 0;
  fighter.attack = null;
  fighter.attackKind = null;
  fighter.grounded = true;
  fighter.crouching = false;
  fighter.blocking = false;
  fighter.koTime = 0;
}

export function isBusy(fighter) {
  return (
    fighter.state === STATE_ATTACK ||
    fighter.state === STATE_HIT ||
    fighter.state === STATE_BLOCKSTUN ||
    fighter.state === STATE_KO
  );
}

/** The fighter is holding block and standing on the ground, facing the attacker. */
export function isBlocking(fighter, attacker) {
  return (
    fighter.state === STATE_BLOCK &&
    fighter.grounded &&
    Math.sign(attacker.x - fighter.x) === fighter.facing
  );
}

/** Try to start a move. Returns true when it begins. */
export function startAttack(fighter, kind) {
  if (!fighter.grounded || isBusy(fighter)) return false;
  if (kind === 'special' && fighter.meter < SPECIAL_COST) return false;
  const move = MOVES[kind];
  fighter.state = STATE_ATTACK;
  fighter.stateTime = 0;
  fighter.attack = attackFrames(move, kind);
  fighter.attackKind = kind;
  fighter.crouching = false;
  fighter.blocking = false;
  if (kind === 'special') fighter.meter -= SPECIAL_COST;
  return true;
}

/** Advance one fighter one fixed step. `input` is this fighter's held/pressed keys. */
export function stepFighter(fighter, input, dt) {
  fighter.stateTime += dt;
  const spec = fighter.spec;

  if (fighter.state === STATE_KO) {
    fighter.koTime += dt;
    return;
  }

  // Gravity and landing.
  if (!fighter.grounded) {
    fighter.vy += GRAVITY * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y >= FIELD.groundY) {
      fighter.y = FIELD.groundY;
      fighter.vy = 0;
      fighter.grounded = true;
      if (fighter.state === STATE_JUMP) fighter.state = STATE_IDLE;
    }
  }

  // Stun states run their course and release.
  if (fighter.state === STATE_HIT || fighter.state === STATE_BLOCKSTUN) {
    const stun = fighter.state === STATE_HIT ? fighter.hitstun : fighter.blockstun;
    if (fighter.stateTime * 60 >= stun) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
    }
    return;
  }

  // An attack plays its frames, then releases.
  if (fighter.state === STATE_ATTACK && fighter.attack) {
    const move = MOVES[fighter.attack.kind];
    const frame = Math.floor(fighter.stateTime * 60);
    if (frame >= move.startup + move.active + move.recovery) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
      fighter.attack = null;
      fighter.attackKind = null;
    }
    return;
  }

  // Neutral: walk, jump, crouch, block, or start a move.
  fighter.blocking = false;
  fighter.crouching = false;
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (input.block && fighter.grounded) {
    fighter.state = STATE_BLOCK;
    fighter.blocking = true;
  } else if (input.down && fighter.grounded) {
    fighter.state = STATE_CROUCH;
    fighter.crouching = true;
  } else if (input.jump && fighter.grounded) {
    fighter.state = STATE_JUMP;
    fighter.grounded = false;
    fighter.vy = -spec.jumpSpeed;
  } else if (dir !== 0 && fighter.grounded) {
    fighter.state = STATE_WALK;
    fighter.walkPhase += dt * 11;
    fighter.x += dir * spec.walkSpeed * dt;
  } else if (fighter.grounded) {
    fighter.state = STATE_IDLE;
  }

  if (input.light) startAttack(fighter, 'light');
  else if (input.heavy) startAttack(fighter, 'heavy');
  else if (input.special) startAttack(fighter, 'special');

  fighter.x = Math.max(40, Math.min(FIELD.width - 40 - fighter.width, fighter.x));
}

/** The attack's fist is live right now: return its reach in pixels, else 0. */
export function activeReach(fighter) {
  if (fighter.state !== STATE_ATTACK || !fighter.attack) return 0;
  const move = MOVES[fighter.attack.kind];
  const frame = Math.floor(fighter.stateTime * 60);
  if (frame < move.startup || frame >= move.startup + move.active) return 0;
  const reach = fighter.attack.kind === 'light' ? fighter.spec.lightReach : fighter.spec.heavyReach;
  return reach;
}

/** Mark the fighter hit: damage, stun, shove, meter for both sides. */
export function applyHit(victim, attacker, move, blocked) {
  const damage = blocked ? Math.ceil(move.damage / 4) : move.damage;
  victim.health = Math.max(0, victim.health - damage);
  const away = Math.sign(victim.x - attacker.x) || 1;
  victim.x = Math.max(40, Math.min(FIELD.width - 40 - victim.width, victim.x + away * move.pushback));
  if (blocked) {
    victim.state = STATE_BLOCKSTUN;
    victim.stateTime = 0;
    victim.blockstun = move.blockstun;
    victim.meter = Math.min(MAX_METER, victim.meter + 3);
    attacker.meter = Math.min(MAX_METER, attacker.meter + 2);
  } else {
    victim.state = STATE_HIT;
    victim.stateTime = 0;
    victim.hitstun = move.hitstun;
    victim.attack = null;
    victim.attackKind = null;
    victim.meter = Math.min(MAX_METER, victim.meter + 4);
    attacker.meter = Math.min(MAX_METER, attacker.meter + move.meterGain);
  }
  if (victim.health <= 0) {
    victim.state = STATE_KO;
    victim.stateTime = 0;
    victim.koTime = 0;
  }
  return damage;
}
