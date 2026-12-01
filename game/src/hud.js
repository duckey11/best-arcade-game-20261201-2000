// HUD: score, lives, wave, combo meter, boss bar — drawn on the canvas so it
// is readable in screenshots. Also title / banner / game-over screens.
import { CONFIG } from './config.js';

function text(ctx, str, x, y, size, color, align = 'center', font = 'monospace') {
  ctx.save();
  ctx.font = `bold ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function drawHUD(ctx, s) {
  const { width } = CONFIG.canvas;

  // Top bar background strip for legibility.
  ctx.save();
  ctx.fillStyle = 'rgba(5,3,12,0.55)';
  ctx.fillRect(0, 0, width, 46);
  ctx.restore();

  // SCORE — top center.
  text(ctx, `SCORE ${String(s.score).padStart(7, '0')}`, width / 2, 16, 22, '#ffe9a8');
  text(ctx, `BEST ${String(s.best).padStart(7, '0')}`, width / 2, 38, 12, '#b9a8d8');

  // LIVES — top left, as moth icons.
  text(ctx, 'LIVES', 16, 16, 13, '#ffb35d', 'left');
  for (let i = 0; i < s.lives; i++) {
    const x = 26 + i * 26;
    ctx.save();
    ctx.translate(x, 36);
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath();
    ctx.ellipse(-5, 0, 6, 9, -0.5, 0, Math.PI * 2);
    ctx.ellipse(5, 0, 6, 9, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b1a4d';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // WAVE — top right.
  const waveLabel = s.wave > CONFIG.totalWaves ? `WAVE ${s.wave} (ENDLESS)` : `WAVE ${s.wave}/8`;
  text(ctx, waveLabel, width - 16, 16, 16, '#8fe3ff', 'right');
  text(ctx, `x${s.multiplier}`, width - 16, 38, 13, '#7dff6a', 'right');

  // Combo meter — under the score, or at the bottom while a boss is up
  // (so the boss sprite never covers it).
  if (s.chain > 0) {
    const bw = 180;
    const bx = width / 2 - bw / 2;
    const by = s.boss ? CONFIG.canvas.height - 34 : 58;
    const textY = s.boss ? by - 14 : by + 24;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(bx, by, bw, 10);
    ctx.fillStyle = '#ff6ec7';
    ctx.fillRect(bx, by, bw * Math.min(1, s.chainTimer / CONFIG.combo.window), 10);
    ctx.strokeStyle = '#ff6ec7';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, 10);
    text(ctx, `CHAIN ${s.chain}`, width / 2, textY, 13, '#ff6ec7');
    ctx.restore();
  }

  // Active relic timers — bottom left.
  let ry = CONFIG.canvas.height - 18;
  for (const [name, t] of Object.entries(s.relics)) {
    if (t <= 0) continue;
    text(ctx, `${name.toUpperCase()} ${Math.ceil(t)}s`, 16, ry, 13, CONFIG.relics.colors[name] || '#ffffff', 'left');
    ry -= 18;
  }

  // Boss health bar — top center, below the score strip and combo meter.
  if (s.boss) {
    const bw = 420;
    const bx = width / 2 - bw / 2;
    const by = 108;
    ctx.save();
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 4;
    ctx.strokeText(s.boss.name, width / 2, by - 12);
    ctx.fillText(s.boss.name, width / 2, by - 12);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx, by, bw, 14);
    ctx.fillStyle = s.boss.color;
    ctx.fillRect(bx, by, bw * Math.max(0, s.boss.hp / s.boss.maxHp), 14);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, 14);
    ctx.restore();
  }

  // Wave-clear / boss-intro banner.
  if (s.banner) {
    const a = Math.min(1, s.bannerT * 2);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(5,3,12,0.6)';
    ctx.fillRect(0, CONFIG.canvas.height / 2 - 52, width, 104);
    text(ctx, s.banner.title, width / 2, CONFIG.canvas.height / 2 - 18, 34, s.banner.color || '#ffe9a8');
    if (s.banner.sub) text(ctx, s.banner.sub, width / 2, CONFIG.canvas.height / 2 + 22, 16, '#cfd8ff');
    ctx.restore();
  }

  // Mute hint.
  text(ctx, s.muted ? 'MUTED (M)' : 'M: MUTE', width - 16, CONFIG.canvas.height - 14, 11, '#6f6390', 'right');
}

export function drawTitle(ctx, best) {
  const { width, height } = CONFIG.canvas;
  ctx.save();
  ctx.fillStyle = 'rgba(5,3,12,0.72)';
  ctx.fillRect(0, 0, width, height);

  text(ctx, 'EMBERWING', width / 2, 120, 58, '#ffb84d');
  text(ctx, 'HARVEST', width / 2, 180, 58, '#ffe9a8');
  text(ctx, '8 waves  -  10 ember-fiends  -  6 relics  -  3 wardens', width / 2, 232, 16, '#8fe3ff');

  const lines = [
    'You are Emberwing, lantern-moth keeper of the light garden.',
    'Gather falling light motes. Dodge and shoot the ember-fiends.',
    'Face a Warden boss on waves 3, 6 and 8. Survive all 8 waves.',
    '',
    'MOVE  Arrows / WASD / Mouse     FIRE  Space / Click (hold to auto-fire)',
    'GRAZE enemy bullets up close for chain bonus. Chain kills to raise',
    'your multiplier. Relics: Spread, Shield, Slow-Time, Magnet, Bomb, Rapid.',
    '',
    '3 lives. Extra life at 25,000 / 75,000 / 150,000 / 300,000 points.',
    'R restarts instantly.  M mutes sound.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, width / 2, 276 + i * 24, 15, line === '' ? '#ffffff' : '#e8e2f5');
  });

  if (best > 0) text(ctx, `BEST SCORE: ${best}`, width / 2, 540, 20, '#7dff6a');
  const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 350);
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS SPACE OR CLICK TO BEGIN', width / 2, 586, 20, '#ffd23c');
  ctx.restore();
}

export function drawGameOver(ctx, score, best, isNewBest) {
  const { width, height } = CONFIG.canvas;
  ctx.save();
  ctx.fillStyle = 'rgba(5,3,12,0.78)';
  ctx.fillRect(0, 0, width, height);

  text(ctx, 'THE LIGHT FADES', width / 2, 190, 44, '#ff5d5d');
  if (isNewBest) text(ctx, 'NEW BEST!', width / 2, 240, 22, '#7dff6a');
  text(ctx, `FINAL SCORE  ${score}`, width / 2, 300, 28, '#ffe9a8');
  text(ctx, `BEST  ${best}`, width / 2, 344, 20, '#b9a8d8');
  text(ctx, 'Press R or click to fly again', width / 2, 420, 18, '#8fe3ff');
  ctx.restore();
}
