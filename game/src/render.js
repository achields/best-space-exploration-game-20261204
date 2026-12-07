// The renderer: everything the player sees, painted on one canvas. A parallax starfield
// and nebulae behind a camera that follows the ship, planets with bands and rings, the
// ship with its engine flame, scan rings, particles, and the whole interface: fuel and
// hull, credits and resources, the minimap, the discovery log, toasts and the screens.
import { PALETTE, SECTOR, VIEW } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_SECTOR = 4;

const MINIMAP = { x: VIEW.width - 224, y: 16, width: 208, height: 136 };

function formatTime(seconds) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  // Star layers, fixed per page load: three depths of parallax over the sector.
  const layers = [];
  const layerRandom = createRandom(20261204);
  for (let layer = 0; layer < 3; layer += 1) {
    const stars = [];
    const count = 160 + layer * 120;
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: layerRandom() * SECTOR.width,
        y: layerRandom() * SECTOR.height,
        size: 0.8 + layerRandom() * (1.4 + layer * 0.9),
        bright: 0.5 + layerRandom() * 0.5,
        tint: layerRandom() < 0.12 ? '#ffd9a0' : layerRandom() < 0.24 ? '#a0c8ff' : '#ffffff',
      });
    }
    layers.push({ depth: 0.15 + layer * 0.25, stars });
  }

  // Nebula blobs, fixed in world space, drawn faintly behind everything.
  const nebulae = [];
  const nebulaRandom = createRandom(777);
  const nebulaColours = [PALETTE.nebulaA, PALETTE.nebulaB, PALETTE.nebulaC];
  for (let i = 0; i < 12; i += 1) {
    nebulae.push({
      x: nebulaRandom() * SECTOR.width,
      y: nebulaRandom() * SECTOR.height,
      radius: 480 + nebulaRandom() * 620,
      colour: nebulaColours[i % nebulaColours.length],
    });
  }

  const camera = { x: 0, y: 0 };

  function updateCamera(targetX, targetY, dt) {
    const wantX = Math.max(0, Math.min(SECTOR.width - VIEW.width, targetX - VIEW.width / 2));
    const wantY = Math.max(0, Math.min(SECTOR.height - VIEW.height, targetY - VIEW.height / 2));
    const snap = 1 - Math.exp(-5 * dt);
    camera.x += (wantX - camera.x) * snap;
    camera.y += (wantY - camera.y) * snap;
  }

  /** Jump the camera to a target at once (staged screenshots need no easing). */
  function snapCamera(targetX, targetY) {
    camera.x = Math.max(0, Math.min(SECTOR.width - VIEW.width, targetX - VIEW.width / 2));
    camera.y = Math.max(0, Math.min(SECTOR.height - VIEW.height, targetY - VIEW.height / 2));
  }

  function drawBackground() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const nebula of nebulae) {
      const nx = nebula.x - camera.x * 0.4;
      const ny = nebula.y - camera.y * 0.4;
      if (nx < -nebula.radius || nx > VIEW.width + nebula.radius || ny < -nebula.radius || ny > VIEW.height + nebula.radius) continue;
      const gradient = ctx.createRadialGradient(nx, ny, 0, nx, ny, nebula.radius);
      gradient.addColorStop(0, nebula.colour + '88');
      gradient.addColorStop(1, nebula.colour + '00');
      ctx.fillStyle = gradient;
      ctx.fillRect(nx - nebula.radius, ny - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
    for (const layer of layers) {
      for (const star of layer.stars) {
        const sx = star.x - camera.x * layer.depth;
        const sy = star.y - camera.y * layer.depth;
        if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
        ctx.globalAlpha = star.bright;
        ctx.fillStyle = star.tint;
        ctx.fillRect(sx, sy, star.size, star.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(star) {
    const x = star.x - camera.x;
    const y = star.y - camera.y;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, star.radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
    glow.addColorStop(0.25, 'rgba(255, 170, 80, 0.35)');
    glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - star.radius * 3.2, y - star.radius * 3.2, star.radius * 6.4, star.radius * 6.4);
    const core = ctx.createRadialGradient(x, y, 0, x, y, star.radius);
    core.addColorStop(0, '#fff6d8');
    core.addColorStop(0.6, '#ffd27a');
    core.addColorStop(1, '#ff9a3d');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlanet(planet, now) {
    const x = planet.x - camera.x;
    const y = planet.y - camera.y;
    if (x < -planet.radius * 2 || x > VIEW.width + planet.radius * 2 || y < -planet.radius * 2 || y > VIEW.height + planet.radius * 2) return;
    if (planet.style.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(220, 200, 160, 0.55)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const gradient = ctx.createRadialGradient(x - planet.radius * 0.35, y - planet.radius * 0.4, planet.radius * 0.1, x, y, planet.radius);
    gradient.addColorStop(0, planet.style.band);
    gradient.addColorStop(0.55, planet.style.base);
    gradient.addColorStop(1, '#0a0d18');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
    ctx.fill();
    // Bands across the disc, clipped to it.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = planet.style.band;
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillRect(x - planet.radius, y + i * planet.radius * 0.34 - 5, planet.radius * 2, 10);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // Atmosphere rim.
    ctx.strokeStyle = planet.style.atmo;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Name label.
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(planet.name.toUpperCase(), x, y - planet.radius - 12);
    // Survey site markers.
    for (const site of planet.sites) {
      const sx = site.x - camera.x;
      const sy = site.y - camera.y;
      if (site.surveyed) {
        ctx.strokeStyle = PALETTE.green;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = PALETTE.green;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const pulse = 0.55 + 0.45 * Math.sin(now / 280 + site.x);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.PI / 4);
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 2;
        ctx.strokeRect(-6, -6, 12, 12);
        ctx.restore();
        ctx.globalAlpha = 1;
        ctx.font = '11px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = PALETTE.gold;
        ctx.fillText(site.name, sx, sy - 14);
      }
    }
  }

  function drawStation(station, now) {
    const x = station.x - camera.x;
    const y = station.y - camera.y;
    if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
    const blink = 0.6 + 0.4 * Math.sin(now / 400);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, station.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#16233d';
    ctx.beginPath();
    ctx.arc(x, y, station.radius - 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dfe9ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 22, y);
    ctx.lineTo(x + 22, y);
    ctx.moveTo(x, y - 22);
    ctx.lineTo(x, y + 22);
    ctx.stroke();
    ctx.fillStyle = `rgba(95, 212, 255, ${blink})`;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`${station.name.toUpperCase()} · REFUEL`, x, y + station.radius + 16);
  }

  function drawAsteroid(rock) {
    const x = rock.x - camera.x;
    const y = rock.y - camera.y;
    if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.rotation);
    ctx.fillStyle = '#6b6f7d';
    ctx.strokeStyle = '#9aa0b0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const points = 8;
    for (let i = 0; i < points; i += 1) {
      const angle = (i / points) * Math.PI * 2;
      const wobble = 0.78 + 0.22 * Math.sin(rock.seed * 40 + i * 2.7);
      const px = Math.cos(angle) * rock.radius * wobble;
      const py = Math.sin(angle) * rock.radius * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDrone(drone) {
    const x = drone.x - camera.x;
    const y = drone.y - camera.y;
    if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(drone.angle);
    ctx.fillStyle = '#c23b4e';
    ctx.strokeStyle = '#ff8a9a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff6b5e';
    ctx.beginPath();
    ctx.arc(2, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(ship, now) {
    const x = ship.x - camera.x;
    const y = ship.y - camera.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flicker = 14 + Math.random() * 12;
      const flame = ctx.createLinearGradient(0, 10, 0, 10 + flicker + 14);
      flame.addColorStop(0, '#fff3b0');
      flame.addColorStop(0.5, '#ffb347');
      flame.addColorStop(1, 'rgba(255, 107, 94, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-6, 10);
      ctx.lineTo(0, 10 + flicker + 14);
      ctx.lineTo(6, 10);
      ctx.closePath();
      ctx.fill();
    }
    if (ship.invulnerable > 0 && Math.floor(now / 90) % 2 === 0) ctx.globalAlpha = 0.45;
    const body = ctx.createLinearGradient(0, -20, 0, 14);
    body.addColorStop(0, '#dfe9ff');
    body.addColorStop(0.5, '#7fa8e8');
    body.addColorStop(1, '#2e4a7a');
    ctx.fillStyle = body;
    ctx.strokeStyle = '#bcd6ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(11, 8);
    ctx.lineTo(5, 13);
    ctx.lineTo(0, 9);
    ctx.lineTo(-5, 13);
    ctx.lineTo(-11, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5fd4ff';
    ctx.beginPath();
    ctx.arc(0, -6, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawScanRing(scanner, now) {
    const target = scanner.currentTarget();
    if (!target) return;
    const x = target.site.x - camera.x;
    const y = target.site.y - camera.y;
    const fraction = scanner.fraction();
    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 26 + fraction * 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + fraction * Math.PI * 2);
    ctx.stroke();
    const pulse = 0.5 + 0.5 * Math.sin(now / 120);
    ctx.globalAlpha = pulse * 0.5;
    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, 44 + fraction * 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.scan;
    ctx.fillText(`SCANNING ${target.site.name.toUpperCase()} ${Math.floor(fraction * 100)}%`, x, y - 48);
  }

  function drawGate(gate, now) {
    if (!gate.open) return;
    const x = gate.x - camera.x;
    const y = gate.y - camera.y;
    const spin = now / 900;
    ctx.save();
    ctx.translate(x, y);
    for (let i = 0; i < 3; i += 1) {
      ctx.rotate(spin * (i % 2 === 0 ? 1 : -1) * 0.4);
      ctx.strokeStyle = i === 0 ? '#5fd4ff' : i === 1 ? '#b07fff' : '#7be495';
      ctx.globalAlpha = 0.8 - i * 0.2;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, gate.radius - i * 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, gate.radius - 30);
    core.addColorStop(0, 'rgba(127, 255, 212, 0.5)');
    core.addColorStop(1, 'rgba(127, 255, 212, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, gate.radius - 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7fffd4';
    ctx.fillText('WARP GATE — FLY IN TO JUMP', x, y - gate.radius - 14);
  }

  function drawOffscreenMarkers(world, now) {
    const ship = world.shipApi.ship;
    const targets = [];
    for (const planet of world.sector.planets) {
      for (const site of planet.sites) {
        if (!site.surveyed) targets.push({ x: site.x, y: site.y, colour: PALETTE.gold, label: site.name });
      }
    }
    if (world.sector.warpGate.open) {
      targets.push({ x: world.sector.warpGate.x, y: world.sector.warpGate.y, colour: '#7fffd4', label: 'Warp Gate' });
    }
    if (targets.length === 0) return;
    let nearest = null;
    let nearestDistance = Infinity;
    for (const target of targets) {
      const dx = target.x - ship.x;
      const dy = target.y - ship.y;
      const distance = Math.hypot(dx, dy);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = target;
      }
    }
    if (!nearest) return;
    const sx = nearest.x - camera.x;
    const sy = nearest.y - camera.y;
    if (sx > 40 && sx < VIEW.width - 40 && sy > 40 && sy < VIEW.height - 40) return;
    const cx = Math.max(30, Math.min(VIEW.width - 30, sx));
    const cy = Math.max(30, Math.min(VIEW.height - 30, sy));
    const angle = Math.atan2(sy - cy, sx - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(now / 300);
    ctx.fillStyle = nearest.colour;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-6, -8);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = nearest.colour;
    ctx.fillText(`${nearest.label} · ${Math.round(nearestDistance)}u`, cx, cy + 24);
  }

  function drawBar(x, y, width, label, fraction, colour, text) {
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(label, x, y - 5);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, width, 10);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * width, 10);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'right';
    ctx.fillText(text, x + width + 4, y + 9);
    ctx.textAlign = 'left';
  }

  function drawHud(world, best) {
    const state = world.state;
    const ship = world.shipApi.ship;
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(12, 12, 300, 96, 10);
    ctx.fill();
    ctx.stroke();
    drawBar(24, 40, 160, 'FUEL', ship.fuel / 100, ship.fuel < 25 ? PALETTE.red : PALETTE.fuel, `${Math.round(ship.fuel)}`);
    drawBar(24, 66, 160, 'HULL', ship.hull / 100, ship.hull < 30 ? PALETTE.red : PALETTE.hull, `${Math.round(ship.hull)}`);
    ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`${state.credits} CR`, 24, 100);
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`BEST ${best} CR`, 150, 98);

    // Resources and mission progress, top centre.
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 210, 12, 420, 56, 10);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`SECTOR ${state.sectorNumber}  ·  SITES ${state.surveyed}/${state.sector.totalSites}  ·  ${formatTime(state.elapsed)}`, VIEW.width / 2, 34);
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    const resources = state.resources;
    ctx.fillStyle = '#5fd4ff';
    ctx.fillText(`He-3 ${resources.he3}`, VIEW.width / 2 - 150, 56);
    ctx.fillStyle = '#f2c94c';
    ctx.fillText(`Ore ${resources.ore}`, VIEW.width / 2 - 50, 56);
    ctx.fillStyle = '#7be495';
    ctx.fillText(`Data ${resources.data}`, VIEW.width / 2 + 50, 56);
    ctx.fillStyle = '#ffa14d';
    ctx.fillText(`Bio ${resources.bio}`, VIEW.width / 2 + 150, 56);
    ctx.textAlign = 'left';

    drawMinimap(world);

    // Discovery log, bottom left.
    const lines = world.log.last(5);
    if (lines.length > 0) {
      ctx.fillStyle = PALETTE.panel;
      const height = 28 + lines.length * 18;
      ctx.beginPath();
      ctx.roundRect(12, VIEW.height - 12 - height, 430, height, 10);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('MISSION LOG', 24, VIEW.height - height + 4);
      ctx.font = '12px "Segoe UI", system-ui, sans-serif';
      lines.forEach((entry, index) => {
        ctx.fillStyle = entry.kind === 'found' ? PALETTE.green : entry.kind === 'warn' ? PALETTE.red : PALETTE.text;
        ctx.fillText(entry.text, 24, VIEW.height - height + 26 + index * 18);
      });
    }

    // Controls hint, bottom right.
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WASD / arrows — thrust    ·    Mouse — aim, click — fire', VIEW.width - 16, VIEW.height - 34);
    ctx.fillText('E — scan site    ·    P — pause    ·    M — sound', VIEW.width - 16, VIEW.height - 18);
    ctx.textAlign = 'left';

    // Docked notice.
    if (state.docked) {
      ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText('DOCKED — REFUELLING', VIEW.width / 2, VIEW.height - 84);
      ctx.textAlign = 'left';
    }

    // Toast: the discovery that just landed.
    if (state.toast) {
      const alpha = Math.min(1, state.toastTimer / 0.8);
      ctx.globalAlpha = alpha;
      ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(state.toast.text, VIEW.width / 2, 108);
      ctx.font = '15px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(state.toast.subtext, VIEW.width / 2, 132);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }
  }

  function drawMinimap(world) {
    const scaleX = MINIMAP.width / SECTOR.width;
    const scaleY = MINIMAP.height / SECTOR.height;
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(MINIMAP.x, MINIMAP.y, MINIMAP.width, MINIMAP.height, 8);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.rect(MINIMAP.x, MINIMAP.y, MINIMAP.width, MINIMAP.height);
    ctx.clip();
    const toMap = (x, y) => [MINIMAP.x + x * scaleX, MINIMAP.y + y * scaleY];
    const [starX, starY] = toMap(world.sector.star.x, world.sector.star.y);
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(starX, starY, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const planet of world.sector.planets) {
      const [px, py] = toMap(planet.x, planet.y);
      ctx.fillStyle = planet.style.base;
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
      for (const site of planet.sites) {
        if (site.surveyed) continue;
        const [sx, sy] = toMap(site.x, site.y);
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      }
    }
    for (const station of world.sector.stations) {
      const [sx, sy] = toMap(station.x, station.y);
      ctx.strokeStyle = PALETTE.accent;
      ctx.strokeRect(sx - 3, sy - 3, 6, 6);
    }
    const ship = world.shipApi.ship;
    const [shipX, shipY] = toMap(ship.x, ship.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(shipX, shipY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('SECTOR MAP', MINIMAP.x + 6, MINIMAP.y + MINIMAP.height + 13);
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(3, 6, 14, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 330, 150, 660, 360, 14);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '800 44px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(title, VIEW.width / 2, 220);
    ctx.font = '15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = PALETTE.text;
    lines.forEach((line, index) => {
      ctx.fillText(line, VIEW.width / 2, 262 + index * 26);
    });
    ctx.textAlign = 'left';
  }

  function drawTitle(world, best, now) {
    // Slow drift over the sector behind the title.
    const star = world.sector.star;
    updateCamera(star.x + Math.sin(now / 9000) * 500, star.y + Math.cos(now / 11000) * 300, 0.016);
    drawBackground();
    drawStar(world.sector.star);
    for (const planet of world.sector.planets) drawPlanet(planet, now);
    for (const station of world.sector.stations) drawStation(station, now);
    ctx.fillStyle = 'rgba(3, 6, 14, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = '800 84px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#e8f0ff';
    ctx.fillText('KEPLER DRIFT', VIEW.width / 2, 250);
    ctx.font = '600 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('A DEEP-RANGE SURVEY · FLY · SCAN · SURVIVE', VIEW.width / 2, 292);
    ctx.font = '16px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('Chart seven worlds. Survey every site. Mind your fuel — the void does not forgive.', VIEW.width / 2, 340);
    ctx.fillText('Pirate drones hunt the belts. Stations refuel. The warp gate opens when the sector is done.', VIEW.width / 2, 366);
    const blink = 0.6 + 0.4 * Math.sin(now / 350);
    ctx.globalAlpha = blink;
    ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('CLICK OR PRESS SPACE TO LAUNCH', VIEW.width / 2, 440);
    ctx.globalAlpha = 1;
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WASD / arrows — thrust      Mouse — aim, click — fire      E — scan      P — pause      M — sound', VIEW.width / 2, 500);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(`BEST HAUL: ${best} CREDITS`, VIEW.width / 2, 532);
    }
    ctx.textAlign = 'left';
  }

  function draw(view, now) {
    const { world, screen, best } = view;
    const dt = 0.016;
    if (screen === SCREEN_TITLE) {
      drawTitle(world, best, now);
      return;
    }
    updateCamera(world.shipApi.ship.x, world.shipApi.ship.y, dt);
    drawBackground();
    drawStar(world.sector.star);
    for (const planet of world.sector.planets) drawPlanet(planet, now);
    for (const station of world.sector.stations) drawStation(station, now);
    for (const anomaly of world.sector.anomalies) {
      if (anomaly.found) continue;
      const x = anomaly.x - camera.x;
      const y = anomaly.y - camera.y;
      if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
      const pulse = 0.5 + 0.5 * Math.sin(now / 300 + anomaly.x);
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.green;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.green;
      ctx.fillText('? SIGNAL', x, y - 18);
      ctx.textAlign = 'left';
    }
    for (const cell of world.sector.fuelCells) {
      if (cell.taken) continue;
      const x = cell.x - camera.x;
      const y = cell.y - camera.y;
      if (x < -30 || x > VIEW.width + 30 || y < -30 || y > VIEW.height + 30) continue;
      const pulse = 0.6 + 0.4 * Math.sin(cell.pulse);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = PALETTE.fuel;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff3b0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.font = '10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.fuel;
      ctx.fillText('FUEL', x, y - 16);
      ctx.textAlign = 'left';
    }
    for (const rock of world.sector.asteroids) drawAsteroid(rock);
    for (const drone of world.sector.drones) {
      if (drone.active) drawDrone(drone);
    }
    drawGate(world.sector.warpGate, now);
    // Bullets and particles.
    for (const bullet of world.threats.bullets) {
      const x = bullet.x - camera.x;
      const y = bullet.y - camera.y;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const bullet of world.threats.enemyBullets) {
      const x = bullet.x - camera.x;
      const y = bullet.y - camera.y;
      ctx.fillStyle = '#ff6b5e';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const particle of world.threats.particles) {
      const x = particle.x - camera.x;
      const y = particle.y - camera.y;
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.colour;
      ctx.beginPath();
      ctx.arc(x, y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawShip(world.shipApi.ship, now);
    drawScanRing(world.scanner, now);
    drawOffscreenMarkers(world, now);
    drawHud(world, best);

    if (screen === SCREEN_PAUSED) {
      overlayPanel('PAUSED', ['The survey waits. Your fuel, hull and haul are safe.', 'Press P or click to keep flying.'], PALETTE.accent);
    } else if (screen === SCREEN_OVER) {
      const state = world.state;
      overlayPanel('MISSION LOST', [
        `The survey ship is gone — hull breached in sector ${state.sectorNumber}.`,
        `Haul: ${state.credits} credits · ${state.surveyed}/${state.sector.totalSites} sites surveyed · ${formatTime(state.elapsed)} flown`,
        `Helium-3 ${state.resources.he3} · Ore ${state.resources.ore} · Data ${state.resources.data} · Bio ${state.resources.bio}`,
        '',
        'Press SPACE or click to fly again.',
      ], PALETTE.red);
    } else if (screen === SCREEN_SECTOR) {
      const state = world.state;
      overlayPanel(`SECTOR ${state.sectorNumber} SURVEYED`, [
        `Every site charted. The warp gate carried you onward.`,
        `Haul so far: ${state.credits} credits · ${formatTime(state.elapsed)} flown`,
        `Helium-3 ${state.resources.he3} · Ore ${state.resources.ore} · Data ${state.resources.data} · Bio ${state.resources.bio}`,
        '',
        'Jumping to the next sector…',
      ], PALETTE.green);
    }
  }

  return { draw, camera, snapCamera };
}
