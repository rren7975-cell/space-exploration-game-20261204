// Starlight Survey — the seeded star map. One job: build the world.
// Ten bodies worth reaching, each with its own look, discovery text and reward.
// Anchor positions are hand-placed for a readable map; the seeded RNG only
// jitters them and dresses the starfield, so the map is the same every run.
import { CONFIG, SEED } from './config.js';
import { SeededRng } from './random.js';

const BODY_DEFS = [
  {
    id: 'aurelia', name: 'Aurelia Prime', kind: 'station',
    x: 420, y: 1400, radius: 62,
    colors: ['#ffd98a', '#e8a34c', '#7dd7ff'],
    mass: 0, reward: 20, resource: null,
    discovery: 'Home station online. Tanks refuelled, ore sold, upgrades stocked.',
  },
  {
    id: 'ferrum', name: 'Ferrum', kind: 'metal',
    x: 980, y: 680, radius: 58,
    colors: ['#c9d4dd', '#8b98a5', '#5d6b78'],
    mass: 460, reward: 40, resource: { name: 'Ferrum ore', units: 6 },
    discovery: 'Ferrum ore veins mapped — 6 units of ore loaded into the hold.',
  },
  {
    id: 'cinder', name: 'Cinder', kind: 'lava',
    x: 1320, y: 2050, radius: 72,
    colors: ['#ff5a2a', '#ffb347', '#3a0d02'],
    mass: 580, reward: 60, resource: null,
    discovery: 'Cinder: rivers of molten rock under a cracked black crust. Heat shielding held.',
  },
  {
    id: 'glaciem', name: 'Glaciem', kind: 'ice',
    x: 1920, y: 880, radius: 66,
    colors: ['#dff4ff', '#8fd0f0', '#2f6f9f'],
    mass: 530, reward: 60, resource: null,
    discovery: 'Glaciem: a frozen ocean world. Sonar caught liquid water under the ice.',
  },
  {
    id: 'verdant', name: 'Verdant Reach', kind: 'jungle',
    x: 2320, y: 1950, radius: 78,
    colors: ['#7ddc6a', '#2f9e4f', '#0d4d2a'],
    mass: 620, reward: 70, resource: null,
    discovery: 'Verdant Reach: chlorophyll seas and cloud forests. Signs of simple life.',
  },
  {
    id: 'halcyon', name: 'Halcyon Ring', kind: 'gas',
    x: 2920, y: 1080, radius: 118,
    colors: ['#f7c873', '#d99a4e', '#8a5a2b'],
    mass: 950, reward: 80, resource: null,
    discovery: 'Halcyon Ring: banded gas giant with shepherd moons in its glittering rings.',
  },
  {
    id: 'derelict', name: 'Derelict K-7', kind: 'derelict',
    x: 3320, y: 2120, radius: 52,
    colors: ['#b9c4cc', '#6f7d88', '#ff6b4a'],
    mass: 200, reward: 90, resource: null,
    discovery: 'Derelict K-7: a silent station, lights dead, log buoy recovered. Crew unknown.',
  },
  {
    id: 'veil', name: 'Nebula Veil', kind: 'nebula',
    x: 3600, y: 720, radius: 96,
    colors: ['#c98cff', '#7d5cff', '#ff8fd1'],
    mass: 300, reward: 100, resource: null,
    discovery: 'Nebula Veil: ionised gas glowing violet. Newborn stars igniting inside.',
  },
  {
    id: 'maw', name: 'The Maw', kind: 'anomaly',
    x: 3860, y: 1560, radius: 70,
    colors: ['#ff9d4d', '#1a0b2e', '#f5e6ff'],
    mass: 2800, reward: 150, resource: null,
    discovery: 'The Maw charted: a black hole rim, light bent into a burning ring. Do not linger.',
  },
  {
    id: 'beacon', name: 'Far Beacon', kind: 'beacon',
    x: 3920, y: 380, radius: 46,
    colors: ['#8affc1', '#2fae6e', '#eafff2'],
    mass: 0, reward: 200, resource: null,
    discovery: 'Far Beacon reached: the survey is complete. The long way home begins.',
  },
];

export function buildWorld() {
  const rng = new SeededRng(SEED);
  const stars = [];
  for (let i = 0; i < 320; i++) {
    stars.push({
      x: rng.range(0, CONFIG.worldWidth),
      y: rng.range(0, CONFIG.worldHeight),
      r: rng.range(0.6, 2.2),
      phase: rng.range(0, Math.PI * 2),
      tint: rng.pick(['#ffffff', '#cfe4ff', '#ffe9c4', '#ffc4c4']),
    });
  }
  const nebulae = [];
  for (let i = 0; i < 6; i++) {
    nebulae.push({
      x: rng.range(200, CONFIG.worldWidth - 200),
      y: rng.range(200, CONFIG.worldHeight - 200),
      r: rng.range(320, 620),
      color: rng.pick(['rgba(125,92,255,0.10)', 'rgba(255,143,209,0.08)', 'rgba(80,180,255,0.09)', 'rgba(255,157,77,0.07)']),
    });
  }
  const bodies = BODY_DEFS.map((def) => ({
    ...def,
    x: def.x + rng.range(-40, 40),
    y: def.y + rng.range(-40, 40),
    scanned: false,
    seed: rng.range(0, 1000),
  }));
  return { stars, nebulae, bodies, seed: SEED };
}

export function bodyById(world, id) {
  return world.bodies.find((b) => b.id === id);
}

export function nearestBody(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.bodies) {
    const d = Math.hypot(b.x - x, b.y - y) - b.radius;
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return { body: best, edgeDistance: bestD };
}
