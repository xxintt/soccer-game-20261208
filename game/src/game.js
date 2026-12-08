// Sunset Strikers — match state machine: kickoff, goals, clock, switching, scenes.
// One clear job: own the match state and step it every frame.

import {
  FIELD, FIELD_CX, FIELD_CY, FORMATION, GOAL_HALF, MATCH_SECONDS, PLAYER_R, TEAMS, TUNE, WIN_GOALS,
} from './config.js';
import { makeBall, makePlayer, movePlayer, stepBall, kickBall, shootBall } from './physics.js';
import { driveAI, pokeBall } from './ai.js';
import { makeCrowd } from './render.js';

const CONFETTI = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f8f9fa', '#ff9f1c'];

export class Match {
  constructor(sounds) {
    this.sounds = sounds;
    this.time = 0;
    this.phase = 'menu'; // menu | playing | goal | paused | ended
    this.pauseFrom = null;
    this.score = { blue: 0, red: 0 };
    this.clock = MATCH_SECONDS;
    this.winGoals = WIN_GOALS;
    this.ball = makeBall();
    this.players = [];
    this.controlled = null;
    this.particles = [];
    this.crowd = makeCrowd();
    this.excitement = 0;
    this.goalTimer = 0;
    this.lastScorer = null;
    this.lastScorerName = '';
    this.kickoffTeam = 'blue';
    this.demo = false; // AI plays both sides (screenshot scenes, attract mode)
    this.menuButton = { x: 1280 / 2 - 130, y: 480, w: 260, h: 58 };
    this._buildTeams();
    this._kickoff('blue');
  }

  _buildTeams() {
    this.players = [];
    for (const [teamKey, team] of Object.entries(TEAMS)) {
      const dir = team.attackDir;
      FORMATION.forEach((slot, i) => {
        // Mirror the formation for red: red's x runs from the right.
        const fx = dir === 1 ? slot.x : 1 - slot.x;
        const x = FIELD.x + FIELD.w * fx;
        const y = FIELD.y + FIELD.h * slot.y;
        const p = makePlayer(teamKey, slot.role, x, y);
        p.number = i + 1;
        this.players.push(p);
      });
    }
  }

  _kickoff(team) {
    this._buildTeams();
    this.ball = makeBall();
    this.ball.lastTouch = team;
    // The kickoff team starts with the ball at the centre spot.
    const taker = this.players.find((p) => p.team === team && p.role === 'FW');
    this.ball.x = FIELD_CX;
    this.ball.y = FIELD_CY;
    this.ball.carrier = taker;
    taker.x = FIELD_CX - (team === 'blue' ? 30 : -30);
    taker.y = FIELD_CY;
    this._pickControlled();
  }

