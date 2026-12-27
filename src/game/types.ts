export type Sp = "none" | "row" | "col" | "heart" | "rainbow";
export type Mode = "level" | "relax";
export type Phase = "idle" | "busy" | "over" | "bonus";
export type Overlay = "none" | "win" | "lose" | "allclear";
export type GoalKind = "animal" | "ice" | "honey" | "bubble" | "chain" | "score";
export type ObstacleKind = "ice" | "honey" | "bubble" | "chain" | "portal";
export type AccessoryId =
  | "none"
  | "bow"
  | "crown"
  | "strawberry"
  | "scarf"
  | "sunglasses"
  | "moonHat"
  | "sakuraClip"
  | "rainbowBow";
export type FurnitureId =
  | "strawberryRug"
  | "creamBed"
  | "cloudLamp"
  | "dessertTable"
  | "starCurtain"
  | "matchaPlant"
  | "honeyShelf"
  | "pawCushion";
export type RarePetId = "sakuraFold" | "starUnicorn" | "honeyPudding" | "auroraFox";
export type ExpressionId = "happy" | "wink" | "sleepy" | "sparkle" | "love";
export type GrowthStage = "baby" | "grow" | "adult";
export type RoomThemeId = "strawberry" | "cream" | "mint" | "starry";
export type DailyQuestKind = "clearAnimals" | "makeSpecial" | "clearLevel";
export type PetAction = "pet" | "cute" | "sleep" | "chase";
export type ItemId = "hammer" | "shuffle" | "wand" | "gift";
export type AimMode = "none" | "hammer" | "wand";
export type DayPeriod = "dawn" | "day" | "dusk" | "night";

export interface Piece {
  id: number;
  t: number;
  sp: Sp;
  popAt: number;
  appearAt: number;
  sq: number;
  chained: boolean;
}

export interface Tween {
  a: number;
  b: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  t0: number;
  dur: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: number;
  rot: number;
  vr: number;
  grav: number;
  drag: number;
  delay: number;
  tint: string;
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  t0: number;
  life: number;
  size: number;
  style: "score" | "combo" | "label";
  tilt: number;
}

export interface Beam {
  kind: "row" | "col" | "cross";
  x: number;
  y: number;
  color: string;
  t0: number;
  delay: number;
}

export interface Ring {
  x: number;
  y: number;
  r: number;
  color: string;
  t0: number;
  style: "heart" | "rainbow" | "soft" | "meteor";
  delay: number;
}

export interface Banner {
  text: string;
  sub: string;
  t0: number;
  life: number;
  color: string;
}

export interface Group {
  cells: number[];
  s5: number[];
  s4: number[];
  inter: number[];
}

export interface ClearResult {
  removed: Set<number>;
  kept: Set<number>;
}

export interface Goal {
  kind: GoalKind;
  t: number;
  n: number;
  total: number;
}

export interface GoalView {
  kind: GoalKind;
  t: number;
  left: number;
  total: number;
}

export interface ClearStreak {
  hits: number;
  points: number;
}

export interface Hud {
  streak?: ClearStreak;
  hintNote?: string;
  notice?: string;
  level: number;
  score: number;
  moves: number;
  combo: number;
  goals: GoalView[];
  goalScore: number;
  star2: number;
  star3: number;
  stars: number;
  best: number;
  overlay: Overlay;
  mode: Mode;
  bonus: boolean;
  lastMoveWin: boolean;
  skillCharge: number;
  aimMode: AimMode;
  phase: Phase;
  celebrate: boolean;
}

export interface Palette {
  tile: string;
  tileEdge: string;
  face: string;
  ear: string;
  inner: string;
  accent: string;
  name: string;
}

export type Grid = (Piece | null)[][];

export type SoundName =
  | "select"
  | "swap"
  | "invalid"
  | "special"
  | "coop"
  | "drop"
  | "win"
  | "lose"
  | "shuffle"
  | "bonus"
  | "star"
  | "collect"
  | "ice"
  | "honey"
  | "bubble"
  | "chain"
  | "portal"
  | "feed"
  | "unlock"
  | "hatch"
  | "cheer";

export interface IceCell {
  r: number;
  c: number;
  hp: number;
}

export interface CellPos {
  r: number;
  c: number;
}

export interface PortalPair {
  enter: CellPos;
  exit: CellPos;
}

