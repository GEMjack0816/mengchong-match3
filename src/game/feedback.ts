import { drawPaw, heartPath, sparklePath, starPath } from "./draw";
import { CELL, LOGICAL, N, clamp, easeOutCubic } from "./types";

export const FUSIONS = {
  cross: "双条纹 · 十字冲刺",
  sweep: "条纹爱心 · 三重扫射",
  love: "双爱心 · 甜心爆破",
  prism: "彩虹追踪",
  fireworks: "彩虹条纹 · 流星雨",
  bouquet: "彩虹爱心 · 花火绽放",
  nova: "双彩虹 · 全屏星爆",
};

export interface Fusion {
  kind: keyof typeof FUSIONS;
  origin: number;
  targets: number[];
  t0: number;
}

type Ctx = CanvasRenderingContext2D;
const ink = ["#FF528F", "#FF913D", "#FFCC39", "#31D6AE", "#42AFFF", "#9B75FA"];
const tau = Math.PI * 2;
const xOf = (cell: number) => (cell % N + .5) * CELL;
const yOf = (cell: number) => (Math.floor(cell / N) + .5) * CELL;

function glint(ctx: Ctx, x: number, y: number, size: number, tint: string) {
  sparklePath(ctx, x, y, size);
  ctx.lineWidth = 2;
  ctx.strokeStyle = tint;
  ctx.stroke();
  ctx.fillStyle = "#FFFDF3";
  ctx.fill();
}

// Travel from the combo's origin to the two edges. The outside lanes
// follow the middle one; their endpoints correspond to rows actually hit.
function lanes(ctx: Ctx, x: number, y: number, ms: number, triple: boolean) {
  for (const vertical of [false, true]) {
    ctx.save();
    ctx.translate(x, y);
    if (vertical) ctx.rotate(Math.PI / 2);
    const start = vertical ? y : x;
    for (const side of (triple ? [0, -1, 1] : [0])) {
      const t = clamp((ms - (side ? 52 : 0)) / 380, 0, 1);
      if (t <= 0 || t >= 1) continue;
      const hue = vertical ? (side ? "#8C72FD" : "#379EFF") : (side ? "#FF923C" : "#FD468D");
      const axis = side * CELL;
      const reach = 1 - (1 - Math.min(1, t * 1.32)) ** 2;
      ctx.save();
      ctx.globalAlpha *= Math.min(1, (1 - t) * 2.4);
      const width = (side ? 10 : 16) * (1 - t * .8);
      const lo = -start * reach;
      const hi = (LOGICAL - start) * reach;
      ctx.beginPath();
      ctx.moveTo(lo, axis);
      ctx.lineTo(hi, axis);
      ctx.strokeStyle = hue;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.strokeStyle = "#FFFCEE";
      ctx.lineWidth = width * .42;
      ctx.stroke();
      for (const edge of [lo, hi]) glint(ctx, edge, axis, width * 1.6, hue);
      ctx.restore();
    }
    ctx.restore();
  }
}

function loveWave(ctx: Ctx, x: number, y: number, t: number) {
  const radius = CELL * 2.4 * easeOutCubic(t);
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, radius);
  ctx.bezierCurveTo(-radius * 1.95, -.34 * radius, -.71 * radius, -1.37 * radius, 0, -.55 * radius);
  ctx.bezierCurveTo(.71 * radius, -1.37 * radius, radius * 1.95, -.34 * radius, 0, radius);
  ctx.fillStyle = "rgba(255,69,137,.17)";
  ctx.fill();
  ctx.lineWidth = 10 - 6 * t;
  ctx.strokeStyle = "#FF4A8C";
  ctx.stroke();
  ctx.strokeStyle = "#FFF9CD";
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12 + t * .32;
    const r = radius * (i % 2 ? 1.25 : 1.06);
    ctx.save();
    ctx.translate(r * Math.cos(a), r * Math.sin(a));
    ctx.rotate(.35 * Math.sin(a));
    heartPath(ctx, 0, -10, 28 - t * 10);
    ctx.fillStyle = i % 2 ? "#FFB443" : "#F94687";
    ctx.strokeStyle = "white";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function starburst(ctx: Ctx, x: number, y: number, t: number) {
  // Even a corner swap should send the front of the wave to the far corner.
  const far = Math.hypot(Math.max(x, LOGICAL - x), Math.max(y, LOGICAL - y));
  const radius = far * t;
  for (let i = 0; i < ink.length; i++) {
    const r = radius - i * 9;
    if (r <= 0) continue;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.strokeStyle = ink[i];
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const a = i * tau / 24 + t * .25;
    const r = radius * (.8 + i % 4 * .13);
    const dx = Math.cos(a), dy = Math.sin(a);
    const color = ink[i % ink.length];
    ctx.beginPath();
    ctx.moveTo(x + r * dx * .55, y + r * dy * .55);
    ctx.lineTo(x + r * dx, y + r * dy);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
    starPath(ctx, x + r * dx, y + r * dy, 10 + i % 3 * 2, 5, 5, a + t * 4);
    ctx.fillStyle = color;
    ctx.strokeStyle = "white";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fill();
  }
}

