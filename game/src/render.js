// Emberfall — all canvas drawing: the world, the survivor, the wolves,
// the day/night light, and the wooden HUD. Rendering only reads the world.
import { VIEW, WORLD, PLAYER, WOLF, RECIPES, BUILDINGS, COLORS, WIN_DAYS } from './config.js';
import { hourOf, isNight, darkness, daylight } from './world.js';
import { lightRadius } from './player.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const ITEM_ICON = { wood: 'wood', stone: 'stone', berry: 'berry', fiber: 'fiber', rope: 'rope' };
const ITEM_NAME = { wood: '木材', stone: '石头', berry: '浆果', fiber: '纤维', rope: '绳索' };

// ---- HUD buttons: the same rects render draws and main.js clicks ----
export function hudButtons(world) {
  const buttons = [];
  const y = 648;
  const w = 102;
  const h = 56;
  const gap = 6;
  const defs = [
    { id: 'craft:axe', label: '石斧', key: '1', cost: RECIPES.axe, owned: world.crafted.axe },
    { id: 'craft:torch', label: '火把', key: '2', cost: RECIPES.torch, owned: world.crafted.torch },
    { id: 'craft:bandage', label: '绷带', key: '3', cost: RECIPES.bandage, owned: world.crafted.bandage },
    { id: 'craft:rope', label: '绳索', key: '4', cost: RECIPES.rope, owned: world.inventory.rope },
    { id: 'build:campfire', label: '篝火', key: '5', cost: BUILDINGS.campfire, owned: 0 },
    { id: 'build:wall', label: '木墙', key: '6', cost: BUILDINGS.wall, owned: 0 },
    { id: 'build:shelter', label: '庇护所', key: '7', cost: BUILDINGS.shelter, owned: 0 },
    { id: 'eat', label: '吃浆果', key: 'F', cost: {}, owned: world.inventory.berry },
    { id: 'useBandage', label: '用绷带', key: 'Q', cost: {}, owned: world.crafted.bandage },
  ];
  const total = defs.length * w + (defs.length - 1) * gap;
  let x = Math.round((VIEW.width - total) / 2);
  for (const d of defs) {
    buttons.push({ ...d, x, y, w, h });
    x += w + gap;
  }
  return buttons;
}

function canAfford(world, cost) {
  for (const key of Object.keys(cost)) {
    if (key === 'label' || key === 'desc') continue;
    if ((world.inventory[key] || 0) < cost[key]) return false;
  }
  return true;
}

const ITEM_SHORT = { wood: '木', stone: '石', berry: '浆', fiber: '纤', rope: '绳' };

function costLine(cost) {
  return Object.keys(cost)
    .filter((k) => k !== 'label' && k !== 'desc')
    .map((k) => `${cost[k]}${ITEM_SHORT[k]}`)
    .join(' ');
}

// ---- camera ----
export function cameraFor(world) {
  const p = world.player;
  const x = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
  return { x, y };
}

// ---- main draw entry ----
const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW.width;
lightCanvas.height = VIEW.height;

export function render(ctx, world, screen) {
  const cam = cameraFor(world);
  const t = world.elapsed;
  drawGround(ctx, world, cam, t);
  drawPonds(ctx, world, cam);
  drawDecor(ctx, world, cam);
  for (const r of world.resources) drawResource(ctx, world, r, cam, t);
  for (const b of world.buildings) drawBuilding(ctx, world, b, cam, t);
  for (const w of world.wolves) drawWolf(ctx, world, w, cam, t);
  drawPlayer(ctx, world, cam, t);
  drawFloaters(ctx, world, cam);
  drawLighting(ctx, world, cam, t);
  drawHud(ctx, world, screen);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (screen === SCREEN_WIN) drawEnd(ctx, world, true);
  if (screen === SCREEN_OVER) drawEnd(ctx, world, false);
}

