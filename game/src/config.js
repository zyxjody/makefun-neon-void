// NEON VOID — every tunable number lives here, so balancing is one file.
// Canvas is fixed 960x540; the game never reads the window size for logic.
export const VIEW = { width: 960, height: 540 };

export const PLAYER = {
  startX: 480,
  startY: 462,
  radius: 13,
  speed: 360,
  fireInterval: 0.13,
  rapidFireInterval: 0.07,
  bulletSpeed: 640,
  bulletRadius: 5,
  lives: 3,
  respawnDelay: 1.1,
  invulnerableFor: 2.0,
};

export const NOVA = {
  startCharges: 3,
  maxCharges: 3,
  ringTime: 0.7,
  bruteDamage: 5,
};

// Enemy kinds: shape, colour, health, score, speed and behaviour in one row.
export const ENEMIES = {
  dart:    { kind: 'dart',    hp: 1, score: 100, speed: 95,  radius: 15, colour: '#39ff9d' },
  diamond: { kind: 'diamond', hp: 2, score: 150, speed: 80,  radius: 16, colour: '#c26bff' },
  diver:   { kind: 'diver',   hp: 2, score: 200, speed: 120, radius: 15, colour: '#ff9a2e' },
  brute:   { kind: 'brute',   hp: 7, score: 500, speed: 42,  radius: 26, colour: '#ff3b5c' },
};

export const WAVES = {
  baseCount: 6,        // enemies in wave 1
  perWave: 3,          // extra enemies per wave
  spawnGapStart: 0.9,  // seconds between spawns, wave 1
  spawnGapMin: 0.32,
  spawnGapStep: 0.05,  // gap shrinks this much per wave
  clearBonus: 500,     // x wave number
  bruteFromWave: 2,
  diverFromWave: 2,
};

export const SCORING = {
  comboWindow: 2.5,    // seconds between kills to keep the chain alive
  comboCap: 8,
  dangerRange: 150,    // kill inside this range of the ship: +50%
  dangerBonus: 0.5,
};

export const DROPS = {
  chance: 0.14,
  oneUpChance: 0.06,   // only from wave 4 on, replaces a normal drop
  oneUpFromWave: 4,
  spreadFor: 12,
  rapidFor: 12,
  fallSpeed: 90,
  radius: 11,
};

export const COLOURS = {
  bgTop: '#070314',
  bgBottom: '#12082e',
  grid: 'rgba(80, 60, 220, 0.16)',
  nebulaA: 'rgba(120, 40, 220, 0.20)',
  nebulaB: 'rgba(20, 160, 220, 0.16)',
  nebulaC: 'rgba(255, 60, 140, 0.12)',
  player: '#4df3ff',
  playerCore: '#ffffff',
  bullet: '#ffe95e',
  enemyBullet: '#ff5e7a',
  nova: '#ffd76a',
  text: '#eaf6ff',
  dim: '#9db8d8',
  gold: '#ffd76a',
};

export const TIMING = {
  bannerFor: 1.6,      // "WAVE N" banner seconds
  hitStop: 0.09,       // freeze frames when a brute dies
  shake: 0.25,
};
