// Emberfall — deterministic screenshot scenes behind ?shot=start|gather|night|build.
// Each scene plays the real rules forward from a fresh world: the frames are what a short
// game really looks like, and the same seed always gives the same frame.
import { WORLD, PLAYER } from './config.js';
import { createWorld, resetWorld, stepWorld, movePlayer, harvestNearest, craft, build, isNight } from './world.js';
import { SCREEN_PLAY } from './render.js';

const STEP = 1 / 60;

/** Nearest resource of one kind to the player. */
function nearestOfKind(world, kind) {
  let best = null;
  let bestD = Infinity;
  for (const r of world.resources) {
    if (r.kind !== kind) continue;
    const d = Math.hypot(r.x - world.player.x, r.y - world.player.y);
    if (d < bestD) {
      best = r;
      bestD = d;
    }
  }
  return best;
}

/** Walk the player next to a resource and harvest it until it is gone. */
function harvestOne(world, kind) {
  const r = nearestOfKind(world, kind);
  if (!r) return;
  world.player.x = r.x + 60;
  world.player.y = r.y + 40;
  let guard = 0;
  while (world.resources.includes(r) && guard < 10) {
    harvestNearest(world);
    guard += 1;
  }
}

/** Step the clock forward by `seconds` without moving the player. */
function idle(world, seconds) {
  for (let i = 0; i < Math.round(seconds / STEP); i += 1) stepWorld(world, STEP);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names fall back to start.
 */
export function stageShot(name, world) {
  resetWorld(world);
  const p = world.player;
  if (name === 'gather') {
    harvestOne(world, 'tree');
    harvestOne(world, 'tree');
    harvestOne(world, 'rock');
    harvestOne(world, 'rock');
    harvestOne(world, 'bush');
    harvestOne(world, 'grass');
    harvestOne(world, 'bush');
    craft(world, 'axe');
    // Leave the survivor mid-harvest beside a berry bush, basket already filling up.
    const bush = nearestOfKind(world, 'bush');
    if (bush) {
      p.x = bush.x + 60;
      p.y = bush.y + 40;
      p.facing = -1;
      harvestNearest(world);
    }
    idle(world, 0.5);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    world.time = 23 / 24; // 23:00, deep night
    world.inventory.wood = 12;
    world.inventory.stone = 8;
    world.inventory.fiber = 6;
    world.inventory.berry = 5;
    craft(world, 'torch');
    craft(world, 'axe');
    build(world, 'campfire');
    build(world, 'wall');
    // Spread the camp out so the fire is not hidden behind the wall.
    const fire = world.buildings.find((b) => b.kind === 'campfire');
    const wall = world.buildings.find((b) => b.kind === 'wall');
    if (fire) { fire.x = p.x + 120; fire.y = p.y - 60; }
    if (wall) { wall.x = p.x - 150; wall.y = p.y + 50; }
    // Three wolves closing in through the dark, held back by the firelight.
    const angles = [0.4, 2.4, 4.4];
    for (let i = 0; i < 3; i += 1) {
      const a = angles[i];
      const d = 300 + i * 40;
      world.wolves.push({
        x: p.x + Math.cos(a) * d,
        y: p.y + Math.sin(a) * d,
        health: 45,
        attackTimer: 0,
        phase: i * 2,
        growl: 0,
      });
    }
    p.facing = 1;
    idle(world, 1.2);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'build') {
    world.time = 10 / 24; // 10:00, bright morning
    world.inventory.wood = 24;
    world.inventory.stone = 14;
    world.inventory.fiber = 9;
    world.inventory.berry = 6;
    world.inventory.rope = 2;
    craft(world, 'axe');
    craft(world, 'torch');
    build(world, 'campfire');
    build(world, 'wall');
    build(world, 'wall');
    build(world, 'shelter');
    // Stand back and look at the finished camp: spread the buildings out.
    p.x = WORLD.width / 2 + 40;
    p.y = WORLD.height / 2 + 150;
    p.facing = -1;
    const byKind = {};
    for (const b of world.buildings) {
      (byKind[b.kind] = byKind[b.kind] || []).push(b);
    }
    if (byKind.campfire) { byKind.campfire[0].x = p.x - 130; byKind.campfire[0].y = p.y - 110; }
    if (byKind.shelter) { byKind.shelter[0].x = p.x + 60; byKind.shelter[0].y = p.y - 170; }
    if (byKind.wall) {
      if (byKind.wall[0]) { byKind.wall[0].x = p.x - 210; byKind.wall[0].y = p.y + 30; }
      if (byKind.wall[1]) { byKind.wall[1].x = p.x + 170; byKind.wall[1].y = p.y + 40; }
    }
    idle(world, 0.5);
    return { screen: SCREEN_PLAY };
  }
  // start: a quiet morning, five seconds into day one.
  idle(world, 5);
  return { screen: SCREEN_PLAY };
}

/** A fresh world for a shot, seeded from the URL. */
export function worldForShot(seed) {
  return createWorld(seed);
}

export { isNight, PLAYER };
