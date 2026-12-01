// Render: all canvas drawing except the HUD. Vector sprites, thick outlines,
// high contrast on a dark parallax ember field.
import { CONFIG } from './config.js';

// Pre-generated starfield layers (deterministic per load, cheap).
const stars = [];
for (let layer = 0; layer < 3; layer++) {
  const arr = [];
  for (let i = 0; i < 40; i++) {
    arr.push({
      x: Math.random() * CONFIG.canvas.width,
      y: Math.random() * CONFIG.canvas.height,
      r: 0.8 + Math.random() * 1.6,
      tw: Math.random() * Math.PI * 2,
    });
  }
  stars.push(arr);
}
const embers = [];
for (let i = 0; i < 26; i++) {
  embers.push({
    x: Math.random() * CONFIG.canvas.width,
    y: Math.random() * CONFIG.canvas.height,
    r: 1.5 + Math.random() * 3,
    speed: 12 + Math.random() * 26,
    sway: Math.random() * Math.PI * 2,
  });
}

export function drawBackground(ctx, time, slowFactor) {
  const { width, height } = CONFIG.canvas;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#0a0716');
  grad.addColorStop(0.6, '#120a24');
  grad.addColorStop(1, '#1a0f2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Parallax stars, three depths.
  for (let layer = 0; layer < 3; layer++) {
    const speed = (layer + 1) * 6 * slowFactor;
    for (const s of stars[layer]) {
      const y = (s.y + time * speed) % height;
      const a = 0.35 + 0.3 * Math.sin(time * 2 + s.tw);
      ctx.globalAlpha = Math.max(0.1, a) * (0.4 + layer * 0.3);
      ctx.fillStyle = '#cfd8ff';
      ctx.beginPath();
      ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Rising embers.
  for (const e of embers) {
    const y = (e.y - time * e.speed * slowFactor) % height;
    const yy = y < 0 ? y + height : y;
    const x = e.x + Math.sin(time * 0.8 + e.sway) * 14;
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.arc(x, yy, e.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Garden floor glow at the bottom.
  const floor = ctx.createLinearGradient(0, height - 90, 0, height);
  floor.addColorStop(0, 'rgba(255,154,60,0)');
  floor.addColorStop(1, 'rgba(255,154,60,0.16)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, height - 90, width, 90);
}

export function drawPlayer(ctx, player, time) {
  const { x, y } = player;
  const blink = player.invulnerable > 0 && Math.floor(time * 14) % 2 === 0;
  if (blink) return; // invulnerability flicker

  ctx.save();
  ctx.translate(x, y);
  // Lantern glow.
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
  glow.addColorStop(0, 'rgba(255,214,120,0.55)');
  glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();

  // Wings (flap with time).
  const flap = Math.sin(time * 14) * 0.35;
  ctx.fillStyle = '#ffb84d';
  ctx.strokeStyle = '#7a3d00';
  ctx.lineWidth = 2.5;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(-0.5 - flap * 0.4);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(26, -22, 34, -4);
    ctx.quadraticCurveTo(24, 10, 0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Body.
  ctx.fillStyle = '#2b1a4d';
  ctx.strokeStyle = '#ffd678';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Lantern belly.
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(0, 4, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Antennae.
  ctx.strokeStyle = '#ffd678';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -13); ctx.quadraticCurveTo(-10, -24, -14, -26);
  ctx.moveTo(4, -13); ctx.quadraticCurveTo(10, -24, 14, -26);
  ctx.stroke();
  ctx.restore();

  // Shield ring.
  if (player.shield > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(106,184,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 30 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function poly(ctx, x, y, r, points, rot) {
  ctx.beginPath();
  for (let i = 0; i < points; i++) {
    const a = rot + (i / points) * Math.PI * 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawEnemy(ctx, e, time) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.fillStyle = e.color;
  ctx.strokeStyle = '#1a0b2e';
  ctx.lineWidth = 2.5;

  switch (e.type) {
    case 'drifter':
      ctx.rotate(Math.sin(e.t * 2) * 0.2);
      poly(ctx, 0, 0, e.radius, 6, 0);
      ctx.fill(); ctx.stroke();
      break;
    case 'weaver':
      ctx.rotate(e.t * 1.5);
      poly(ctx, 0, 0, e.radius, 5, 0);
      ctx.fill(); ctx.stroke();
      break;
    case 'diver': {
      // Telegraph: red aim line while aiming.
      if (e.state === 'aim') {
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = 'rgba(255,60,60,0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + (e._aimX || 0), e.y + (e._aimY || 0));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        ctx.save();
        ctx.translate(e.x, e.y);
      }
      ctx.rotate(Math.atan2(e.vy, e.vx) + Math.PI / 2 || 0);
      poly(ctx, 0, 0, e.radius + 4, 3, 0);
      ctx.fill(); ctx.stroke();
      break;
    }
    case 'splitter':
      poly(ctx, 0, 0, e.radius, 4, e.t * 0.8);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(26,11,46,0.8)';
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'shielded':
      poly(ctx, 0, 0, e.radius, 8, 0);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#bfe3ff';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2); ctx.stroke();
      break;
    case 'sniper':
      ctx.rotate(e.t * 0.6);
      poly(ctx, 0, 0, e.radius, 3, 0);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1a0b2e';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      break;
    case 'spinner':
      ctx.rotate(e.t * 3);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.ellipse(0, -e.radius * 0.7, 5, e.radius * 0.7, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
      break;
    case 'dasher':
      ctx.rotate(e.vx !== 0 ? Math.sign(e.vx) * 0.5 : 0);
      ctx.beginPath();
      ctx.moveTo(-e.radius, -e.radius * 0.5);
      ctx.lineTo(e.radius, 0);
      ctx.lineTo(-e.radius, e.radius * 0.5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      break;
    case 'miner':
      poly(ctx, 0, 0, e.radius, 6, 0);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1a0b2e';
      ctx.beginPath(); ctx.arc(-4, -3, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(5, 4, 3, 0, Math.PI * 2); ctx.fill();
      break;
    case 'wisp':
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2); ctx.fill();
      break;
    default:
      ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  // HP pips for tough enemies.
  if (e.maxHp >= 3 && e.hp < e.maxHp) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(e.x - 16, e.y - e.radius - 10, 32, 5);
    ctx.fillStyle = '#7dff6a';
    ctx.fillRect(e.x - 16, e.y - e.radius - 10, 32 * (e.hp / e.maxHp), 5);
    ctx.restore();
  }
}

export function drawBoss(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, b.radius + 46);
  glow.addColorStop(0, b.color + '66');
  glow.addColorStop(1, b.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, b.radius + 46, 0, Math.PI * 2);
  ctx.fill();

  // Crown spikes.
  ctx.fillStyle = b.color;
  ctx.strokeStyle = '#1a0b2e';
  ctx.lineWidth = 3;
  const spikes = b.wave === 3 ? 6 : b.wave === 6 ? 8 : 10;
  ctx.rotate(Math.sin(b.t * 0.8) * 0.08);
  poly(ctx, 0, 0, b.radius + 10, spikes, 0);
  ctx.fill(); ctx.stroke();

  // Core.
  ctx.fillStyle = '#1a0b2e';
  ctx.beginPath(); ctx.arc(0, 0, b.radius * 0.62, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = b.color;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Burning eye.
  const eyePulse = 0.7 + 0.3 * Math.sin(b.t * 5);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, 12 * eyePulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff2d2d';
  ctx.beginPath(); ctx.arc(0, 0, 6 * eyePulse, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Attack name flash below the boss (kept clear of the HUD strip).
  if (b.attackName && b.attackT > 1.4) {
    ctx.save();
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb35d';
    ctx.fillText(b.attackName, b.x, b.y + b.radius + 22);
    ctx.restore();
  }
}

export function drawBullets(ctx, bullets, enemyBullets, mines) {
  for (const b of bullets) {
    ctx.save();
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = '#ff9a3c';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const b of enemyBullets) {
    ctx.save();
    ctx.fillStyle = b.grazed ? '#ff8a8a' : '#ff5d5d';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  for (const m of mines) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.t * 2);
    ctx.fillStyle = '#ff3d6e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    poly(ctx, 0, 0, 10, 6, 0);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

export function drawMotes(ctx, motes, time) {
  for (const m of motes) {
    ctx.save();
    const pulse = 0.75 + 0.25 * Math.sin(time * 6 + m.phase);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd23c';
    ctx.shadowColor = '#ffd23c';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6c9';
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawRelics(ctx, relics, time) {
  for (const r of relics) {
    ctx.save();
    ctx.translate(r.x, r.y + Math.sin(time * 3 + r.phase) * 3);
    ctx.fillStyle = r.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = r.color;
    ctx.shadowBlur = 14;
    poly(ctx, 0, 0, 15, 6, time * 0.5);
    ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1a0b2e';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(r.glyph, 0, 1);
    ctx.restore();
  }
}

export const RELIC_GLYPHS = {
  spread: 'S', shield: 'H', slow: 'T', magnet: 'M', bomb: 'B', rapid: 'R',
};
