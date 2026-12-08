// Sunset Cup: wire the canvas, the input, the sound and the loop together.
// A ?shot=start|play|goal|end URL stages one frozen scene for screenshots
// instead of starting the interactive match.
import { STEP } from './config.js';
import { VIEW_HEIGHT, VIEW_WIDTH, render } from './render.js';
import { attachInput, consumeEdges, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, stepWorld } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '20261208', 10) || 20261208;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
  canvas.style.width = `${Math.floor(VIEW_WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_HEIGHT * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shotName) {
  // Screenshot mode: stage the scene, draw it once, and stop.
  const world = stageShot(shotName, seed);
  render(ctx, world);
  document.title = `Sunset Cup — ${shotName}`;
  window.__game = { world, shot: shotName };
  window.__shotReady = true;
} else {
  const input = createInput();
  const audio = createAudio();
  const world = createWorld(seed);
  attachInput(input, canvas);
  window.__game = { world, input, audio };

  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      stepWorld(world, input, audio, STEP);
      consumeEdges(input);
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 5) accumulator = 0;
    render(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
