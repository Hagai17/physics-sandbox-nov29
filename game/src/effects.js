// GRAVITYARD — impact effects: debris, dust, sparks and screen shake.
// Purely cosmetic; the simulation never reads these.

export class Effects {
  constructor() {
    this.particles = []; // {x,y,vx,vy,life,maxLife,size,color,gravity}
    this.floaters = [];  // {x,y,text,life,color}
    this.shake = 0;      // remaining shake magnitude in px
    this.flash = 0;      // white flash 0..1 after explosions
  }

  burst(x, y, count, color, speed = 160, size = 4, gravity = 500) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25,
        life: 0, maxLife: 0.5 + Math.random() * 0.7,
        size: size * (0.5 + Math.random()),
        color, gravity,
      });
    }
  }

  dust(x, y, count = 6) {
    this.burst(x, y, count, '#cbb98f', 60, 5, 120);
  }

  splinters(x, y, color) {
    this.burst(x, y, 10, color, 220, 3, 700);
  }

  explosion(x, y) {
    this.burst(x, y, 26, '#ff9d2e', 380, 5, 300);
    this.burst(x, y, 14, '#ff5a3c', 260, 6, 200);
    this.burst(x, y, 10, '#3a3f47', 140, 7, 500);
    this.shake = Math.max(this.shake, 14);
    this.flash = 0.55;
  }

  floater(x, y, text, color = '#ffffff') {
    this.floaters.push({ x, y, text, life: 0, maxLife: 1.6, color });
  }

  addShake(amount) { this.shake = Math.max(this.shake, amount); }

  update(dt) {
    for (const p of this.particles) {
      p.life += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.99; p.vy *= 0.995;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
    for (const f of this.floaters) { f.life += dt; f.y -= 34 * dt; }
    this.floaters = this.floaters.filter((f) => f.life < f.maxLife);
    this.shake = Math.max(0, this.shake - dt * 26);
    this.flash = Math.max(0, this.flash - dt * 1.8);
  }

  /** Offset to apply to the whole scene this frame (screen shake). */
  offset() {
    if (this.shake <= 0.2) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * this.shake,
      y: (Math.random() - 0.5) * this.shake,
    };
  }
}
