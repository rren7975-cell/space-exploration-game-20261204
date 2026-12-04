// Starlight Survey — game loop and screens. One job: own the state machine.
// Title → playing → paused / summary, the fixed-timestep update, autopilot,
// docking, and the ?shot= hook that hands deterministic scenes to shots.js.
import { CONFIG, SEED } from './config.js';
import { buildWorld, bodyById, nearestBody } from './world.js';
import { createShip, updateShip, shipMaxFuel, shipSpeed } from './ship.js';
import { createScan, updateScan } from './scan.js';
import { createEconomy, buyUpgrade, sellCargo, UPGRADES } from './economy.js';
import { createMissions, updateMissions, computeScore, gradeFor } from './missions.js';
import { render } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';

const FIXED_DT = 1 / 60;

export function createGame(canvas, reuse) {
  const world = buildWorld();
  const home = bodyById(world, 'aurelia');
  const game = {
    canvas,
    screen: 'title', // title | playing | paused | summary
    world,
    ship: createShip(home.x + home.radius + 90, home.y + 40),
    scan: createScan(),
    economy: createEconomy(),
    missions: createMissions(),
    log: [],
    camera: { x: CONFIG.worldWidth / 2, y: CONFIG.worldHeight / 2, zoom: 0.248, overview: true },
    navTarget: null,
    docked: false,
    dockMessage: '',
    dockMessageTime: 0,
    hint: '',
    elapsed: 0,
    simTime: 0,
    frozen: false, // ?shot= scenes freeze after their scripted steps
    summary: null,
    strandedTimer: 0,
    oreSoldTotal: 0,
    discoveries: 0,
    muted: false,
    // Reused across restarts so listeners attach exactly once.
    input: reuse ? reuse.input : new Input(canvas),
    sound: reuse ? reuse.sound : new SoundBank(),
  };
  addLog(game, 'Survey initialized — 10 bodies charted in this sector.');
  addLog(game, 'Aurelia Prime: home station online. Fuel full, tanks ready.');
  return game;
}

export function addLog(game, text) {
  game.log.push({ t: game.elapsed, text });
  if (game.log.length > 8) game.log.shift();
}

function overviewCamera(game) {
  const zoom = Math.min(
    CONFIG.canvasWidth / (CONFIG.worldWidth + 120),
    CONFIG.canvasHeight / (CONFIG.worldHeight + 120),
  );
  game.camera.x = CONFIG.worldWidth / 2;
  game.camera.y = CONFIG.worldHeight / 2;
  game.camera.zoom = zoom;
  game.camera.overview = true;
}

function followCamera(game, dt) {
  const cam = game.camera;
  const targetZoom = CONFIG.playZoom;
  const k = Math.min(1, dt * 4);
  cam.x += (game.ship.x - cam.x) * k;
  cam.y += (game.ship.y - cam.y) * k;
  cam.zoom += (targetZoom - cam.zoom) * k;
  cam.overview = false;
}

// Autopilot: steer toward the plotted body, brake on arrival.
function autopilotThrust(game) {
  const target = game.navTarget;
  if (!target) return null;
  const dx = target.x - game.ship.x;
  const dy = target.y - game.ship.y;
  const dist = Math.hypot(dx, dy);
  const arrive = target.radius + 90;
  if (dist < arrive && shipSpeed(game.ship) < 60) {
    game.navTarget = null;
    game.hint = `In range of ${target.name} — hold SPACE to scan.`;
    return null;
  }
  const desiredSpeed = Math.min(260, dist * 0.9);
  const dvx = (dx / dist) * desiredSpeed - game.ship.vx;
  const dvy = (dy / dist) * desiredSpeed - game.ship.vy;
  const need = Math.hypot(dvx, dvy);
  if (need < 25) return null;
  return { x: dvx / need, y: dvy / need };
}

// One fixed-timestep update of live play. Pure-ish: the shot scenes call this
// with scripted inputs, so a screenshot is a real render of the real rules.
export function stepGame(game, dt, thrustDir, scanning) {
  const ship = game.ship;
  updateShip(ship, game.world, dt, thrustDir, game.economy.upgrades);
  if (ship.thrusting) game.sound.startThrust();
  else game.sound.stopThrust();

  updateScan(game.scan, ship, game.world, dt, game.economy.upgrades, scanning, (body) => {
    game.economy.credits += body.reward;
    if (body.resource) game.economy.cargo += body.resource.units;
    game.discoveries += 1;
    addLog(game, `${body.name}: ${body.discovery} (+${body.reward} CR)`);
    game.sound.discoveryChime();
  });

  // Docking at the home station: refuel, sell ore, buy upgrades.
  const home = bodyById(game.world, 'aurelia');
  const homeDist = Math.hypot(home.x - ship.x, home.y - ship.y) - home.radius;
  const wasDocked = game.docked;
  game.docked =
    homeDist < CONFIG.dockRadius && shipSpeed(ship) < CONFIG.dockMaxSpeed;
  if (game.docked) {
    const maxFuel = shipMaxFuel(game.economy.upgrades);
    if (ship.fuel < maxFuel) {
      ship.fuel = Math.min(maxFuel, ship.fuel + CONFIG.refuelRate * dt);
    }
    // Magnetic clamp: while docked and not thrusting, the station holds the
    // ship still — otherwise gravity would drag it out of the dock radius
    // before refuelling finished. Thrusting (or an autopilot course) still
    // pulls the ship away, so undocking is the pilot's choice.
    if (!thrustDir) {
      ship.vx = 0;
      ship.vy = 0;
    }
    if (!wasDocked) {
      const units = game.economy.cargo;
      const earned = sellCargo(game.economy);
      if (earned > 0) {
        game.oreSoldTotal += units;
        game.dockMessage = `Ore sold: +${earned} CR. Tanks refuelling…`;
        game.dockMessageTime = 4;
        addLog(game, `Docked at Aurelia Prime — ore sold for +${earned} CR.`);
      } else {
        game.dockMessage = 'Docked — tanks refuelling, upgrades stocked.';
        game.dockMessageTime = 4;
      }
      game.sound.scanPing();
    }
  }
  if (game.dockMessageTime > 0) {
    game.dockMessageTime -= dt;
    if (game.dockMessageTime <= 0) game.dockMessage = '';
  }

  // Missions: log each completed objective once.
  const fresh = updateMissions(game.missions, game);
  for (const obj of fresh) {
    addLog(game, `Objective complete: ${obj.text} (+${obj.bonus} CR)`);
    game.sound.missionChime();
  }

  // Stranded: out of fuel and barely drifting, away from the station.
  if (ship.fuel <= 0 && shipSpeed(ship) < CONFIG.strandedSpeed && !game.docked) {
    game.strandedTimer += dt;
    if (game.strandedTimer > CONFIG.strandedGraceSeconds) {
      endRun(game, 'stranded');
      return;
    }
  } else {
    game.strandedTimer = 0;
  }

  if (game.missions.complete) {
    endRun(game, 'complete');
    return;
  }

  game.elapsed += dt;
  game.simTime += dt;
}