export interface LevelDef {
  id: number;
  chapter: number;
  moves: number;
  score: number;
  star2: number;
  star3: number;
  goals: { kind: GoalKind; t: number; n: number }[];
  ice: IceCell[];
  honey: CellPos[];
  bubbles: CellPos[];
  chains: CellPos[];
  portals: PortalPair[];
}

export interface ChapterDef {
  id: number;
  name: string;
  subtitle: string;
  from: number;
  to: number;
  obstacle: ObstacleKind;
  obstacleName: string;
  preview: string;
  bg: string;
  accent: string;
  icon: string;
}

export interface SavedPiece {
  t: number;
  sp: Sp;
  chained: boolean;
}

export interface BoardSnapshot {
  mode: Mode;
  level: number;
  score: number;
  moves: number;
  goals: Goal[];
  goalScore: number;
  star2: number;
  star3: number;
  grid: (SavedPiece | null)[][];
  ice: number[][];
  honey: boolean[][];
  bubbles: boolean[][];
  chains: boolean[][];
  portals: PortalPair[];
  nextId: number;
  overlay: Overlay;
  phase: Phase;
  pendingSwap?: [number, number];
  combo?: number;
  streak?: ClearStreak;
  skillCharge: number;
}

export interface LevelRecord {
  bestScore: number;
  stars: number;
  cleared: boolean;
}

export interface PetProgress {
  xp: number;
  level: number;
  unlockedAccessories: AccessoryId[];
  worn: AccessoryId;
  unlockedExpressions: ExpressionId[];
  expression: ExpressionId;
}

export interface FurniturePos {
  x: number;
  y: number;
  rot?: number;
  flip?: boolean;
}

export interface DailyQuest {
  id: string;
  kind: DailyQuestKind;
  title: string;
  target: number;
  progress: number;
  claimed: boolean;
}

export interface DailyState {
  date: string;
  quests: DailyQuest[];
  outfitId: AccessoryId;
  outfitClaimed: boolean;
}

export interface PendingClear {
  runId: string;
  shard?: RarePetId | null;
  level: number;
  score: number;
  stars: number;
  paidStars: number;
  firstClear: boolean;
  overlay: "win" | "allclear";
  lastMoveWin: boolean;
}

export interface PetHouseState {
  fish: number;
  coins: number;
  pets: PetProgress[];
  ownedFurniture: FurnitureId[];
  placedFurniture: FurnitureId[];
  furniturePos: Partial<Record<FurnitureId, FurniturePos>>;
  rarePets: RarePetId[];
  shards: Record<RarePetId, number>;
  eggs: RarePetId[];
  relaxMilestone: number;
  companionPet: number;
  roomTheme: RoomThemeId;
  dailyOutfits: AccessoryId[];
  items: ItemInventory;
  claimedChests: number[];
  challengeClaimed: number[];
  skillCharge: number;
}

export interface ItemInventory {
  hammer: number;
  shuffle: number;
  wand: number;
  gift: number;
}

export interface SaveData {
  version: number;
  maxUnlocked: number;
  currentLevel: number;
  currentMode: Mode;
  levels: Record<string, LevelRecord>;
  relaxBest: number;
  muted: boolean;
  soundHintSeen: boolean;
  tutorialSeen: Record<string, boolean>;
  boards: {
    level: BoardSnapshot | null;
    relax: BoardSnapshot | null;
  };
  petHouse: PetHouseState;
  pendingClear: PendingClear | null;
  daily: DailyState;
}

export interface CollectFly {
  id: number;
  kind: GoalKind;
  t: number;
  fromX: number;
  fromY: number;
  goalIndex: number;
}

export interface IdleAnim {
  cell: number;
  kind: number;
  t0: number;
  dur: number;
}

export const N = 8;
export const LOGICAL = 400;
export const CELL = LOGICAL / N;
export const POP_MS = 220;
export const SAVE_VERSION = 6;
export const SAVE_KEY = "mengchong-match3:save:v3";
export const SHARD_NEED = 5;
export const FEED_XP = 18;
export const CUTE_FONT =
  "'ui-rounded', 'Hiragino Maru Gothic ProN', 'Yuanti SC', 'YouYuan', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif";
