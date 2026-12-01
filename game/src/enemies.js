// Enemies: 10 distinct types + 3 Wardens (bosses), each with its own movement and attack.
// An enemy is a plain object; update() mutates it and may call world hooks.
import { CONFIG, enemyHpFor, enemySpeedFor } from './config.js';

export const ENEMY_TYPES = [
  'drifter', 'weaver', 'diver', 'splitter', 'shielded',
  'sniper', 'spinner', 'dasher', 'miner', 'wisp',
];

export function createEnemy(type, x, y, wave) {
  const base = CONFIG.enemies[type];
  return {
    kind: 'enemy',
    type,
    x, y,
    vx: 0, vy: 0,
    hp: enemyHpFor(type, wave),
    maxHp: enemyHpFor(type, wave),
    radius: base.radius,
    speed: enemySpeedFor(type, wave),
    score: base.score,
    moteDrop: base.moteDrop,
    color: base.color,
    t: 0,                 // age in seconds
    phase: Math.random() * Math.PI * 2, // per-enemy phase offset
    state: 'enter',
    stateT: 0,
    fireT: 1 + Math.random() * 1.5,
    telegraphT: 0,        // diver telegraph countdown
    shield: type === 'shielded' ? 2 : 0, // shielded absorbs N hits from the front
    splitDone: false,
    grazed: false,        // graze counted once per enemy bullet pass (handled in main)
    dead: false,
  };
}

// world: { playerX, playerY, width, height, dt, time,
//          fireEnemyBullet(x, y, vx, vy), spawnEnemy(type, x, y, wave), wave }
export function updateEnemy(e, dt, world) {
  e.t += dt;
  e.stateT += dt;
  const p = world;
  const dx = p.playerX - e.x;
  const dy = p.playerY - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist, ny = dy / dist;

  switch (e.type) {
    case 'drifter': {
      // Slow straight drift downward, slight sway.
      e.y += e.speed * dt;
      e.x += Math.sin(e.t * 1.2 + e.phase) * 18 * dt;
      break;
    }
    case 'weaver': {
      // Sine-wave weaver sweeping side to side as it descends.
      e.y += e.speed * 0.75 * dt;
      e.x += Math.sin(e.t * 2.4 + e.phase) * 150 * dt;
      break;
    }
    case 'diver': {
      // Hovers, telegraphs a line at the player, then dives fast.
      if (e.state === 'enter') {
        e.y += e.speed * dt;
        if (e.y > 90 || e.stateT > 1.6) { e.state = 'aim'; e.stateT = 0; }
      } else if (e.state === 'aim') {
        e.telegraphT = e.stateT; // render uses this for the warning line
        e._aimX = nx * 320;
        e._aimY = ny * 320;
        e.y += 12 * dt;
        if (e.stateT > 0.9) {
          e.state = 'dive'; e.stateT = 0;
          e.vx = nx * 430; e.vy = ny * 430;
        }
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
      break;
    }
    case 'splitter': {
      e.y += e.speed * dt;
      e.x += Math.sin(e.t * 1.6 + e.phase) * 30 * dt;
      break;
    }
    case 'shielded': {
      // Slow armored advance straight down.
      e.y += e.speed * dt;
      break;
    }
    case 'sniper': {
      // Drifts to a firing lane, stops, aims and fires aimed shots.
      if (e.state === 'enter') {
        e.y += e.speed * dt;
        if (e.y > 120 + (e.phase % 1) * 120) { e.state = 'fire'; e.stateT = 0; }
      } else {
        e.fireT -= dt;
        e.x += Math.sin(e.t * 0.8 + e.phase) * 22 * dt;
        if (e.fireT <= 0) {
          e.fireT = 2.4;
          const bs = 240;
          p.fireEnemyBullet(e.x, e.y + e.radius, nx * bs, ny * bs);
        }
      }
      break;
    }
    case 'spinner': {
      // Orbits in a widening spiral while descending, spits radial shots.
      e.y += e.speed * 0.55 * dt;
      e.x += Math.cos(e.t * 2.2 + e.phase) * 90 * dt;
      e.fireT -= dt;
      if (e.fireT <= 0) {
        e.fireT = 1.9;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + e.t;
          p.fireEnemyBullet(e.x, e.y, Math.cos(a) * 150, Math.sin(a) * 150);
        }
      }
      break;
    }
    case 'dasher': {
      // Sidesteps to line up, then dashes horizontally across the screen.
      if (e.state === 'enter') {
        e.y += e.speed * dt;
        if (e.y > 140) { e.state = 'lineup'; e.stateT = 0; }
      } else if (e.state === 'lineup') {
        const targetX = p.playerX;
        e.x += Math.sign(targetX - e.x) * 160 * dt;
        if (e.stateT > 0.8) { e.state = 'dash'; e.stateT = 0; e.vx = Math.sign(targetX - e.x || 1) * 520; }
      } else {
        e.x += e.vx * dt;
        e.y += 40 * dt;
        if (e.stateT > 1.1) { e.state = 'lineup'; e.stateT = 0; }
      }
      break;
    }
    case 'miner': {
      // Slow descent, drops floating ember-mines that drift down.
      e.y += e.speed * dt;
      e.fireT -= dt;
      if (e.fireT <= 0 && e.y < 420) {
        e.fireT = 2.2;
        p.spawnMine(e.x, e.y + e.radius);
      }
      break;
    }
    case 'wisp': {
      // Fast, erratic, chases the player loosely.
      e.x += nx * e.speed * dt + Math.sin(e.t * 6 + e.phase) * 60 * dt;
      e.y += ny * e.speed * 0.55 * dt + 40 * dt;
      break;
    }
    default:
      e.y += e.speed * dt;
  }

  // Keep inside horizontal bounds (except divers/dashers mid-dive).
  if (e.type !== 'diver' && e.type !== 'dasher') {
    e.x = Math.max(e.radius, Math.min(world.width - e.radius, e.x));
  }
}

