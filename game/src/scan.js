// Scanning: the survey itself. Hold position near an unsurveyed site and press E (or click
// its marker) to run a scan; the ring closes over SCAN.seconds, then the site pays out its
// resource, credits and a log line, and the discovery lands as a toast. Scanning is what
// turns flying into exploring.
import { SCAN } from './config.js';

export function createScanner() {
  let target = null;
  let progress = 0;

  /** The nearest unsurveyed site inside scan range of (x, y), or null. */
  function nearestSite(sector, x, y) {
    let best = null;
    let bestDistance = SCAN.range;
    for (const planet of sector.planets) {
      for (const site of planet.sites) {
        if (site.surveyed) continue;
        const dx = site.x - x;
        const dy = site.y - y;
        const distance = Math.hypot(dx, dy);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = { site, planet, distance };
        }
      }
    }
    return best;
  }

  function begin(site, planet) {
    target = { site, planet };
    progress = 0;
  }

  function cancel() {
    target = null;
    progress = 0;
  }

  /**
   * Advance the active scan. Returns the completed discovery when the ring closes, or null.
   * Moving out of range or switching target abandons the scan.
   */
  function step(dt, shipX, shipY) {
    if (!target) return null;
    const dx = target.site.x - shipX;
    const dy = target.site.y - shipY;
    if (Math.hypot(dx, dy) > SCAN.range + 40) {
      cancel();
      return null;
    }
    progress += dt / SCAN.seconds;
    if (progress < 1) return null;
    const done = { site: target.site, planet: target.planet };
    target.site.surveyed = true;
    cancel();
    return done;
  }

  function active() {
    return target !== null;
  }

  function fraction() {
    return target ? progress : 0;
  }

  function currentTarget() {
    return target;
  }

  return { nearestSite, begin, cancel, step, active, fraction, currentTarget };
}

/** The payout for surveying a site: credits scale with the haul. */
export function discoveryReward(site) {
  return SCAN.creditBase + site.amount;
}
