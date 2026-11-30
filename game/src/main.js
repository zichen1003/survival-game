// Emberfall — entry point: game loop, input wiring, HUD clicks, shot mode.
// Opens game/index.html in a desktop browser and plays offline, no network requests.
import { VIEW } from './config.js';
import { createWorld, resetWorld, stepWorld, movePlayer, harvestNearest, attackNearest, eatBerry, useBandage, craft, build, hourOf } from './world.js';
import { createInput, moveDirection, consumePresses, consumeClick } from './input.js';
import { render, hudButtons, cameraFor, SCREEN_TITLE, SCREEN_PLAY, SCREEN_WIN, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';
import { tickWalk, statusText } from './player.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : (Math.random() * 1000000000) | 0;

const world = createWorld(seed);
const input = createInput(canvas);
let screen = SCREEN_TITLE;

// Shot mode: stage a deterministic scene and freeze the simulation so the frame is stable.
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
}

let last = performance.now();
let statusTimer = 0;

function startGame() {
  if (screen === SCREEN_TITLE) screen = SCREEN_PLAY;
}

function restart() {
  const fresh = createWorld((Math.random() * 1000000000) | 0);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
  screen = SCREEN_PLAY;
}

function handlePresses(pressed) {
  if (pressed.size === 0) return;
  if (screen === SCREEN_TITLE) {
    startGame();
    return;
  }
  if (pressed.has('r')) {
    if (screen === SCREEN_WIN || screen === SCREEN_OVER) restart();
    return;
  }
  if (screen !== SCREEN_PLAY) return;
  if (pressed.has('e')) harvestNearest(world);
  if (pressed.has(' ')) attackNearest(world);
  if (pressed.has('f')) eatBerry(world);
  if (pressed.has('q')) useBandage(world);
  if (pressed.has('1')) craft(world, 'axe');
  if (pressed.has('2')) craft(world, 'torch');
  if (pressed.has('3')) craft(world, 'bandage');
  if (pressed.has('4')) craft(world, 'rope');
  if (pressed.has('5')) build(world, 'campfire');
  if (pressed.has('6')) build(world, 'wall');
  if (pressed.has('7')) build(world, 'shelter');
}

/** Turn a canvas-pixel click into a world action or a HUD button press. */
function handleClick(click) {
  if (!click) return;
  // Scale CSS pixels to the canvas's internal 1280x720 space.
  const rect = canvas.getBoundingClientRect();
  const cx = (click.x / rect.width) * VIEW.width;
  const cy = (click.y / rect.height) * VIEW.height;
  if (screen === SCREEN_TITLE) {
    startGame();
    return;
  }
  if (screen !== SCREEN_PLAY) return;
  // HUD buttons first.
  for (const b of hudButtons(world)) {
    if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) {
      if (b.id === 'eat') eatBerry(world);
      else if (b.id === 'useBandage') useBandage(world);
      else if (b.id.startsWith('craft:')) craft(world, b.id.slice(6));
      else if (b.id.startsWith('build:')) build(world, b.id.slice(6));
      return;
    }
  }
  // World click: attack a nearby wolf, else harvest a nearby resource.
  const cam = cameraFor(world);
  const wx = cx + cam.x;
  const wy = cy + cam.y;
  const p = world.player;
  let wolf = null;
  let wolfD = Infinity;
  for (const w of world.wolves) {
    const d = Math.hypot(w.x - wx, w.y - wy);
    if (d < 50 && d < wolfD) {
      wolf = w;
      wolfD = d;
    }
  }
  if (wolf && Math.hypot(wolf.x - p.x, wolf.y - p.y) < 200) {
    attackNearest(world);
    return;
  }
  let resource = null;
  let resD = Infinity;
  for (const r of world.resources) {
    const d = Math.hypot(r.x - wx, r.y - wy);
    if (d < r.radius + 26 && d < resD) {
      resource = r;
      resD = d;
    }
  }
  if (resource) {
    const d = Math.hypot(resource.x - p.x, resource.y - p.y);
    if (d < 220) {
      // Face the resource, then harvest.
      p.facing = resource.x >= p.x ? 1 : -1;
      harvestNearest(world);
    } else {
      world.message = '太远了，走近一点再采集';
      world.messageLife = 1.6;
    }
  }
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  const pressed = consumePresses(input);
  handlePresses(pressed);
  handleClick(consumeClick(input));
  if (screen === SCREEN_PLAY && !shotName) {
    const { dx, dy } = moveDirection(input);
    movePlayer(world, dx, dy, dt);
    tickWalk(world.player, dt);
    const event = stepWorld(world, dt);
    if (event === 1) screen = SCREEN_WIN;
    if (event === 2) screen = SCREEN_OVER;
  }
  render(ctx, world, screen);
  statusTimer += dt;
  if (statusTimer > 1) {
    statusTimer = 0;
    statusEl.textContent = statusText(world);
  }
  requestAnimationFrame(frame);
}

// A handle for automated checks (Playwright): read-only state, no secrets.
window.__emberfall = { world, get screen() { return screen; } };

requestAnimationFrame(frame);
