// Waves: spawn patterns and escalation. A wave plan is a list of spawn events
// ({ at, type, count, x, spread }) plus an optional boss. After wave 8 the
// game goes endless, remixing earlier patterns at higher density.
import { CONFIG } from './config.js';
import { ENEMY_TYPES } from './enemies.js';

const BASE_PATTERNS = [
  // Wave 1 — gentle drifters.
  [
    { at: 0.5, type: 'drifter', count: 4, x: 480, spread: 320 },
    { at: 3.0, type: 'drifter', count: 4, x: 480, spread: 420 },
    { at: 6.0, type: 'weaver', count: 3, x: 480, spread: 300 },
    { at: 9.0, type: 'drifter', count: 5, x: 480, spread: 500 },
  ],
  // Wave 2 — weavers + first divers.
  [
    { at: 0.5, type: 'weaver', count: 4, x: 480, spread: 400 },
    { at: 3.0, type: 'diver', count: 3, x: 480, spread: 500 },
    { at: 5.5, type: 'drifter', count: 5, x: 480, spread: 500 },
    { at: 8.0, type: 'weaver', count: 4, x: 480, spread: 420 },
    { at: 10.5, type: 'diver', count: 3, x: 480, spread: 520 },
  ],
  // Wave 3 — CINDERMOTHER (boss). Escort wisps only.
  [
    { at: 0.5, type: 'wisp', count: 3, x: 480, spread: 300 },
    { at: 4.0, type: 'wisp', count: 3, x: 480, spread: 400 },
  ],
  // Wave 4 — splitters + shielded.
  [
    { at: 0.5, type: 'splitter', count: 3, x: 480, spread: 400 },
    { at: 3.0, type: 'shielded', count: 2, x: 480, spread: 300 },
    { at: 5.5, type: 'weaver', count: 4, x: 480, spread: 420 },
    { at: 8.0, type: 'splitter', count: 3, x: 480, spread: 460 },
    { at: 10.5, type: 'diver', count: 4, x: 480, spread: 520 },
    { at: 13.0, type: 'shielded', count: 2, x: 480, spread: 340 },
  ],
  // Wave 5 — snipers + spinners.
  [
    { at: 0.5, type: 'sniper', count: 2, x: 480, spread: 360 },
    { at: 3.0, type: 'spinner', count: 3, x: 480, spread: 420 },
    { at: 5.5, type: 'drifter', count: 5, x: 480, spread: 500 },
    { at: 8.0, type: 'sniper', count: 3, x: 480, spread: 480 },
    { at: 10.5, type: 'spinner', count: 3, x: 480, spread: 460 },
    { at: 13.0, type: 'weaver', count: 4, x: 480, spread: 420 },
  ],
  // Wave 6 — THE HOLLOW HIVE (boss). Dasher escort.
  [
    { at: 0.5, type: 'dasher', count: 3, x: 480, spread: 400 },
    { at: 4.0, type: 'dasher', count: 3, x: 480, spread: 460 },
  ],
  // Wave 7 — dashers + miners + mixed pressure.
  [
    { at: 0.5, type: 'miner', count: 2, x: 480, spread: 360 },
    { at: 3.0, type: 'dasher', count: 3, x: 480, spread: 480 },
    { at: 5.5, type: 'spinner', count: 3, x: 480, spread: 420 },
    { at: 8.0, type: 'sniper', count: 3, x: 480, spread: 480 },
    { at: 10.5, type: 'miner', count: 2, x: 480, spread: 400 },
    { at: 13.0, type: 'splitter', count: 3, x: 480, spread: 460 },
    { at: 15.5, type: 'dasher', count: 4, x: 480, spread: 520 },
  ],
  // Wave 8 — ASHEN WARDEN PRIME (boss). Everything at once.
  [
    { at: 0.5, type: 'wisp', count: 4, x: 480, spread: 420 },
    { at: 3.0, type: 'spinner', count: 3, x: 480, spread: 460 },
    { at: 6.0, type: 'dasher', count: 3, x: 480, spread: 480 },
  ],
];

export function isBossWave(wave) {
  return CONFIG.bossWaves.includes(wave);
}

// Returns the spawn plan for a wave. Endless waves (9+) remix base patterns
// with extra counts and shorter gaps.
export function getWavePlan(wave) {
  const boss = isBossWave(wave) ? wave : null;
  let pattern;
  if (wave <= BASE_PATTERNS.length) {
    pattern = BASE_PATTERNS[wave - 1].map((e) => ({ ...e }));
  } else {
    // Endless: pick two base patterns and merge them, denser.
    const a = BASE_PATTERNS[(wave * 3) % 8];
    const b = BASE_PATTERNS[(wave * 5 + 1) % 8];
    pattern = [...a, ...b].map((e) => ({ ...e, count: e.count + 1, at: e.at * 0.8 }));
    pattern.sort((x, y) => x.at - y.at);
  }
  return { wave, boss, events: pattern };
}

// Spawn pacing: how fast the plan's events fire (events already carry `at`).
export function spawnIntervalFor(wave) {
  return Math.max(
    CONFIG.waves.spawnIntervalMin,
    CONFIG.waves.spawnIntervalBase - (wave - 1) * 0.09,
  );
}

export function allEnemyTypes() {
  return ENEMY_TYPES.slice();
}
