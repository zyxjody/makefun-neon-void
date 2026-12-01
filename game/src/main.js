// NEON VOID entry point: fixed-step loop, state machine, input wiring
// and the ?scene= staging used for the screenshots. The live game and
// the staged scenes share the same world and renderer, so every
// screenshot is a real frame of the game's own code.
import { VIEW, PLAYER } from './config.js';
import { createWorld, startGame, step, spawnEnemy } from './world.js';
import { createInput, attachInput, attachMouse, keyDown, keyPressed, endFrame } from './input.js';
import { createAudio, unlockAudio, toggleMute, sfx } from './audio.js';
import { draw } from './render.js';

const BEST_KEY = 'neon-void-best';
const params = new URLSearchParams(location.search);
const scene = params.get('scene') || '';
const seed = Number(params.get('seed') || '7') || 7;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput();
attachInput(input, window);
attachMouse(input, canvas);
const audio = createAudio();

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY) || '0') || 0;
  } catch {
    return 0;
  }
}
function saveBest(n) {
  try {
    localStorage.setItem(BEST_KEY, String(n));
  } catch { /* private mode: best score just does not persist */ }
}

const world = createWorld(seed);
world.best = loadBest();

let paused = false;
let staged = false; // screenshot scenes: staged once, then rendered frozen
let novaQueued = false;

// --- screenshot staging -------------------------------------------------
// Each scene is built by running the real simulation forward, then the
// frame is frozen so the capture always shows a ship, bullets and a
// combo — never a ship that drifted into a diver mid-capture.
function stagePlay(targetWave, targetScore, targetCombo) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const w = createWorld(seed + attempt);
    w.best = Math.max(world.best, targetScore);
    startGame(w, w.best);
    w.wave = targetWave;
    w.score = targetScore;
    w.combo = targetCombo;
    w.multiplier = Math.min(8, 1 + Math.floor(targetCombo / 2));
    w.comboTimer = 2.5;
    w.nova = 2;
    w.autopilot = true;
    // A few enemies already on screen so the first frame is busy.
    spawnEnemy(w, 'dart', 200, 120);
    spawnEnemy(w, 'diamond', 480, 90);
    spawnEnemy(w, 'diver', 720, 140);
    spawnEnemy(w, 'brute', 480, 70);
    spawnEnemy(w, 'dart', 820, 200);
    for (let i = 0; i < 150; i++) step(w, 1 / 60, { mx: 0, my: 0, nova: false });
    if (w.player.alive && w.enemies.length >= 3 && w.bullets.length >= 4) {
      Object.assign(world, w);
      world.rng = w.rng;
      return;
    }
  }
  // Fallback: the last attempt still shows a live ship.
  startGame(world, world.best);
  world.autopilot = true;
}

function stageScene(name) {
  if (name === 'play') {
    stagePlay(3, 12500, 6);
  } else if (name === 'nova') {
    stagePlay(4, 18750, 8);
    step(world, 1 / 60, { mx: 0, my: 0, nova: true });
    for (let i = 0; i < 8; i++) step(world, 1 / 60, { mx: 0, my: 0, nova: false });
    world.banner = '';
  } else if (name === 'over') {
    startGame(world, 24800);
    world.wave = 6;
    world.score = 24800;
    world.best = 24800;
    world.kills = 87;
    world.lives = 0;
    world.nova = 0;
    world.state = 'over';
    world.deathCause = 'rammed by a diver';
    world.banner = '';
    spawnEnemy(world, 'dart', 180, 130);
    spawnEnemy(world, 'diamond', 760, 110);
    spawnEnemy(world, 'diver', 480, 180);
  } else {
    // Title: a few drifters behind the title card, best score on show.
    world.best = Math.max(world.best, 12500);
    spawnEnemy(world, 'dart', 170, 120);
    spawnEnemy(world, 'diamond', 480, 90);
    spawnEnemy(world, 'diver', 790, 150);
    spawnEnemy(world, 'brute', 640, 80);
    world.time = 1.2;
  }
  staged = true;
}

// --- live controls ------------------------------------------------------
function readControls() {
  const left = keyDown(input, 'ArrowLeft') || keyDown(input, 'KeyA');
  const right = keyDown(input, 'ArrowRight') || keyDown(input, 'KeyD');
  const up = keyDown(input, 'ArrowUp') || keyDown(input, 'KeyW');
  const down = keyDown(input, 'ArrowDown') || keyDown(input, 'KeyS');
  let mx = (right ? 1 : 0) - (left ? 1 : 0);
  let my = (down ? 1 : 0) - (up ? 1 : 0);
  // Mouse steers when it moved recently and no arrow key is held.
  if (input.usingMouse && mx === 0 && my === 0 && world.state === 'playing') {
    const dx = input.mouseX - world.player.x;
    const dy = input.mouseY - world.player.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      mx = dx / d;
      my = dy / d;
    }
  }
  const nova = novaQueued || keyPressed(input, 'Space');
  novaQueued = false;
  return { mx, my, nova };
}

function playEvents(events) {
  for (const e of events) {
    if (e === 'shoot') sfx.shoot(audio);
    else if (e === 'kill') sfx.boom(audio);
    else if (e === 'pickup') sfx.pickup(audio);
    else if (e === 'waveClear') sfx.waveClear(audio);
    else if (e === 'nova') sfx.nova(audio);
    else if (e === 'hurt') sfx.hurt(audio);
  }
}

canvas.addEventListener('mousedown', (e) => {
  unlockAudio(audio);
  if (world.state === 'title') {
    startGame(world, world.best);
  } else if (world.state === 'over') {
    startGame(world, world.best);
  } else if (world.state === 'playing') {
    // Click edge only: a held click must not spend a nova every frame.
    novaQueued = true;
  }
  e.preventDefault();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter') {
    unlockAudio(audio);
    if (world.state === 'title' || world.state === 'over') startGame(world, world.best);
  }
  if (e.code === 'KeyP' && world.state === 'playing') paused = !paused;
  if (e.code === 'KeyM') toggleMute(audio);
});

// --- main loop ----------------------------------------------------------
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  if (staged) {
    draw(ctx, world);
    return;
  }
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (paused) {
    draw(ctx, world);
    ctx.fillStyle = 'rgba(4,2,16,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.font = 'bold 40px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText('PAUSED — P TO RESUME', VIEW.width / 2, VIEW.height / 2);
    endFrame(input);
    return;
  }
  acc += dt;
  while (acc >= STEP) {
    acc -= STEP;
    if (world.state === 'playing') {
      const ctl = readControls();
      const events = step(world, STEP, ctl);
      playEvents(events);
      if (world.state === 'over') {
        sfx.gameOver(audio);
        if (world.score > loadBest()) saveBest(world.score);
        world.best = Math.max(world.best, world.score);
      }
    } else {
      // Title / game-over: keep the stars drifting.
      step(world, STEP, { mx: 0, my: 0, nova: false });
    }
    endFrame(input);
  }
  draw(ctx, world);
}

if (scene) {
  stageScene(scene);
  world.shake = 0; // staged frame: no random shake offset between captures
  draw(ctx, world);
}
requestAnimationFrame(frame);
