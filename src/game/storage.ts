import { defaultPetHouse, defaultPetProgress } from "./petHouseData";
import type {
  AccessoryId,
  BoardSnapshot,
  ExpressionId,
  FurnitureId,
  LevelRecord,
  Mode,
  PetHouseState,
  PetProgress,
  RarePetId,
  SaveData,
} from "./types";
import { MAX_LEVEL, SAVE_KEY, SAVE_VERSION } from "./types";

const ACCESSORIES: AccessoryId[] = ["none", "bow", "crown", "strawberry", "scarf", "sunglasses"];
const EXPRESSIONS: ExpressionId[] = ["happy", "wink", "sleepy", "sparkle", "love"];
const FURNITURE_IDS: FurnitureId[] = [
  "strawberryRug",
  "creamBed",
  "cloudLamp",
  "dessertTable",
  "starCurtain",
  "matchaPlant",
  "honeyShelf",
  "pawCushion",
];
const RARE_IDS: RarePetId[] = ["sakuraFold", "starUnicorn", "honeyPudding", "auroraFox"];

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    maxUnlocked: 1,
    currentLevel: 1,
    currentMode: "level",
    levels: {},
    relaxBest: 0,
    muted: false,
    soundHintSeen: false,
    tutorialSeen: {},
    boards: { level: null, relax: null },
    petHouse: defaultPetHouse(),
  };
}

function asNumber(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function asBool(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function clampLevel(n: number): number {
  return Math.max(1, Math.min(MAX_LEVEL, Math.floor(n)));
}

function sanitizePet(raw: unknown): PetProgress {
  const base = defaultPetProgress();
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  const worn = ACCESSORIES.includes(o.worn as AccessoryId) ? (o.worn as AccessoryId) : "none";
  const expression = EXPRESSIONS.includes(o.expression as ExpressionId) ? (o.expression as ExpressionId) : "happy";
  const unlockedAccessories = Array.isArray(o.unlockedAccessories)
    ? (o.unlockedAccessories.filter((x) => ACCESSORIES.includes(x as AccessoryId)) as AccessoryId[])
    : base.unlockedAccessories;
  const unlockedExpressions = Array.isArray(o.unlockedExpressions)
    ? (o.unlockedExpressions.filter((x) => EXPRESSIONS.includes(x as ExpressionId)) as ExpressionId[])
    : base.unlockedExpressions;
  if (!unlockedAccessories.includes("none")) unlockedAccessories.unshift("none");
  if (!unlockedExpressions.includes("happy")) unlockedExpressions.unshift("happy");
  return {
    xp: Math.max(0, asNumber(o.xp, 0)),
    level: Math.max(1, Math.min(5, Math.floor(asNumber(o.level, 1)))),
    unlockedAccessories,
    worn: unlockedAccessories.includes(worn) ? worn : "none",
    unlockedExpressions,
    expression: unlockedExpressions.includes(expression) ? expression : "happy",
  };
}

function sanitizeHouse(raw: unknown): PetHouseState {
  const base = defaultPetHouse();
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  const petsRaw = Array.isArray(o.pets) ? o.pets : [];
  const pets = Array.from({ length: 6 }, (_, i) => sanitizePet(petsRaw[i]));
  const ownedFurniture = Array.isArray(o.ownedFurniture)
    ? (o.ownedFurniture.filter((x) => FURNITURE_IDS.includes(x as FurnitureId)) as FurnitureId[])
    : [];
  const placedFurniture = Array.isArray(o.placedFurniture)
    ? (o.placedFurniture.filter((x) => ownedFurniture.includes(x as FurnitureId)) as FurnitureId[])
    : [];
  const rarePets = Array.isArray(o.rarePets)
    ? (o.rarePets.filter((x) => RARE_IDS.includes(x as RarePetId)) as RarePetId[])
    : [];
  return {
    fish: Math.max(0, Math.floor(asNumber(o.fish, base.fish))),
    coins: Math.max(0, Math.floor(asNumber(o.coins, base.coins))),
    pets,
    ownedFurniture,
    placedFurniture,
    rarePets,
    relaxMilestone: Math.max(0, Math.floor(asNumber(o.relaxMilestone, 0))),
  };
}

function sanitizeLevels(raw: unknown): Record<string, LevelRecord> {
  const out: Record<string, LevelRecord> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const id = Number(k);
    if (!Number.isInteger(id) || id < 1 || id > MAX_LEVEL) continue;
    if (!v || typeof v !== "object") continue;
    const o = v as Record<string, unknown>;
    out[String(id)] = {
      bestScore: Math.max(0, Math.floor(asNumber(o.bestScore, 0))),
      stars: Math.max(0, Math.min(3, Math.floor(asNumber(o.stars, 0)))),
      cleared: asBool(o.cleared, false),
    };
  }
  return out;
}

function sanitizeBoard(raw: unknown): BoardSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as BoardSnapshot;
  if (!Array.isArray(o.grid) || o.grid.length !== 8) return null;
  if (o.mode !== "level" && o.mode !== "relax") return null;
  return o;
}

export function migrateSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  const currentMode: Mode = o.currentMode === "relax" ? "relax" : "level";
  const boardsRaw = o.boards && typeof o.boards === "object" ? (o.boards as Record<string, unknown>) : {};
  const tutorialSeen: Record<string, boolean> = {};
  if (o.tutorialSeen && typeof o.tutorialSeen === "object") {
    for (const [k, v] of Object.entries(o.tutorialSeen as Record<string, unknown>)) {
      tutorialSeen[k] = Boolean(v);
    }
  }
  return {
    version: SAVE_VERSION,
    maxUnlocked: clampLevel(asNumber(o.maxUnlocked, 1)),
    currentLevel: clampLevel(asNumber(o.currentLevel, 1)),
    currentMode,
    levels: sanitizeLevels(o.levels),
    relaxBest: Math.max(0, Math.floor(asNumber(o.relaxBest, 0))),
    muted: asBool(o.muted, false),
    soundHintSeen: asBool(o.soundHintSeen, false),
    tutorialSeen,
    boards: {
      level: sanitizeBoard(boardsRaw.level),
      relax: sanitizeBoard(boardsRaw.relax),
    },
    petHouse: sanitizeHouse(o.petHouse),
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return migrateSave(JSON.parse(raw) as unknown);
  } catch {
    return defaultSave();
  }
}

export function writeSave(data: SaveData): void {
  try {
    const payload: SaveData = { ...data, version: SAVE_VERSION };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // private mode / quota: keep playing without persistence
  }
}

export function patchSave(mutator: (draft: SaveData) => void): SaveData {
  const data = loadSave();
  mutator(data);
  writeSave(data);
  return data;
}

export function recordLevelResult(level: number, score: number, stars: number): SaveData {
  return patchSave((d) => {
    const key = String(level);
    const prev = d.levels[key] ?? { bestScore: 0, stars: 0, cleared: false };
    d.levels[key] = {
      bestScore: Math.max(prev.bestScore, score),
      stars: Math.max(prev.stars, stars),
      cleared: true,
    };
    d.maxUnlocked = Math.max(d.maxUnlocked, Math.min(MAX_LEVEL, level + 1));
    d.currentLevel = Math.min(MAX_LEVEL, level);
  });
}
