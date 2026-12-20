// The Emberwing's flight model: a light biplane on skis carrying lantern
// oil. Throttle, pitch and bank trade speed for height; fly too slowly for
// the nose you are holding and she stalls, buffet first, then the nose
// drops until speed returns. Fuel and hull turn a sortie into decisions.

import { RUNWAY, terrainHeight, isOnRunway } from "./world.js";

const RUNWAY_X = RUNWAY.x;
const RUNWAY_Z0 = RUNWAY.z0;
const RUNWAY_Z1 = RUNWAY.z1;

export const STALL_SPEED = 27; // m/s, wings level, clean
export const MAX_SPEED = 82;

export function createPlane() {
  return {
    x: 0, z: -120, alt: 165,
    heading: 0, pitch: 0.02, roll: 0,
    speed: 46, verticalSpeed: 0,
    throttle: 0.62, fuel: 100, hull: 100,
    flaps: false, onGround: false, stalled: false,
    buffet: 0, propAngle: 0, damageFlash: 0,
  };
}

export function headingDegrees(plane) {
  return ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
}

export function speedKnots(plane) {
  return plane.speed * 1.94384;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function approach(v, target, rate, dt) {
  const step = rate * dt;
  return v < target ? Math.min(v + step, target) : Math.max(v - step, target);
}

// Advance the aircraft one step. `controls` carries pilot intent in -1..1;
// `wind` is the sideways push of the air itself. Returns events the caller
// turns into sound and score: stall, scrape, touchdown, crash.
export function stepFlight(plane, controls, wind, dt) {
  const events = [];
  const authority = clamp(plane.speed / 42, 0.35, 1.15); // controls bite with airflow

  plane.throttle = clamp(plane.throttle + controls.throttle * 0.55 * dt, 0, 1);
  if (plane.fuel <= 0) plane.throttle = Math.min(plane.throttle, 0.04);
  plane.fuel = Math.max(0, plane.fuel - dt * (0.10 + plane.throttle * 0.34));

  const targetRoll = controls.roll * 0.95;
  plane.roll = approach(plane.roll, targetRoll, 2.4 * authority, dt);
  const targetPitch = controls.pitch * 0.42 - (plane.stalled ? 0.58 : 0);
  plane.pitch = approach(plane.pitch, targetPitch, 1.5 * authority, dt);

  // Bank turns the nose; rudder only helps it round and damps the slip.
  const turnRate = Math.tan(plane.roll) * 9.81 / Math.max(plane.speed, 18);
  plane.heading += (turnRate + controls.rudder * 0.10 * authority) * dt;

  // Energy: engine pushes, drag and climbing take it away, diving returns it.
  const flapDrag = plane.flaps ? 1.4 : 0;
  const thrust = plane.throttle * 17;
  const drag = 0.0032 * plane.speed * plane.speed + flapDrag + Math.abs(plane.roll) * 1.7;
  const gravityAlongPath = Math.sin(plane.pitch) * 9.81;
  plane.speed = clamp(plane.speed + (thrust - drag - gravityAlongPath) * dt, plane.onGround ? 0 : 9, MAX_SPEED);

  const stallHere = STALL_SPEED * (plane.flaps ? 0.82 : 1) * (1 + Math.abs(plane.roll) * 0.35);
  const wasStalled = plane.stalled;
  plane.stalled = plane.speed < stallHere && !plane.onGround;
  plane.buffet = plane.stalled ? 1 : Math.max(0, plane.buffet - dt * 2);
  if (plane.stalled && !wasStalled) events.push("stall");
  if (!plane.stalled && wasStalled) events.push("stall-clear");

  const liftFactor = plane.stalled ? 0.35 : 1;
  plane.verticalSpeed = Math.sin(plane.pitch) * plane.speed * liftFactor - (plane.stalled ? 5 : 0);
  plane.alt += plane.verticalSpeed * dt;

  const drift = wind * dt;
  plane.x += (Math.sin(plane.heading) * plane.speed + Math.cos(plane.heading) * wind * 0.55) * dt;
  plane.z += (Math.cos(plane.heading) * plane.speed - Math.sin(plane.heading) * wind * 0.55) * dt;
  void drift;
  plane.propAngle += dt * (6 + plane.throttle * 46);
  plane.damageFlash = Math.max(0, plane.damageFlash - dt * 2.2);

  // Ground contact: a ski landing on the ice strip, a splash, or a scrape.
  const ground = terrainHeight(plane.x, plane.z);
  const inContact = plane.alt <= ground + 2.2
    || (plane.onGround && plane.alt <= ground + 4.2 && plane.verticalSpeed < 3);
  if (inContact) {
    const sink = -plane.verticalSpeed;
    const headingError = Math.abs(((headingDegrees(plane) + 180) % 360) - 180);
    const onIceShelf = Math.abs(plane.x - RUNWAY_X) <= 62 && plane.z >= RUNWAY_Z0 - 170 && plane.z <= RUNWAY_Z1 + 90 && ground < 7;
    if ((isOnRunway(plane.x, plane.z) || onIceShelf) && headingError < 28 && sink < 7.5 && plane.speed < 54 && Math.abs(plane.roll) < 0.4) {
      if (!plane.onGround) events.push({ type: "touchdown", sink, speed: plane.speed, offset: plane.x });
      plane.onGround = true;
      plane.alt = ground + 2.2;
      plane.pitch = approach(plane.pitch, 0, 2, dt);
      plane.roll = approach(plane.roll, 0, 3, dt);
      plane.speed = Math.max(0, plane.speed - dt * (plane.throttle > 0.25 ? 3.5 : 10.5));
      plane.heading += (controls.roll * 0.22 + controls.rudder * 0.3) * dt * Math.min(1, plane.speed / 18);
      if (plane.throttle > 0.55 && plane.speed > 34) plane.onGround = false; // touch and go
    } else if (ground <= 0.4 && sink < 5 && plane.speed < 40 && Math.abs(plane.roll) < 0.3) {
      plane.alt = 2.2;
      plane.speed = Math.max(0, plane.speed - dt * 11);
      if (plane.speed > 6) { plane.hull -= dt * 4; events.push("splash"); }
      plane.onGround = plane.speed <= 6;
      if (plane.onGround) events.push({ type: "ditched" });
    } else {
      const hurt = 6 + sink * 2.2 + Math.max(0, plane.speed - 42) * 0.7;
      plane.hull = Math.max(0, plane.hull - hurt);
      plane.damageFlash = 1;
      plane.alt = ground + 14;
      plane.pitch = Math.max(plane.pitch, 0.16);
      plane.speed = Math.max(30, plane.speed * 0.82);
      events.push({ type: "scrape", hurt });
      if (plane.hull <= 0) events.push({ type: "crash" });
    }
  } else if (plane.alt > ground + 9) {
    plane.onGround = false;
  }
  plane.alt = Math.min(plane.alt, 620);
  return events;
}

// A dropped lantern-oil crate keeps the aircraft's motion, then falls.
export function stepCrate(crate, dt) {
  crate.vy -= 9.81 * dt;
  crate.vx *= (1 - 0.12 * dt);
  crate.vz *= (1 - 0.12 * dt);
  crate.x += crate.vx * dt;
  crate.z += crate.vz * dt;
  crate.y += crate.vy * dt;
  crate.spin += dt * 2.4;
  return crate.y <= 1;
}
