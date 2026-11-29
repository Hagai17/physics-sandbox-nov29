// GRAVITYARD — game loop, input, HUD wiring and the screenshot scenes.
// Owns the frame: fixed-step physics, bomb fuses, balloon lift, goal checks,
// mouse/keyboard tools, and the DOM toolbar. No network, no assets.

import { PhysicsWorld } from './physics.js';
import { Yard, YARD } from './world.js';
import { Renderer } from './render.js';
import { Effects } from './effects.js';
import { SoundBank } from './audio.js';
import { MATERIALS, TOOL_ORDER } from './materials.js';
import { TOOLS, toolById, toolByKey, applyTool, nearestParticle, nearestPart, snapPoint } from './tools.js';
import { buildShotScene } from './shots.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const physics = new PhysicsWorld(YARD.w, YARD.h);
const yard = new Yard(physics);
const effects = new Effects();
const sounds = new SoundBank();

const state = {
  physics, yard, effects,
  tool: TOOLS[0],
  paused: false,
  windOn: false,
  dragStart: null,
  dragEnd: null,
  dragValid: false,
  grabTarget: null,
  mouse: { x: 0, y: 0, down: false },
};

// ---- yard events: breaks, goals ---------------------------------------
physics.onBreak = (stick, x, y) => {
  const mat = MATERIALS[stick.material] || MATERIALS.wood;
  effects.splinters(x, y, mat.color);
  effects.addShake(3);
  sounds.crack();
  if (stick.material === 'glass') sounds.snap();
};

yard.onEvent = (type, detail) => {
  if (type === 'goal') {
    const c = yard.goal;
    effects.floater(c.x, c.y - 80, detail.mode === 'bridge' ? 'CARGO DELIVERED!' : 'TOWER TOPPLED!', '#2ecc71');
    effects.burst(c.x, c.y, 30, '#2ecc71', 240, 5, 200);
    sounds.win();
    setMessage(detail.mode === 'bridge'
      ? `Delivered! The cargo reached the flag with ${detail.parts} parts built.`
      : `Toppled! The tower is down. ${detail.parts} parts built.`);
  }
};

// ---- DOM ---------------------------------------------------------------
const toolbarEl = document.getElementById('toolbar');
const messageEl = document.getElementById('message');
const statsEl = document.getElementById('stats');
const modeButtons = [...document.querySelectorAll('[data-mode]')];

function setMessage(text) {
  yard.message = text;
  messageEl.textContent = text;
}

function buildToolbar() {
  toolbarEl.innerHTML = '';
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool';
    btn.dataset.tool = tool.id;
    const mat = tool.material ? MATERIALS[tool.material] : null;
    const label = tool.id === 'bomb' ? '💣 Bomb' : tool.id === 'grab' ? 'Grab' : tool.id === 'erase' ? 'Erase' : mat.label;
    const swatch = mat ? `<span class="swatch" style="background:${mat.color}"></span>` : '<span class="swatch icon">✥</span>';
    btn.innerHTML = `${swatch}<span class="tool-name">${label}</span><span class="tool-key">${tool.key}</span>`;
    btn.title = tool.hint;
    btn.addEventListener('click', () => selectTool(tool.id));
    toolbarEl.appendChild(btn);
  }
  updateToolbar();
}

function updateToolbar() {
  for (const btn of toolbarEl.querySelectorAll('.tool')) {
    btn.classList.toggle('active', btn.dataset.tool === state.tool.id);
  }
  document.getElementById('hint').textContent = state.tool.hint;
}

function selectTool(id) {
  state.tool = toolById(id);
  state.dragStart = null; state.dragEnd = null;
  updateToolbar();
  sounds.click();
}

function setMode(mode) {
  if (mode === 'sandbox') yard.loadSandbox();
  else if (mode === 'bridge') yard.loadBridgeChallenge();
  else yard.loadToppleChallenge();
  state.paused = false;
  state.dragStart = null; state.dragEnd = null;
  for (const b of modeButtons) b.classList.toggle('active', b.dataset.mode === mode);
  setMessage(yard.message);
  sounds.click();
}

for (const b of modeButtons) b.addEventListener('click', () => setMode(b.dataset.mode));
document.getElementById('pauseBtn').addEventListener('click', togglePause);
document.getElementById('windBtn').addEventListener('click', toggleWind);
document.getElementById('resetBtn').addEventListener('click', () => setMode(yard.mode));
document.getElementById('soundBtn').addEventListener('click', (e) => {
  sounds.enabled = !sounds.enabled;
  e.currentTarget.textContent = sounds.enabled ? '🔊 Sound on' : '🔇 Sound off';
});

function togglePause() {
  state.paused = !state.paused;
  document.getElementById('pauseBtn').textContent = state.paused ? '▶ Resume' : '⏸ Pause';
}

function toggleWind() {
  state.windOn = !state.windOn;
  physics.wind = state.windOn ? 260 : 0;
  document.getElementById('windBtn').classList.toggle('active', state.windOn);
  document.getElementById('windBtn').textContent = state.windOn ? '🌬 Wind: strong' : '🌬 Wind: calm';
}

