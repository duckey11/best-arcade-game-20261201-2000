// Emberwing Harvest — game loop, state machine, collisions, scoring.
import { CONFIG } from './config.js';
import { Input } from './input.js';
import { AudioSys } from './audio.js';
import { createEnemy, updateEnemy, onEnemyDeath, createBoss, updateBoss } from './enemies.js';
import { getWavePlan, isBossWave } from './waves.js';
import { Particles } from './particles.js';
import {
  drawBackground, drawPlayer, drawEnemy, drawBoss,
  drawBullets, drawMotes, drawRelics, RELIC_GLYPHS,
} from './render.js';
import { drawHUD, drawTitle, drawGameOver } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const BEST_KEY = 'emberwing-best-v1';

const input = new Input(canvas);
const audio = new AudioSys();
const particles = new Particles();

const game = {
  state: 'title', // title | playing | gameover
  time: 0,
  score: 0,
  best: Number(localStorage.getItem(BEST_KEY) || 0),
  lives: CONFIG.player.lives,
  wave: 1,
  waveT: 0,
  plan: null,
  eventIndex: 0,
  bossSpawned: false,
  boss: null,
  chain: 0,
  chainTimer: 0,
  multiplier: 1,
  banner: null,
  bannerT: 0,
  interWaveT: 0,
  milestonesHit: new Set(),
  muted: false,
  isNewBest: false,
  slowFactor: 1,
  relics: { spread: 0, shield: 0, slow: 0, magnet: 0, rapid: 0 },
};

const player = {
  x: CONFIG.canvas.width / 2,
  y: CONFIG.canvas.height - 90,
  radius: CONFIG.player.radius,
  fireT: 0,
  invulnerable: 0,
};

let bullets = [];
let enemyBullets = [];
let mines = [];
let enemies = [];
let motes = [];
let relics = [];

function resetRun() {
  game.score = 0;
  game.lives = CONFIG.player.lives;
  game.wave = 1;
  game.chain = 0;
  game.chainTimer = 0;
  game.multiplier = 1;
  game.boss = null;
  game.bossSpawned = false;
  game.milestonesHit = new Set();
  game.isNewBest = false;
  game.slowFactor = 1;
  game.relics = { spread: 0, shield: 0, slow: 0, magnet: 0, rapid: 0 };
  player.x = CONFIG.canvas.width / 2;
  player.y = CONFIG.canvas.height - 90;
  player.fireT = 0;
  player.invulnerable = 2;
  bullets = [];
  enemyBullets = [];
  mines = [];
  enemies = [];
  motes = [];
  relics = [];
  startWave(1);
}

function startWave(n) {
  game.wave = n;
  game.waveT = 0;
  game.plan = getWavePlan(n);
  game.eventIndex = 0;
  game.bossSpawned = false;
  game.interWaveT = 0;
  setBanner(`WAVE ${n}`, isBossWave(n) ? 'A Warden stirs in the garden...' : 'Gather motes. Dodge the embers.', '#8fe3ff');
  audio.wave();
}

function setBanner(title, sub, color) {
  game.banner = { title, sub, color };
  game.bannerT = 0;
}

function addScore(base, x, y, label) {
  const gained = base * game.multiplier;
  game.score += gained;
  if (x !== undefined) {
    particles.floatText(x, y, `+${gained}${label ? ' ' + label : ''}`, '#ffe9a8', 15);
  }
  // Extra-life milestones.
  for (const m of CONFIG.extraLifeMilestones) {
    if (game.score >= m && !game.milestonesHit.has(m)) {
      game.milestonesHit.add(m);
      game.lives = Math.min(5, game.lives + 1);
      particles.floatText(player.x, player.y - 30, 'EXTRA LIFE!', '#7dff6a', 20);
      audio.extraLife();
    }
  }
  if (game.score > game.best) {
    game.best = game.score;
    localStorage.setItem(BEST_KEY, String(game.best));
  }
}

function addChain(n = 1) {
  game.chain += n;
  game.chainTimer = CONFIG.combo.window;
  game.multiplier = Math.min(
    CONFIG.combo.maxMultiplier,
    1 + Math.floor(game.chain / 10),
  );
}

