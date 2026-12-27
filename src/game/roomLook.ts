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
