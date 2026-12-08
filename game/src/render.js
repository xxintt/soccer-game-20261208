// Sunset Strikers — everything drawn: pitch, stands, crowd, players, ball, HUD.
// One clear job: turn the match state into a picture. No game logic here.

import { BALL_R, CANVAS_H, CANVAS_W, FIELD, FIELD_CX, FIELD_CY, GOAL_DEPTH, GOAL_HALF, PLAYER_R, TEAMS } from './config.js';

const STAND_TOP = 26;
const STAND_BOTTOM = CANVAS_H - 26;

export function makeCrowd(seedCount = 420) {
  // Deterministic crowd dots: fixed seats, random colours, seeded by index.
  const dots = [];
  let s = 1234567;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const palette = ['#ffd166', '#ef476f', '#06d6a0', '#f8f9fa', '#118ab2', '#ff9f1c', '#e07a5f', '#81b29a'];
  for (let i = 0; i < seedCount; i++) {
    const zone = i % 4; // 0 top, 1 bottom, 2 left, 3 right
    let x;
    let y;
    if (zone === 0) { x = 40 + rnd() * (CANVAS_W - 80); y = STAND_TOP + 8 + rnd() * 62; }
    else if (zone === 1) { x = 40 + rnd() * (CANVAS_W - 80); y = STAND_BOTTOM - 70 + rnd() * 62; }
    else if (zone === 2) { x = 34 + rnd() * 66; y = 100 + rnd() * (CANVAS_H - 200); }
    else { x = CANVAS_W - 100 + rnd() * 66; y = 100 + rnd() * (CANVAS_H - 200); }
    dots.push({ x, y, r: 3 + rnd() * 2.4, c: palette[Math.floor(rnd() * palette.length)], ph: rnd() * Math.PI * 2 });
  }
  return dots;
}

