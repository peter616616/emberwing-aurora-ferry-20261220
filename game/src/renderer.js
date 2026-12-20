// Chase-view renderer: a painted fjord at dusk. The sky carries aurora
// ribbons over snow peaks; the ground is a projected mesh of water, ice,
// pine slopes and snow; landmarks, rings and the runway are drawn as
// vector shapes in depth order; the biplane flies large in the foreground
// with lantern crates glowing under its wings.

import { RUNWAY, terrainColour, terrainHeight } from "./world.js";

export const VIEW = { width: 1280, height: 720, focal: 640 };

export function cameraFor(plane) {
  const back = 30;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    z: plane.z - Math.cos(plane.heading) * back,
    alt: plane.alt + 10.5,
    heading: plane.heading,
    pitch: plane.pitch,
    roll: plane.roll,
  };
}

// Project a world point. Returns null behind the camera.
export function project(camera, x, y, z) {
  const dx = x - camera.x;
  const dz = z - camera.z;
  const sin = Math.sin(camera.heading);
  const cos = Math.cos(camera.heading);
  const forward = dx * sin + dz * cos;
  if (forward < 4) return null;
  const lateral = dx * cos - dz * sin;
  const horizon = 318 + camera.pitch * 430;
  const rollShift = -camera.roll * 46;
  return {
    x: VIEW.width / 2 + (lateral / forward) * VIEW.focal,
    y: horizon + ((camera.alt - y) / forward) * VIEW.focal + rollShift * (lateral / forward),
    forward,
    scale: VIEW.focal / forward,
  };
}

function mix(colour, fog, t) {
  return `rgb(${Math.round(colour[0] + (fog[0] - colour[0]) * t)},${Math.round(colour[1] + (fog[1] - colour[1]) * t)},${Math.round(colour[2] + (fog[2] - colour[2]) * t)})`;
}

export function drawSky(ctx, camera, time) {
  const horizon = 318 + camera.pitch * 430;
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizon + 160, 200));
  sky.addColorStop(0, "#123a5e");
  sky.addColorStop(0.42, "#1d5a74");
  sky.addColorStop(0.78, "#4f8b8d");
  sky.addColorStop(1, "#e8a56b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Stars fading toward the dusk band.
  ctx.fillStyle = "rgba(255,246,220,0.85)";
  for (let i = 0; i < 130; i++) {
    const sx = ((i * 173.3 + camera.heading * -140) % 1400 + 1400) % 1400 - 60;
    const sy = ((i * 97.7) % 300) * (horizon / 360);
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i * 1.7));
    ctx.globalAlpha = twinkle * Math.max(0, 1 - sy / 330);
    ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
  }
  ctx.globalAlpha = 1;

  drawAurora(ctx, camera, time, horizon);
  drawMoon(ctx, camera, horizon);
  drawFarPeaks(ctx, camera, horizon);
}

