// GRAVITYARD — build tools: what each toolbar button does with the mouse.
// Beams snap to a 10 px grid (hold Alt for free placement) and auto-weld to
// nearby part ends, so structures join up instead of floating apart.

import { MATERIALS } from './materials.js';
import { Stick } from './physics.js';

export const TOOLS = [
  { id: 'wood', kind: 'beam', material: 'wood', key: '1', hint: 'Drag to place a wood beam' },
  { id: 'steel', kind: 'beam', material: 'steel', key: '2', hint: 'Drag to place a steel beam' },
  { id: 'stone', kind: 'plank', material: 'stone', key: '3', hint: 'Click to drop a stone block' },
  { id: 'glass', kind: 'plank', material: 'glass', key: '4', hint: 'Click to drop a glass pane' },
  { id: 'wheel', kind: 'wheel', material: 'wheel', key: '5', hint: 'Click to add a wheel' },
  { id: 'balloon', kind: 'balloon', material: 'balloon', key: '6', hint: 'Click a part to tie a balloon to it' },
  { id: 'rope', kind: 'rope', material: 'rope', key: '7', hint: 'Drag to string a rope' },
  { id: 'bomb', kind: 'bomb', material: 'stone', key: '8', hint: 'Click to plant a bomb (limited!)' },
  { id: 'grab', kind: 'grab', material: null, key: '9', hint: 'Drag parts around' },
  { id: 'erase', kind: 'erase', material: null, key: '0', hint: 'Click a part to remove it' },
];

export function toolById(id) { return TOOLS.find((t) => t.id === id) || TOOLS[0]; }
export function toolByKey(key) { return TOOLS.find((t) => t.key === key); }

export function snapPoint(p, free) {
  if (free) return { x: p.x, y: p.y };
  return { x: Math.round(p.x / 10) * 10, y: Math.round(p.y / 10) * 10 };
}

/** Nearest live particle to a point, within maxDist. */
export function nearestParticle(yard, x, y, maxDist = 34) {
  let best = null, bestD = maxDist;
  for (const part of yard.parts) {
    if (part.dead) continue;
    for (const p of part.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = { particle: p, part }; }
    }
  }
  return best;
}

/** Nearest whole part whose any particle is within maxDist of the point. */
export function nearestPart(yard, x, y, maxDist = 30) {
  const hit = nearestParticle(yard, x, y, maxDist);
  return hit ? hit.part : null;
}

/**
 * Place one tool action. Returns an event string for sounds/effects, or null.
 * `drag` is {start, end} for drag tools; `point` is the click point.
 */
export function applyTool(yard, tool, drag, point) {
  const snap = (p) => snapPoint(p, false);
  if (tool.kind === 'beam') {
    const a = snap(drag.start), b = snap(drag.end);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 16 || len > 420) return 'too-far';
    const part = yard.makeBeam(a.x, a.y, b.x, b.y, tool.material);
    if (!part) return null;
    // Auto-weld both ends to whatever they touch.
    for (const end of part.particles) {
      for (const other of yard.parts) {
        if (other === part || other.dead) continue;
        for (const op of other.particles) {
          if (Math.hypot(op.x - end.x, op.y - end.y) < 12) {
            const weld = yard.physics.addStick(new Stick(end, op, 0.9, tool.material, MATERIALS[tool.material].breakStrain, false));
            part.sticks.push(weld);
          }
        }
      }
    }
    return 'placed';
  }
  if (tool.kind === 'plank') {
    const p = snap(point);
    const w = tool.material === 'stone' ? 54 : 76;
    const h = tool.material === 'stone' ? 30 : 10;
    const part = yard.makePlank(p.x, p.y, w, h, tool.material);
    return part ? 'placed' : null;
  }
  if (tool.kind === 'wheel') {
    const p = snap(point);
    const part = yard.makeWheel(p.x, p.y, 26);
    return part ? 'placed' : null;
  }
  if (tool.kind === 'balloon') {
    const hit = nearestPart(yard, point.x, point.y, 60);
    if (!hit) return 'no-anchor';
    const part = yard.makeBalloon(point.x, point.y - 70, hit);
    return part ? 'placed' : null;
  }
  if (tool.kind === 'rope') {
    const a = snap(drag.start), b = snap(drag.end);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 20 || len > 500) return 'too-far';
    const segs = Math.max(3, Math.min(12, Math.round(len / 40)));
    const part = yard.makeRope(a.x, a.y, b.x, b.y, segs);
    return part ? 'placed' : null;
  }
  if (tool.kind === 'bomb') {
    const part = yard.makeBomb(point.x, point.y);
    return part ? 'bomb' : 'no-bombs';
  }
  if (tool.kind === 'erase') {
    const hit = nearestPart(yard, point.x, point.y, 34);
    if (!hit || hit.isCargo) return null;
    yard.destroyPart(hit);
    return 'erased';
  }
  return null;
}
