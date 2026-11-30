// Emberfall — the world: terrain, resources, beasts, buildings, clock and rules.
// The world owns all mutable simulation state; rendering only reads it.
import { WORLD, DAY_LENGTH, DAY_START_HOUR, NIGHT_START, NIGHT_END, PLAYER, WOLF, RESOURCE, RECIPES, BUILDINGS, WIN_DAYS } from './config.js';
import { makeRng, range, pick } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_GRASS = 'grass';

export const EVENT_NONE = 0;
export const EVENT_WIN = 1;
export const EVENT_OVER = 2;

const ITEM_LABEL = { wood: '木材', stone: '石头', berry: '浆果', fiber: '纤维', rope: '绳索' };

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A fresh, empty world for the given seed. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    time: DAY_START_HOUR / 24, // fraction of the day, 0..1
    day: 1,
    elapsed: 0,
    player: {
      x: WORLD.width / 2,
      y: WORLD.height / 2,
      facing: 1,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      attackTimer: 0,
      swing: 0,
      moving: false,
    },
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, rope: 0 },
    crafted: { axe: 0, torch: 0, bandage: 0 },
    buildings: [], // { kind, x, y, hp }
    resources: [],
    wolves: [],
    floaters: [], // { x, y, text, life, color }
    toasts: [], // { text, life }
    trees: [],
    decor: [], // flowers, tufts, pebbles — pure scenery
    ponds: [],
    clouds: [],
    won: false,
    over: false,
    winReason: '',
    nightSpawned: 0,
    message: '',
    messageLife: 0,
  };
  scatterWorld(world, rng);
  return world;
}

/** Fill the world with trees, rocks, bushes, grass, ponds and decoration. */
function scatterWorld(world, rng) {
  const margin = 90;
  const spots = [];
  function farFromOthers(x, y, min) {
    for (const s of spots) if (dist(x, y, s.x, s.y) < min) return false;
    return true;
  }
  function place(kind, count, minGap) {
    for (let i = 0; i < count; i += 1) {
      let x = 0;
      let y = 0;
      let tries = 0;
      do {
        x = range(rng, margin, WORLD.width - margin);
        y = range(rng, margin, WORLD.height - margin);
        tries += 1;
      } while (tries < 40 && (!farFromOthers(x, y, minGap) || dist(x, y, WORLD.width / 2, WORLD.height / 2) < 150));
      spots.push({ x, y });
      const base = RESOURCE[kind];
      world.resources.push({
        kind,
        x,
        y,
        hits: base.hits,
        maxHits: base.hits,
        radius: base.radius,
        sway: rng() * Math.PI * 2,
        variant: Math.floor(rng() * 3),
      });
    }
  }
  place(KIND_TREE, 46, 110);
  place(KIND_ROCK, 26, 120);
  place(KIND_BUSH, 24, 110);
  place(KIND_GRASS, 34, 70);
  for (let i = 0; i < 3; i += 1) {
    world.ponds.push({ x: range(rng, 300, WORLD.width - 300), y: range(rng, 300, WORLD.height - 300), rx: range(rng, 90, 150), ry: range(rng, 55, 85) });
  }
  for (let i = 0; i < 130; i += 1) {
    world.decor.push({
      kind: pick(rng, ['flower', 'tuft', 'pebble', 'mushroom']),
      x: range(rng, 40, WORLD.width - 40),
      y: range(rng, 40, WORLD.height - 40),
      s: range(rng, 0.7, 1.3),
      hue: Math.floor(rng() * 4),
    });
  }
  for (let i = 0; i < 6; i += 1) {
    world.clouds.push({ x: rng() * WORLD.width, y: range(rng, 60, 500), speed: range(rng, 4, 10), size: range(rng, 120, 220) });
  }
}

/** Current hour of the day, 0..24. */
export function hourOf(world) {
  return world.time * 24;
}

export function isNight(world) {
  const h = hourOf(world);
  return h >= NIGHT_START || h < NIGHT_END;
}

/** 0 = noon brightness, 1 = deep night darkness. */
export function darkness(world) {
  const h = hourOf(world);
  if (h >= 10 && h < 16) return 0;
  if (h >= 16 && h < NIGHT_START) return (h - 16) / 4 * 0.55; // dusk
  if (h >= NIGHT_START) return 0.55 + Math.min(1, (h - NIGHT_START) / 2) * 0.4; // deepening night
  if (h < NIGHT_END) return 0.95 - (h / NIGHT_END) * 0.4; // night easing to dawn
  if (h < 10) return 0.55 - ((h - NIGHT_END) / 4) * 0.55; // dawn
  return 0;
}

