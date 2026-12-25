import type { FurnitureId, FurniturePos } from "./types";

export const FLOOR_Y_MIN = 62;
export const FLOOR_Y_MAX = 84;
export const PLANT_ZONE = { x0: 0, x1: 26, y0: 32, y1: 62 };

const SIZE: Record<FurnitureId, { w: number; h: number }> = {
  strawberryRug: { w: 22, h: 12 },
  creamBed: { w: 16, h: 14 },
  cloudLamp: { w: 12, h: 20 },
  dessertTable: { w: 16, h: 14 },
  starCurtain: { w: 22, h: 16 },
  matchaPlant: { w: 12, h: 18 },
  honeyShelf: { w: 16, h: 14 },
  pawCushion: { w: 14, h: 22 },
};

export function isFloorFurniture(_id: FurnitureId): boolean {
  return true;
}

export function furnitureFootprint(id: FurnitureId): { w: number; h: number } {
  return SIZE[id];
}

function overlaps(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;
}

function boxOf(id: FurnitureId, pos: FurniturePos): { x: number; y: number; w: number; h: number } {
  const size = SIZE[id];
  return { x: pos.x, y: pos.y, w: size.w, h: size.h };
}

export function hitsPlant(id: FurnitureId, pos: FurniturePos): boolean {
  const box = boxOf(id, pos);
  return overlaps(box, {
    x: (PLANT_ZONE.x0 + PLANT_ZONE.x1) / 2,
    y: (PLANT_ZONE.y0 + PLANT_ZONE.y1) / 2,
    w: PLANT_ZONE.x1 - PLANT_ZONE.x0,
    h: PLANT_ZONE.y1 - PLANT_ZONE.y0,
  });
}

export function clampFloorPos(id: FurnitureId, pos: FurniturePos): FurniturePos {
  const size = SIZE[id];
  return {
    ...pos,
    x: Math.max(8 + size.w / 4, Math.min(92 - size.w / 4, pos.x)),
    y: Math.max(FLOOR_Y_MIN, Math.min(FLOOR_Y_MAX, pos.y)),
  };
}

export function snapFurniturePos(
  id: FurnitureId,
  pos: FurniturePos,
  occupied: Partial<Record<FurnitureId, FurniturePos>>,
): FurniturePos {
  const others = (Object.keys(occupied) as FurnitureId[]).filter((k) => k !== id && occupied[k]);
  const tryPos = (candidate: FurniturePos): boolean => {
    if (hitsPlant(id, candidate)) return false;
    return others.every((other) => !overlaps(boxOf(id, candidate), boxOf(other, occupied[other]!)));
  };

  const grounded = clampFloorPos(id, pos);
  if (tryPos(grounded)) return grounded;

  const slots: FurniturePos[] = [];
  for (let y = FLOOR_Y_MIN; y <= FLOOR_Y_MAX; y += 6) {
    for (let x = 18; x <= 86; x += 10) {
      slots.push({ ...pos, x, y });
    }
  }
  slots.sort((a, b) => Math.hypot(a.x - grounded.x, a.y - grounded.y) - Math.hypot(b.x - grounded.x, b.y - grounded.y));
  for (const slot of slots) {
    const next = clampFloorPos(id, slot);
    if (tryPos(next)) return next;
  }
  return grounded;
}

export function placeFurniture(
  id: FurnitureId,
  preferred: FurniturePos,
  occupied: Partial<Record<FurnitureId, FurniturePos>>,
): FurniturePos {
  return snapFurniturePos(id, preferred, occupied);
}

export function groundHouseFurniture(
  placed: FurnitureId[],
  furniturePos: Partial<Record<FurnitureId, FurniturePos>>,
  defaults: Record<FurnitureId, FurniturePos>,
): Partial<Record<FurnitureId, FurniturePos>> {
  const next: Partial<Record<FurnitureId, FurniturePos>> = { ...furniturePos };
  const occupied: Partial<Record<FurnitureId, FurniturePos>> = {};
  for (const id of placed) {
    const raw = next[id] ?? defaults[id];
    const snapped = snapFurniturePos(id, raw, occupied);
    next[id] = snapped;
    occupied[id] = snapped;
  }
  return next;
}