// Called when an enemy dies: returns what it should drop.
export function onEnemyDeath(e) {
  const drops = { motes: e.moteDrop, relic: null, spawn: [] };
  if (e.type === 'splitter' && !e.splitDone) {
    drops.spawn.push({ type: 'wisp', x: e.x - 20, y: e.y });
    drops.spawn.push({ type: 'wisp', x: e.x + 20, y: e.y });
  }
  return drops;
}

// ---------------------------------------------------------------------------
// Bosses (Wardens). One per boss wave; each has named attacks and a health bar.
// ---------------------------------------------------------------------------

export function createBoss(wave) {
  const def = CONFIG.bosses[wave];
  return {
    kind: 'boss',
    wave,
    name: def.name,
    x: CONFIG.canvas.width / 2,
    y: -80,
    vx: 0, vy: 0,
    hp: def.hp,
    maxHp: def.hp,
    radius: def.radius,
    speed: def.speed,
    score: def.score,
    color: def.color,
    bulletSpeed: def.bulletSpeed,
    t: 0,
    state: 'enter',
    stateT: 0,
    attackT: 2.0,
    attackName: '',
    attackIndex: 0,
    phase: 0,
    dead: false,
  };
}

// Named attacks cycle per boss. world hooks same as enemies, plus spawnEnemy.
export function updateBoss(b, dt, world) {
  b.t += dt;
  b.stateT += dt;
  const p = world;
  const dx = p.playerX - b.x;
  const dy = p.playerY - b.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist, ny = dy / dist;

  if (b.state === 'enter') {
    b.y += 90 * dt;
    if (b.y >= 160) { b.y = 160; b.state = 'fight'; b.stateT = 0; }
    return;
  }

  // DIVE SLAM: plunge down fast, then climb back to hover height.
  if (b.state === 'slam') {
    if (b.stateT < 0.7) {
      b.y += b.vy * dt;
      if (b.y > 480) b.y = 480;
    } else {
      b.y -= 300 * dt;
      if (b.y <= 160) { b.y = 160; b.state = 'fight'; b.stateT = 0; }
    }
    return;
  }

  // Hover: drift toward the player's x, bob up and down.
  b.x += Math.sign(dx) * Math.min(Math.abs(dx), b.speed) * dt * 0.6;
  b.y = 160 + Math.sin(b.t * 0.9) * 20;
  b.x = Math.max(b.radius, Math.min(world.width - b.radius, b.x));

  b.attackT -= dt;
  if (b.attackT <= 0) {
    const attacks = bossAttacks(b.wave);
    const atk = attacks[b.attackIndex % attacks.length];
    b.attackIndex++;
    b.attackName = atk.name;
    b.attackT = atk.cooldown;
    atk.fire(b, world, nx, ny);
  }
}

