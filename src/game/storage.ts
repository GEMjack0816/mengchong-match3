import {
  defaultDaily,
  defaultPetHouse,
  defaultPetProgress,
  emptyShards,
  ensureDaily,
  isOutfitUnlocked,
  sanitizeItems,
  DEFAULT_FURNITURE_POS,
} from "./petHouseData";
import { groundHouseFurniture } from "./furnitureLayout";
import type {
  AccessoryId,
  BoardSnapshot,
  DailyQuest,
  DailyState,
  ExpressionId,
  FurnitureId,
  FurniturePos,
  LevelRecord,
  Mode,
  PendingClear,
  PetHouseState,
  PetProgress,
  RarePetId,
  RoomThemeId,
  SaveData,
} from "./types";
import { MAX_LEVEL, SAVE_KEY, SAVE_VERSION, SHARD_NEED, SKILL_MAX, localDateKey } from "./types";

const ACCESSORIES: AccessoryId[] = [
  "none",
  "bow",
  "crown",
  "strawberry",
  "scarf",
  "sunglasses",
  "moonHat",
  "sakuraClip",
  "rainbowBow",
];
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
const THEMES: RoomThemeId[] = ["strawberry", "cream", "mint", "starry"];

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
    pendingClear: null,
    daily: defaultDaily(),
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
    worn,
    unlockedExpressions,
    expression: unlockedExpressions.includes(expression) ? expression : "happy",
  };
}

function applyWornUnlocks(house: PetHouseState): PetHouseState {
  const pets = house.pets.map((pet, i) => ({
    ...pet,
    worn: isOutfitUnlocked(house, i, pet.worn) ? pet.worn : "none",
  }));
  return { ...house, pets };
}

function sanitizePos(raw: unknown, fallback: FurniturePos): FurniturePos {
  if (!raw || typeof raw !== "object") return fallback;
  const o = raw as Record<string, unknown>;
  const rotRaw = Math.floor(asNumber(o.rot, fallback.rot ?? 0));
  const rot = ((rotRaw % 4) + 4) % 4;
  return {
    x: Math.max(4, Math.min(96, asNumber(o.x, fallback.x))),
    y: Math.max(4, Math.min(96, asNumber(o.y, fallback.y))),
    rot,
    flip: asBool(o.flip, fallback.flip ?? false),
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
  const furniturePos: Partial<Record<FurnitureId, FurniturePos>> = { ...DEFAULT_FURNITURE_POS };
  if (o.furniturePos && typeof o.furniturePos === "object") {
    const posRaw = o.furniturePos as Record<string, unknown>;
    for (const id of FURNITURE_IDS) {
      furniturePos[id] = sanitizePos(posRaw[id], DEFAULT_FURNITURE_POS[id]);
    }
  }
  const groundedPos = groundHouseFurniture(placedFurniture, furniturePos, DEFAULT_FURNITURE_POS);
  const shards = emptyShards();
  if (o.shards && typeof o.shards === "object") {
    const s = o.shards as Record<string, unknown>;
    for (const id of RARE_IDS) shards[id] = Math.max(0, Math.min(SHARD_NEED, Math.floor(asNumber(s[id], 0))));
  }
  const eggs = Array.isArray(o.eggs)
    ? (o.eggs.filter((x) => RARE_IDS.includes(x as RarePetId) && !rarePets.includes(x as RarePetId)) as RarePetId[])
    : [];
  for (const id of RARE_IDS) {
    if (!rarePets.includes(id) && shards[id] >= SHARD_NEED && !eggs.includes(id)) eggs.push(id);
  }
  const dailyOutfits = Array.isArray(o.dailyOutfits)
    ? (o.dailyOutfits.filter((x) => ACCESSORIES.includes(x as AccessoryId) && x !== "none") as AccessoryId[])
    : [];
  const companionPet = Math.max(0, Math.min(5, Math.floor(asNumber(o.companionPet, 0))));
  const roomTheme = THEMES.includes(o.roomTheme as RoomThemeId) ? (o.roomTheme as RoomThemeId) : "strawberry";
  const claimedChests = Array.isArray(o.claimedChests)
    ? o.claimedChests.map((n) => Math.floor(asNumber(n, 0))).filter((n) => n >= 5 && n <= MAX_LEVEL && n % 5 === 0)
    : [];
  const challengeClaimed = Array.isArray(o.challengeClaimed)
    ? o.challengeClaimed.map((n) => Math.floor(asNumber(n, 0))).filter((n) => n >= 20 && n <= MAX_LEVEL && n % 20 === 0)
    : [];
  return applyWornUnlocks({
    fish: Math.max(0, Math.floor(asNumber(o.fish, base.fish))),
    coins: Math.max(0, Math.floor(asNumber(o.coins, base.coins))),
    pets,
    ownedFurniture,
    placedFurniture,
    furniturePos: groundedPos,
    rarePets,
    shards,
    eggs,
    relaxMilestone: Math.max(0, Math.floor(asNumber(o.relaxMilestone, 0))),
    companionPet,
    roomTheme,
    dailyOutfits,
    items: sanitizeItems(o.items),
    claimedChests: Array.from(new Set(claimedChests)),
    challengeClaimed: Array.from(new Set(challengeClaimed)),
    skillCharge: Math.max(0, Math.min(SKILL_MAX, Math.floor(asNumber(o.skillCharge, 0)))),
  });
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

function completeWonGoals(snap: BoardSnapshot): BoardSnapshot {
  const won = snap.overlay === "win" || snap.overlay === "allclear";
  if (!won || !Array.isArray(snap.goals)) return snap;
  return {
    ...snap,
    goals: snap.goals.map((g) => ({ ...g, n: g.kind === "score" ? Math.min(g.n, 0) : 0 })),
  };
}

function sanitizeBoard(raw: unknown): BoardSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as BoardSnapshot;
  if (!Array.isArray(o.grid) || o.grid.length !== 8) return null;
  if (o.mode !== "level" && o.mode !== "relax") return null;
  const skillCharge = Math.max(0, Math.min(SKILL_MAX, Math.floor(asNumber(o.skillCharge, 0))));
  return completeWonGoals({ ...o, skillCharge });
}

function sanitizePending(raw: unknown): PendingClear | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const level = clampLevel(asNumber(o.level, 0));
  if (level < 1) return null;
  const overlay = o.overlay === "allclear" ? "allclear" : "win";
  const runId = typeof o.runId === "string" && o.runId ? o.runId : "legacy-" + level;
  return {
    runId,
    shard: RARE_IDS.includes(o.shard as RarePetId) ? o.shard as RarePetId : null,
    level,
    score: Math.max(0, Math.floor(asNumber(o.score, 0))),
    stars: Math.max(1, Math.min(3, Math.floor(asNumber(o.stars, 1)))),
    paidStars: Math.max(0, Math.min(3, Math.floor(asNumber(o.paidStars, 0)))),
    firstClear: asBool(o.firstClear, false),
    overlay,
    lastMoveWin: asBool(o.lastMoveWin, false),
  };
}

