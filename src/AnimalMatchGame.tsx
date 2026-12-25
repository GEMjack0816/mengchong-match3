import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { ChapterMapModal } from "./components/ChapterMapModal";
import { ChapterScene } from "./components/ChapterScene";
import { AnimalAvatar, ObstacleIcon } from "./components/AnimalAvatar";
import { DailyQuestModal } from "./components/DailyQuestModal";
import { CoinIcon, FishIcon, WalletAmount } from "./components/Icons";
import { BoardNavIcon, DailyNavIcon, HouseNavIcon, MapNavIcon } from "./components/NavIcons";
import { PetHouseModal } from "./components/PetHouseModal";
import { Sfx } from "./game/audio";
import { TUTORIALS, chapterOf } from "./game/chapters";
import { Game } from "./game/engine";
import {
  COMPANION_CHEERS,
  COMPANION_LOSE,
  addShard,
  applyPetXp,
  bumpDaily,
  challengeBonus,
  chestReward,
  clearRewards,
  ensureDaily,
  evaluateRareUnlocks,
  isOutfitUnlocked,
  pickShardDrop,
  starDeltaRewards,
  totalStars,
} from "./game/petHouseData";
import { loadSave, makeRunId, writeSave } from "./game/storage";
import type { CollectFly, DailyState, Goal, Hud, ItemId, Mode, PendingClear, PetHouseState, RarePetId, SaveData } from "./game/types";
import { CELL, ITEM_META, LOGICAL, MAX_LEVEL, PALETTES, SKILL_MAX, isChallengeLevel, localDateKey } from "./game/types";
import { useGrokTheme } from "./theme";

function goalLabel(kind: Goal["kind"], t: number, left: number): string {
  if (kind === "animal") return "还差 " + left + " 只" + PALETTES[t].name;
  if (kind === "ice") return "还差 " + left + " 块冰块";
  if (kind === "honey") return "还差 " + left + " 块蜂蜜";
  if (kind === "bubble") return "还差 " + left + " 个气泡";
  if (kind === "chain") return "还差 " + left + " 条锁链";
  return "还差 " + left + " 分";
}

function isLandscapePlay(width: number, height: number): boolean {
  return width > height && height <= 520 && width >= 560;
}

function SkillRing({ charge }: { charge: number }) {
  const pct = Math.max(0, Math.min(100, charge));
  const r = 22;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  const ready = pct >= 100;
  return (
    <svg className="skill-ring" viewBox="0 0 56 56" data-testid="skill-ring" aria-hidden>
      <circle cx="28" cy="28" r={r} fill="none" stroke="#E9E3FF" strokeWidth="5" />
      <circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        stroke={ready ? "#E77CA0" : "#38BDF8"}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={dash + " " + circ}
        transform="rotate(-90 28 28)"
      />
    </svg>
  );
}