function bossAttacks(wave) {
  if (wave === 3) {
    return [
      {
        name: 'EMBER RING', cooldown: 2.6,
        fire(b, w) {
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2 + b.t;
            w.fireEnemyBullet(b.x, b.y, Math.cos(a) * b.bulletSpeed, Math.sin(a) * b.bulletSpeed);
          }
        },
      },
      {
        name: 'TRIPLE FAN', cooldown: 2.0,
        fire(b, w, nx, ny) {
          for (const off of [-0.25, 0, 0.25]) {
            const a = Math.atan2(ny, nx) + off;
            w.fireEnemyBullet(b.x, b.y, Math.cos(a) * (b.bulletSpeed + 60), Math.sin(a) * (b.bulletSpeed + 60));
          }
        },
      },
      {
        name: 'DIVE SLAM', cooldown: 3.0,
        fire(b, w) {
          b.state = 'slam';
          b.stateT = 0;
          b.vy = 520;
        },
      },
    ];
  }
  if (wave === 6) {
    return [
      {
        name: 'SPIRAL BARRAGE', cooldown: 2.4,
        fire(b, w) {
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 + b.t * 1.7;
            w.fireEnemyBullet(b.x, b.y, Math.cos(a) * b.bulletSpeed, Math.sin(a) * b.bulletSpeed);
          }
        },
      },
      {
        name: 'HIVE SWARM', cooldown: 3.2,
        fire(b, w) {
          for (let i = 0; i < 3; i++) {
            w.spawnEnemy('wisp', b.x - 60 + i * 60, b.y + 30, 6);
          }
        },
      },
      {
        name: 'CROWN OF SPARKS', cooldown: 2.8,
        fire(b, w) {
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2;
            w.fireEnemyBullet(b.x, b.y, Math.cos(a) * (b.bulletSpeed * 0.8), Math.sin(a) * (b.bulletSpeed * 0.8));
          }
        },
      },
    ];
  }
  // Wave 8: Ashen Warden Prime — everything, faster.
  return [
    {
      name: 'ASHEN RING', cooldown: 2.2,
      fire(b, w) {
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2 + b.t;
          w.fireEnemyBullet(b.x, b.y, Math.cos(a) * b.bulletSpeed, Math.sin(a) * b.bulletSpeed);
        }
      },
    },
    {
      name: 'MINEFIELD', cooldown: 3.0,
      fire(b, w) {
        for (let i = 0; i < 4; i++) {
          w.spawnMine(b.x - 90 + i * 60, b.y + 40);
        }
      },
    },
    {
      name: 'FIVE-WAY FAN', cooldown: 1.9,
      fire(b, w, nx, ny) {
        for (const off of [-0.4, -0.2, 0, 0.2, 0.4]) {
          const a = Math.atan2(ny, nx) + off;
          w.fireEnemyBullet(b.x, b.y, Math.cos(a) * (b.bulletSpeed + 80), Math.sin(a) * (b.bulletSpeed + 80));
        }
      },
    },
    {
      name: 'DIVE SLAM', cooldown: 3.4,
      fire(b, w) {
        b.state = 'slam';
        b.stateT = 0;
        b.vy = 560;
      },
    },
  ];
}

// Boss slam movement is handled inside updateBoss (b.state === 'slam').
