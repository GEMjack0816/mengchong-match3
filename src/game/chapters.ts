import type { CellPos, ChapterDef, GoalKind, IceCell, LevelDef, ObstacleKind, PortalPair } from "./types";
import { MAX_LEVEL, N } from "./types";

export const CHAPTERS: ChapterDef[] = [
  {
    id: 1,
    name: "草莓牧场",
    subtitle: "第 1～20 关",
    from: 1,
    to: 20,
    obstacle: "ice",
    obstacleName: "冰块",
    preview: "冰块盖在格子上，需要在该格消除 1～2 次才能破冰。第 5 关起慢慢出现。",
    bg: "linear-gradient(180deg, #FFE4EF 0%, #FFF6EA 100%)",
    accent: "#E85C86",
    icon: "🍓",
  },
  {
    id: 2,
    name: "奶油云海",
    subtitle: "第 21～40 关",
    from: 21,
    to: 40,
    obstacle: "honey",
    obstacleName: "蜂蜜",
    preview: "粘稠蜂蜜占住格子。在蜂蜜格或相邻格消除，就能把蜂蜜清掉。",
    bg: "linear-gradient(180deg, #FFE8C9 0%, #FFF8E8 100%)",
    accent: "#D9824C",
    icon: "🍯",
  },
  {
    id: 3,
    name: "抹茶森林",
    subtitle: "第 41～60 关",
    from: 41,
    to: 60,
    obstacle: "bubble",
    obstacleName: "气泡",
    preview: "透明马卡龙气泡包住萌宠。消除气泡里的萌宠，或在相邻格消除，都能戳破气泡。",
    bg: "linear-gradient(180deg, #D9F3FF 0%, #FFF4FB 100%)",
    accent: "#4AA3C7",
    icon: "🫧",
  },
  {
    id: 4,
    name: "蜂蜜甜品镇",
    subtitle: "第 61～80 关",
    from: 61,
    to: 80,
    obstacle: "chain",
    obstacleName: "锁链",
    preview: "锁链锁住萌宠后不能直接交换。和同色萌宠连成三消，或被特效波及，就能解开。",
    bg: "linear-gradient(180deg, #E8E0FF 0%, #FFF6FB 100%)",
    accent: "#6E55B8",
    icon: "⛓️",
  },
  {
    id: 5,
    name: "星空梦境",
    subtitle: "第 81～100 关",
    from: 81,
    to: 100,
    obstacle: "portal",
    obstacleName: "传送门",
    preview: "成对的星光传送门：掉进入口列的萌宠会从出口列落下，并搭配冰块、气泡与锁链。",
    bg: "linear-gradient(180deg, #DFF4FF 0%, #F4EEFF 100%)",
    accent: "#4C7FBF",
    icon: "❄️",
  },
];

