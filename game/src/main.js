// Sunset Strikers — bootstrap: canvas, loop, error trap, screenshot scenes.
// One clear job: start the match and keep it running at a steady frame rate.

import { CANVAS_W, CANVAS_H } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Match } from './game.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

// Any runtime error is recorded on the page so a headless check can see it.
window.addEventListener('error', (e) => {
  document.title = `GAME ERROR: ${e.message}`;
  document.body.setAttribute('data-game-error', String(e.message));
});
window.addEventListener('unhandledrejection', (e) => {
  document.title = `GAME ERROR: ${e.reason}`;
  document.body.setAttribute('data-game-error', String(e.reason));
});

const input = new Input(canvas);
const sounds = new SoundBank();
const match = new Match(sounds);

// Screenshot scenes (?scene=menu|play|goal|end) jump straight to a lively state.
const scene = new URLSearchParams(window.location.search).get('scene');
if (scene) match.applyScene(scene);

// First user gesture unlocks audio (browsers require it).
const unlock = () => {
  sounds.unlock();
  sounds.startMurmur();
};
window.addEventListener('pointerdown', unlock, { once: true });
window.addEventListener('keydown', unlock, { once: true });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  match.step(dt, input);
  drawScene(ctx, match);
  input.consume();
  // Live status for screen readers (and for a quick automated smoke check).
  const status = document.getElementById('status');
  if (status) {
    status.textContent =
      `Sunset Strikers, ${match.phase}, Azure Coast ${match.score.blue}, ` +
      `Crimson Harbor ${match.score.red}, ${Math.ceil(match.clock)} seconds left.`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
