// Staged screenshots: the same game, the same code, frozen at four moments a player
// would actually reach. Each scene is built by playing the real world forward — a seeded
// sector, real scans completing, real log lines — then painted twice, so the capture is a
// true render of the game's own code and never a composite.
import { createLog } from './log.js';
import { createWorldForSector } from './world.js';
import { SCREEN_PLAY, SCREEN_SECTOR, SCREEN_TITLE } from './render.js';
import { STEP } from './config.js';

const SILENT_AUDIO = { play() {}, unlock() {}, toggleMute() { return true; }, muted: true };

function fakeInput(direction, mouse) {
  return {
    thrustDirection: () => direction,
    firing: () => false,
    takeActions: () => 0,
    mouse: mouse ?? { x: 640, y: 360, inside: true },
  };
}

function flyForward(world, seconds, direction) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, fakeInput(direction), 0);
  }
}

function surveySiteNow(world, planetIndex, siteIndex) {
  const planet = world.sector.planets[planetIndex];
  const site = planet.sites[siteIndex];
  world.shipApi.ship.x = site.x + 40;
  world.shipApi.ship.y = site.y + 30;
  world.scanner.begin(site, planet);
  // Step the scan to completion through the real scan code.
  for (let i = 0; i < 120; i += 1) {
    const done = world.scanner.step(STEP, world.shipApi.ship.x, world.shipApi.ship.y);
    if (done) {
      world.state.resources[site.resource.key] += site.amount;
      const reward = 40 + site.amount;
      world.state.credits += reward;
      world.state.surveyed += 1;
      world.log.found(`Surveyed ${site.name} on ${planet.name}: +${site.amount} ${site.resource.label}, +${reward} cr`);
      world.showToast(`DISCOVERED: ${site.name}`, `${planet.name} — ${site.amount} ${site.resource.label} · +${reward} credits`);
      world.threats.burst(site.x, site.y, site.resource.colour, 26, 190);
      break;
    }
  }
}

function parkNearPlanet(world, planetIndex) {
  const planet = world.sector.planets[planetIndex];
  world.shipApi.ship.x = planet.x - planet.radius - 130;
  world.shipApi.ship.y = planet.y - 40;
  world.shipApi.ship.vx = 40;
  world.shipApi.ship.vy = 10;
  return planet;
}

/**
 * Stage one named scene. Returns { world, screen, best } for the renderer, with the
 * world already played into that moment.
 */
export function stageShot(name, seed) {
  const log = createLog();
  const audio = SILENT_AUDIO;

  if (name === 'start') {
    const world = createWorldForSector(seed, 1, null, log, audio);
    log.info('Survey ship Kepler Drift launched — sector 1 charted, 14 sites to survey.');
    return { world, screen: SCREEN_TITLE, best: 1240 };
  }

  if (name === 'play') {
    const world = createWorldForSector(seed, 1, null, log, audio);
    log.info('Survey ship Kepler Drift launched — sector 1 charted, 14 sites to survey.');
    surveySiteNow(world, 0, 0);
    surveySiteNow(world, 1, 1);
    surveySiteNow(world, 2, 0);
    parkNearPlanet(world, 3);
    world.shipApi.ship.fuel = 62;
    world.threats.burst(world.shipApi.ship.x + 60, world.shipApi.ship.y - 40, '#ffb347', 10, 120);
    flyForward(world, 0.6, { x: 1, y: 0 });
    return { world, screen: SCREEN_PLAY, best: 1240 };
  }

  if (name === 'scan') {
    const world = createWorldForSector(seed, 1, null, log, audio);
    log.info('Survey ship Kepler Drift launched — sector 1 charted, 14 sites to survey.');
    surveySiteNow(world, 0, 0);
    const planet = world.sector.planets[1];
    const site = planet.sites[0];
    world.shipApi.ship.x = site.x + 60;
    world.shipApi.ship.y = site.y + 20;
    world.scanner.begin(site, planet);
    // Advance the scan to 70% so the ring and progress read in the frame.
    for (let i = 0; i < 67; i += 1) {
      world.scanner.step(STEP, world.shipApi.ship.x, world.shipApi.ship.y);
    }
    world.state.credits = 480;
    world.threats.burst(site.x, site.y, '#5fd4ff', 8, 90);
    flyForward(world, 0.15, { x: 0, y: 0 });
    return { world, screen: SCREEN_PLAY, best: 1240 };
  }

  if (name === 'end') {
    const world = createWorldForSector(seed, 1, null, log, audio);
    log.info('Survey ship Kepler Drift launched — sector 1 charted, 14 sites to survey.');
    for (let p = 0; p < world.sector.planets.length; p += 1) {
      for (let s = 0; s < world.sector.planets[p].sites.length; s += 1) {
        surveySiteNow(world, p, s);
      }
    }
    world.sector.warpGate.open = true;
    world.state.warpReady = true;
    world.state.credits = 1860;
    parkNearPlanet(world, 0);
    return { world, screen: SCREEN_SECTOR, best: 1860 };
  }

  const world = createWorldForSector(seed, 1, null, log, audio);
  return { world, screen: SCREEN_PLAY, best: 0 };
}
