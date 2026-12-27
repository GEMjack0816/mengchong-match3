import type {
  AccessoryId,
  DailyQuest,
  DailyQuestKind,
  DailyState,
  ExpressionId,
  FurnitureId,
  FurniturePos,
  ItemId,
  ItemInventory,
  PetHouseState,
  PetProgress,
  RarePetId,
  RoomThemeId,
} from "./types";
import { DEFAULT_ITEMS, FEED_XP, SHARD_NEED, SKILL_MAX, growthLabel, growthStage, localDateKey } from "./types";
import { ROOM_LOOKS } from "./roomLook";

export const XP_PER_LEVEL = [0, 40, 110, 220, 380, 600];

export const ACCESSORY_META: Record<
  Exclude<AccessoryId, "none">,
  { name: string; unlockLevel: number; emoji: string; daily?: boolean }
> = {
  bow: { name: "蝴蝶结", unlockLevel: 2, emoji: "🎀" },
  scarf: { name: "小围巾", unlockLevel: 2, emoji: "🧣" },
  strawberry: { name: "草莓帽", unlockLevel: 3, emoji: "🍓" },
  sunglasses: { name: "墨镜", unlockLevel: 4, emoji: "🕶️" },
  crown: { name: "小皇冠", unlockLevel: 5, emoji: "👑" },
  moonHat: { name: "星月魔法帽", unlockLevel: 1, emoji: "🌙", daily: true },
  sakuraClip: { name: "樱花发卡", unlockLevel: 1, emoji: "🌸", daily: true },
  rainbowBow: { name: "彩虹小领结", unlockLevel: 1, emoji: "🌈", daily: true },
};

export const DAILY_OUTFITS: AccessoryId[] = ["moonHat", "sakuraClip", "rainbowBow"];

export const EXPRESSION_META: Record<ExpressionId, { name: string; unlockLevel: number }> = {
  happy: { name: "开心", unlockLevel: 1 },
  wink: { name: "眨眼", unlockLevel: 2 },
  sleepy: { name: "困困", unlockLevel: 3 },
  sparkle: { name: "星星眼", unlockLevel: 4 },
  love: { name: "爱心眼", unlockLevel: 5 },
};

export const PET_LINES: string[][] = [
  ["蹦蹦！今天也要收集草莓～", "耳朵竖起来啦！", "摸摸头好舒服～", "草莓味的抱抱！", "我是最甜的小兔！"],
  ["喵～奶油味的午后。", "眯一会儿再玩嘛。", "小鱼干在哪里？", "呼噜呼噜～", "本喵今天也很优雅。"],
  ["唔姆，蜂蜜好香。", "打个哈欠再出发！", "抱抱要软软的。", "蜂蜜罐满满的！", "小熊最爱甜甜的你。"],
  ["呱！荷叶上晒太阳。", "鼓起腮帮子～", "抹茶香香的。", "跳一下给你看！", "今天也要元气满满呱！"],
  ["嘎嘎！头顶小毛抖一抖。", "柠檬汽水准备好啦。", "摇摇摆摆最可爱。", "阳光好暖呀。", "小鸭冲鸭！"],
  ["嘤呜～尾巴摇摇。", "悄悄靠近你。", "芋泥味的晚风。", "眨眨眼，愿望实现！", "小狐的秘密基地欢迎你。"],
];

export interface FurnitureDef {
  id: FurnitureId;
  name: string;
  price: number;
  emoji: string;
  desc: string;
}

