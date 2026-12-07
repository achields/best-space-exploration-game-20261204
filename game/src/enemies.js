// Threats and their motion: pirate drones that chase and shoot, their bullets, and the
// asteroid belts that drift and tumble. Nothing here draws; the world asks these to move
// and to say what they hit.
import { ASTEROID, DRONE, SECTOR } from './config.js';

export function createThreats() {
  const bullets = [];
  const enemyBullets = [];
  const particles = [];

  function spawnBullet(x, y, vx, vy) {
    bullets.push({ x, y, vx, vy, life: 1.6 });
  }

  function spawnEnemyBullet(x, y, vx, vy) {
    enemyBullets.push({ x, y, vx, vy, life: 3 });
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: 0.5 + Math.random() * 0.6,
        maxLife: 1,
        colour,
        size: 1.5 + Math.random() * 2.5,
      });
    }
  }

  function flame(x, y, nx, ny) {
    particles.push({
      x, y,
      vx: -nx * 120 + (Math.random() - 0.5) * 60,
      vy: -ny * 120 + (Math.random() - 0.5) * 60,
      life: 0.28 + Math.random() * 0.2,
      maxLife: 0.48,
      colour: Math.random() < 0.5 ? '#ffb347' : '#5fd4ff',
      size: 2 + Math.random() * 2,
    });
  }

  function stepBullets(dt) {
    for (const bullet of bullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
    }
    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      if (bullets[i].life <= 0) bullets.splice(i, 1);
    }
    for (const bullet of enemyBullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
    }
    for (let i = enemyBullets.length - 1; i >= 0; i -= 1) {
      if (enemyBullets[i].life <= 0) enemyBullets.splice(i, 1);
    }
  }

  function stepParticles(dt) {
    for (const particle of particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.98;
      particle.vy *= 0.98;
      particle.life -= dt;
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      if (particles[i].life <= 0) particles.splice(i, 1);
    }
  }

  /** Drones chase the ship inside their range and shoot when close enough. */
  function stepDrones(dt, sector, ship) {
    for (const drone of sector.drones) {
      if (!drone.active) continue;
      const dx = ship.x - drone.x;
      const dy = ship.y - drone.y;
      const distance = Math.hypot(dx, dy);
      if (distance < DRONE.chaseRange && !ship.dead) {
        const nx = dx / (distance || 1);
        const ny = dy / (distance || 1);
        drone.vx += nx * DRONE.speed * 1.6 * dt;
        drone.vy += ny * DRONE.speed * 1.6 * dt;
        drone.angle = Math.atan2(dy, dx);
        drone.fireTimer -= dt;
        if (distance < DRONE.fireRange && drone.fireTimer <= 0) {
          drone.fireTimer = DRONE.fireCooldown;
          spawnEnemyBullet(
            drone.x + Math.cos(drone.angle) * 20,
            drone.y + Math.sin(drone.angle) * 20,
            Math.cos(drone.angle) * DRONE.bulletSpeed,
            Math.sin(drone.angle) * DRONE.bulletSpeed,
          );
        }
      } else {
        drone.vx *= 0.96;
        drone.vy *= 0.96;
      }
      const speed = Math.hypot(drone.vx, drone.vy);
      if (speed > DRONE.speed) {
        drone.vx = (drone.vx / speed) * DRONE.speed;
        drone.vy = (drone.vy / speed) * DRONE.speed;
      }
      drone.x += drone.vx * dt;
      drone.y += drone.vy * dt;
      drone.x = Math.max(40, Math.min(SECTOR.width - 40, drone.x));
      drone.y = Math.max(40, Math.min(SECTOR.height - 40, drone.y));
    }
  }

  /** Asteroids drift and tumble, wrapping softly at the sector's edge. */
  function stepAsteroids(dt, sector) {
    for (const rock of sector.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rotation += rock.spin * dt;
      if (rock.x < -60) rock.x = SECTOR.width + 60;
      if (rock.x > SECTOR.width + 60) rock.x = -60;
      if (rock.y < -60) rock.y = SECTOR.height + 60;
      if (rock.y > SECTOR.height + 60) rock.y = -60;
    }
  }

  /**
   * Resolve every collision this step. Returns a list of events the world reacts to:
   * { kind: 'rock' | 'drone-bullet' | 'drone-shot' | 'drone-dead', ... }.
   */
  function collide(sector, ship) {
    const events = [];
    const shipRadius = 16;
    for (const rock of sector.asteroids) {
      const dx = rock.x - ship.x;
      const dy = rock.y - ship.y;
      const distance = Math.hypot(dx, dy);
      if (distance < rock.radius + shipRadius) {
        events.push({ kind: 'rock', x: ship.x, y: ship.y, damage: ASTEROID.damage });
        // Bounce the ship away from the rock so it does not stick.
        const nx = dx / (distance || 1);
        const ny = dy / (distance || 1);
        ship.x -= nx * 8;
        ship.y -= ny * 8;
        ship.vx = -nx * 160;
        ship.vy = -ny * 160;
      }
    }
    for (let i = enemyBullets.length - 1; i >= 0; i -= 1) {
      const bullet = enemyBullets[i];
      const dx = bullet.x - ship.x;
      const dy = bullet.y - ship.y;
      if (Math.hypot(dx, dy) < shipRadius + 5) {
        enemyBullets.splice(i, 1);
        events.push({ kind: 'drone-bullet', x: bullet.x, y: bullet.y, damage: 8 });
      }
    }
    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      const bullet = bullets[i];
      let consumed = false;
      for (const drone of sector.drones) {
        if (!drone.active) continue;
        const dx = drone.x - bullet.x;
        const dy = drone.y - bullet.y;
        if (Math.hypot(dx, dy) < DRONE.radius + 6) {
          drone.hull -= 1;
          consumed = true;
          if (drone.hull <= 0) {
            drone.active = false;
            events.push({ kind: 'drone-dead', x: drone.x, y: drone.y });
          } else {
            events.push({ kind: 'drone-hit', x: drone.x, y: drone.y });
          }
          break;
        }
      }
      if (consumed) bullets.splice(i, 1);
    }
    return events;
  }

  return {
    bullets, enemyBullets, particles,
    spawnBullet, spawnEnemyBullet, burst, flame,
    stepBullets, stepParticles, stepDrones, stepAsteroids, collide,
  };
}
