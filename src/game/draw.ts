import type { AccessoryId } from "./types";
import { PALETTES } from "./types";

export interface DrawAnimalOpts {
  accessory?: AccessoryId;
  idleKind?: number;
  idleQ?: number;
  stage?: number;
}

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
export function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}
export function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x, y + s * 0.1, x - s * 0.5, y - s * 0.15, x - s * 0.5, y + s * 0.12);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.38, x - s * 0.18, y + s * 0.55, x, y + s * 0.75);
  ctx.bezierCurveTo(x + s * 0.18, y + s * 0.55, x + s * 0.5, y + s * 0.38, x + s * 0.5, y + s * 0.12);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 0.15, x, y + s * 0.1, x, y + s * 0.35);
  ctx.closePath();
}
export function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, outer: number, inner: number, points = 5, rot = -Math.PI / 2): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / points;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
export function sparklePath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x, y, x + s, y);
  ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s, y);
  ctx.quadraticCurveTo(x, y, x, y - s);
  ctx.closePath();
}

export const MACARON_RAINBOW = ["#FF9EC4", "#FFD27A", "#A8E6A1", "#8FD3FF", "#C9A8FF", "#FFB7D5", "#FFE79A"];

export function heartbeatPulse(now: number, seed: number): number {
  const t = ((now / 780) + seed * 0.013) % 1;
  if (t < 0.12) return Math.sin((t / 0.12) * Math.PI);
  if (t < 0.28) return 0.48 * Math.sin(((t - 0.12) / 0.16) * Math.PI);
  return 0;
}

export function drawPulseHalo(
  ctx: CanvasRenderingContext2D,
  half: number,
  size: number,
  now: number,
  seed: number,
  inner: string,
  outer: string,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(now / 240 + seed);
  ctx.save();
  ctx.globalAlpha *= 0.42 + 0.38 * pulse;
  ctx.strokeStyle = outer;
  ctx.lineWidth = 9 + 4.5 * pulse;
  rr(ctx, -half - 4.5 - pulse * 2, -half - 4.5 - pulse * 2, size + 9 + pulse * 4, size + 9 + pulse * 4, 17);
  ctx.stroke();
  ctx.globalAlpha *= 0.95;
  ctx.strokeStyle = inner;
  ctx.lineWidth = 3.6 + 1.6 * pulse;
  rr(ctx, -half - 2, -half - 2, size + 4, size + 4, 15);
  ctx.stroke();
  ctx.restore();
}