export const FURNITURE: FurnitureDef[] = [
  { id: "strawberryRug", name: "编织流苏云朵地毯", price: 80, emoji: "☁️", desc: "软软的流苏云朵地毯" },
  { id: "creamBed", name: "草莓毛绒宠物窝", price: 120, emoji: "🍓", desc: "带蝴蝶结和软垫的宠物窝" },
  { id: "cloudLamp", name: "蝴蝶结落地灯", price: 100, emoji: "🎀", desc: "会发光的蝴蝶结落地灯" },
  { id: "dessertTable", name: "圆润小茶几", price: 140, emoji: "🧁", desc: "摆满马卡龙的小茶几" },
  { id: "starCurtain", name: "奶油松饼双人沙发", price: 110, emoji: "🛋️", desc: "带靠枕的圆润木脚沙发" },
  { id: "matchaPlant", name: "龟背竹盆栽", price: 70, emoji: "🪴", desc: "清新绿植小盆栽" },
  { id: "honeyShelf", name: "甜品小推车", price: 90, emoji: "🍯", desc: "摆着蜂蜜罐的小推车" },
  { id: "pawCushion", name: "原木猫爬架", price: 60, emoji: "🪵", desc: "圆润原木猫爬架" },
];

export interface RarePetDef {
  id: RarePetId;
  name: string;
  desc: string;
  hint: string;
  colors: { body: string; accent: string };
}

export const RARE_PETS: RarePetDef[] = [
  {
    id: "sakuraFold",
    name: "樱花折耳猫",
    desc: "耳尖沾着樱花瓣的稀有小猫",
    hint: "累计获得 30 颗星星后解锁",
    colors: { body: "#FFD6E8", accent: "#F28BB0" },
  },
  {
    id: "starUnicorn",
    name: "星空独角兽兔",
    desc: "角上闪着星尘的梦幻小兔",
    hint: "6 只萌宠亲密度都达到 Lv.3 后解锁",
    colors: { body: "#E4D9FF", accent: "#8E74E0" },
  },
  {
    id: "honeyPudding",
    name: "蜂蜜布丁熊",
    desc: "像布丁一样晃悠悠的小熊",
    hint: "花费 800 金币邀请入住",
    colors: { body: "#F6D7A8", accent: "#D4924A" },
  },
  {
    id: "auroraFox",
    name: "极光小雪狐",
    desc: "尾巴拖着极光的雪狐",
    hint: "累计获得 120 颗星星后解锁",
    colors: { body: "#D9F3FF", accent: "#6EB6E0" },
  },
];

export function defaultPetProgress(): PetProgress {
  return {
    xp: 0,
    level: 1,
    unlockedAccessories: ["none"],
    worn: "none",
    unlockedExpressions: ["happy"],
    expression: "happy",
  };
}

export const DEFAULT_FURNITURE_POS: Record<FurnitureId, FurniturePos> = {
  starCurtain: { x: 28, y: 68 },
  cloudLamp: { x: 82, y: 70 },
  strawberryRug: { x: 50, y: 82 },
  creamBed: { x: 36, y: 78 },
  dessertTable: { x: 84, y: 76 },
  matchaPlant: { x: 62, y: 74 },
  honeyShelf: { x: 74, y: 66 },
  pawCushion: { x: 42, y: 72 },
};

export const ROOM_THEMES: {
  id: RoomThemeId;
  name: string;
  icon: string;
  wall: string;
  floor: string;
  accent: string;
}[] = [
  { id: "strawberry", name: "草莓暖屋", icon: "🍓", wall: ROOM_LOOKS.strawberry.wallCss, floor: ROOM_LOOKS.strawberry.floorBot, accent: ROOM_LOOKS.strawberry.accent },
  { id: "cream", name: "奶油云朵房", icon: "☁️", wall: ROOM_LOOKS.cream.wallCss, floor: ROOM_LOOKS.cream.floorBot, accent: ROOM_LOOKS.cream.accent },
  { id: "mint", name: "薄荷森系房", icon: "🌿", wall: ROOM_LOOKS.mint.wallCss, floor: ROOM_LOOKS.mint.floorBot, accent: ROOM_LOOKS.mint.accent },
  { id: "starry", name: "星空梦幻房", icon: "🌙", wall: ROOM_LOOKS.starry.wallCss, floor: ROOM_LOOKS.starry.floorBot, accent: ROOM_LOOKS.starry.accent },
];

