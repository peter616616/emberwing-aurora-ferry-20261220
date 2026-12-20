// Emberwing Aurora Ferry — boot and game loop. States: title (the fjord
// drifts behind the briefing), flying a sortie, paused, and the end card.
// The loop steps the flight model, the sortie logic and the crate, keeps
// particles for wingtip trails and exhaust, and paints sky, terrain,
// objects, aircraft and instruments in that order.

import { createPlane, stepCrate, stepFlight } from "./flight-model.js";
import { buildLandmarks, channelCenterX, windAt } from "./world.js";
import { createSortie, finishSortie, releaseCrate, scoreTouchdown, settleCrate, updateSortie } from "./missions.js";
import { cameraFor, drawAircraft, drawObjects, drawSky, drawTerrain } from "./renderer.js";
import { drawEndCard, drawHud, drawTitle } from "./hud.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { applyShot, shotFromUrl } from "./shots.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const landmarks = buildLandmarks();
const input = createInput(canvas);
const audio = createAudio();
const shot = shotFromUrl();

let plane = createPlane();
let sortie = createSortie(1);
let state = "title"; // title | flying | ended
let paused = false;
let best = Number(window.localStorage.getItem("emberwing-best") || 0);
let particles = [];
let stallBuzzAt = 0;

function placeAtStart() {
  plane = createPlane();
  plane.x = channelCenterX(plane.z);
}

function startSortie(level) {
  sortie = createSortie(level);
  placeAtStart();
  particles = [];
  paused = false;
  state = "flying";
  audio.start();
}

if (shot) {
  placeAtStart();
  applyShot(shot, plane, sortie);
  state = "flying";
} else {
  placeAtStart();
}

function handleEvents(events) {
  for (const event of events) {
    if (event === "confirm") {
      audio.start();
      if (state === "title") startSortie(1);
      else if (state === "ended") startSortie(sortie.level + 1);
    } else if (event === "pause" && state === "flying") {
      paused = !paused;
    } else if (event === "mute") {
      audio.start();
      audio.toggleMute();
    } else if (event === "flaps" && state === "flying" && !paused) {
      plane.flaps = !plane.flaps;
    } else if (event === "drop" && state === "flying" && !paused) {
      if (releaseCrate(sortie, plane)) audio.drop();
    } else if (event === "restart") {
      startSortie(state === "title" ? 1 : sortie.level);
    }
  }
}

function handleFlightEvents(events) {
  for (const event of events) {
    const type = typeof event === "string" ? event : event.type;
    if (type === "stall") audio.stallBuzz();
    if (type === "scrape" || type === "clip") audio.scrape();
    if (type === "splash") audio.splash();
    if (type === "touchdown") {
      audio.thump();
      if (sortie.phase === "land") scoreTouchdown(sortie, plane, event);
    }
    if (type === "ditched") endSortie("ditched");
    if (type === "crash") endSortie("crash");
  }
}

function endSortie(outcome) {
  if (state !== "flying") return;
  finishSortie(sortie, plane, outcome);
  state = "ended";
  if (sortie.score > best) {
    best = sortie.score;
    window.localStorage.setItem("emberwing-best", String(best));
  }
  if (outcome === "landed") audio.fanfare();
}

function spawnParticles(dt) {
  if (state !== "flying" || paused) return;
  const cx = 640;
  const cy = 512 - plane.pitch * 66;
  for (const side of [-1, 1]) {
    particles.push({
      x: cx + side * 252 * Math.cos(plane.roll),
      y: cy - 88 + side * 252 * Math.sin(plane.roll) * -1,
      r: 3 + Math.random() * 4,
      life: 0.8,
      warm: false,
      vx: -side * 14,
      vy: 26 + plane.speed * 0.5,
    });
  }
  if (plane.throttle > 0.25) {
    particles.push({
      x: cx + (Math.random() - 0.5) * 26,
      y: cy + 62,
      r: 4 + plane.throttle * 6,
      life: 0.55,
      warm: true,
      vx: (Math.random() - 0.5) * 18,
      vy: 62,
    });
  }
  for (const particle of particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.r += dt * 16;
    particle.life -= dt * 1.15;
  }
  particles = particles.filter((p) => p.life > 0).slice(-130);
}

let last = performance.now();
let time = shot ? 12.5 : 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  handleEvents(input.takeEvents());

  const windInfo = windAt(sortie.windZones, plane.z);

  if (state === "title") {
    // Slow scenic drift behind the briefing card.
    plane.z += dt * 17;
    plane.x = channelCenterX(plane.z) + Math.sin(time * 0.24) * 55;
    plane.alt = 168 + Math.sin(time * 0.4) * 14;
    plane.roll = Math.sin(time * 0.24) * 0.14;
    plane.propAngle += dt * 30;
    if (plane.z > 2600) plane.z = -120;
  } else if (state === "flying" && !paused && !shot) {
    const controls = input.controls();
    if (controls.brake) plane.speed = Math.max(14, plane.speed - dt * 9);
    handleFlightEvents(stepFlight(plane, controls, windInfo.wind, dt));
    for (const event of updateSortie(sortie, plane, dt)) {
      if (event === "ring") audio.ring();
      if (event === "phase-drop" || event === "phase-land") audio.phase();
      if (event === "clip") audio.scrape();
    }
    if (sortie.crate && stepCrate(sortie.crate, dt)) {
      audio.splash();
      settleCrate(sortie, sortie.crate);
    }
    // Stopped on the runway after a scored touchdown: sortie complete.
    if (sortie.phase === "land" && plane.onGround && plane.speed < 2.5 && sortie.landingScore > 0) {
      endSortie("landed");
    }
    if (plane.stalled && time - stallBuzzAt > 0.55) {
      stallBuzzAt = time;
      audio.stallBuzz();
    }
    spawnParticles(dt);
  } else if (shot) {
    plane.propAngle += dt * 34;
    spawnParticles(dt);
  }
  audio.update(plane, state === "flying" && !paused);

  const camera = cameraFor(plane);
  drawSky(ctx, camera, time);
  drawTerrain(ctx, camera);
  drawObjects(ctx, camera, landmarks, sortie, time);
  drawAircraft(ctx, plane, time, particles);
  if (state === "title") {
    drawHud(ctx, plane, sortie, windInfo, { camera, time, paused: false });
    drawTitle(ctx, sortie, best);
  } else {
    drawHud(ctx, plane, sortie, windInfo, { camera, time, paused });
    if (state === "ended") drawEndCard(ctx, sortie, plane, best);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
