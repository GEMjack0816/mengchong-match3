import type {
  AccessoryId,
  ExpressionId,
  FurnitureId,
  PetHouseState,
  PetProgress,
  RarePetId,
} from "./types";

export const XP_PER_LEVEL = [0, 40, 110, 220, 380, 600];

export const ACCESSORY_META: Record<
  Exclude<AccessoryId, "none">,
  { name: string; unlockLevel: number; emoji: string }
> = {
  bow: { name: "蝴蝶结", unlockLevel: 2, emoji: "🎀" },
  scarf: { name: "小围巾", unlockLevel: 2, emoji: "🧣" },
  strawberry: { name: "草莓帽", unlockLevel: 3, emoji: "🍓" },
  sunglasses: { name: "墨镜", unlockLevel: 4, emoji: "🕶️" },
  crown: { name: "小皇冠", unlockLevel: 5, emoji: "👑" },
};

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
  { id: "strawberryRug", name: "草莓地毯", price: 80, emoji: "🍓", desc: "软软的草莓粉地毯" },
  { id: "creamBed", name: "奶油猫窝", price: 120, emoji: "🛏️", desc: "奶油色圆滚滚猫窝" },
  { id: "cloudLamp", name: "云朵吊灯", price: 100, emoji: "☁️", desc: "会发光的云朵灯" },
  { id: "dessertTable", name: "甜品茶几", price: 140, emoji: "🧁", desc: "摆满马卡龙的小茶几" },
  { id: "starCurtain", name: "星星窗帘", price: 110, emoji: "⭐", desc: "夜晚也会闪闪的窗帘" },
  { id: "matchaPlant", name: "抹茶小盆栽", price: 70, emoji: "🪴", desc: "清新抹茶绿小盆栽" },
  { id: "honeyShelf", name: "蜂蜜小架", price: 90, emoji: "🍯", desc: "摆着蜂蜜罐的木架" },
  { id: "pawCushion", name: "爪印靠垫", price: 60, emoji: "🐾", desc: "粉粉的爪印靠垫" },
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

export function defaultPetHouse(): PetHouseState {
  return {
    fish: 8,
    coins: 60,
    pets: Array.from({ length: 6 }, () => defaultPetProgress()),
    ownedFurniture: [],
    placedFurniture: [],
    rarePets: [],
    relaxMilestone: 0,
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
    if (ACCESSORY_META[id].unlockLevel <= level) accessories.push(id);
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
