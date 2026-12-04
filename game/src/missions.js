// Starlight Survey — missions and the survey summary. One job: the arc.
// Three chained objectives turn wandering into a route: survey three worlds,
// chart the anomaly, reach the far beacon. Finishing all three ends the run
// with a score and a grade; running dry strands the ship.
import { CONFIG } from './config.js';

export function createMissions() {
  return {
    objectives: [
      {
        id: 'survey3', text: 'Survey 3 worlds',
        done: false,
        test: (state) => state.discoveries >= 3,
        bonus: 50,
      },
      {
        id: 'anomaly', text: 'Chart the anomaly (The Maw)',
        done: false,
        test: (state) => state.world.bodies.find((b) => b.id === 'maw').scanned,
        bonus: 100,
      },
      {
        id: 'beacon', text: 'Reach the Far Beacon',
        done: false,
        test: (state) => state.world.bodies.find((b) => b.id === 'beacon').scanned,
        bonus: 150,
      },
    ],
    complete: false,
    stranded: false,
  };
}

// Check objectives against live state. Returns newly completed objectives.
export function updateMissions(missions, state) {
  const fresh = [];
  for (const obj of missions.objectives) {
    if (!obj.done && obj.test(state)) {
      obj.done = true;
      state.economy.credits += obj.bonus;
      fresh.push(obj);
    }
  }
  if (!missions.complete && missions.objectives.every((o) => o.done)) {
    missions.complete = true;
  }
  return fresh;
}

export function computeScore(state) {
  const timeBonus = Math.max(0, CONFIG.missionClockParSeconds - Math.floor(state.elapsed));
  return (
    state.discoveries * CONFIG.discoveryScore +
    state.economy.credits +
    state.economy.cargo * CONFIG.oreValueCredits +
    timeBonus
  );
}

export function gradeFor(score) {
  if (score >= CONFIG.gradeThresholds.S) return 'S';
  if (score >= CONFIG.gradeThresholds.A) return 'A';
  if (score >= CONFIG.gradeThresholds.B) return 'B';
  return 'C';
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