export const ACTION_LINES: Record<string, string[]> = {
  pet: ["摸摸头好舒服～", "再摸一下嘛！", "耳朵都软啦～"],
  cute: ["看我眨眨眼！", "今天也要贴贴～", "嘿嘿，被你发现啦"],
  sleep: ["呼呼……做个甜梦", "Zzz 小鱼干在梦里游", "先眯一小会儿哦"],
  chase: ["追到蝴蝶啦！", "跑起来风都是甜的～", "等等我呀小逗猫棒！"],
};

export const COMPANION_CHEERS: Record<number, string[]> = {
  2: ["接住啦，再来！", "连起来啦！"],
  3: ["还有还有！", "一口气消了三次！"],
  5: ["好厉害，一起跳！", "哇，还在连消！"],
  8: ["这么多！爪子都数不过来啦", "满天星星都为你亮啦！"],
};

export const COMPANION_LOSE = [
  "差一点点就过啦，小兔陪你再来一局！",
  "没关系，我们再试一次，这次一定行！",
  "抱抱～失败也没关系，我一直在旁边。",
];

export function emptyShards(): Record<RarePetId, number> {
  return { sakuraFold: 0, starUnicorn: 0, honeyPudding: 0, auroraFox: 0 };
}

export function defaultPetHouse(): PetHouseState {
  return {
    fish: 8,
    coins: 60,
    pets: Array.from({ length: 6 }, () => defaultPetProgress()),
    ownedFurniture: [],
    placedFurniture: [],
    furniturePos: { ...DEFAULT_FURNITURE_POS },
    rarePets: [],
    shards: emptyShards(),
    eggs: [],
    relaxMilestone: 0,
    companionPet: 0,
    roomTheme: "strawberry",
    dailyOutfits: [],
    items: { ...DEFAULT_ITEMS },
    claimedChests: [],
    challengeClaimed: [],
    skillCharge: 0,
  };
}

export function isOutfitUnlocked(house: PetHouseState, petId: number, outfitId: AccessoryId): boolean {
  if (outfitId === "none") return true;
  const pet = house.pets[petId];
  if (!pet) return false;
  if (pet.unlockedAccessories.includes(outfitId)) return true;
  return house.dailyOutfits.includes(outfitId);
}

export function sanitizeItems(raw: unknown): ItemInventory {
  const base = { ...DEFAULT_ITEMS };
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  const n = (k: ItemId): number => {
    const v = o[k];
    return typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : base[k];
  };
  return { hammer: n("hammer"), shuffle: n("shuffle"), wand: n("wand"), gift: n("gift") };
}

export function companionSkill(pet: number, level: number) {
  const boost = level >= 4 ? 2 : level >= 2 ? 1 : 0;
  const skills = [
    ["草莓爱心", boost ? "生成 2 只条纹萌宠和 1 颗爱心炸弹" : "生成 2 只条纹萌宠"],
    ["奶油猫爪", "清除一行和一列，优先选择目标萌宠多的地方"],
    ["蜂蜜爆破", "炸开一片 " + (boost ? "5×5" : "3×3") + " 的区域，优先清理障碍"],
    ["抹茶跳跃", "跳到最多 " + (5 + boost) + " 个格子，优先清理目标萌宠和障碍"],
    ["柠檬彩虹", "生成 " + (boost ? 2 : 1) + " 颗彩虹星星"],
    ["芋泥连锁", "选中数量最多的一种萌宠，最多消除 " + (6 + boost * 2) + " 只"],
  ];
  const [name, description] = skills[pet] ?? skills[0];
  return { name, description, boost };
}

export function skillChargeGain(level: number, animals: number): number {
  const rate = level >= 4 ? 7 : level >= 2 ? 5.5 : 4.2;
  return Math.min(SKILL_MAX, Math.round(animals * rate));
}

export function chestReward(level: number): { fish: number; coins: number; item?: ItemId; shard: boolean } {
  const items: ItemId[] = ["hammer", "shuffle", "wand", "gift"];
  return {
    fish: 4 + Math.floor(level / 10),
    coins: 24 + level,
    item: items[(level / 5) % items.length],
    shard: level % 10 === 0,
  };
}

