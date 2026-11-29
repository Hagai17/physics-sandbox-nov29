// GRAVITYARD — screenshot scenes. Each builds a real, playable scene with the
// game's own part factories (no special-case rendering), then lets the physics
// run, so every screenshot is a genuine render of the game in motion.
// ?shot=1  bridge crossing, mid-collapse   ?shot=2  tower demolition
// ?shot=3  balloon buggy in flight         ?shot=4  sandbox crane tower

import { YARD } from './world.js';

/** Move every particle of a part to an absolute offset, keeping it still. */
function movePartTo(part, dx, dy) {
  for (const p of part.particles) {
    p.x += dx; p.y += dy; p.px = p.x; p.py = p.y;
  }
}

/** A wheeled cart: a wood deck on two wheels, ready to be welded to a frame. */
function buildCart(yard, x, y) {
  const deck = yard.makePlank(x, y, 110, 12, 'wood');
  const w1 = yard.makeWheel(x - 38, y + 22, 24);
  const w2 = yard.makeWheel(x + 38, y + 22, 24);
  yard.weld(deck, w1, 'steel');
  yard.weld(deck, w2, 'steel');
  return deck;
}

function buildBridgeSpan(yard) {
  // A bridge of wood beams chained joint to joint, welded at every joint, with
  // steel trusses bracing it from above — it sags under load but holds long
  // enough for the cart to cross, and the middle is already failing.
  const g = YARD.groundY;
  const left = 430, right = 850;
  const segs = 6;
  const joints = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    // End joints sit 2 px into the ground lips so the deck truly rests on them.
    joints.push({ x: left + t * (right - left), y: g - 2 - Math.sin(t * Math.PI) * 20 });
  }
  const deck = [];
  for (let i = 0; i < segs; i++) {
    deck.push(yard.makeBeam(joints[i].x, joints[i].y, joints[i + 1].x, joints[i + 1].y, 'wood'));
  }
  for (let i = 0; i < deck.length - 1; i++) yard.weld(deck[i], deck[i + 1], 'wood');
  // Bolt the deck ends to the cliff lips, so the showcase bridge holds
  // while the cart crosses it.
  for (const p of [deck[0].particles[0], deck[segs - 1].particles[1]]) {
    p.fixed = true;
    p.invMass = 0;
  }
  // Steel trusses: lip to peak and back down, welded to the deck ends.
  const trussL = yard.makeBeam(left, g - 2, 560, g - 116, 'steel');
  const trussR = yard.makeBeam(right, g - 2, 720, g - 116, 'steel');
  yard.weld(trussL, deck[0], 'steel');
  yard.weld(trussR, deck[segs - 1], 'steel');
  yard.weld(trussL, trussR, 'steel');
  // Hangers: short wood struts tying the deck joints up toward the trusses.
  for (const j of [2, 4]) {
    const h = yard.makeBeam(joints[j].x, joints[j].y, joints[j].x, g - 84, 'wood');
    yard.weld(h, deck[j - 1], 'wood');
    yard.weld(h, deck[j], 'wood');
  }
  // The failing middle: a beam hanging by one weld, and a tilted deck plank.
  const loose = yard.makeBeam(joints[3].x, joints[3].y, joints[3].x + 60, joints[3].y + 52, 'wood');
  yard.weld(loose, deck[2], 'wood');
  const tilt = yard.makePlank(655, g - 16, 64, 10, 'wood');
  tilt.particles[1].y += 22; tilt.particles[1].py += 22;
  tilt.particles[2].y += 22; tilt.particles[2].py += 22;
  void loose;
}