function spawnEnemy(type, x, y) {
  enemies.push(createEnemy(type, x, y, game.wave));
}

function spawnMotes(x, y, count) {
  for (let i = 0; i < count; i++) {
    motes.push({
      x: x + (Math.random() - 0.5) * 36,
      y: y + (Math.random() - 0.5) * 16,
      radius: CONFIG.motes.radius,
      phase: Math.random() * Math.PI * 2,
    });
  }
}

function maybeDropRelic(x, y) {
  if (Math.random() >= CONFIG.relics.dropChance) return;
  const type = CONFIG.relics.types[Math.floor(Math.random() * CONFIG.relics.types.length)];
  relics.push({
    x, y, type,
    color: CONFIG.relics.colors[type],
    glyph: RELIC_GLYPHS[type],
    phase: Math.random() * Math.PI * 2,
  });
}

function firePlayerBullet() {
  const spread = game.relics.spread > 0;
  const angles = spread ? [-0.14, 0, 0.14] : [0];
  for (const a of angles) {
    bullets.push({
      x: player.x,
      y: player.y - 18,
      vx: Math.sin(a) * CONFIG.player.bulletSpeed,
      vy: -Math.cos(a) * CONFIG.player.bulletSpeed,
      radius: CONFIG.player.bulletRadius,
      damage: CONFIG.player.bulletDamage,
    });
  }
  audio.shoot();
}

function applyRelic(type) {
  audio.relic();
  particles.floatText(player.x, player.y - 34, CONFIG.relics.names[type], CONFIG.relics.colors[type], 17);
  if (type === 'bomb') {
    // Nova Bomb: clear bullets, heavy damage to everything on screen.
    enemyBullets = [];
    mines = [];
    particles.addShake(12);
    particles.burst(player.x, player.y, '#ff5d5d', 60, 420, 0.9, 4);
    for (const e of enemies) e.hp -= 5;
    if (game.boss) game.boss.hp -= 40;
    return;
  }
  game.relics[type] = CONFIG.relics.duration;
  if (type === 'shield') {
    particles.burst(player.x, player.y, '#6ab8ff', 20, 160, 0.6, 3);
  }
}

function playerHit() {
  if (player.invulnerable > 0) return;
  if (game.relics.shield > 0) {
    game.relics.shield = 0;
    player.invulnerable = 1.2;
    particles.burst(player.x, player.y, '#6ab8ff', 30, 260, 0.7, 3);
    particles.addShake(6);
    audio.hit();
    return;
  }
  game.lives -= 1;
  game.chain = 0;
  game.multiplier = 1;
  player.invulnerable = CONFIG.player.invulnerableTime;
  particles.burst(player.x, player.y, '#ffb84d', 40, 320, 0.9, 4);
  particles.addShake(10);
  audio.hit();
  if (game.lives <= 0) {
    gameOver();
  }
}

function gameOver() {
  game.state = 'gameover';
  game.isNewBest = game.score >= game.best && game.score > 0;
  audio.gameOver();
  particles.burst(player.x, player.y, '#ff5d5d', 60, 380, 1.2, 4);
}

function killEnemy(e, index) {
  addScore(e.score, e.x, e.y);
  addChain(1);
  particles.burst(e.x, e.y, e.color, 18, 240, 0.6, 3);
  audio.enemyDie();
  const drops = onEnemyDeath(e);
  spawnMotes(e.x, e.y, drops.motes);
  for (const s of drops.spawn) spawnEnemy(s.type, s.x, s.y);
  maybeDropRelic(e.x, e.y);
  enemies.splice(index, 1);
}

function killBoss() {
  const b = game.boss;
  addScore(b.score + CONFIG.score.bossBonus, b.x, b.y, 'WARDEN DOWN');
  particles.burst(b.x, b.y, b.color, 80, 420, 1.2, 5);
  particles.addShake(14);
  audio.bossDie();
  game.boss = null;
}

