// All Canvas drawing. Reads the world, never mutates it (except the
// shake offset, which is purely visual). One draw() call per frame.
import { VIEW, COLOURS, ENEMIES, PLAYER, TIMING } from './config.js';

function poly(ctx, x, y, r, points, rot) {
  ctx.beginPath();
  for (let i = 0; i < points; i++) {
    const a = rot + (i / points) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawBackground(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, COLOURS.bgTop);
  g.addColorStop(1, COLOURS.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Nebula blobs, fixed in place.
  for (const [x, y, r, colour] of [
    [180, 120, 190, COLOURS.nebulaA],
    [780, 300, 220, COLOURS.nebulaB],
    [520, 470, 160, COLOURS.nebulaC],
  ]) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, colour);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Faint perspective grid, scrolling slowly downward.
  ctx.strokeStyle = COLOURS.grid;
  ctx.lineWidth = 1;
  const off = (world.time * 14) % 36;
  ctx.beginPath();
  for (let x = 0; x <= VIEW.width; x += 60) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, VIEW.height);
  }
  for (let y = -36 + off; y <= VIEW.height; y += 36) {
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW.width, y);
  }
  ctx.stroke();

  // Parallax stars.
  for (const s of world.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(s.tw));
    ctx.globalAlpha = a * s.z;
    ctx.fillStyle = '#cfe8ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawEnemy(ctx, e) {
  const def = ENEMIES[e.kind];
  const colour = def.colour;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.shadowColor = colour;
  ctx.shadowBlur = 14;
  ctx.fillStyle = colour;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  if (e.kind === 'dart') {
    ctx.rotate(Math.sin(e.t * 2 + e.phase) * 0.35);
    poly(ctx, 0, 0, e.r, 3, Math.PI);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.fillStyle = '#071018';
    ctx.beginPath();
    ctx.arc(0, 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'diamond') {
    ctx.rotate(e.t * 1.4);
    poly(ctx, 0, 0, e.r, 4, 0);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'diver') {
    // Arrowhead that leans into its dive.
    const rot = e.diving ? Math.atan2(e.vy, e.vx) + Math.PI / 2 : Math.sin(e.t * 3) * 0.2;
    ctx.rotate(rot);
    poly(ctx, 0, 0, e.r + 2, 3, 0);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();
    if (!e.diving && e.aim > 0) {
      // Aiming telegraph: the longer it aims, the brighter the core.
      ctx.fillStyle = `rgba(255,255,255,${0.4 + e.aim})`;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Brute: hexagon with a health ring.
    ctx.rotate(e.t * 0.5);
    poly(ctx, 0, 0, e.r, 6, 0);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.rotate(-e.t * 0.5);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(e.hp), 0, 1);
    // Health arc above the brute.
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, e.r + 7, -Math.PI / 2, -Math.PI / 2 + (e.hp / e.maxHp) * Math.PI * 2);
    ctx.stroke();
  }
  if (e.flash > 0) {
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawPlayer(ctx, world) {
  const p = world.player;
  // The ship only flies while playing: on the title screen it has not
  // launched yet, and on game over it has just been destroyed.
  if (!p.alive || world.state !== 'playing') return;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.invuln > 0 && Math.floor(world.time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  // Engine flame.
  const flame = 10 + Math.sin(world.time * 30) * 4;
  ctx.fillStyle = '#ff9a2e';
  ctx.shadowColor = '#ff9a2e';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(-6, 10);
  ctx.lineTo(0, 10 + flame);
  ctx.lineTo(6, 10);
  ctx.closePath();
  ctx.fill();
  // Hull: a swept neon arrow.
  ctx.fillStyle = COLOURS.player;
  ctx.shadowColor = COLOURS.player;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(11, 10);
  ctx.lineTo(4, 6);
  ctx.lineTo(0, 9);
  ctx.lineTo(-4, 6);
  ctx.lineTo(-11, 10);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLOURS.playerCore;
  ctx.beginPath();
  ctx.arc(0, -2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  if (p.shield) {
    ctx.strokeStyle = 'rgba(77,243,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + Math.sin(world.time * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHud(ctx, world) {
  ctx.textBaseline = 'alphabetic';
  // Score, top left; best, top centre; wave, top right.
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(String(world.score).padStart(6, '0'), 18, 36);
  ctx.font = '13px monospace';
  ctx.fillStyle = COLOURS.dim;
  ctx.fillText('SCORE', 18, 16);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.dim;
  ctx.fillText(`BEST ${Math.max(world.best, world.score)}`, VIEW.width / 2, 20);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`WAVE ${world.wave}`, VIEW.width - 18, 34);
  ctx.font = '13px monospace';
  ctx.fillStyle = COLOURS.dim;
  ctx.fillText('WAVE', VIEW.width - 18, 16);

  // Lives: little ships, bottom left. Nova charges: gold dots beside them.
  for (let i = 0; i < world.lives; i++) {
    const x = 28 + i * 26;
    const y = VIEW.height - 22;
    ctx.fillStyle = COLOURS.player;
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x + 7, y + 6);
    ctx.lineTo(x - 7, y + 6);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 3; i++) {
    const x = 28 + i * 18;
    const y = VIEW.height - 44;
    ctx.fillStyle = i < world.nova ? COLOURS.nova : 'rgba(255,215,106,0.18)';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLOURS.dim;
  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('NOVA', 84, VIEW.height - 40);

  // Combo bar, under the score, only while a chain is alive.
  if (world.multiplier > 1 && world.comboTimer > 0) {
    const w = 130 * (world.comboTimer / 2.5);
    ctx.fillStyle = 'rgba(255,154,46,0.25)';
    ctx.fillRect(18, 46, 130, 6);
    ctx.fillStyle = '#ff9a2e';
    ctx.fillRect(18, 46, w, 6);
    ctx.fillStyle = '#ff9a2e';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`COMBO x${world.multiplier}`, 18, 68);
  }

  // Active power-up timers, bottom right.
  const p = world.player;
  let line = VIEW.height - 22;
  ctx.textAlign = 'right';
  ctx.font = 'bold 13px monospace';
  if (world.time < p.spreadUntil) {
    ctx.fillStyle = '#39ff9d';
    ctx.fillText(`SPREAD ${Math.ceil(p.spreadUntil - world.time)}s`, VIEW.width - 18, line);
    line -= 18;
  }
  if (world.time < p.rapidUntil) {
    ctx.fillStyle = '#4df3ff';
    ctx.fillText(`RAPID ${Math.ceil(p.rapidUntil - world.time)}s`, VIEW.width - 18, line);
    line -= 18;
  }
  if (p.shield) {
    ctx.fillStyle = '#c26bff';
    ctx.fillText('SHIELD', VIEW.width - 18, line);
  }
}

function centreText(ctx, text, y, font, colour) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.fillStyle = colour;
  ctx.fillText(text, VIEW.width / 2, y);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(4, 2, 16, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centreText(ctx, 'NEON VOID', 150, 'bold 72px monospace', '#4df3ff');
  ctx.save();
  ctx.shadowColor = '#4df3ff';
  ctx.shadowBlur = 24;
  centreText(ctx, 'NEON VOID', 150, 'bold 72px monospace', '#eaf6ff');
  ctx.restore();
  centreText(ctx, '· 霓 虹 虚 空 ·', 190, '20px monospace', COLOURS.dim);
  centreText(ctx, 'MOVE  WASD / ARROWS / MOUSE      FIRE  AUTO', 258, '16px monospace', COLOURS.text);
  centreText(ctx, 'NOVA BOMB  SPACE or CLICK  (clears the screen)', 284, '16px monospace', COLOURS.text);
  centreText(ctx, 'P  PAUSE      M  MUTE      ENTER  START', 310, '16px monospace', COLOURS.text);
  centreText(ctx, 'Chain kills for COMBO x8 — kills close to your ship pay +50%', 352, '15px monospace', '#ffd76a');
  centreText(ctx, 'Darts 100   Diamonds 150   Divers 200   Brutes 500', 380, '15px monospace', COLOURS.dim);
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) centreText(ctx, 'PRESS ENTER OR CLICK TO LAUNCH', 448, 'bold 20px monospace', '#39ff9d');
  if (world.best > 0) centreText(ctx, `BEST  ${world.best}`, 488, '16px monospace', COLOURS.dim);
}

function drawOver(ctx, world) {
  ctx.fillStyle = 'rgba(10, 2, 10, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centreText(ctx, 'GAME OVER', 170, 'bold 60px monospace', '#ff3b5c');
  centreText(ctx, `FINAL SCORE  ${world.score}`, 230, 'bold 26px monospace', COLOURS.text);
  if (world.score >= world.best && world.score > 0) {
    centreText(ctx, '★ NEW BEST ★', 268, 'bold 20px monospace', '#ffd76a');
  } else {
    centreText(ctx, `BEST  ${world.best}`, 268, '18px monospace', COLOURS.dim);
  }
  centreText(ctx, `WAVE ${world.wave}   ·   ${world.kills} KILLS`, 306, '16px monospace', COLOURS.dim);
  if (world.deathCause) centreText(ctx, `Taken down — ${world.deathCause}`, 340, '15px monospace', '#ff9a2e');
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) centreText(ctx, 'PRESS ENTER TO FLY AGAIN', 420, 'bold 19px monospace', '#39ff9d');
}