export function drawScene(ctx, state) {
  drawStands(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawParticles(ctx, state);
  drawHUD(ctx, state);
  if (state.phase === 'menu') drawMenu(ctx, state);
  if (state.phase === 'goal') drawGoalBanner(ctx, state);
  if (state.phase === 'ended') drawFullTime(ctx, state);
  if (state.phase === 'paused') drawPaused(ctx);
}

function drawStands(ctx, state) {
  ctx.fillStyle = '#14243d';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Floodlight glow at the corners.
  const glow = ctx.createRadialGradient(60, 40, 10, 60, 40, 260);
  glow.addColorStop(0, 'rgba(255,244,200,0.20)');
  glow.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 320, 300);
  const glow2 = ctx.createRadialGradient(CANVAS_W - 60, 40, 10, CANVAS_W - 60, 40, 260);
  glow2.addColorStop(0, 'rgba(255,244,200,0.20)');
  glow2.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(CANVAS_W - 320, 0, 320, 300);

  // The crowd: dots that jump when excitement is high.
  const jump = state.excitement;
  for (const d of state.crowd) {
    const dy = jump > 0.05 ? -Math.abs(Math.sin(state.time * 9 + d.ph)) * jump * 14 : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y + dy, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stand boards.
  ctx.fillStyle = '#0e1a2e';
  ctx.fillRect(0, 96, CANVAS_W, 14);
  ctx.fillRect(0, CANVAS_H - 110, CANVAS_W, 14);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ SUNSET STRIKERS ★   SEASIDE ARENA   ★   KICK OFF AT DUSK   ★', CANVAS_W / 2, 106);
}

function drawPitch(ctx) {
  const { x, y, w, h } = FIELD;
  // Mow stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(x + (w / 10) * i, y, w / 10 + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(FIELD_CX, y);
  ctx.lineTo(FIELD_CX, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(FIELD_CX, FIELD_CY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(FIELD_CX, FIELD_CY, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 150, FIELD_CY - 150, 150, 300);
    ctx.strokeRect(side === 0 ? x : x + w - 62, FIELD_CY - 88, 62, 176);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(bx + dir * 108, FIELD_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs (quarter circles inside the pitch).
    const cornerAngles = [
      [0, Math.PI / 2], [Math.PI / 2, Math.PI], [Math.PI * 1.5, Math.PI * 2], [Math.PI, Math.PI * 1.5],
    ];
    [[x, y, 0], [x + w, y, 1], [x, y + h, 2], [x + w, y + h, 3]].forEach(([cx, cy, i]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, cornerAngles[i][0], cornerAngles[i][1]);
      ctx.stroke();
    });
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const gx = side === 0 ? FIELD.x - GOAL_DEPTH : FIELD.x + FIELD.w;
    const gw = GOAL_DEPTH;
    const gy = FIELD_CY - GOAL_HALF;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, gy, gw, GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (GOAL_HALF * 2 * i) / 4);
      ctx.lineTo(gx + gw, gy + (GOAL_HALF * 2 * i) / 4);
      ctx.stroke();
    }
    for (let i = 0; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (gw * i) / 3, gy);
      ctx.lineTo(gx + (gw * i) / 3, gy + GOAL_HALF * 2);
      ctx.stroke();
    }
    // Frame and posts.
    ctx.strokeStyle = '#f8f9fa';
    ctx.lineWidth = 5;
    ctx.strokeRect(gx, gy, gw, GOAL_HALF * 2);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(side === 0 ? FIELD.x : FIELD.x + FIELD.w, FIELD_CY - GOAL_HALF, 6, 0, Math.PI * 2);
    ctx.arc(side === 0 ? FIELD.x : FIELD.x + FIELD.w, FIELD_CY + GOAL_HALF, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayers(ctx, state) {
  for (const p of state.players) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + PLAYER_R - 2, PLAYER_R, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit.
    ctx.fillStyle = team.shirt;
    ctx.strokeStyle = team.shirtDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = team.shorts;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * (PLAYER_R + 3), p.y + p.faceY * (PLAYER_R + 3));
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Controlled player: ring + stamina bar.
    if (state.controlled === p) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
      ctx.stroke();
      const bw = 44;
      const bx = p.x - bw / 2;
      const by = p.y + PLAYER_R + 10;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
      ctx.fillStyle = p.stamina > 30 ? '#7CFC9A' : '#ffb703';
      ctx.fillRect(bx, by, bw * (p.stamina / 100), 5);
    }
    // Keeper gloves: a white dot for the keeper.
    if (p.role === 'GK') {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('GK', p.x, p.y - PLAYER_R - 9);
    }
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  // Shadow shrinks as the ball rises.
  const shScale = 1 - Math.min(0.45, b.z / 400);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 4, BALL_R * shScale, 4 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - b.z * 0.45;
  // Motion trail when it travels.
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - (b.vx / speed) * 26, by - (b.vy / speed) * 26);
    ctx.lineTo(b.x, by);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(b.x - 2.5, by - 2, 2.6, 0, Math.PI * 2);
  ctx.arc(b.x + 3.5, by + 2.5, 2.2, 0, Math.PI * 2);
  ctx.arc(b.x + 1, by - 4.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawHUD(ctx, state) {
  // Scoreboard bar: AZR | score | clock | CRI, all on one line.
  const bw = 560;
  const bx = (CANVAS_W - bw) / 2;
  ctx.fillStyle = 'rgba(10,18,32,0.88)';
  ctx.beginPath();
  ctx.roundRect(bx, 4, bw, 46, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS.blue.shirt;
  ctx.fillText('AZR', bx + 58, 28);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${state.score.blue} — ${state.score.red}`, bx + 190, 28);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px system-ui, monospace';
  ctx.fillText(fmtClock(state.clock), bx + 330, 28);
  ctx.fillStyle = TEAMS.red.shirt;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('CRI', bx + bw - 58, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`FIRST TO ${state.winGoals}`, 18, 26);
  ctx.fillText(state.phase === 'playing' ? 'WASD move · SHIFT sprint · SPACE shoot · X / CLICK pass' : '', 18, CANVAS_H - 8);
  // Score bug at the top corners: team names.
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fc4ff';
  ctx.fillText('AZURE COAST  (you)', 18, 62);
  ctx.fillStyle = '#ffb3ab';
  ctx.textAlign = 'right';
  ctx.fillText('CRIMSON HARBOR', CANVAS_W - 18, 62);
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(8,14,28,${alpha})`;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function drawMenu(ctx, state) {
  overlay(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('SUNSET STRIKERS', CANVAS_W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Azure Coast  vs  Crimson Harbor  ·  5-a-side  ·  2 minutes, first to 3', CANVAS_W / 2, 310);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText('WASD / arrows — move     SHIFT — sprint (uses stamina)', CANVAS_W / 2, 370);
  ctx.fillText('SPACE — shoot at goal     X or CLICK — pass toward a teammate', CANVAS_W / 2, 400);
  ctx.fillText('P — pause     The gold ring is you. Shape the move, then finish it.', CANVAS_W / 2, 430);
  // Start button.
  const btn = state.menuButton;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 12);
  ctx.fill();
  ctx.fillStyle = '#1a2a44';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('KICK OFF', CANVAS_W / 2, btn.y + btn.h / 2 + 1);
  ctx.fillStyle = '#8fa8c8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Click KICK OFF or press Enter — sound starts after your first click', CANVAS_W / 2, 560);
}

function drawGoalBanner(ctx, state) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const pop = 1 + Math.sin(Math.min(1, state.goalTimer * 4) * Math.PI) * 0.08;
  ctx.save();
  ctx.translate(CANVAS_W / 2, 300);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(8,14,28,0.72)';
  ctx.beginPath();
  ctx.roundRect(-260, -52, 520, 104, 16);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('GOAL!', 0, -6);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${state.lastScorerName}  ·  ${state.score.blue} — ${state.score.red}`, 0, 34);
  ctx.restore();
}

function drawFullTime(ctx, state) {
  overlay(ctx, 0.66);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_W / 2, 260);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`Azure Coast ${state.score.blue} — ${state.score.red} Crimson Harbor`, CANVAS_W / 2, 330);
  const verdict =
    state.score.blue > state.score.red ? 'Azure Coast lift the Seaside Cup!' :
    state.score.blue < state.score.red ? 'Crimson Harbor take it at the death.' :
    'Honours even at the Seaside Arena.';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText(verdict, CANVAS_W / 2, 390);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R or click to play again', CANVAS_W / 2, 460);
}

function drawPaused(ctx) {
  overlay(ctx, 0.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED — press P to resume', CANVAS_W / 2, CANVAS_H / 2);
}