/** Daylight warmth: 1 at noon, 0 at midnight — drives the ground tint. */
export function daylight(world) {
  return 1 - darkness(world);
}

function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, life: 1.2, color: color || '#ffe9a8' });
}

export function toast(world, text) {
  world.toasts.push({ text, life: 3.2 });
  if (world.toasts.length > 3) world.toasts.shift();
}

export function setMessage(world, text, life) {
  world.message = text;
  world.messageLife = life || 2.5;
}

/** Move the player by a direction vector (-1..1 each axis), clamped to the world. */
export function movePlayer(world, dx, dy, dt) {
  const p = world.player;
  if (world.over || world.won) return;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    p.moving = false;
    return;
  }
  p.moving = true;
  const nx = dx / len;
  const ny = dy / len;
  if (Math.abs(nx) > 0.2) p.facing = nx > 0 ? 1 : -1;
  let x = p.x + nx * PLAYER.speed * dt;
  let y = p.y + ny * PLAYER.speed * dt;
  x = Math.max(30, Math.min(WORLD.width - 30, x));
  y = Math.max(30, Math.min(WORLD.height - 30, y));
  // Soft collision: slide around trees, rocks and buildings.
  for (const r of world.resources) {
    if (r.kind === KIND_GRASS || r.kind === KIND_BUSH) continue;
    const d = dist(x, y, r.x, r.y);
    const min = r.radius * 0.8 + PLAYER.radius;
    if (d < min && d > 0.001) {
      x = r.x + ((x - r.x) / d) * min;
      y = r.y + ((y - r.y) / d) * min;
    }
  }
  for (const b of world.buildings) {
    const d = dist(x, y, b.x, b.y);
    const min = (b.kind === 'shelter' ? 55 : 26) + PLAYER.radius;
    if (d < min && d > 0.001) {
      x = b.x + ((x - b.x) / d) * min;
      y = b.y + ((y - b.y) / d) * min;
    }
  }
  p.x = x;
  p.y = y;
}

/** Nearest harvestable resource within reach of the player. */
export function nearestResource(world) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  for (const r of world.resources) {
    const d = dist(p.x, p.y, r.x, r.y);
    if (d < PLAYER.harvestRange + r.radius && d < bestD) {
      best = r;
      bestD = d;
    }
  }
  return best;
}

/** Chop / mine / pick the nearest resource in reach. Returns true when something was hit. */
export function harvestNearest(world) {
  const p = world.player;
  if (world.over || world.won) return false;
  const r = nearestResource(world);
  if (!r) {
    setMessage(world, '附近没有可采集的东西，靠近树木、石头或浆果丛试试');
    return false;
  }
  const power = world.crafted.axe > 0 ? 2 : 1;
  r.hits -= power;
  p.swing = 0.25;
  const base = RESOURCE[r.kind];
  if (r.hits <= 0) {
    world.inventory[base.yield] += base.amount;
    addFloater(world, r.x, r.y - 20, `+${base.amount} ${ITEM_LABEL[base.yield]}`, '#ffe9a8');
    world.resources.splice(world.resources.indexOf(r), 1);
    return true;
  }
  addFloater(world, r.x, r.y - 20, r.kind === KIND_TREE ? '咚！' : r.kind === KIND_ROCK ? '铛！' : '沙沙…', '#ffffff');
  return true;
}

/** Nearest wolf within attack reach. */
export function nearestWolf(world) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  for (const w of world.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < PLAYER.attackRange + w.radius && d < bestD) {
      best = w;
      bestD = d;
    }
  }
  return best;
}

/** Swing at the nearest wolf in reach. */
export function attackNearest(world) {
  const p = world.player;
  if (world.over || world.won || p.attackTimer > 0) return false;
  const w = nearestWolf(world);
  p.attackTimer = PLAYER.attackCooldown;
  p.swing = 0.3;
  if (!w) return false;
  const dmg = world.crafted.axe > 0 ? PLAYER.attackDamageAxe : PLAYER.attackDamage;
  w.health -= dmg;
  addFloater(world, w.x, w.y - 24, `-${dmg}`, '#ff7a6b');
  if (w.health <= 0) {
    world.wolves.splice(world.wolves.indexOf(w), 1);
    world.inventory.fiber += 1;
    addFloater(world, w.x, w.y - 24, '+1 纤维（兽皮）', '#ffe9a8');
    toast(world, '赶走了灰狼！掉落了 1 纤维');
  }
  return true;
}

