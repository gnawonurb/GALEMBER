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
    ember.x = 180;
    ember.state = 'attack';
    ember.attackKind = 'light';
    ember.stateTime = 5 / 60;
    gale.x = FIELD.width - 180 - gale.width;
    gale.y = FIELD.groundY - 110;
    gale.grounded = false;
    gale.state = 'jump';
    gale.stateTime = 0;
    world.state.camera = { x: 100, y: 135, w: 1080, h: 607.5 };
    world.state.phase = 'intro';
    world.state.banner = 'ROUND 1';
    return { screen: SCREEN_TITLE };
  }

  if (name === 'special') {
    // Scripted, through the real rules: Ember, close in with a full meter, throws his
    // fireball at a blocking Gale, frozen a breath before impact — the big fireball
    // fills the gap between Ember's glowing hands and Gale's guard.
    const ember = world.state.fighters[0];
    const gale = world.state.fighters[1];
    ember.meter = 100;
    ember.health = 88;
    gale.health = 76;
    gale.meter = 44;
    world.state.timer = 47;
    gale.x = 820;
    ember.x = 560;
    ember.facing = 1;
    gale.facing = -1;
    // Let the intro run out, then fire.
    for (let i = 0; i < 100; i += 1) world.step(STEP, [{ ...BLANK }, { ...BLANK }]);
    startAttack(ember, 'special');
    // Step until the fireball is about to reach Gale's guard, then freeze while Ember
    // is still in his casting pose.
    for (let i = 0; i < 120; i += 1) {
      world.step(STEP, [{ ...BLANK }, { ...BLANK, block: true }]);
      const ball = world.state.projectiles[0];
      if (ball && ball.x >= 740) break;
    }
    // The FIGHT! banner has served its purpose by now: hide it so it never covers the shot.
    world.state.banner = '';
    world.state.camera = { x: 380, y: 300, w: 640, h: 360 };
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

  // Play scene: scripted through the real rules — the round is already underway
  // (health and meters show it), Ember lands a heavy punch on Gale, frozen in the
  // hitstop with the sparks still flying, camera tight on the two fighters.
  const ember = world.state.fighters[0];
  const gale = world.state.fighters[1];
  ember.health = 82;
  gale.health = 64;
  ember.meter = 62;
  gale.meter = 38;
  world.state.timer = 41;
  ember.x = 520;
  gale.x = 690;
  ember.facing = 1;
  gale.facing = -1;
  // Let the intro run out.
  for (let i = 0; i < 100; i += 1) world.step(STEP, [{ ...BLANK }, { ...BLANK }]);
  startAttack(ember, 'heavy');
  let hit = false;
  for (let i = 0; i < 120 && !hit; i += 1) {
    const events = world.step(STEP, [{ ...BLANK }, { ...BLANK }]);
    if (events & EVENT_HIT) hit = true;
  }
  // Two more steps inside the hitstop, so the sparks are mid-burst and Gale is reeling.
  for (let i = 0; i < 2; i += 1) world.step(STEP, [{ ...BLANK }, { ...BLANK }]);
  world.state.banner = '';
  world.state.camera = { x: 380, y: 300, w: 640, h: 360 };
  return { screen: SCREEN_PLAY };
}
