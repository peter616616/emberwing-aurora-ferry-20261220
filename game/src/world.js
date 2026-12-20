// The fjord the Emberwing ferries lantern oil across: a curving water channel
// between snow mountains, a lighthouse, shore villages, drifting ice, the
// lantern barge that takes the drop, and an ice runway for the landing.
// Everything is a pure function of position, so the world is the same on
// every visit and nothing has to be loaded.

export const RUNWAY = { x: -120, z0: 4520, z1: 5240, halfWidth: 34, heading: 0 };
export const BARGE = { x: -190, z: 3920 };

export function channelCenterX(z) {
  return 190 * Math.sin(z * 0.00105) + 95 * Math.sin(z * 0.0026 + 1.3);
}

function ridgeNoise(x, z) {
  return (
    Math.sin(x * 0.011 + z * 0.004) * 0.5 +
    Math.sin(x * 0.004 - z * 0.009 + 2.1) * 0.35 +
    Math.sin((x + z) * 0.021) * 0.15
  );
}

// Height of the ground (metres) at a world position. 0 is open water.
export function terrainHeight(x, z) {
  const fromChannel = Math.abs(x - channelCenterX(z));
  let h = 0;
  if (fromChannel > 235) {
    const rise = (fromChannel - 235) / 680;
    h = Math.pow(Math.min(rise, 1.5), 1.6) * 225 * (0.76 + 0.36 * ridgeNoise(x, z));
    if (fromChannel < 310) h = Math.max(h, (fromChannel - 235) * 0.16); // shore shelf
  }
  // Flatten an ice shelf for the runway and its approach.
  const runwayBlend = smoothBox(x, z, RUNWAY.x, (RUNWAY.z0 + RUNWAY.z1) / 2, 120, 470);
  if (runwayBlend > 0) h = h * (1 - runwayBlend) + 2 * runwayBlend;
  // A rocky knoll carries the lighthouse on the east shore.
  const lamp = lighthouseSpot();
  const dl = Math.hypot(x - lamp.x, z - lamp.z);
  if (dl < 150) h = Math.max(h, 26 * (1 - dl / 150) + 4);
  return Math.max(0, h);
}

function smoothBox(x, z, cx, cz, halfX, halfZ) {
  const dx = Math.max(0, Math.abs(x - cx) - halfX) / 130;
  const dz = Math.max(0, Math.abs(z - cz) - halfZ) / 190;
  const d = Math.hypot(dx, dz);
  return d >= 1 ? 0 : 1 - d * d * (3 - 2 * d);
}

export function lighthouseSpot() {
  const z = 2380;
  return { x: channelCenterX(z) + 315, z };
}

export function isOnRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && z >= RUNWAY.z0 && z <= RUNWAY.z1;
}

// Colour of a terrain patch, chosen by height and a little patch noise so
// slopes read as pine, rock and snow rather than one flat wash.
export function terrainColour(x, z, h) {
  if (isOnRunway(x, z)) return [168, 205, 214]; // packed ice strip
  if (h <= 0.4) {
    // Open water, with pale ice skin near the runway shelf and the barge.
    const icy = z > 4200 || Math.abs(z - BARGE.z) < 260;
    return icy ? [96, 154, 172] : [18, 96, 116];
  }
  if (h < 7) return [70, 102, 86]; // mossy shore
  if (h < 68) {
    const pine = 0.5 + 0.5 * Math.sin(x * 0.05 + z * 0.037);
    return [30 + pine * 18, 82 + pine * 28, 62 + pine * 16]; // spruce slopes
  }
  if (h < 138) return [104, 116, 124]; // bare rock
  if (h < 198) return [176, 196, 206]; // snow-dusted rock
  return [240, 248, 252]; // snowfields
}

// Deterministic scatter: villages, pines, ice floes and channel lanterns.
// A tiny seeded generator keeps the fjord identical between sorties while
// each sortie's rings and wind move.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildLandmarks() {
  const rand = seeded(20261220);
  const items = [];
  // Two shore villages of lit cabins.
  for (const village of [{ z: 1180, side: -1 }, { z: 3050, side: 1 }, { z: 4250, side: -1 }]) {
    const baseX = channelCenterX(village.z) + village.side * 272;
    for (let i = 0; i < 11; i++) {
      const x = baseX + (rand() - 0.5) * 130;
      const z = village.z + (rand() - 0.5) * 260;
      items.push({ kind: "cabin", x, z, y: Math.max(3, terrainHeight(x, z)), size: 13 + rand() * 9, warm: rand() });
    }
  }
  // Spruce trees on the lower slopes.
  for (let i = 0; i < 260; i++) {
    const z = rand() * 5600 - 300;
    const side = rand() < 0.5 ? -1 : 1;
    const x = channelCenterX(z) + side * (262 + rand() * 380);
    const y = terrainHeight(x, z);
    if (y > 4 && y < 95) items.push({ kind: "pine", x, z, y, size: 15 + rand() * 16, warm: rand() });
  }
  // Ice floes drifting in the channel.
  for (let i = 0; i < 90; i++) {
    const z = rand() * 5600 - 200;
    const x = channelCenterX(z) + (rand() - 0.5) * 300;
    if (isOnRunway(x, z)) continue;
    items.push({ kind: "floe", x, z, y: 0, size: 16 + rand() * 42, warm: rand() });
  }
  // Lantern buoys marking the safe channel, warm dots to steer by.
  for (let z = 250; z < 4400; z += 330) {
    const sway = Math.sin(z * 0.004) * 55;
    items.push({ kind: "buoy", x: channelCenterX(z) + sway, z, y: 0, size: 7, warm: 1 });
  }
  const lamp = lighthouseSpot();
  items.push({ kind: "lighthouse", x: lamp.x, z: lamp.z, y: terrainHeight(lamp.x, lamp.z), size: 62, warm: 1 });
  items.push({ kind: "barge", x: BARGE.x, z: BARGE.z, y: 0, size: 54, warm: 1 });
  return items;
}

// Wind-shear pockets for a sortie: warned about on the HUD before entry.
export function windZonesFor(level) {
  const rand = seeded(7700 + level * 131);
  const zones = [];
  const count = Math.min(2 + level, 5);
  for (let i = 0; i < count; i++) {
    zones.push({
      z: 900 + i * 780 + rand() * 260,
      strength: (7 + level * 2.2) * (rand() < 0.5 ? -1 : 1),
      width: 300,
    });
  }
  return zones;
}

export function windAt(zones, z) {
  let wind = 0;
  let nearest = null;
  for (const zone of zones) {
    const d = Math.abs(z - zone.z);
    if (d < zone.width) wind += zone.strength * Math.cos((d / zone.width) * Math.PI * 0.5);
    if (z < zone.z && zone.z - z < 520 && (!nearest || zone.z < nearest.z)) nearest = zone;
  }
  return { wind, warning: nearest };
}