// World hooks passed to enemy/boss updates.
const world = {
  get playerX() { return player.x; },
  get playerY() { return player.y; },
  width: CONFIG.canvas.width,
  height: CONFIG.canvas.height,
  get wave() { return game.wave; },
  fireEnemyBullet(x, y, vx, vy) {
    enemyBullets.push({ x, y, vx, vy, radius: CONFIG.enemyBullets.radius, grazed: false });
  },
  spawnEnemy(type, x, y, wave) {
    enemies.push(createEnemy(type, x, y, wave));
  },
  spawnMine(x, y) {
    mines.push({ x, y, t: 0, radius: 10 });
  },
};

function updatePlaying(dt) {
  game.time += dt;
  if (game.banner) {
    game.bannerT += dt;
    if (game.bannerT > 2.4) game.banner = null;
  }

  // Slow-time relic scales enemy time.
  game.slowFactor = game.relics.slow > 0 ? 0.45 : 1;
  const edt = dt * game.slowFactor;

  // Relic timers.
  for (const k of Object.keys(game.relics)) {
    if (game.relics[k] > 0) game.relics[k] -= dt;
  }

  // --- Player movement: keyboard, else steer toward mouse. ---
  const ax = input.axis();
  if (ax.x !== 0 || ax.y !== 0) {
    player.x += ax.x * CONFIG.player.speed * dt;
    player.y += ax.y * CONFIG.player.speed * dt;
  } else if (input.mouseActive) {
    const dx = input.mouseX - player.x;
    const dy = input.mouseY - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      const s = Math.min(CONFIG.player.speed * dt, d);
      player.x += (dx / d) * s;
      player.y += (dy / d) * s;
    }
  }
  player.x = Math.max(player.radius, Math.min(CONFIG.canvas.width - player.radius, player.x));
  player.y = Math.max(player.radius, Math.min(CONFIG.canvas.height - player.radius, player.y));
  if (player.invulnerable > 0) player.invulnerable -= dt;

  // --- Firing (hold Space / click). ---
  player.fireT -= dt;
  if (input.firing && player.fireT <= 0) {
    firePlayerBullet();
    player.fireT = game.relics.rapid > 0
      ? CONFIG.player.fireInterval * 0.45
      : CONFIG.player.fireInterval;
  }

  // --- Wave spawn schedule. ---
  game.waveT += dt;
  const plan = game.plan;
  while (game.eventIndex < plan.events.length && plan.events[game.eventIndex].at <= game.waveT) {
    const ev = plan.events[game.eventIndex++];
    for (let i = 0; i < ev.count; i++) {
      const x = Math.max(40, Math.min(
        CONFIG.canvas.width - 40,
        ev.x + (i - (ev.count - 1) / 2) * (ev.spread / Math.max(1, ev.count - 1) || 0) * 0.5
          + (Math.random() - 0.5) * 40,
      ));
      spawnEnemy(ev.type, x, -30 - Math.random() * 40);
    }
  }

  // --- Boss spawn (boss waves, once escorts are cleared). ---
  if (plan.boss && !game.bossSpawned && game.eventIndex >= plan.events.length && enemies.length === 0) {
    game.bossSpawned = true;
    game.boss = createBoss(plan.boss);
    setBanner(`WARDEN: ${game.boss.name}`, 'Watch its attacks. Graze for chain.', game.boss.color);
    audio.boss();
  }

  // --- Update enemies / boss. ---
  for (const e of enemies) updateEnemy(e, edt, world);
  if (game.boss) updateBoss(game.boss, edt, world);

  // --- Bullets. ---
  for (const b of bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
  bullets = bullets.filter((b) => b.y > -20 && b.y < CONFIG.canvas.height + 20 && b.x > -20 && b.x < CONFIG.canvas.width + 20);
  for (const b of enemyBullets) { b.x += b.vx * edt; b.y += b.vy * edt; }
  enemyBullets = enemyBullets.filter((b) => b.y > -30 && b.y < CONFIG.canvas.height + 30 && b.x > -30 && b.x < CONFIG.canvas.width + 30);
  for (const m of mines) { m.t += edt; m.y += 46 * edt; }
  mines = mines.filter((m) => m.y < CONFIG.canvas.height + 20);

  // --- Motes drift down; magnet pulls them in. ---
  const magnetR = game.relics.magnet > 0 ? 260 : CONFIG.player.magnetRadius;
  for (const m of motes) {
    const dx = player.x - m.x;
    const dy = player.y - m.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < magnetR) {
      const pull = 420 * (1 - d / magnetR) + 120;
      m.x += (dx / d) * pull * dt;
      m.y += (dy / d) * pull * dt;
    } else {
      m.y += CONFIG.motes.fallSpeed * dt;
    }
  }
  motes = motes.filter((m) => m.y < CONFIG.canvas.height + 20);
  for (const r of relics) r.y += 55 * dt;
  relics = relics.filter((r) => r.y < CONFIG.canvas.height + 20);

  // --- Collisions: player bullets vs enemies. ---
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    let consumed = false;
    for (let j = enemies.length - 1; j >= 0; j--) {
      const e = enemies[j];
      const d = Math.hypot(b.x - e.x, b.y - e.y);
      if (d < b.radius + e.radius) {
        if (e.shield > 0) {
          e.shield -= 1;
          particles.burst(b.x, b.y, '#bfe3ff', 6, 120, 0.3, 2);
        } else {
          e.hp -= b.damage;
          particles.burst(b.x, b.y, e.color, 5, 120, 0.3, 2);
          if (e.hp <= 0) killEnemy(e, j);
        }
        consumed = true;
        break;
      }
    }
    if (!consumed && game.boss) {
      const boss = game.boss;
      const d = Math.hypot(b.x - boss.x, b.y - boss.y);
      if (d < b.radius + boss.radius && boss.state !== 'enter') {
        boss.hp -= b.damage;
        particles.burst(b.x, b.y, boss.color, 4, 120, 0.3, 2);
        consumed = true;
        if (boss.hp <= 0) killBoss();
      }
    }
    if (consumed) bullets.splice(i, 1);
  }

  // Remove enemies that drifted off the bottom (no penalty, they just leave).
  enemies = enemies.filter((e) => e.y < CONFIG.canvas.height + 80 && e.x > -120 && e.x < CONFIG.canvas.width + 120);

  // --- Collisions: enemies / bullets / mines vs player. ---
  if (player.invulnerable <= 0) {
    for (const e of enemies) {
      if (Math.hypot(player.x - e.x, player.y - e.y) < player.radius + e.radius - 4) {
        playerHit();
        break;
      }
    }
    if (game.state === 'playing' && player.invulnerable <= 0) {
      for (const b of enemyBullets) {
        if (Math.hypot(player.x - b.x, player.y - b.y) < player.radius + b.radius - 2) {
          playerHit();
          break;
        }
      }
    }
    if (game.state === 'playing' && player.invulnerable <= 0) {
      for (const m of mines) {
        if (Math.hypot(player.x - m.x, player.y - m.y) < player.radius + m.radius - 2) {
          playerHit();
          break;
        }
      }
    }
    if (game.state === 'playing' && player.invulnerable <= 0 && game.boss) {
      const boss = game.boss;
      if (Math.hypot(player.x - boss.x, player.y - boss.y) < player.radius + boss.radius - 8) {
        playerHit();
      }
    }
  }

  // --- Graze: enemy bullets passing close (but not hitting) pay a bonus. ---
  if (player.invulnerable <= 0) {
    for (const b of enemyBullets) {
      if (b.grazed) continue;
      const d = Math.hypot(player.x - b.x, player.y - b.y);
      if (d < CONFIG.enemyBullets.grazeRadius && d >= player.radius + b.radius) {
        b.grazed = true;
        addChain(1);
        const bonus = CONFIG.score.graze + CONFIG.score.grazeChainBonus * Math.min(10, game.chain);
        game.score += bonus * game.multiplier;
        particles.floatText(player.x, player.y - 26, `GRAZE +${bonus * game.multiplier}`, '#ff8a8a', 13);
        audio.graze();
      }
    }
  }

  // --- Mote collection. ---
  for (let i = motes.length - 1; i >= 0; i--) {
    const m = motes[i];
    if (Math.hypot(player.x - m.x, player.y - m.y) < player.radius + m.radius + 8) {
      addScore(CONFIG.motes.value, m.x, m.y - 10);
      addChain(0); // refresh handled below
      game.chainTimer = CONFIG.combo.window;
      particles.burst(m.x, m.y, '#ffd23c', 5, 100, 0.3, 2);
      audio.pickup();
      motes.splice(i, 1);
    }
  }

  // --- Relic collection. ---
  for (let i = relics.length - 1; i >= 0; i--) {
    const r = relics[i];
    if (Math.hypot(player.x - r.x, player.y - r.y) < player.radius + 18) {
      applyRelic(r.type);
      relics.splice(i, 1);
    }
  }

  // --- Combo decay. ---
  if (game.chainTimer > 0) {
    game.chainTimer -= dt;
    if (game.chainTimer <= 0) {
      game.chain = Math.max(0, game.chain - 1);
      game.multiplier = Math.min(CONFIG.combo.maxMultiplier, 1 + Math.floor(game.chain / 10));
      if (game.chain > 0) game.chainTimer = 0.4;
    }
  }

  // --- Wave clear: all events done, no enemies, no boss. ---
  if (game.state === 'playing'
    && game.eventIndex >= plan.events.length
    && enemies.length === 0
    && !game.boss
    && (!plan.boss || game.bossSpawned)) {
    game.interWaveT += dt;
    if (game.interWaveT > 0.6 && !game.banner) {
      const bonus = CONFIG.waves.clearBonusPerWave * game.wave;
      addScore(bonus, player.x, player.y - 40, 'WAVE CLEAR');
      setBanner(`WAVE ${game.wave} CLEAR`, `Bonus +${bonus * game.multiplier}`, '#7dff6a');
      audio.waveClear();
      game.interWaveT = -999; // wait for banner, then advance
    }
    if (game.interWaveT < -900 && !game.banner) {
      startWave(game.wave + 1);
    }
  }

  particles.update(dt);
}

