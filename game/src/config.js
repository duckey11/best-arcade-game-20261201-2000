// Emberwing Harvest — central tuning. Every number the game balances on lives here.
// Harvest note: moonpetal drift keeps the ember fields glowing between waves.
export const CONFIG = {
  canvas: { width: 960, height: 640 },

  player: {
    radius: 16,
    speed: 340,
    fireInterval: 0.16,      // seconds between shots (base)
    bulletSpeed: 620,
    bulletDamage: 1,
    bulletRadius: 5,
    invulnerableTime: 2.0,   // seconds after a hit
    magnetRadius: 90,        // base mote pickup radius
    lives: 3,
  },

  // Extra life at each of these score milestones (once each).
  extraLifeMilestones: [25000, 75000, 150000, 300000],

  // Scoring.
  score: {
    mote: 25,
    graze: 15,               // near-miss bonus per graze tick
    grazeChainBonus: 5,      // extra per chain step
    waveClearBonus: 500,     // x wave number
    bossBonus: 5000,
  },

  combo: {
    window: 4.0,             // seconds before the chain decays
    decayPerSecond: 0.5,     // chain points lost per second after window
    maxMultiplier: 8,        // 1 + floor(chain / 10), capped
  },

  // Enemy base stats, per type. hp and speed scale with wave (see waves.js).
  enemies: {
    drifter:  { hp: 1, speed: 70,  radius: 15, score: 100, moteDrop: 2, color: '#ff9a3c' },
    weaver:   { hp: 2, speed: 95,  radius: 15, score: 150, moteDrop: 2, color: '#ff6ec7' },
    diver:    { hp: 1, speed: 60,  radius: 14, score: 150, moteDrop: 3, color: '#ffd23c' },
    splitter: { hp: 3, speed: 55,  radius: 19, score: 200, moteDrop: 3, color: '#7dff6a' },
    shielded: { hp: 6, speed: 45,  radius: 18, score: 250, moteDrop: 3, color: '#6ab8ff' },
    sniper:   { hp: 2, speed: 50,  radius: 14, score: 300, moteDrop: 3, color: '#c77dff' },
    spinner:  { hp: 3, speed: 80,  radius: 16, score: 250, moteDrop: 3, color: '#ff5d5d' },
    dasher:   { hp: 2, speed: 70,  radius: 14, score: 300, moteDrop: 4, color: '#5df2ff' },
    miner:    { hp: 4, speed: 40,  radius: 17, score: 200, moteDrop: 5, color: '#ffb35d' },
    wisp:     { hp: 1, speed: 130, radius: 11, score: 120, moteDrop: 1, color: '#e8f6ff' },
  },

  // Bosses: one per boss wave (3, 6, 8).
  bosses: {
    3: { name: 'CINDERMOTHER', hp: 220, radius: 46, speed: 55,  score: 5000,  color: '#ff7a3c', bulletSpeed: 170 },
    6: { name: 'THE HOLLOW HIVE', hp: 420, radius: 54, speed: 70,  score: 10000, color: '#c77dff', bulletSpeed: 200 },
    8: { name: 'ASHEN WARDEN PRIME', hp: 700, radius: 62, speed: 85,  score: 20000, color: '#ff3d6e', bulletSpeed: 230 },
  },
  bossWaves: [3, 6, 8],
  totalWaves: 8,

  // Relics (power-ups). dropChance is per enemy kill.
  relics: {
    dropChance: 0.09,
    duration: 12,            // seconds for timed relics
    types: ['spread', 'shield', 'slow', 'magnet', 'bomb', 'rapid'],
    names: {
      spread: 'SPREAD SHOT',
      shield: 'EMBER SHIELD',
      slow: 'SLOW TIME',
      magnet: 'MOTE MAGNET',
      bomb: 'NOVA BOMB',
      rapid: 'RAPID FIRE',
    },
    colors: {
      spread: '#ff9a3c',
      shield: '#6ab8ff',
      slow: '#c77dff',
      magnet: '#ffd23c',
      bomb: '#ff5d5d',
      rapid: '#7dff6a',
    },
  },

  motes: {
    fallSpeed: 60,
    radius: 6,
    value: 25,
  },

  enemyBullets: {
    radius: 5,
    grazeRadius: 34,         // within this distance, a bullet grazes (no hit)
  },

  particles: {
    max: 400,
  },

  // Wave pacing.
  waves: {
    spawnIntervalBase: 1.15, // seconds between spawns at wave 1
    spawnIntervalMin: 0.32,
    interWaveDelay: 2.5,     // seconds of calm before the next wave banner ends
    clearBonusPerWave: 500,
  },
};

export function enemyHpFor(type, wave) {
  const base = CONFIG.enemies[type].hp;
  return base + Math.floor((wave - 1) / 2);
}

export function enemySpeedFor(type, wave) {
  const base = CONFIG.enemies[type].speed;
  return base * (1 + Math.min(0.6, (wave - 1) * 0.06));
}
