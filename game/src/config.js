// Emberfall — central tuning constants for the survival game.
// All numbers live here so balancing never means hunting through logic files.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };

// One full day lasts this many real seconds. The clock starts at 08:00 on day 1.
export const DAY_LENGTH = 180;
export const DAY_START_HOUR = 8;

// Night runs 20:00 -> 06:00. Wolves only hunt while it is dark.
export const NIGHT_START = 20;
export const NIGHT_END = 6;

export const PLAYER = {
  radius: 16,
  speed: 200,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger drains slowly in daylight, faster at night (cold + stress).
  hungerDrainDay: 0.35,
  hungerDrainNight: 0.55,
  starveDamage: 2.5,
  attackRange: 95,
  attackDamage: 10,
  attackDamageAxe: 26,
  attackCooldown: 0.45,
  harvestRange: 150,
  interactRange: 170,
};

export const WOLF = {
  radius: 15,
  speed: 118,
  health: 45,
  damage: 9,
  attackCooldown: 1.1,
  // Wolves will not step inside a campfire's glow unless already very close.
  campfireKeepOut: 190,
  // How many wolves may be hunting at once, by night number.
  maxPack: 3,
};

export const RESOURCE = {
  tree: { hits: 3, yield: 'wood', amount: 2, radius: 22 },
  rock: { hits: 3, yield: 'stone', amount: 2, radius: 20 },
  bush: { hits: 2, yield: 'berry', amount: 3, radius: 18 },
  grass: { hits: 1, yield: 'fiber', amount: 2, radius: 14 },
};

// Crafting recipes: item -> cost in inventory counts.
export const RECIPES = {
  axe: { wood: 2, stone: 1, label: '石斧', desc: '采集 x2，攻击更强' },
  torch: { wood: 1, fiber: 1, label: '火把', desc: '照亮夜晚，驱赶野兽' },
  bandage: { fiber: 2, label: '绷带', desc: '恢复 30 点生命 (Q 使用)' },
  rope: { fiber: 3, label: '绳索', desc: '建造庇护所的材料' },
};

// Buildings: item -> cost. Shelter + campfire together win the game.
export const BUILDINGS = {
  campfire: { wood: 5, stone: 3, label: '篝火', desc: '光与暖，野兽不敢靠近' },
  wall: { wood: 3, label: '木墙', desc: '挡住野兽的去路' },
  shelter: { wood: 8, stone: 4, rope: 1, label: '庇护所', desc: '与篝火一起 = 获胜' },
};

export const WIN_DAYS = 3; // or build shelter + campfire, whichever comes first

export const COLORS = {
  grassDay: '#5d8a48',
  grassDusk: '#7a6a44',
  grassNight: '#1d2b33',
  panel: 'rgba(24, 20, 14, 0.82)',
  panelEdge: '#c9a35c',
  text: '#f2e8d5',
  textDim: '#cbb98f',
  health: '#d84a3a',
  hunger: '#e8a13c',
  accent: '#ffd34d',
};
