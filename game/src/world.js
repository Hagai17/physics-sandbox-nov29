// GRAVITYARD — the yard itself: ground, gaps, goals, and the parts factory.
// A "part" is a small bundle of particles + sticks with a material and a kind,
// so the renderer, the tools and the goal checker all speak the same language.

import { Particle, Stick } from './physics.js';
import { MATERIALS } from './materials.js';

export const YARD = { w: 1280, h: 800, groundY: 720 };

export class Part {
  constructor(kind, material, particles, sticks, meta = {}) {
    this.kind = kind;       // beam | plank | wheel | balloon | rope | ball | crate | bomb
    this.material = material;
    this.particles = particles;
    this.sticks = sticks;
    this.meta = meta;       // {radius, lift, fuse, ...}
    this.dead = false;
  }
  get center() {
    let x = 0, y = 0;
    for (const p of this.particles) { x += p.x; y += p.y; }
    const n = Math.max(1, this.particles.length);
    return { x: x / n, y: y / n };
  }
}

export class Yard {
  constructor(physics) {
    this.physics = physics;
    this.parts = [];
    this.mode = 'sandbox'; // sandbox | bridge | topple
    this.bombsLeft = 3;
    this.partsUsed = 0;
    this.goal = null;      // {x, y, r, done} flag zone, or null
    this.crate = null;     // the cargo Part in bridge mode
    this.message = '';
    this.onEvent = null;   // (type, detail) => void — breaks, goals, pops
  }

  clear() {
    for (const part of this.parts) this.destroyPart(part, true);
    this.parts = [];
    this.physics.particles = [];
    this.physics.sticks = [];
    this.physics.statics = [];
    this.bombsLeft = 3;
    this.partsUsed = 0;
    this.goal = null;
    this.crate = null;
    this.message = '';
  }

  addStatic(x1, y1, x2, y2) { return this.physics.addStatic(x1, y1, x2, y2); }

  /** Ground with a gap: left shelf, right shelf, and a chasm between them. */
  buildGroundWithGap(gapX1, gapX2) {
    const g = YARD.groundY;
    this.addStatic(0, g, gapX1, g);
    this.addStatic(gapX2, g, YARD.w, g);
    // Chasm walls, so things that fall in stay down there.
    this.addStatic(gapX1, g, gapX1, YARD.h);
    this.addStatic(gapX2, g, gapX2, YARD.h);
    this.addStatic(0, YARD.h, YARD.w, YARD.h);
  }

  buildFlatGround() {
    this.addStatic(0, YARD.groundY, YARD.w, YARD.groundY);
    this.addStatic(0, YARD.h, YARD.w, YARD.h);
  }

  trackPart(part) {
    this.parts.push(part);
    this.partsUsed += part.kind === 'crate' ? 0 : 1;
    return part;
  }

  destroyPart(part, silent = false) {
    part.dead = true;
    for (const p of part.particles) this.physics.removeParticle(p);
    for (const s of part.sticks) this.physics.removeStick(s);
    if (!silent && this.onEvent) this.onEvent('part-removed', part);
  }

  // ---- part factories -------------------------------------------------

