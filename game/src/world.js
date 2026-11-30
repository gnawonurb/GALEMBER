// The match: two fighters, rounds, the timer, projectiles, hit sparks and hitstop.
// No drawing and no browser in it: step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about screens or sound.
import { FIELD, FIGHTERS, MOVES, ROUND_TIME, ROUNDS_TO_WIN } from './config.js';
import { activeReach, applyHit, createFighter, isBlocking, resetFighterForRound, STATE_KO, stepFighter } from './fighter.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_SPECIAL = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_MATCH_END = 16;
export const EVENT_KO = 32;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_TIME = 1.6;
const ROUND_END_TIME = 2.6;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y - a.height < b.y && a.y > b.y - b.height;
}

export function createWorld(random) {
  const fighters = [
    createFighter('ember', FIELD.width * 0.32, 1),
    createFighter('gale', FIELD.width * 0.68 - FIGHTERS.gale.width, -1),
  ];
  const projectiles = [];
  const sparks = [];
  const state = {
    fighters,
    projectiles,
    sparks,
    phase: PHASE_INTRO,
    phaseTime: 0,
    round: 1,
    timer: ROUND_TIME,
    hitstop: 0,
    banner: 'ROUND 1',
    winner: null,
    matchWinner: null,
    elapsed: 0,
    // A screenshot scene may set a camera {x, y, w, h} (a 16:9 world rect); the renderer
    // zooms the world through it while the HUD stays full-frame. Null in live play.
    camera: null,
  };

  function resetRound() {
    resetFighterForRound(fighters[0], FIELD.width * 0.32, 1);
    resetFighterForRound(fighters[1], FIELD.width * 0.68 - FIGHTERS.gale.width, -1);
    projectiles.length = 0;
    sparks.length = 0;
    state.phase = PHASE_INTRO;
    state.phaseTime = 0;
    state.timer = ROUND_TIME;
    state.hitstop = 0;
    state.winner = null;
    state.camera = null;
    state.banner = `ROUND ${state.round}`;
  }

  function resetMatch() {
    fighters[0].wins = 0;
    fighters[1].wins = 0;
    state.round = 1;
    state.matchWinner = null;
    resetRound();
  }

  /** A burst of hit sparks at a point, in the attacker's colour. */
  function spawnSparks(x, y, color, count, big) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = (big ? 420 : 260) * (0.4 + random() * 0.8);
      sparks.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: 0.28 + random() * 0.22,
        age: 0,
        size: big ? 5 + random() * 5 : 3 + random() * 3,
        color: i % 3 === 0 ? '#ffffff' : color,
      });
    }
  }

  function spawnProjectile(owner) {
    const spec = owner.spec;
    projectiles.push({
      owner,
      x: owner.facing === 1 ? owner.x + owner.width : owner.x - spec.projectileSize.width,
      y: owner.y - owner.height * 0.62,
      vx: owner.facing * spec.projectileSpeed,
      width: spec.projectileSize.width,
      height: spec.projectileSize.height,
      kind: owner.kind,
      age: 0,
      active: true,
    });
  }

  function endRound(winner, byKo) {
    state.phase = PHASE_ROUND_END;
    state.phaseTime = 0;
    state.winner = winner;
    state.banner = byKo ? 'K.O.!' : 'TIME UP';
    if (winner) winner.wins += 1;
    if (winner && winner.wins >= ROUNDS_TO_WIN) {
      state.phase = PHASE_MATCH_END;
      state.matchWinner = winner;
      state.banner = `${winner.name.toUpperCase()} WINS`;
      return EVENT_ROUND_END | EVENT_MATCH_END | (byKo ? EVENT_KO : 0);
    }
    return EVENT_ROUND_END | (byKo ? EVENT_KO : 0);
  }

  function checkMeleeHit(attacker, victim) {
    const reach = activeReach(attacker);
    if (reach === 0 || !attacker.attack || attacker.attack.hitDone) return 0;
    const move = MOVES[attacker.attack.kind];
    // The fist box runs from the attacker's front edge out to its reach. Boxes here use
    // y as the feet (bottom) and height reaching up, as overlaps() expects.
    const fist = {
      x: attacker.facing === 1 ? attacker.x + attacker.width : attacker.x - reach,
      y: attacker.y,
      width: reach,
      height: attacker.height,
    };
    if (!overlaps(fist, victim)) return 0;
    attacker.attack.hitDone = true;
    const blocked = isBlocking(victim, attacker);
    const y = victim.y - victim.height * 0.6;
    const x = attacker.facing === 1 ? victim.x : victim.x + victim.width;
    applyHit(victim, attacker, move, blocked);
    spawnSparks(x, y, blocked ? '#9fb8ff' : attacker.spec.accent, blocked ? 6 : 14, !blocked);
    state.hitstop = move.hitstop;
    if (victim.health <= 0) return endRound(attacker, true) | (blocked ? EVENT_BLOCK : EVENT_HIT);
    return blocked ? EVENT_BLOCK : EVENT_HIT;
  }

  function checkProjectileHits() {
    let events = 0;
    for (const p of projectiles) {
      if (!p.active) continue;
      for (const victim of fighters) {
        if (victim === p.owner || victim.state === STATE_KO) continue;
        const box = { x: p.x, y: p.y, width: p.width, height: p.height };
        if (!overlaps(box, victim)) continue;
        p.active = false;
        const move = MOVES.special;
        const blocked = isBlocking(victim, p.owner);
        applyHit(victim, p.owner, move, blocked);
        spawnSparks(p.x + p.width / 2, p.y - p.height / 2, p.owner.spec.accent, blocked ? 6 : 12, !blocked);
        state.hitstop = move.hitstop;
        if (victim.health <= 0) events |= endRound(p.owner, true);
        events |= blocked ? EVENT_BLOCK : EVENT_HIT;
        break;
      }
    }
    return events;
  }

  function stepSparks(dt) {
    for (const s of sparks) {
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 900 * dt;
    }
    state.sparks = sparks.filter((s) => s.age < s.life);
  }

  /** The fighters cannot walk through each other: push them apart, half each. */
  function separateBodies() {
    const [a, b] = fighters;
    const verticalOverlap = a.y - a.height < b.y && b.y - b.height < a.y;
    if (!verticalOverlap) return;
    if (a.x < b.x + b.width && a.x + a.width > b.x) {
      const overlap = a.x + a.width - b.x;
      const push = overlap / 2 + 1;
      a.x = Math.max(40, a.x - push);
      b.x = Math.min(FIELD.width - 40 - b.width, b.x + push);
    }
  }

  /**
   * One fixed step. `inputs` is [{left,right,down,jump,block,light,heavy,special}, ...] — the
   * light/heavy/special fields are edge presses, consumed here. Returns EVENT_* flags.
   */
  function step(dt, inputs) {
    let events = 0;
    state.elapsed += dt;

    // Hitstop freezes the fighters (but sparks keep flying).
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      stepSparks(dt);
      return events;
    }
    stepSparks(dt);

    if (state.phase === PHASE_INTRO) {
      state.phaseTime += dt;
      if (state.phaseTime >= INTRO_TIME) {
        state.phase = PHASE_FIGHT;
        state.phaseTime = 0;
        state.banner = 'FIGHT!';
      }
      return events;
    }

    if (state.phase === PHASE_ROUND_END) {
      state.phaseTime += dt;
      const idle = { left: false, right: false, down: false, jump: false, block: false, light: false, heavy: false, special: false };
      for (const f of fighters) stepFighter(f, idle, dt);
      if (state.phaseTime >= ROUND_END_TIME) {
        state.round += 1;
        resetRound();
      }
      return events;
    }

    if (state.phase === PHASE_MATCH_END) {
      state.phaseTime += dt;
      const idle = { left: false, right: false, down: false, jump: false, block: false, light: false, heavy: false, special: false };
      for (const f of fighters) stepFighter(f, idle, dt);
      return events;
    }

    // Fight phase.
    state.timer -= dt;
    state.phaseTime += dt;
    for (let i = 0; i < 2; i += 1) {
      const f = fighters[i];
      const other = fighters[1 - i];
      if (f.grounded && f.state !== 'attack') f.facing = other.x >= f.x ? 1 : -1;
      stepFighter(f, inputs[i], dt);
      // A special fires its projectile the moment its startup ends.
      if (f.attack && f.attack.kind === 'special' && !f.attack.fired) {
        const frame = Math.floor(f.stateTime * 60);
        if (frame >= MOVES.special.startup) {
          f.attack.fired = true;
          spawnProjectile(f);
          events |= EVENT_SPECIAL;
        }
      }
    }

    separateBodies();

    for (const p of projectiles) {
      p.age += dt;
      p.x += p.vx * dt;
      if (p.age >= 3 || p.x < -80 || p.x > FIELD.width + 80) p.active = false;
    }
    state.projectiles = projectiles.filter((p) => p.active);

    events |= checkMeleeHit(fighters[0], fighters[1]);
    events |= checkMeleeHit(fighters[1], fighters[0]);
    events |= checkProjectileHits();

    if (state.timer <= 0 && state.phase === PHASE_FIGHT) {
      state.timer = 0;
      const [a, b] = fighters;
      const winner = a.health === b.health ? null : a.health > b.health ? a : b;
      if (winner === null) {
        // A draw round: nobody scores, play the next round.
        state.phase = PHASE_ROUND_END;
        state.phaseTime = 0;
        state.winner = null;
        state.banner = 'DRAW';
        events |= EVENT_ROUND_END;
      } else {
        events |= endRound(winner, false);
      }
    }
    return events;
  }

  resetMatch();
  return { state, step, resetMatch, resetRound };
}
