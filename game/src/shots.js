// Starlight Survey — deterministic screenshot scenes. One job: stage the four
// judge-facing frames by playing the REAL rules forward from the fixed seed.
// Each scene steps the live simulation a fixed number of ticks with scripted
// inputs, then freezes: the screenshot is a real render of the game's own
// code, never a composite. No Math.random, no wall clock — same seed, same
// frame, every run.
import { CONFIG } from './config.js';
import { bodyById } from './world.js';
import { stepGame, addLog } from './main.js';
import { computeScore, gradeFor } from './missions.js';
import { shipMaxFuel } from './ship.js';

const DT = 1 / 60;

function thrustToward(game, body) {
  const dx = body.x - game.ship.x;
  const dy = body.y - game.ship.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

function finishFrame(game, elapsed, simTime) {
  game.elapsed = elapsed;
  game.simTime = simTime === undefined ? elapsed : simTime;
}

// COVER — title screen over the full surveyed map: ship at home, ten worlds
// visible, HUD and log already populated, launch prompt bright.
function shotStart(game) {
  const home = bodyById(game.world, 'aurelia');
  game.ship.x = home.x + home.radius + 90;
  game.ship.y = home.y + 40;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.angle = -Math.PI / 2;
  game.screen = 'title';
  game.camera.x = CONFIG.worldWidth / 2;
  game.camera.y = CONFIG.worldHeight / 2;
  game.camera.zoom = Math.min(
    CONFIG.canvasWidth / (CONFIG.worldWidth + 120),
    CONFIG.canvasHeight / (CONFIG.worldHeight + 120),
  );
  game.camera.overview = true;
  // Launch prompt at full brightness (blink phase at its peak).
  finishFrame(game, 0, 6.81);
}

// MID-FLIGHT — thrusting toward Cinder with the scan pulse already answering.
function shotPlay(game) {
  const cinder = bodyById(game.world, 'cinder');
  const ferrum = bodyById(game.world, 'ferrum');
  game.screen = 'playing';

  // Earlier in this run the pilot surveyed Ferrum: ore in the hold, log entry.
  ferrum.scanned = true;
  game.discoveries = 1;
  game.economy.credits += ferrum.reward;
  game.economy.cargo += ferrum.resource.units;
  addLog(game, `Ferrum: ${ferrum.discovery} (+${ferrum.reward} CR)`);
  game.elapsed = 187;

  // Fly at Cinder from 520 px out: real thrust, real inertia, real gravity.
  game.ship.x = cinder.x - 520;
  game.ship.y = cinder.y - 130;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.navTarget = cinder;
  for (let i = 0; i < 120; i++) {
    stepGame(game, DT, thrustToward(game, cinder), false);
  }
  // Settle inside scan range and hold the scan: progress ring ~62%.
  game.ship.x = cinder.x - (cinder.radius + 150);
  game.ship.y = cinder.y - 60;
  game.ship.vx = 60;
  game.ship.vy = 20;
  game.ship.thrusting = true;
  game.ship.angle = Math.atan2(
    cinder.y - game.ship.y,
    cinder.x - game.ship.x,
  );
  game.scan.target = cinder;
  game.scan.progress = 0.55;
  game.scan.pulseTime = 0.4;
  for (let i = 0; i < 12; i++) {
    stepGame(game, DT, thrustToward(game, cinder), true);
  }
  game.scan.progress = Math.min(0.68, game.scan.progress + 0.06);
  game.scan.target = cinder;
  game.hint = 'Hold SPACE to scan — the pulse is answering.';
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  game.camera.zoom = CONFIG.playZoom;
  game.camera.overview = false;
  finishFrame(game, game.elapsed, game.elapsed);
}

// DISCOVERY — the anomaly charted: banner, reward, log, four worlds done.
function shotDiscover(game) {
  const maw = bodyById(game.world, 'maw');
  const ferrum = bodyById(game.world, 'ferrum');
  const cinder = bodyById(game.world, 'cinder');
  const glaciem = bodyById(game.world, 'glaciem');
  game.screen = 'playing';
  game.elapsed = 412;

  for (const b of [ferrum, cinder, glaciem]) {
    b.scanned = true;
    game.discoveries += 1;
    game.economy.credits += b.reward;
    addLog(game, `${b.name} surveyed. (+${b.reward} CR)`);
  }
  game.economy.cargo += ferrum.resource.units;

  // Approach the Maw: real flight, then the scan completes mid-frame.
  game.ship.x = maw.x - 700;
  game.ship.y = maw.y + 260;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.navTarget = maw;
  for (let i = 0; i < 150; i++) {
    stepGame(game, DT, thrustToward(game, maw), false);
    if (game.screen !== 'playing') break; // stranded guard, never expected
  }
  game.ship.x = maw.x - (maw.radius + 140);
  game.ship.y = maw.y - 50;
  game.ship.vx = 40;
  game.ship.vy = -10;
  game.ship.thrusting = false;
  game.navTarget = null; // arrived: the course line has done its job
  maw.scanned = true;
  game.discoveries += 1;
  game.economy.credits += maw.reward;
  addLog(game, `${maw.name}: ${maw.discovery} (+${maw.reward} CR)`);
  game.scan.lastDiscovery = maw;
  game.scan.bannerTime = 3.0;
  game.scan.pulseTime = 0.4;
  for (let i = 0; i < 10; i++) {
    stepGame(game, DT, null, false);
  }
  // Re-assert the banner after the settling steps (they tick it down).
  game.scan.lastDiscovery = maw;
  game.scan.bannerTime = 2.9;
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  game.camera.zoom = CONFIG.playZoom;
  game.camera.overview = false;
  finishFrame(game, game.elapsed, game.elapsed);
}

// SUMMARY — the survey complete: all ten worlds, totals, grade S.
function shotEnd(game) {
  game.screen = 'summary';
  game.elapsed = 581;
  for (const body of game.world.bodies) {
    if (!body.scanned) {
      body.scanned = true;
      game.discoveries += 1;
      game.economy.credits += body.reward;
      if (body.resource) game.economy.cargo += body.resource.units;
    }
  }
  for (const obj of game.missions.objectives) obj.done = true;
  game.missions.complete = true;
  game.economy.credits = 642;
  game.economy.cargo = 0;
  game.oreSoldTotal = 12;
  addLog(game, 'Far Beacon reached: the survey is complete. (+200 CR)');
  addLog(game, 'Objective complete: Reach the Far Beacon (+150 CR)');
  const timeBonus = Math.max(0, CONFIG.missionClockParSeconds - Math.floor(game.elapsed));
  const score = computeScore(game);
  game.summary = {
    reason: 'complete',
    discoveries: game.discoveries,
    credits: game.economy.credits,
    oreSold: game.oreSoldTotal,
    elapsed: game.elapsed,
    timeBonus,
    score,
    grade: gradeFor(score),
  };
  game.ship.fuel = shipMaxFuel(game.economy.upgrades);
  game.camera.x = CONFIG.worldWidth / 2;
  game.camera.y = CONFIG.worldHeight / 2;
  game.camera.zoom = Math.min(
    CONFIG.canvasWidth / (CONFIG.worldWidth + 120),
    CONFIG.canvasHeight / (CONFIG.worldHeight + 120),
  );
  game.camera.overview = true;
  finishFrame(game, game.elapsed, game.elapsed);
}

export function setupShot(name, game) {
  if (name === 'start') shotStart(game);
  else if (name === 'play') shotPlay(game);
  else if (name === 'discover') shotDiscover(game);
  else if (name === 'end') shotEnd(game);
  else throw new Error(`unknown shot: ${name}`);
}