// ---- input --------------------------------------------------------------
function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * YARD.w,
    y: ((e.clientY - rect.top) / rect.height) * YARD.h,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  sounds.unlock();
  const p = canvasPoint(e);
  state.mouse.down = true;
  state.mouse.x = p.x; state.mouse.y = p.y;
  canvas.setPointerCapture(e.pointerId);
  const tool = state.tool;
  if (tool.kind === 'beam' || tool.kind === 'rope') {
    state.dragStart = snapPoint(p, e.altKey);
    state.dragEnd = state.dragStart;
  } else if (tool.kind === 'grab') {
    const hit = nearestParticle(yard, p.x, p.y, 46);
    state.grabTarget = hit ? hit.particle : null;
  } else {
    const result = applyTool(yard, tool, null, p);
    handleToolResult(result, p);
  }
});

canvas.addEventListener('pointermove', (e) => {
  const p = canvasPoint(e);
  state.mouse.x = p.x; state.mouse.y = p.y;
  if (state.dragStart) {
    state.dragEnd = snapPoint(p, e.altKey);
    const len = Math.hypot(state.dragEnd.x - state.dragStart.x, state.dragEnd.y - state.dragStart.y);
    state.dragValid = len >= 16 && len <= (state.tool.kind === 'rope' ? 500 : 420);
  }
  if (state.grabTarget) {
    const g = state.grabTarget;
    g.x = p.x; g.y = p.y; g.px = p.x; g.py = p.y;
  }
});

canvas.addEventListener('pointerup', (e) => {
  const p = canvasPoint(e);
  state.mouse.down = false;
  if (state.dragStart && state.dragEnd) {
    const result = applyTool(yard, state.tool, { start: state.dragStart, end: state.dragEnd }, p);
    handleToolResult(result, p);
  }
  state.dragStart = null; state.dragEnd = null; state.grabTarget = null;
});

function handleToolResult(result, p) {
  if (result === 'placed') { sounds.place(); effects.dust(p.x, p.y, 5); }
  else if (result === 'bomb') { sounds.place(); }
  else if (result === 'erased') { sounds.snap(); effects.dust(p.x, p.y, 8); }
  else if (result === 'too-far') { setMessage('Too long! Beams reach 420 px, ropes 500 px.'); }
  else if (result === 'no-anchor') { setMessage('Click a part to tie the balloon to it.'); }
  else if (result === 'no-bombs') { setMessage('Out of bombs! Reset the challenge for 3 more.'); }
  updateStats();
}

window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const tool = toolByKey(e.key);
  if (tool) { selectTool(tool.id); return; }
  if (e.code === 'Space') { e.preventDefault(); togglePause(); }
  else if (e.key === 'r' || e.key === 'R') { setMode(yard.mode); }
  else if (e.key === 'w' || e.key === 'W') { toggleWind(); }
  else if (e.key === 'm' || e.key === 'M') { sounds.enabled = !sounds.enabled; }
});

function updateStats() {
  const parts = yard.parts.filter((p) => !p.dead).length;
  const wind = state.windOn ? 'strong' : 'calm';
  statsEl.textContent = `Parts: ${parts}  •  Bombs: ${yard.bombsLeft}  •  Wind: ${wind}  •  ${yard.mode === 'sandbox' ? 'Sandbox' : yard.mode === 'bridge' ? 'Challenge: Bridge the Gap' : 'Challenge: Topple the Tower'}`;
}

// ---- simulation ---------------------------------------------------------
function balloonLift(p, dt) {
  if (!p.isBalloon) return;
  // Lift beats gravity for the balloon particle itself; the tether carries it.
  // Strong enough that two balloons visibly lift a wood plank.
  p.y -= 12000 * dt * dt;
  if (p.y < 26) { p.y = 26; p.py = p.y; }
}

function updateBombs(dt) {
  for (const part of [...yard.parts]) {
    if (part.kind !== 'bomb' || part.dead) continue;
    part.meta.fuse -= dt;
    if (part.meta.fuse <= 0) {
      const p = part.particles[0];
      physics.explode(p.x, p.y, part.meta.radius, part.meta.power);
      effects.explosion(p.x, p.y);
      sounds.boom();
      yard.destroyPart(part);
      updateStats();
    }
  }
}

function updateBalloons() {
  for (const part of [...yard.parts]) {
    if (part.kind !== 'balloon' || part.dead) continue;
    const p = part.particles[0];
    if (p.y <= 27 && part.sticks.length === 0) {
      // A free balloon that reached the sky pops and drifts away.
      effects.burst(p.x, p.y, 8, '#e8546b', 120, 4, 60);
      sounds.pop();
      yard.destroyPart(part);
    }
  }
}

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!state.paused) {
    acc += dt;
    while (acc >= STEP) {
      physics.step(STEP, balloonLift);
      updateBombs(STEP);
      updateBalloons();
      yard.checkGoal();
      acc -= STEP;
    }
    effects.update(dt);
  }
  renderer.render(state);
  updateStats();
}

// ---- boot ---------------------------------------------------------------
const params = new URLSearchParams(location.search);
const shot = Number.parseInt(params.get('shot') || '0', 10);
buildToolbar();
document.getElementById('intro').addEventListener('click', (e) => {
  e.currentTarget.style.display = 'none';
  sounds.unlock();
});
if (shot >= 1 && shot <= 4) {
  buildShotScene(yard, shot);
  document.getElementById('intro').style.display = 'none';
  setMessage(yard.message);
  for (const b of modeButtons) b.classList.toggle('active', b.dataset.mode === yard.mode);
} else {
  setMode('bridge');
}
updateStats();
requestAnimationFrame(frame);
