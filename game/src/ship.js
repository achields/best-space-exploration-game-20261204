// The survey ship: thrust and drift physics, fuel, hull, the cannon and the particle
// trail its engine leaves. The ship has no knowledge of planets or screens; it only flies,
// burns fuel and takes hits, and reports what happened as events.
import { SECTOR, SHIP } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_FUEL_EMPTY = 1;
export const EVENT_HULL_BREACH = 2;

export function createShip(start) {
  const ship = {
    x: start.x,
    y: start.y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    fireTimer: 0,
    invulnerable: 0,
    thrusting: false,
    dead: false,
  };

  function reset(startPoint) {
    ship.x = startPoint.x;
    ship.y = startPoint.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.fireTimer = 0;
    ship.invulnerable = 0;
    ship.thrusting = false;
    ship.dead = false;
  }

  /** One step: thrust in `direction` (screen axes), aim at `aimAngle`, maybe fire. */
  function step(dt, direction, aimAngle, firing, spawnBullet, spawnFlame) {
    let events = EVENT_NONE;
    ship.angle = aimAngle;
    ship.thrusting = false;
    const magnitude = Math.hypot(direction.x, direction.y);
    if (magnitude > 0 && ship.fuel > 0 && !ship.dead) {
      const nx = direction.x / magnitude;
      const ny = direction.y / magnitude;
      ship.vx += nx * SHIP.thrust * dt;
      ship.vy += ny * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelDrain * dt);
      ship.thrusting = true;
      if (ship.fuel === 0) events |= EVENT_FUEL_EMPTY;
      spawnFlame(ship.x - Math.cos(ship.angle) * 18, ship.y - Math.sin(ship.angle) * 18, nx, ny);
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The sector's edge is a soft wall: the ship bounces back inside, losing speed.
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > SECTOR.width - 40) { ship.x = SECTOR.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > SECTOR.height - 40) { ship.y = SECTOR.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

    if (ship.fireTimer > 0) ship.fireTimer -= dt;
    if (firing && ship.fireTimer <= 0 && !ship.dead) {
      ship.fireTimer = SHIP.fireCooldown;
      spawnBullet(
        ship.x + Math.cos(ship.angle) * 22,
        ship.y + Math.sin(ship.angle) * 22,
        Math.cos(ship.angle) * SHIP.bulletSpeed + ship.vx * 0.4,
        Math.sin(ship.angle) * SHIP.bulletSpeed + ship.vy * 0.4,
      );
    }
    if (ship.invulnerable > 0) ship.invulnerable -= dt;
    return events;
  }

  /** A hit from an asteroid, a drone bullet or a storm: hull falls, brief immunity follows. */
  function damage(amount) {
    if (ship.invulnerable > 0 || ship.dead) return false;
    ship.hull = Math.max(0, ship.hull - amount);
    ship.invulnerable = SHIP.invulnerable;
    if (ship.hull === 0) ship.dead = true;
    return true;
  }

  function refuel(amount) {
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + amount);
  }

  function repair(amount) {
    ship.hull = Math.min(SHIP.hullMax, ship.hull + amount);
  }

  return { ship, reset, step, damage, refuel, repair };
}