function drawAurora(ctx, camera, time, horizon) {
  const bands = [
    { base: 40, amp: 26, colour: "94,255,176", alpha: 0.20, speed: 0.16 },
    { base: 78, amp: 32, colour: "64,224,208", alpha: 0.15, speed: -0.11 },
    { base: 112, amp: 22, colour: "255,138,196", alpha: 0.10, speed: 0.08 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (const band of bands) {
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      for (let x = -40; x <= VIEW.width + 40; x += 32) {
        const wave = Math.sin(x * 0.0042 + time * band.speed + layer * 0.55 - camera.heading * 1.4)
          + 0.55 * Math.sin(x * 0.0095 - time * band.speed * 1.7 + layer);
        const y = band.base + wave * band.amp + layer * 17 + (horizon - 318) * 0.35;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = VIEW.width + 40; x >= -40; x -= 32) {
        const wave = Math.sin(x * 0.0042 + time * band.speed + layer * 0.55 - camera.heading * 1.4)
          + 0.55 * Math.sin(x * 0.0095 - time * band.speed * 1.7 + layer);
        const y = band.base + wave * band.amp + layer * 13 + 42 + layer * 18 + (horizon - 318) * 0.35;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, band.base - 30, 0, band.base + 150);
      grad.addColorStop(0, `rgba(${band.colour},${band.alpha})`);
      grad.addColorStop(1, `rgba(${band.colour},0)`);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    // Vertical rays shimmering inside the curtain.
    ctx.strokeStyle = `rgba(${band.colour},0.07)`;
    ctx.lineWidth = 4;
    for (let i = 0; i < 18; i++) {
      const x = ((i * 61 + Math.sin(time * 0.3 + i) * 18) % 1340 + 1340) % 1340 - 30;
      const top = band.base + Math.sin(x * 0.0042 + time * band.speed) * band.amp;
      ctx.beginPath();
      ctx.moveTo(x, top + 4);
      ctx.lineTo(x + 9, top + 48 + 14 * Math.sin(i * 2.3 + time));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawMoon(ctx, camera, horizon) {
  const x = 1055 - Math.sin(camera.heading) * 130;
  const y = Math.min(horizon - 178, 118);
  const halo = ctx.createRadialGradient(x, y, 6, x, y, 74);
  halo.addColorStop(0, "rgba(255,244,205,0.55)");
  halo.addColorStop(1, "rgba(255,244,205,0)");
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(x, y, 74, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath(); ctx.arc(x, y, 27, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(214,196,150,0.55)";
  for (const [dx, dy, r] of [[-8, -5, 5], [9, 7, 4], [3, -12, 3]]) {
    ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFarPeaks(ctx, camera, horizon) {
  const layers = [
    { lift: 76, colour: "#6d8fa3", snow: "#e6f0f3", step: 210, seed: 3 },
    { lift: 50, colour: "#46697c", snow: "#cfe0e8", step: 165, seed: 11 },
  ];
  for (const layer of layers) {
    const offset = ((camera.heading * 260) % layer.step + layer.step) % layer.step;
    for (let i = -1; i < 10; i++) {
      const cx = i * layer.step - offset + layer.step / 2;
      const peakH = layer.lift * (0.72 + 0.45 * Math.abs(Math.sin(i * 2.17 + layer.seed)));
      const base = horizon + 26;
      ctx.fillStyle = layer.colour;
      ctx.beginPath();
      ctx.moveTo(cx - layer.step * 0.78, base);
      ctx.lineTo(cx, base - peakH);
      ctx.lineTo(cx + layer.step * 0.78, base);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = layer.snow;
      ctx.beginPath();
      ctx.moveTo(cx - layer.step * 0.20, base - peakH * 0.74);
      ctx.lineTo(cx, base - peakH);
      ctx.lineTo(cx + layer.step * 0.20, base - peakH * 0.74);
      ctx.lineTo(cx + layer.step * 0.07, base - peakH * 0.66);
      ctx.lineTo(cx, base - peakH * 0.73);
      ctx.lineTo(cx - layer.step * 0.08, base - peakH * 0.65);
      ctx.closePath(); ctx.fill();
    }
  }
}

// The ground mesh: rings of quads fanning out from the camera, coloured by
// terrain and hazed with distance. Near rows are small for detail on
// approach; far rows stretch to the horizon.
export function drawTerrain(ctx, camera) {
  const fog = [148, 176, 188];
  const distances = [];
  let d = 26;
  while (d < 4600) { distances.push(d); d *= 1.125; }
  distances.push(5200);
  const fractions = [];
  for (let f = -1.26; f <= 1.261; f += 0.07) fractions.push(f);
  const sin = Math.sin(camera.heading);
  const cos = Math.cos(camera.heading);

  const rows = distances.map((dist) => fractions.map((frac) => {
    const lateral = frac * dist;
    const wx = camera.x + sin * dist + cos * lateral;
    const wz = camera.z + cos * dist - sin * lateral;
    const h = terrainHeight(wx, wz);
    const p = project(camera, wx, h, wz);
    return { p, wx, wz, h };
  }));

  for (let r = rows.length - 2; r >= 0; r--) {
    const dist = distances[r];
    const fogT = Math.min(0.85, Math.max(0, (dist - 380) / 3200));
    for (let c = 0; c < fractions.length - 1; c++) {
      const a = rows[r][c], b = rows[r][c + 1], e = rows[r + 1][c + 1], f = rows[r + 1][c];
      if (!a.p || !b.p || !e.p || !f.p) continue;
      const midH = (a.h + b.h + e.h + f.h) / 4;
      const colour = terrainColour((a.wx + e.wx) / 2, (a.wz + e.wz) / 2, midH);
      // Slope shading: faces tilted toward the dusk glow read warmer.
      const shade = Math.max(-0.16, Math.min(0.20, (f.h - a.h) * 0.004))
        + 0.025 * Math.sin(a.wx * 0.05 + a.wz * 0.031);
      const shaded = colour.map((v) => Math.max(0, Math.min(255, v * (1 + shade))));
      ctx.fillStyle = mix(shaded, fog, fogT);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y);
      ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(e.p.x, e.p.y);
      ctx.lineTo(f.p.x, f.p.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  drawRunwayMarkings(ctx, camera);
}

function groundQuad(ctx, camera, corners, fill) {
  const pts = corners.map(([x, z]) => project(camera, x, terrainHeight(x, z) + 0.6, z));
  if (pts.some((p) => !p)) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
}

function drawRunwayMarkings(ctx, camera) {
  const { x, z0, z1, halfWidth } = RUNWAY;
  // Threshold bars and centreline dashes on the ice.
  for (let i = -2; i <= 2; i++) {
    groundQuad(ctx, camera, [
      [x + i * 12 - 3.4, z0 + 14], [x + i * 12 + 3.4, z0 + 14],
      [x + i * 12 + 3.4, z0 + 58], [x + i * 12 - 3.4, z0 + 58],
    ], "rgba(255,250,235,0.92)");
  }
  for (let z = z0 + 110; z < z1 - 60; z += 96) {
    groundQuad(ctx, camera, [
      [x - 2.2, z], [x + 2.2, z], [x + 2.2, z + 46], [x - 2.2, z + 46],
    ], "rgba(255,250,235,0.85)");
  }
  // Edge lanterns: warm dots the pilot lines up on final.
  for (let z = z0 - 30; z <= z1 + 20; z += 78) {
    for (const side of [-1, 1]) {
      const p = project(camera, x + side * (halfWidth + 7), 3.4, z);
      if (!p || p.forward > 3200) continue;
      const r = Math.max(1.6, Math.min(9, p.scale * 2.6));
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.2);
      glow.addColorStop(0, "rgba(255,196,96,0.95)");
      glow.addColorStop(1, "rgba(255,150,60,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe3a3";
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// Landmarks, rings and the falling crate, far to near so nearer shapes
// overlap farther ones the way the eye expects.
export function drawObjects(ctx, camera, landmarks, sortie, time) {
  const drawables = [];
  for (const item of landmarks) {
    const p = project(camera, item.x, item.y, item.z);
    if (p && p.forward > 58 && p.forward < 3400 && p.x > -260 && p.x < VIEW.width + 260) {
      drawables.push({ forward: p.forward, draw: () => drawLandmark(ctx, camera, item, p, time) });
    }
  }
  if (sortie.phase === "rings") {
    sortie.rings.forEach((ring, i) => {
      if (ring.passed) return;
      const p = project(camera, ring.x, ring.y, ring.z);
      if (p && p.forward < 3400) {
        drawables.push({ forward: p.forward, draw: () => drawRing(ctx, p, ring, i === sortie.ringIndex, time) });
      }
    });
  }
  if (sortie.crate) {
    const c = sortie.crate;
    const p = project(camera, c.x, c.y, c.z);
    if (p) drawables.push({ forward: p.forward, draw: () => drawCrate(ctx, p, c) });
  }
  drawables.sort((a, b) => b.forward - a.forward);
  for (const d of drawables) d.draw();
}

function drawRing(ctx, p, ring, active, time) {
  const r = Math.max(4, ring.radius * p.scale);
  const pulse = active ? 1 + Math.sin(time * 3.2) * 0.035 : 1;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, 0.94);
  if (active) {
    const glow = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r * 1.45);
    glow.addColorStop(0, "rgba(110,255,190,0)");
    glow.addColorStop(0.72, "rgba(110,255,190,0.34)");
    glow.addColorStop(1, "rgba(110,255,190,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.45 * pulse, 0, Math.PI * 2); ctx.fill();
  }
  ctx.lineWidth = Math.max(2, Math.min(15, r * 0.10));
  ctx.strokeStyle = active ? "#7dffc4" : "rgba(150,220,205,0.55)";
  ctx.beginPath(); ctx.arc(0, 0, r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = Math.max(1, Math.min(5, r * 0.035));
  ctx.strokeStyle = active ? "#fff2c8" : "rgba(255,242,200,0.5)";
  ctx.beginPath(); ctx.arc(0, 0, r * pulse * 0.93, 0, Math.PI * 2); ctx.stroke();
  // Lantern beads around the rim.
  const beads = 10;
  for (let i = 0; i < beads; i++) {
    const a = (i / beads) * Math.PI * 2 + time * (active ? 0.5 : 0.1);
    const bx = Math.cos(a) * r * pulse;
    const by = Math.sin(a) * r * pulse;
    ctx.fillStyle = i % 2 ? "#ffb35c" : "#ffe9a8";
    ctx.beginPath(); ctx.arc(bx, by, Math.max(1.2, Math.min(6, r * 0.045)), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawCrate(ctx, p, crate) {
  const s = Math.max(3, Math.min(34, p.scale * 5));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(crate.spin) * 0.5);
  ctx.fillStyle = "#8a5a2e";
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.strokeStyle = "#5e3c1c";
  ctx.lineWidth = Math.max(1, s * 0.09);
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.beginPath();
  ctx.moveTo(-s / 2, -s / 2); ctx.lineTo(s / 2, s / 2);
  ctx.moveTo(s / 2, -s / 2); ctx.lineTo(-s / 2, s / 2);
  ctx.stroke();
  ctx.fillStyle = "#ffd97a";
  ctx.beginPath(); ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Little parachute canopy above the oil crate.
  ctx.fillStyle = "rgba(255,150,90,0.92)";
  ctx.beginPath();
  ctx.arc(p.x, p.y - s * 0.95, s * 0.85, Math.PI, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,240,210,0.8)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.85, p.y - s * 0.95); ctx.lineTo(p.x, p.y - s * 0.4);
  ctx.moveTo(p.x + s * 0.85, p.y - s * 0.95); ctx.lineTo(p.x, p.y - s * 0.4);
  ctx.stroke();
}

function drawLandmark(ctx, camera, item, p, time) {
  const s = p.scale;
  if (item.kind === "floe") {
    const w = Math.min(175, item.size * s);
    if (w < 2 || p.forward < 85) return;
    ctx.fillStyle = "rgba(226,242,246,0.92)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, w, w * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(170,205,220,0.8)";
    ctx.beginPath();
    ctx.ellipse(p.x - w * 0.18, p.y - w * 0.05, w * 0.55, w * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (item.kind === "buoy") {
    const r = Math.max(1.4, Math.min(7, s * 2.2));
    const bob = Math.sin(time * 1.6 + item.z * 0.05) * r * 0.4;
    const glow = ctx.createRadialGradient(p.x, p.y + bob, 0, p.x, p.y + bob, r * 4);
    glow.addColorStop(0, "rgba(255,190,90,0.9)");
    glow.addColorStop(1, "rgba(255,150,60,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(p.x, p.y + bob, r * 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffe6a8";
    ctx.beginPath(); ctx.arc(p.x, p.y + bob, r * 0.6, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (item.kind === "pine") {
    const h = item.size * s;
    if (h < 3) return;
    ctx.fillStyle = "#173f33";
    for (let tier = 0; tier < 3; tier++) {
      const w = h * (0.42 - tier * 0.1);
      const baseY = p.y - h * tier * 0.26;
      ctx.beginPath();
      ctx.moveTo(p.x - w, baseY);
      ctx.lineTo(p.x, baseY - h * 0.52);
      ctx.lineTo(p.x + w, baseY);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "rgba(240,248,250,0.85)";
    ctx.beginPath();
    ctx.moveTo(p.x - h * 0.09, p.y - h * 0.88);
    ctx.lineTo(p.x, p.y - h * 1.04);
    ctx.lineTo(p.x + h * 0.09, p.y - h * 0.88);
    ctx.closePath(); ctx.fill();
    return;
  }
  if (item.kind === "cabin") {
    const w = item.size * s * 1.5;
    const h = item.size * s;
    if (w < 3) return;
    ctx.fillStyle = item.warm > 0.5 ? "#6e4630" : "#5d4a3a";
    ctx.fillRect(p.x - w / 2, p.y - h * 0.62, w, h * 0.62);
    ctx.fillStyle = "#eef4f6";
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.62, p.y - h * 0.6);
    ctx.lineTo(p.x, p.y - h * 1.08);
    ctx.lineTo(p.x + w * 0.62, p.y - h * 0.6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd97a";
    const win = Math.max(1.2, w * 0.13);
    ctx.fillRect(p.x - w * 0.3, p.y - h * 0.44, win, win * 1.15);
    ctx.fillRect(p.x + w * 0.14, p.y - h * 0.44, win, win * 1.15);
    // Chimney smoke curling into the dusk.
    ctx.fillStyle = "rgba(235,242,244,0.4)";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(p.x + w * 0.26 + Math.sin(time + i * 1.4 + item.x) * 2, p.y - h * (1.05 + i * 0.22), Math.max(1, w * (0.08 + i * 0.05)), 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (item.kind === "lighthouse") {
    const h = item.size * s;
    const w = h * 0.20;
    // Rotating beam first, under the tower.
    const beamAngle = Math.sin(time * 0.55) * 0.9;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const beam = ctx.createLinearGradient(p.x, p.y - h, p.x + Math.sin(beamAngle) * h * 4.4, p.y - h * 0.55);
    beam.addColorStop(0, "rgba(255,232,160,0.5)");
    beam.addColorStop(1, "rgba(255,232,160,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - h * 0.97);
    ctx.lineTo(p.x + Math.sin(beamAngle) * h * 4.4, p.y - h * 0.78);
    ctx.lineTo(p.x + Math.sin(beamAngle) * h * 4.4, p.y - h * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    for (let band = 0; band < 4; band++) {
      ctx.fillStyle = band % 2 ? "#c8433c" : "#f2ede0";
      const y0 = p.y - h * (band / 4) * 0.88;
      const y1 = p.y - h * ((band + 1) / 4) * 0.88;
      const w0 = w * (1 - band * 0.09);
      const w1 = w * (1 - (band + 1) * 0.09);
      ctx.beginPath();
      ctx.moveTo(p.x - w0, y0); ctx.lineTo(p.x + w0, y0);
      ctx.lineTo(p.x + w1, y1); ctx.lineTo(p.x - w1, y1);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#2c3438";
    ctx.fillRect(p.x - w * 0.72, p.y - h * 1.0, w * 1.44, h * 0.07);
    ctx.fillStyle = "#ffe9a0";
    ctx.fillRect(p.x - w * 0.5, p.y - h * 0.97, w, h * 0.09);
    ctx.fillStyle = "#8c2f2a";
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.8, p.y - h);
    ctx.lineTo(p.x, p.y - h * 1.13);
    ctx.lineTo(p.x + w * 0.8, p.y - h);
    ctx.closePath(); ctx.fill();
    return;
  }
  if (item.kind === "barge") {
    const w = item.size * s * 2.1;
    const h = item.size * s;
    if (w < 4) return;
    // Hull and deck.
    ctx.fillStyle = "#4a3428";
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, p.y - h * 0.16);
    ctx.lineTo(p.x + w / 2, p.y - h * 0.16);
    ctx.lineTo(p.x + w * 0.42, p.y + h * 0.10);
    ctx.lineTo(p.x - w * 0.42, p.y + h * 0.10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#7a5a38";
    ctx.fillRect(p.x - w * 0.46, p.y - h * 0.30, w * 0.92, h * 0.15);
    // Target circle painted on deck.
    ctx.strokeStyle = "#ffd97a";
    ctx.lineWidth = Math.max(1.2, h * 0.045);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - h * 0.30, w * 0.24, h * 0.10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffb35c";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - h * 0.30, w * 0.07, h * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cabin, mast and a string of lanterns.
    ctx.fillStyle = "#5d4632";
    ctx.fillRect(p.x + w * 0.26, p.y - h * 0.62, w * 0.17, h * 0.34);
    ctx.fillStyle = "#ffd97a";
    ctx.fillRect(p.x + w * 0.30, p.y - h * 0.54, w * 0.05, h * 0.09);
    ctx.fillRect(p.x + w * 0.38, p.y - h * 0.54, w * 0.05, h * 0.09);
    ctx.strokeStyle = "#3a2c20";
    ctx.lineWidth = Math.max(1.2, h * 0.05);
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.30, p.y - h * 0.28);
    ctx.lineTo(p.x - w * 0.30, p.y - h * 1.05);
    ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const lx = p.x - w * 0.30 + t * w * 0.72;
      const ly = p.y - h * 1.05 + Math.sin(t * Math.PI) * h * 0.22 + t * h * 0.38;
      const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, h * 0.16);
      glow.addColorStop(0, "rgba(255,196,96,0.95)");
      glow.addColorStop(1, "rgba(255,150,60,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lx, ly, h * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe6a8";
      ctx.beginPath(); ctx.arc(lx, ly, Math.max(1.2, h * 0.035), 0, Math.PI * 2); ctx.fill();
    }
  }
}

// The Emberwing herself, seen from behind and slightly above: cream and
// ember-orange biplane on skis, lantern crates slung under the lower wing,
// navigation lights lit, prop a translucent disc ahead of the nose.
export function drawAircraft(ctx, plane, time, particles) {
  const cx = VIEW.width / 2;
  const cy = 512 - plane.pitch * 66 + Math.sin(time * 2.1) * 2.2;
  const shake = plane.buffet * 5;
  const jx = (Math.random() - 0.5) * shake;
  const jy = (Math.random() - 0.5) * shake;

  // Wingtip vortex trails and exhaust puffs behind her.
  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, particle.life) * 0.5;
    ctx.fillStyle = particle.warm ? "#ffd9a0" : "#eaf6f8";
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(cx + jx, cy + jy);
  ctx.rotate(plane.roll * 0.74);
  const squash = 1 - Math.abs(plane.pitch) * 0.35;
  ctx.scale(1, squash);

  // Propeller disc, ahead of and above the fuselage line from this view.
  ctx.save();
  ctx.translate(0, -34);
  ctx.fillStyle = "rgba(240,230,205,0.13)";
  ctx.beginPath(); ctx.ellipse(0, 0, 88, 62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,240,210,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, 88, 62, 0, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = plane.propAngle + i * (Math.PI * 2 / 3);
    ctx.strokeStyle = "rgba(90,58,32,0.55)";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 9);
    ctx.lineTo(Math.cos(a) * 82, Math.sin(a) * 58);
    ctx.stroke();
  }
  ctx.restore();

  // Lower wing, then skis and lantern crates beneath it.
  wing(ctx, 0, 34, 408, 30, "#e8dcc0", "#c85a32");
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#6e4a2c";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side * 34, 44); ctx.lineTo(side * 62, 96);
    ctx.moveTo(side * 62, 96); ctx.lineTo(side * 62, 44);
    ctx.stroke();
    ctx.fillStyle = "#8a5a34";
    roundRect(ctx, side * 62 - 52, 96, 104, 10, 5); ctx.fill();
    // Lantern crate with a lit window.
    const crateX = side * 128;
    const glow = ctx.createRadialGradient(crateX, 66, 2, crateX, 66, 46);
    glow.addColorStop(0, "rgba(255,196,96,0.75)");
    glow.addColorStop(1, "rgba(255,150,60,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(crateX, 66, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#7c4f28";
    roundRect(ctx, crateX - 24, 48, 48, 36, 4); ctx.fill();
    ctx.strokeStyle = "#54371a";
    ctx.lineWidth = 3;
    ctx.strokeRect(crateX - 24, 48, 48, 36);
    ctx.fillStyle = "#ffd97a";
    roundRect(ctx, crateX - 9, 58, 18, 16, 3); ctx.fill();
  }

  // Fuselage tapering to the tail, ember cheatline along her side.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, "#b8452a");
  body.addColorStop(0.5, "#e86a38");
  body.addColorStop(1, "#a83e26");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-40, -52);
  ctx.quadraticCurveTo(-46, 30, -20, 74);
  ctx.quadraticCurveTo(0, 92, 20, 74);
  ctx.quadraticCurveTo(46, 30, 40, -52);
  ctx.quadraticCurveTo(0, -72, -40, -52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f4e6c4";
  ctx.beginPath();
  ctx.moveTo(-40, -18);
  ctx.quadraticCurveTo(0, -4, 40, -18);
  ctx.lineTo(38, 6);
  ctx.quadraticCurveTo(0, 20, -38, 6);
  ctx.closePath(); ctx.fill();

  // Open cockpit with the pilot's helmet and scarf.
  ctx.fillStyle = "#3c2a1c";
  ctx.beginPath(); ctx.ellipse(0, -34, 25, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7c4a26";
  ctx.beginPath(); ctx.arc(0, -40, 15, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#e8b98a";
  ctx.beginPath(); ctx.arc(0, -38, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#22303a";
  roundRect(ctx, -12, -46, 24, 8, 4); ctx.fill(); // goggles strap
  ctx.fillStyle = "#2e7f86";
  ctx.beginPath();
  ctx.moveTo(10, -30);
  ctx.quadraticCurveTo(34 + Math.sin(time * 7) * 5, -22, 44, -8 + Math.sin(time * 9) * 4);
  ctx.quadraticCurveTo(26, -14, 12, -20);
  ctx.closePath(); ctx.fill();

  // Upper wing on cabane struts, the widest thing in frame.
  ctx.strokeStyle = "#6e4a2c";
  ctx.lineWidth = 6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 30, -28); ctx.lineTo(side * 92, -84);
    ctx.moveTo(side * 30, 22); ctx.lineTo(side * 150, -70);
    ctx.moveTo(side * 168, -66); ctx.lineTo(side * 168, 26);
    ctx.moveTo(side * 92, -84); ctx.lineTo(side * 92, 30);
    ctx.stroke();
  }
  wing(ctx, 0, -92, 520, 36, "#f2e4c2", "#c85a32");

  // Tailplane and fin with the ember-wing badge.
  wing(ctx, 0, 78, 196, 22, "#e8dcc0", "#c85a32");
  ctx.fillStyle = "#c85a32";
  ctx.beginPath();
  ctx.moveTo(-6, 84);
  ctx.quadraticCurveTo(-4, 26, 0, 14);
  ctx.quadraticCurveTo(10, 30, 12, 84);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd97a";
  ctx.beginPath();
  ctx.moveTo(1, 34);
  ctx.quadraticCurveTo(14, 44, 3, 58);
  ctx.quadraticCurveTo(-6, 46, 1, 34);
  ctx.fill();

  // Navigation lights: red to port, green to starboard, white at the tail.
  navLight(ctx, -258, -88, "#ff5a4e");
  navLight(ctx, 258, -88, "#51ff9a");
  navLight(ctx, 0, 92, "#fff6da");
  ctx.restore();

  if (plane.damageFlash > 0) {
    ctx.fillStyle = `rgba(255,80,50,${plane.damageFlash * 0.16})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function wing(ctx, cx, cy, span, chord, fill, tip) {
  ctx.fillStyle = fill;
  roundRect(ctx, cx - span / 2, cy - chord / 2, span, chord, chord / 2);
  ctx.fill();
  ctx.fillStyle = tip;
  roundRect(ctx, cx - span / 2, cy - chord / 2, span * 0.11, chord, chord / 2);
  ctx.fill();
  roundRect(ctx, cx + span / 2 - span * 0.11, cy - chord / 2, span * 0.11, chord, chord / 2);
  ctx.fill();
  // Rib stitching lines.
  ctx.strokeStyle = "rgba(140,110,70,0.35)";
  ctx.lineWidth = 2;
  for (let x = -span / 2 + 34; x < span / 2 - 20; x += 34) {
    ctx.beginPath();
    ctx.moveTo(cx + x, cy - chord / 2 + 4);
    ctx.lineTo(cx + x, cy + chord / 2 - 4);
    ctx.stroke();
  }
}

function navLight(ctx, x, y, colour) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 22);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