export function draw(ctx, world) {
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake * 14;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx, world);

  // Nova ring: a gold shockwave expanding from the ship.
  if (world.novaRing > 0) {
    const r = world.novaRing * 620;
    ctx.strokeStyle = `rgba(255, 215, 106, ${1 - world.novaRing})`;
    ctx.lineWidth = 10 * (1 - world.novaRing) + 2;
    ctx.beginPath();
    ctx.arc(world.player.x, world.player.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 215, 106, ${(1 - world.novaRing) * 0.18})`;
    ctx.beginPath();
    ctx.arc(world.player.x, world.player.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drops.
  for (const d of world.drops) {
    ctx.save();
    ctx.translate(d.x, d.y);
    const colour = d.type === '1UP' ? '#ff5e7a' : d.type === 'S' ? '#39ff9d' : d.type === 'R' ? '#4df3ff' : '#c26bff';
    ctx.shadowColor = colour;
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(7,3,20,0.9)';
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.type, 0, 1);
    ctx.restore();
  }

  for (const e of world.enemies) drawEnemy(ctx, e);

  // Bullets.
  ctx.save();
  ctx.shadowColor = COLOURS.bullet;
  ctx.shadowBlur = 8;
  ctx.fillStyle = COLOURS.bullet;
  for (const b of world.bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowColor = COLOURS.enemyBullet;
  ctx.fillStyle = COLOURS.enemyBullet;
  for (const b of world.enemyBullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Particles and floating score text.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.colour;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px monospace';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / 0.5);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  drawPlayer(ctx, world);

  if (world.state === 'playing' || world.state === 'over') drawHud(ctx, world);

  // Wave banner.
  if (world.time < world.bannerUntil && world.banner && world.state === 'playing') {
    const a = Math.min(1, (world.bannerUntil - world.time) / 0.4);
    ctx.globalAlpha = a;
    centreText(ctx, world.banner, 240, 'bold 44px monospace', '#eaf6ff');
    ctx.globalAlpha = 1;
  }

  if (world.state === 'title') drawTitle(ctx, world);
  if (world.state === 'over') drawOver(ctx, world);
  ctx.restore();
}
