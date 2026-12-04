// Starlight Survey — scanning and discoveries. One job: turn "fly close and
// hold" into a discovery that lands: a scan pulse, a progress ring, a log entry
// and a reward. Scanning is the verb that makes the map worth crossing.
import { CONFIG } from './config.js';

export function createScan() {
  return {
    target: null, // body being scanned
    progress: 0, // 0..1
    pulseTime: 0, // expanding-ring animation clock
    lastDiscovery: null, // { body, at } shown as a banner
    bannerTime: 0,
  };
}

export function scanRangeFor(upgrades) {
  return CONFIG.scanRange + CONFIG.scannerRangeBonus * (upgrades.scanner || 0);
}

export function scanTimeFor(upgrades) {
  return CONFIG.scanTimeSeconds * Math.pow(CONFIG.scannerTimeFactor, upgrades.scanner || 0);
}

// scanning: true while the pilot holds the scan key (or the autopilot scans).
// onDiscovery(body) is called exactly once per completed scan.
// Returns the body currently in scan range, if any.
export function updateScan(scan, ship, world, dt, upgrades, scanning, onDiscovery) {
  const range = scanRangeFor(upgrades);
  let inRange = null;
  let bestD = Infinity;
  for (const body of world.bodies) {
    if (body.scanned) continue;
    const d = Math.hypot(body.x - ship.x, body.y - ship.y) - body.radius;
    if (d < range && d < bestD) {
      bestD = d;
      inRange = body;
    }
  }

  if (scanning && inRange) {
    if (scan.target !== inRange) {
      scan.target = inRange;
      scan.progress = 0;
    }
    scan.progress += dt / scanTimeFor(upgrades);
    scan.pulseTime += dt;
    if (scan.progress >= 1) {
      const body = scan.target;
      body.scanned = true;
      scan.target = null;
      scan.progress = 0;
      scan.lastDiscovery = body;
      scan.bannerTime = 3.2;
      onDiscovery(body);
    }
  } else {
    scan.target = null;
    scan.progress = Math.max(0, scan.progress - dt * 1.5);
    scan.pulseTime = 0;
  }

  if (scan.bannerTime > 0) scan.bannerTime -= dt;
  return inRange;
}
