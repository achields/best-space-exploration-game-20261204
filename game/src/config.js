// Every tuning number and colour in one place. The viewport is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The survey sector itself is much larger: the camera follows the ship through it.
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The sector the ship explores: planets, stations, belts and sites live inside it. */
export const SECTOR = { width: 6400, height: 4200 };

export const SHIP = {
  radius: 16,
  thrust: 520,
  brake: 0.9,
  drag: 0.35,
  maxSpeed: 460,
  fuelDrain: 5.5,
  fuelMax: 100,
  hullMax: 100,
  fireCooldown: 0.22,
  bulletSpeed: 640,
  bulletDamage: 1,
  invulnerable: 1.2,
};

export const SCAN = {
  range: 170,
  seconds: 1.6,
  creditBase: 40,
};

export const DRONE = {
  radius: 14,
  speed: 190,
  chaseRange: 560,
  fireRange: 420,
  fireCooldown: 1.6,
  bulletSpeed: 300,
  hull: 2,
  salvage: 25,
};

export const ASTEROID = {
  minRadius: 14,
  maxRadius: 46,
  maxSpeed: 26,
  damage: 14,
};

export const STATION = { radius: 46, dockRange: 110, refillPerSecond: 26 };

/** Seconds of mission time per sector level, and how difficulty grows per sector. */
export const PROGRESS = {
  planetsPerSector: 7,
  sitesPerPlanet: 2,
  dronesPerSector: 4,
  asteroidsPerSector: 26,
  fuelCellsPerSector: 8,
  anomaliesPerSector: 3,
  droneBonusPerSector: 1,
  asteroidBonusPerSector: 4,
};

export const PALETTE = {
  backdrop: '#05070f',
  nebulaA: '#1b2a5e',
  nebulaB: '#4b1e5e',
  nebulaC: '#0e3a3a',
  panel: 'rgba(10, 16, 32, 0.78)',
  panelBorder: '#2e4a7a',
  text: '#e8f0ff',
  muted: '#93a5c4',
  accent: '#5fd4ff',
  gold: '#f2c94c',
  green: '#7be495',
  red: '#ff6b5e',
  orange: '#ffa14d',
  fuel: '#ffb347',
  hull: '#7be495',
  scan: '#5fd4ff',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_MONO = '"SF Mono", "Cascadia Code", Consolas, monospace';

export const BEST_KEY = 'kepler-drift.best';
export const CREDITS_KEY = 'kepler-drift.credits';
