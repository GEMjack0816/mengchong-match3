import { paintRoomBackdrop, paintRoomWindow, periodLookOf } from "./roomLook";
import type { DayPeriod, RoomThemeId } from "./types";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image"));
    img.src = src;
  });
}

async function svgToImage(svg: SVGElement): Promise<HTMLImageElement | null> {
  try {
    const xml = new XMLSerializer().serializeToString(svg);
    return await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml));
  } catch {
    return null;
  }
}

async function drawNodeSvgs(
  ctx: CanvasRenderingContext2D,
  node: HTMLElement,
  rect: DOMRect,
  shadow: boolean,
): Promise<void> {
  const svgs = Array.from(node.querySelectorAll("svg"));
  for (const svg of svgs) {
    const box = svg.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    const img = await svgToImage(svg);
    if (!img) continue;
    const x = box.left - rect.left;
    const y = box.top - rect.top;
    if (shadow) {
      ctx.save();
      ctx.fillStyle = "rgba(80, 56, 40, 0.2)";
      ctx.beginPath();
      ctx.ellipse(x + box.width / 2, y + box.height - 3, box.width * 0.34, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.drawImage(img, x, y, box.width, box.height);
  }
}

export interface CaptureHouseOpts {
  theme: RoomThemeId;
  period: DayPeriod;
}

export async function captureHousePng(scene: HTMLElement, opts: CaptureHouseOpts): Promise<string> {
  const rect = scene.getBoundingClientRect();
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(rect.width * scale));
  canvas.height = Math.max(1, Math.round(rect.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.scale(scale, scale);
  paintRoomBackdrop(ctx, rect.width, rect.height, opts.theme, opts.period);

  const nodes = Array.from(
    scene.querySelectorAll<HTMLElement>(".furn-drag, .live-pet, .room-sofa, .room-bed, .room-rug, .room-plants, .wall-frames"),
  );
  nodes.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  for (const node of nodes) {
    await drawNodeSvgs(ctx, node, rect, node.classList.contains("furn-drag") || node.classList.contains("room-sofa") || node.classList.contains("room-bed"));
  }

  if (opts.period === "night" || opts.period === "dusk") {
    const look = periodLookOf(opts.period);
    ctx.fillStyle = look.overlay;
    ctx.fillRect(0, 0, rect.width, rect.height);
  }
  paintRoomWindow(ctx, rect.width, opts.theme, opts.period);
  return canvas.toDataURL("image/png");
}

export function downloadPng(dataUrl: string, name: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
