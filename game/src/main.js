// Boot and the one loop: input is read once a frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over and the
// sector-complete jump. ?seed=N fixes the sector. ?shot=start|play|scan|end (with
// &seed=N) stages that scene instead of running the loop, snaps the camera to it,
// paints a few frames and sets window.__shotReady for a screenshot.
import { BEST_KEY, CREDITS_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createLog } from './log.js';
import { createAudio } from './audio.js';
import { createWorldForSector, WORLD_GAME_OVER, WORLD_WARP } from './world.js';
import { createInput, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SECTOR, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
/** Seconds the sector-complete screen shows before the jump. */
const SECTOR_PAUSE = 2.6;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, seed);
  // Snap the camera at once: a headless capture may only paint a few frames, so the
  // camera's easing would otherwise leave the ship off-centre in the shot.
  if (scene.screen === SCREEN_TITLE) {
    renderer.snapCamera(scene.world.sector.star.x - 200, scene.world.sector.star.y - 80);
  } else {
    renderer.snapCamera(scene.world.shipApi.ship.x, scene.world.shipApi.ship.y);
  }
  let painted = 0;
  // Paint a few frames so particles and the scan ring settle, then signal readiness.
  function paint() {
    renderer.draw(scene, performance.now());
    painted += 1;
    if (painted < 8) requestAnimationFrame(paint);
    else {
      if (params.get('debug')) {
        const s = scene.world.shipApi.ship;
        document.title = `shot-ready ship=${Math.round(s.x)},${Math.round(s.y)} cam=${Math.round(renderer.camera.x)},${Math.round(renderer.camera.y)}`;
      } else {
        document.title = 'shot-ready';
      }
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const log = createLog();
  const audio = createAudio();
  const input = createInput(canvas);
  let world = createWorldForSector(seed, 1, null, log, audio);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let sectorTimer = 0;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    log.clear();
    world = createWorldForSector(seed, 1, null, log, audio);
    log.info('Survey ship Kepler Drift launched — sector 1 charted, sites to survey.');
    screen = SCREEN_PLAY;
    announce('Playing. Survey every site, watch your fuel.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.credits > best) {
      best = world.state.credits;
      saveBest(best);
    }
    try {
      window.localStorage.setItem(CREDITS_KEY, String(world.state.credits));
    } catch {
      // Best-effort only.
    }
    announce(`Mission lost. ${world.state.credits} credits, ${world.state.surveyed} sites surveyed.`);
  }

  function jumpSector() {
    screen = SCREEN_SECTOR;
    sectorTimer = SECTOR_PAUSE;
    announce(`Sector ${world.state.sectorNumber} surveyed. Jumping to the next sector.`);
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += frameDt;
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_SECTOR) {
      sectorTimer -= frameDt;
      if (sectorTimer <= 0) {
        const carry = world.nextSector();
        const nextSeed = Math.floor(createRandom(seed + world.state.sectorNumber * 7919)() * 4294967296);
        world = createWorldForSector(nextSeed, world.state.sectorNumber + 1, carry, log, audio);
        log.info(`Jumped to sector ${world.state.sectorNumber} — new worlds to chart.`);
        screen = SCREEN_PLAY;
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const events = world.step(STEP, input, actions);
        accumulator -= STEP;
        if (events & WORLD_GAME_OVER) {
          endGame();
          break;
        }
        if (events & WORLD_WARP) {
          jumpSector();
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw({ world, screen, best }, now);
  }

  // Leaving the tab pauses a running game rather than letting drones close in unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Kepler Drift. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
