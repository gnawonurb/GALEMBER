// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour.
// Fighters are drawn from simple shapes, one pose per state, so each reads at a glance.
import { FIELD, FONT, MAX_HEALTH, MAX_METER, PALETTE, SPECIAL_COST } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_MATCH_END = 'matchEnd';

/** Limb as a thick round-capped line. */
function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}|${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawSky() {
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.45, PALETTE.skyMid);
    g.addColorStop(0.72, PALETTE.skyLow);
    g.addColorStop(1, '#3a1c40');
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Low dusk sun with a halo.
    const glow = context.createRadialGradient(960, 470, 10, 960, 470, 220);
    glow.addColorStop(0, PALETTE.sunGlow);
    glow.addColorStop(1, 'rgba(255, 190, 80, 0)');
    context.fillStyle = glow;
    context.fillRect(700, 210, 520, 520);
    circle(context, 960, 470, 64, PALETTE.sun);
    circle(context, 960, 470, 52, '#ffe98a');

    // Slow clouds.
    context.fillStyle = PALETTE.cloud;
    for (const [cx, cy, w] of [[180, 120, 220], [520, 80, 160], [1120, 150, 240], [760, 210, 180]]) {
      context.beginPath();
      context.ellipse(cx, cy, w / 2, 16, 0, 0, Math.PI * 2);
      context.fill();
    }

    // Far floating rocks, drifting islands on the horizon.
    context.fillStyle = PALETTE.rockFar;
    for (const [rx, ry, rw, rh] of [[90, 420, 150, 26], [1080, 380, 190, 30], [620, 440, 120, 22]]) {
      context.beginPath();
      context.moveTo(rx, ry);
      context.lineTo(rx + rw, ry);
      context.lineTo(rx + rw * 0.72, ry + rh);
      context.lineTo(rx + rw * 0.28, ry + rh);
      context.closePath();
      context.fill();
    }
  }

  function drawFloor() {
    const top = FIELD.groundY;
    // The floating island: a bright top, a rocky face, a tapering underside.
    context.fillStyle = PALETTE.floorTop;
    context.fillRect(56, top, FIELD.width - 112, 14);
    context.fillStyle = PALETTE.floorEdge;
    context.fillRect(56, top, FIELD.width - 112, 3);
    const face = context.createLinearGradient(0, top + 14, 0, FIELD.height);
    face.addColorStop(0, PALETTE.floorFace);
    face.addColorStop(1, PALETTE.floorDark);
    context.fillStyle = face;
    context.beginPath();
    context.moveTo(56, top + 14);
    context.lineTo(FIELD.width - 56, top + 14);
    context.lineTo(FIELD.width - 200, FIELD.height);
    context.lineTo(200, FIELD.height);
    context.closePath();
    context.fill();
    // Rocky notches in the underside.
    context.fillStyle = PALETTE.floorDark;
    for (const [nx, nw, nd] of [[300, 60, 26], [560, 90, 34], [820, 70, 28], [1020, 54, 22]]) {
      context.beginPath();
      context.moveTo(nx, top + 14);
      context.lineTo(nx + nw, top + 14);
      context.lineTo(nx + nw / 2, top + 14 + nd);
      context.closePath();
      context.fill();
    }
    // Grass tufts on the bright edge.
    context.strokeStyle = '#7ee081';
    context.lineWidth = 3;
    for (const gx of [140, 260, 470, 700, 900, 1100]) {
      context.beginPath();
      context.moveTo(gx, top + 2);
      context.lineTo(gx + 4, top - 8);
      context.moveTo(gx + 8, top + 2);
      context.lineTo(gx + 10, top - 6);
      context.stroke();
    }
  }

  /** One fighter, drawn in local space: origin at the feet centre, +x forward, -y up. */
  function drawFighter(fighter, time) {
    const spec = fighter.spec;
    const ctx = context;
    const cx = fighter.x + fighter.width / 2;
    const bob = fighter.state === 'idle' ? Math.sin(time * 3 + (fighter.kind === 'gale' ? 1.4 : 0)) * 2 : 0;
    const crouch = fighter.state === 'crouch' || fighter.state === 'block' ? 0.82 : 1;
    const h = fighter.height * crouch;

    // Ground shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, FIELD.groundY + 8, fighter.width * 0.62, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, fighter.y);
    if (fighter.state === 'ko') {
      // Lying flat: rotate the whole body onto the floor.
      ctx.rotate(-fighter.facing * Math.PI * 0.46);
      ctx.translate(0, -fighter.height * 0.32);
    } else {
      ctx.scale(fighter.facing, 1);
      ctx.translate(0, bob);
    }

    const isEmber = fighter.kind === 'ember';
    const legLen = h * (isEmber ? 0.38 : 0.44);
    const torsoLen = h * (isEmber ? 0.4 : 0.4);
    const headR = isEmber ? 19 : 15;
    const hipY = -legLen;
    const shoulderY = hipY - torsoLen;
    const torsoW = isEmber ? 58 : 34;
    const armW = isEmber ? 13 : 8;
    const legW = isEmber ? 15 : 9;

    // Pose targets.
    let lean = 0;
    let frontHand = [26, shoulderY + 26];
    let backHand = [-20, shoulderY + 30];
    let frontFoot = [16, 0];
    let backFoot = [-16, 0];
    let frontKnee = [12, -legLen * 0.5];
    let backKnee = [-12, -legLen * 0.5];
    let guardUp = false;

    switch (fighter.state) {
      case 'walk': {
        const s = Math.sin(fighter.walkPhase);
        frontFoot = [18 + s * 14, -Math.max(0, Math.cos(fighter.walkPhase)) * 6];
        backFoot = [-18 - s * 14, -Math.max(0, -Math.cos(fighter.walkPhase)) * 6];
        frontKnee = [14 + s * 6, -legLen * 0.55];
        backKnee = [-14 - s * 6, -legLen * 0.55];
        lean = 4;
        break;
      }
      case 'jump':
        frontFoot = [14, -legLen * 0.35];
        backFoot = [-12, -legLen * 0.3];
        frontKnee = [20, -legLen * 0.62];
        backKnee = [-16, -legLen * 0.58];
        frontHand = [22, shoulderY + 6];
        backHand = [-18, shoulderY + 10];
        break;
      case 'crouch':
        frontFoot = [20, 0];
        backFoot = [-18, 0];
        frontKnee = [26, -legLen * 0.45];
        backKnee = [-22, -legLen * 0.45];
        frontHand = [24, shoulderY + 34];
        backHand = [-16, shoulderY + 36];
        break;
      case 'block':
      case 'blockstun':
        guardUp = true;
        lean = -5;
        frontHand = [24, shoulderY + 2];
        backHand = [18, shoulderY + 26];
        break;
      case 'hit':
        lean = -12;
        frontHand = [10, shoulderY - 6];
        backHand = [-26, shoulderY - 2];
        break;
      case 'attack': {
        const move = fighter.attackKind;
        if (move === 'light') {
          lean = 10;
          frontHand = [isEmber ? 78 : 96, shoulderY + 8];
          backHand = [-22, shoulderY + 30];
        } else if (move === 'heavy') {
          lean = 18;
          frontHand = [isEmber ? 116 : 156, shoulderY + 4];
          backHand = [-30, shoulderY + 34];
          frontFoot = [26, 0];
        } else {
          // Special: both hands forward, charging the projectile.
          lean = 6;
          frontHand = [52, shoulderY + 6];
          backHand = [44, shoulderY + 22];
        }
        break;
      }
      default:
        frontHand = [24, shoulderY + 24];
        backHand = [-18, shoulderY + 28];
    }

    const shoulderX = lean;
    const headX = lean * 1.6;
    const headY = shoulderY - headR - 4;

    // Back leg, back arm (darker, behind the torso).
    limb(ctx, 0, hipY, backKnee[0], backKnee[1], legW, spec.dark);
    limb(ctx, backKnee[0], backKnee[1], backFoot[0], backFoot[1], legW, spec.dark);
    limb(ctx, shoulderX, shoulderY + 4, backHand[0], backHand[1], armW, spec.dark);

    // Torso.
    ctx.fillStyle = spec.primary;
    ctx.beginPath();
    ctx.roundRect(-torsoW / 2 + lean * 0.4, shoulderY, torsoW, torsoLen + 4, 12);
    ctx.fill();
    // Belt / sash.
    ctx.fillStyle = spec.dark;
    ctx.fillRect(-torsoW / 2 + lean * 0.4, hipY - 8, torsoW, 8);
    if (!isEmber) {
      // Gale's flowing scarf, streaming behind him and drooping with the wind.
      ctx.strokeStyle = spec.secondary;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(shoulderX - 6, shoulderY + 6);
      ctx.quadraticCurveTo(shoulderX - 30, shoulderY + 26 + Math.sin(time * 4) * 3, shoulderX - 52, shoulderY + 36);
      ctx.stroke();
    }

    // Front leg.
    limb(ctx, 0, hipY, frontKnee[0], frontKnee[1], legW, spec.primary);
    limb(ctx, frontKnee[0], frontKnee[1], frontFoot[0], frontFoot[1], legW, spec.primary);

    // Head.
    circle(ctx, headX, headY, headR, spec.primary);
    if (isEmber) {
      // Flame hair: three spikes.
      ctx.fillStyle = spec.accent;
      ctx.beginPath();
      ctx.moveTo(headX - headR + 2, headY - headR + 6);
      ctx.lineTo(headX - 4, headY - headR - 16 - Math.sin(time * 5) * 3);
      ctx.lineTo(headX + 2, headY - headR + 2);
      ctx.lineTo(headX + 10, headY - headR - 12);
      ctx.lineTo(headX + headR - 2, headY - headR + 6);
      ctx.closePath();
      ctx.fill();
      // Headband, above the eyes.
      ctx.fillStyle = spec.dark;
      ctx.fillRect(headX - headR, headY - 13, headR * 2, 4);
    } else {
      // Gale's long flowing hair: two strands that part as they stream behind and down.
      ctx.strokeStyle = spec.secondary;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX - headR + 2, headY - 2);
      ctx.quadraticCurveTo(headX - headR - 22, headY + 8 + Math.sin(time * 4) * 3, headX - headR - 42, headY + 20);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(headX - headR + 2, headY + 2);
      ctx.quadraticCurveTo(headX - headR - 16, headY + 16, headX - headR - 28, headY + 30);
      ctx.stroke();
      // Hair tie at the ponytail's base.
      circle(ctx, headX - headR + 2, headY - 2, 3.5, spec.dark);
    }
    // Eye, always facing forward.
    circle(ctx, headX + headR * 0.45, headY - 2, 2.6, '#1a1026');

    // Front arm.
    limb(ctx, shoulderX, shoulderY + 4, frontHand[0], frontHand[1], armW, spec.primary);
    // Fist.
    circle(ctx, frontHand[0], frontHand[1], armW * 0.75, spec.secondary);
    circle(ctx, backHand[0], backHand[1], armW * 0.7, spec.dark);

    // Block shield arc.
    if (guardUp) {
      ctx.strokeStyle = 'rgba(180, 220, 255, 0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(30, shoulderY + 14, 34, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    }

    // Special charge glow at the hands.
    if (fighter.state === 'attack' && fighter.attackKind === 'special') {
      const glowR = 14 + Math.sin(time * 18) * 4;
      const g = ctx.createRadialGradient(50, shoulderY + 12, 2, 50, shoulderY + 12, glowR + 12);
      g.addColorStop(0, spec.accent);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(50, shoulderY + 12, glowR + 12, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // KO stars circling the head.
    if (fighter.state === 'ko') {
      const hx = cx - fighter.facing * fighter.height * 0.42;
      const hy = fighter.y - 26;
      for (let i = 0; i < 3; i += 1) {
        const a = time * 2.4 + (i * Math.PI * 2) / 3;
        circle(ctx, hx + Math.cos(a) * 26, hy + Math.sin(a) * 10 - 8, 4, '#ffd23f');
      }
    }
  }

  /** The world (sky, floor, fighters, projectiles, sparks) through the shot camera when a
   * scene sets one; the HUD, banner and panels always stay full-frame. A camera is a 16:9
   * world rect that fills the frame, so the fighters read at twice the size. */
  function applyViewTransform() {
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  }

  function applyWorldTransform(state) {
    const cam = state.camera;
    if (!cam) {
      applyViewTransform();
      return;
    }
    const s = view.scale * (FIELD.width / cam.w);
    context.setTransform(s, 0, 0, s, view.x - cam.x * s, view.y - cam.y * s);
  }

  function drawProjectile(p, time) {
    const ctx = context;
    const cx = p.x + p.width / 2;
    const cy = p.y - p.height / 2;
    if (p.kind === 'ember') {
      // Fireball: big glowing core with flame tail, so it reads at a glance even small.
      const dir = Math.sign(p.vx);
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 46);
      g.addColorStop(0, '#fff3b0');
      g.addColorStop(0.5, '#ff7b2f');
      g.addColorStop(1, 'rgba(255, 60, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5a1f';
      ctx.beginPath();
      ctx.moveTo(cx - dir * 14, cy - 12);
      ctx.lineTo(cx - dir * (68 + Math.sin(time * 20) * 8), cy);
      ctx.lineTo(cx - dir * 14, cy + 12);
      ctx.closePath();
      ctx.fill();
      circle(ctx, cx, cy, 19, '#ffd23f');
    } else {
      // Whirlwind: big spinning arcs with a glow, so it reads at a glance even small.
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 52);
      g.addColorStop(0, 'rgba(232, 251, 255, 0.55)');
      g.addColorStop(1, 'rgba(47, 212, 232, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 9 * Math.sign(p.vx));
      for (let i = 0; i < 3; i += 1) {
        ctx.strokeStyle = i === 0 ? '#e8fbff' : '#2fd4e8';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(0, 0, 20 + i * 13, (i * Math.PI * 2) / 3, (i * Math.PI * 2) / 3 + Math.PI * 1.1);
        ctx.stroke();
      }
      ctx.restore();
      circle(ctx, cx, cy, 10, '#e8fbff');
    }
  }

  function drawSparks(state) {
    for (const s of state.sparks) {
      const alpha = Math.max(0, 1 - s.age / s.life);
      context.globalAlpha = alpha;
      context.fillStyle = s.color;
      context.beginPath();
      context.arc(s.x, s.y, s.size * (0.6 + alpha * 0.6), 0, Math.PI * 2);
      context.fill();
      // Star spikes on the bigger sparks.
      if (s.size > 6) {
        context.strokeStyle = s.color;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(s.x - s.size * 1.8, s.y);
        context.lineTo(s.x + s.size * 1.8, s.y);
        context.moveTo(s.x, s.y - s.size * 1.8);
        context.lineTo(s.x, s.y + s.size * 1.8);
        context.stroke();
      }
    }
    context.globalAlpha = 1;
  }

  function drawHealthBar(fighter, x, y, width, rightAligned) {
    const ctx = context;
    const frac = Math.max(0, fighter.health / MAX_HEALTH);
    ctx.fillStyle = 'rgba(10, 6, 20, 0.8)';
    ctx.fillRect(x - 3, y - 3, width + 6, 32);
    const barX = rightAligned ? x + width * (1 - frac) : x;
    const grad = ctx.createLinearGradient(x, 0, x + width, 0);
    grad.addColorStop(0, fighter.spec.dark);
    grad.addColorStop(0.5, fighter.spec.primary);
    grad.addColorStop(1, fighter.spec.secondary);
    ctx.fillStyle = grad;
    ctx.fillRect(barX, y, width * frac, 26);
    ctx.strokeStyle = fighter.spec.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3, y - 3, width + 6, 32);
    // Low-health pulse.
    if (frac < 0.25) {
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(Date.now() / 150);
      ctx.fillStyle = '#ff3b30';
      ctx.fillRect(barX, y, width * frac, 26);
      ctx.globalAlpha = 1;
    }
    // Name and round pips.
    text(fighter.name, rightAligned ? x + width : x, y + 50, 24, PALETTE.text, rightAligned ? 'right' : 'left', '700');
    for (let i = 0; i < 2; i += 1) {
      const px = rightAligned ? x + width - 14 - i * 26 : x + 14 + i * 26;
      circle(ctx, px, y + 66, 9, i < fighter.wins ? fighter.spec.accent : 'rgba(255,255,255,0.18)');
    }
  }

  function drawHud(state, time) {
    const [ember, gale] = state.fighters;
    drawHealthBar(ember, 40, 26, 520, false);
    drawHealthBar(gale, 720, 26, 520, true);
    // Meter bars under the health bars.
    for (const [fighter, x] of [[ember, 40], [gale, 720]]) {
      const frac = fighter.meter / MAX_METER;
      context.fillStyle = 'rgba(10, 6, 20, 0.8)';
      context.fillRect(x, 100, 300, 14);
      context.fillStyle = frac >= 1 ? fighter.spec.accent : fighter.spec.glow;
      context.fillRect(x, 100, 300 * frac, 14);
      if (frac >= SPECIAL_COST / MAX_METER) {
        text(fighter.kind === 'ember' ? 'FIREBALL READY [H]' : 'WHIRLWIND READY [;]', x, 132, 16, fighter.spec.accent, 'left', '700');
      }
    }
    // Round timer.
    circle(context, FIELD.width / 2, 42, 34, 'rgba(10, 6, 20, 0.85)');
    context.strokeStyle = PALETTE.panelBorder;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(FIELD.width / 2, 42, 34, 0, Math.PI * 2);
    context.stroke();
    text(String(Math.ceil(state.timer)), FIELD.width / 2, 53, 34, PALETTE.text, 'center', '800');
    text(`ROUND ${state.round}`, FIELD.width / 2, 100, 17, PALETTE.muted, 'center', '700');
  }

  function drawBanner(state, screen) {
    // The match-end panel names the winner itself, so the banner stays out of its way.
    if (screen === SCREEN_MATCH_END) return;
    const show =
      state.phase === PHASE_INTRO ||
      state.phase === PHASE_ROUND_END ||
      state.phase === PHASE_MATCH_END ||
      (state.phase === PHASE_FIGHT && state.phaseTime < 0.7 && state.banner === 'FIGHT!');
    if (!show) return;
    const big = state.banner === 'K.O.!' || state.banner.endsWith('WINS');
    context.save();
    context.globalAlpha = 0.92;
    text(state.banner, FIELD.width / 2, 330, big ? 96 : 72, big ? '#ffd23f' : PALETTE.text, 'center', '900');
    context.restore();
    if (state.phase === PHASE_ROUND_END && state.winner) {
      text(`${state.winner.name} takes the round`, FIELD.width / 2, 380, 26, state.winner.spec.accent, 'center', '700');
    }
    if (state.phase === PHASE_MATCH_END && state.matchWinner) {
      text('Press Enter to fight again', FIELD.width / 2, 392, 24, PALETTE.muted, 'center');
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, width, height, 18);
    context.fill();
    context.strokeStyle = accent || PALETTE.panelBorder;
    context.lineWidth = 3;
    context.stroke();
    text(title, FIELD.width / 2, y + 74, 52, PALETTE.text, 'center', '900');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * 34, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 24, '#ffd23f', 'center', '700');
  }

  function drawTitle(state, time) {
    // Title over the live stage: the world (sky, floor, fighters) goes through the shot
    // camera when one is set, then the text is drawn full-frame over it.
    applyWorldTransform(state);
    drawSky();
    drawFloor();
    context.fillStyle = 'rgba(16, 8, 30, 0.5)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const f of state.fighters) drawFighter(f, time);
    applyViewTransform();
    text('GALEMBER', FIELD.width / 2, 190, 100, '#ffb347', 'center', '900');
    text('Ember  vs  Gale', FIELD.width / 2, 240, 30, PALETTE.text, 'center', '700');
    text('A same-screen two-player fighting game  ·  best of 3 rounds  ·  60 seconds a round', FIELD.width / 2, 300, 22, PALETTE.muted, 'center');
    text('P1 — A/D move · W jump · S block · F light · G heavy · H fireball', FIELD.width / 2, 380, 22, '#ffb347', 'center', '700');
    text('P2 — ←/→ move · ↑ jump · ↓ block · K light · L heavy · ; whirlwind', FIELD.width / 2, 414, 22, '#7ef0ff', 'center', '700');
    text('First to 2 round wins takes the match.  Fill your meter to unleash a special.', FIELD.width / 2, 462, 20, PALETTE.muted, 'center');
    const pulse = 0.65 + 0.35 * Math.sin(time * 3);
    context.globalAlpha = pulse;
    text('Press Enter or click to start', FIELD.width / 2, 540, 28, '#ffd23f', 'center', '800');
    context.globalAlpha = 1;
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on.
   * The world goes through the shot camera when a scene sets one; the HUD, banner and
   * panels are always drawn full-frame. */
  function draw(state, screen, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);

    if (screen === SCREEN_TITLE) {
      drawTitle(state, time);
      return;
    }
    applyWorldTransform(state);
    drawSky();
    drawFloor();
    for (const p of state.projectiles) drawProjectile(p, time);
    for (const f of state.fighters) drawFighter(f, time);
    drawSparks(state);
    applyViewTransform();
    drawHud(state, time);
    drawBanner(state, screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The fighters will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_MATCH_END) {
      // The banner already names the winner; the panel adds the rematch prompt.
      drawPanel(
        `${state.matchWinner ? state.matchWinner.name : 'Nobody'} wins`,
        [`${state.fighters[0].name} ${state.fighters[0].wins} — ${state.fighters[1].wins} ${state.fighters[1].name}`, 'Best of 3 rounds.'],
        'Press Enter to fight again',
        state.matchWinner ? state.matchWinner.spec.primary : PALETTE.panelBorder,
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
