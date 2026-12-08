// Sunset Strikers — ball and player physics.
// One clear job: move bodies, bounce the ball off the pitch frame, and spot goals.

import { BALL_R, FIELD, GOAL_DEPTH, GOAL_HALF, FIELD_CY, PLAYER_R, TUNE } from './config.js';

export function makeBall() {
  return { x: FIELD.x + FIELD.w / 2, y: FIELD_CY, z: 0, vz: 0, vx: 0, vy: 0, carrier: null, lastTouch: null };
}

export function makePlayer(team, role, x, y) {
  return {
    team, role, x, y, vx: 0, vy: 0,
    homeX: x, homeY: y,
    stamina: 100,
    faceX: team === 'blue' ? 1 : -1, faceY: 0,
    stealAt: -10, // last steal time, for the cooldown
  };
}

export function clampToPitch(p, r = PLAYER_R) {
  p.x = Math.max(FIELD.x + r, Math.min(FIELD.x + FIELD.w - r, p.x));
  p.y = Math.max(FIELD.y + r, Math.min(FIELD.y + FIELD.h - r, p.y));
}

/** Accelerate a player toward a move vector, with sprint speed and stamina. */
export function movePlayer(p, mx, my, sprint, dt) {
  const wantSprint = sprint && p.stamina > 1 && (mx !== 0 || my !== 0);
  const max = wantSprint ? TUNE.sprintMax : TUNE.playerMax;
  p.stamina = Math.max(0, Math.min(100, p.stamina + (wantSprint ? -TUNE.sprintDrain : TUNE.sprintRegen) * dt));
  p.vx += mx * TUNE.playerAccel * dt;
  p.vy += my * TUNE.playerAccel * dt;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > max) {
    p.vx = (p.vx / speed) * max;
    p.vy = (p.vy / speed) * max;
  }
  // Friction when no input: players stop quickly, sprinters slide a little.
  if (mx === 0 && my === 0) {
    const damp = Math.pow(0.0015, dt);
    p.vx *= damp;
    p.vy *= damp;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my) || 1;
    p.faceX = mx / len;
    p.faceY = my / len;
  }
  clampToPitch(p);
}

/** Step the ball: friction, fake height arc, walls, and goal mouths. Returns 'blue' | 'red' | 'post' | null. */
export function stepBall(ball, dt) {
  const damp = Math.exp(-TUNE.ballFriction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Fake height: a shot rises and falls back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 520 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < TUNE.ballStop) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const left = FIELD.x;
  const right = FIELD.x + FIELD.w;
  const top = FIELD.y;
  const bottom = FIELD.y + FIELD.h;
  const inMouth = Math.abs(ball.y - FIELD_CY) < GOAL_HALF - BALL_R;

  // Top and bottom walls always bounce.
  if (ball.y < top + BALL_R) { ball.y = top + BALL_R; ball.vy = Math.abs(ball.vy) * 0.82; }
  if (ball.y > bottom - BALL_R) { ball.y = bottom - BALL_R; ball.vy = -Math.abs(ball.vy) * 0.82; }

  // Behind each goal: a low wall, except the mouth itself.
  if (ball.x < left + BALL_R) {
    if (inMouth && ball.vx < 0) return 'red'; // into the left goal: red concedes, blue scores
    ball.x = left + BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.82;
    return postHit(ball, 'left');
  }
  if (ball.x > right - BALL_R) {
    if (inMouth && ball.vx > 0) return 'blue'; // into the right goal: blue concedes, red scores
    ball.x = right - BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.82;
    return postHit(ball, 'right');
  }
  // The goal frame inside the pitch: the ball can rest in the net box.
  if (ball.x < left - GOAL_DEPTH) ball.x = left - GOAL_DEPTH;
  if (ball.x > right + GOAL_DEPTH) ball.x = right + GOAL_DEPTH;
  return null;
}

/** A hard hit on the post rattles it; the caller plays the clank. */
function postHit(ball, side) {
  const postY = FIELD_CY - GOAL_HALF;
  const postY2 = FIELD_CY + GOAL_HALF;
  const nearPost = Math.min(Math.abs(ball.y - postY), Math.abs(ball.y - postY2));
  const inMouthBand = Math.abs(ball.y - FIELD_CY) < GOAL_HALF + 6;
  if (inMouthBand && nearPost < 16 && Math.hypot(ball.vx, ball.vy) > 320) return 'post';
  return null;
}

/** A pass: the ball leaves the carrier toward a point, with a lead for a moving target. */
export function kickBall(ball, fromX, fromY, toX, toY, speed, rise = 0) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.z = 0;
  ball.vz = rise;
  ball.carrier = null;
}

/** A shot: fast, rising, aimed at a spot inside the goal mouth. */
export function shootBall(ball, fromX, fromY, aimY, power = 1) {
  const dir = fromX < FIELD.x + FIELD.w / 2 ? 1 : -1;
  const goalX = dir > 0 ? FIELD.x + FIELD.w + 6 : FIELD.x - 6;
  const dx = goalX - fromX;
  const dy = aimY - fromY;
  const len = Math.hypot(dx, dy) || 1;
  const speed = TUNE.shootSpeed * (0.75 + 0.25 * power);
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.z = 0;
  ball.vz = TUNE.shootRise * (0.7 + 0.3 * power);
  ball.carrier = null;
}
