// GRAVITYARD — verlet physics core.
// Particles move by Verlet integration; sticks hold them together and can snap
// under strain. Everything the player builds is made of these two primitives.
// Sticks are also solid: a particle landing on a beam rests on it, so carts
// roll on bridges and crates sit on decks instead of falling through.

import { MATERIALS } from './materials.js';

export class Particle {
  constructor(x, y, radius, mass, fixed = false) {
    this.x = x; this.y = y;
    this.px = x; this.py = y;
    this.r = radius;
    this.invMass = fixed ? 0 : 1 / Math.max(mass, 0.001);
    this.fixed = fixed;
    this.dead = false;
  }
  get vx() { return this.x - this.px; }
  get vy() { return this.y - this.py; }
}

export class Stick {
  constructor(a, b, stiffness, material, breakStrain = Infinity, solid = true) {
    this.a = a; this.b = b;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y);
    this.stiffness = stiffness; // 0..1, how hard it pulls back each pass
    this.material = material;   // key into MATERIALS, for rendering + sound
    this.breakStrain = breakStrain;
    this.solid = solid;         // false for internal bracing and welds: a
    // particle never rests on those, so joints don't eject each other
    this.strain = 0;            // last measured |len-rest|/rest
    this.dead = false;
  }
  length() { return Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y); }
}

export class PhysicsWorld {
  constructor(width, height) {
    this.w = width; this.h = height;
    this.particles = [];
    this.sticks = [];
    this.statics = []; // {x1,y1,x2,y2} solid segments (ground, walls, platforms)
    this.gravity = 900; // px / s^2
    this.wind = 0;      // px / s^2 sideways force, set by the wind control
    this.substeps = 3;
    this.iterations = 6;
    this.onBreak = null; // (stick, x, y) => void
  }

  addParticle(p) { this.particles.push(p); return p; }
  addStick(s) { this.sticks.push(s); return s; }
  addStatic(x1, y1, x2, y2) { const s = { x1, y1, x2, y2 }; this.statics.push(s); return s; }

  removeParticle(p) { p.dead = true; }
  removeStick(s) { s.dead = true; }

  /** One fixed step of dt seconds. */
  step(dt, forces) {
    const sub = dt / this.substeps;
    for (let i = 0; i < this.substeps; i++) {
      this.integrate(sub, forces);
      for (let j = 0; j < this.iterations; j++) this.solveConstraints();
      this.solveCollisions();
    }
    this.sweepDead();
  }

  integrate(dt, forces) {
    const g = this.gravity * dt * dt;
    const w = this.wind * dt * dt;
    for (const p of this.particles) {
      if (p.fixed || p.dead) continue;
      const nx = p.x + p.vx * 0.995 + w;
      const ny = p.y + p.vy * 0.995 + g;
      p.px = p.x; p.py = p.y;
      p.x = nx; p.y = ny;
      if (forces) forces(p, dt);
    }
  }

  solveConstraints() {
    for (const s of this.sticks) {
      if (s.dead) continue;
      const a = s.a, b = s.b;
      let dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 0.0001;
      // Strain: relative stretch for a real beam; for a rest-0 joint weld
      // (two particles welded at the same spot) relative strain is meaningless
      // (division by zero snapped every weld on the first frame), so a weld
      // holds until its ends are pulled 16 px apart.
      const strain = s.rest > 0.5 ? Math.abs(len - s.rest) / s.rest : len / 16;
      s.strain = strain;
      const snapAt = s.rest > 0.5 ? s.breakStrain : 1.0;
      if (strain > snapAt) {
        s.dead = true;
        if (this.onBreak) this.onBreak(s, (a.x + b.x) / 2, (a.y + b.y) / 2);
        continue;
      }
      const diff = (len - s.rest) / len;
      const wa = a.invMass, wb = b.invMass, sum = wa + wb;
      if (sum === 0) continue;
      const k = s.stiffness;
      const ox = dx * diff * k, oy = dy * diff * k;
      a.x += ox * (wa / sum);
      a.y += oy * (wa / sum);
      b.x -= ox * (wb / sum);
      b.y -= oy * (wb / sum);
    }
  }

