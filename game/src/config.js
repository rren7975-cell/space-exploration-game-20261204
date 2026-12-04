// Starlight Survey — tuning constants. One job: every magic number lives here.
export const SEED = 20261204;

export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,
  worldWidth: 4200,
  worldHeight: 2800,

  // Ship
  thrustAccel: 300,
  maxSpeed: 430,
  dragPerSecond: 0.10,
  turnRate: 3.4, // rad/s for autopilot steering
  fuelBurnPerSecond: 5.0,
  fuelBurnEnginePerSecond: 6.5,
  fuelMax: 100,
  fuelTankBonus: 50, // per tank upgrade level
  refuelRate: 25, // fuel per second while docked at Aurelia Prime

  // Gravity
  gravityConstant: 9000,
  gravityCap: 260,

  // Scanning
  scanRange: 250, // beyond a body's radius
  scanTimeSeconds: 2.4,
  scannerTimeFactor: 0.7, // per scanner upgrade level
  scannerRangeBonus: 60, // per scanner upgrade level

  // Economy
  startingCredits: 120,
  oreValueCredits: 12, // per cargo unit sold at the station
  upgradeCosts: { tank: 60, scanner: 80, engine: 100 },
  upgradeMaxLevel: 2,

  // Missions / scoring
  missionClockParSeconds: 900, // time bonus counts down from this
  discoveryScore: 120,
  timeBonusPerSecond: 1,
  gradeThresholds: { S: 1500, A: 1100, B: 700 },

  // Camera
  playZoom: 0.9,
  strandedSpeed: 25,
  strandedGraceSeconds: 2.0,
  dockRadius: 60, // beyond station radius
  dockMaxSpeed: 70,
};