  /** The human plays the blue outfield player nearest the ball. */
  _pickControlled() {
    if (this.demo) {
      this.controlled = null;
      return;
    }
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== 'blue' || p.role === 'GK') continue;
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    this.controlled = best;
  }

  startMatch() {
    this.score = { blue: 0, red: 0 };
    this.clock = MATCH_SECONDS;
    this.phase = 'playing';
    this.kickoffTeam = 'blue';
    this._kickoff('blue');
    this.sounds.unlock();
    this.sounds.startMurmur();
    this.sounds.whistle();
  }

  /** Screenshot scenes (?scene=play|goal|end): jump straight to a lively state. */
  applyScene(scene) {
    if (scene === 'play') {
      this.demo = true;
      this.score = { blue: 1, red: 1 };
      this.clock = 72;
      this.phase = 'playing';
      this._kickoff('red');
      // Mid-attack: ball loose near the red box, both teams converging.
      this.ball.carrier = null;
      this.ball.x = FIELD.x + FIELD.w * 0.68;
      this.ball.y = FIELD_CY - 40;
      this.ball.vx = 180;
      this.ball.vy = 60;
      this._scatterMidfield();
    } else if (scene === 'goal') {
      this.demo = true;
      this.score = { blue: 2, red: 1 };
      this.clock = 41;
      this.phase = 'goal';
      this.goalTimer = 1.1;
      this.sceneGoal = true; // screenshot scene: hold the celebration still
      this.lastScorer = 'blue';
      this.lastScorerName = 'Azure Coast';
      this.ball.x = FIELD.x + FIELD.w - 8;
      this.ball.y = FIELD_CY + 12;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.excitement = 1;
      this._burstConfetti(FIELD.x + FIELD.w - 40, FIELD_CY);
      this._scatterMidfield();
    } else if (scene === 'end') {
      this.demo = true;
      this.score = { blue: 3, red: 2 };
      this.clock = 0;
      this.phase = 'ended';
      this.ball.x = FIELD_CX;
      this.ball.y = FIELD_CY;
    }
  }

  _scatterMidfield() {
    for (const p of this.players) {
      if (p.role === 'GK') continue;
      p.x = Math.max(FIELD.x + 30, Math.min(FIELD.x + FIELD.w - 30, p.x + (Math.random() - 0.5) * 320));
      p.y = Math.max(FIELD.y + 30, Math.min(FIELD.y + FIELD.h - 30, p.y + (Math.random() - 0.5) * 260));
    }
  }

  _burstConfetti(x, y) {
    for (let i = 0; i < 130; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 520,
        vy: -Math.random() * 420 - 60,
        life: 1.6 + Math.random() * 0.9,
        maxLife: 2.5,
        color: CONFETTI[i % CONFETTI.length],
      });
    }
  }

  _onEvent(kind, p) {
    if (kind === 'shoot' || kind === 'pass') this.sounds.pass();
    if (kind === 'steal') this.sounds.kick(0.6);
  }

  step(dt, input) {
    this.time += dt;
    this.excitement = Math.max(0, this.excitement - dt * 0.45);
    this._stepParticles(dt);

    if (this.phase === 'menu') {
      this._stepMenu(input);
      this._idleBall(dt);
      return;
    }
    if (this.phase === 'paused') {
      if (input.wasPressed('p', 'P', 'Escape')) this.phase = this.pauseFrom || 'playing';
      return;
    }
    if (this.phase === 'goal') {
      if (this.sceneGoal) {
        // Screenshot scene: hold the celebration — crowd keeps jumping,
        // fresh confetti keeps falling, the banner stays up.
        this.excitement = 1;
        if (this.particles.length < 50) this._burstConfetti(FIELD.x + FIELD.w - 40, FIELD_CY);
        this._stepPlayersIdle(dt);
        return;
      }
      this.goalTimer -= dt;
      this._stepPlayersIdle(dt);
      if (this.goalTimer <= 0) {
        if (this._pendingFullTime) {
          this._pendingFullTime = false;
          this._fullTime();
        } else {
          this.phase = 'playing';
          this._kickoff(this.lastScorer === 'blue' ? 'red' : 'blue');
        }
      }
      return;
    }
    if (this.phase === 'ended') {
      if (input.wasPressed('r', 'R') || input.mouse.clicked) this.startMatch();
      this._stepPlayersIdle(dt);
      return;
    }
    // --- playing ---
    if (input.wasPressed('p', 'P', 'Escape')) {
      this.pauseFrom = 'playing';
      this.phase = 'paused';
      return;
    }
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this._fullTime();
      return;
    }

    this._stepControlled(input, dt);
    this._stepAI(dt);
    this._stepBall(dt);
    this._maybeSwitchControl();
  }

  _stepMenu(input, ) {
    const b = this.menuButton;
    const inBtn =
      input.mouse.x >= b.x && input.mouse.x <= b.x + b.w &&
      input.mouse.y >= b.y && input.mouse.y <= b.y + b.h;
    if ((input.mouse.clicked && inBtn) || input.wasPressed('Enter')) this.startMatch();
  }

  /** Menu attract mode: the ball drifts and the teams hold shape. */
  _idleBall(dt) {
    this.ball.x = FIELD_CX + Math.sin(this.time * 0.5) * 40;
    this.ball.y = FIELD_CY + Math.cos(this.time * 0.35) * 26;
    for (const p of this.players) {
      const dx = p.homeX - p.x;
      const dy = p.homeY - p.y;
      p.x += dx * dt * 0.8;
      p.y += dy * dt * 0.8;
    }
  }

  _stepPlayersIdle(dt) {
    for (const p of this.players) movePlayer(p, 0, 0, false, dt);
    stepBall(this.ball, dt);
  }

  _stepControlled(input, dt) {
    const me = this.controlled;
    if (!me) return; // demo mode: AI runs both sides
    const mv = input.moveVector();
    movePlayer(me, mv.x, mv.y, input.sprint, dt);

    // Dribble: the ball rides just ahead of the carrier.
    if (this.ball.carrier === me) {
      this.ball.x = me.x + me.faceX * 24;
      this.ball.y = me.y + me.faceY * 24;
      this.ball.vx = me.vx;
      this.ball.vy = me.vy;
    }

    // Shoot: SPACE, aimed with up/down (or the mouse height).
    if (input.wasPressed(' ') && this.ball.carrier === me) {
      const aimY = input.down('w', 'ArrowUp')
        ? FIELD_CY - GOAL_HALF + 22
        : input.down('s', 'ArrowDown')
          ? FIELD_CY + GOAL_HALF - 22
          : FIELD_CY + (input.mouse.y - FIELD_CY) * 0.35;
      const power = 0.6 + 0.4 * (me.stamina / 100);
      shootBall(this.ball, me.x, me.y, aimY, power);
      this.ball.lastTouch = 'blue';
      me.stamina = Math.max(0, me.stamina - 12);
      this.sounds.kick(1);
      return;
    }

    // Pass: X passes to the best mate in the facing direction;
    // a mouse click passes toward the clicked point instead.
    if (input.wasPressed('x', 'X', 'k', 'K') && this.ball.carrier === me) {
      this._passFrom(me, me.faceX, me.faceY);
      return;
    }
    if (input.mouse.clicked && this.ball.carrier === me) {
      this._passFrom(me, input.mouse.clickX - me.x, input.mouse.clickY - me.y, true);
    }

    // Tackle: run into the carrier to poke the ball loose.
    const carrier = this.ball.carrier;
    if (carrier && carrier.team === 'red') {
      const d = Math.hypot(carrier.x - me.x, carrier.y - me.y);
      if (d < PLAYER_R + 24) pokeBall(me, this.ball, this.time, (k, p) => this._onEvent(k, p));
    }
  }

  _passFrom(me, dx, dy, towardClick = false) {
    let best = null;
    let bestScore = -Infinity;
    for (const m of this.players) {
      if (m.team !== 'blue' || m === me || m.role === 'GK') continue;
      const mx = m.x - me.x;
      const my = m.y - me.y;
      const d = Math.hypot(mx, my) || 1;
      const align = (mx * dx + my * dy) / (d * (Math.hypot(dx, dy) || 1));
      const score = align * 2 - d / 400 + (towardClick ? 0 : m.role === 'FW' ? 0.25 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    if (!best) return;
    const lead = 0.22;
    kickBall(
      this.ball, me.x, me.y,
      best.x + best.vx * lead, best.y + best.vy * lead,
      560,
    );
    this.ball.lastTouch = 'blue';
    this.sounds.pass();
  }

  _stepAI(dt) {
    for (const p of this.players) {
      if (p === this.controlled) continue;
      const mates = this.players.filter((q) => q.team === p.team);
      const foes = this.players.filter((q) => q.team !== p.team);
      // In demo mode the blue side is AI too; the human's side otherwise.
      driveAI(p, mates, foes, this.ball, this.controlled, dt, this.time, (k, pp) => this._onEvent(k, pp));
      // AI dribbling: keep the ball glued to its carrier.
      if (this.ball.carrier === p) {
        this.ball.x = p.x + p.faceX * 24;
        this.ball.y = p.y + p.faceY * 24;
        this.ball.vx = p.vx;
        this.ball.vy = p.vy;
      }
    }
  }

  _stepBall(dt) {
    if (this.ball.carrier) return;
    const result = stepBall(this.ball, dt);
    if (result === 'post') {
      this.sounds.clank();
      return;
    }
    if (result === 'blue' || result === 'red') this._goal(result);
  }

  _goal(team) {
    this.score[team] += 1;
    this.lastScorer = team;
    this.lastScorerName = TEAMS[team].name;
    this.phase = 'goal';
    this.goalTimer = TUNE.goalCelebrate;
    this.excitement = 1;
    this.sounds.cheer();
    this.sounds.whistle();
    const gx = team === 'blue' ? FIELD.x + FIELD.w - 30 : FIELD.x + 30;
    this._burstConfetti(gx, FIELD_CY);
    if (this.score[team] >= WIN_GOALS) {
      // Let the crowd enjoy it, then blow full time.
      this.goalTimer = Math.max(this.goalTimer, 2.2);
      this._pendingFullTime = true;
    }
  }

  _fullTime() {
    this.phase = 'ended';
    this.sounds.whistle(true);
    this.sounds.cheer();
    this.excitement = 1;
    this._burstConfetti(FIELD_CX, FIELD_CY - 120);
  }

  _maybeSwitchControl() {
    if (this.demo) return;
    // Switch to the carrier when we win the ball, or to the nearest blue
    // outfield player when the ball is loose and closer to someone else.
    if (this.ball.carrier && this.ball.carrier.team === 'blue') {
      if (this.ball.carrier.role !== 'GK') this.controlled = this.ball.carrier;
      return;
    }
    if (!this.ball.carrier && this.controlled) {
      let best = this.controlled;
      let bestD = Math.hypot(best.x - this.ball.x, best.y - this.ball.y);
      for (const p of this.players) {
        if (p.team !== 'blue' || p.role === 'GK') continue;
        const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
        if (d < bestD - 40) {
          bestD = d;
          best = p;
        }
      }
      this.controlled = best;
    }
  }

  _stepParticles(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.vy += 520 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }
}
