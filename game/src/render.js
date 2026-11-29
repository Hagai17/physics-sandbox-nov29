// GRAVITYARD — canvas renderer. Draws the yard, the parts with textured
// materials, the goal flag, the HUD overlays that live on the canvas, and the
// effect particles. The toolbar itself is DOM (see index.html).

import { MATERIALS, CARGO } from './materials.js';
import { YARD } from './world.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
  }

  drawSky() {
    const { ctx } = this;
    const g = ctx.createLinearGradient(0, 0, 0, YARD.h);
    g.addColorStop(0, '#7ec8ee');
    g.addColorStop(0.55, '#a8dcf5');
    g.addColorStop(1, '#fde9c0');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, YARD.w, YARD.h);
    // Sun with a soft halo.
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(1120, 90, 44, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.arc(1120, 90, 70, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy, s] of [[180, 110, 1], [520, 70, 0.7], [860, 150, 0.85]]) {
      const drift = ((this.time * 6 + cx) % (YARD.w + 240)) - 120;
      this.cloud(drift, cy, 46 * s);
    }
    // Distant hills.
    ctx.fillStyle = '#8fbf7f';
    ctx.beginPath();
    ctx.moveTo(0, YARD.groundY);
    ctx.quadraticCurveTo(220, YARD.groundY - 90, 460, YARD.groundY);
    ctx.quadraticCurveTo(700, YARD.groundY - 120, 940, YARD.groundY);
    ctx.quadraticCurveTo(1140, YARD.groundY - 60, YARD.w, YARD.groundY);
    ctx.lineTo(YARD.w, YARD.h); ctx.lineTo(0, YARD.h);
    ctx.fill();
  }

  cloud(x, y, r) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.arc(x + r * 0.5, y + 4, r * 0.45, 0, Math.PI * 2);
    ctx.arc(x - r * 0.5, y + 6, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawGround(physics, mode) {
    const { ctx } = this;
    const g = YARD.groundY;
    // Dirt body below the ground line.
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(0, g, YARD.w, YARD.h - g);
    ctx.fillStyle = '#6d4f2c';
    for (let x = 20; x < YARD.w; x += 90) {
      ctx.beginPath(); ctx.ellipse(x, g + 34, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Grass strip on top of each static ground segment.
    ctx.fillStyle = '#5da24a';
    for (const s of physics.statics) {
      if (Math.abs(s.y1 - g) < 1 && Math.abs(s.y2 - g) < 1 && s.y1 === s.y2) {
        ctx.fillRect(Math.min(s.x1, s.x2), g - 8, Math.abs(s.x2 - s.x1), 10);
        ctx.fillStyle = '#79c25f';
        for (let x = Math.min(s.x1, s.x2) + 6; x < Math.max(s.x1, s.x2); x += 18) {
          ctx.beginPath();
          ctx.moveTo(x, g - 8); ctx.lineTo(x + 4, g - 18); ctx.lineTo(x + 8, g - 8);
          ctx.fill();
        }
        ctx.fillStyle = '#5da24a';
      }
    }
    if (mode === 'bridge') {
      // The chasm: dark pit with warning stripes on both lips.
      ctx.fillStyle = '#1d2733';
      ctx.fillRect(430, g, 420, YARD.h - g);
      ctx.fillStyle = '#f2b705';
      for (let x = 430; x < 850; x += 28) {
        ctx.save();
        ctx.translate(x + 14, g + 2);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-4, -8, 8, 16);
        ctx.restore();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('THE GAP — 420 px', 640, g + 52);
    }
  }

  drawGoal(goal) {
    if (!goal) return;
    const { ctx } = this;
    const bob = Math.sin(this.time * 2.4) * 4;
    // Flag zone halo.
    ctx.save();
    ctx.globalAlpha = goal.done ? 0.25 : 0.16;
    ctx.fillStyle = '#2ecc71';
    ctx.beginPath(); ctx.arc(goal.x, goal.y, goal.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Flag pole + waving flag.
    ctx.strokeStyle = '#5b4632';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(goal.x, goal.y + 46); ctx.lineTo(goal.x, goal.y - 52); ctx.stroke();
    ctx.fillStyle = goal.done ? '#2ecc71' : '#e8546b';
    ctx.beginPath();
    ctx.moveTo(goal.x, goal.y - 52);
    ctx.quadraticCurveTo(goal.x + 26, goal.y - 46 + bob, goal.x + 44, goal.y - 40);
    ctx.lineTo(goal.x, goal.y - 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(goal.done ? 'DELIVERED!' : 'FLAG', goal.x, goal.y + 68);
  }

  drawPart(part) {
    const { ctx } = this;
    if (part.kind === 'beam') this.drawBeam(part);
    else if (part.kind === 'plank') this.drawPlank(part);
    else if (part.kind === 'wheel') this.drawWheel(part);
    else if (part.kind === 'balloon') this.drawBalloon(part);
    else if (part.kind === 'rope') this.drawRope(part);
    else if (part.kind === 'ball') this.drawBall(part);
    else if (part.kind === 'crate') this.drawCrate(part);
    else if (part.kind === 'bomb') this.drawBomb(part);
  }

  /** Thick textured line between two particles, with grain + edge highlight. */
  beamStroke(a, b, mat, width) {
    const { ctx } = this;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const hw = width / 2;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.x + nx * hw, a.y + ny * hw);
    ctx.lineTo(b.x + nx * hw, b.y + ny * hw);
    ctx.lineTo(b.x - nx * hw, b.y - ny * hw);
    ctx.lineTo(a.x - nx * hw, a.y - ny * hw);
    ctx.closePath();
    ctx.fillStyle = mat.color;
    ctx.fill();
    // Grain lines along the beam.
    ctx.strokeStyle = mat.grain;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.4;
    for (const off of [-hw * 0.45, 0, hw * 0.45]) {
      ctx.beginPath();
      ctx.moveTo(a.x + nx * off, a.y + ny * off);
      ctx.lineTo(b.x + nx * off, b.y + ny * off);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Top highlight + bottom shade.
    ctx.strokeStyle = mat.light;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * (hw - 1.5), a.y + ny * (hw - 1.5));
    ctx.lineTo(b.x + nx * (hw - 1.5), b.y + ny * (hw - 1.5));
    ctx.stroke();
    ctx.strokeStyle = mat.dark;
    ctx.beginPath();
    ctx.moveTo(a.x - nx * (hw - 1.5), a.y - ny * (hw - 1.5));
    ctx.lineTo(b.x - nx * (hw - 1.5), b.y - ny * (hw - 1.5));
    ctx.stroke();
    // Bolt heads at both ends.
    ctx.fillStyle = mat.dark;
    for (const p of [a, b]) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = mat.light;
      ctx.beginPath(); ctx.arc(p.x - 1, p.y - 1, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = mat.dark;
    }
    ctx.restore();
  }

  drawBeam(part) {
    const mat = MATERIALS[part.material];
    const [a, b] = part.particles;
    const s = part.sticks[0];
    // A snapped beam is two stubs, not a stretched plank: when the stick is
    // dead (or the beam is pulled far past its length) draw a chunk at each end.
    if (!s || s.dead || Math.hypot(b.x - a.x, b.y - a.y) > s.rest * 1.5) {
      const { ctx } = this;
      ctx.save();
      for (const p of [a, b]) {
        ctx.beginPath(); ctx.arc(p.x, p.y, mat.width * 0.75, 0, Math.PI * 2);
        ctx.fillStyle = mat.color; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = mat.dark; ctx.stroke();
      }
      ctx.restore();
      return;
    }
    this.beamStroke(a, b, mat, mat.width);
    // Strain warning: a stressed beam glows red at its middle.
    if (s && s.strain > s.breakStrain * 0.55) {
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const { ctx } = this;
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, (s.strain / s.breakStrain) * 0.8);
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath(); ctx.arc(mx, my, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', mx, my + 4);
      ctx.restore();
    }
  }

  drawPlank(part) {
    const mat = MATERIALS[part.material];
    const { ctx } = this;
    const ps = part.particles;
    // A shattered plank is debris, not a stretched sheet: when the corners have
    // flown far past the plank's own size, draw a chunk at each corner instead.
    const maxEdge = Math.max(
      Math.hypot(ps[1].x - ps[0].x, ps[1].y - ps[0].y),
      Math.hypot(ps[2].x - ps[1].x, ps[2].y - ps[1].y),
      Math.hypot(ps[3].x - ps[2].x, ps[3].y - ps[2].y),
      Math.hypot(ps[0].x - ps[3].x, ps[0].y - ps[3].y),
    );
    const expected = Math.max(part.meta.w || 0, part.meta.h || 0);
    if (maxEdge > expected * 2.2) {
      ctx.save();
      const size = Math.max(8, Math.min(part.meta.w || 20, part.meta.h || 20) * 0.55);
      for (const p of ps) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.x * 0.7 + p.y) % 1.2);
        ctx.fillStyle = mat.color;
        ctx.fillRect(-size / 2, -size / 2, size, size);
        ctx.lineWidth = 2; ctx.strokeStyle = mat.dark;
        ctx.strokeRect(-size / 2, -size / 2, size, size);
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.closePath();
    ctx.fillStyle = mat.color;
    ctx.fill();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (part.material === 'glass') {
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ps[0].x + 6, ps[0].y + 6);
      ctx.lineTo(ps[2].x - 6, ps[2].y - 6);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      // Mortar / grain lines across the block.
      ctx.strokeStyle = mat.grain;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.2;
      const c = part.center;
      ctx.beginPath();
      ctx.moveTo(ps[0].x, ps[0].y); ctx.lineTo(ps[2].x, ps[2].y);
      ctx.moveTo(ps[1].x, ps[1].y); ctx.lineTo(ps[3].x, ps[3].y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = mat.dark;
      ctx.beginPath(); ctx.arc(c.x, c.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawWheel(part) {
    const { ctx } = this;
    const mat = MATERIALS.wheel;
    const hub = part.particles[0];
    // The tire keeps its built radius even if a spoke snaps and a rim
    // particle flies off; only nearby rim particles draw spokes.
    const r = part.meta.radius;
    ctx.save();
    ctx.beginPath(); ctx.arc(hub.x, hub.y, r, 0, Math.PI * 2);
    ctx.fillStyle = mat.color; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = mat.dark; ctx.stroke();
    ctx.beginPath(); ctx.arc(hub.x, hub.y, r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = mat.light; ctx.fill();
    // Spokes, rotating with the rim particles.
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 3;
    for (let i = 1; i < part.particles.length; i++) {
      const p = part.particles[i];
      if (Math.hypot(p.x - hub.x, p.y - hub.y) > r * 1.6) continue;
      ctx.beginPath(); ctx.moveTo(hub.x, hub.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(hub.x, hub.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#f2b705'; ctx.fill();
    ctx.restore();
  }

  drawBalloon(part) {
    const { ctx } = this;
    const p = part.particles[0];
    const bob = Math.sin(this.time * 3 + p.x * 0.01) * 3;
    const colors = ['#e8546b', '#4a90e2', '#f2b705', '#2ecc71', '#9b59b6'];
    const color = colors[Math.abs(Math.floor(p.x / 97)) % colors.length];
    ctx.save();
    // String down to the anchor — only while the tether still holds.
    const s = part.sticks[0];
    if (s && !s.dead) {
      ctx.strokeStyle = '#7d6a4a';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(p.x, p.y + 26); ctx.lineTo(s.b.x, s.b.y); ctx.stroke();
    }
    // Envelope.
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + bob, 24, 30, 0, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(p.x - 8, p.y - 10 + bob, 7, 11, -0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x - 6, p.y + 28 + bob); ctx.lineTo(p.x + 6, p.y + 28 + bob); ctx.lineTo(p.x, p.y + 36 + bob);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    ctx.restore();
  }

  drawRope(part) {
    const { ctx } = this;
    const mat = MATERIALS.rope;
    ctx.save();
    ctx.strokeStyle = mat.color;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    // Only draw runs whose stick still holds; a snapped rope hangs in pieces.
    // A rope's own segments are its first particles.length - 1 sticks: welds
    // appended later join the rope to other parts and are not segments.
    const segs = part.particles.length - 1;
    let run = [part.particles[0]];
    const flush = () => {
      if (run.length < 2) { run = []; return; }
      ctx.beginPath();
      ctx.moveTo(run[0].x, run[0].y);
      for (let i = 1; i < run.length; i++) ctx.lineTo(run[i].x, run[i].y);
      ctx.stroke();
      run = [];
    };
    for (let i = 0; i < segs; i++) {
      if (part.sticks[i].dead) { flush(); run = [part.particles[i + 1]]; }
      else run.push(part.particles[i + 1]);
    }
    flush();
    ctx.fillStyle = mat.dark;
    for (const p of part.particles) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawBall(part) {
    const { ctx } = this;
    const mat = MATERIALS[part.material];
    const p = part.particles[0];
    const r = part.meta.radius;
    ctx.save();
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = mat.color; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = mat.dark; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x - r * 0.3, p.y - r * 0.3, r * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = mat.light; ctx.fill();
    ctx.restore();
  }

  drawCrate(part) {
    const { ctx } = this;
    const ps = part.particles;
    // A torn crate is debris, not a stretched sheet (same rule as planks).
    const maxEdge = Math.max(
      Math.hypot(ps[1].x - ps[0].x, ps[1].y - ps[0].y),
      Math.hypot(ps[2].x - ps[1].x, ps[2].y - ps[1].y),
      Math.hypot(ps[3].x - ps[2].x, ps[3].y - ps[2].y),
      Math.hypot(ps[0].x - ps[3].x, ps[0].y - ps[3].y),
    );
    if (maxEdge > part.meta.size * 2.2) {
      ctx.save();
      for (const p of ps) {
        ctx.fillStyle = CARGO.color;
        ctx.fillRect(p.x - 8, p.y - 8, 16, 16);
        ctx.lineWidth = 2; ctx.strokeStyle = CARGO.dark;
        ctx.strokeRect(p.x - 8, p.y - 8, 16, 16);
      }
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.closePath();
    ctx.fillStyle = CARGO.color; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = CARGO.dark; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y); ctx.lineTo(ps[2].x, ps[2].y);
    ctx.moveTo(ps[1].x, ps[1].y); ctx.lineTo(ps[3].x, ps[3].y);
    ctx.strokeStyle = CARGO.dark; ctx.lineWidth = 2; ctx.stroke();
    const c = part.center;
    ctx.fillStyle = '#5b4632';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CARGO', c.x, c.y + 5);
    ctx.restore();
  }

  drawBomb(part) {
    const { ctx } = this;
    const p = part.particles[0];
    const fuse = part.meta.fuse;
    const blink = fuse < 0.6 ? (Math.sin(this.time * 30) > 0 ? 1 : 0.35) : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#23262c'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#565d68'; ctx.stroke();
    // Sparking fuse.
    const sx = p.x + 8, sy = p.y - 11;
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x + 4, p.y - 9); ctx.lineTo(sx, sy); ctx.stroke();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath(); ctx.arc(sx + Math.random() * 3, sy + Math.random() * 3, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', p.x, p.y + 4);
    ctx.restore();
  }

  drawEffects(effects) {
    const { ctx } = this;
    for (const p of effects.particles) {
      const a = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.restore();
    }
    ctx.save();
    ctx.textAlign = 'center';
    for (const f of effects.floaters) {
      const a = 1 - f.life / f.maxLife;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
    if (effects.flash > 0) {
      ctx.save();
      ctx.globalAlpha = effects.flash * 0.5;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, YARD.w, YARD.h);
      ctx.restore();
    }
  }

  /** Drag preview: a ghost beam from the drag start to the cursor. */
  drawDragPreview(start, end, materialKey, valid) {
    if (!start || !end) return;
    const mat = MATERIALS[materialKey] || MATERIALS.wood;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = valid ? 0.75 : 0.35;
    ctx.strokeStyle = valid ? mat.color : '#ff3b30';
    ctx.lineWidth = mat.width;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(end.x, end.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = valid ? mat.light : '#ff3b30';
    ctx.beginPath(); ctx.arc(start.x, start.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(end.x, end.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  render(state) {
    const { ctx } = this;
    this.time += 1 / 60;
    ctx.save();
    const off = state.effects.offset();
    ctx.translate(off.x, off.y);
    this.drawSky();
    this.drawGround(state.physics, state.yard.mode);
    this.drawGoal(state.yard.goal);
    for (const part of state.yard.parts) {
      if (!part.dead) this.drawPart(part);
    }
    this.drawDragPreview(state.dragStart, state.dragEnd, state.tool.material, state.dragValid);
    this.drawEffects(state.effects);
    ctx.restore();
    if (state.paused) {
      ctx.save();
      ctx.fillStyle = 'rgba(20,30,45,0.45)';
      ctx.fillRect(0, 0, YARD.w, YARD.h);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', YARD.w / 2, YARD.h / 2 - 8);
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('Space to resume — build while paused, then watch it fall', YARD.w / 2, YARD.h / 2 + 26);
      ctx.restore();
    }
  }
}
