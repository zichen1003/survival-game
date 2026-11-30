// Emberfall — the survivor: the player entity and its derived stats.
// The world owns the simulation; this module owns what a player *is*.
import { PLAYER } from './config.js';

/** The player entity a fresh world starts with. */
export function createPlayer(x, y) {
  return {
    x,
    y,
    facing: 1,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    attackTimer: 0,
    swing: 0,
    moving: false,
    walkPhase: 0,
  };
}

/** How far the player can see in the dark: a torch doubles the glow. */
export function lightRadius(world) {
  return world.crafted.torch > 0 ? 260 : 130;
}

/** Damage of one swing: a stone axe hits much harder than bare hands. */
export function attackDamage(world) {
  return world.crafted.axe > 0 ? PLAYER.attackDamageAxe : PLAYER.attackDamage;
}

/** How fast the player harvests: an axe doubles each hit. */
export function harvestPower(world) {
  return world.crafted.axe > 0 ? 2 : 1;
}

/** Advance the walk-cycle phase while moving (drives the leg animation). */
export function tickWalk(player, dt) {
  if (player.moving) player.walkPhase += dt * 11;
}

/** One-line status for the screen-reader live region. */
export function statusText(world) {
  const p = world.player;
  return `第 ${world.day} 天，生命 ${Math.round(p.health)}，饱食 ${Math.round(p.hunger)}，木材 ${world.inventory.wood}，石头 ${world.inventory.stone}，浆果 ${world.inventory.berry}`;
}
