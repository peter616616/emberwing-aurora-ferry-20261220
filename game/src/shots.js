// Deterministic poses for screenshots: ?shot=1..4 places the Emberwing at
// a chosen moment of the sortie — threading a ring over the village, in
// wind shear by the lighthouse, on the drop run to the barge, and on final
// approach to the ice runway — with the HUD showing that moment's numbers.

import { BARGE, RUNWAY, channelCenterX } from "./world.js";
import { PHASES } from "./missions.js";

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = Number(params.get("shot"));
  return shot >= 1 && shot <= 4 ? shot : 0;
}

function aimAt(plane, x, z) {
  plane.heading = Math.atan2(x - plane.x, z - plane.z);
}

export function applyShot(shot, plane, sortie) {
  sortie.elapsed = 64;
  sortie.messageUntil = 9999;
  sortie.windZones = [];
  plane.fuel = 78;
  plane.hull = 94;

  if (shot === 1) {
    const ring = sortie.rings[1];
    sortie.ringIndex = 1;
    sortie.rings[0].passed = true;
    sortie.score = 286;
    plane.x = ring.x - 46;
    plane.z = ring.z - 300;
    plane.alt = ring.y + 4;
    plane.speed = 49;
    plane.throttle = 0.68;
    plane.roll = 0.16;
    plane.pitch = 0.03;
    plane.verticalSpeed = 1.4;
    aimAt(plane, ring.x, ring.z);
    sortie.message = "Thread the aurora rings up the fjord";
  } else if (shot === 2) {
    const ring = sortie.rings[4];
    sortie.ringIndex = 4;
    sortie.rings.slice(0, 4).forEach((r) => { r.passed = true; });
    sortie.score = 1042;
    sortie.elapsed = 151;
    plane.x = 40;
    plane.z = 1970;
    plane.alt = Math.max(128, ring.y - 6);
    plane.speed = 54;
    plane.throttle = 0.74;
    plane.roll = -0.20;
    plane.pitch = 0.05;
    plane.verticalSpeed = 2.6;
    plane.fuel = 63;
    plane.hull = 88;
    plane.heading = 0.28; // ring to port, lighthouse to starboard
    sortie.windZones = [{ z: plane.z + 330, strength: 12, width: 300 }];
    sortie.message = "Past the lighthouse — hold her steady in the shear";
  } else if (shot === 3) {
    sortie.phase = PHASES.DROP;
    sortie.rings.forEach((r) => { r.passed = true; });
    sortie.ringIndex = sortie.rings.length;
    sortie.score = 1486;
    sortie.elapsed = 228;
    sortie.cratesLeft = 2;
    plane.x = BARGE.x - 58;
    plane.z = BARGE.z - 505;
    plane.alt = 74;
    plane.speed = 39;
    plane.throttle = 0.52;
    plane.roll = 0.08;
    plane.pitch = -0.04;
    plane.verticalSpeed = -1.8;
    plane.fuel = 51;
    aimAt(plane, BARGE.x, BARGE.z);
    sortie.message = "Low over the barge — Space to drop the lantern oil";
  } else if (shot === 4) {
    sortie.phase = PHASES.LAND;
    sortie.rings.forEach((r) => { r.passed = true; });
    sortie.ringIndex = sortie.rings.length;
    sortie.score = 1912;
    sortie.elapsed = 296;
    sortie.cratesLeft = 1;
    plane.x = RUNWAY.x - 12;
    plane.z = RUNWAY.z0 - 305;
    plane.alt = 48;
    plane.speed = 36;
    plane.throttle = 0.34;
    plane.roll = 0.05;
    plane.pitch = -0.07;
    plane.verticalSpeed = -2.6;
    plane.flaps = true;
    plane.fuel = 44;
    plane.hull = 91;
    plane.heading = 0.02;
    sortie.message = "Final approach — slow, gentle, centred on the lanterns";
  }
  void channelCenterX;
}
