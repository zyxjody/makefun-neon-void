// NEON VOID simulation. Pure logic: no DOM, no Canvas, no Math.random,
// no Date. Given the same seed and the same control inputs it always
// produces the same world, so Node can play a full game headlessly and
// the browser can replay the exact screenshot scenes.
//
// Controls passed to step(): { mx, my, nova } where mx/my are -1..1
// movement axes and nova is true on the frame the bomb is triggered.
// The returned events list tells the renderer / sound layer what
// happened this frame (shots, kills, pickups, deaths, wave clear...).
import { PLAYER, NOVA, ENEMIES, WAVES, SCORING, DROPS, TIMING, VIEW } from './config.js';
import { makeRng, range, pick } from './random.js';

export function createWorld(seed = 20261202) {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({
      x: rng() * VIEW.width,
      y: rng() * VIEW.height,
      z: 0.25 + rng() * 0.75,
      r: 0.6 + rng() * 1.6,
      tw: rng() * Math.PI * 2,
    });
  }
  return {
    seed,
    rng,
    time: 0,
    state: 'title', // title | playing | over
    score: 0,
    best: 0,
    wave: 1,
    lives: PLAYER.lives,
    nova: NOVA.startCharges,
    kills: 0,
    shotsFired: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    player: {
      x: PLAYER.startX, y: PLAYER.startY, r: PLAYER.radius,
      alive: true, invuln: 0, respawnIn: 0, fireIn: 0,
      spreadUntil: 0, rapidUntil: 0, shield: false,
    },
    bullets: [],
    enemyBullets: [],
    enemies: [],
    drops: [],
    particles: [],
    floaters: [],
    stars,
    spawnQueue: [],
    spawnIn: 1.0,
    banner: '',
    bannerUntil: 0,
    shake: 0,
    hitStop: 0,
    novaRing: 0, // 0..1 progress of the gold ring, 0 = none
    deathCause: '',
    autopilot: false,
    log: [], // deterministic action log: one short string per notable event
  };
}

export function startGame(world, best = 0) {
  world.state = 'playing';
  world.score = 0;
  world.wave = 1;
  world.lives = PLAYER.lives;
  world.nova = NOVA.startCharges;
  world.kills = 0;
  world.shotsFired = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.multiplier = 1;
  world.bullets = [];
  world.enemyBullets = [];
  world.enemies = [];
  world.drops = [];
  world.particles = [];
  world.floaters = [];
  world.best = best;
  world.deathCause = '';
  world.hitStop = 0;
  world.shake = 0;
  world.novaRing = 0;
  world.player.x = PLAYER.startX;
  world.player.y = PLAYER.startY;
  world.player.alive = true;
  world.player.invuln = 0;
  world.player.respawnIn = 0;
  world.player.fireIn = 0;
  world.player.spreadUntil = 0;
  world.player.rapidUntil = 0;
  world.player.shield = false;
  queueWave(world, 1);
  world.banner = 'WAVE 1';
  world.bannerUntil = world.time + TIMING.bannerFor;
  world.log.push(`start wave=1`);
}

function queueWave(world, n) {
  const total = WAVES.baseCount + WAVES.perWave * (n - 1);
  const kinds = ['dart', 'dart', 'diamond'];
  if (n >= WAVES.diverFromWave) kinds.push('diver', 'diver');
  if (n >= WAVES.bruteFromWave) kinds.push('brute');
  world.spawnQueue = [];
  for (let i = 0; i < total; i++) {
    world.spawnQueue.push(pick(world.rng, kinds));
  }
  world.spawnIn = 0.6;
}

export function spawnEnemy(world, kind, x, y) {
  const def = ENEMIES[kind];
  // Queue spawns pass no coordinates: pick a random top entry point.
  // Resolve them BEFORE building the enemy, because baseX must hold
  // the same value as x (the drift maths reads baseX every frame).
  // Brutes swing ±130px sideways, so theirs stays away from the edges.
  if (x === undefined) x = kind === 'brute'
    ? range(world.rng, 170, VIEW.width - 170)
    : range(world.rng, 40, VIEW.width - 40);
  if (y === undefined) y = -30;
  const e = {
    kind, x, y,
    hp: def.hp, maxHp: def.hp, score: def.score, r: def.radius,
    speed: def.speed * range(world.rng, 0.85, 1.15),
    t: 0,
    baseX: x,
    phase: range(world.rng, 0, Math.PI * 2),
    aim: 0,          // diver: seconds spent aiming before the dive
    diving: false,
    vx: 0, vy: 0,
    shootIn: range(world.rng, 1.2, 2.2),
    flash: 0,
  };
  world.enemies.push(e);
  return e;
}