function sanitizeDaily(raw: unknown): DailyState {
  const today = localDateKey();
  if (!raw || typeof raw !== "object") return defaultDaily(today);
  const o = raw as Record<string, unknown>;
  const date = typeof o.date === "string" ? o.date : today;
  const questsRaw = Array.isArray(o.quests) ? o.quests : [];
  const quests: DailyQuest[] = questsRaw
    .filter((q) => q && typeof q === "object")
    .map((q) => {
      const item = q as Record<string, unknown>;
      const kind = item.kind === "makeSpecial" || item.kind === "clearLevel" ? item.kind : "clearAnimals";
      return {
        id: typeof item.id === "string" ? item.id : date + "-" + kind,
        kind,
        title: typeof item.title === "string" ? item.title : "今日任务",
        target: Math.max(1, Math.floor(asNumber(item.target, 1))),
        progress: Math.max(0, Math.floor(asNumber(item.progress, 0))),
        claimed: asBool(item.claimed, false),
      };
    });
  const outfitId = ACCESSORIES.includes(o.outfitId as AccessoryId) ? (o.outfitId as AccessoryId) : "moonHat";
  return ensureDaily(
    {
      date,
      quests: quests.length ? quests : defaultDaily(date).quests,
      outfitId: outfitId === "none" ? "moonHat" : outfitId,
      outfitClaimed: asBool(o.outfitClaimed, false),
    },
    today,
  );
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
  const pendingClear = sanitizePending(o.pendingClear);
  const levels = sanitizeLevels(o.levels);
  let maxUnlocked = clampLevel(asNumber(o.maxUnlocked, 1));
  if (pendingClear) {
    const key = String(pendingClear.level);
    const prev = levels[key] ?? { bestScore: 0, stars: 0, cleared: false };
    levels[key] = {
      bestScore: Math.max(prev.bestScore, pendingClear.score),
      stars: Math.max(prev.stars, pendingClear.stars, 1),
      cleared: true,
    };
    maxUnlocked = Math.max(maxUnlocked, Math.min(MAX_LEVEL, pendingClear.level + 1));
  }
  return {
    version: SAVE_VERSION,
    maxUnlocked,
    currentLevel: clampLevel(asNumber(o.currentLevel, 1)),
    currentMode,
    levels,
    relaxBest: Math.max(0, Math.floor(asNumber(o.relaxBest, 0))),
    muted: asBool(o.muted, false),
    soundHintSeen: asBool(o.soundHintSeen, false),
    tutorialSeen,
    boards: {
      level: sanitizeBoard(boardsRaw.level),
      relax: sanitizeBoard(boardsRaw.relax),
    },
    petHouse: sanitizeHouse(o.petHouse),
    pendingClear,
    daily: sanitizeDaily(o.daily),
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

export function makeRunId(level: number): string {
  return "run-" + level + "-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36);
}