/** Eat one berry: restores hunger and a little health. */
export function eatBerry(world) {
  const p = world.player;
  if (world.over || world.won) return false;
  if (world.inventory.berry <= 0) {
    setMessage(world, '没有浆果了，先去浆果丛采集');
    return false;
  }
  if (p.hunger >= PLAYER.maxHunger && p.health >= PLAYER.maxHealth) {
    setMessage(world, '现在状态很好，不用吃浆果');
    return false;
  }
  world.inventory.berry -= 1;
  p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 28);
  p.health = Math.min(PLAYER.maxHealth, p.health + 6);
  addFloater(world, p.x, p.y - 30, '+28 饱食', '#9be28a');
  return true;
}

/** Use one bandage: restores health. */
export function useBandage(world) {
  const p = world.player;
  if (world.over || world.won) return false;
  if (world.crafted.bandage <= 0) {
    setMessage(world, '没有绷带，先用 2 纤维合成一个');
    return false;
  }
  if (p.health >= PLAYER.maxHealth) {
    setMessage(world, '生命已满，不用绷带');
    return false;
  }
  world.crafted.bandage -= 1;
  p.health = Math.min(PLAYER.maxHealth, p.health + 30);
  addFloater(world, p.x, p.y - 30, '+30 生命', '#9be28a');
  return true;
}

/** Can the player afford this recipe / building cost? */
export function canAfford(world, cost) {
  for (const key of Object.keys(cost)) {
    if (key === 'label' || key === 'desc') continue;
    const have = key === 'rope' ? world.inventory.rope : world.inventory[key];
    if ((have || 0) < cost[key]) return false;
  }
  return true;
}

function payCost(world, cost) {
  for (const key of Object.keys(cost)) {
    if (key === 'label' || key === 'desc') continue;
    world.inventory[key] -= cost[key];
  }
}

/** Craft an item from the recipe table. */
export function craft(world, name) {
  if (world.over || world.won) return false;
  const recipe = RECIPES[name];
  if (!recipe) return false;
  if (!canAfford(world, recipe)) {
    setMessage(world, `材料不够：${recipe.label} 需要 ${costText(recipe)}`);
    return false;
  }
  payCost(world, recipe);
  if (name === 'rope') {
    world.inventory.rope += 1;
  } else {
    world.crafted[name] += 1;
  }
  toast(world, `合成了 ${recipe.label}！${recipe.desc}`);
  return true;
}

export function costText(cost) {
  const parts = [];
  for (const key of Object.keys(cost)) {
    if (key === 'label' || key === 'desc') continue;
    parts.push(`${cost[key]} ${ITEM_LABEL[key] || key}`);
  }
  return parts.join(' + ');
}

/** Place a building next to the player. Returns the building or null. */
export function build(world, kind) {
  if (world.over || world.won) return null;
  const spec = BUILDINGS[kind];
  if (!spec) return null;
  if (!canAfford(world, spec)) {
    setMessage(world, `材料不够：${spec.label} 需要 ${costText(spec)}`);
    return null;
  }
  const p = world.player;
  const angle = (world.rng() * 2 - 1) * 0.6 + (p.facing > 0 ? 0 : Math.PI);
  const d = kind === 'shelter' ? 95 : 80;
  const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(angle) * d));
  const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(angle) * d * 0.7));
  payCost(world, spec);
  const b = { kind, x, y, hp: 100, lit: kind === 'campfire' };
  world.buildings.push(b);
  toast(world, `建好了 ${spec.label}！`);
  if (kind === 'shelter' && world.buildings.some((o) => o.kind === 'campfire')) {
    winGame(world, '庇护所与篝火都建好了，今晚可以在营地里安心过夜！');
  }
  if (kind === 'campfire' && world.buildings.some((o) => o.kind === 'shelter')) {
    winGame(world, '篝火点亮了庇护所，营地建成了！');
  }
  return b;
}

function winGame(world, reason) {
  world.won = true;
  world.winReason = reason;
}

function spawnWolf(world) {
  const p = world.player;
  const angle = world.rng() * Math.PI * 2;
  const d = range(world.rng, 420, 560);
  const x = Math.max(40, Math.min(WORLD.width - 40, p.x + Math.cos(angle) * d));
  const y = Math.max(40, Math.min(WORLD.height - 40, p.y + Math.sin(angle) * d));
  world.wolves.push({
    x,
    y,
    health: WOLF.health,
    attackTimer: 0,
    phase: world.rng() * Math.PI * 2,
    growl: 0,
  });
}