function burst(world, x, y, colour, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const v = speed * (0.3 + world.rng() * 0.7);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.45 + world.rng() * 0.35, max: 0.8, colour,
      r: 1.5 + world.rng() * 2.5,
    });
  }
}

function floater(world, x, y, text, colour) {
  world.floaters.push({ x, y, text, colour, life: 0.9 });
}

function awardKill(world, e) {
  world.kills++;
  world.combo++;
  world.comboTimer = SCORING.comboWindow;
  world.multiplier = Math.min(SCORING.comboCap, 1 + Math.floor(world.combo / 2));
  let pts = e.score * world.multiplier;
  const dx = e.x - world.player.x;
  const dy = e.y - world.player.y;
  const danger = Math.hypot(dx, dy) < SCORING.dangerRange;
  if (danger) pts = Math.round(pts * (1 + SCORING.dangerBonus));
  world.score += pts;
  floater(world, e.x, e.y - 10, `+${pts}`, danger ? '#ffd76a' : '#eaf6ff');
  if (world.multiplier >= 3) {
    floater(world, e.x, e.y - 30, `COMBO x${world.multiplier}`, '#ff9a2e');
  }
  world.log.push(`kill ${e.kind} +${pts} x${world.multiplier} score=${world.score}`);
  burst(world, e.x, e.y, ENEMIES[e.kind].colour, e.kind === 'brute' ? 26 : 12, 180);
  if (e.kind === 'brute') {
    world.hitStop = TIMING.hitStop;
    world.shake = Math.max(world.shake, 0.3);
  }
  maybeDrop(world, e);
}

function maybeDrop(world, e) {
  if (world.rng() >= DROPS.chance) return;
  let type = pick(world.rng, ['S', 'S', 'R', 'H']);
  if (world.wave >= DROPS.oneUpFromWave && world.rng() < DROPS.oneUpChance) type = '1UP';
  world.drops.push({ x: e.x, y: e.y, type, t: 0 });
}

function fireNova(world) {
  if (world.nova <= 0 || world.state !== 'playing') return false;
  world.nova--;
  world.novaRing = 0.0001;
  world.shake = 0.5;
  world.log.push(`nova left=${world.nova}`);
  // Clear bullets, shred everything on screen; brutes take heavy damage.
  world.enemyBullets = [];
  for (const e of [...world.enemies]) {
    if (e.kind === 'brute') {
      e.hp -= NOVA.bruteDamage;
      e.flash = 0.2;
      if (e.hp <= 0) awardKill(world, e);
    } else {
      e.hp = 0;
      awardKill(world, e);
    }
  }
  world.enemies = world.enemies.filter((e) => e.hp > 0);
  burst(world, world.player.x, world.player.y, '#ffd76a', 30, 320);
  return true;
}

function killPlayer(world, cause) {
  if (!world.player.alive || world.player.invuln > 0) return;
  if (world.player.shield) {
    world.player.shield = false;
    world.player.invuln = 1.2;
    burst(world, world.player.x, world.player.y, '#4df3ff', 16, 200);
    world.log.push('shield absorbed a hit');
    return;
  }
  world.player.alive = false;
  world.player.respawnIn = PLAYER.respawnDelay;
  world.lives--;
  world.combo = 0;
  world.multiplier = 1;
  world.comboTimer = 0;
  world.deathCause = cause;
  world.shake = 0.45;
  burst(world, world.player.x, world.player.y, '#4df3ff', 30, 260);
  world.log.push(`death ${cause} lives=${world.lives}`);
  if (world.lives <= 0) {
    world.state = 'over';
    if (world.score > world.best) world.best = world.score;
    world.log.push(`gameover score=${world.score} best=${world.best}`);
  }
}