export default function AnimalMatchGame() {
  const theme = useGrokTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const sfxRef = useRef<Sfx | null>(null);
  const saveRef = useRef<SaveData>(loadSave());
  const flyId = useRef(1);
  const persistTimer = useRef<number | null>(null);

  const initial = saveRef.current;
  const [mode, setMode] = useState<Mode>(initial.currentMode);
  const modeRef = useRef<Mode>(initial.currentMode);
  const [muted, setMuted] = useState(initial.muted);
  const [showHelp, setShowHelp] = useState(false);
  const [showHouse, setShowHouse] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [showDaily, setShowDaily] = useState(false);
  const [soundHint, setSoundHint] = useState(!initial.soundHintSeen);
  const [tutorial, setTutorial] = useState<number | null>(null);
  const [house, setHouse] = useState<PetHouseState>(initial.petHouse);
  const houseRef = useRef(house);
  houseRef.current = house;
  const [daily, setDaily] = useState<DailyState>(ensureDaily(initial.daily));
  const dailyRef = useRef(daily);
  dailyRef.current = daily;
  const [saveTick, setSaveTick] = useState(0);
  const [flies, setFlies] = useState<(CollectFly & { toX: number; toY: number })[]>([]);
  const [goalPulse, setGoalPulse] = useState<number>(-1);
  const [companionLine, setCompanionLine] = useState("");
  const [toast, setToast] = useState("");
  const pendingToasts = useRef<string[]>([]);
  const toastTimer = useRef<number | null>(null);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [landscape, setLandscape] = useState(() =>
    typeof window !== "undefined" ? isLandscapePlay(window.innerWidth, window.innerHeight) : false,
  );
  const [winStarsLit, setWinStarsLit] = useState(0);
  const [mapRun, setMapRun] = useState<{ from: number; to: number } | null>(null);
  const [lastReward, setLastReward] = useState<{ fish: number; coins: number; shard: RarePetId | null }>({ fish: 0, coins: 0, shard: null });
  const lastRewardRef = useRef(lastReward);
  lastRewardRef.current = lastReward;
  const [hud, setHud] = useState<Hud>({
    level: initial.currentLevel,
    score: 0,
    moves: 20,
    combo: 0,
    goals: [],
    goalScore: 1500,
    star2: 2000,
    star3: 2600,
    stars: 0,
    best: initial.relaxBest,
    overlay: "none",
    mode: initial.currentMode,
    bonus: false,
    lastMoveWin: false,
    skillCharge: initial.petHouse.skillCharge,
    aimMode: "none",
    phase: "idle",
    celebrate: false,
  });
  const hudRef = useRef(hud);
  hudRef.current = hud;

  const showToast = (text: string): void => {
    setToast(text);
    if (toastTimer.current != null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
  };

  const queueDailyToast = (text: string): void => {
    pendingToasts.current.push(text);
  };

  const flushDailyToasts = (): void => {
    const g = gameRef.current;
    if (g && g.phase === "busy") return;
    const next = pendingToasts.current.shift();
    if (!next) return;
    showToast(next);
    if (pendingToasts.current.length) {
      window.setTimeout(() => flushDailyToasts(), 2700);
    }
  };

  const persist = (mutator?: (d: SaveData) => void): void => {
    const d = saveRef.current;
    const g = gameRef.current;
    if (g) {
      d.boards[g.mode] = g.snapshot();
      d.currentMode = g.mode;
      if (g.mode === "level") d.currentLevel = g.level;
      if (g.mode === "relax") d.relaxBest = Math.max(d.relaxBest, g.best, g.score);
      d.petHouse = { ...houseRef.current, skillCharge: g.skillCharge };
    } else {
      d.petHouse = houseRef.current;
    }
    d.daily = dailyRef.current;
    d.muted = sfxRef.current?.muted ?? d.muted;
    mutator?.(d);
    writeSave(d);
    saveRef.current = d;
    setSaveTick((n) => n + 1);
  };

  const schedulePersist = (): void => {
    if (persistTimer.current != null) window.clearTimeout(persistTimer.current);
    persistTimer.current = window.setTimeout(() => persist(), 80);
  };

  const applyHouse = (next: PetHouseState): void => {
    const stars = totalStars(saveRef.current.levels);
    const rarePets = evaluateRareUnlocks(next, stars);
    const merged = { ...next, rarePets: Array.from(new Set([...next.rarePets, ...rarePets])) };
    houseRef.current = merged;
    setHouse(merged);
    persist((d) => {
      d.petHouse = merged;
    });
  };

  const applyDaily = (next: DailyState): void => {
    dailyRef.current = next;
    setDaily(next);
    persist((d) => {
      d.daily = next;
    });
  };

  const settleClear = (level: number, score: number, stars: number, lastMoveWin: boolean): void => {
    const safeStars = Math.max(1, Math.min(3, stars));
    const pending = saveRef.current.pendingClear;
    const sameRun = pending && pending.level === level;
    const prev = saveRef.current.levels[String(level)];
    const firstClear = sameRun ? pending.firstClear : !prev?.cleared;
    const paidStars = sameRun ? pending.paidStars : 0;
    const runId = sameRun ? pending.runId : makeRunId(level);
    const nextStars = Math.max(safeStars, sameRun ? pending.stars : 0, prev?.stars ?? 0);
    const key = String(level);
    const rec = saveRef.current.levels[key] ?? { bestScore: 0, stars: 0, cleared: false };
    saveRef.current.levels[key] = {
      bestScore: Math.max(rec.bestScore, score),
      stars: Math.max(rec.stars, nextStars),
      cleared: true,
    };
    saveRef.current.maxUnlocked = Math.max(saveRef.current.maxUnlocked, Math.min(MAX_LEVEL, level + 1));
    saveRef.current.currentLevel = Math.min(MAX_LEVEL, level);
    if (firstClear && level < MAX_LEVEL) setMapRun({ from: level, to: level + 1 });
    const delta = starDeltaRewards(paidStars, Math.max(paidStars, safeStars), firstClear);
    let nextHouse = houseRef.current;
    let shard: RarePetId | null = null;
    if (delta.fish || delta.coins) {
      nextHouse = {
        ...nextHouse,
        fish: nextHouse.fish + delta.fish,
        coins: nextHouse.coins + delta.coins,
      };
    }
    if (!sameRun) {
      const drop = pickShardDrop(safeStars, false);
      if (drop) {
        shard = drop;
        nextHouse = addShard(nextHouse, drop, 1);
      }
      applyDaily(bumpDaily(ensureDaily(dailyRef.current), "clearLevel", 1));
      if (firstClear && isChallengeLevel(level) && !nextHouse.challengeClaimed.includes(level)) {
        const bonus = challengeBonus();
        nextHouse = {
          ...nextHouse,
          fish: nextHouse.fish + bonus.fish,
          coins: nextHouse.coins + bonus.coins,
          challengeClaimed: [...nextHouse.challengeClaimed, level],
        };
      }
    }
    nextHouse = {
      ...nextHouse,
      rarePets: evaluateRareUnlocks(nextHouse, totalStars(saveRef.current.levels)),
    };
    houseRef.current = nextHouse;
    setHouse(nextHouse);
    const shown = {
      fish: (sameRun ? lastRewardRef.current.fish : 0) + delta.fish + (firstClear && isChallengeLevel(level) && !sameRun ? challengeBonus().fish : 0),
      coins: (sameRun ? lastRewardRef.current.coins : 0) + delta.coins + (firstClear && isChallengeLevel(level) && !sameRun ? challengeBonus().coins : 0),
      shard: shard ?? lastRewardRef.current.shard,
    };
    lastRewardRef.current = shown;
    setLastReward(shown);
    const overlay: PendingClear["overlay"] = level >= MAX_LEVEL ? "allclear" : "win";
    const nextPending: PendingClear = {
      runId,
      level,
      score: Math.max(score, sameRun ? pending.score : 0),
      stars: Math.max(safeStars, sameRun ? pending.stars : 0),
      paidStars: Math.max(paidStars, safeStars),
      firstClear,
      overlay,
      lastMoveWin,
    };
    persist((d) => {
      d.pendingClear = nextPending;
      d.petHouse = nextHouse;
      d.levels = saveRef.current.levels;
      d.maxUnlocked = saveRef.current.maxUnlocked;
      if (gameRef.current) d.boards[gameRef.current.mode] = gameRef.current.snapshot();
    });
  };

  useEffect(() => {
    const saved = loadSave();
    saveRef.current = saved;
    const sfx = new Sfx();
    sfx.muted = saved.muted;
    sfxRef.current = sfx;
    const game = new Game({
      onHud: (h) => {
        hudRef.current = h;
        setHud(h);
      },
      onCollect: (info) => {
        const canvas = canvasRef.current;
        const wrap = boardWrapRef.current;
        if (!canvas || !wrap) return;
        const rect = canvas.getBoundingClientRect();
        const wrapRect = wrap.getBoundingClientRect();
        const fromX = rect.left - wrapRect.left + (((info.cell % 8) + 0.5) * CELL * rect.width) / LOGICAL;
        const fromY = rect.top - wrapRect.top + ((Math.floor(info.cell / 8) + 0.5) * CELL * rect.height) / LOGICAL;
        const slot = wrap.querySelector("[data-goal-index='" + info.goalIndex + "']") as HTMLElement | null;
        const slotRect = slot?.getBoundingClientRect();
        const toX = slotRect ? slotRect.left - wrapRect.left + slotRect.width / 2 : wrapRect.width / 2;
        const toY = slotRect ? slotRect.top - wrapRect.top + slotRect.height / 2 : -36;
        const id = flyId.current++;
        setFlies((prev) => [...prev, { id, kind: info.kind, t: info.t, fromX, fromY, goalIndex: info.goalIndex, toX, toY }]);
        window.setTimeout(() => {
          setFlies((prev) => prev.filter((f) => f.id !== id));
          setGoalPulse(info.goalIndex);
          window.setTimeout(() => setGoalPulse(-1), 280);
        }, 520);
        sfx.play("collect");
      },
      onMatchXp: (counts) => {
        const nextPets = houseRef.current.pets.map((p, i) => (counts[i] ? applyPetXp(p, counts[i] * 2).pet : p));
        const next = { ...houseRef.current, pets: nextPets };
        houseRef.current = next;
        setHouse(next);
        schedulePersist();
      },
      onMatchStats: (info) => {
        const prev = ensureDaily(dailyRef.current, localDateKey());
        let next = prev;
        if (info.animals > 0) next = bumpDaily(next, "clearAnimals", info.animals);
        if (info.specials > 0) next = bumpDaily(next, "makeSpecial", info.specials);
        dailyRef.current = next;
        setDaily(next);
        schedulePersist();
        for (const q of next.quests) {
          const before = prev.quests.find((x) => x.id === q.id);
          if (q.progress >= q.target && (before?.progress ?? 0) < q.target) {
            queueDailyToast("✨ 每日任务完成：" + q.title + "，快去领奖！");
          }
        }
        if (info.combo >= 4) {
          const lines = COMPANION_CHEERS[info.combo >= 8 ? 8 : info.combo >= 5 ? 5 : info.combo >= 3 ? 3 : 2];
          setCompanionLine(lines[Math.floor(Math.random() * lines.length)]);
          sfx.play("cheer");
          window.setTimeout(() => setCompanionLine(""), 1400);
        }
      },
      onSkillCharge: (charge) => {
        const next = { ...houseRef.current, skillCharge: charge };
        houseRef.current = next;
        setHouse(next);
      },
      onItemUsed: (id) => {
        if (houseRef.current.items[id] <= 0) return;
        applyHouse({ ...houseRef.current, items: { ...houseRef.current.items, [id]: houseRef.current.items[id] - 1 } });
      },
      onWinReady: (info) => settleClear(info.level, info.score, info.stars, info.lastMoveWin),
      onBonusProgress: (info) => settleClear(info.level, info.score, info.stars, gameRef.current?.lastMoveWin ?? false),
      onSettled: () => {
        schedulePersist();
        window.setTimeout(() => flushDailyToasts(), 40);
      },
      getWorn: (t) => houseRef.current.pets[t]?.worn ?? "none",
      getPetLevel: (t) => houseRef.current.pets[t]?.level ?? 1,
      getCompanion: () => ({
        pet: houseRef.current.companionPet,
        level: houseRef.current.pets[houseRef.current.companionPet]?.level ?? 1,
        rare: null,
      }),
    });
    game.best = saved.relaxBest;
    game.skillCharge = saved.petHouse.skillCharge;
    const startMode = saved.currentMode;
    const startLevel = saved.currentLevel;
    const pending = saved.pendingClear;
    const snap = saved.boards[startMode];
    if (pending && startMode === "level" && pending.level === startLevel) {
      if (snap && snap.mode === "level" && snap.level === pending.level) {
        game.restore(snap);
      } else {
        game.reset("level", pending.level);
      }
      game.presentSettledWin(pending.score, pending.stars, pending.lastMoveWin);
      game.best = saved.relaxBest;
      const restored = clearRewards(pending.stars, pending.firstClear);
      const bonus = pending.firstClear && isChallengeLevel(pending.level) ? challengeBonus() : { fish: 0, coins: 0 };
      const shown = { fish: restored.fish + bonus.fish, coins: restored.coins + bonus.coins, shard: null };
      lastRewardRef.current = shown;
      setLastReward(shown);
    } else if (snap && snap.mode === startMode && (startMode === "relax" || snap.level === startLevel)) {
      game.restore(snap);
      game.best = saved.relaxBest;
      if (snap.overlay === "win" || snap.overlay === "allclear") {
        game.presentSettledWin(snap.score, Math.max(1, saved.levels[String(snap.level)]?.stars ?? 1), false);
      }
    } else {
      game.reset(startMode, startMode === "level" ? startLevel : 1);
      game.best = saved.relaxBest;
    }
    gameRef.current = game;
    modeRef.current = startMode;
    setMode(startMode);
    if (startMode === "level" && TUTORIALS[startLevel] && !saved.tutorialSeen[String(startLevel)]) {
      setTutorial(startLevel);
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    const resize = (): void => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = Math.max(1, Math.round(rect.width * dpr));
      if (canvas.width !== w) {
        canvas.width = w;
        canvas.height = w;
      }
    };
    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);
    resize();
    const unlockAudio = (): void => {
      sfx.ensure();
    };
    const blockScroll = (ev: TouchEvent): void => {
      ev.preventDefault();
    };
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("touchstart", unlockAudio, { passive: true });
    window.addEventListener("touchend", unlockAudio, { passive: true });
    window.addEventListener("click", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    const onEsc = (ev: KeyboardEvent): void => {
      if (ev.key === "Escape") gameRef.current?.cancelAim();
    };
    window.addEventListener("keydown", onEsc);
    canvas.addEventListener("touchmove", blockScroll, { passive: false });
    const onHide = (): void => persist();
    window.addEventListener("pagehide", onHide);
    window.addEventListener("beforeunload", onHide);
    const loop = (now: number): void => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      resize();
      game.update(now, dt);
      const scale = canvas.width / LOGICAL;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, LOGICAL, LOGICAL);
      game.draw(ctx, now);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const w = window as unknown as {
      __MC?: {
        getSave: () => SaveData;
        getHud: () => Hud;
        forceWinReady: () => void;
        skipBonus: () => void;
        forceLose: () => void;
        forceCombo: (n: number) => void;
        getFx: () => { banners: string[]; floats: string[]; shake: number; combo: number; celebrate: boolean };
        seedDailyAnimals: (n: number) => void;
        cellHasPiece: (cell: number) => boolean;
        findHint: () => [number, number] | null;
        swapHint: () => void;
        fillSkill: () => void;
        completeDaily: () => void;
        grantChestLevel: (lv: number) => void;
        startLevel: (lv: number) => void;
        setMoves: (n: number) => void;
        boostScore: (n: number) => void;
        getIceCells: () => { r: number; c: number; hp: number }[];
        getHint: () => [number, number] | null;
        showHint: () => void;
      };
    };
    w.__MC = {
      getSave: () => loadSave(),
      getHud: () => hudRef.current,
      forceWinReady: () => {
        const g = gameRef.current;
        const s = sfxRef.current;
        if (!g || !s) return;
        for (const goal of g.goals) goal.n = 0;
        g.score = Math.max(g.score, g.goalScore, g.star3);
        g.beginWin(s);
      },
      skipBonus: () => gSkip(),
      forceLose: () => {
        const g = gameRef.current;
        const s = sfxRef.current;
        if (!g || !s) return;
        g.moves = 0;
        if (g.goals[0]) g.goals[0].n = Math.max(1, g.goals[0].n);
        g.phase = "over";
        g.overlay = "lose";
        s.play("lose");
        g.syncHud(true);
      },
      forceCombo: (n: number) => {
        const g = gameRef.current;
        const s = sfxRef.current;
        if (!g || !s) return;
        g.banners = [];
        g.combo = n;
        g.playComboFeedback(27, 180, 3, 200, 200, s);
        g.syncHud(true);
        if (n >= 4) {
          const lines = n >= 8 ? ["无敌萌神！我要欢呼！"] : n >= 5 ? ["超厉害！我跳起来啦！"] : ["哇塞！太厉害啦～"];
          setCompanionLine(lines[0]);
        }
      },
      getFx: () => gameRef.current?.fxSnapshot() ?? { banners: [], floats: [], shake: 0, combo: 0, celebrate: false },
      seedDailyAnimals: (n: number) => {
        const cur = ensureDaily(dailyRef.current);
        const next = {
          ...cur,
          quests: cur.quests.map((q) => (q.kind === "clearAnimals" ? { ...q, progress: Math.max(0, Math.min(q.target, n)) } : q)),
        };
        applyDaily(next);
      },
      cellHasPiece: (cell: number) => {
        const g = gameRef.current;
        if (!g) return false;
        const p = g.grid[Math.floor(cell / 8)]?.[cell % 8];
        return !!p;
      },
      findHint: () => gameRef.current?.findHint() ?? null,
      swapHint: () => {
        const g = gameRef.current;
        const s = sfxRef.current;
        const hint = g?.findHint();
        if (!g || !s || !hint) return;
        g.trySwap(hint[0], hint[1], s);
      },
      fillSkill: () => {
        const g = gameRef.current;
        if (!g) return;
        g.skillCharge = SKILL_MAX;
        g.syncHud(true);
      },
      completeDaily: () => {
        const next = {
          ...ensureDaily(dailyRef.current),
          outfitId: "moonHat" as const,
          quests: dailyRef.current.quests.map((q) => ({ ...q, progress: q.target })),
        };
        applyDaily(next);
      },
      grantChestLevel: (lv: number) => {
        saveRef.current.levels[String(lv)] = { bestScore: 2000, stars: 3, cleared: true };
        saveRef.current.maxUnlocked = Math.max(saveRef.current.maxUnlocked, Math.min(MAX_LEVEL, lv + 1));
        persist();
      },
      startLevel: (lv: number) => {
        const g = gameRef.current;
        if (!g) return;
        g.cancelAim();
        persist((d) => {
          d.boards.level = null;
          d.currentLevel = lv;
          d.currentMode = "level";
          d.pendingClear = null;
          d.maxUnlocked = Math.max(d.maxUnlocked, lv);
        });
        modeRef.current = "level";
        setMode("level");
        g.reset("level", lv);
        persist();
      },
      setMoves: (n: number) => {
        const g = gameRef.current;
        if (!g) return;
        g.moves = Math.max(0, Math.floor(n));
        if (g.moves <= 3) g.showHint();
        g.syncHud(true);
      },
      boostScore: (n: number) => {
        const g = gameRef.current;
        if (!g) return;
        g.score = Math.max(g.score, Math.floor(n));
        g.syncHud(true);
      },
      getIceCells: () => gameRef.current?.iceCells() ?? [],
      getHint: () => gameRef.current?.currentHint() ?? gameRef.current?.findHint() ?? null,
      showHint: () => gameRef.current?.showHint(),
    };
    const gSkip = (): void => {
      gameRef.current?.skipBonusNow();
    };

    return () => {
      persist();
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("touchstart", unlockAudio);
      window.removeEventListener("touchend", unlockAudio);
      window.removeEventListener("click", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      window.removeEventListener("keydown", onEsc);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("beforeunload", onHide);
      canvas.removeEventListener("touchmove", blockScroll);
      if (persistTimer.current != null) window.clearTimeout(persistTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toLogical = (e: PointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * LOGICAL, y: ((e.clientY - rect.top) / rect.height) * LOGICAL };
  };
  const onDown = (e: PointerEvent<HTMLCanvasElement>): void => {
    const g = gameRef.current;
    const s = sfxRef.current;
    if (!g || !s) return;
    try {
      e.currentTarget.setPointerCapture((e.nativeEvent as unknown as { pointerId: number }).pointerId);
    } catch {
      // capture is optional
    }
    const p = toLogical(e);
    g.pointerDown(p.x, p.y, s);
    if (soundHint) dismissSoundHint();
  };
  const onMove = (e: PointerEvent<HTMLCanvasElement>): void => {
    const g = gameRef.current;
    const s = sfxRef.current;
    if (!g || !s) return;
    const p = toLogical(e);
    g.pointerMove(p.x, p.y, s);
  };
  const onUp = (): void => {
    const g = gameRef.current;
    const s = sfxRef.current;
    if (!g || !s) return;
    g.pointerUp(s);
  };

  const dismissSoundHint = (): void => {
    setSoundHint(false);
    persist((d) => {
      d.soundHintSeen = true;
    });
  };

  const changeMode = (m: Mode): void => {
    if (m === modeRef.current) return;
    const g = gameRef.current;
    if (!g) return;
    g.cancelAim();
    persist((d) => {
      d.boards[g.mode] = g.snapshot();
    });
    modeRef.current = m;
    setMode(m);
    const snap = saveRef.current.boards[m];
    if (snap && snap.overlay === "none") {
      g.restore(snap);
      g.best = saveRef.current.relaxBest;
      g.syncHud(true);
    } else {
      g.reset(m, m === "level" ? saveRef.current.currentLevel : 1);
      g.best = saveRef.current.relaxBest;
    }
    persist();
  };

  const doRestart = (): void => {
    const g = gameRef.current;
    if (!g) return;
    g.cancelAim();
    persist((d) => {
      d.pendingClear = null;
    });
    g.reset(modeRef.current, modeRef.current === "level" ? g.level : 1);
    persist((d) => {
      d.boards[g.mode] = g.snapshot();
      d.pendingClear = null;
    });
    setConfirmRestart(false);
  };

  const restart = (): void => {
    const g = gameRef.current;
    if (!g) return;
    if (g.isRoundActive() && g.movesUsed() > 0) {
      setConfirmRestart(true);
      return;
    }
    doRestart();
  };

  const startLevel = (level: number): void => {
    const g = gameRef.current;
    if (!g) return;
    g.cancelAim();
    persist((d) => {
      d.boards.level = null;
      d.currentLevel = level;
      d.currentMode = "level";
      d.pendingClear = null;
    });
    modeRef.current = "level";
    setMode("level");
    g.reset("level", level);
    setShowMap(false);
    if (TUTORIALS[level] && !saveRef.current.tutorialSeen[String(level)]) setTutorial(level);
    persist();
  };

  const nextLevel = (): void => {
    const g = gameRef.current;
    if (!g) return;
    const nxt = Math.min(MAX_LEVEL, g.level + 1);
    startLevel(nxt);
  };

  const hint = (): void => gameRef.current?.showHint();
  const toggleMute = (): void => {
    const s = sfxRef.current;
    if (!s) return;
    s.ensure();
    s.muted = !s.muted;
    setMuted(s.muted);
    persist((d) => {
      d.muted = s.muted;
    });
    if (!s.muted) s.play("select");
    if (soundHint) dismissSoundHint();
  };
  const previewSound = (): void => {
    const s = sfxRef.current;
    if (s) {
      s.previewCreamCat();
      s.muted = false;
      setMuted(false);
    }
    dismissSoundHint();
    persist((d) => {
      d.muted = false;
    });
  };

  const useItem = (id: ItemId): void => {
    const g = gameRef.current;
    const s = sfxRef.current;
    if (!g || !s) return;
    if (houseRef.current.items[id] <= 0) {
      showToast(ITEM_META[id].name + "用完啦，去小屋用金币补充吧");
      return;
    }
    if (id === "hammer" || id === "wand") {
      g.setAim(id);
      return;
    }
    const ok = id === "shuffle" ? g.shuffleBoard(s) : g.openGift(s);
    if (!ok) return;
    applyHouse({ ...houseRef.current, items: { ...houseRef.current.items, [id]: houseRef.current.items[id] - 1 } });
  };

  const castSkill = (): void => {
    const g = gameRef.current;
    const s = sfxRef.current;
    if (!g || !s) return;
    if (g.skillCharge < SKILL_MAX) {
      showToast("萌宠技能还在充能中～");
      return;
    }
    g.castCompanionSkill(s);
    setCompanionLine("看我的专属技能！");
    window.setTimeout(() => setCompanionLine(""), 1400);
  };

  const claimQuest = (id: string): void => {
    const q = daily.quests.find((x) => x.id === id);
    if (!q || q.claimed || q.progress < q.target) return;
    const nextDaily = { ...daily, quests: daily.quests.map((x) => (x.id === id ? { ...x, claimed: true } : x)) };
    applyDaily(nextDaily);
    let nextHouse = { ...houseRef.current, fish: houseRef.current.fish + 3, coins: houseRef.current.coins + 16 };
    const drop = pickShardDrop(2, true);
    if (drop) nextHouse = addShard(nextHouse, drop, 1);
    applyHouse(nextHouse);
  };

  const claimOutfit = (): void => {
    if (!daily.quests.every((q) => q.progress >= q.target) || daily.outfitClaimed) return;
    applyDaily({ ...daily, outfitClaimed: true });
    const outfits = Array.from(new Set([...houseRef.current.dailyOutfits, daily.outfitId]));
    applyHouse({
      ...houseRef.current,
      dailyOutfits: outfits,
      fish: houseRef.current.fish + 6,
      coins: houseRef.current.coins + 30,
    });
    sfxRef.current?.play("unlock");
    showToast("限定装扮已解锁，可以立即穿戴！");
  };

  const claimAllDaily = (): void => {
    let nextDaily = { ...daily };
    let nextHouse = { ...houseRef.current };
    for (const q of nextDaily.quests) {
      if (q.progress >= q.target && !q.claimed) {
        nextDaily = { ...nextDaily, quests: nextDaily.quests.map((x) => (x.id === q.id ? { ...x, claimed: true } : x)) };
        nextHouse = { ...nextHouse, fish: nextHouse.fish + 3, coins: nextHouse.coins + 16 };
        const drop = pickShardDrop(2, true);
        if (drop) nextHouse = addShard(nextHouse, drop, 1);
      }
    }
    if (nextDaily.quests.every((q) => q.progress >= q.target) && !nextDaily.outfitClaimed) {
      nextDaily = { ...nextDaily, outfitClaimed: true };
      nextHouse = {
        ...nextHouse,
        dailyOutfits: Array.from(new Set([...nextHouse.dailyOutfits, nextDaily.outfitId])),
        fish: nextHouse.fish + 6,
        coins: nextHouse.coins + 30,
      };
    }
    applyDaily(nextDaily);
    applyHouse(nextHouse);
  };

  const wearDailyOutfit = (): void => {
    const petId = houseRef.current.companionPet;
    if (!isOutfitUnlocked({ ...houseRef.current, dailyOutfits: Array.from(new Set([...houseRef.current.dailyOutfits, daily.outfitId])) }, petId, daily.outfitId) && !houseRef.current.dailyOutfits.includes(daily.outfitId)) {
      return;
    }
    const outfits = Array.from(new Set([...houseRef.current.dailyOutfits, daily.outfitId]));
    const pets = houseRef.current.pets.map((p, i) => (i === petId ? { ...p, worn: daily.outfitId } : p));
    applyHouse({ ...houseRef.current, dailyOutfits: outfits, pets });
    showToast("已经给陪玩萌宠戴上啦！");
  };

  const claimChest = (level: number): void => {
    if (!saveRef.current.levels[String(level)]?.cleared) return;
    if (houseRef.current.claimedChests.includes(level)) return;
    const reward = chestReward(level);
    let next: PetHouseState = {
      ...houseRef.current,
      fish: houseRef.current.fish + reward.fish,
      coins: houseRef.current.coins + reward.coins,
      claimedChests: [...houseRef.current.claimedChests, level],
    };
    if (reward.item) next = { ...next, items: { ...next.items, [reward.item]: next.items[reward.item] + 1 } };
    if (reward.shard) {
      const drop = pickShardDrop(3, true) ?? "sakuraFold";
      next = addShard(next, drop, 1);
    }
    applyHouse(next);
    sfxRef.current?.play("unlock");
  };

  useEffect(() => {
    const syncLayout = (): void => setLandscape(isLandscapePlay(window.innerWidth, window.innerHeight));
    syncLayout();
    window.addEventListener("resize", syncLayout);
    window.addEventListener("orientationchange", syncLayout);
    return () => {
      window.removeEventListener("resize", syncLayout);
      window.removeEventListener("orientationchange", syncLayout);
    };
  }, []);

  useEffect(() => {
    if (hud.overlay !== "win" && hud.overlay !== "allclear") {
      setWinStarsLit(0);
      return;
    }
    setWinStarsLit(0);
    const timers = [1, 2, 3].map((n) =>
      window.setTimeout(() => {
        if (n <= hud.stars) {
          setWinStarsLit(n);
          sfxRef.current?.play("star");
        }
      }, 220 * n),
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [hud.overlay, hud.stars]);

  useEffect(() => {
    const g = gameRef.current;
    if (!g) return;
    if (hud.mode === "relax") {
      const milestone = Math.floor(hud.score / 2000);
      if (milestone > houseRef.current.relaxMilestone) {
        const gained = milestone - houseRef.current.relaxMilestone;
        applyHouse({
          ...houseRef.current,
          relaxMilestone: milestone,
          fish: houseRef.current.fish + gained * 2,
          coins: houseRef.current.coins + gained * 10,
        });
      }
      if (hud.score > saveRef.current.relaxBest) {
        persist((d) => {
          d.relaxBest = hud.score;
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hud.overlay, hud.score, hud.mode]);

  const chapter = chapterOf(hud.level);
  const dark = theme.kind === "dark";
  const pillBg = dark ? "rgba(238,240,255,0.7)" : "#FFFDF9";
  const pillBorder = dark ? "rgba(201,194,234,0.55)" : "#E4DFF5";
  const accent = dark ? "#D94F82" : "#D94F82";
  const records = saveRef.current.levels;
  const starsNow = hud.score >= hud.star3 ? 3 : hud.score >= hud.star2 ? 2 : hud.score >= hud.goalScore ? 1 : 0;
  const loseGoals = gameRef.current?.remainingGoals() ?? [];
  const companion = house.pets[house.companionPet] ?? house.pets[0];
  const passDone = hud.score >= hud.goalScore;
  const collectGoals = hud.goals;
  const goalsAllDone = collectGoals.every((g) => g.left <= 0) && passDone;
  const starsPreview = mode === "level" && !goalsAllDone;
  const urgentGoals = mode === "level" && hud.moves <= 5 && !goalsAllDone;
  const claimableDaily =
    daily.quests.filter((q) => q.progress >= q.target && !q.claimed).length +
    (daily.quests.every((q) => q.progress >= q.target) && !daily.outfitClaimed ? 1 : 0);

  const wrap: CSSProperties = {
    width: "100%",
    maxWidth: landscape ? "100%" : 540,
    margin: "0 auto",
    padding:
      "max(4px, env(safe-area-inset-top)) max(4px, env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom)) max(4px, env(safe-area-inset-left))",
    boxSizing: "border-box",
    color: theme.text.primary,
    background: "transparent",
    fontFamily: theme.font.family,
    display: landscape ? "grid" : "flex",
    flexDirection: "column",
    gap: landscape ? 6 : 4,
    userSelect: "none",
    WebkitUserSelect: "none",
    height: "100dvh",
    maxHeight: "100dvh",
    overflow: "hidden",
  };
  const pill: CSSProperties = {
    background: pillBg,
    border: "1px solid " + pillBorder,
    borderRadius: 14,
    padding: "4px 6px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 0,
    flex: 1,
    height: "100%",
    overflow: "hidden",
  };
  const label: CSSProperties = { fontSize: 11, color: theme.text.secondary, lineHeight: "14px", whiteSpace: "nowrap" };
  const value: CSSProperties = {
    fontSize: 18,
    fontWeight: 700,
    lineHeight: "22px",
    color: theme.text.primary,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  };
  const btn = (primary: boolean): CSSProperties => ({
    flex: 1,
    border: "1px solid " + (primary ? "transparent" : pillBorder),
    background: primary ? "#E77CA0" : pillBg,
    color: primary ? "#FFFFFF" : theme.text.primary,
    borderRadius: 999,
    padding: "8px 2px",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: "inherit",
    whiteSpace: "nowrap",
  });
  const seg = (active: boolean): CSSProperties => ({
    flex: 1,
    border: "none",
    borderRadius: 999,
    padding: "6px 8px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: "inherit",
    background: active ? "#E77CA0" : "transparent",
    color: active ? "#FFFFFF" : theme.text.secondary,
  });

  void saveTick;

  return (
    <div
      style={wrap}
      className={"page-shell chapter-bg-" + chapter.id + (landscape ? " layout-landscape" : "")}
      data-layout={landscape ? "landscape" : "portrait"}
    >
      <ChapterScene chapter={chapter} />
      <div className="top-row">
        <div style={{ fontSize: 16, fontWeight: 800, color: accent, whiteSpace: "nowrap" }}>萌宠消消乐</div>
        <div className="top-actions">
          <div className="wallet-mini">
            <WalletAmount fish={house.fish} coins={house.coins} />
          </div>
          <div className="sound-wrap">
            <button type="button" className="icon-btn sound-btn" onClick={toggleMute} data-testid="sound-toggle" aria-label="开关音效">
              {muted ? "🔇" : "🔊"}
            </button>
          </div>
        </div>
      </div>

      {soundHint && (
        <div className="float-toast sound-hint-bar" data-testid="sound-hint">
          <span>开声更萌哦</span>
          <button type="button" onClick={previewSound}>
            试听
          </button>
          <button type="button" className="ghost" onClick={dismissSoundHint}>
            稍后
          </button>
        </div>
      )}
      {toast && (
        <div className="float-toast daily-toast" data-testid="daily-toast">
          {toast}
        </div>
      )}

      <div className="mode-row">
        <div className="seg" data-testid="mode-switch">
          <button type="button" style={seg(mode === "level")} onClick={() => changeMode("level")}>
            关卡模式
          </button>
          <button type="button" style={seg(mode === "relax")} onClick={() => changeMode("relax")}>
            休闲模式
          </button>
        </div>
      </div>

      <div className="hud-stack" data-testid="hud-stack">
        <div className="hud-row" data-testid="hud">
          <div style={pill}>
            <div style={label}>{mode === "level" ? "关卡" : "模式"}</div>
            <div style={value}>{mode === "level" ? hud.level : "∞"}</div>
          </div>
          <div style={pill}>
            <div style={label}>{mode === "level" ? "步数" : "已走"}</div>
            <div style={{ ...value, color: mode === "level" && hud.moves <= 5 ? accent : theme.text.primary }}>{hud.moves}</div>
          </div>
          <div style={pill}>
            <div style={label}>分数</div>
            <div style={value} data-testid="score-value">
              {hud.score}
            </div>
          </div>
        </div>

        {mode === "level" ? (
          <div className="goal-layers" data-testid="goal-layers">
            <div className="goal-row">
              {collectGoals.map((g, i) => {
                const done = g.left <= 0;
                const cur = Math.max(0, g.total - g.left);
                return (
                  <span
                    key={g.kind + g.t + i}
                    className={"goal-slot" + (done ? " done" : "") + (goalPulse === i ? " pulse" : "") + (!done && urgentGoals ? " urgent" : "")}
                    data-goal-index={i}
                    data-testid={"goal-" + i}
                    data-urgent={!done && urgentGoals ? "1" : "0"}
                  >
                    {g.kind === "animal" ? (
                      <AnimalAvatar t={g.t} size={22} accessory={house.pets[g.t]?.worn ?? "none"} level={house.pets[g.t]?.level ?? 1} />
                    ) : (
                      <ObstacleIcon kind={g.kind} size={20} />
                    )}
                    <span className="goal-num">{done ? cur + "/" + g.total + " ✅" : cur + "/" + g.total}</span>
                  </span>
                );
              })}
            </div>
            <div className="score-layers">
              <span className={"pass-score" + (passDone ? " done" : "") + (!passDone && urgentGoals ? " urgent" : "")} data-testid="pass-score">
                🎯 分数目标 {hud.score}/{hud.goalScore}
                {passDone ? " ✅" : ""}
              </span>
              <span className="star-challenge" data-testid="star-challenge">
                ⭐⭐⭐ {hud.score}/{hud.star3}
              </span>
              <span className={"star-marks" + (starsPreview ? " preview" : "")} data-testid="star-marks" data-preview={starsPreview ? "1" : "0"}>
                <span className={starsNow >= 1 ? (starsPreview ? "preview" : "lit") : ""}>★</span>
                <span className={starsNow >= 2 ? (starsPreview ? "preview" : "lit") : ""}>★</span>
                <span className={starsNow >= 3 ? (starsPreview ? "preview" : "lit") : ""}>★</span>
              </span>
            </div>
          </div>
        ) : (
          <div className="goal-layers relax-best">最高分 {hud.best}</div>
        )}
      </div>

      <div className="board-slot">
      <div ref={boardWrapRef} className="board-wrap" data-testid="board-wrap" data-phase={hud.phase}>
        {tutorial && TUTORIALS[tutorial] && (
          <div className="tutorial-tip" data-testid="tutorial-tip">
            <div>
              <b>{TUTORIALS[tutorial].title}</b>
              <span> {TUTORIALS[tutorial].text}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                persist((d) => {
                  d.tutorialSeen[String(tutorial)] = true;
                });
                setTutorial(null);
              }}
            >
              知道啦
            </button>
          </div>
        )}
        <div className="board-frame" data-testid="board-frame">
          <canvas
            ref={canvasRef}
            data-testid="board"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            style={{ width: "100%", height: "100%", display: "block", touchAction: "none", borderRadius: 18 }}
          />
        </div>
        {flies.map((f) => (
          <span
            key={f.id}
            className="fly-goal"
            style={
              {
                left: f.fromX,
                top: f.fromY,
                ["--tx" as string]: f.toX - f.fromX + "px",
                ["--ty" as string]: f.toY - f.fromY + "px",
              } as CSSProperties
            }
          >
            {f.kind === "animal" ? <AnimalAvatar t={f.t} size={28} /> : <ObstacleIcon kind={f.kind} size={24} />}
          </span>
        ))}
        {hud.celebrate && <div className="celebrate-layer" data-testid="celebrate-layer" aria-hidden />}
        {hud.bonus && (
          <button type="button" className="bonus-badge skip-bonus" data-testid="skip-bonus" onClick={() => gameRef.current?.skipBonusNow()}>
            剩余步数大奖励 · 跳过
          </button>
        )}
        {hud.overlay !== "none" && (
          <div className="overlay">
            <div className="overlay-card" data-testid={hud.overlay === "lose" ? "lose-modal" : "win-modal"}>
              {hud.overlay === "lose" ? (
                <div className="lose-companion" data-testid="lose-companion">
                  <AnimalAvatar t={house.companionPet} size={56} accessory={companion.worn} level={companion.level} mood="cute" />
                  <div className="muted">{COMPANION_LOSE[house.companionPet % COMPANION_LOSE.length]}</div>
                </div>
              ) : (
                <div className="win-companion" data-testid="win-companion">
                  <AnimalAvatar t={house.companionPet} size={56} accessory={companion.worn} level={companion.level} mood="cute" />
                </div>
              )}
              <div className="overlay-title">{hud.overlay === "win" ? "过关啦！" : hud.overlay === "lose" ? "差一点点～" : "全部通关！"}</div>
              {hud.overlay !== "lose" && (
                <div className="overlay-stars" data-testid="win-stars">
                  {[1, 2, 3].map((i) => (
                    <span key={i} className={i <= winStarsLit && i <= hud.stars ? "lit pop" : ""} data-testid={"win-star-" + i}>
                      ★
                      {i <= winStarsLit && i <= hud.stars ? <i className="star-spark" /> : null}
                    </span>
                  ))}
                </div>
              )}
              {hud.overlay === "lose" ? (
                <div className="lose-list" data-testid="lose-details">
                  {loseGoals.length === 0 && <div>步数用完了，再试一次吧</div>}
                  {loseGoals.map((g) => (
                    <div key={g.kind + g.t} className="lose-item">
                      {g.kind === "animal" ? <AnimalAvatar t={g.t} size={24} /> : g.kind === "score" ? <span>⭐</span> : <ObstacleIcon kind={g.kind} size={22} />}
                      <span>{goalLabel(g.kind, g.t, g.left)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="muted">
                  得分 {hud.score} · {hud.lastMoveWin ? "极限通关！" : "小动物们谢谢你！"}
                </div>
              )}
              {hud.overlay !== "lose" && (
                <div className="win-rewards" data-testid="win-rewards">
                  <span className="wallet-amount">
                    <CoinIcon size={22} />
                    <b>+{lastReward.coins}</b>
                  </span>
                  <span className="wallet-amount">
                    <FishIcon size={22} />
                    <b>+{lastReward.fish}</b>
                  </span>
                  {lastReward.shard && <span className="shard-drop">稀有碎片 +1</span>}
                </div>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                {hud.overlay === "win" || hud.overlay === "allclear" ? (
                  <>
                    <button type="button" style={btn(false)} onClick={() => setShowMap(true)}>
                      地图
                    </button>
                    {hud.overlay === "win" && (
                      <button type="button" style={btn(true)} onClick={nextLevel} data-testid="next-level">
                        下一关
                      </button>
                    )}
                  </>
                ) : (
                  <button type="button" style={btn(true)} onClick={restart}>
                    再玩一次
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      </div>

      <div className={"companion-stage" + (hud.combo >= 4 || hud.skillCharge >= SKILL_MAX ? " cheer" : "")} data-testid="companion-dock">
        <AnimalAvatar
          t={house.companionPet}
          size={48}
          accessory={companion.worn}
          level={companion.level}
          mood={hud.combo >= 2 ? "cute" : "idle"}
        />
        <div className="companion-meta">
          <div className="companion-name">{PALETTES[house.companionPet].name} 陪玩中</div>
          {hud.aimMode !== "none" && (
            <div className="aim-banner" data-testid="aim-banner">
              {hud.aimMode === "hammer" ? "点选一格使用小锤子 · 再点取消" : "点选普通棋子使用魔法棒 · 再点取消"}
            </div>
          )}
          {hud.combo >= 4 && hud.combo <= 6 && (
            <div className="combo-badge" data-testid="combo-badge">
              {hud.combo} 连击！
            </div>
          )}
          {companionLine && hud.aimMode === "none" && <div className="companion-bubble">{companionLine}</div>}
          <div className="skill-bar" data-testid="skill-bar">
            <div style={{ width: Math.min(100, hud.skillCharge) + "%" }} />
          </div>
        </div>
        <button
          type="button"
          className={"skill-btn skill-orb" + (hud.skillCharge >= SKILL_MAX ? " ready" : "")}
          onClick={castSkill}
          data-testid="companion-skill"
          aria-label="萌宠技能"
        >
          <SkillRing charge={hud.skillCharge} />
          <span className="skill-orb-core">{hud.skillCharge >= SKILL_MAX ? "🐾" : Math.min(100, hud.skillCharge) + "%"}</span>
        </button>
        {(hud.combo >= 2 || hud.skillCharge >= SKILL_MAX) && <div className="petal-burst" aria-hidden />}
      </div>

      <div className="item-bar" data-testid="item-bar">
        {(["hammer", "shuffle", "wand", "gift"] as ItemId[]).map((id) => (
          <button
            key={id}
            type="button"
            className={"item-btn" + (hud.aimMode === id ? " aiming" : "")}
            onClick={() => useItem(id)}
            data-testid={"item-" + id}
          >
            <span>{ITEM_META[id].emoji}</span>
            <b>{ITEM_META[id].name}</b>
            <i data-testid={"item-count-" + id}>{house.items[id]}</i>
          </button>
        ))}
      </div>

      <div className="mini-actions">
        <button type="button" className="mini-btn" onClick={restart} data-testid="restart-btn">
          重开
        </button>
        <button type="button" className="mini-btn" onClick={hint}>
          提示
        </button>
        <button type="button" className="mini-btn" onClick={() => setShowHelp((v) => !v)}>
          玩法
        </button>
      </div>

      <div className="game-nav" data-testid="game-nav">
        <button type="button" className="nav-btn on" data-testid="nav-board">
          <BoardNavIcon />
          棋盘
        </button>
        <button type="button" className="nav-btn" onClick={() => setShowMap(true)} data-testid="open-map">
          <MapNavIcon />
          冒险
        </button>
        <button type="button" className="nav-btn" onClick={() => setShowHouse(true)} data-testid="open-house">
          <HouseNavIcon />
          小屋
        </button>
        <button type="button" className="nav-btn" onClick={() => setShowDaily(true)} data-testid="open-daily">
          <DailyNavIcon />
          每日
          {claimableDaily > 0 && (
            <span className="nav-badge" data-testid="daily-badge">
              {claimableDaily}
            </span>
          )}
        </button>
      </div>

      {showHelp && (
        <div className="help-box">
          <div>· 滑动或点选相邻的两只小动物交换，三个相同即可消除。</div>
          <div>· 四个连成一线 → 条纹小动物；L / T 形 → 爱心炸弹；五连 → 彩虹星星。</div>
          <div>· 两只特殊小动物互换 → 小动物大合作！</div>
          <div>· {chapter.name}：{chapter.preview}</div>
        </div>
      )}

      {confirmRestart && (
        <div className="confirm-mask" data-testid="restart-confirm">
          <div className="overlay-card">
            <div className="overlay-title">确定要重新开始本关吗？</div>
            <div className="muted">当前分数 {hud.score}，重开会清空本局进度。</div>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button type="button" style={btn(false)} onClick={() => setConfirmRestart(false)} data-testid="restart-cancel">
                继续当前局
              </button>
              <button type="button" style={btn(true)} onClick={doRestart} data-testid="restart-ok">
                确认重开
              </button>
            </div>
          </div>
        </div>
      )}

      {showHouse && (
        <PetHouseModal
          house={house}
          stars={totalStars(records)}
          onClose={() => setShowHouse(false)}
          onChange={applyHouse}
          onFeedSound={(t) => {
            const s = sfxRef.current;
            if (!s) return;
            s.ensure();
            s.play("feed");
            s.cry(t);
          }}
          onHatchSound={() => {
            const s = sfxRef.current;
            if (!s) return;
            s.ensure();
            s.play("hatch");
          }}
        />
      )}
      {showMap && (
        <ChapterMapModal
          currentLevel={hud.level}
          maxUnlocked={saveRef.current.maxUnlocked}
          records={records}
          house={house}
          onClose={() => setShowMap(false)}
          onPick={(lv) => startLevel(lv)}
          onClaimChest={claimChest}
          runFrom={mapRun?.from}
          runTo={mapRun?.to}
          onRunDone={() => setMapRun(null)}
        />
      )}
      {showDaily && (
        <DailyQuestModal
          daily={daily}
          house={house}
          onClose={() => setShowDaily(false)}
          onClaimQuest={claimQuest}
          onClaimOutfit={claimOutfit}
          onClaimAll={claimAllDaily}
          onWearOutfit={wearDailyOutfit}
        />
      )}
    </div>
  );
}