/** Advance the simulation by dt seconds. Returns an event flag. */
export function stepWorld(world, dt) {
  if (world.over || world.won) {
    for (const f of world.floaters) f.life -= dt;
    world.floaters = world.floaters.filter((f) => f.life > 0);
    return world.won ? EVENT_WIN : EVENT_OVER;
  }
  const p = world.player;
  world.elapsed += dt;

  // Clock: a full day is DAY_LENGTH seconds.
  const prevTime = world.time;
  world.time = (world.time + dt / DAY_LENGTH) % 1;
  if (world.time < prevTime) {
    world.day += 1;
    toast(world, `第 ${world.day} 天 — ${world.day >= WIN_DAYS ? '再撑过今天就赢了！' : '新的一天开始了'}`);
    if (world.day > WIN_DAYS) {
      winGame(world, `活过了 ${WIN_DAYS} 天！荒野没有打败你。`);
      return EVENT_WIN;
    }
    world.nightSpawned = 0;
  }

  // Hunger drains; starving hurts.
  p.hunger -= (isNight(world) ? PLAYER.hungerDrainNight : PLAYER.hungerDrainDay) * dt;
  if (p.hunger <= 0) {
    p.hunger = 0;
    p.health -= PLAYER.starveDamage * dt;
  }
  if (p.health <= 0) {
    p.health = 0;
    world.over = true;
    return EVENT_OVER;
  }

  // Night: wolves arrive, a few at a time.
  if (isNight(world)) {
    const want = Math.min(WOLF.maxPack, 1 + Math.floor(world.day / 2));
    if (world.wolves.length < want && world.nightSpawned < want + 2) {
      if (world.rng() < dt * 0.25) {
        spawnWolf(world);
        world.nightSpawned += 1;
        if (world.wolves.length === 1) setMessage(world, '夜里有灰狼靠近！点起篝火或拿起石斧驱赶它们', 3);
      }
    }
  }

  // Wolves hunt the player, but keep out of campfire glow.
  for (const w of world.wolves) {
    w.attackTimer -= dt;
    w.phase += dt * 6;
    const d = dist(w.x, w.y, p.x, p.y);
    let tx = p.x;
    let ty = p.y;
    for (const b of world.buildings) {
      if (b.kind !== 'campfire') continue;
      const bd = dist(w.x, w.y, b.x, b.y);
      if (bd < WOLF.campfireKeepOut && d > 130) {
        // Circle the fire instead of walking through its light.
        const away = Math.atan2(w.y - b.y, w.x - b.x);
        tx = b.x + Math.cos(away) * WOLF.campfireKeepOut;
        ty = b.y + Math.sin(away) * WOLF.campfireKeepOut;
        break;
      }
    }
    const td = dist(w.x, w.y, tx, ty);
    if (td > 4) {
      const sp = WOLF.speed * (isNight(world) ? 1 : 0.8);
      w.x += ((tx - w.x) / td) * sp * dt;
      w.y += ((ty - w.y) / td) * sp * dt;
    }
    if (d < WOLF.radius + PLAYER.radius + 8 && w.attackTimer <= 0) {
      w.attackTimer = WOLF.attackCooldown;
      p.health -= WOLF.damage;
      addFloater(world, p.x, p.y - 30, `-${WOLF.damage}`, '#ff7a6b');
      setMessage(world, '灰狼咬了你一口！', 1.2);
      if (p.health <= 0) {
        p.health = 0;
        world.over = true;
        return EVENT_OVER;
      }
    }
  }

  // Campfire slowly warms a nearby player (small heal at night).
  if (isNight(world)) {
    for (const b of world.buildings) {
      if (b.kind === 'campfire' && dist(p.x, p.y, b.x, b.y) < 170) {
        p.health = Math.min(PLAYER.maxHealth, p.health + 0.8 * dt);
        break;
      }
    }
  }

  // Clouds drift; floaters and toasts fade.
  for (const c of world.clouds) {
    c.x += c.speed * dt;
    if (c.x - c.size > WORLD.width) c.x = -c.size;
  }
  for (const f of world.floaters) {
    f.y -= 22 * dt;
    f.life -= dt;
  }
  world.floaters = world.floaters.filter((f) => f.life > 0);
  for (const t of world.toasts) t.life -= dt;
  world.toasts = world.toasts.filter((t) => t.life > 0);
  if (world.messageLife > 0) world.messageLife -= dt;
  if (p.attackTimer > 0) p.attackTimer -= dt;
  if (p.swing > 0) p.swing -= dt;
  return EVENT_NONE;
}

/** Reset the world to a fresh run with the same seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}