function updateTitle(dt) {
  game.time += dt;
  particles.update(dt);
}

function update(dt) {
  if (input.wasPressed('KeyM')) {
    game.muted = !game.muted;
    audio.setMuted(game.muted);
  }

  if (game.state === 'title') {
    audio.ensure();
    if (input.wasPressed('Space') || input.wasPressed('Enter') || input.mouseClicked) {
      audio.ensure();
      game.state = 'playing';
      resetRun();
    }
    updateTitle(dt);
  } else if (game.state === 'playing') {
    audio.ensure();
    if (input.wasPressed('KeyR')) {
      resetRun();
    } else {
      updatePlaying(dt);
    }
  } else if (game.state === 'gameover') {
    particles.update(dt);
    if (input.wasPressed('KeyR') || input.wasPressed('Space') || input.wasPressed('Enter') || input.mouseClicked) {
      game.state = 'playing';
      resetRun();
    }
  }
  input.endFrame();
}

function render() {
  ctx.save();
  ctx.translate(particles.shakeX, particles.shakeY);
  drawBackground(ctx, game.time, game.slowFactor);

  if (game.state === 'playing') {
    drawMotes(ctx, motes, game.time);
    drawRelics(ctx, relics, game.time);
    for (const e of enemies) drawEnemy(ctx, e, game.time);
    if (game.boss) drawBoss(ctx, game.boss, game.time);
    drawBullets(ctx, bullets, enemyBullets, mines);
    drawPlayer(ctx, player, game.time);
    particles.draw(ctx);
    ctx.restore();
    drawHUD(ctx, game);
  } else if (game.state === 'title') {
    particles.draw(ctx);
    ctx.restore();
    drawTitle(ctx, game.best);
  } else {
    particles.draw(ctx);
    ctx.restore();
    drawHUD(ctx, game);
    drawGameOver(ctx, game.score, game.best, game.isNewBest);
  }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Debug hook (only with ?debug in the URL) so automated play-tests can
// inspect state and jump to waves/bosses without touching normal play.
if (new URLSearchParams(location.search).has('debug')) {
  window.__ew = {
    game,
    player,
    get enemies() { return enemies; },
    get bullets() { return bullets; },
    get enemyBullets() { return enemyBullets; },
    get motes() { return motes; },
    get relics() { return relics; },
    startWave,
    resetRun,
    playerHit,
  };
}
