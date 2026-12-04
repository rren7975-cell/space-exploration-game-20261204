// Starlight Survey — all canvas drawing. One job: make the game read in one
// frame. World space (starfield, planets, ship) under the camera transform;
// HUD, log and screens in screen space with big, high-contrast type, because
// the judge shrinks the cover to 768x480.
import { CONFIG } from './config.js';
import { mulberry32 } from './random.js';
import { formatClock, computeScore } from './missions.js';
import { UPGRADES, upgradeLevel } from './economy.js';
import { shipMaxFuel } from './ship.js';

const W = CONFIG.canvasWidth;
const H = CONFIG.canvasHeight;

function project(state, wx, wy) {
  const cam = state.camera;
  return {
    x: (wx - cam.x) * cam.zoom + W / 2,
    y: (wy - cam.y) * cam.zoom + H / 2,
  };
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#050914');
  g.addColorStop(0.55, '#0a1030');
  g.addColorStop(1, '#12082a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Nebula washes (world space, parallax 0.3).
  const cam = state.camera;
  for (const n of state.world.nebulae) {
    const p = {
      x: (n.x - cam.x * 0.3) * cam.zoom * 0.3 + W / 2,
      y: (n.y - cam.y * 0.3) * cam.zoom * 0.3 + H / 2,
    };
    const r = n.r * cam.zoom * 0.5;
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    grad.addColorStop(0, n.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stars (world space, twinkle from simTime — deterministic in shot mode).
  for (const s of state.world.stars) {
    const p = project(state, s.x, s.y);
    if (p.x < -4 || p.x > W + 4 || p.y < -4 || p.y > H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(state.simTime * 1.7 + s.phase);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0.6, s.r * cam.zoom), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBody(ctx, state, body) {
  const p = project(state, body.x, body.y);
  // In the overview the bodies would shrink to dots: keep them places.
  const r = state.camera.overview
    ? Math.max(20, body.radius * state.camera.zoom)
    : Math.max(4, body.radius * state.camera.zoom);
  const t = state.simTime;
  const rng = mulberry32(Math.floor(body.seed) + 7);

  ctx.save();
  ctx.translate(p.x, p.y);

  if (body.kind === 'gas') {
    // Ringed gas giant: bands, then a tilted ring.
    const bands = ['#f7c873', '#e8a85c', '#c98a4b', '#f2d194', '#b5773a'];
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = bands[i % bands.length];
      ctx.beginPath();
      ctx.ellipse(0, -r + (i * 2 * r) / 7, r, r / 7 + 1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(240,210,150,0.85)';
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,210,150,0.4)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.95, r * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else if (body.kind === 'anomaly') {
    // Black hole: dark core, burning accretion ring, photon ring.
    const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.5);
    grad.addColorStop(0, '#000000');
    grad.addColorStop(0.45, '#1a0b2e');
    grad.addColorStop(0.62, '#ff9d4d');
    grad.addColorStop(0.75, '#ffd98a');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,150,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    // Swirl dashes rotating with simTime.
    ctx.strokeStyle = 'rgba(255,157,77,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a0 = t * 0.9 + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.05, a0, a0 + 0.7);
      ctx.stroke();
    }
  } else if (body.kind === 'nebula') {
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.6);
    grad.addColorStop(0, 'rgba(201,140,255,0.85)');
    grad.addColorStop(0.5, 'rgba(125,92,255,0.4)');
    grad.addColorStop(1, 'rgba(125,92,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5e6ff';
    for (let i = 0; i < 8; i++) {
      const a = rng() * Math.PI * 2;
      const d = rng() * r * 0.8;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (body.kind === 'station' || body.kind === 'derelict') {
    const dead = body.kind === 'derelict';
    ctx.fillStyle = dead ? '#5d6b78' : '#c9d4dd';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dead ? '#3a4550' : '#8b98a5';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    // Rotating docking ring.
    ctx.strokeStyle = dead ? '#6f7d88' : '#7dd7ff';
    ctx.lineWidth = Math.max(2, r * 0.1);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.35, r * 0.5, t * 0.25, 0, Math.PI * 2);
    ctx.stroke();
    // Lights.
    const blink = dead ? (Math.sin(t * 2) > 0 ? 1 : 0.25) : 1;
    ctx.globalAlpha = blink;
    ctx.fillStyle = dead ? '#ff6b4a' : '#8affc1';
    ctx.beginPath();
    ctx.arc(r * 0.4, -r * 0.3, Math.max(1.5, r * 0.08), 0, Math.PI * 2);
    ctx.arc(-r * 0.4, r * 0.35, Math.max(1.5, r * 0.08), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (body.kind === 'beacon') {
    const pulse = 0.7 + 0.3 * Math.sin(t * 2.4);
    ctx.globalAlpha = 0.35 * pulse;
    ctx.strokeStyle = '#8affc1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.6 + 0.3 * Math.sin(t * 2.4)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#8affc1';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eafff2';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Rocky worlds: lava / ice / jungle / metal share a shaded disc,
    // dressed per kind from the seeded stream.
    const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    grad.addColorStop(0, body.colors[0]);
    grad.addColorStop(0.6, body.colors[1]);
    grad.addColorStop(1, body.colors[2]);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    if (body.kind === 'lava') {
      ctx.strokeStyle = '#ffdd66';
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      for (let i = 0; i < 6; i++) {
        const a = rng() * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
        ctx.lineTo(Math.cos(a + 0.7) * r * 0.9, Math.sin(a + 0.7) * r * 0.9);
        ctx.stroke();
      }
    } else if (body.kind === 'ice') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.72, r * 0.85, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(143,208,240,0.7)';
      for (let i = 0; i < 5; i++) {
        const a = rng() * Math.PI * 2;
        const d = rng() * r * 0.6;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (body.kind === 'jungle') {
      ctx.fillStyle = 'rgba(13,77,42,0.8)';
      for (let i = 0; i < 7; i++) {
        const a = rng() * Math.PI * 2;
        const d = rng() * r * 0.65;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.5, r * 0.5, r * 0.14, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.kind === 'metal') {
      ctx.fillStyle = 'rgba(93,107,120,0.9)';
      for (let i = 0; i < 6; i++) {
        const a = rng() * Math.PI * 2;
        const d = rng() * r * 0.6;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Terminator shadow for depth.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(r * 0.15, 0, r * 0.95, -Math.PI / 2, Math.PI / 2);
    ctx.arc(-r * 0.15, 0, r * 0.95, Math.PI / 2, Math.PI * 1.5);
    ctx.fill();
  }

  // Scanned marker: a gold ring so the map shows progress at a glance.
  if (body.scanned) {
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Name label in screen space — always readable, even in the overview.
  // Above the body on the map overview (so it never collides with the title
  // block), below it in close-up play.
  const label = body.scanned ? `${body.name} ✓` : body.name;
  const labelY = state.camera.overview ? p.y - r - 14 : p.y + r + 14;
  ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(4,10,24,0.8)';
  roundRect(ctx, p.x - tw / 2 - 6, labelY - 10, tw + 12, 20, 5);
  ctx.fill();
  ctx.fillStyle = body.scanned ? '#ffd98a' : '#eaf2ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, p.x, labelY);
}

function drawShip(ctx, state) {
  const ship = state.ship;
  const p = project(state, ship.x, ship.y);
  const zoom = state.camera.zoom;

  // Exhaust particles.
  for (const pt of ship.particles) {
    const pp = project(state, pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, Math.max(1, 2.4 * zoom), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  const s = Math.max(9, 15 * zoom);
  if (ship.thrusting) {
    const flick = 0.8 + 0.3 * Math.sin(state.simTime * 40);
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(-6 * (s / 15), 10 * (s / 15));
    ctx.lineTo(0, (10 + 16 * flick) * (s / 15));
    ctx.lineTo(6 * (s / 15), 10 * (s / 15));
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a recognisable dart silhouette.
  ctx.fillStyle = '#e8eef5';
  ctx.beginPath();
  ctx.moveTo(0, -17 * (s / 15));
  ctx.lineTo(11 * (s / 15), 12 * (s / 15));
  ctx.lineTo(4 * (s / 15), 8 * (s / 15));
  ctx.lineTo(-4 * (s / 15), 8 * (s / 15));
  ctx.lineTo(-11 * (s / 15), 12 * (s / 15));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2fae6e';
  ctx.beginPath();
  ctx.arc(0, -4 * (s / 15), 4.5 * (s / 15), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7dd7ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -17 * (s / 15));
  ctx.lineTo(11 * (s / 15), 12 * (s / 15));
  ctx.lineTo(4 * (s / 15), 8 * (s / 15));
  ctx.lineTo(-4 * (s / 15), 8 * (s / 15));
  ctx.lineTo(-11 * (s / 15), 12 * (s / 15));
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // In the overview the ship is tiny: ring it and tag it.
  if (state.camera.overview) {
    ctx.strokeStyle = '#8affc1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8affc1';
    ctx.textAlign = 'center';
    ctx.fillText('◈ YOU', p.x, p.y - 24);
  }
}

function drawScan(ctx, state) {
  const scan = state.scan;
  if (!scan.target) return;
  const shipP = project(state, state.ship.x, state.ship.y);
  const bodyP = project(state, scan.target.x, scan.target.y);
  const r = Math.max(6, scan.target.radius * state.camera.zoom);

  // Beam from ship to target.
  ctx.strokeStyle = 'rgba(125,215,255,0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(shipP.x, shipP.y);
  ctx.lineTo(bodyP.x, bodyP.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Expanding pulse rings.
  const pulse = (state.simTime * 1.4) % 1;
  ctx.strokeStyle = `rgba(125,215,255,${0.7 * (1 - pulse)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(bodyP.x, bodyP.y, r + 8 + pulse * 46, 0, Math.PI * 2);
  ctx.stroke();

  // Progress arc around the body.
  ctx.strokeStyle = '#8affc1';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(bodyP.x, bodyP.y, r + 16, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
  ctx.stroke();

  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#bfe9ff';
  ctx.textAlign = 'center';
  ctx.fillText(
    `SCANNING ${scan.target.name.toUpperCase()} — ${Math.floor(scan.progress * 100)}%`,
    bodyP.x,
    bodyP.y - r - 26,
  );
}

function drawNavLine(ctx, state) {
  if (!state.navTarget) return;
  const a = project(state, state.ship.x, state.ship.y);
  const b = project(state, state.navTarget.x, state.navTarget.y);
  ctx.strokeStyle = 'rgba(138,255,193,0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Label the course only while the target is still a way off; up close it
  // would sit on top of the ship.
  const dist = Math.hypot(state.navTarget.x - state.ship.x, state.navTarget.y - state.ship.y);
  if (dist < 350) return;
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#8affc1';
  ctx.textAlign = 'center';
  ctx.fillText(`▸ COURSE: ${state.navTarget.name.toUpperCase()}`, (a.x + b.x) / 2, (a.y + b.y) / 2 - 12);
}

function drawHud(ctx, state) {
  const econ = state.economy;
  const maxFuel = shipMaxFuel(econ.upgrades);
  ctx.fillStyle = 'rgba(4,10,24,0.78)';
  ctx.fillRect(0, 0, W, 66);
  ctx.fillStyle = '#2fae6e';
  ctx.fillRect(0, 66, W, 3);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8affc1';
  ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('★ STARLIGHT SURVEY', 18, 22);

  // Credits — the resource figure, big and gold.
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${econ.credits} CR`, 18, 50);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('CREDITS', 128, 52);

  // Fuel gauge.
  const fx = 250;
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FUEL', fx, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, fx, 32, 200, 18, 6);
  ctx.fill();
  const fuelFrac = Math.max(0, state.ship.fuel / maxFuel);
  ctx.fillStyle = fuelFrac > 0.25 ? '#2fae6e' : '#ff5a2a';
  if (fuelFrac > 0) {
    roundRect(ctx, fx, 32, 200 * fuelFrac, 18, 6);
    ctx.fill();
  }
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${Math.ceil(state.ship.fuel)} / ${maxFuel}`, fx + 208, 41);

  // Cargo.
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('CARGO', 566, 22);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${econ.cargo} ORE`, 566, 48);

  // Mission clock.
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('MISSION CLOCK', 686, 22);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`T+ ${formatClock(state.elapsed)}`, 686, 48);

  // Discoveries.
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('DISCOVERED', 836, 22);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${state.discoveries} / 10`, 836, 48);

  // Current objective, right side.
  const next = state.missions.objectives.find((o) => !o.done);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8affc1';
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(next ? `◈ ${next.text}` : '◈ SURVEY COMPLETE', W - 18, 24);
  const doneCount = state.missions.objectives.filter((o) => o.done).length;
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`Objectives ${doneCount}/3`, W - 18, 48);
  ctx.textAlign = 'left';
}

function drawLog(ctx, state) {
  // The summary screen carries its own totals; the log would fight it.
  if (state.screen === 'summary') return;
  const x = 946;
  const y = 84;
  const w = 316;
  const entries = state.log.slice(-5);
  const lineH = 20;
  let contentH = 34;
  ctx.font = '14px "Segoe UI", system-ui, sans-serif';
  const wrapped = entries.map((e) => wrapText(ctx, `${e.text}`, w - 24));
  // Each entry: one timestamp row + its wrapped lines + a gap.
  for (const lines of wrapped) contentH += (lines.length + 1) * lineH + 10;
  const h = Math.max(110, contentH);

  ctx.fillStyle = 'rgba(4,10,24,0.88)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125,215,255,0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();

  ctx.fillStyle = '#7dd7ff';
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('▤ DISCOVERY LOG', x + 12, y + 18);

  let cy = y + 40;
  ctx.font = '14px "Segoe UI", system-ui, sans-serif';
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(`T+${formatClock(e.t)}`, x + 12, cy);
    cy += lineH;
    ctx.fillStyle = '#eaf2ff';
    for (const line of wrapped[i]) {
      ctx.fillText(line, x + 12, cy);
      cy += lineH;
    }
    cy += 10;
  }
  if (entries.length === 0) {
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('No discoveries yet — fly to a world and scan it.', x + 12, cy + 8);
  }
}

function drawHints(ctx, state) {
  if (state.screen !== 'playing') return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (state.hint) {
    ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(state.hint, W / 2, H - 56);
  }
  ctx.font = '14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(234,242,255,0.75)';
  ctx.fillText('WASD / arrows — thrust   ·   SPACE — scan   ·   Click a planet — plot course   ·   P — pause   ·   M — sound', W / 2, H - 26);
}

function drawBanner(ctx, state) {
  const scan = state.scan;
  if (!scan.lastDiscovery || scan.bannerTime <= 0) return;
  const alpha = Math.min(1, scan.bannerTime / 0.8);
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const body = scan.lastDiscovery;
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 40px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`★ DISCOVERY — ${body.name.toUpperCase()}`, W / 2, 150);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`+${body.reward} CR`, W / 2, 196);
  ctx.globalAlpha = 1;
}

function drawDockPanel(ctx, state) {
  if (!state.docked || state.screen !== 'playing') return;
  const econ = state.economy;
  const w = 640;
  const h = 132;
  const x = (W - w) / 2;
  const y = H - 190;
  ctx.fillStyle = 'rgba(4,10,24,0.85)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#2fae6e';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8affc1';
  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('⬢ DOCKED — AURELIA PRIME · refuelling · ore sold on arrival', x + 16, y + 22);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  let cx = x + 16;
  for (const up of UPGRADES) {
    const lvl = upgradeLevel(econ, up.id);
    const cost = up.cost() * (lvl + 1);
    const maxed = lvl >= 2;
    ctx.fillStyle = maxed ? '#9fb4d8' : '#ffd98a';
    ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`[${up.key}] ${up.name} ${maxed ? 'MAX' : `${cost} CR`}`, cx, y + 56);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${up.blurb} · Lv ${lvl}`, cx, y + 80);
    cx += 210;
  }
  if (state.dockMessage) {
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(state.dockMessage, x + 16, y + 108);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4,8,20,0.5)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 72px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('STARLIGHT SURVEY', W / 2, 190);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Chart ten worlds. Mind the fuel. Bring back the story.', W / 2, 248);

  const w = 560;
  const h = 168;
  const x = (W - w) / 2;
  const y = 300;
  ctx.fillStyle = 'rgba(4,10,24,0.82)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125,215,255,0.4)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.fillStyle = '#7dd7ff';
  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOW TO FLY', x + 22, y + 26);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD / arrows — thrust with real drift', x + 22, y + 58);
  ctx.fillText('SPACE — hold to scan a world up close', x + 22, y + 84);
  ctx.fillText('Click a planet — autopilot plots the course', x + 22, y + 110);
  ctx.fillText('Dock at Aurelia Prime — refuel, sell ore, buy upgrades', x + 22, y + 136);

  const blink = 0.55 + 0.45 * Math.sin(state.simTime * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#8affc1';
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', W / 2, 530);
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4,8,20,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 48px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('❚❚ PAUSED', W / 2, H / 2 - 20);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press P to resume', W / 2, H / 2 + 30);
}

function drawSummary(ctx, state) {
  ctx.fillStyle = 'rgba(4,8,20,0.55)';
  ctx.fillRect(0, 0, W, H);
  const s = state.summary;
  const w = 680;
  const h = 500;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  ctx.fillStyle = 'rgba(4,10,24,0.92)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = s.reason === 'complete' ? '#ffd98a' : '#ff5a2a';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = s.reason === 'complete' ? '#ffd98a' : '#ff8a6b';
  ctx.font = 'bold 44px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(s.reason === 'complete' ? 'SURVEY COMPLETE' : 'STRANDED IN THE DARK', W / 2, y + 52);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    s.reason === 'complete'
      ? 'Every world charted. The Far Beacon answers. Time to go home a hero.'
      : 'Fuel gone, drift stopped, rescue far away. The survey ends here.',
    W / 2,
    y + 92,
  );

  // Grade, big.
  ctx.fillStyle = '#8affc1';
  ctx.font = 'bold 92px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`GRADE ${s.grade}`, W / 2, y + 180);

  const rows = [
    ['Worlds discovered', `${s.discoveries} / 10`],
    ['Credits earned', `${s.credits} CR`],
    ['Ore sold', `${s.oreSold} units`],
    ['Mission time', `T+ ${formatClock(s.elapsed)}`],
    ['Time bonus', `+${s.timeBonus}`],
  ];
  ctx.textAlign = 'left';
  let ry = y + 252;
  for (const [label, value] of rows) {
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '19px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(label, x + 60, ry);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = 'bold 19px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w - 60, ry);
    ctx.textAlign = 'left';
    ry += 32;
  }

  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`FINAL SCORE  ${s.score}`, W / 2, y + 436);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press R to survey again', W / 2, y + 472);
}

export function render(ctx, state) {
  drawBackground(ctx, state);
  for (const body of state.world.bodies) drawBody(ctx, state, body);
  drawNavLine(ctx, state);
  drawShip(ctx, state);
  drawScan(ctx, state);
  drawHud(ctx, state);
  drawLog(ctx, state);
  drawHints(ctx, state);
  drawBanner(ctx, state);
  drawDockPanel(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'paused') drawPaused(ctx);
  if (state.screen === 'summary') drawSummary(ctx, state);
}

export { computeScore };
