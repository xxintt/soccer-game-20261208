// Sunset Strikers — team AI: chasers, markers, keepers and support runs.
// One clear job: decide where every non-controlled player runs, and what the
// AI does when it has the ball.

import { FIELD, FIELD_CX, FIELD_CY, GOAL_HALF, PLAYER_R, TUNE } from './config.js';
import { movePlayer, kickBall, shootBall } from './physics.js';

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Formation anchor for a player, shifted toward the ball so the team stays compact. */
export function anchorFor(p, ball, teamDir) {
  const shiftX = (ball.x - FIELD_CX) * 0.22;
  const shiftY = (ball.y - FIELD_CY) * 0.28;
  let x = p.homeX + shiftX * teamDir;
  let y = p.homeY + shiftY;
  // Forwards push up when their team has the ball.
  if (p.role === 'FW' && ball.lastTouch === p.team) x += 70 * teamDir;
  return { x, y };
}

/** Run one AI player for a frame. `controlled` is the human's player (never AI-driven). */
export function driveAI(p, mates, foes, ball, controlled, dt, now, onEvent) {
  const myGoalX = p.team === 'blue' ? FIELD.x : FIELD.x + FIELD.w;
  const oppGoalX = p.team === 'blue' ? FIELD.x + FIELD.w : FIELD.x;
  const dir = p.team === 'blue' ? 1 : -1;

  // --- Goalkeeper: hold the line between ball and goal, rush a close ball. ---
  if (p.role === 'GK') {
    const ballClose = Math.abs(ball.x - myGoalX) < 260 && Math.abs(ball.y - FIELD_CY) < 190;
    let tx;
    let ty;
    if (ballClose && ball.carrier === null) {
      tx = ball.x;
      ty = ball.y;
    } else {
      tx = myGoalX + (p.team === 'blue' ? 26 : -26);
      const t = Math.max(-1, Math.min(1, (ball.y - FIELD_CY) / (FIELD.h / 2)));
      ty = FIELD_CY + t * GOAL_HALF * 0.55;
    }
    stepToward(p, tx, ty, 0.92, dt);
    if (ball.carrier && ball.carrier.team !== p.team && dist(p, ball) < PLAYER_R + 26) {
      pokeBall(p, ball, now, onEvent);
    }
    return;
  }

  const hasBall = ball.carrier === p;
  const mateHasBall = ball.carrier && ball.carrier.team === p.team;

  // --- With the ball: dribble upfield, pass when pressed, shoot in range. ---
  if (hasBall) {
    const distToGoal = Math.abs(oppGoalX - p.x);
    const nearestFoe = foes.reduce((best, f) => Math.min(best, dist(p, f)), Infinity);
    if (distToGoal < 300) {
      const aimY = FIELD_CY + (Math.random() * 2 - 1) * (GOAL_HALF - 18);
      shootBall(ball, p.x, p.y, aimY, 0.85 + Math.random() * 0.15);
      ball.lastTouch = p.team;
      onEvent('shoot', p);
      return;
    }
    if (nearestFoe < 60 && Math.random() < 0.06) {
      const mate = pickPassTarget(p, mates, ball);
      if (mate) {
        kickBall(ball, p.x, p.y, mate.x + mate.vx * 0.25, mate.y + mate.vy * 0.25, TUNE.passSpeed);
        ball.lastTouch = p.team;
        onEvent('pass', p);
        return;
      }
    }
    const tx = oppGoalX - dir * 60;
    const ty = FIELD_CY + Math.sin(now * 0.7 + p.homeY) * 90;
    stepToward(p, tx, ty, 0.95, dt);
    return;
  }

  // --- Chasing: the closest outfield mate hunts the loose ball or the carrier. ---
  const chaser = nearestOutfield(mates, ball);
  if (!mateHasBall && chaser === p) {
    const target = ball.carrier && ball.carrier.team !== p.team ? ball.carrier : ball;
    stepToward(p, target.x, target.y, 1, dt);
    if (ball.carrier && ball.carrier.team !== p.team && dist(p, ball) < PLAYER_R + 24) {
      pokeBall(p, ball, now, onEvent);
    }
    return;
  }

  // --- Off the ball: hold shape, or make a support run upfield. ---
  const anchor = anchorFor(p, ball, dir);
  let tx = anchor.x;
  let ty = anchor.y;
  if (mateHasBall && p.role === 'FW') {
    // One forward makes a run behind the defence.
    tx = oppGoalX - dir * 150;
    ty = ball.y < FIELD_CY ? FIELD.y + 120 : FIELD.y + FIELD.h - 120;
  }
  stepToward(p, tx, ty, 0.75, dt);
}

function stepToward(p, tx, ty, speedScale, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) {
    movePlayer(p, 0, 0, false, dt);
    return;
  }
  movePlayer(p, (dx / d) * speedScale, (dy / d) * speedScale, false, dt);
}

/** The outfield mate closest to the ball (never the keeper, never the human). */
function nearestOutfield(mates, ball) {
  let best = null;
  let bestD = Infinity;
  for (const m of mates) {
    if (m.role === 'GK') continue;
    const d = dist(m, ball);
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  return best;
}

/** Best pass target: the mate most open in the direction of attack. */
function pickPassTarget(p, mates, ball) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === p || m.role === 'GK') continue;
    const forward = (m.x - p.x) * (p.team === 'blue' ? 1 : -1);
    const d = dist(p, m);
    const score = forward * 1.4 - d * 0.4 + (m.role === 'FW' ? 40 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/** A tackle: poke the ball loose in front of the tackler. */
export function pokeBall(p, ball, now, onEvent) {
  if (now - p.stealAt < TUNE.stealCooldown) return;
  p.stealAt = now;
  const carrier = ball.carrier;
  if (!carrier) return;
  const dx = ball.x - p.x;
  const dy = ball.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.carrier = null;
  ball.vx = (dx / len) * 300 + p.vx * 0.4;
  ball.vy = (dy / len) * 300 + p.vy * 0.4;
  ball.lastTouch = p.team;
  onEvent('steal', p);
}
