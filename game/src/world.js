// The world: one sector's whole state and its rules, with no drawing and no browser in
// it. It owns the sector, the ship, the scanner, the threats, the resources, the credits
// and the mission clock, and step() advances all of them one fixed step, returning what
// happened as events the screens react to.
import { DRONE, SECTOR, SHIP, STATION } from './config.js';
import { createRandom } from './random.js';
import { createSector, launchPoint } from './starMap.js';
import { createShip, EVENT_FUEL_EMPTY } from './ship.js';
import { createScanner, discoveryReward } from './scan.js';
import { createThreats } from './enemies.js';
import { ACTION_SCAN } from './input.js';

export const WORLD_NONE = 0;
export const WORLD_GAME_OVER = 1;
export const WORLD_WARP = 2;

export function createWorld(seed, sectorNumber, log, audio) {
  const random = createRandom(seed);
  const sector = createSector(random, sectorNumber);
  const start = launchPoint();
  const shipApi = createShip(start);
  const scanner = createScanner();
  const threats = createThreats();

  const state = {
    seed,
    sectorNumber,
    sector,
    ship: shipApi.ship,
    resources: { he3: 0, ore: 0, data: 0, bio: 0 },
    credits: 0,
    surveyed: 0,
    elapsed: 0,
    toast: null,
    toastTimer: 0,
    docked: false,
    lowFuelWarned: false,
    warpReady: false,
    warpTimer: 0,
  };

  function showToast(text, subtext) {
    state.toast = { text, subtext: subtext ?? '' };
    state.toastTimer = 3.2;
  }

  function surveySite(discovery) {
    const { site, planet } = discovery;
    state.resources[site.resource.key] += site.amount;
    const reward = discoveryReward(site);
    state.credits += reward;
    state.surveyed += 1;
    log.found(`Surveyed ${site.name} on ${planet.name}: +${site.amount} ${site.resource.label}, +${reward} cr`);
    showToast(`DISCOVERED: ${site.name}`, `${planet.name} — ${site.amount} ${site.resource.label} · +${reward} credits`);
    audio.play('discover');
    threats.burst(site.x, site.y, site.resource.colour, 26, 190);
    if (state.surveyed >= sector.totalSites && !state.warpReady) {
      state.warpReady = true;
      sector.warpGate.open = true;
      log.info('All sites surveyed — warp gate open at the north-east edge. Fly into it to jump.');
      showToast('SECTOR SURVEYED', 'Warp gate open — fly into the ring to jump to the next sector');
      audio.play('warp');
    }
  }

  function step(dt, input, actions) {
    let events = WORLD_NONE;
    state.elapsed += dt;
    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) state.toast = null;
    }

    const ship = shipApi.ship;
    // Aim the ship's nose at the mouse when it is over the canvas, else at its velocity.
    let aimAngle = ship.angle;
    if (input.mouse.inside) {
      aimAngle = Math.atan2(input.mouse.y - 360, input.mouse.x - 640);
    } else if (Math.hypot(ship.vx, ship.vy) > 30) {
      aimAngle = Math.atan2(ship.vy, ship.vx);
    }
    const direction = input.thrustDirection();
    const shipEvents = shipApi.step(dt, direction, aimAngle, input.firing(), threats.spawnBullet, threats.flame);
    if (shipEvents & EVENT_FUEL_EMPTY && !state.lowFuelWarned) {
      state.lowFuelWarned = true;
      log.warn('Fuel empty — drift to a station or a fuel cell. Thrust is offline.');
      showToast('FUEL EMPTY', 'Reach a station or a fuel cell to refuel');
      audio.play('warn');
    }
    if (ship.fuel > 5) state.lowFuelWarned = false;

    // Scan: E near a site starts one; the ring closes on its own.
    if (actions & ACTION_SCAN) {
      const near = scanner.nearestSite(sector, ship.x, ship.y);
      if (near) {
        scanner.begin(near.site, near.planet);
        audio.play('scan');
      }
    }
    const discovery = scanner.step(dt, ship.x, ship.y);
    if (discovery) surveySite(discovery);

    threats.stepDrones(dt, sector, ship);
    threats.stepAsteroids(dt, sector);
    threats.stepBullets(dt);
    threats.stepParticles(dt);

    for (const hit of threats.collide(sector, ship)) {
      if (hit.kind === 'rock' || hit.kind === 'drone-bullet') {
        if (shipApi.damage(hit.damage)) {
          log.warn(hit.kind === 'rock' ? `Hull breach: asteroid impact −${hit.damage} hull` : `Drone fire hit the hull −${hit.damage}`);
          threats.burst(hit.x, hit.y, '#ff6b5e', 18, 160);
          audio.play('hit');
          if (ship.dead) {
            events |= WORLD_GAME_OVER;
            audio.play('gameover');
          }
        }
      } else if (hit.kind === 'drone-dead') {
        state.credits += DRONE.salvage;
        log.info(`Drone destroyed — salvaged +${DRONE.salvage} credits`);
        threats.burst(hit.x, hit.y, '#ffa14d', 30, 220);
        audio.play('pickup');
      } else if (hit.kind === 'drone-hit') {
        threats.burst(hit.x, hit.y, '#ffd166', 8, 120);
      }
    }

    // Fuel cells drift in the void: fly through one to take it.
    for (const cell of sector.fuelCells) {
      if (cell.taken) continue;
      cell.pulse += dt * 2;
      const dx = cell.x - ship.x;
      const dy = cell.y - ship.y;
      if (Math.hypot(dx, dy) < 46) {
        cell.taken = true;
        shipApi.refuel(30);
        log.info('Fuel cell collected: +30 fuel');
        threats.burst(cell.x, cell.y, '#ffb347', 14, 140);
        audio.play('pickup');
      }
    }

    // Anomalies pay a bonus the first time the ship passes close.
    for (const anomaly of sector.anomalies) {
      if (anomaly.found) continue;
      const dx = anomaly.x - ship.x;
      const dy = anomaly.y - ship.y;
      if (Math.hypot(dx, dy) < 90) {
        anomaly.found = true;
        state.credits += anomaly.bonus;
        state.resources.data += 12;
        log.found(`Anomaly found: ${anomaly.name} — +${anomaly.bonus} credits, +12 Survey Data`);
        showToast(`ANOMALY: ${anomaly.name}`, `+${anomaly.bonus} credits · +12 Survey Data`);
        threats.burst(anomaly.x, anomaly.y, '#7be495', 24, 180);
        audio.play('discover');
      }
    }

    // Docking: slow near a station refuels the ship.
    state.docked = false;
    for (const station of sector.stations) {
      const dx = station.x - ship.x;
      const dy = station.y - ship.y;
      const distance = Math.hypot(dx, dy);
      if (distance < STATION.dockRange && Math.hypot(ship.vx, ship.vy) < 120) {
        state.docked = true;
        shipApi.refuel(STATION.refillPerSecond * dt);
        if (ship.fuel >= SHIP.fuelMax) {
          shipApi.repair(2 * dt);
        }
      }
    }

    // The warp gate, once open, jumps the mission to the next sector.
    if (sector.warpGate.open) {
      const gate = sector.warpGate;
      const dx = gate.x - ship.x;
      const dy = gate.y - ship.y;
      if (Math.hypot(dx, dy) < gate.radius) {
        events |= WORLD_WARP;
      }
    }

    return events;
  }

  /** The next sector keeps the haul and the credits, refuels halfway, and re-seeds. */
  function nextSector() {
    const keep = {
      resources: { ...state.resources },
      credits: state.credits,
      elapsed: state.elapsed,
    };
    return keep;
  }

  return { state, sector, shipApi, scanner, threats, log, step, nextSector, showToast };
}

/** Build a fresh world for a sector, carrying the haul forward from the last one. */
export function createWorldForSector(seed, sectorNumber, carry, log, audio) {
  const world = createWorld(seed, sectorNumber, log, audio);
  if (carry) {
    world.state.resources = { ...carry.resources };
    world.state.credits = carry.credits;
    world.state.elapsed = carry.elapsed;
    world.shipApi.ship.fuel = Math.max(world.shipApi.ship.fuel, 50);
  }
  return world;
}