  solveCollisions() {
    for (const p of this.particles) {
      if (p.dead) continue;
      // World bounds: floor + side walls, open sky.
      if (p.y + p.r > this.h) { p.y = this.h - p.r; }
      if (p.x - p.r < 0) { p.x = p.r; }
      if (p.x + p.r > this.w) { p.x = this.w - p.r; }
      // Static segments: push the particle out along the segment normal.
      for (const s of this.statics) {
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
        const len2 = dx * dx + dy * dy || 1;
        let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
        let ox = p.x - cx, oy = p.y - cy;
        const d = Math.hypot(ox, oy);
        if (d < p.r) {
          if (d < 0.0001) { ox = 0; oy = -1; }
          else { ox /= d; oy /= d; }
          const push = p.r - d;
          p.x += ox * push; p.y += oy * push;
          // Inelastic: the push must not become velocity, or resting stacks
          // bounce themselves apart. Move the previous position along too.
          p.px += ox * push; p.py += oy * push;
          // Kill the velocity component into the surface (friction-ish).
          const vn = (p.x - p.px) * ox + (p.y - p.py) * oy;
          if (vn < 0) { p.px += ox * vn * 0.6; p.py += oy * vn * 0.6; }
          // Static grip: a particle creeping along the ground (a bridge end
          // being pulled inward, a resting block) sticks; a fast roller does not.
          const vx = p.x - p.px, vy = p.y - p.py;
          const vnx = vx * ox + vy * oy;
          const tx = -oy, ty = ox;
          const vtx = vx * tx + vy * ty;
          if (Math.abs(vtx) < 0.35) {
            p.px = p.x - vnx * ox;
            p.py = p.y - vnx * oy;
          }
        }
      }
    }
    // Particle vs stick (solid beams and planks): treat each stick as a
    // capsule of the material's width, so things rest and roll on builds.
    // Only the middle of a stick is solid: near an endpoint the closest point
    // is the joint itself, and a jointed particle would be ejected every step.
    for (const s of this.sticks) {
      if (s.dead || !s.solid) continue;
      const half = ((MATERIALS[s.material] || {}).width || 10) / 2;
      const minX = Math.min(s.a.x, s.b.x) - half, maxX = Math.max(s.a.x, s.b.x) + half;
      const minY = Math.min(s.a.y, s.b.y) - half, maxY = Math.max(s.a.y, s.b.y) + half;
      const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y;
      const len2 = dx * dx + dy * dy || 1;
      for (const p of this.particles) {
        if (p.dead || p === s.a || p === s.b) continue;
        if (p.x < minX - p.r || p.x > maxX + p.r || p.y < minY - p.r || p.y > maxY + p.r) continue;
        let t = ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / len2;
        if (t < 0.08 || t > 0.92) continue;
        t = Math.max(0, Math.min(1, t));
        const cx = s.a.x + dx * t, cy = s.a.y + dy * t;
        let ox = p.x - cx, oy = p.y - cy;
        const d = Math.hypot(ox, oy);
        const rr = p.r + half;
        if (d < rr) {
          if (d < 0.0001) { ox = 0; oy = -1; }
          else { ox /= d; oy /= d; }
          const push = rr - d;
          p.x += ox * push; p.y += oy * push;
          p.px += ox * push; p.py += oy * push; // inelastic, as above
          const vn = (p.x - p.px) * ox + (p.y - p.py) * oy;
          if (vn < 0) { p.px += ox * vn * 0.6; p.py += oy * vn * 0.6; }
        }
      }
    }
    // Particle vs particle (soft circles, inelastic: the push moves the
    // previous positions along, so resting stacks don't bounce themselves
    // apart. Nearly coincident particles are jointed by design (a weld or a
    // shared joint) and are left to their stick, not pushed apart.
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.dead) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const rr = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr && d2 > 0.25) {
          const d = Math.sqrt(d2);
          const push = (rr - d) / d;
          const wa = a.invMass, wb = b.invMass, sum = wa + wb;
          if (sum === 0) continue;
          const ax = dx * push * 0.5 * (wa / sum) * 2;
          const ay = dy * push * 0.5 * (wa / sum) * 2;
          const bx = dx * push * 0.5 * (wb / sum) * 2;
          const by = dy * push * 0.5 * (wb / sum) * 2;
          a.x -= ax; a.y -= ay; a.px -= ax; a.py -= ay;
          b.x += bx; b.y += by; b.px += bx; b.py += by;
        }
      }
    }
  }

  sweepDead() {
    if (this.particles.some((p) => p.dead)) {
      this.particles = this.particles.filter((p) => !p.dead);
    }
    if (this.sticks.some((s) => s.dead)) {
      this.sticks = this.sticks.filter((s) => !s.dead);
    }
  }

  /** Apply a radial blast: push particles away, snap weak sticks near the core. */
  explode(x, y, radius, power) {
    for (const p of this.particles) {
      if (p.fixed || p.dead) continue;
      const dx = p.x - x, dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      const fall = 1 - d / radius;
      const kick = power * fall;
      p.px -= (dx / d) * kick;
      p.py -= (dy / d) * kick;
    }
    for (const s of this.sticks) {
      if (s.dead) continue;
      const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
      const d = Math.hypot(mx - x, my - y);
      if (d < radius * 0.55 && s.breakStrain < 0.5) {
        s.dead = true;
        if (this.onBreak) this.onBreak(s, mx, my);
      }
    }
  }
}