export function drawCandyArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: "left" | "right" | "up" | "down",
  size: number,
  now: number,
  seed: number,
): void {
  const breath = 1.8 * (0.5 + 0.5 * Math.sin(now / 260 + seed));
  let ox = 0;
  let oy = 0;
  let rot = 0;
  if (dir === "left") {
    ox = -breath;
    rot = Math.PI;
  } else if (dir === "right") {
    ox = breath;
  } else if (dir === "up") {
    oy = -breath;
    rot = -Math.PI / 2;
  } else {
    oy = breath;
    rot = Math.PI / 2;
  }
  ctx.save();
  ctx.translate(x + ox, y + oy);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(size * 0.62, 0);
  ctx.lineTo(-size * 0.38, -size * 0.58);
  ctx.lineTo(-size * 0.12, 0);
  ctx.lineTo(-size * 0.38, size * 0.58);
  ctx.closePath();
  const g = ctx.createLinearGradient(-size, -size, size, size);
  g.addColorStop(0, "#FF7EAE");
  g.addColorStop(0.45, "#FFD27A");
  g.addColorStop(1, "#8FD3FF");
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(3.1, size * 0.38);
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.beginPath();
  ctx.moveTo(size * 0.22, -size * 0.1);
  ctx.lineTo(-size * 0.1, -size * 0.32);
  ctx.lineTo(-size * 0.02, -size * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawStripeCandyBands(
  ctx: CanvasRenderingContext2D,
  half: number,
  size: number,
  now: number,
  horizontal: boolean,
): void {
  ctx.save();
  rr(ctx, -half, -half, size, size, 13);
  ctx.clip();
  const flow = (now / 520) % (Math.PI * 2);
  const lanes = [-half * 0.62, half * 0.6];
  for (let i = 0; i < lanes.length; i++) {
    const wobble = Math.sin(flow + i * 1.4) * 1.6;
    const g = horizontal
      ? ctx.createLinearGradient(-half, 0, half, 0)
      : ctx.createLinearGradient(0, -half, 0, half);
    const shift = (Math.sin(flow * 1.3 + i) + 1) * 0.5;
    g.addColorStop(0, "rgba(255,126,174,0.55)");
    g.addColorStop(Math.max(0.12, shift * 0.4), "rgba(255,196,92,0.98)");
    g.addColorStop(Math.min(0.88, 0.32 + shift * 0.42), "rgba(255,255,255,1)");
    g.addColorStop(Math.min(0.96, 0.58 + shift * 0.3), "rgba(110,196,255,0.98)");
    g.addColorStop(1, "rgba(186,150,255,0.55)");
    ctx.fillStyle = g;
    if (horizontal) rr(ctx, -half - 2, lanes[i] - 5.1 + wobble, size + 4, 10.2, 5);
    else rr(ctx, lanes[i] - 5.1 + wobble, -half - 2, 10.2, size + 4, 5);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    if (horizontal) rr(ctx, -half - 2, lanes[i] - 1.5 + wobble, size + 4, 3, 1.5);
    else rr(ctx, lanes[i] - 1.5 + wobble, -half - 2, 3, size + 4, 1.5);
    ctx.fill();
  }
  const spark = ((now / 780) % 1) * (size + 16) - 8;
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  if (horizontal) {
    sparklePath(ctx, -half + spark, lanes[0], 4.2);
    ctx.fill();
    sparklePath(ctx, half - spark, lanes[1], 3.8);
    ctx.fill();
  } else {
    sparklePath(ctx, lanes[0], -half + spark, 4.2);
    ctx.fill();
    sparklePath(ctx, lanes[1], half - spark, 3.8);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHeartBadge(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, now: number, seed: number): void {
  const bounce = Math.sin(now / 170 + seed) * 1.5;
  const beat = 1 + 0.1 * heartbeatPulse(now, seed);
  ctx.save();
  ctx.translate(x, y + bounce);
  ctx.scale(beat, beat);
  ctx.lineJoin = "round";
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = "#FFFFFF";
  heartPath(ctx, 0, 0, s);
  ctx.stroke();
  const g = ctx.createRadialGradient(-s * 0.12, -s * 0.08, s * 0.08, 0, s * 0.1, s * 0.7);
  g.addColorStop(0, "#FFD0DE");
  g.addColorStop(0.35, "#FF7AA3");
  g.addColorStop(1, "#F04378");
  ctx.fillStyle = g;
  heartPath(ctx, 0, 0, s);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ellipse(ctx, -s * 0.18, -s * 0.02, s * 0.16, s * 0.1, -0.5);
  ctx.fill();
  ctx.restore();
}

export function drawOrbitSparkles(
  ctx: CanvasRenderingContext2D,
  now: number,
  seed: number,
  count: number,
  radius: number,
  colors: string[],
): void {
  for (let k = 0; k < count; k++) {
    const a = now / (920 + k * 80) + seed * 0.07 + (k * Math.PI * 2) / count;
    const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now / 180 + k * 1.7 + seed));
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius * 0.92;
    ctx.save();
    ctx.globalAlpha *= twinkle;
    ctx.fillStyle = colors[k % colors.length];
    sparklePath(ctx, px, py, 4.6 + twinkle * 2.2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    sparklePath(ctx, px, py, 2.2 + twinkle * 0.9);
    ctx.fill();
    ctx.restore();
  }
}

export function drawRainbowStarburst(ctx: CanvasRenderingContext2D, half: number, now: number): void {
  ctx.save();
  ctx.rotate(now / 1600);
  for (let k = 0; k < 12; k++) {
    ctx.rotate(Math.PI / 6);
    ctx.globalAlpha = 0.48 + 0.22 * Math.sin(now / 280 + k);
    ctx.fillStyle = MACARON_RAINBOW[k % MACARON_RAINBOW.length];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-7.2, -half - 12);
    ctx.lineTo(7.2, -half - 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.rotate(-now / 2100);
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, half + 5.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawEyes(ctx: CanvasRenderingContext2D, ex: number, ey: number, r: number, blink: boolean, happy: boolean): void {
  for (const s of [-1, 1]) {
    const x = s * ex;
    if (blink || happy) {
      ctx.strokeStyle = "#4A3140";
      ctx.lineWidth = r * 0.42;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (happy) ctx.arc(x, ey + r * 0.3, r * 0.9, Math.PI * 1.15, Math.PI * 1.85);
      else {
        ctx.moveTo(x - r * 0.8, ey);
        ctx.quadraticCurveTo(x, ey + r * 0.7, x + r * 0.8, ey);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = "#3E2A36";
      ellipse(ctx, x, ey, r * 0.82, r);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ellipse(ctx, x - r * 0.28, ey - r * 0.38, r * 0.34, r * 0.38);
      ctx.fill();
      ellipse(ctx, x + r * 0.3, ey + r * 0.36, r * 0.16, r * 0.17);
      ctx.fill();
    }
  }
}
export function blush(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, color = "rgba(255,122,160,0.55)"): void {
  ctx.fillStyle = color;
  for (const s of [-1, 1]) {
    ellipse(ctx, s * x, y, rx, rx * 0.62);
    ctx.fill();
  }
}

function furTufts(ctx: CanvasRenderingContext2D, R: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.1, R * 0.045);
  ctx.lineCap = "round";
  ctx.globalAlpha *= 0.45;
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI * 0.92 + (i / 7) * Math.PI * 0.84;
    const x = Math.cos(a) * R * 0.86;
    const y = Math.sin(a) * R * 0.74;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * R * 0.16, y + Math.sin(a) * R * 0.16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAccessory(ctx: CanvasRenderingContext2D, R: number, accessory: AccessoryId): void {
  if (!accessory || accessory === "none") return;
  ctx.save();
  if (accessory === "bow") {
    ctx.fillStyle = "#FF7AA8";
    ctx.beginPath();
    ctx.moveTo(0, -R * 0.92);
    ctx.quadraticCurveTo(-R * 0.42, -R * 1.22, -R * 0.18, -R * 0.78);
    ctx.quadraticCurveTo(0, -R * 0.7, 0, -R * 0.92);
    ctx.quadraticCurveTo(R * 0.42, -R * 1.22, R * 0.18, -R * 0.78);
    ctx.quadraticCurveTo(0, -R * 0.7, 0, -R * 0.92);
    ctx.fill();
    ctx.fillStyle = "#FFE08A";
    ellipse(ctx, 0, -R * 0.9, R * 0.1, R * 0.1);
    ctx.fill();
  } else if (accessory === "crown") {
    ctx.fillStyle = "#FFD56A";
    ctx.beginPath();
    ctx.moveTo(-R * 0.42, -R * 0.72);
    ctx.lineTo(-R * 0.28, -R * 1.18);
    ctx.lineTo(-R * 0.08, -R * 0.86);
    ctx.lineTo(0, -R * 1.28);
    ctx.lineTo(R * 0.08, -R * 0.86);
    ctx.lineTo(R * 0.28, -R * 1.18);
    ctx.lineTo(R * 0.42, -R * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#FF8FB1";
    ellipse(ctx, 0, -R * 1.18, R * 0.07, R * 0.07);
    ctx.fill();
  } else if (accessory === "strawberry") {
    ctx.fillStyle = "#FF6F8F";
    ellipse(ctx, 0, -R * 0.98, R * 0.34, R * 0.28);
    ctx.fill();
    ctx.fillStyle = "#7BC67A";
    ctx.beginPath();
    ctx.moveTo(-R * 0.16, -R * 1.18);
    ctx.lineTo(0, -R * 1.38);
    ctx.lineTo(R * 0.16, -R * 1.18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#FFE08A";
    ellipse(ctx, -R * 0.1, -R * 0.98, R * 0.04, R * 0.05);
    ctx.fill();
    ellipse(ctx, R * 0.1, -R * 0.92, R * 0.04, R * 0.05);
    ctx.fill();
  } else if (accessory === "scarf") {
    ctx.fillStyle = "#FFB3CC";
    rr(ctx, -R * 0.62, R * 0.42, R * 1.24, R * 0.22, R * 0.1);
    ctx.fill();
    ctx.fillStyle = "#FF8FB1";
    rr(ctx, R * 0.18, R * 0.52, R * 0.22, R * 0.42, R * 0.08);
    ctx.fill();
  } else if (accessory === "sunglasses") {
    ctx.fillStyle = "rgba(70,50,70,0.82)";
    rr(ctx, -R * 0.62, -R * 0.22, R * 0.5, R * 0.28, R * 0.1);
    ctx.fill();
    rr(ctx, R * 0.12, -R * 0.22, R * 0.5, R * 0.28, R * 0.1);
    ctx.fill();
    ctx.strokeStyle = "#5A3A48";
    ctx.lineWidth = R * 0.05;
    ctx.beginPath();
    ctx.moveTo(-R * 0.12, -R * 0.1);
    ctx.lineTo(R * 0.12, -R * 0.1);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ellipse(ctx, -R * 0.46, -R * 0.14, R * 0.08, R * 0.05);
    ctx.fill();
  } else if (accessory === "moonHat") {
    ctx.fillStyle = "#6E55B8";
    ctx.beginPath();
    ctx.moveTo(-R * 0.42, -R * 0.7);
    ctx.quadraticCurveTo(0, -R * 1.42, R * 0.42, -R * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#FFE08A";
    starPath(ctx, R * 0.18, -R * 1.05, R * 0.12, R * 0.05);
    ctx.fill();
  } else if (accessory === "sakuraClip") {
    ctx.fillStyle = "#FF9EC4";
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ellipse(ctx, R * 0.42 + Math.cos(a) * R * 0.1, -R * 0.72 + Math.sin(a) * R * 0.1, R * 0.08, R * 0.05, a);
      ctx.fill();
    }
    ctx.fillStyle = "#FFE08A";
    ellipse(ctx, R * 0.42, -R * 0.72, R * 0.05, R * 0.05);
    ctx.fill();
  } else if (accessory === "rainbowBow") {
    ctx.fillStyle = "#FF7AA8";
    ellipse(ctx, -R * 0.16, R * 0.48, R * 0.16, R * 0.1);
    ctx.fill();
    ctx.fillStyle = "#8FD3FF";
    ellipse(ctx, R * 0.16, R * 0.48, R * 0.16, R * 0.1);
    ctx.fill();
    ctx.fillStyle = "#FFE08A";
    ellipse(ctx, 0, R * 0.48, R * 0.07, R * 0.07);
    ctx.fill();
  }
  ctx.restore();
}

function applyIdle(ctx: CanvasRenderingContext2D, t: number, R: number, idleKind: number, idleQ: number): { blink: boolean; happy: boolean; puff: number } {
  const wave = Math.sin(idleQ * Math.PI);
  let blink = false;
  let happy = false;
  let puff = 0;
  if (idleKind <= 0 || idleQ <= 0 || idleQ >= 1) return { blink, happy, puff };
  if (t === 0) {
    ctx.rotate(Math.sin(idleQ * Math.PI * 4) * 0.08 * wave);
  } else if (t === 1) {
    happy = idleQ > 0.2 && idleQ < 0.8;
  } else if (t === 2) {
    ctx.translate(0, wave * R * 0.06);
    happy = idleQ > 0.35 && idleQ < 0.75;
  } else if (t === 3) {
    blink = idleQ > 0.25 && idleQ < 0.45;
    puff = wave;
  } else if (t === 4) {
    ctx.translate(Math.sin(idleQ * Math.PI * 6) * R * 0.04, 0);
  } else {
    blink = idleQ > 0.3 && idleQ < 0.5;
    ctx.rotate(Math.sin(idleQ * Math.PI * 2) * 0.06 * wave);
  }
  return { blink, happy, puff };
}

/** Draws an animal face centered at (0,0) roughly within radius R. */
export function drawAnimal(
  ctx: CanvasRenderingContext2D,
  t: number,
  R: number,
  blink: boolean,
  happy: boolean,
  opts: DrawAnimalOpts = {},
): void {
  const p = PALETTES[t];
  ctx.lineJoin = "round";
  ctx.save();
  const idle = applyIdle(ctx, t, R, opts.idleKind ?? 0, opts.idleQ ?? 0);
  const useBlink = blink || idle.blink;
  const useHappy = happy || idle.happy;
  ctx.fillStyle = "rgba(90,50,70,0.22)";
  ellipse(ctx, 0, R * 0.86, R * 0.7, R * 0.2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ellipse(ctx, -R * 0.18, -R * 0.28, R * 0.34, R * 0.16, -0.4);
  ctx.fill();
  if (t === 0) {
    // bunny: tall ears
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * R * 0.36, -R * 0.95);
      ctx.rotate(s * 0.16);
      ctx.fillStyle = p.ear;
      ellipse(ctx, 0, 0, R * 0.22, R * 0.62);
      ctx.fill();
      ctx.fillStyle = p.inner;
      ellipse(ctx, 0, R * 0.02, R * 0.11, R * 0.44);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = p.face;
    ellipse(ctx, 0, 0, R * 0.92, R * 0.82);
    ctx.fill();
    drawEyes(ctx, R * 0.36, -R * 0.06, R * 0.13, useBlink, useHappy);
    blush(ctx, R * 0.58, R * 0.2, R * 0.17);
    ctx.fillStyle = "#F27CA0";
    ellipse(ctx, 0, R * 0.14, R * 0.1, R * 0.07);
    ctx.fill();
    ctx.strokeStyle = "#B5566F";
    ctx.lineWidth = R * 0.05;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-R * 0.08, R * 0.2, R * 0.09, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.arc(R * 0.08, R * 0.2, R * 0.09, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (t === 1) {
    // kitty: triangle ears + whiskers
    for (const s of [-1, 1]) {
      ctx.fillStyle = p.ear;
      ctx.beginPath();
      ctx.moveTo(s * R * 0.82, -R * 0.28);
      ctx.lineTo(s * R * 0.66, -R * 1.02);
      ctx.lineTo(s * R * 0.2, -R * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.inner;
      ctx.beginPath();
      ctx.moveTo(s * R * 0.7, -R * 0.38);
      ctx.lineTo(s * R * 0.62, -R * 0.86);
      ctx.lineTo(s * R * 0.34, -R * 0.66);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = p.face;
    ellipse(ctx, 0, 0, R * 0.95, R * 0.82);
    ctx.fill();
    ctx.strokeStyle = "rgba(190,130,90,0.7)";
    ctx.lineWidth = R * 0.06;
    ctx.lineCap = "round";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * R * 0.12, -R * 0.74);
      ctx.lineTo(s * R * 0.12, -R * 0.56);
      ctx.moveTo(s * R * 0.3, -R * 0.7);
      ctx.lineTo(s * R * 0.28, -R * 0.54);
      ctx.moveTo(s * R * 0.72, R * 0.1);
      ctx.lineTo(s * R * 1.0, R * 0.04);
      ctx.moveTo(s * R * 0.72, R * 0.24);
      ctx.lineTo(s * R * 1.0, R * 0.3);
      ctx.stroke();
    }
    drawEyes(ctx, R * 0.36, -R * 0.06, R * 0.13, useBlink, useHappy);
    blush(ctx, R * 0.58, R * 0.22, R * 0.17);
    ctx.fillStyle = "#E58A7A";
    ctx.beginPath();
    ctx.moveTo(-R * 0.08, R * 0.12);
    ctx.lineTo(R * 0.08, R * 0.12);
    ctx.lineTo(0, R * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#9A5A45";
    ctx.lineWidth = R * 0.05;
    ctx.beginPath();
    ctx.arc(-R * 0.08, R * 0.2, R * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.arc(R * 0.08, R * 0.2, R * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (t === 2) {
    // bear: round ears
    for (const s of [-1, 1]) {
      ctx.fillStyle = p.ear;
      ellipse(ctx, s * R * 0.62, -R * 0.66, R * 0.32, R * 0.32);
      ctx.fill();
      ctx.fillStyle = p.inner;
      ellipse(ctx, s * R * 0.62, -R * 0.66, R * 0.17, R * 0.17);
      ctx.fill();
    }
    ctx.fillStyle = p.face;
    ellipse(ctx, 0, 0, R * 0.92, R * 0.84);
    ctx.fill();
    drawEyes(ctx, R * 0.34, -R * 0.12, R * 0.12, useBlink, useHappy);
    blush(ctx, R * 0.58, R * 0.16, R * 0.16, "rgba(255,130,140,0.5)");
    ctx.fillStyle = "#FBE3C6";
    ellipse(ctx, 0, R * 0.26, R * 0.36, R * 0.27);
    ctx.fill();
    ctx.fillStyle = "#5A3522";
    ellipse(ctx, 0, R * 0.16, R * 0.12, R * 0.08);
    ctx.fill();
    ctx.strokeStyle = "#5A3522";
    ctx.lineWidth = R * 0.05;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-R * 0.08, R * 0.25, R * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.arc(R * 0.08, R * 0.25, R * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (t === 3) {
    // frog: eye bumps
    for (const s of [-1, 1]) {
      ctx.fillStyle = p.face;
      ellipse(ctx, s * R * 0.46, -R * 0.62, R * 0.34, R * 0.32);
      ctx.fill();
      if (!useBlink && !useHappy) {
        ctx.fillStyle = "#FFFFFF";
        ellipse(ctx, s * R * 0.46, -R * 0.62, R * 0.22, R * 0.22);
        ctx.fill();
      }
    }
    ctx.fillStyle = p.face;
    ellipse(ctx, 0, R * 0.02, R * 0.98, R * 0.76);
    ctx.fill();
    if (!useBlink && !useHappy) {
      for (const s of [-1, 1]) {
        ctx.fillStyle = "#2F3B2F";
        ellipse(ctx, s * R * 0.46, -R * 0.6, R * 0.11, R * 0.14);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ellipse(ctx, s * R * 0.42, -R * 0.66, R * 0.05, R * 0.05);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = "#2F3B2F";
      ctx.lineWidth = R * 0.06;
      ctx.lineCap = "round";
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(s * R * 0.46, -R * 0.58, R * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
    blush(ctx, R * 0.64, R * 0.14, R * 0.19);
    ctx.strokeStyle = "#3F6B3A";
    ctx.lineWidth = R * 0.06;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, R * 0.02, R * 0.34, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  } else if (t === 4) {
    // chick: crest + beak + wings
    ctx.fillStyle = "#F6C453";
    for (const [dx, rot] of [
      [-0.14, -0.5],
      [0.0, 0],
      [0.14, 0.5],
    ] as [number, number][]) {
      ctx.save();
      ctx.translate(dx * R, -R * 0.86);
      ctx.rotate(rot);
      ellipse(ctx, 0, 0, R * 0.09, R * 0.22);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#F8D36A";
    for (const s of [-1, 1]) {
      ellipse(ctx, s * R * 0.86, R * 0.2, R * 0.16, R * 0.28, s * 0.4);
      ctx.fill();
    }
    ctx.fillStyle = p.face;
    ellipse(ctx, 0, 0, R * 0.88, R * 0.84);
    ctx.fill();
    drawEyes(ctx, R * 0.32, -R * 0.1, R * 0.12, useBlink, useHappy);
    blush(ctx, R * 0.56, R * 0.16, R * 0.16);
    ctx.fillStyle = "#F59A3C";
    ctx.beginPath();
    ctx.moveTo(-R * 0.16, R * 0.08);
    ctx.lineTo(R * 0.16, R * 0.08);
    ctx.lineTo(0, R * 0.3);
    ctx.closePath();
    ctx.fill();
  } else {
    // fox: pointy ears + cream muzzle
    for (const s of [-1, 1]) {
      ctx.fillStyle = p.ear;
      ctx.beginPath();
      ctx.moveTo(s * R * 0.86, -R * 0.2);
      ctx.lineTo(s * R * 0.72, -R * 1.08);
      ctx.lineTo(s * R * 0.14, -R * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#6A4F9E";
      ctx.beginPath();
      ctx.moveTo(s * R * 0.8, -R * 0.3);
      ctx.lineTo(s * R * 0.73, -R * 0.98);
      ctx.lineTo(s * R * 0.6, -R * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.inner;
      ctx.beginPath();
      ctx.moveTo(s * R * 0.66, -R * 0.36);
      ctx.lineTo(s * R * 0.66, -R * 0.84);
      ctx.lineTo(s * R * 0.34, -R * 0.62);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = p.face;
    ellipse(ctx, 0, 0, R * 0.94, R * 0.8);
    ctx.fill();
    ctx.fillStyle = p.inner;
    ellipse(ctx, 0, R * 0.34, R * 0.62, R * 0.4);
    ctx.fill();
    for (const s of [-1, 1]) {
      ellipse(ctx, s * R * 0.66, R * 0.22, R * 0.3, R * 0.3);
      ctx.fill();
    }
    drawEyes(ctx, R * 0.36, -R * 0.08, R * 0.13, useBlink, useHappy);
    blush(ctx, R * 0.62, R * 0.2, R * 0.16);
    ctx.fillStyle = "#4A3140";
    ellipse(ctx, 0, R * 0.2, R * 0.09, R * 0.07);
    ctx.fill();
    ctx.strokeStyle = "#4A3140";
    ctx.lineWidth = R * 0.045;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-R * 0.08, R * 0.26, R * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.arc(R * 0.08, R * 0.26, R * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  }
  if (idle.puff > 0 && t === 3) {
    ctx.save();
    ctx.globalAlpha *= 0.35 + 0.4 * idle.puff;
    ctx.fillStyle = "#BDE8B0";
    ellipse(ctx, -R * 0.78, R * 0.18, R * (0.16 + 0.1 * idle.puff), R * (0.12 + 0.08 * idle.puff));
    ctx.fill();
    ellipse(ctx, R * 0.78, R * 0.18, R * (0.16 + 0.1 * idle.puff), R * (0.12 + 0.08 * idle.puff));
    ctx.fill();
    ctx.restore();
  }
  const glow = ctx.createRadialGradient(-R * 0.22, -R * 0.28, R * 0.08, 0, 0, R * 1.05);
  glow.addColorStop(0, "rgba(255,255,255,0.34)");
  glow.addColorStop(0.45, "rgba(255,255,255,0.06)");
  glow.addColorStop(1, "rgba(255,180,200,0.08)");
  ctx.fillStyle = glow;
  ellipse(ctx, 0, 0, R * 0.92, R * 0.8);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ellipse(ctx, -R * 0.28, -R * 0.34, R * 0.16, R * 0.08, -0.5);
  ctx.fill();
  furTufts(ctx, R, p.accent);
  const stage = opts.stage ?? 1;
  if (stage <= 1) {
    ctx.fillStyle = "#8FCB7A";
    ctx.beginPath();
    ctx.moveTo(0, -R * 1.02);
    ctx.quadraticCurveTo(R * 0.16, -R * 1.22, R * 0.04, -R * 0.92);
    ctx.quadraticCurveTo(-R * 0.02, -R * 1.08, 0, -R * 1.02);
    ctx.fill();
    ctx.fillStyle = "rgba(255,122,160,0.55)";
    ellipse(ctx, -R * 0.58, R * 0.18, R * 0.16, R * 0.1);
    ctx.fill();
    ellipse(ctx, R * 0.58, R * 0.18, R * 0.16, R * 0.1);
    ctx.fill();
  } else if (stage <= 3) {
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ellipse(ctx, -R * 0.22, -R * 0.38, R * 0.18, R * 0.08, -0.4);
    ctx.fill();
  } else {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = "#FFE08A";
    ctx.lineWidth = R * 0.06;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#C9A8FF";
    ctx.beginPath();
    ctx.moveTo(-R * 0.7, R * 0.42);
    ctx.quadraticCurveTo(0, R * 0.92, R * 0.7, R * 0.42);
    ctx.quadraticCurveTo(0, R * 0.62, -R * 0.7, R * 0.42);
    ctx.fill();
    ctx.restore();
  }
  drawAccessory(ctx, R, opts.accessory ?? "none");
  ctx.restore();
}

export function drawRainbowStar(ctx: CanvasRenderingContext2D, R: number, time: number, blink: boolean): void {
  ctx.save();
  ctx.rotate(Math.sin(time / 900) * 0.12);
  const outer = R * 1.28;
  const inner = R * 0.7;
  ctx.save();
  ctx.shadowColor = "rgba(255, 186, 230, 0.85)";
  ctx.shadowBlur = 10;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = R * 0.22;
  starPath(ctx, 0, 0, outer, inner, 5);
  ctx.stroke();
  ctx.restore();
  const g = ctx.createLinearGradient(-R, -R, R, R);
  g.addColorStop(0, "#FF8FBE");
  g.addColorStop(0.22, "#FFD27A");
  g.addColorStop(0.45, "#9BE89A");
  g.addColorStop(0.68, "#7ECBFF");
  g.addColorStop(1, "#C49BFF");
  ctx.fillStyle = g;
  starPath(ctx, 0, 0, outer, inner, 5);
  ctx.fill();
  ctx.save();
  starPath(ctx, 0, 0, outer, inner, 5);
  ctx.clip();
  const sweep = ((time / 1700) % 1) * (R * 3.2) - R * 1.6;
  const shine = ctx.createLinearGradient(sweep - R * 0.45, -R, sweep + R * 0.45, R);
  shine.addColorStop(0, "rgba(255,255,255,0)");
  shine.addColorStop(0.45, "rgba(255,255,255,0.08)");
  shine.addColorStop(0.5, "rgba(255,255,255,0.78)");
  shine.addColorStop(0.55, "rgba(255,255,255,0.08)");
  shine.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = shine;
  ctx.fillRect(-R * 1.6, -R * 1.6, R * 3.2, R * 3.2);
  ctx.restore();
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ellipse(ctx, -R * 0.28, -R * 0.34, R * 0.22, R * 0.1, -0.5);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  sparklePath(ctx, -R * 0.7, -R * 0.62, R * 0.16);
  ctx.fill();
  drawEyes(ctx, R * 0.2, -R * 0.02, R * 0.1, blink, false);
  blush(ctx, R * 0.36, R * 0.18, R * 0.12);
  ctx.strokeStyle = "#7A4A60";
  ctx.lineWidth = R * 0.05;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, R * 0.12, R * 0.1, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}


export function drawPaw(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ellipse(ctx, x, y + s * 0.18, s * 0.42, s * 0.34);
  ctx.fill();
  ellipse(ctx, x - s * 0.38, y - s * 0.18, s * 0.16, s * 0.2);
  ctx.fill();
  ellipse(ctx, x - s * 0.12, y - s * 0.38, s * 0.15, s * 0.2);
  ctx.fill();
  ellipse(ctx, x + s * 0.16, y - s * 0.36, s * 0.15, s * 0.2);
  ctx.fill();
  ellipse(ctx, x + s * 0.4, y - s * 0.14, s * 0.16, s * 0.2);
  ctx.fill();
  ctx.restore();
}

export function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ellipse(ctx, x, y, s * 0.7, s * 0.38);
  ctx.fill();
  ellipse(ctx, x - s * 0.38, y + s * 0.04, s * 0.38, s * 0.28);
  ctx.fill();
  ellipse(ctx, x + s * 0.4, y + s * 0.06, s * 0.4, s * 0.26);
  ctx.fill();
  ctx.restore();
}

export function drawIceOverlay(ctx: CanvasRenderingContext2D, half: number, hp: number): void {
  ctx.save();
  ctx.globalAlpha = hp >= 2 ? 0.78 : 0.62;
  const g = ctx.createLinearGradient(-half, -half, half, half);
  g.addColorStop(0, "rgba(186, 236, 255, 0.92)");
  g.addColorStop(0.45, "rgba(125, 211, 252, 0.72)");
  g.addColorStop(1, "rgba(2, 132, 199, 0.55)");
  ctx.fillStyle = g;
  rr(ctx, -half + 1, -half + 1, half * 2 - 2, half * 2 - 2, 12);
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.strokeStyle = hp >= 2 ? "#0284C7" : "#38BDF8";
  ctx.lineWidth = hp >= 2 ? 3.4 : 2.6;
  rr(ctx, -half + 1.4, -half + 1.4, half * 2 - 2.8, half * 2 - 2.8, 12);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.lineWidth = 1.4;
  rr(ctx, -half + 3.4, -half + 3.4, half * 2 - 6.8, half * 2 - 6.8, 10);
  ctx.stroke();

  ctx.save();
  rr(ctx, -half + 2, -half + 2, half * 2 - 4, half * 2 - 4, 11);
  ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,0.78)";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-half * 0.9, -half * 0.15);
  ctx.lineTo(half * 0.2, -half * 0.95);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.42)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-half * 0.2, half * 0.85);
  ctx.lineTo(half * 0.95, -half * 0.1);
  ctx.stroke();
  ctx.restore();

  const spikes: [number, number][] = [
    [-half + 5, -half + 5],
    [half - 5, -half + 5],
    [-half + 5, half - 5],
    [half - 5, half - 5],
  ];
  ctx.fillStyle = "#E0F2FE";
  ctx.strokeStyle = "#0284C7";
  ctx.lineWidth = 1;
  for (const [sx, sy] of spikes) {
    ctx.beginPath();
    ctx.moveTo(sx, sy - 4.5);
    ctx.lineTo(sx + 3.2, sy);
    ctx.lineTo(sx, sy + 4.5);
    ctx.lineTo(sx - 3.2, sy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = hp >= 2 ? "rgba(3, 105, 161, 0.85)" : "rgba(14, 116, 144, 0.9)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (hp >= 2) {
    ctx.moveTo(-half * 0.45, -half * 0.1);
    ctx.lineTo(-half * 0.1, half * 0.2);
    ctx.lineTo(half * 0.28, -half * 0.05);
    ctx.moveTo(half * 0.05, half * 0.15);
    ctx.lineTo(half * 0.4, half * 0.42);
  } else {
    ctx.moveTo(-half * 0.55, -half * 0.35);
    ctx.lineTo(-half * 0.12, half * 0.05);
    ctx.lineTo(half * 0.18, -half * 0.22);
    ctx.lineTo(half * 0.48, half * 0.28);
    ctx.moveTo(-half * 0.2, half * 0.1);
    ctx.lineTo(half * 0.08, half * 0.48);
  }
  ctx.stroke();

  if (hp >= 2) {
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    sparklePath(ctx, 0, 0, 6.5);
    ctx.fill();
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 1.2;
    sparklePath(ctx, 0, 0, 6.5);
    ctx.stroke();
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    sparklePath(ctx, half * 0.38, -half * 0.4, 4.2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHoneyOverlay(ctx: CanvasRenderingContext2D, half: number): void {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = "#F0B24A";
  rr(ctx, -half, half * 0.05, half * 2, half * 0.95, 10);
  ctx.fill();
  ctx.fillStyle = "rgba(255,230,150,0.7)";
  ellipse(ctx, -half * 0.2, half * 0.35, half * 0.28, half * 0.12);
  ctx.fill();
  ctx.restore();
}

export function drawBubbleOverlay(ctx: CanvasRenderingContext2D, half: number, now: number): void {
  ctx.save();
  ctx.globalAlpha = 0.55 + 0.1 * Math.sin(now / 280);
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, half * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(186, 230, 255, 0.22)";
  ctx.beginPath();
  ctx.arc(0, 0, half * 0.92, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ellipse(ctx, -half * 0.32, -half * 0.34, half * 0.16, half * 0.1, -0.5);
  ctx.fill();
  ctx.restore();
}

export function drawChainOverlay(ctx: CanvasRenderingContext2D, half: number): void {
  ctx.save();
  ctx.strokeStyle = "#C9A36A";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  for (const y of [-half * 0.28, half * 0.22]) {
    ctx.beginPath();
    ctx.moveTo(-half * 0.85, y);
    ctx.quadraticCurveTo(0, y + 6, half * 0.85, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "#F6E2B8";
  ctx.lineWidth = 1.4;
  for (const y of [-half * 0.28, half * 0.22]) {
    ctx.beginPath();
    ctx.moveTo(-half * 0.85, y - 1);
    ctx.quadraticCurveTo(0, y + 5, half * 0.85, y - 1);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPortalMark(ctx: CanvasRenderingContext2D, half: number, kind: "in" | "out", now: number): void {
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = kind === "in" ? "#8FD3FF" : "#C9A8FF";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, half * 0.78, now / 400, now / 400 + Math.PI * 1.4);
  ctx.stroke();
  ctx.fillStyle = kind === "in" ? "rgba(143,211,255,0.18)" : "rgba(201,168,255,0.18)";
  ctx.beginPath();
  ctx.arc(0, 0, half * 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