function onScreen(cam, x, y, margin) {
  return x > cam.x - margin && x < cam.x + VIEW.width + margin && y > cam.y - margin && y < cam.y + VIEW.height + margin;
}

// ---- ground ----
function drawGround(ctx, world, cam, t) {
  const day = daylight(world);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  const top = mixColor('#6f9a52', '#23343d', 1 - day);
  const bot = mixColor('#557a3e', '#1a2830', 1 - day);
  g.addColorStop(0, top);
  g.addColorStop(1, bot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Mown patches: deterministic speckles from the seed so the ground is not flat.
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  for (let i = 0; i < 240; i += 1) {
    const x = ((i * 379) % WORLD.width) + ((i * 131) % 60);
    const y = ((i * 911) % WORLD.height) + ((i * 57) % 40);
    if (!onScreen(cam, x, y, 60)) continue;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,220,0.05)';
    ctx.beginPath();
    ctx.ellipse(x, y, 26 + (i % 5) * 6, 14 + (i % 3) * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // World edge: dark forest border so the player feels the bounds.
  ctx.strokeStyle = 'rgba(20, 30, 18, 0.9)';
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, WORLD.width - 26, WORLD.height - 26);
  ctx.restore();
  // Drifting cloud shadows in daylight.
  if (day > 0.4) {
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.fillStyle = `rgba(20, 30, 40, ${0.10 * day})`;
    for (const c of world.clouds) {
      if (!onScreen(cam, c.x, c.y, c.size)) continue;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.size, c.size * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawPonds(ctx, world, cam) {
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  for (const pond of world.ponds) {
    if (!onScreen(cam, pond.x, pond.y, 200)) continue;
    ctx.fillStyle = isNight(world) ? '#16303e' : '#4d8fb5';
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(pond.x - pond.rx * 0.25, pond.y - pond.ry * 0.25, pond.rx * 0.45, pond.ry * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDecor(ctx, world, cam) {
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  for (const d of world.decor) {
    if (!onScreen(cam, d.x, d.y, 30)) continue;
    const s = d.s;
    if (d.kind === 'flower') {
      const cols = ['#e8e36b', '#e87ab0', '#ffffff', '#c99df5'];
      ctx.fillStyle = cols[d.hue];
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(d.x + Math.cos(a) * 4 * s, d.y + Math.sin(a) * 4 * s, 2.6 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e8a13c';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2.4 * s, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'tuft') {
      ctx.strokeStyle = '#4c7038';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = -1; i <= 1; i += 1) {
        ctx.moveTo(d.x + i * 4 * s, d.y);
        ctx.lineTo(d.x + i * 6 * s, d.y - 9 * s);
      }
      ctx.stroke();
    } else if (d.kind === 'pebble') {
      ctx.fillStyle = '#8b8d84';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, 5 * s, 3.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#c96a3b';
      ctx.beginPath();
      ctx.arc(d.x, d.y - 3 * s, 5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2e8d5';
      ctx.fillRect(d.x - 1.5 * s, d.y - 3 * s, 3 * s, 6 * s);
    }
  }
  ctx.restore();
}

// ---- resources ----
function drawResource(ctx, world, r, cam, t) {
  if (!onScreen(cam, r.x, r.y, 80)) return;
  const x = r.x - cam.x;
  const y = r.y - cam.y;
  const sway = Math.sin(t * 0.9 + r.sway) * 0.03;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  if (r.kind === 'tree') {
    ctx.fillStyle = '#5d3d24';
    ctx.fillRect(-5, -6, 10, 26);
    const greens = ['#3f7a34', '#4d8a3c', '#356b2c'];
    const g = greens[r.variant];
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -34, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(g, 18);
    ctx.beginPath();
    ctx.arc(-13, -18, 17, 0, Math.PI * 2);
    ctx.arc(13, -18, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(g, -14);
    ctx.beginPath();
    ctx.arc(0, -46, 15, 0, Math.PI * 2);
    ctx.fill();
  } else if (r.kind === 'rock') {
    ctx.fillStyle = '#8d8f88';
    ctx.beginPath();
    ctx.moveTo(-20, 10);
    ctx.lineTo(-14, -14);
    ctx.lineTo(4, -20);
    ctx.lineTo(20, -6);
    ctx.lineTo(16, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9aba2';
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.lineTo(4, -20);
    ctx.lineTo(12, -8);
    ctx.lineTo(-6, -4);
    ctx.closePath();
    ctx.fill();
  } else if (r.kind === 'bush') {
    ctx.fillStyle = '#2f6b2a';
    ctx.beginPath();
    ctx.arc(-10, 0, 13, 0, Math.PI * 2);
    ctx.arc(10, 0, 13, 0, Math.PI * 2);
    ctx.arc(0, -10, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d84a6b';
    const spots = [[-12, -4], [6, -12], [12, 2], [-2, 4], [0, -14]];
    for (const [bx, by] of spots) {
      ctx.beginPath();
      ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#7ba24f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = -2; i <= 2; i += 1) {
      ctx.moveTo(i * 5, 8);
      ctx.quadraticCurveTo(i * 7, -8, i * 9, -14 - Math.abs(i));
    }
    ctx.stroke();
  }
  ctx.restore();
  // Remaining hits: small pips above a worked resource.
  if (r.hits < r.maxHits) {
    ctx.fillStyle = 'rgba(20,16,10,0.7)';
    ctx.fillRect(x - 16, y - 66, 32, 6);
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(x - 15, y - 65, 30 * (r.hits / r.maxHits), 4);
  }
}

// ---- buildings ----
function drawBuilding(ctx, world, b, cam, t) {
  if (!onScreen(cam, b.x, b.y, 140)) return;
  const x = b.x - cam.x;
  const y = b.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  if (b.kind === 'campfire') {
    ctx.fillStyle = '#7d7f78';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 20, Math.sin(a) * 12, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5d3d24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.lineTo(14, -6);
    ctx.moveTo(14, 8);
    ctx.lineTo(-14, -6);
    ctx.stroke();
    const flick = Math.sin(t * 9 + b.x) * 3 + Math.sin(t * 13) * 2;
    ctx.fillStyle = '#e86a1e';
    ctx.beginPath();
    ctx.moveTo(0, -30 - flick);
    ctx.quadraticCurveTo(13, -8, 6, 6);
    ctx.quadraticCurveTo(0, 10, -6, 6);
    ctx.quadraticCurveTo(-13, -8, 0, -30 - flick);
    ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(0, -18 - flick * 0.6);
    ctx.quadraticCurveTo(8, -4, 3, 5);
    ctx.quadraticCurveTo(0, 8, -3, 5);
    ctx.quadraticCurveTo(-8, -4, 0, -18 - flick * 0.6);
    ctx.fill();
  } else if (b.kind === 'wall') {
    ctx.fillStyle = '#8a6a3f';
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillRect(i * 11 - 5, -26, 10, 52);
    }
    ctx.fillStyle = '#6d4f2c';
    ctx.fillRect(-30, -8, 60, 7);
    ctx.fillRect(-30, 10, 60, 7);
  } else {
    // Shelter: A-frame hut with a thatch roof and a dark doorway.
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath();
    ctx.moveTo(-52, 14);
    ctx.lineTo(0, -52);
    ctx.lineTo(52, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a07c46';
    ctx.beginPath();
    ctx.moveTo(-52, 14);
    ctx.lineTo(0, -52);
    ctx.lineTo(12, -34);
    ctx.lineTo(-40, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9a35c';
    ctx.beginPath();
    ctx.moveTo(-46, 8);
    ctx.lineTo(0, -44);
    ctx.lineTo(46, 8);
    ctx.lineTo(40, 14);
    ctx.lineTo(0, -34);
    ctx.lineTo(-40, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#241a10';
    ctx.beginPath();
    ctx.moveTo(-13, 14);
    ctx.lineTo(0, -16);
    ctx.lineTo(13, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d3d24';
    ctx.fillRect(-56, 12, 112, 8);
  }
  ctx.restore();
}

// ---- wolves ----
function drawWolf(ctx, world, w, cam, t) {
  if (!onScreen(cam, w.x, w.y, 80)) return;
  const x = w.x - cam.x;
  const y = w.y - cam.y;
  const bob = Math.sin(w.phase) * 2;
  const dir = w.x < world.player.x ? 1 : -1;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(dir, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail, body, head, ears, legs.
  ctx.fillStyle = '#5c5f66';
  ctx.beginPath();
  ctx.moveTo(-20, -2);
  ctx.quadraticCurveTo(-32, -8, -30, 4);
  ctx.quadraticCurveTo(-24, 6, -18, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6e7278';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6e7278';
  ctx.beginPath();
  ctx.arc(18, -8, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5c5f66';
  ctx.beginPath();
  ctx.moveTo(12, -15);
  ctx.lineTo(15, -24);
  ctx.lineTo(20, -15);
  ctx.closePath();
  ctx.moveTo(22, -16);
  ctx.lineTo(26, -24);
  ctx.lineTo(29, -14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a4d52';
  ctx.fillRect(-14, 8, 5, 8);
  ctx.fillRect(-2, 8, 5, 8);
  ctx.fillRect(10, 8, 5, 8);
  // Snout + glowing eyes.
  ctx.fillStyle = '#4a4d52';
  ctx.beginPath();
  ctx.ellipse(27, -5, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isNight(world) ? '#ff5a3c' : '#2b1d12';
  ctx.beginPath();
  ctx.arc(20, -10, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (w.health < WOLF.health) {
    ctx.fillStyle = 'rgba(20,16,10,0.7)';
    ctx.fillRect(x - 18, y - 38, 36, 5);
    ctx.fillStyle = '#d84a3a';
    ctx.fillRect(x - 17, y - 37, 34 * (w.health / WOLF.health), 3);
  }
  // Warning marker when a wolf is close.
  const d = Math.hypot(w.x - world.player.x, w.y - world.player.y);
  if (d < 320) {
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('! 灰狼', x, y - 46);
  }
}

// ---- the survivor ----
function drawPlayer(ctx, world, cam, t) {
  const p = world.player;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const legSwing = p.moving ? Math.sin(p.walkPhase) * 5 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(-8 + legSwing * 0.4, 2, 6, 12);
  ctx.fillRect(2 - legSwing * 0.4, 2, 6, 12);
  // Body: green jacket + backpack.
  ctx.fillStyle = '#4d7a3c';
  roundRect(ctx, -12, -14, 24, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8a6a3f';
  ctx.fillRect(-16, -12, 6, 14);
  // Head + hair.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -22, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d3d24';
  ctx.beginPath();
  ctx.arc(0, -24, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath();
  ctx.arc(3 * p.facing, -22, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Axe swing arc.
  if (p.swing > 0) {
    const a = (1 - p.swing / 0.3) * Math.PI * 0.9 - 0.4;
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -10, 34, a * p.facing, a * p.facing + 0.9 * p.facing);
    ctx.stroke();
  }
  // Torch in hand at night.
  if (world.crafted.torch > 0) {
    ctx.strokeStyle = '#5d3d24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(12 * p.facing, -6);
    ctx.lineTo(18 * p.facing, -20);
    ctx.stroke();
    ctx.fillStyle = '#ffb13c';
    ctx.beginPath();
    ctx.arc(18 * p.facing, -24, 4 + Math.sin(t * 11) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---- floating pickup text ----
function drawFloaters(ctx, world, cam) {
  ctx.save();
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.restore();
}

// ---- day/night lighting: darkness with holes cut for fire and torch ----
function drawLighting(ctx, world, cam, t) {
  const dark = darkness(world);
  if (dark <= 0.02) return;
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, VIEW.width, VIEW.height);
  lc.globalCompositeOperation = 'source-over';
  const night = isNight(world);
  lc.fillStyle = night ? `rgba(8, 14, 34, ${dark})` : `rgba(64, 48, 32, ${dark})`;
  lc.fillRect(0, 0, VIEW.width, VIEW.height);
  lc.globalCompositeOperation = 'destination-out';
  function hole(wx, wy, radius, strength) {
    const x = wx - cam.x;
    const y = wy - cam.y;
    const g = lc.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.55})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(x, y, radius, 0, Math.PI * 2);
    lc.fill();
  }
  // The survivor always carries a little light.
  hole(world.player.x, world.player.y, lightRadius(world), 0.9);
  for (const b of world.buildings) {
    if (b.kind === 'campfire') hole(b.x, b.y, 250 + Math.sin(t * 7) * 12, 0.95);
    if (b.kind === 'shelter') hole(b.x, b.y, 110, 0.5);
  }
  ctx.drawImage(lightCanvas, 0, 0);
  // Night fog: slow pale drifts, stronger before dawn.
  const fog = night ? 0.10 + Math.sin(t * 0.05) * 0.03 : 0;
  if (fog > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(180, 200, 220, ${fog})`;
    for (let i = 0; i < 5; i += 1) {
      const fx = ((i * 397 + t * 9) % (VIEW.width + 400)) - 200;
      const fy = 120 + i * 110 + Math.sin(t * 0.2 + i) * 18;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 260, 44, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Fireflies at night.
  if (night) {
    ctx.save();
    for (let i = 0; i < 14; i += 1) {
      const fx = ((i * 173 + 60) % VIEW.width + Math.sin(t * 0.7 + i * 2.4) * 24 + VIEW.width) % VIEW.width;
      const fy = ((i * 269 + 90) % 420) + 120 + Math.cos(t * 0.5 + i) * 16;
      const a = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.3 + i * 1.7));
      ctx.fillStyle = `rgba(220, 255, 130, ${a})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ---- HUD ----
function drawHud(ctx, world, screen) {
  const p = world.player;
  const h = hourOf(world);
  const night = isNight(world);
  // Top-left status panel.
  panel(ctx, 14, 12, 316, 96);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`第 ${world.day} 天`, 28, 40);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = night ? '#9db8e8' : '#ffd34d';
  const clock = night ? '🌙 夜晚' : h < 12 ? '☀️ 上午' : h < 17 ? '☀️ 下午' : '🌇 黄昏';
  ctx.fillText(`${clock} ${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`, 96, 40);
  // Day progress bar.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, 28, 50, 288, 8, 4);
  ctx.fill();
  const dayFrac = world.time;
  const grad = ctx.createLinearGradient(28, 0, 316, 0);
  grad.addColorStop(0, '#3a6ea8');
  grad.addColorStop(0.33, '#ffd34d');
  grad.addColorStop(0.66, '#e8863c');
  grad.addColorStop(1, '#1c2f55');
  ctx.fillStyle = grad;
  roundRect(ctx, 28, 50, 288 * dayFrac, 8, 4);
  ctx.fill();
  bar(ctx, 28, 66, 288, 13, p.health / PLAYER.maxHealth, COLORS.health, `生命 ${Math.round(p.health)}`);
  bar(ctx, 28, 86, 288, 11, p.hunger / PLAYER.maxHunger, COLORS.hunger, `饱食 ${Math.round(p.hunger)}`);
  // Objective, top-right.
  const hasShelter = world.buildings.some((b) => b.kind === 'shelter');
  const hasFire = world.buildings.some((b) => b.kind === 'campfire');
  const obj = world.won
    ? '✅ 营地建成了！'
    : hasShelter && hasFire
      ? '✅ 营地建成了！'
      : `目标：建庇护所 ${hasShelter ? '✅' : '⬜'} + 篝火 ${hasFire ? '✅' : '⬜'}，或活过 ${WIN_DAYS} 天`;
  panel(ctx, VIEW.width - 396, 12, 382, 34);
  ctx.fillStyle = COLORS.text;
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(obj, VIEW.width - 382, 34);
  // Inventory chips, left side.
  const inv = [
    ['wood', world.inventory.wood],
    ['stone', world.inventory.stone],
    ['berry', world.inventory.berry],
    ['fiber', world.inventory.fiber],
    ['rope', world.inventory.rope],
  ];
  let iy = 122;
  for (const [key, count] of inv) {
    panel(ctx, 14, iy, 148, 34);
    drawItemIcon(ctx, ITEM_ICON[key], 32, iy + 17, 11);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${ITEM_NAME[key]} × ${count}`, 50, iy + 22);
    iy += 40;
  }
  // Crafted gear row.
  panel(ctx, 14, iy, 148, 34);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px sans-serif';
  ctx.fillText(`石斧 ${world.crafted.axe > 0 ? '✅' : '—'}  火把 ${world.crafted.torch > 0 ? '✅' : '—'}`, 26, iy + 22);
  iy += 40;
  panel(ctx, 14, iy, 148, 34);
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`绷带 × ${world.crafted.bandage}`, 26, iy + 22);
  // Craft / build buttons along the bottom.
  for (const b of hudButtons(world)) {
    const afford = b.id === 'eat' ? world.inventory.berry > 0 : b.id === 'useBandage' ? world.crafted.bandage > 0 : canAfford(world, b.cost);
    const owned = b.owned > 0 && (b.id.startsWith('craft:') || b.id === 'craft:rope');
    ctx.fillStyle = afford ? 'rgba(52, 44, 30, 0.92)' : 'rgba(30, 26, 20, 0.75)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = owned ? '#7ec96a' : afford ? COLORS.panelEdge : 'rgba(201,163,92,0.4)';
    ctx.lineWidth = owned ? 2.5 : 1.5;
    ctx.stroke();
    ctx.fillStyle = afford ? COLORS.text : '#8a7a5e';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${b.label}${owned ? ' ✓' : ''}`, b.x + b.w / 2, b.y + 22);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = afford ? COLORS.textDim : '#6d5f45';
    const sub = b.id === 'eat' || b.id === 'useBandage' ? `[${b.key}]` : costLine(b.cost) ? `${costLine(b.cost)} [${b.key}]` : `[${b.key}]`;
    ctx.fillText(sub, b.x + b.w / 2, b.y + 42);
  }
  // Hint line above the buttons.
  ctx.fillStyle = 'rgba(242, 232, 213, 0.85)';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD 移动 · 点击树木/石头/浆果采集 · E 采集 · 空格攻击 · 点击下方按钮合成与建造', VIEW.width / 2, 634);
  // Toasts, top-right under the objective.
  let ty = 56;
  for (const toast of world.toasts) {
    ctx.globalAlpha = Math.min(1, toast.life);
    panel(ctx, VIEW.width - 396, ty, 382, 30);
    ctx.fillStyle = COLORS.accent;
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(toast.text, VIEW.width - 382, ty + 20);
    ctx.globalAlpha = 1;
    ty += 36;
  }
  // Transient centre message.
  if (world.messageLife > 0 && world.message) {
    ctx.globalAlpha = Math.min(1, world.messageLife);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, VIEW.width / 2, 150);
    ctx.globalAlpha = 1;
  }
  // Low health warning.
  if (p.health < 30 && !world.over && !world.won && screen === SCREEN_PLAY) {
    ctx.fillStyle = `rgba(216, 74, 58, ${0.5 + 0.4 * Math.sin(world.elapsed * 6)})`;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ 生命危急！吃浆果或用绷带', VIEW.width / 2, 190);
  }
}

function drawItemIcon(ctx, kind, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'wood') {
    ctx.fillStyle = '#8a6a3f';
    ctx.fillRect(-r, -r * 0.5, r * 2, r);
    ctx.fillStyle = '#c9a35c';
    ctx.beginPath();
    ctx.arc(r, 0, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'stone') {
    ctx.fillStyle = '#9a9c94';
    ctx.beginPath();
    ctx.moveTo(-r, r * 0.6);
    ctx.lineTo(-r * 0.5, -r);
    ctx.lineTo(r * 0.8, -r * 0.5);
    ctx.lineTo(r, r * 0.6);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'berry') {
    ctx.fillStyle = '#d84a6b';
    ctx.beginPath();
    ctx.arc(-r * 0.4, 0, r * 0.55, 0, Math.PI * 2);
    ctx.arc(r * 0.5, -r * 0.2, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'fiber') {
    ctx.strokeStyle = '#c9d67a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = -1; i <= 1; i += 1) {
      ctx.moveTo(i * r * 0.5, r);
      ctx.lineTo(i * r * 0.7, -r);
    }
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#c9a35c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, 0, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10, 14, 10, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 330, 120, 660, 420, 14);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('EMBERFALL', VIEW.width / 2, 205);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('灰 烬 荒 野', VIEW.width / 2, 248);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('一个人在荒野醒来。采集、合成、建造，在灰狼出没的黑夜里活下去。', VIEW.width / 2, 288);
  ctx.fillStyle = COLORS.text;
  ctx.font = '15px sans-serif';
  const lines = [
    'WASD / 方向键 — 移动　　鼠标点击 — 采集 / 攻击',
    'E — 采集最近的资源　　空格 — 挥斧攻击　　F — 吃浆果　　Q — 用绷带',
    '1-4 合成：石斧 / 火把 / 绷带 / 绳索　　5-7 建造：篝火 / 木墙 / 庇护所',
    '目标：建好庇护所 + 篝火，或活过 3 天。饥饿会掉血，夜里有灰狼。',
  ];
  let y = 330;
  for (const line of lines) {
    ctx.fillText(line, VIEW.width / 2, y);
    y += 28;
  }
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('— 点击或按任意键开始 —', VIEW.width / 2, 490);
}

function drawEnd(ctx, world, won) {
  ctx.fillStyle = 'rgba(10, 14, 10, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 300, 210, 600, 250, 14);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7ec96a' : '#ff7a6b';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(won ? '你活下来了！' : '你倒在了荒野里…', VIEW.width / 2, 285);
  ctx.fillStyle = COLORS.text;
  ctx.font = '17px sans-serif';
  ctx.fillText(won ? world.winReason : `坚持到了第 ${world.day} 天`, VIEW.width / 2, 330);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '15px sans-serif';
  ctx.fillText(`木材 ${world.inventory.wood} · 石头 ${world.inventory.stone} · 浆果 ${world.inventory.berry} · 纤维 ${world.inventory.fiber} · 绳索 ${world.inventory.rope}`, VIEW.width / 2, 365);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('按 R 重新开始', VIEW.width / 2, 415);
}

// ---- small helpers ----
function panel(ctx, x, y, w, h, radius) {
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, radius || 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 163, 92, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(h, w * Math.max(0, Math.min(1, frac))), h, h / 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${h - 3}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + h - 3);
}

function mixColor(a, b, f) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * f));
  return `rgb(${out[0]}, ${out[1]}, ${out[2]})`;
}

function shade(hex, amount) {
  const n = [1, 3, 5].map((i) => Math.max(0, Math.min(255, parseInt(hex.slice(i, i + 2), 16) + amount)));
  return `rgb(${n[0]}, ${n[1]}, ${n[2]})`;
}
