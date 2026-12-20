// Lit instruments over the dusk: a compass tape across the top, altitude
// and speed tapes at the sides, an artificial horizon and engine gauges
// low in the corners, the mission banner, a target pointer, and warnings
// for stall, wind shear and low fuel. Amber on smoked teal glass, big
// enough to read at thumbnail size.

import { headingDegrees, speedKnots } from "./flight-model.js";
import { VIEW, project, roundRect } from "./renderer.js";
import { currentTarget } from "./missions.js";

const AMBER = "#ffcf7d";
const CREAM = "#fff3d6";
const TEAL = "#7fe7d2";
const RED = "#ff7a5c";

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(7,38,46,${alpha})`;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,190,110,0.55)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 15, colour = AMBER, align = "center", weight = "bold") {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, plane, sortie, windInfo, state) {
  drawCompassTape(ctx, plane);
  drawAltitudeTape(ctx, plane);
  drawSpeedTape(ctx, plane);
  drawMissionBanner(ctx, plane, sortie);
  drawTargetPointer(ctx, plane, sortie, state.camera);
  drawEngineGauges(ctx, plane, sortie);
  drawArtificialHorizon(ctx, plane);
  drawWarnings(ctx, plane, windInfo, state.time);
  if (state.paused) drawCentreCard(ctx, "PAUSED", "P to keep flying the fjord");
}

function drawCompassTape(ctx, plane) {
  const hdg = headingDegrees(plane);
  panel(ctx, 440, 14, 400, 56);
  const points = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, 448, 18, 384, 48, 10);
  ctx.clip();
  for (let deg = -55; deg <= 55; deg += 5) {
    const value = ((Math.round(hdg / 5) * 5 + deg) % 360 + 360) % 360;
    const x = 640 + (deg - (hdg - Math.round(hdg / 5) * 5)) * 3.0;
    const major = value % 45 === 0;
    ctx.strokeStyle = major ? AMBER : "rgba(255,207,125,0.5)";
    ctx.lineWidth = major ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x, 56);
    ctx.lineTo(x, major ? 40 : 48);
    ctx.stroke();
    if (major) label(ctx, points[value / 45], x, 30, 17, value === 0 ? TEAL : CREAM);
  }
  ctx.restore();
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(640, 66); ctx.lineTo(632, 54); ctx.lineTo(648, 54);
  ctx.closePath(); ctx.fill();
  label(ctx, `HDG ${String(Math.round(hdg)).padStart(3, "0")}°`, 640, 84, 19, CREAM);
}

function tape(ctx, x, title, value, unit, step, format, accent) {
  panel(ctx, x, 150, 104, 330);
  label(ctx, title, x + 52, 174, 16, AMBER);
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, x + 6, 192, 92, 226, 8);
  ctx.clip();
  const base = Math.round(value / step) * step;
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    const y = 305 - (v - value) * (226 / (step * 8));
    ctx.strokeStyle = "rgba(255,207,125,0.55)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 14, y);
    ctx.lineTo(x + 34, y);
    ctx.stroke();
    if (v >= 0) label(ctx, format(v), x + 66, y, 16, "rgba(255,243,214,0.85)");
  }
  ctx.restore();
  // The lit readout window in the middle of the tape.
  ctx.fillStyle = "rgba(255,170,70,0.92)";
  roundRect(ctx, x + 10, 284, 84, 42, 8);
  ctx.fill();
  label(ctx, format(value), x + 52, 300, 24, "#2c1c08");
  label(ctx, unit, x + 52, 318, 12, "#5e3c14");
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(x + 104, 305); ctx.lineTo(x + 92, 296); ctx.lineTo(x + 92, 314);
  ctx.closePath(); ctx.fill();
}

function drawAltitudeTape(ctx, plane) {
  tape(ctx, 18, "ALT", Math.max(0, plane.alt), "metres", 25, (v) => `${Math.round(v)}`, TEAL);
  const vs = plane.verticalSpeed;
  label(ctx, `${vs >= 0 ? "▲" : "▼"} ${Math.abs(vs).toFixed(1)} m/s`, 70, 452, 16, vs < -6 ? RED : TEAL);
}

function drawSpeedTape(ctx, plane) {
  const knots = speedKnots(plane);
  tape(ctx, VIEW.width - 122, "SPD", knots, "knots", 10, (v) => `${Math.round(v)}`, TEAL);
  const stallKt = Math.round(27 * 1.94384 * (plane.flaps ? 0.82 : 1));
  label(ctx, `stall ${stallKt} kt`, VIEW.width - 70, 452, 15, knots < stallKt + 8 ? RED : "rgba(255,243,214,0.8)");
}

function drawMissionBanner(ctx, plane, sortie) {
  panel(ctx, 330, 620, 620, 84, 0.74);
  const target = currentTarget(sortie);
  const phaseText = {
    rings: `SORTIE ${sortie.level} · AURORA RINGS`,
    drop: `SORTIE ${sortie.level} · LANTERN DROP`,
    land: `SORTIE ${sortie.level} · ICE LANDING`,
    done: `SORTIE ${sortie.level} · COMPLETE`,
  }[sortie.phase];
  label(ctx, phaseText, 640, 642, 17, TEAL);
  const showMessage = sortie.elapsed < sortie.messageUntil;
  label(ctx, showMessage ? sortie.message : defaultHint(sortie), 640, 670, 19, CREAM);
  const mins = Math.floor(sortie.elapsed / 60);
  const secs = Math.floor(sortie.elapsed % 60);
  label(ctx, `SCORE ${sortie.score}`, 386, 642, 17, AMBER, "left");
  label(ctx, `${mins}:${String(secs).padStart(2, "0")}`, 894, 642, 17, AMBER, "right");
  if (target) {
    const dist = Math.hypot(plane.x - target.x, plane.z - target.z);
    label(ctx, `${target.label} · ${Math.round(dist)} m`, 640, 694, 15, "rgba(255,207,125,0.9)");
  }
}

function defaultHint(sortie) {
  if (sortie.phase === "rings") return "Bank gently — the next ring is lit green";
  if (sortie.phase === "drop") return `Crates left ${sortie.cratesLeft} · Space drops · release about 150 m out, low and slow`;
  if (sortie.phase === "land") return "Flaps G · line up on the lanterns · slow, gentle, centred";
  return "Enter for the next sortie";
}

function drawTargetPointer(ctx, plane, sortie, camera) {
  const target = currentTarget(sortie);
  if (!target) return;
  const p = project(camera, target.x, target.y, target.z);
  const bearing = Math.atan2(target.x - plane.x, target.z - plane.z);
  let relative = bearing - plane.heading;
  while (relative > Math.PI) relative -= Math.PI * 2;
  while (relative < -Math.PI) relative += Math.PI * 2;
  if (p && p.x > 150 && p.x < VIEW.width - 150 && p.y > 110 && p.y < 600 && Math.abs(relative) < 1.1) {
    // Diamond bracket on the target itself.
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 3;
    const r = 20;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x + r, p.y);
    ctx.lineTo(p.x, p.y + r); ctx.lineTo(p.x - r, p.y);
    ctx.closePath(); ctx.stroke();
    return;
  }
  // Edge arrow pointing the way round.
  const angle = Math.max(-1.35, Math.min(1.35, relative));
  const x = 640 + Math.sin(angle) * 470;
  const y = 300 - Math.cos(angle) * 60 + (Math.abs(relative) > Math.PI / 2 ? 130 : 0);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(relative > 0 ? Math.PI / 2 : -Math.PI / 2);
  if (Math.abs(relative) > Math.PI / 2) ctx.rotate(Math.PI);
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.moveTo(0, -22); ctx.lineTo(15, 14); ctx.lineTo(0, 5); ctx.lineTo(-15, 14);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, target.label, x, y + 38, 15, TEAL);
}

function gauge(ctx, x, y, title, fraction, colour, text) {
  label(ctx, title, x, y, 13, AMBER, "left");
  ctx.fillStyle = "rgba(255,243,214,0.16)";
  roundRect(ctx, x + 76, y - 7, 104, 14, 7);
  ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, x + 76, y - 7, Math.max(9, 104 * Math.max(0, Math.min(1, fraction))), 14, 7);
  ctx.fill();
  label(ctx, text, x + 188, y, 15, CREAM, "left");
}

function drawEngineGauges(ctx, plane, sortie) {
  panel(ctx, 18, 540, 264, 164, 0.76);
  gauge(ctx, 34, 574, "THROTTLE", plane.throttle, "#ffb35c", `${Math.round(plane.throttle * 100)}%`);
  gauge(ctx, 34, 610, "FUEL", plane.fuel / 100, plane.fuel < 22 ? RED : TEAL, `${Math.round(plane.fuel)}`);
  gauge(ctx, 34, 646, "HULL", plane.hull / 100, plane.hull < 35 ? RED : "#9fe870", `${Math.round(plane.hull)}`);
  label(ctx, plane.flaps ? "FLAPS DOWN · G" : "flaps up · G", 34, 682, 14, plane.flaps ? TEAL : "rgba(255,243,214,0.75)", "left");
  if (sortie.phase === "drop") {
    label(ctx, `crates ${"▣ ".repeat(sortie.cratesLeft).trim() || "none"}`, 266, 682, 14, AMBER, "right");
  }
}

function drawArtificialHorizon(ctx, plane) {
  const cx = VIEW.width - 104;
  const cy = 606;
  const r = 62;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * 120;
  ctx.fillStyle = "#2e7f9e";
  ctx.fillRect(-r - 20, -r - 40 + pitchPx, (r + 20) * 2, r + 40);
  ctx.fillStyle = "#7a5230";
  ctx.fillRect(-r - 20, pitchPx, (r + 20) * 2, r + 40);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,190,110,0.8)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 38, cy); ctx.lineTo(cx - 12, cy); ctx.lineTo(cx, cy + 9);
  ctx.lineTo(cx + 12, cy); ctx.lineTo(cx + 38, cy);
  ctx.stroke();
  label(ctx, "ATTITUDE", cx, cy + r + 16, 13, AMBER);
}

function drawWarnings(ctx, plane, windInfo, time) {
  const warnings = [];
  if (plane.stalled) warnings.push({ text: "STALL — nose down, add power", colour: RED });
  else if (plane.speed < 34 && !plane.onGround) warnings.push({ text: "Slow — mind the stall", colour: AMBER });
  if (windInfo.warning) {
    const side = windInfo.warning.strength > 0 ? "from the west" : "from the east";
    warnings.push({ text: `Wind shear ahead ${side} — hold her steady`, colour: "#ffd97a" });
  } else if (Math.abs(windInfo.wind) > 5) {
    warnings.push({ text: "In the shear — crab into it", colour: "#ffd97a" });
  }
  if (plane.fuel < 18 && plane.fuel > 0) warnings.push({ text: "Fuel low — the runway is the plan now", colour: AMBER });
  if (plane.fuel <= 0) warnings.push({ text: "Engine dry — glide her home", colour: RED });
  if (plane.hull < 35) warnings.push({ text: "Hull badly dented — no more hard knocks", colour: RED });
  warnings.slice(0, 2).forEach((warning, i) => {
    const blink = warning.colour === RED && Math.sin(time * 6) > 0.35;
    panel(ctx, 390, 108 + i * 44, 500, 38, blink ? 0.85 : 0.66);
    label(ctx, `⚠ ${warning.text}`, 640, 128 + i * 44, 18, warning.colour);
  });
}

export function drawTitle(ctx, sortie, best) {
  ctx.fillStyle = "rgba(4,26,34,0.5)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 300, 92, 680, 470, 0.9);
  label(ctx, "EMBERWING", 640, 150, 58, CREAM);
  label(ctx, "A U R O R A   F E R R Y", 640, 198, 26, TEAL);
  label(ctx, "Lantern oil for the fjord villages, before the aurora fades.", 640, 240, 19, "rgba(255,243,214,0.92)");
  const lines = [
    "1 · Thread the aurora rings up the fjord",
    "2 · Drop lantern oil to the barge in the ice  (Space)",
    "3 · Land on the ice runway, slow and centred",
  ];
  lines.forEach((line, i) => label(ctx, line, 640, 292 + i * 36, 20, AMBER));
  label(ctx, "W/S throttle · ↑↓ pitch · ←→ / A D bank · Q E rudder", 640, 420, 18, CREAM);
  label(ctx, "Mouse steers too · wheel is throttle · G flaps · P pause · M mute", 640, 450, 18, CREAM);
  label(ctx, "Watch fuel, hull and the wind shear between the peaks.", 640, 486, 17, "rgba(255,243,214,0.85)");
  label(ctx, best > 0 ? `Best score ${best} · Press Enter or click to fly` : "Press Enter or click to fly", 640, 528, 21, TEAL);
  void sortie;
}

export function drawEndCard(ctx, sortie, plane, best) {
  panel(ctx, 320, 168, 640, 360, 0.84);
  label(ctx, sortie.landingScore > 0 ? "OIL DELIVERED" : "SORTIE OVER", 640, 222, 42, CREAM);
  label(ctx, sortie.verdict, 640, 268, 18, "rgba(255,243,214,0.92)");
  const rows = [
    ["Rings & drop", `${sortie.score - sortie.landingScore}`],
    ["Landing", sortie.landingScore > 0 ? `${sortie.landingScore}` : "—"],
    ["Hull / fuel left", `${Math.round(plane.hull)} / ${Math.round(plane.fuel)}`],
    ["Final score", `${sortie.score}`],
    ["Best", `${best}`],
  ];
  rows.forEach(([name, value], i) => {
    label(ctx, name, 430, 318 + i * 36, 19, AMBER, "left");
    label(ctx, value, 850, 318 + i * 36, 19, CREAM, "right");
  });
  label(ctx, "Enter — next sortie, tighter rings, stronger wind", 640, 502, 19, TEAL);
}

function drawCentreCard(ctx, title, sub) {
  panel(ctx, 440, 286, 400, 130, 0.85);
  label(ctx, title, 640, 332, 40, CREAM);
  label(ctx, sub, 640, 378, 18, TEAL);
}