function endRun(game, reason) {
  const timeBonus = Math.max(0, CONFIG.missionClockParSeconds - Math.floor(game.elapsed));
  const score = computeScore(game);
  game.summary = {
    reason,
    discoveries: game.discoveries,
    credits: game.economy.credits,
    oreSold: game.oreSoldTotal,
    elapsed: game.elapsed,
    timeBonus,
    score,
    grade: gradeFor(score),
  };
  game.screen = 'summary';
  game.sound.stopThrust();
  overviewCamera(game);
}

function startRun(game) {
  game.screen = 'playing';
  game.sound.ensure();
  game.sound.click();
  addLog(game, 'Launch from Aurelia Prime. Survey the sector, mind the fuel.');
  game.hint = 'Click a planet to plot a course, or thrust with WASD.';
}

function restart(game) {
  // Reuse the live Input/SoundBank so their listeners attach exactly once.
  const fresh = createGame(game.canvas, { input: game.input, sound: game.sound });
  for (const k of Object.keys(fresh)) game[k] = fresh[k];
}

function handleClick(game) {
  const click = game.input.clicked;
  if (!click) return;
  const cam = game.camera;
  const wx = (click.x - CONFIG.canvasWidth / 2) / cam.zoom + cam.x;
  const wy = (click.y - CONFIG.canvasHeight / 2) / cam.zoom + cam.y;
  let best = null;
  let bestD = Infinity;
  for (const body of game.world.bodies) {
    const d = Math.hypot(body.x - wx, body.y - wy) - body.radius;
    if (d < 40 && d < bestD) {
      bestD = d;
      best = body;
    }
  }
  if (best) {
    game.navTarget = best;
    game.hint = `Course plotted: ${best.name}. Autopilot engaged.`;
    game.sound.click();
  } else {
    game.navTarget = null;
  }
}

function updatePlaying(game, dt) {
  const input = game.input;

  if (input.pressed('KeyP')) {
    game.screen = 'paused';
    game.sound.stopThrust();
    return;
  }
  if (input.pressed('KeyM')) {
    game.muted = !game.muted;
    game.sound.setMuted(game.muted);
  }

  handleClick(game);

  // Upgrade purchases while docked.
  if (game.docked) {
    for (const up of UPGRADES) {
      if (input.pressed(`Digit${up.key}`)) {
        const msg = buyUpgrade(game.economy, up.id);
        if (msg) {
          game.dockMessage = msg;
          game.dockMessageTime = 4;
          addLog(game, msg);
          game.sound.click();
        }
      }
    }
  }

  const keyThrust = input.thrustDirection();
  const thrustDir = keyThrust || autopilotThrust(game);
  const scanning = input.scanning();
  stepGame(game, dt, thrustDir, scanning);
  followCamera(game, dt);
}

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const game = createGame(canvas);
  window.__game = game;
  window.__shotReady = false;

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');

  let last = performance.now();
  let acc = 0;
  let frames = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (!game.frozen) {
      const input = game.input;
      if (game.screen === 'title') {
        game.simTime += dt;
        if (input.pressed('Enter') || input.clicked) startRun(game);
      } else if (game.screen === 'playing') {
        acc += dt;
        while (acc >= FIXED_DT) {
          updatePlaying(game, FIXED_DT);
          acc -= FIXED_DT;
          if (game.screen !== 'playing') break;
        }
      } else if (game.screen === 'paused') {
        if (input.pressed('KeyP')) game.screen = 'playing';
        if (input.pressed('KeyR')) restart(game);
      } else if (game.screen === 'summary') {
        if (input.pressed('KeyR')) restart(game);
      }
      game.input.endFrame();
    }

    render(ctx, game);
    frames += 1;
    if (frames === 3) window.__shotReady = true;
    requestAnimationFrame(frame);
  }

  async function initShot() {
    try {
      const shots = await import('./shots.js');
      shots.setupShot(shot, game);
    } catch (err) {
      console.error('shot setup failed', err);
    }
    game.frozen = true;
    requestAnimationFrame(frame);
  }

  if (shot) {
    overviewCamera(game);
    initShot();
  } else {
    requestAnimationFrame(frame);
  }
}

document.addEventListener('DOMContentLoaded', boot);