function links(ctx: Ctx, x: number, y: number, effect: Fusion, ms: number) {
  effect.targets.forEach((cell, i) => {
    if (cell === effect.origin) return;
    const t = clamp((ms - (i % 4) * 19) / 345, 0, 1);
    if (!t || t === 1) return;
    const dx = xOf(cell) - x, dy = yOf(cell) - y;
    const k = easeOutCubic(Math.min(1, t * 1.45));
    const curve = k * (1 - k) * (i % 2 ? .42 : -.42);
    const px = x + k * dx - curve * dy, py = y + k * dy + curve * dx;
    const color = ink[i % ink.length];
    ctx.save();
    ctx.globalAlpha *= Math.min(1, 3 * (1 - t));
    ctx.beginPath();
    ctx.moveTo(x, y);
    const bend = (i % 2 ? .21 : -.21) * k;
    ctx.quadraticCurveTo(x + k * dx / 2 - bend * dy, y + k * dy / 2 + bend * dx, px, py);
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = "#FFFEFC";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    if (effect.kind === "bouquet") {
      heartPath(ctx, px, py - 12, 30);
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = "#F84789";
      ctx.fill();
    } else glint(ctx, px, py, 15, color);
    ctx.restore();
  });
}

export const FUSION_MS = 480;
export function drawFusion(ctx: Ctx, effect: Fusion, now: number, reduced: boolean) {
  const ms = now - effect.t0;
  if (ms < 0 || ms >= FUSION_MS) return;
  const t = ms / FUSION_MS;
  const { kind, origin } = effect;
  const x = xOf(origin), y = yOf(origin);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalAlpha = Math.min(1, (1 - t) * 2.1);
  if (reduced) {
    ctx.globalAlpha *= .65;
    for (const cell of effect.targets) glint(ctx, xOf(cell), yOf(cell), 9, "#B256BF");
  } else if (kind === "cross" || kind === "sweep") {
    lanes(ctx, x, y, ms, kind === "sweep");
    if (kind === "sweep") {
      heartPath(ctx, x, y - 25, 60);
      ctx.strokeStyle = "#FFF";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = "#FC4385";
      ctx.fill();
    } else glint(ctx, x, y, 28, "#FFAF32");
  } else if (kind === "love") loveWave(ctx, x, y, t);
  else if (kind === "nova") starburst(ctx, x, y, t);
  else links(ctx, x, y, effect, ms);
  ctx.restore();
}

export function drawSkillMarks(ctx: Ctx, cells: number[], elapsed: number, reduced: boolean) {
  ctx.save();
  cells.forEach((cell, i) => {
    const t = (elapsed - (reduced ? 0 : i % 5 * 24)) / 560;
    if (t < 0 || t >= 1) return;
    const x = xOf(cell), y = yOf(cell);
    ctx.globalAlpha = Math.min(1, 2 * (1 - t));
    const r = reduced ? 20 : 12 + easeOutCubic(t) * 17;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#FFF9DA";
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#FF9E34";
    ctx.stroke();
    drawPaw(ctx, x + 13, y - 12, 11, "#DA4F89");
  });
  ctx.restore();
}
