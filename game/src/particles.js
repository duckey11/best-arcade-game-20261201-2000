// Particles: explosions, sparks, ember trails, floating score text, screen shake.
export class Particles {
  constructor() {
    this.list = [];
    this.texts = [];
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  addShake(amount) {
    this.shake = Math.min(18, this.shake + amount);
  }

  burst(x, y, color, count = 16, speed = 220, life = 0.6, size = 3) {
    for (let i = 0; i < count; i++) {
      if (this.list.length >= 400) return;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.list.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: life * (0.6 + Math.random() * 0.6),
        maxLife: life,
        size: size * (0.6 + Math.random() * 0.8),
        color,
        drag: 0.92,
      });
    }
  }

  trail(x, y, color) {
    if (this.list.length >= 400) return;
    this.list.push({
      x, y,
      vx: (Math.random() - 0.5) * 20,
      vy: 30 + Math.random() * 40,
      life: 0.4, maxLife: 0.4,
      size: 2.5, color, drag: 0.98,
    });
  }

  floatText(x, y, text, color = '#ffe9a8', size = 16) {
    this.texts.push({ x, y, text, color, size, life: 1.0, maxLife: 1.0 });
  }

  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 30);
    this.shakeX = (Math.random() - 0.5) * this.shake;
    this.shakeY = (Math.random() - 0.5) * this.shake;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) { this.list.splice(i, 1); continue; }
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y -= 34 * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const t of this.texts) {
      const a = Math.max(0, t.life / t.maxLife);
      ctx.globalAlpha = a;
      ctx.font = `bold ${t.size}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
