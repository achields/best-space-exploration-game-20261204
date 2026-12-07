// Original names for the places the survey finds: every planet, site, anomaly and station
// name is drawn from these lists, so no two sectors read the same and nothing is borrowed
// from an existing game, film or book.
import { randomPick } from './random.js';

const PLANET_FIRST = [
  'Virelle', 'Kethra', 'Ostram', 'Nalune', 'Thessa', 'Corvain', 'Illyra', 'Drexal',
  'Solenne', 'Marvik', 'Zyphra', 'Ondara', 'Belthune', 'Ravok', 'Sylvara', 'Tarnok',
];
const PLANET_SECOND = [
  'Prime', 'Minor', 'Major', 'II', 'III', 'IV', 'V', 'VI', 'B', 'C',
];
const SITE_KINDS = [
  'Cryo Vents', 'Basalt Flats', 'Crystal Field', 'Ancient Ruins', 'Methane Lakes',
  'Iron Ridge', 'Silent Spires', 'Glass Desert', 'Fungal Bloom', 'Storm Eye',
  'Salt Canyon', 'Obsidian Shore', 'Aurora Shelf', 'Dust Basin', 'Echo Caves',
];
const ANOMALIES = [
  'Derelict Freighter', 'Signal Beacon', 'Frozen Probe', 'Abandoned Relay',
  'Drifting Ark', 'Star Chart Cache', 'Empty Escape Pod', 'Old Survey Drone',
];
const STATION_NAMES = ['Wayfarer Rest', 'Lantern Post', 'Harbour Light', 'Drift Anchor'];

/** A planet name such as "Thessa III", unique within the sector. */
export function planetName(random, taken) {
  for (let tries = 0; tries < 40; tries += 1) {
    const name = `${randomPick(random, PLANET_FIRST)} ${randomPick(random, PLANET_SECOND)}`;
    if (!taken.has(name)) {
      taken.add(name);
      return name;
    }
  }
  const name = `Uncharted ${taken.size + 1}`;
  taken.add(name);
  return name;
}

/** A survey site name such as "Crystal Field". */
export function siteName(random) {
  return randomPick(random, SITE_KINDS);
}

/** An anomaly name such as "Derelict Freighter". */
export function anomalyName(random) {
  return randomPick(random, ANOMALIES);
}

/** A refuelling station name such as "Lantern Post". */
export function stationName(random, index) {
  return STATION_NAMES[index % STATION_NAMES.length];
}