function stepEnemies(world, dt, events) {
  const p = world.player;
  for (const e of world.enemies) {
    e.t += dt;
    if (e.flash > 0) e.flash -= dt;
    if (e.kind === 'dart') {
      e.y += e.speed * dt;
      e.x = e.baseX + Math.sin(e.t * 2 + e.phase) * 46;
    } else if (e.kind === 'diamond') {
      e.y += e.speed * dt;
      e.x = e.baseX + Math.sin(e.t * 3.1 + e.phase) * 70;
    } else if (e.kind === 'diver') {
      if (!e.diving) {
        e.y += e.speed * 0.7 * dt;
        if (e.y > 110) {
          e.aim += dt;
          if (e.aim >= 0.55) {
            e.diving = true;
            const dx = p.x - e.x;
            const dy = p.y - e.y;
            const d = Math.hypot(dx, dy) || 1;
            e.vx = (dx / d) * 300;
            e.vy = (dy / d) * 300;
            events.push('dive');
          }
        }
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
    } else if (e.kind === 'brute') {
      e.y += (e.y < 84 ? e.speed * dt : 0);
      e.x = e.baseX + Math.sin(e.t * 0.9 + e.phase) * 130;
      e.shootIn -= dt;
      if (e.shootIn <= 0 && e.y > 0) {
        e.shootIn = 1.6 + world.rng() * 0.7;
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        world.enemyBullets.push({
          x: e.x, y: e.y + 14, vx: (dx / d) * 195, vy: (dy / d) * 195, r: 5,
        });
        events.push('enemyShot');
      }
    }
    // Off the bottom: drifters wrap back to the top instead of vanishing.
    if (e.y > VIEW.height + 40 && !e.diving) {
      e.y = -30;
      e.baseX = range(world.rng, 40, VIEW.width - 40);
      e.x = e.baseX;
    }
  }
  world.enemies = world.enemies.filter((e) => e.y < VIEW.height + 90 && e.x > -80 && e.x < VIEW.width + 80);
}

function stepBullets(world, dt, events) {
  for (const b of world.bullets) {
    b.y += b.vy * dt;
    b.x += (b.vx || 0) * dt;
  }
  world.bullets = world.bullets.filter((b) => b.y > -20 && b.y < VIEW.height + 20 && b.x > -20 && b.x < VIEW.width + 20);
  for (const b of world.enemyBullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  world.enemyBullets = world.enemyBullets.filter((b) => b.y > -20 && b.y < VIEW.height + 20 && b.x > -20 && b.x < VIEW.width + 20);

  // Player bullets vs enemies.
  for (const b of [...world.bullets]) {
    for (const e of [...world.enemies]) {
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      const rr = b.r + e.r;
      if (dx * dx + dy * dy < rr * rr) {
        b.dead = true;
        e.hp -= 1;
        e.flash = 0.08;
        burst(world, b.x, b.y, '#ffe95e', 3, 90);
        if (e.hp <= 0) {
          awardKill(world, e);
          events.push('kill');
        }
        break;
      }
    }
  }
  world.bullets = world.bullets.filter((b) => !b.dead);
  world.enemies = world.enemies.filter((e) => e.hp > 0);

  // Enemy bullets vs player.
  const p = world.player;
  if (p.alive && p.invuln <= 0) {
    for (const b of world.enemyBullets) {
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const rr = b.r + p.r - 3;
      if (dx * dx + dy * dy < rr * rr) {
        b.dead = true;
        killPlayer(world, 'hit by a brute bolt');
        events.push('hurt');
        break;
      }
    }
    world.enemyBullets = world.enemyBullets.filter((b) => !b.dead);
  }

  // Enemies vs player (collision).
  if (p.alive && p.invuln <= 0) {
    for (const e of world.enemies) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const rr = e.r + p.r - 4;
      if (dx * dx + dy * dy < rr * rr) {
        const cause = e.kind === 'diver' ? 'rammed by a diver' : `hit by a ${e.kind}`;
        e.hp = 0;
        awardKill(world, e);
        killPlayer(world, cause);
        events.push('hurt');
        break;
      }
    }
    world.enemies = world.enemies.filter((e) => e.hp > 0);
  }
}

function stepDrops(world, dt, events) {
  const p = world.player;
  for (const d of world.drops) {
    d.y += DROPS.fallSpeed * dt;
    d.t += dt;
    if (p.alive && Math.hypot(d.x - p.x, d.y - p.y) < DROPS.radius + p.r) {
      d.dead = true;
      if (d.type === 'S') p.spreadUntil = world.time + DROPS.spreadFor;
      else if (d.type === 'R') p.rapidUntil = world.time + DROPS.rapidFor;
      else if (d.type === 'H') p.shield = true;
      else if (d.type === '1UP') world.lives++;
      floater(world, p.x, p.y - 24, d.type === '1UP' ? '+1 LIFE' : d.type, '#39ff9d');
      world.log.push(`pickup ${d.type}`);
      events.push('pickup');
    }
  }
  world.drops = world.drops.filter((d) => !d.dead && d.y < VIEW.height + 20);
}

function stepPlayer(world, dt, ctl, events) {
  const p = world.player;
  if (!p.alive) {
    p.respawnIn -= dt;
    if (p.respawnIn <= 0 && world.lives > 0) {
      p.alive = true;
      p.x = PLAYER.startX;
      p.y = PLAYER.startY;
      p.invuln = PLAYER.invulnerableFor;
      world.log.push('respawn');
    }
    return;
  }
  if (p.invuln > 0) p.invuln -= dt;

  // Autopilot (screenshot staging + Node sim): gentle sine drift, no input.
  let mx = ctl.mx;
  let my = ctl.my;
  if (world.autopilot) {
    mx = Math.sin(world.time * 0.9) * 0.55;
    my = Math.sin(world.time * 1.7) * 0.12;
  }
  p.x += mx * PLAYER.speed * dt;
  p.y += my * PLAYER.speed * dt;
  p.x = Math.max(18, Math.min(VIEW.width - 18, p.x));
  p.y = Math.max(120, Math.min(VIEW.height - 18, p.y));

  if (ctl.nova) {
    if (fireNova(world)) events.push('nova');
  }

  // Auto-fire: the player only steers.
  p.fireIn -= dt;
  if (p.fireIn <= 0) {
    const rapid = world.time < p.rapidUntil;
    p.fireIn = rapid ? PLAYER.rapidFireInterval : PLAYER.fireInterval;
    const spread = world.time < p.spreadUntil;
    const angles = spread ? [-0.16, 0, 0.16] : [0];
    for (const a of angles) {
      world.bullets.push({
        x: p.x, y: p.y - 16,
        vx: Math.sin(a) * PLAYER.bulletSpeed,
        vy: -Math.cos(a) * PLAYER.bulletSpeed,
        r: PLAYER.bulletRadius,
      });
    }
    world.shotsFired++;
    events.push('shoot');
  }
}

// One fixed step. Returns the events of this frame.
export function step(world, dt, ctl = { mx: 0, my: 0, nova: false }) {
  const events = [];
  world.time += dt;

  // Ambient: twinkling stars drift down slowly, particles and floaters age.
  for (const s of world.stars) {
    s.y += s.z * 12 * dt;
    s.tw += dt * 2;
    if (s.y > VIEW.height + 2) {
      s.y = -2;
      s.x = world.rng() * VIEW.width;
    }
  }
  for (const pt of world.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.98;
    pt.vy *= 0.98;
    pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const f of world.floaters) {
    f.y -= 34 * dt;
    f.life -= dt;
  }
  world.floaters = world.floaters.filter((f) => f.life > 0);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt);
  if (world.novaRing > 0) {
    world.novaRing += dt / NOVA.ringTime;
    if (world.novaRing >= 1) world.novaRing = 0;
  }
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.combo = 0;
      world.multiplier = 1;
    }
  }
  if (world.hitStop > 0) {
    world.hitStop -= dt;
    return events; // frozen frame: nothing else moves
  }
  if (world.state !== 'playing') return events;

  // Spawning.
  if (world.spawnQueue.length > 0) {
    world.spawnIn -= dt;
    if (world.spawnIn <= 0) {
      const gap = Math.max(
        WAVES.spawnGapMin,
        WAVES.spawnGapStart - WAVES.spawnGapStep * (world.wave - 1),
      );
      world.spawnIn = gap;
      spawnEnemy(world, world.spawnQueue.shift());
    }
  } else if (world.enemies.length === 0 && world.player.alive) {
    // Wave cleared: bonus, +1 nova, next wave.
    const bonus = WAVES.clearBonus * world.wave;
    world.score += bonus;
    floater(world, VIEW.width / 2, 200, `WAVE BONUS +${bonus}`, '#ffd76a');
    world.log.push(`wave ${world.wave} clear bonus=${bonus} score=${world.score}`);
    events.push('waveClear');
    world.wave++;
    world.nova = Math.min(NOVA.maxCharges, world.nova + 1);
    queueWave(world, world.wave);
    world.banner = `WAVE ${world.wave}`;
    world.bannerUntil = world.time + TIMING.bannerFor;
  }

  stepPlayer(world, dt, ctl, events);
  stepEnemies(world, dt, events);
  stepBullets(world, dt, events);
  stepDrops(world, dt, events);
  return events;
}

// Headless play: steer with the autopilot and run `seconds` of game.
// Returns a small summary; used by the Node test and by main.ts smoke runs.
export function simulate(world, seconds, dt = 1 / 60) {
  startGame(world, 0);
  world.autopilot = true;
  const steps = Math.floor(seconds / dt);
  for (let i = 0; i < steps; i++) {
    step(world, dt, { mx: 0, my: 0, nova: false });
    if (world.state === 'over') break;
  }
  return {
    state: world.state,
    score: world.score,
    wave: world.wave,
    kills: world.kills,
    shots: world.shotsFired,
    lives: world.lives,
    logLines: world.log.length,
  };
}
