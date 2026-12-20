// One sortie, three jobs: thread the aurora rings up the fjord, drop
// lantern oil to the barge waiting in the ice, then put the Emberwing down
// on the ice runway and stop. Each new sortie tightens the rings, adds
// wind and pays more, so a clean run is worth protecting.

import { BARGE, RUNWAY, channelCenterX, windZonesFor } from "./world.js";

export const PHASES = { RINGS: "rings", DROP: "drop", LAND: "land", DONE: "done" };

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1103515245 + 12345) >>> 0;
    return s / 4294967296;
  };
}

export function createSortie(level) {
  const rand = seeded(4100 + level * 977);
  const ringCount = 5 + Math.min(level, 3);
  const rings = [];
  for (let i = 0; i < ringCount; i++) {
    const z = 620 + i * 470 + rand() * 90;
    const sway = (i % 2 === 0 ? -1 : 1) * (55 + rand() * 95);
    rings.push({
      x: channelCenterX(z) + sway,
      z,
      y: 98 + rand() * 82,
      radius: Math.max(24, 38 - level * 2.5),
      passed: false,
      glow: rand(),
    });
  }
  return {
    level,
    phase: PHASES.RINGS,
    rings,
    ringIndex: 0,
    cratesLeft: 3,
    crate: null,
    dropScore: 0,
    landingScore: 0,
    score: 0,
    elapsed: 0,
    message: "Thread the aurora rings up the fjord",
    messageUntil: 6,
    windZones: windZonesFor(level),
    finished: false,
    verdict: "",
  };
}

export function currentTarget(sortie) {
  if (sortie.phase === PHASES.RINGS) {
    const ring = sortie.rings[sortie.ringIndex];
    return ring ? { x: ring.x, y: ring.y, z: ring.z, label: `RING ${sortie.ringIndex + 1}/${sortie.rings.length}` } : null;
  }
  if (sortie.phase === PHASES.DROP) return { x: BARGE.x, y: 8, z: BARGE.z, label: "LANTERN BARGE" };
  if (sortie.phase === PHASES.LAND) {
    return { x: RUNWAY.x, y: 4, z: RUNWAY.z0 + 190, label: "ICE RUNWAY" };
  }
  return null;
}

function say(sortie, text, seconds = 4) {
  sortie.message = text;
  sortie.messageUntil = sortie.elapsed + seconds;
}

// Ring threading, phase changes and the drop, checked against the aircraft.
// Returns short event names for sound and banners.
export function updateSortie(sortie, plane, dt) {
  const events = [];
  if (sortie.finished) return events;
  sortie.elapsed += dt;

  if (sortie.phase === PHASES.RINGS) {
    const ring = sortie.rings[sortie.ringIndex];
    if (ring) {
      const dist = Math.hypot(plane.x - ring.x, plane.alt - ring.y, plane.z - ring.z);
      if (dist < ring.radius) {
        const centred = 1 - dist / ring.radius;
        const points = Math.round(120 + centred * 160 + sortie.level * 15);
        sortie.score += points;
        ring.passed = true;
        sortie.ringIndex += 1;
        events.push("ring");
        if (sortie.ringIndex >= sortie.rings.length) {
          sortie.phase = PHASES.DROP;
          say(sortie, "Rings done. Low over the barge, then Space to drop the lantern oil", 6);
          events.push("phase-drop");
        } else {
          say(sortie, `Ring threaded  +${points}`, 2.6);
        }
      } else if (dist < ring.radius + 9 && Math.abs(plane.z - ring.z) < 12) {
        // Clipping the rim costs hull, once per pass through its plane.
        if (!ring.clipped) {
          ring.clipped = true;
          plane.hull = Math.max(0, plane.hull - 6);
          plane.damageFlash = 1;
          say(sortie, "Clipped the ring rim — hull dented", 3);
          events.push("clip");
        }
      }
    }
  }

  if (sortie.phase === PHASES.DROP && !sortie.crate && sortie.cratesLeft <= 0) {
    sortie.phase = PHASES.LAND;
    say(sortie, "No crates left. Bring her home to the ice runway", 5);
    events.push("phase-land");
  }
  return events;
}

export function releaseCrate(sortie, plane) {
  if (sortie.phase !== PHASES.DROP || sortie.crate || sortie.cratesLeft <= 0) return false;
  sortie.cratesLeft -= 1;
  sortie.crate = {
    x: plane.x, y: plane.alt - 3, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed,
    vz: Math.cos(plane.heading) * plane.speed,
    vy: plane.verticalSpeed - 1,
    spin: 0,
  };
  say(sortie, "Lantern oil away…", 2.5);
  return true;
}

// Score a crate where it lands: a bullseye on the barge deck pays best,
// a splash alongside still lights the crew's way home.
export function settleCrate(sortie, crate) {
  const dist = Math.hypot(crate.x - BARGE.x, crate.z - BARGE.z);
  let points = 0;
  let text;
  if (dist < 30) { points = 420; text = "Bullseye on the barge deck"; }
  else if (dist < 75) { points = 260; text = "Right alongside — crew hauling it in"; }
  else if (dist < 150) { points = 120; text = "A long swim for the crew, but it floats"; }
  else { points = 25; text = "Lost to the ice floes"; }
  sortie.dropScore = Math.max(sortie.dropScore, points);
  sortie.score += points;
  sortie.crate = null;
  if (points >= 260 || sortie.cratesLeft <= 0) {
    sortie.phase = PHASES.LAND;
    say(sortie, `${text}  +${points}. Now the ice runway, heading north`, 6);
  } else {
    say(sortie, `${text}  +${points}. ${sortie.cratesLeft} crate(s) left — go round again`, 5);
  }
  return points;
}

export function scoreTouchdown(sortie, plane, touchdown) {
  const centre = Math.max(0, 1 - Math.abs(touchdown.offset - RUNWAY.x) / RUNWAY.halfWidth);
  const gentle = Math.max(0, 1 - touchdown.sink / 7);
  const slow = Math.max(0, 1 - Math.max(0, touchdown.speed - 30) / 24);
  const points = Math.round(180 + centre * 170 + gentle * 150 + slow * 100);
  sortie.landingScore = points;
  return points;
}

export function finishSortie(sortie, plane, outcome) {
  sortie.finished = true;
  sortie.phase = PHASES.DONE;
  if (outcome === "landed") {
    const timeBonus = Math.max(0, Math.round(360 - sortie.elapsed * 1.4));
    const careBonus = Math.round(plane.hull * 1.6 + plane.fuel * 1.1);
    sortie.score += sortie.landingScore + timeBonus + careBonus;
    sortie.verdict = plane.hull > 82
      ? "The fjord lights are lit and the Emberwing is barely scratched."
      : "Oil delivered, skis down, and a few new dents to explain.";
    say(sortie, `Sortie complete — landing +${sortie.landingScore}, time +${timeBonus}, care +${careBonus}`, 30);
  } else if (outcome === "ditched") {
    sortie.verdict = "Down on the water in one piece. The barge crew will tow her in.";
    say(sortie, "Ditched safely. The sortie ends here.", 30);
  } else {
    sortie.verdict = "The fjord keeps another secret tonight.";
    say(sortie, "The Emberwing is down.", 30);
  }
}