  makeBeam(x1, y1, x2, y2, materialKey) {
    const m = MATERIALS[materialKey];
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 14) return null;
    const r = m.width * 0.55;
    const a = this.physics.addParticle(new Particle(x1, y1, r, m.density * len / 40));
    const b = this.physics.addParticle(new Particle(x2, y2, r, m.density * len / 40));
    const stick = this.physics.addStick(new Stick(a, b, m.stiffness, materialKey, m.breakStrain));
    const part = new Part('beam', materialKey, [a, b], [stick], { length: len });
    return this.trackPart(part);
  }

  makePlank(cx, cy, w, h, materialKey) {
    const m = MATERIALS[materialKey];
    const hw = w / 2, hh = h / 2;
    const corners = [
      [cx - hw, cy - hh], [cx + hw, cy - hh],
      [cx + hw, cy + hh], [cx - hw, cy + hh],
    ];
    const ps = corners.map(([x, y]) => this.physics.addParticle(new Particle(x, y, 4, m.density * w / 60)));
    const sticks = [];
    const link = (i, j, solid = true) => sticks.push(this.physics.addStick(new Stick(ps[i], ps[j], m.stiffness, materialKey, m.breakStrain, solid)));
    link(0, 1); link(1, 2); link(2, 3); link(3, 0); link(0, 2, false); link(1, 3, false);
    return this.trackPart(new Part('plank', materialKey, ps, sticks, { w, h }));
  }

  makeWheel(cx, cy, radius) {
    const m = MATERIALS.wheel;
    const hub = this.physics.addParticle(new Particle(cx, cy, 6, m.density));
    const rim = [];
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      rim.push(this.physics.addParticle(new Particle(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, 5, m.density * 0.4)));
    }
    const sticks = [];
    for (let i = 0; i < n; i++) {
      sticks.push(this.physics.addStick(new Stick(hub, rim[i], 1.0, 'wheel', 0.2, false)));
      sticks.push(this.physics.addStick(new Stick(rim[i], rim[(i + 1) % n], 1.0, 'wheel', 0.2)));
    }
    return this.trackPart(new Part('wheel', 'wheel', [hub, ...rim], sticks, { radius }));
  }

  makeBalloon(x, y, anchorPart) {
    const m = MATERIALS.balloon;
    const lift = new Particle(x, y, 4, 0.1);
    lift.isBalloon = true;
    this.physics.addParticle(lift);
    const sticks = [];
    if (anchorPart) {
      const anchor = anchorPart.particles[0];
      sticks.push(this.physics.addStick(new Stick(lift, anchor, 0.7, 'balloon', 0.25)));
    }
    const part = new Part('balloon', 'balloon', [lift], sticks, { lift: -620 });
    return this.trackPart(part);
  }

  makeRope(x1, y1, x2, y2, segments = 6) {
    const m = MATERIALS.rope;
    const ps = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      ps.push(this.physics.addParticle(new Particle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3, m.density)));
    }
    const sticks = [];
    for (let i = 0; i < segments; i++) {
      sticks.push(this.physics.addStick(new Stick(ps[i], ps[i + 1], m.stiffness, 'rope', m.breakStrain)));
    }
    return this.trackPart(new Part('rope', 'rope', ps, sticks, { segments }));
  }

  makeBall(x, y, radius, materialKey = 'stone') {
    const m = MATERIALS[materialKey];
    const p = this.physics.addParticle(new Particle(x, y, radius, m.density * radius / 10));
    return this.trackPart(new Part('ball', materialKey, [p], [], { radius }));
  }

  makeCrate(x, y) {
    const s = 34;
    const ps = [
      this.physics.addParticle(new Particle(x - s / 2, y - s / 2, 4, 1.2)),
      this.physics.addParticle(new Particle(x + s / 2, y - s / 2, 4, 1.2)),
      this.physics.addParticle(new Particle(x + s / 2, y + s / 2, 4, 1.2)),
      this.physics.addParticle(new Particle(x - s / 2, y + s / 2, 4, 1.2)),
    ];
    const sticks = [];
    const link = (i, j, solid = true) => sticks.push(this.physics.addStick(new Stick(ps[i], ps[j], 1.0, 'wood', 0.5, solid)));
    link(0, 1); link(1, 2); link(2, 3); link(3, 0); link(0, 2, false); link(1, 3, false);
    const crate = new Part('crate', 'wood', ps, sticks, { size: s });
    crate.isCargo = true;
    this.crate = crate;
    return this.trackPart(crate);
  }

  makeBomb(x, y) {
    if (this.bombsLeft <= 0) return null;
    this.bombsLeft -= 1;
    const p = this.physics.addParticle(new Particle(x, y, 12, 1.5));
    const part = new Part('bomb', 'stone', [p], [], { fuse: 1.6, radius: 190, power: 26 });
    part.isBomb = true;
    return this.trackPart(part);
  }

  /** Weld two parts together at the nearest pair of particles. */
  weld(partA, partB, materialKey = 'wood') {
    let best = null, bestD = Infinity;
    for (const a of partA.particles) {
      for (const b of partB.particles) {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < bestD) { bestD = d; best = [a, b]; }
      }
    }
    if (!best || bestD > 60) return null;
    const m = MATERIALS[materialKey];
    const s = this.physics.addStick(new Stick(best[0], best[1], m.stiffness, materialKey, m.breakStrain, false));
    partA.sticks.push(s);
    return s;
  }

  // ---- modes ----------------------------------------------------------

  loadSandbox() {
    this.clear();
    this.mode = 'sandbox';
    this.buildFlatGround();
    // A starter scaffold so the yard never opens empty.
    this.makePlank(220, 660, 120, 18, 'wood');
    this.makeBeam(160, 700, 280, 700, 'wood');
    this.message = 'Sandbox — build anything. Space pauses, R resets.';
  }

  loadBridgeChallenge() {
    this.clear();
    this.mode = 'bridge';
    this.buildGroundWithGap(430, 850);
    // Starting pier on the left shelf and the flag on the right.
    this.makePlank(360, 690, 140, 20, 'stone');
    this.goal = { x: 1010, y: 640, r: 70, done: false };
    this.makeCrate(300, 660);
    this.message = 'Bridge the gap! Get the yellow cargo crate to the flag.';
  }

  loadToppleChallenge() {
    this.clear();
    this.mode = 'topple';
    this.buildFlatGround();
    this.buildStoneTower(880, YARD.groundY);
    this.goal = { x: 880, y: YARD.groundY - 40, r: 200, done: false };
    this.message = 'Topple the tower! 3 bombs. Knock every stone block off its perch.';
  }

  buildStoneTower(cx, groundY) {
    const w = 54, h = 30;
    for (let row = 0; row < 6; row++) {
      const y = groundY - h / 2 - row * h;
      const offset = row % 2 === 0 ? 0 : w / 2;
      for (let col = -1; col <= 1; col++) {
        const x = cx + col * w + offset;
        if (col === 1 && row % 2 === 1) continue;
        this.makePlank(x, y, w - 4, h - 4, 'stone');
      }
    }
    // A glass crown on top — the prize block.
    this.makePlank(cx, groundY - 6 * h - 14, 60, 22, 'glass');
  }

  /** Bridge mode win check: crate centre inside the flag zone. */
  checkGoal() {
    if (!this.goal || this.goal.done) return false;
    if (this.mode === 'bridge' && this.crate) {
      const c = this.crate.center;
      if (Math.hypot(c.x - this.goal.x, c.y - this.goal.y) < this.goal.r) {
        this.goal.done = true;
        if (this.onEvent) this.onEvent('goal', { mode: 'bridge', parts: this.partsUsed });
        return true;
      }
    }
    if (this.mode === 'topple') {
      const blocks = this.parts.filter((p) => p.kind === 'plank' && p.material === 'stone');
      const standing = blocks.filter((p) => {
        const c = p.center;
        return c.y < YARD.groundY - 20 && Math.abs(c.x - 880) < 160;
      });
      if (blocks.length > 0 && standing.length === 0) {
        this.goal.done = true;
        if (this.onEvent) this.onEvent('goal', { mode: 'topple', parts: this.partsUsed });
        return true;
      }
    }
    return false;
  }
}