export function buildShotScene(yard, n) {
  if (n === 1) {
    yard.loadBridgeChallenge();
    buildBridgeSpan(yard);
    // The cargo cart, mid-crossing, one wheel already off the deck edge.
    const cart = buildCart(yard, 560, YARD.groundY - 60);
    const crate = yard.crate;
    const cc = crate.center;
    movePartTo(crate, 553 - cc.x, (YARD.groundY - 79) - cc.y);
    yard.weld(cart, crate, 'rope');
    // Two balloons lifting a spare plank over the gap.
    const spare = yard.makePlank(720, 420, 90, 10, 'wood');
    yard.makeBalloon(690, 350, spare);
    yard.makeBalloon(750, 350, spare);
    // A small stone tower on the left shelf, courses aligned and welded into
    // one rigid body, with a glass cap.
    const t1 = yard.makePlank(150, 700, 70, 30, 'stone');
    const t2 = yard.makePlank(150, 670, 70, 30, 'stone');
    const t3 = yard.makePlank(150, 640, 70, 30, 'stone');
    yard.weld(t1, t2, 'stone');
    yard.weld(t2, t3, 'stone');
    const cap = yard.makePlank(150, 612, 76, 12, 'glass');
    yard.weld(t3, cap, 'glass');
    yard.message = 'Shot 1 — the bridge holds… barely. Get the cargo to the flag!';
    return;
  }
  if (n === 2) {
    yard.loadToppleChallenge();
    // Bombs already planted at the tower base, fuses burning.
    yard.makeBomb(830, YARD.groundY - 16);
    yard.makeBomb(930, YARD.groundY - 16);
    // A wood battering frame on the left, welded at its joints, with a
    // rope-slung stone ball mid-swing.
    const legA = yard.makeBeam(420, 700, 420, 480, 'wood');
    const legB = yard.makeBeam(560, 700, 560, 480, 'wood');
    const cross = yard.makeBeam(420, 480, 560, 480, 'wood');
    yard.weld(legA, cross, 'wood');
    yard.weld(legB, cross, 'wood');
    const rope = yard.makeRope(450, 480, 450, 580, 4);
    const ball = yard.makeBall(450, 606, 26, 'stone');
    yard.weld(rope, cross, 'rope');
    yard.weld(rope, ball, 'rope');
    yard.message = 'Shot 2 — topple the tower! Bombs planted, ball swinging.';
    return;
  }
  if (n === 3) {
    yard.loadBridgeChallenge();
    // Balloon buggy: wood frame, two wheels, three balloons, crate aboard —
    // caught mid-flight over the gap, ropes trailing.
    const frame = yard.makePlank(640, 470, 150, 12, 'wood');
    const w1 = yard.makeWheel(600, 500, 24);
    const w2 = yard.makeWheel(690, 500, 24);
    yard.weld(frame, w1, 'steel');
    yard.weld(frame, w2, 'steel');
    const crate = yard.crate;
    const cc = crate.center;
    movePartTo(crate, 635 - cc.x, 441 - cc.y);
    yard.weld(frame, crate, 'rope');
    yard.makeBalloon(600, 380, frame);
    yard.makeBalloon(640, 360, frame);
    yard.makeBalloon(680, 380, frame);
    // Give it a push: sideways velocity so it is visibly flying. The crate
    // gets the same push as the frame, or the weld snaps on the first frame.
    for (const p of frame.particles) { p.px = p.x - 3; }
    for (const p of crate.particles) { p.px = p.x - 3; }
    for (const p of w1.particles) { p.px = p.x - 3; }
    for (const p of w2.particles) { p.px = p.x - 3; }
    // A broken rope bridge trailing behind it.
    yard.makeRope(430, 620, 560, 680, 6);
    yard.message = 'Shot 3 — the balloon buggy flies the gap!';
    return;
  }
  // Shot 4: sandbox crane tower.
  yard.loadSandbox();
  // A tall crane, built as a proper truss: segmented legs so every diagonal
  // meets a real joint, a cap, a mast with a tie holding the jib up, and a
  // stone counterweight at the left foot.
  const legLLow = yard.makeBeam(300, 700, 300, 540, 'wood');
  const legLUp = yard.makeBeam(300, 540, 300, 380, 'wood');
  const legRLow = yard.makeBeam(380, 700, 380, 540, 'wood');
  const legRUp = yard.makeBeam(380, 540, 380, 380, 'wood');
  yard.weld(legLLow, legLUp, 'wood');
  yard.weld(legRLow, legRUp, 'wood');
  const cap = yard.makeBeam(300, 380, 380, 380, 'wood');
  yard.weld(legLUp, cap, 'wood');
  yard.weld(legRUp, cap, 'wood');
  const diag1 = yard.makeBeam(300, 540, 380, 380, 'wood');
  const diag2 = yard.makeBeam(380, 540, 300, 380, 'wood');
  yard.weld(diag1, legLLow, 'wood');
  yard.weld(diag1, cap, 'wood');
  yard.weld(diag2, legRLow, 'wood');
  yard.weld(diag2, cap, 'wood');
  const mast = yard.makeBeam(340, 380, 340, 290, 'wood');
  yard.weld(mast, cap, 'wood');
  const jib = yard.makeBeam(380, 380, 540, 330, 'steel');
  const jibLow = yard.makeBeam(380, 380, 540, 430, 'wood');
  const jibEnd = yard.makeBeam(540, 330, 540, 430, 'wood');
  yard.weld(jib, cap, 'steel');
  yard.weld(jibLow, cap, 'wood');
  yard.weld(jib, jibEnd, 'steel');
  yard.weld(jibLow, jibEnd, 'wood');
  const tie = yard.makeBeam(340, 290, 540, 330, 'steel');
  yard.weld(tie, mast, 'steel');
  yard.weld(tie, jib, 'steel');
  const rope = yard.makeRope(540, 380, 540, 480, 5);
  const ball = yard.makeBall(540, 506, 24, 'stone');
  yard.weld(rope, jibEnd, 'rope');
  yard.weld(rope, ball, 'rope');
  const counter = yard.makePlank(238, 692, 56, 30, 'stone');
  yard.weld(counter, legLLow, 'stone');
  // A wheel rolling down a ramp toward a glass wall bolted to the ground.
  const ramp = yard.makeBeam(820, 700, 1080, 560, 'steel');
  const glassWall = yard.makePlank(1096, 655, 14, 130, 'glass');
  for (const p of glassWall.particles.slice(2)) { p.fixed = true; p.invMass = 0; }
  yard.weld(ramp, glassWall, 'steel');
  const wheel = yard.makeWheel(880, 620, 26);
  for (const p of wheel.particles) { p.px = p.x - 4; p.py = p.y - 2; }
  // Balloons lifting a spare plank off the mast top.
  const top = yard.makePlank(340, 278, 90, 10, 'wood');
  yard.makeBalloon(310, 208, top);
  yard.makeBalloon(370, 208, top);
  yard.message = 'Shot 4 — sandbox: cranes, ramps, balloons. Build anything.';
}
