// Starlight Survey — the survey ship. One job: thrust, drift, fuel, gravity.
// The ship has real inertia: thrust accelerates, nothing stops it but drag and
// counter-thrust. Gravity wells bend the course near massive bodies.
import { CONFIG } from './config.js';
import { SeededRng } from './random.js';

const particleRng = new SeededRng(987654321);

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: CONFIG.fuelMax,
    thrusting: false,
    particles: [],
  };
}

export function shipMaxFuel(upgrades) {
  return CONFIG.fuelMax + CONFIG.fuelTankBonus * (upgrades.tank || 0);
}

export function shipThrustAccel(upgrades) {
  return CONFIG.thrustAccel * (1 + 0.25 * (upgrades.engine || 0));
}

// thrustDir: {x, y} unit vector the pilot wants, or null for no thrust.
export function updateShip(ship, world, dt, thrustDir, upgrades) {
  const burn = (upgrades.engine || 0) > 0
    ? CONFIG.fuelBurnEnginePerSecond
    : CONFIG.fuelBurnPerSecond;

  ship.thrusting = false;
  if (thrustDir && ship.fuel > 0) {
    const accel = shipThrustAccel(upgrades);
    ship.vx += thrustDir.x * accel * dt;
    ship.vy += thrustDir.y * accel * dt;
    ship.angle = Math.atan2(thrustDir.y, thrustDir.x);
    ship.fuel = Math.max(0, ship.fuel - burn * dt);
    ship.thrusting = true;
    // Exhaust particles (seeded stream, so replays match).
    for (let i = 0; i < 2; i++) {
      ship.particles.push({
        x: ship.x - thrustDir.x * 16 + particleRng.range(-3, 3),
        y: ship.y - thrustDir.y * 16 + particleRng.range(-3, 3),
        vx: -thrustDir.x * 90 + particleRng.range(-25, 25),
        vy: -thrustDir.y * 90 + particleRng.range(-25, 25),
        life: particleRng.range(0.25, 0.5),
        maxLife: 0.5,
      });
    }
  }

  // Gravity: every massive body pulls the ship.
  for (const body of world.bodies) {
    if (!body.mass) continue;
    const dx = body.x - ship.x;
    const dy = body.y - ship.y;
    const distSq = dx * dx + dy * dy;
    const dist = Math.sqrt(distSq) || 1;
    if (dist < body.radius + 8) continue; // inside the body: no pull
    let a = (CONFIG.gravityConstant * body.mass) / distSq;
    if (a > CONFIG.gravityCap) a = CONFIG.gravityCap;
    ship.vx += (dx / dist) * a * dt;
    ship.vy += (dy / dist) * a * dt;
  }

  // Gentle drag so the ship is controllable, never fully stopping it.
  const drag = Math.exp(-CONFIG.dragPerSecond * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft world edge: bounce back in.
  const m = 30;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > CONFIG.worldWidth - m) { ship.x = CONFIG.worldWidth - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > CONFIG.worldHeight - m) { ship.y = CONFIG.worldHeight - m; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Particles age out.
  for (const p of ship.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  ship.particles = ship.particles.filter((p) => p.life > 0);
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