export const MACARON = ["#FFB3CC", "#FFD1A8", "#F3C79A", "#BDE8B0", "#FFE79A", "#D3C4FA"];
export const COMBO_WORDS = ["噗叽~", "好甜!", "贴贴!", "超萌连击!", "甜度爆表!"];
export const MAX_LEVEL = 100;
export const SKILL_MAX = 100;
export const DEFAULT_ITEMS: ItemInventory = { hammer: 2, shuffle: 2, wand: 2, gift: 1 };
export const ITEM_PRICES: Record<ItemId, number> = { hammer: 18, shuffle: 22, wand: 26, gift: 36 };
export const ITEM_META: Record<ItemId, { name: string; emoji: string; desc: string }> = {
  hammer: { name: "小锤子", emoji: "🔨", desc: "点选任意一格，砸掉棋子或障碍" },
  shuffle: { name: "洗牌", emoji: "🔄", desc: "立刻打乱棋盘，不消耗步数" },
  wand: { name: "魔法棒", emoji: "🪄", desc: "把一颗普通棋子变成特殊方块" },
  gift: { name: "幸运礼盒", emoji: "🎁", desc: "随机两格生成特殊方块" },
};

export const PALETTES: Palette[] = [
  { tile: "#FFD6E3", tileEdge: "#F6A9C3", face: "#FFF5F8", ear: "#FFF5F8", inner: "#FFA8C6", accent: "#E85C86", name: "草莓小兔" },
  { tile: "#FFE3C9", tileEdge: "#F2B98A", face: "#FFF6EA", ear: "#FFF6EA", inner: "#FFC29E", accent: "#D9824C", name: "奶油小猫" },
  { tile: "#F1D6B8", tileEdge: "#D2A77E", face: "#C98E5C", ear: "#C98E5C", inner: "#F4CFA4", accent: "#8A5430", name: "蜂蜜小熊" },
  { tile: "#D3F2D0", tileEdge: "#9CD79A", face: "#A9E39C", ear: "#A9E39C", inner: "#D8F5C8", accent: "#3F8A45", name: "抹茶小蛙" },
  { tile: "#FFF3B8", tileEdge: "#EED27A", face: "#FFE58A", ear: "#FFE58A", inner: "#FFF4C2", accent: "#E89A2E", name: "柠檬小鸭" },
  { tile: "#E3DAFB", tileEdge: "#BCAAEF", face: "#C4B2F4", ear: "#C4B2F4", inner: "#FFF3F7", accent: "#6E55B8", name: "芋泥小狐" },
];

export const rand = (n: number): number => Math.floor(Math.random() * n);
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const easeOutCubic = (p: number): number => 1 - Math.pow(1 - p, 3);
export const easeInOut = (p: number): number => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

export function easeOutBack(p: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

export function easeOutBounce(p: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (p < 1 / d1) return n1 * p * p;
  if (p < 2 / d1) return n1 * (p -= 1.5 / d1) * p + 0.75;
  if (p < 2.5 / d1) return n1 * (p -= 2.25 / d1) * p + 0.9375;
  return n1 * (p -= 2.625 / d1) * p + 0.984375;
}

export function emptyGrid<T>(fill: T): T[][] {
  return Array.from({ length: N }, () => Array.from({ length: N }, () => fill));
}

export function starsForScore(score: number, star2: number, star3: number, won: boolean): number {
  if (!won) return 0;
  if (score >= star3) return 3;
  if (score >= star2) return 2;
  return 1;
}

export function growthStage(level: number): GrowthStage {
  if (level >= 4) return "adult";
  if (level >= 2) return "grow";
  return "baby";
}

export function growthLabel(stage: GrowthStage): string {
  if (stage === "adult") return "成年";
  if (stage === "grow") return "成长";
  return "幼年";
}

export function dayPeriodOf(d = new Date()): DayPeriod {
  const h = d.getHours();
  if (h >= 6 && h < 9) return "dawn";
  if (h >= 9 && h < 17) return "day";
  if (h >= 17 && h < 19) return "dusk";
  return "night";
}

export function isMilestoneChest(level: number): boolean {
  return level >= 5 && level <= MAX_LEVEL && level % 5 === 0;
}

export function isChallengeLevel(level: number): boolean {
  return level >= 20 && level <= MAX_LEVEL && level % 20 === 0;
}

export function localDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}
