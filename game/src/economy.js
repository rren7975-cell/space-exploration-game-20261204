// Starlight Survey — credits, cargo and upgrades. One job: the money.
// Credits come from discoveries; cargo (Ferrum ore) is sold at the home
// station; upgrades are bought while docked and change how the ship flies.
import { CONFIG } from './config.js';

export const UPGRADES = [
  {
    id: 'tank', key: '1', name: 'Extended Tanks',
    blurb: '+50 max fuel',
    cost: () => CONFIG.upgradeCosts.tank,
  },
  {
    id: 'scanner', key: '2', name: 'Deep Scanner',
    blurb: 'scan 30% faster, +60 range',
    cost: () => CONFIG.upgradeCosts.scanner,
  },
  {
    id: 'engine', key: '3', name: 'Ion Engine',
    blurb: '+25% thrust',
    cost: () => CONFIG.upgradeCosts.engine,
  },
];

export function createEconomy() {
  return {
    credits: CONFIG.startingCredits,
    cargo: 0, // units of Ferrum ore
    upgrades: { tank: 0, scanner: 0, engine: 0 },
  };
}

export function upgradeLevel(economy, id) {
  return economy.upgrades[id] || 0;
}

// Buy one level of an upgrade. Returns a message for the log, or null.
export function buyUpgrade(economy, id) {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def) return null;
  if (upgradeLevel(economy, id) >= CONFIG.upgradeMaxLevel) {
    return `${def.name} already at max level.`;
  }
  const cost = def.cost() * (upgradeLevel(economy, id) + 1);
  if (economy.credits < cost) {
    return `Not enough credits for ${def.name} (${cost} CR).`;
  }
  economy.credits -= cost;
  economy.upgrades[id] += 1;
  return `${def.name} installed — level ${economy.upgrades[id]}. (${cost} CR)`;
}

// Selling happens automatically while docked at Aurelia Prime.
// Returns credits earned, 0 when there is nothing to sell.
export function sellCargo(economy) {
  if (economy.cargo <= 0) return 0;
  const earned = economy.cargo * CONFIG.oreValueCredits;
  economy.credits += earned;
  economy.cargo = 0;
  return earned;
}
