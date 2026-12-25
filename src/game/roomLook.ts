import type { DayPeriod, RoomThemeId } from "./types";

export interface RoomLook {
  id: RoomThemeId;
  name: string;
  wallTop: string;
  wallMid: string;
  wallBot: string;
  wallCss: string;
  pattern: string;
  floorTop: string;
  floorBot: string;
  plank: string;
  plankGap: string;
  curtain: string;
  curtainEdge: string;
  accent: string;
}

export interface PeriodLook {
  id: DayPeriod;
  sky: string;
  skyDeep: string;
  light: string;
  overlay: string;
  lamp: string;
  windowGlow: string;
}

export const ROOM_LOOKS: Record<RoomThemeId, RoomLook> = {
  strawberry: {
    id: "strawberry",
    name: "草莓暖屋",
    wallTop: "#FFE8F0",
    wallMid: "#FFF6EA",
    wallBot: "#F6E4D4",
    wallCss: "linear-gradient(180deg, #FFE8F0 0%, #FFF6EA 58%, #F6E4D4 100%)",
    pattern: "stripe",
    floorTop: "#F0D3B4",
    floorBot: "#E2BC96",
    plank: "rgba(180, 130, 90, 0.22)",
    plankGap: "rgba(255, 236, 210, 0.18)",
    curtain: "#FFD6E3",
    curtainEdge: "#F6A9C3",
    accent: "#E85C86",
  },
  cream: {
    id: "cream",
    name: "奶油云朵房",
    wallTop: "#FFFDF9",
    wallMid: "#F7F1E6",
    wallBot: "#EFE4D2",
    wallCss: "linear-gradient(180deg, #FFFDF9 0%, #F7F1E6 55%, #EFE4D2 100%)",
    pattern: "cloud",
    floorTop: "#EBD9BE",
    floorBot: "#DCC4A4",
    plank: "rgba(168, 128, 84, 0.2)",
    plankGap: "rgba(255, 246, 228, 0.2)",
    curtain: "#FFE8C9",
    curtainEdge: "#E8C9A0",
    accent: "#C9A06A",
  },
  mint: {
    id: "mint",
    name: "薄荷森系房",
    wallTop: "#D8F6E8",
    wallMid: "#E6F9F0",
    wallBot: "#CDEAD4",
    wallCss: "linear-gradient(180deg, #D8F6E8 0%, #E6F9F0 55%, #CDEAD4 100%)",
    pattern: "dot",
    floorTop: "#D5C09A",
    floorBot: "#C4A67A",
    plank: "rgba(120, 86, 48, 0.28)",
    plankGap: "rgba(236, 214, 176, 0.22)",
    curtain: "#B7E8CF",
    curtainEdge: "#7BC67A",
    accent: "#2BB673",
  },
  starry: {
    id: "starry",
    name: "星空梦幻房",
    wallTop: "#1B2450",
    wallMid: "#243066",
    wallBot: "#2C3874",
    wallCss: "linear-gradient(180deg, #1B2450 0%, #243066 50%, #2C3874 100%)",
    pattern: "star",
    floorTop: "#8B7BB8",
    floorBot: "#6E5E9A",
    plank: "rgba(48, 36, 88, 0.32)",
    plankGap: "rgba(186, 174, 230, 0.16)",
    curtain: "#8E84C8",
    curtainEdge: "#C9A8FF",
    accent: "#C9A8FF",
  },
};

export const PERIOD_LOOKS: Record<DayPeriod, PeriodLook> = {
  dawn: {
    id: "dawn",
    sky: "#FFE7B8",
    skyDeep: "#FFD0A0",
    light: "rgba(255, 214, 170, 0.32)",
    overlay: "rgba(255, 214, 170, 0.08)",
    lamp: "rgba(255, 196, 120, 0.22)",
    windowGlow: "#FFE08A",
  },
  day: {
    id: "day",
    sky: "#D9F3FF",
    skyDeep: "#B7E4FF",
    light: "rgba(255, 236, 180, 0.28)",
    overlay: "rgba(255, 255, 255, 0)",
    lamp: "rgba(255, 236, 180, 0.08)",
    windowGlow: "#FFE08A",
  },
  dusk: {
    id: "dusk",
    sky: "#FFD0B0",
    skyDeep: "#F0A888",
    light: "rgba(255, 176, 120, 0.32)",
    overlay: "rgba(255, 150, 110, 0.1)",
    lamp: "rgba(255, 176, 110, 0.24)",
    windowGlow: "#FFB070",
  },
  night: {
    id: "night",
    sky: "#141A3A",
    skyDeep: "#0E1430",
    light: "rgba(170, 190, 255, 0.16)",
    overlay: "rgba(16, 20, 48, 0.16)",
    lamp: "rgba(255, 210, 120, 0.34)",
    windowGlow: "#FFE9A8",
  },
};

export function roomLookOf(id: RoomThemeId): RoomLook {
  return ROOM_LOOKS[id] ?? ROOM_LOOKS.strawberry;
}

export function periodLookOf(id: DayPeriod): PeriodLook {
  return PERIOD_LOOKS[id] ?? PERIOD_LOOKS.day;
}