export function challengeBonus(): { fish: number; coins: number } {
  return { fish: 8, coins: 48 };
}

export const DAILY_PAY = { quest: { coins: 16, fish: 3 }, bonus: { coins: 30, fish: 6 } } as const;

export function dailyClaimCount(daily: DailyState): number {
  const completed = daily.quests.filter((q) => q.progress >= q.target);
  return completed.filter((q) => !q.claimed).length +
    (completed.length === daily.quests.length && !daily.outfitClaimed ? 1 : 0);
}

export function defaultDaily(date = localDateKey()): DailyState {
  const seed = date.split("-").reduce((s, n) => s + Number(n), 0);
  const outfits = DAILY_OUTFITS;
  const outfitId = outfits[seed % outfits.length];
  const quests: DailyQuest[] = [
    { id: date + "-animals", kind: "clearAnimals", title: "今日消除 30 只萌宠", target: 30, progress: 0, claimed: false },
    { id: date + "-special", kind: "makeSpecial", title: "今日合成 2 次特殊方块", target: 2, progress: 0, claimed: false },
    { id: date + "-level", kind: "clearLevel", title: "今日通关 1 关", target: 1, progress: 0, claimed: false },
  ];
  return { date, quests, outfitId, outfitClaimed: false };
}

export function ensureDaily(daily: DailyState | undefined, date = localDateKey()): DailyState {
  if (!daily || daily.date !== date) return defaultDaily(date);
  return daily;
}

export function bumpDaily(daily: DailyState, kind: DailyQuestKind, amount: number): DailyState {
  return {
    ...daily,
    quests: daily.quests.map((q) => (q.kind === kind ? { ...q, progress: Math.min(q.target, q.progress + amount) } : q)),
  };
}

export function levelFromXp(xp: number): number {
  let lv = 1;
  for (let i = 2; i <= 5; i++) {
    if (xp >= XP_PER_LEVEL[i]) lv = i;
  }
  return lv;
}

export function xpToNext(level: number, xp: number): { cur: number; need: number } {
  if (level >= 5) return { cur: 1, need: 1 };
  const start = XP_PER_LEVEL[level];
  const next = XP_PER_LEVEL[level + 1];
  return { cur: Math.max(0, xp - start), need: next - start };
}

export function unlocksForLevel(level: number): { accessories: AccessoryId[]; expressions: ExpressionId[] } {
  const accessories: AccessoryId[] = ["none"];
  const expressions: ExpressionId[] = [];
  (Object.keys(ACCESSORY_META) as Exclude<AccessoryId, "none">[]).forEach((id) => {
    if (!ACCESSORY_META[id].daily && ACCESSORY_META[id].unlockLevel <= level) accessories.push(id);
  });
  (Object.keys(EXPRESSION_META) as ExpressionId[]).forEach((id) => {
    if (EXPRESSION_META[id].unlockLevel <= level) expressions.push(id);
  });
  return { accessories, expressions };
}

export function applyPetXp(pet: PetProgress, add: number): { pet: PetProgress; leveled: boolean } {
  const next: PetProgress = {
    ...pet,
    unlockedAccessories: [...pet.unlockedAccessories],
    unlockedExpressions: [...pet.unlockedExpressions],
    xp: pet.xp + add,
  };
  const lv = levelFromXp(next.xp);
  const leveled = lv > pet.level;
  next.level = lv;
  const unlocks = unlocksForLevel(lv);
  for (const a of unlocks.accessories) {
    if (!next.unlockedAccessories.includes(a)) next.unlockedAccessories.push(a);
  }
  for (const e of unlocks.expressions) {
    if (!next.unlockedExpressions.includes(e)) next.unlockedExpressions.push(e);
  }
  return { pet: next, leveled };
}