export function chapterOf(level: number): ChapterDef {
  return CHAPTERS.find((c) => level >= c.from && level <= c.to) ?? CHAPTERS[0];
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickCells(rng: () => number, count: number, blocked: Set<string>): CellPos[] {
  const out: CellPos[] = [];
  let guard = 0;
  while (out.length < count && guard++ < 400) {
    const r = Math.floor(rng() * N);
    const c = Math.floor(rng() * N);
    const key = r + "," + c;
    if (blocked.has(key)) continue;
    blocked.add(key);
    out.push({ r, c });
  }
  return out;
}

function animalGoals(level: number, rng: () => number): { kind: GoalKind; t: number; n: number }[] {
  if (level === 1) return [{ kind: "animal", t: 0, n: 12 }];
  if (level === 2) return [
    { kind: "animal", t: 1, n: 14 },
    { kind: "animal", t: 4, n: 12 },
  ];
  if (level === 3) return [
    { kind: "animal", t: 2, n: 16 },
    { kind: "animal", t: 5, n: 14 },
  ];
  if (level === 4) return [
    { kind: "animal", t: 3, n: 16 },
    { kind: "animal", t: 0, n: 14 },
  ];
  const count = level < 12 ? 2 : level < 45 ? 2 : 3;
  const used = new Set<number>();
  const goals: { kind: GoalKind; t: number; n: number }[] = [];
  for (let i = 0; i < count; i++) {
    let t = Math.floor(rng() * 6);
    let guard = 0;
    while (used.has(t) && guard++ < 8) t = (t + 1) % 6;
    used.add(t);
    const base = 12 + Math.floor(level / 8) + i * 2;
    goals.push({ kind: "animal", t, n: Math.min(28, base) });
  }
  return goals;
}

function obstacleGoal(kind: ObstacleKind, n: number): { kind: GoalKind; t: number; n: number } {
  if (kind === "ice") return { kind: "ice", t: -1, n };
  if (kind === "honey") return { kind: "honey", t: -1, n };
  if (kind === "bubble") return { kind: "bubble", t: -1, n };
  if (kind === "chain") return { kind: "chain", t: -1, n };
  return { kind: "ice", t: -1, n };
}

export function getLevel(level: number): LevelDef {
  const id = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  const chapter = chapterOf(id);
  const rng = mulberry32(id * 9973 + 17);
  const local = id - chapter.from;
  const goals = animalGoals(id, rng);
  const blocked = new Set<string>();
  const ice: IceCell[] = [];
  const honey: CellPos[] = [];
  const bubbles: CellPos[] = [];
  const chains: CellPos[] = [];
  const portals: PortalPair[] = [];

  if (chapter.obstacle === "ice" && id >= 5) {
    const count = Math.min(14, 4 + Math.floor((id - 5) / 2));
    const cells = pickCells(rng, count, blocked);
    for (const cell of cells) {
      const hp = id >= 12 && rng() > 0.55 ? 2 : 1;
      ice.push({ ...cell, hp });
    }
    goals.push(obstacleGoal("ice", ice.length));
  } else if (chapter.obstacle === "honey") {
    const count = Math.min(16, 6 + Math.floor(local / 2));
    honey.push(...pickCells(rng, count, blocked));
    goals.push(obstacleGoal("honey", honey.length));
  } else if (chapter.obstacle === "bubble") {
    const count = Math.min(16, 6 + Math.floor(local / 2));
    bubbles.push(...pickCells(rng, count, blocked));
    goals.push(obstacleGoal("bubble", bubbles.length));
  } else if (chapter.obstacle === "chain") {
    const count = Math.min(12, 4 + Math.floor(local / 3));
    chains.push(...pickCells(rng, count, blocked));
    goals.push(obstacleGoal("chain", chains.length));
  } else if (chapter.obstacle === "portal") {
    const pairCount = id >= 92 ? 2 : 1;
    for (let p = 0; p < pairCount; p++) {
      let enterC = Math.floor(rng() * N);
      let exitC = Math.floor(rng() * N);
      let guard = 0;
      while ((exitC === enterC || portals.some((x) => x.enter.c === enterC || x.exit.c === exitC)) && guard++ < 12) {
        enterC = (enterC + 1) % N;
        exitC = (exitC + 3) % N;
      }
      const enter = { r: 6, c: enterC };
      const exit = { r: 1, c: exitC };
      portals.push({ enter, exit });
      blocked.add(enter.r + "," + enter.c);
      blocked.add(exit.r + "," + exit.c);
    }
    const iceCount = 4 + Math.floor(local / 4);
    for (const cell of pickCells(rng, iceCount, blocked)) {
      ice.push({ ...cell, hp: rng() > 0.5 ? 2 : 1 });
    }
    bubbles.push(...pickCells(rng, 3 + Math.floor(local / 5), blocked));
    chains.push(...pickCells(rng, 3 + Math.floor(local / 6), blocked));
    if (ice.length) goals.push(obstacleGoal("ice", ice.length));
    if (bubbles.length) goals.push({ kind: "bubble", t: -1, n: bubbles.length });
  }

  const moves = Math.min(34, 20 + Math.floor((id - 1) / 6) + (goals.length > 3 ? 2 : 0));
  const score = 1400 + id * 90 + goals.reduce((s, g) => s + g.n * 18, 0);
  const star2 = Math.round(score * 1.28);
  const star3 = Math.round(score * 1.62);

  return {
    id,
    chapter: chapter.id,
    moves,
    score,
    star2,
    star3,
    goals,
    ice,
    honey,
    bubbles,
    chains,
    portals,
  };
}

export function allLevels(): LevelDef[] {
  return Array.from({ length: MAX_LEVEL }, (_, i) => getLevel(i + 1));
}

export const TUTORIALS: Record<number, { title: string; text: string }> = {
  1: { title: "试试第一步", text: "沿箭头滑动或依次点两格。让 3 只相同萌宠连成一排，本关收集 12 只小兔。" },
  2: { title: "四连条纹", text: "四只连成一排能合成条纹萌宠。消除它就能扫清一行或一列。" },
  3: { title: "五连彩虹星", text: "五连合成彩虹星。和任意萌宠交换，就能收集棋盘上所有同类。" },
  4: { title: "爱心炸弹", text: "排成 L 或 T 形能合成爱心炸弹。和条纹萌宠交换试试！" },
  5: { title: "第一次破冰", text: "沿金色箭头交换两只萌宠。让三连穿过蓝色冰格，就能破冰！" },
  12: { title: "双层冰登场", text: "标有 2 的冰格要消除两次。第一下敲薄，第二下才计入目标。" },
  21: { title: "清理蜂蜜", text: "在蜂蜜格或它的上下左右消除，就能清理蜂蜜。" },
  41: { title: "戳破气泡", text: "在气泡内或旁边消除，先戳破气泡，再收集里面的萌宠。" },
  61: { title: "解开锁链", text: "被锁住的萌宠不能移动。用它连成三消就能开锁。" },
  81: { title: "星光传送门", text: "出口有空位时，入口的萌宠会穿过传送门，留意它的新位置。" },
};
