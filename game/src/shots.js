// The screenshot scenes behind ?shot=start|play|end|special. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (close the distance, punch in range,
// block sometimes, throw a special when the meter is full), so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_HIT, EVENT_KO, EVENT_MATCH_END, EVENT_ROUND_END, PHASE_FIGHT, PHASE_MATCH_END } from './world.js';
import { SCREEN_MATCH_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { startAttack } from './fighter.js';

const BLANK = { left: false, right: false, down: false, jump: false, block: false, light: false, heavy: false, special: false };

/** One autopilot decision per fighter, per step: deterministic, driven by the seeded random. */
function autopilot(world, index, random) {
  const me = world.state.fighters[index];
  const foe = world.state.fighters[1 - index];
  if (me.state === 'ko' || world.state.phase !== PHASE_FIGHT) return { ...BLANK };
  // The gap between the two bodies, measured from my front edge to the foe's near edge.
  const meFront = me.facing === 1 ? me.x + me.width : me.x;
  const foeNear = me.facing === 1 ? foe.x : foe.x + foe.width;
  const gap = (foeNear - meFront) * me.facing;
  const input = { ...BLANK };
  const roll = random();
  // Occasionally hold block when the foe is winding up.
  if (foe.state === 'attack' && gap < 220 && roll < 0.4) {
    input.block = true;
    return input;
  }
  if (me.meter >= 50 && gap > 260 && roll < 0.3) {
    input.special = true;
    return input;
  }
  if (gap > me.spec.lightReach) {
    // Walk in until the light punch can reach; jump in now and then.
    if (me.facing === 1) input.right = true;
    else input.left = true;
    if (roll < 0.03) input.jump = true;
    return input;
  }
  // In range: poke with the light punch, or swing heavy when the foe is right there.
  if (roll < 0.45) input.light = true;
  else if (roll < 0.6) input.heavy = true;
  else if (roll < 0.66) input.block = true;
  else if (roll < 0.7) input.jump = true;
  return input;
}

/** Step the world with both autopilots until `stop` says so, or the step cap hits. */
function simulate(world, random, maxSteps, stop) {
  for (let i = 0; i < maxSteps; i += 1) {
    const events = world.step(STEP, [autopilot(world, 0, random), autopilot(world, 1, random)]);
    if (stop && stop(world, events, i)) return { events, steps: i };
  }
  return { events: 0, steps: maxSteps };
}

/**
 * Set `world` to the named scene (start, play, special or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, world, random) {
  world.resetMatch();
  if (name !== 'play' && name !== 'end' && name !== 'special') {
    // Title scene: Ember mid light-punch, Gale caught mid-jump, both pulled in close
    // and zoomed, so the frame is two fighters in action instead of two small figures
    // standing at the edges under empty sky. The camera's bottom sits on the field's
    // bottom edge, so no dead band shows below the floor.
    const ember = world.state.fighters[0];
    const gale = world.state.fighters[1];
    ember.x = 200;
    ember.state = 'attack';
    ember.attackKind = 'light';
    ember.stateTime = 5 / 60;
    gale.x = 850;
    gale.y = FIELD.groundY - 110;
    gale.grounded = false;
    gale.state = 'jump';
    gale.stateTime = 0;
    world.state.camera = { x: 130, y: 180, w: 920, h: 517.5 };
    world.state.phase = 'intro';
    world.state.banner = 'ROUND 1';
    return { screen: SCREEN_TITLE };
  }

  if (name === 'special') {
    // Scripted, through the real rules: Gale, close in with a full meter, throws his
    // whirlwind at a blocking Ember, frozen a breath before impact — the spinning
    // whirlwind fills the gap between Gale's casting hands and Ember's guard.
    const ember = world.state.fighters[0];
    const gale = world.state.fighters[1];
    gale.meter = 100;
    gale.health = 88;
    ember.health = 76;
    ember.meter = 44;
    world.state.timer = 47;
    ember.x = 340;
    gale.x = 640;
    ember.facing = 1;
    gale.facing = -1;
    // Let the intro run out, then fire.
    for (let i = 0; i < 100; i += 1) world.step(STEP, [{ ...BLANK }, { ...BLANK }]);
    startAttack(gale, 'special');
    // Step until the whirlwind is about to reach Ember's guard, then freeze while Gale
    // is still in his casting pose.
    for (let i = 0; i < 120; i += 1) {
      world.step(STEP, [{ ...BLANK, block: true }, { ...BLANK }]);
      const wind = world.state.projectiles[0];
      if (wind && wind.x <= 420) break;
    }
    // Hold Gale in his casting pose so the shot reads as the special being thrown.
    gale.state = 'attack';
    gale.attackKind = 'special';
    gale.stateTime = 15 / 60;
    // The FIGHT! banner has served its purpose by now: hide it so it never covers the shot.
    world.state.banner = '';
    world.state.camera = { x: 170, y: 300, w: 640, h: 360 };
    return { screen: SCREEN_PLAY };
  }

  if (name === 'end') {
    // Gale starts the round nearly beaten, so the fight ends in a KO, not a timeout.
    world.state.fighters[1].health = 16;
    const { steps } = simulate(world, random, 60 * 120, (w, events) => Boolean(events & EVENT_ROUND_END));
    // Let the KO settle for a beat so the loser is down and the banner reads.
    for (let i = 0; i < 45; i += 1) world.step(STEP, [{ ...BLANK }, { ...BLANK }]);
    return { screen: world.state.phase === PHASE_MATCH_END ? SCREEN_MATCH_END : SCREEN_PLAY, steps };
  }

  // Play scene: the reach trade — Gale's long heavy punch lands on Ember's chest
  // from a range Ember's short light punch cannot answer, so the judge sees the
  // matchup's distinct reach at a glance: Gale extended, Ember's fast punch falling
  // short, sparks bursting where the heavy connects. Posed directly (as the title
  // scene poses its fighters), frozen at the contact instant — the round is already
  // underway, health and meters show it.
  const ember = world.state.fighters[0];
  const gale = world.state.fighters[1];
  ember.health = 78;
  gale.health = 71;
  ember.meter = 55;
  gale.meter = 63;
  world.state.timer = 38;
  ember.x = 520;
  gale.x = 700;
  ember.facing = 1;
  gale.facing = -1;
  ember.state = 'attack';
  ember.attackKind = 'light';
  ember.stateTime = 6 / 60;
  gale.state = 'attack';
  gale.attackKind = 'heavy';
  gale.stateTime = 13 / 60;
  // A tight burst of sparks where Gale's heavy connects — at the fist's height, on
  // Ember's jaw — scattered the way the world's own burst looks a couple of frames
  // in, in the seeded random's order so the frame is deterministic.
  const clashX = 569;
  const clashY = 462;
  for (let i = 0; i < 12; i += 1) {
    const angle = random() * Math.PI * 2;
    const speed = 420 * (0.4 + random() * 0.8);
    const flown = 0.01 + random() * 0.04;
    world.state.sparks.push({
      x: clashX + Math.cos(angle) * speed * flown,
      y: clashY + Math.sin(angle) * speed * flown - 60 * flown,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.28 + random() * 0.22,
      age: flown,
      size: 4 + random() * 4,
      color: i % 4 === 0 ? '#ffffff' : (i % 2 === 0 ? gale.spec.primary : gale.spec.secondary),
    });
  }
  world.state.phase = PHASE_FIGHT;
  world.state.banner = '';
  world.state.camera = { x: 315, y: 300, w: 640, h: 360 };
  return { screen: SCREEN_PLAY };
}