export function winRewards(stars: number, firstClear: boolean): { fish: number; coins: number } {
  const fish = 4 + stars * 2 + (firstClear ? 6 : 0);
  const coins = 12 + stars * 8 + (firstClear ? 20 : 0);
  return { fish, coins };
}

export function totalStars(levels: Record<string, { stars: number }>): number {
  return Object.values(levels).reduce((s, r) => s + (r.stars || 0), 0);
}

export function evaluateRareUnlocks(
  house: PetHouseState,
  stars: number,
): RarePetId[] {
  const unlocked = new Set(house.rarePets);
  if (stars >= 30) unlocked.add("sakuraFold");
  if (house.pets.every((p) => p.level >= 3)) unlocked.add("starUnicorn");
  if (stars >= 120) unlocked.add("auroraFox");
  return [...unlocked];
}

export function feedForecast(pet: PetProgress): string {
  if (pet.level >= 5) return "已经是满级成年萌宠啦，继续投喂也能收获满满爱意～";
  const nextLv = pet.level + 1;
  const needXp = Math.max(0, XP_PER_LEVEL[nextLv] - pet.xp);
  const fishNeed = Math.max(1, Math.ceil(needXp / FEED_XP));
  const unlocks = (Object.keys(ACCESSORY_META) as Exclude<AccessoryId, "none">[]).filter(
    (id) => !ACCESSORY_META[id].daily && ACCESSORY_META[id].unlockLevel === nextLv,
  );
  const stage = growthLabel(growthStage(nextLv));
  if (unlocks.length) {
    const names = unlocks.map((id) => "【" + ACCESSORY_META[id].name + "】").join("和");
    if (nextLv === 2 || nextLv === 4) {
      return "再喂 " + fishNeed + " 条小鱼干升级到 Lv." + nextLv + "（" + stage + "期）并解锁" + names + "！";
    }
    return "再喂 " + fishNeed + " 条小鱼干即可解锁" + names + "！";
  }
  return "再喂 " + fishNeed + " 条小鱼干升级到 Lv." + nextLv + "（" + stage + "期）！";
}

export function clearRewards(stars: number, firstClear: boolean): { fish: number; coins: number } {
  if (firstClear) return winRewards(Math.max(1, stars), true);
  return { fish: Math.max(1, stars), coins: Math.max(1, stars) * 4 };
}

export function starDeltaRewards(fromStars: number, toStars: number, firstClear: boolean): { fish: number; coins: number } {
  if (toStars <= fromStars) return { fish: 0, coins: 0 };
  const prev = fromStars <= 0 ? { fish: 0, coins: 0 } : clearRewards(fromStars, firstClear);
  const next = clearRewards(toStars, firstClear);
  return { fish: Math.max(0, next.fish - prev.fish), coins: Math.max(0, next.coins - prev.coins) };
}

export function pickShardDrop(stars: number, dailyBonus: boolean): RarePetId | null {
  const chance = dailyBonus ? 0.55 : stars >= 3 ? 0.48 : stars >= 2 ? 0.34 : 0.18;
  if (Math.random() > chance) return null;
  const ids: RarePetId[] = ["sakuraFold", "starUnicorn", "honeyPudding", "auroraFox"];
  return ids[Math.floor(Math.random() * ids.length)];
}

export function addShard(house: PetHouseState, id: RarePetId, n = 1): PetHouseState {
  if (house.rarePets.includes(id)) return house;
  const shards = { ...emptyShards(), ...house.shards, [id]: Math.min(SHARD_NEED, (house.shards[id] ?? 0) + n) };
  const eggs = [...house.eggs];
  if (shards[id] >= SHARD_NEED && !eggs.includes(id) && !house.rarePets.includes(id)) eggs.push(id);
  return { ...house, shards, eggs };
}

export function furniturePosOf(house: PetHouseState, id: FurnitureId): FurniturePos {
  const pos = house.furniturePos[id] ?? DEFAULT_FURNITURE_POS[id];
  return { x: pos.x, y: pos.y, rot: pos.rot ?? 0, flip: pos.flip ?? false };
}