export function paintRoomBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  themeId: RoomThemeId,
  periodId: DayPeriod,
): void {
  const theme = roomLookOf(themeId);
  const period = periodLookOf(periodId);
  const wallH = height * 0.58;
  const floorY = height * 0.54;

  const wall = ctx.createLinearGradient(0, 0, 0, wallH);
  wall.addColorStop(0, theme.wallTop);
  wall.addColorStop(0.55, theme.wallMid);
  wall.addColorStop(1, theme.wallBot);
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, width, wallH + 8);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, wallH);
  ctx.clip();
  if (theme.pattern === "stripe") {
    ctx.fillStyle = "rgba(255, 143, 177, 0.18)";
    for (let x = 0; x < width; x += 22) ctx.fillRect(x, 0, 10, wallH);
  } else if (theme.pattern === "cloud") {
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    for (let y = 18; y < wallH; y += 36) {
      for (let x = 16; x < width; x += 48) {
        ctx.beginPath();
        ctx.ellipse(x, y, 10, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (theme.pattern === "dot") {
    ctx.fillStyle = "rgba(70, 160, 110, 0.22)";
    for (let y = 10; y < wallH; y += 18) {
      for (let x = 10; x < width; x += 18) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    ctx.fillStyle = "#FFF6C8";
    for (let y = 8; y < wallH; y += 22) {
      for (let x = 12; x < width; x += 26) {
        ctx.beginPath();
        ctx.arc(x + ((y / 22) % 2) * 8, y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  const floor = ctx.createLinearGradient(0, floorY, 0, height);
  floor.addColorStop(0, theme.floorTop);
  floor.addColorStop(1, theme.floorBot);
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, width, height - floorY);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, floorY, width, height - floorY);
  ctx.clip();
  for (let i = 0; i < 14; i++) {
    const y = floorY + i * ((height - floorY) / 13);
    ctx.fillStyle = i % 2 === 0 ? theme.plankGap : "rgba(0,0,0,0.04)";
    ctx.fillRect(0, y, width, (height - floorY) / 13);
    ctx.strokeStyle = theme.plank;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  for (let x = 0; x < width; x += 28) {
    ctx.strokeStyle = theme.plank;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, floorY);
    ctx.lineTo(x + 10, height);
    ctx.stroke();
  }
  ctx.restore();

  paintRoomWindow(ctx, width, themeId, periodId);

  const light = ctx.createLinearGradient(0, 0, width, height);
  light.addColorStop(0.36, "rgba(255,255,255,0)");
  light.addColorStop(0.5, period.light);
  light.addColorStop(0.64, "rgba(255,255,255,0)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);

  if (period.overlay !== "rgba(255, 255, 255, 0)") {
    ctx.fillStyle = period.overlay;
    ctx.fillRect(0, 0, width, height);
  }
  if (periodId === "night" || periodId === "dusk") {
    const lamp = ctx.createRadialGradient(width * 0.78, height * 0.22, 8, width * 0.78, height * 0.28, width * 0.42);
    lamp.addColorStop(0, period.lamp);
    lamp.addColorStop(1, "rgba(255, 210, 120, 0)");
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, width, height);
  }
}

export function paintRoomWindow(
  ctx: CanvasRenderingContext2D,
  width: number,
  themeId: RoomThemeId,
  periodId: DayPeriod,
): void {
  const theme = roomLookOf(themeId);
  const period = periodLookOf(periodId);
  const wx = width - 90;
  const wy = 16;
  ctx.fillStyle = period.skyDeep;
  roundRect(ctx, wx, wy, 78, 62, 10);
  ctx.fill();
  ctx.fillStyle = period.sky;
  roundRect(ctx, wx + 4, wy + 4, 70, 54, 8);
  ctx.fill();
  if (periodId === "night") {
    ctx.fillStyle = period.windowGlow;
    ctx.beginPath();
    ctx.arc(wx + 52, wy + 24, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = period.sky;
    ctx.beginPath();
    ctx.arc(wx + 56, wy + 22, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFF6C8";
    ctx.fillRect(wx + 16, wy + 18, 2, 2);
    ctx.fillRect(wx + 28, wy + 34, 2, 2);
    ctx.fillRect(wx + 40, wy + 16, 2, 2);
  } else {
    ctx.fillStyle = period.windowGlow;
    ctx.beginPath();
    ctx.arc(wx + 54, wy + 22, periodId === "dusk" ? 8 : 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 4;
  roundRect(ctx, wx, wy, 78, 62, 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(wx + 39, wy + 4);
  ctx.lineTo(wx + 39, wy + 58);
  ctx.moveTo(wx + 4, wy + 31);
  ctx.lineTo(wx + 74, wy + 31);
  ctx.stroke();

  ctx.fillStyle = theme.curtain;
  ctx.beginPath();
  ctx.moveTo(wx - 6, wy - 4);
  ctx.quadraticCurveTo(wx + 8, wy + 36, wx - 2, wy + 70);
  ctx.quadraticCurveTo(wx + 12, wy + 40, wx + 16, wy);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(wx + 84, wy - 4);
  ctx.quadraticCurveTo(wx + 70, wy + 36, wx + 80, wy + 70);
  ctx.quadraticCurveTo(wx + 66, wy + 40, wx + 62, wy);
  ctx.closePath();
  ctx.fill();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
