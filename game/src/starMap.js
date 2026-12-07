// The sector: everything the ship can find, generated once per sector from a seed. A star
// anchors the map, planets carry survey sites, stations refuel, asteroid belts and pirate
// drones threaten, and anomalies hide bonus salvage. Positions are spread so no two planets
// crowd each other, and the ship always starts clear of danger.
import { ASTEROID, DRONE, PROGRESS, SECTOR, STATION } from './config.js';
import { planetName, siteName, anomalyName, stationName } from './names.js';
import { randomInt, randomPick, randomRange } from './random.js';

const PLANET_STYLES = [
  { base: '#c96a3b', band: '#e8a05c', atmo: '#ff9a5c', ring: false, name: 'rust' },
  { base: '#3b7dc9', band: '#6fa8e8', atmo: '#7ec8ff', ring: false, name: 'ocean' },
  { base: '#7a4fb5', band: '#a67fd6', atmo: '#c09aff', ring: true, name: 'violet' },
  { base: '#4fae7d', band: '#8fd6ae', atmo: '#a5ecc8', ring: false, name: 'verdant' },
  { base: '#c9b23b', band: '#e8d47a', atmo: '#ffe98a', ring: true, name: 'desert' },
  { base: '#b53b4f', band: '#d66a7a', atmo: '#ff8a9a', ring: false, name: 'crimson' },
  { base: '#8a97a8', band: '#b8c4d4', atmo: '#d5e2f2', ring: false, name: 'pale' },
];

const RESOURCES = [
  { key: 'he3', label: 'Helium-3', unit: 'units', colour: '#5fd4ff' },
  { key: 'ore', label: 'Titanium Ore', unit: 'tonnes', colour: '#f2c94c' },
  { key: 'data', label: 'Survey Data', unit: 'records', colour: '#7be495' },
  { key: 'bio', label: 'Bio Samples', unit: 'vials', colour: '#ffa14d' },
];

function farFromOthers(x, y, placed, minDistance) {
  for (const point of placed) {
    const dx = point.x - x;
    const dy = point.y - y;
    if (dx * dx + dy * dy < minDistance * minDistance) return false;
  }
  return true;
}

export function createSector(random, sectorNumber) {
  const placed = [];
  const planets = [];
  const takenNames = new Set();

  // The star sits near the sector's heart; everything orbits its light.
  const star = {
    x: SECTOR.width * 0.5 + randomRange(random, -300, 300),
    y: SECTOR.height * 0.45 + randomRange(random, -200, 200),
    radius: 150,
  };
  placed.push({ x: star.x, y: star.y });

  for (let i = 0; i < PROGRESS.planetsPerSector; i += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 60; tries += 1) {
      x = randomRange(random, 420, SECTOR.width - 420);
      y = randomRange(random, 380, SECTOR.height - 380);
      if (farFromOthers(x, y, placed, 780)) break;
    }
    placed.push({ x, y });
    const style = randomPick(random, PLANET_STYLES);
    const radius = randomInt(random, 52, 96);
    const sites = [];
    for (let s = 0; s < PROGRESS.sitesPerPlanet; s += 1) {
      const angle = randomRange(random, 0, Math.PI * 2);
      const distance = radius + randomRange(random, 60, 120);
      sites.push({
        id: `${i}-${s}`,
        name: siteName(random),
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        resource: randomPick(random, RESOURCES),
        amount: randomInt(random, 18, 46),
        surveyed: false,
      });
    }
    planets.push({ id: i, name: planetName(random, takenNames), x, y, radius, style, sites });
  }

  const stations = [];
  for (let i = 0; i < 2; i += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 60; tries += 1) {
      x = randomRange(random, 420, SECTOR.width - 420);
      y = randomRange(random, 380, SECTOR.height - 380);
      if (farFromOthers(x, y, placed, 700)) break;
    }
    placed.push({ x, y });
    stations.push({ id: i, name: stationName(random, i), x, y, radius: STATION.radius });
  }

  const asteroidCount = PROGRESS.asteroidsPerSector + PROGRESS.asteroidBonusPerSector * (sectorNumber - 1);
  const asteroids = [];
  for (let i = 0; i < asteroidCount; i += 1) {
    const angle = randomRange(random, 0, Math.PI * 2);
    const speed = randomRange(random, 4, ASTEROID.maxSpeed);
    asteroids.push({
      x: randomRange(random, 200, SECTOR.width - 200),
      y: randomRange(random, 200, SECTOR.height - 200),
      radius: randomRange(random, ASTEROID.minRadius, ASTEROID.maxRadius),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spin: randomRange(random, -0.6, 0.6),
      rotation: randomRange(random, 0, Math.PI * 2),
      seed: random(),
    });
  }

  const droneCount = PROGRESS.dronesPerSector + PROGRESS.droneBonusPerSector * (sectorNumber - 1);
  const drones = [];
  for (let i = 0; i < droneCount; i += 1) {
    drones.push({
      x: randomRange(random, 600, SECTOR.width - 600),
      y: randomRange(random, 600, SECTOR.height - 600),
      vx: 0,
      vy: 0,
      hull: DRONE.hull,
      fireTimer: randomRange(random, 0.5, 1.5),
      angle: 0,
      active: true,
    });
  }

  const fuelCells = [];
  for (let i = 0; i < PROGRESS.fuelCellsPerSector; i += 1) {
    fuelCells.push({
      x: randomRange(random, 300, SECTOR.width - 300),
      y: randomRange(random, 300, SECTOR.height - 300),
      taken: false,
      pulse: randomRange(random, 0, Math.PI * 2),
    });
  }

  const anomalies = [];
  for (let i = 0; i < PROGRESS.anomaliesPerSector; i += 1) {
    anomalies.push({
      x: randomRange(random, 400, SECTOR.width - 400),
      y: randomRange(random, 400, SECTOR.height - 400),
      name: anomalyName(random),
      found: false,
      bonus: randomInt(random, 60, 140),
    });
  }

  // The warp gate appears only once the sector is fully surveyed.
  const warpGate = {
    x: SECTOR.width - 260,
    y: 260,
    open: false,
    radius: 70,
  };

  const totalSites = planets.reduce((sum, planet) => sum + planet.sites.length, 0);
  return { star, planets, stations, asteroids, drones, fuelCells, anomalies, warpGate, totalSites };
}

/** The ship's launch point: clear water near the sector's south-west corner. */
export function launchPoint() {
  return { x: 420, y: SECTOR.height - 420 };
}
