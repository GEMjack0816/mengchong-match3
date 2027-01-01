import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { CompanionDock } from "./components/CompanionDock";
import { FusionPractice } from "./components/FusionPractice";
import { Victory } from "./components/Victory";
import { ChapterMapModal } from "./components/ChapterMapModal";
import { ChapterScene } from "./components/ChapterScene";
import { BoardPet, ObstacleIcon } from "./components/AnimalAvatar";
import { DailyQuestModal } from "./components/DailyQuestModal";
import { WalletAmount } from "./components/Icons";
import { BoardNavIcon, DailyNavIcon, HouseNavIcon, MapNavIcon, SoundIcon, ItemIcon } from "./components/NavIcons";
import { PetHouseModal } from "./components/PetHouseModal";
import { Sfx } from "./game/audio";
import { TUTORIALS, chapterOf } from "./game/chapters";
import { Game } from "./game/engine";
import { releaseAt } from "./game/plushPop";
import {
  COMPANION_LOSE,
  addShard,
  applyPetXp,
  bumpDaily,
  challengeBonus,
  chestReward,
  clearRewards,
  companionSkill,
  ensureDaily,
  evaluateRareUnlocks,
  dailyClaimCount,
  DAILY_PAY,
  RARE_PETS,
  pickShardDrop,
  starDeltaRewards,
  totalStars,
} from "./game/petHouseData";
import { loadSave, makeRunId, writeSave } from "./game/storage";
import type { CollectFly, DailyState, Goal, Hud, ItemId, Mode, PendingClear, PetHouseState, RarePetId, SaveData } from "./game/types";
import { CELL, ITEM_META, LOGICAL, MAX_LEVEL, N, PALETTES, POP_MS, SKILL_MAX, isChallengeLevel, localDateKey } from "./game/types";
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

export default function AnimalMatchGame() {
  const theme = useGrokTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const goalsRef = useRef<HTMLDivElement>(null);
  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const sfxRef = useRef<Sfx | null>(null);
  const [initial] = useState(loadSave);
  const saveRef = useRef<SaveData>(initial);
  const flyId = useRef(1);
  const persistTimer = useRef<number | null>(null);

  const [mode, setMode] = useState<Mode>(initial.currentMode);
  const modeRef = useRef<Mode>(initial.currentMode);
  const [muted, setMuted] = useState(initial.muted);
  const helpRef = useRef<HTMLDialogElement>(null);
  const [practice, setPractice] = useState(false);
  const [showHouse, setShowHouse] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const roomOrMap = useRef(false);
  useEffect(() => { roomOrMap.current = showMap || showHouse; }, [showMap, showHouse]);
  const [showDaily, setShowDaily] = useState(false);
  const [soundHint, setSoundHint] = useState(!initial.soundHintSeen);
  const [tutorial, setTutorial] = useState<number | null>(null);
  const [house, setHouse] = useState<PetHouseState>(initial.petHouse);
  const houseRef = useRef(house);
  houseRef.current = house;
  const [daily, setDaily] = useState<DailyState>(() => ensureDaily(initial.daily));
  const dailyRef = useRef(daily);
  dailyRef.current = daily;
  const [saveTick, setSaveTick] = useState(0);
  const [flies, setFlies] = useState<(CollectFly & { toX: number; toY: number })[]>([]);
  const [goalPulse, setGoalPulse] = useState<number>(-1);
  const [toast, setToast] = useState("");
  const [dailyToast, setDailyToast] = useState("");
  const pendingDaily = useRef("");
  const dailyTimer = useRef<number | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [landscape, setLandscape] = useState(() =>
    typeof window !== "undefined" ? isLandscapePlay(window.innerWidth, window.innerHeight) : false,
  );
  const [wonLevel, setWonLevel] = useState(0);
  const [mapRun, setMapRun] = useState<{ from: number; to: number } | null>(null);
  const endMapRun = useCallback(() => setMapRun(null), []);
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

  const flushDailyToasts = (): void => {
    if (gameRef.current?.phase === "busy" || !pendingDaily.current) return;
    setDailyToast(pendingDaily.current);
    pendingDaily.current = "";
    if (dailyTimer.current !== null) window.clearTimeout(dailyTimer.current);
    dailyTimer.current = window.setTimeout(() => setDailyToast(""), 2700);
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
        const withShard = addShard(nextHouse, drop, 1);
        if (withShard.shards[drop] > nextHouse.shards[drop]) shard = drop;
        nextHouse = withShard;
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
      shard: shard ?? (sameRun ? lastRewardRef.current.shard : null),
    };
    lastRewardRef.current = shown;
    setLastReward(shown);
    const overlay: PendingClear["overlay"] = level >= MAX_LEVEL ? "allclear" : "win";
    const nextPending: PendingClear = {
      runId,
      shard: shown.shard,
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
    let flightCount = 0;
    let lastCollection = -1;
    const game = new Game({
      onHud: (h) => {
        hudRef.current = h;
        setHud(h);
      },
      onCollect: (info) => {
        if (game.skipBonus) return;
        if (lastCollection !== game.time) {
          lastCollection = game.time;
          flightCount = 0;
          if (game.phase !== "bonus") sfx.play("collect");
        }
        if (game.reducedMotion) return;
        // Limit duplicate goal icons on board-wide combinations.
        if (flightCount++ >= 5) return;
        const canvas = canvasRef.current;
        const wrap = boardWrapRef.current;
        if (!canvas || !wrap) return;
        const rect = canvas.getBoundingClientRect();
        const wrapRect = wrap.getBoundingClientRect();
        const fromX = rect.left - wrapRect.left + (((info.cell % N) + 0.5) * CELL * rect.width) / LOGICAL;
        const fromY = rect.top - wrapRect.top + ((Math.floor(info.cell / N) + 0.5) * CELL * rect.height) / LOGICAL;
        const slot = goalsRef.current?.querySelector("[data-goal-index='" + info.goalIndex + "']") as HTMLElement | null;
        const slotRect = slot?.getBoundingClientRect();
        const toX = slotRect ? slotRect.left - wrapRect.left + slotRect.width / 2 : wrapRect.width / 2;
        const toY = slotRect ? slotRect.top - wrapRect.top + slotRect.height / 2 : -36;
        const id = flyId.current++;
        const launch = () => {
          if (game.reducedMotion) return;
          setFlies((prev) => [...prev, { id, kind: info.kind, t: info.t, fromX, fromY, goalIndex: info.goalIndex, toX, toY }]);
          window.setTimeout(() => {
            setFlies((prev) => prev.filter((f) => f.id !== id));
            setGoalPulse(info.goalIndex);
            window.setTimeout(() => setGoalPulse(-1), 280);
          }, 520);
        };
        // Let the toy jump before its miniature flies to the HUD.
        if (info.kind === "animal" && game.phase !== "bonus") game.after(POP_MS * releaseAt, launch);
        else launch();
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
            pendingDaily.current = pendingDaily.current ? "多项每日任务完成" : q.title + "已完成";
          }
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
      onWinReady: (info) => {
        setWonLevel(info.level);
        settleClear(info.level, info.score, info.stars, info.lastMoveWin);
      },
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
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => { game.reducedMotion = motion.matches; };
    syncMotion();
    motion.addEventListener("change", syncMotion);
    game.skillCharge = saved.petHouse.skillCharge;
    const startMode = saved.currentMode;
    const startLevel = saved.currentLevel;
    const pending = saved.pendingClear;
    const snap = saved.boards[startMode];
    if (pending && pending.level === startLevel) {
      const restored = clearRewards(pending.stars, pending.firstClear);
      const bonus = pending.firstClear && isChallengeLevel(pending.level) ? challengeBonus() : { fish: 0, coins: 0 };
      const shown = { fish: restored.fish + bonus.fish, coins: restored.coins + bonus.coins, shard: pending.shard ?? null };
      lastRewardRef.current = shown;
      setLastReward(shown);
    }
    if (pending && startMode === "level" && pending.level === startLevel) {
      if (snap && snap.mode === "level" && snap.level === pending.level) {
        game.restore(snap, sfx);
      } else {
        game.reset("level", pending.level);
      }
      game.presentSettledWin(pending.score, pending.stars, pending.lastMoveWin);
      game.best = saved.relaxBest;
    } else if (snap && snap.mode === startMode && (startMode === "relax" || snap.level === startLevel)) {
      game.restore(snap, sfx);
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
    if (startMode === "level" && game.overlay === "none" && game.movesUsed() === 0 && TUTORIALS[startLevel] && !saved.tutorialSeen[String(startLevel)]) {
      setTutorial(startLevel);
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    let renderTime = last;
    let needsPaint = true;
    const resize = (): void => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.max(2, Math.min(window.devicePixelRatio || 1, 3));
      const w = Math.max(1, Math.round(rect.width * dpr));
      if (canvas.width !== w) {
        canvas.width = w;
        canvas.height = w;
        needsPaint = true;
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
      if (ev.key === "Escape" && !helpRef.current?.open) gameRef.current?.cancelAim();
    };
    window.addEventListener("keydown", onEsc);
    canvas.addEventListener("touchmove", blockScroll, { passive: false });
    const onHide = (): void => persist();
    window.addEventListener("pagehide", onHide);
    window.addEventListener("beforeunload", onHide);
    const loop = (now: number): void => {
      const elapsed = Math.max(0, now - last);
      const dt = Math.min(0.05, elapsed / 1000);
      last = now;
      // A rotation clears the canvas even when it sits behind a modal.
      if (!needsPaint && (helpRef.current?.open || roomOrMap.current) && game.phase === "idle") {
        raf = requestAnimationFrame(loop);
        return;
      }
      resize();
      // Match the practice board's 50 ms step limit during a move. A slow
      // frame must not skip straight from compression to the new row.
      renderTime += game.phase === "busy" && !game.reducedMotion ? dt * 1000 : elapsed;
      game.update(renderTime, dt);
      const scale = canvas.width / LOGICAL;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, LOGICAL, LOGICAL);
      game.draw(ctx, renderTime);
      needsPaint = false;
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
        if (!g) return;
        g.banners = [];
        g.combo = n;
        g.playComboFeedback(27, 180, 3, 200, 200);
        g.syncHud(true);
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
        setTutorial(TUTORIALS[lv] && !saveRef.current.tutorialSeen[String(lv)] ? lv : null);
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
      motion.removeEventListener("change", syncMotion);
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
      if (toastTimer.current != null) window.clearTimeout(toastTimer.current);
      if (dailyTimer.current != null) window.clearTimeout(dailyTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toLogical = (e: PointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * LOGICAL, y: ((e.clientY - rect.top) / rect.height) * LOGICAL };
  };
  const dismissTutorial = (): void => {
    if (!tutorial) return;
    persist((d) => { d.tutorialSeen[String(tutorial)] = true; });
    setTutorial(null);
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
    dismissTutorial();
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
    const sfx = sfxRef.current;
    if (!g || !sfx) return;
    g.cancelAim();
    persist();
    modeRef.current = m;
    setMode(m);
    setTutorial(null);
    const snap = saveRef.current.boards[m];
    if (snap) {
      g.restore(snap, sfx);
      const pending = saveRef.current.pendingClear;
      if (m === "level" && pending && pending.level === snap.level && (snap.overlay === "win" || snap.overlay === "allclear")) {
        g.presentSettledWin(pending.score, pending.stars, pending.lastMoveWin);
      }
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
    g.reset(modeRef.current, modeRef.current === "level" ? g.level : 1);
    persist((d) => {
      d.boards[g.mode] = g.snapshot();
      if (g.mode === "level") d.pendingClear = null;
    });
    setConfirmRestart(false);
  };

  const restart = (): void => {
    const g = gameRef.current;
    if (!g) return;
    if (g.isRoundActive() && (g.movesUsed() > 0 || g.phase === "busy")) {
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
    setMapRun(null);
    setShowMap(false);
    setTutorial(TUTORIALS[level] && !saveRef.current.tutorialSeen[String(level)] ? level : null);
    persist();
  };

  const nextLevel = (): void => {
    const g = gameRef.current;
    if (!g) return;
    const nxt = Math.min(MAX_LEVEL, g.level + 1);
    startLevel(nxt);
  };

  const hint = (): void => {
    dismissTutorial();
    gameRef.current?.showHint();
  };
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
    dismissTutorial();
    if (id !== "hammer" && id !== "wand") g.cancelAim();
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
    g.cancelAim();
    dismissTutorial();
    g.castCompanionSkill(s);
  };

  const [dailyNotice, setDailyNotice] = useState("");
  const refreshDaily = () => {
    const fresh = ensureDaily(dailyRef.current);
    if (fresh === dailyRef.current) return false;
    applyDaily(fresh);
    setDailyNotice("新一天的任务已更新");
    return true;
  };
  useEffect(() => {
    const refresh = () => { if (!document.hidden) refreshDaily(); };
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const collectDaily = (action: "all" | "quest" | "bonus", id?: string): void => {
    if (refreshDaily()) return;
    const current = dailyRef.current;
    const before = houseRef.current;
    let next = before;
    const quests = current.quests.map((q) => {
      if (action === "bonus" || (action === "quest" && q.id !== id) || q.claimed || q.progress < q.target) return q;
      next = { ...next, fish: next.fish + DAILY_PAY.quest.fish, coins: next.coins + DAILY_PAY.quest.coins };
      const drop = pickShardDrop(2, true);
      if (drop) next = addShard(next, drop, 1);
      return { ...q, claimed: true };
    });
    const bonus = action !== "quest" && !current.outfitClaimed && quests.every((q) => q.progress >= q.target);
    if (bonus) {
      next = {
        ...next,
        dailyOutfits: Array.from(new Set([...next.dailyOutfits, current.outfitId])),
        fish: next.fish + DAILY_PAY.bonus.fish,
        coins: next.coins + DAILY_PAY.bonus.coins,
      };
    }
    if (next === before) return;
    // Save the claim flags and inventory together so a reload cannot split them.
    const claimed = { ...current, quests, outfitClaimed: current.outfitClaimed || bonus };
    dailyRef.current = claimed;
    setDaily(claimed);
    applyHouse(next);
    const receipt = ["金币 +" + (next.coins - before.coins), "小鱼干 +" + (next.fish - before.fish)];
    for (const pet of RARE_PETS) {
      const count = next.shards[pet.id] - before.shards[pet.id];
      if (count > 0) receipt.push(pet.name + "碎片 +" + count);
    }
    setDailyNotice(receipt.join(" · "));
    sfxRef.current?.play("unlock");
  };

  const wearDailyOutfit = (): void => {
    if (refreshDaily()) return;
    const current = houseRef.current;
    const outfit = dailyRef.current.outfitId;
    if (!current.dailyOutfits.includes(outfit)) return;
    const pets = current.pets.map((p, i) => i === current.companionPet ? { ...p, worn: outfit } : p);
    applyHouse({ ...current, pets });
    setDailyNotice("已给" + PALETTES[current.companionPet].name + "穿上今日装扮");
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
    if (hud.overlay === "none" && hud.phase === "idle") setWonLevel(0);
  }, [hud.overlay, hud.phase]);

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
  const skill = companionSkill(house.companionPet, companion.level);
  const passDone = hud.score >= hud.goalScore;
  const collectGoals = hud.goals;
  const remainingCount = collectGoals.filter((g) => g.left > 0).length;
  const goalsAllDone = remainingCount === 0 && passDone;
  const starsPreview = mode === "level" && !goalsAllDone;
  const urgentGoals = mode === "level" && hud.moves <= 5 && !goalsAllDone;
  const claimableDaily = dailyClaimCount(daily);
  const dailyReady = dailyToast && claimableDaily > 0 && hud.phase !== "busy";
  const savedLevel = saveRef.current.boards.level;
  const levelInProgress = mode === "level"
    ? hud.overlay === "none" && !hud.bonus
    : savedLevel?.overlay === "none";
  const hasLevelProgress = mode === "level"
    ? hud.score > 0 || hud.phase === "busy" || !!gameRef.current?.movesUsed()
    : !!savedLevel && (savedLevel.score > 0 || savedLevel.phase === "busy");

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
    padding: "1px 3px",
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
    fontSize: 19,
    fontWeight: 800,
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
        <div className="game-logo" aria-label="萌宠消消乐">
          <BoardPet t={0} size={42} />
          {"萌宠消消乐".split("").map((ch,i) => <span key={i}>{ch}</span>)}
        </div>
        <div className="top-actions">
          <div className="wallet-mini">
            <WalletAmount fish={house.fish} coins={house.coins} />
          </div>
          <div className="sound-wrap">
            <button type="button" className="icon-btn sound-btn" aria-pressed={!muted} onClick={toggleMute} data-testid="sound-toggle" aria-label="开关音效">
              <SoundIcon muted={muted} />
            </button>
          </div>
        </div>
      </div>

      <div className="mode-row">
        <div className="seg" data-testid="mode-switch">
          <button type="button" aria-pressed={mode === "level"} style={seg(mode === "level")} onClick={() => changeMode("level")}>
            关卡模式
          </button>
          <button type="button" aria-pressed={mode === "relax"} style={seg(mode === "relax")} onClick={() => changeMode("relax")}>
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
            <div key={hud.score} className={hud.streak ? "score-pop" : ""} style={value} data-testid="score-value">
              {hud.score}
            </div>
          </div>
        </div>

        {mode === "level" ? (
          <div ref={goalsRef} className="goal-layers" data-testid="goal-layers">
            <div className={"goal-row" + (collectGoals.length >= 4 ? " many-goals" : "")}>
              {collectGoals.length >= 4 && <span className="remaining-label">还差</span>}
              {collectGoals.map((g, i) => {
                const done = g.left <= 0;
                const cur = Math.max(0, g.total - g.left);
                return (
                  <span
                    key={g.kind + g.t + i}
                    className={"goal-slot" + (done ? " done" : "") + (goalPulse === i ? " pulse" : "") + (!done && urgentGoals ? " urgent" : "")}
                    data-goal-index={i}
                    data-testid={"goal-" + i}
                    title={done ? "已完成" : goalLabel(g.kind, g.t, g.left)}
                    data-urgent={!done && urgentGoals ? "1" : "0"}
                  >
                    {g.kind === "animal" ? (
                      <BoardPet t={g.t} size={22} accessory={house.pets[g.t]?.worn ?? "none"} level={house.pets[g.t]?.level ?? 1} />
                    ) : (
                      <ObstacleIcon kind={g.kind} size={20} />
                    )}
                    <span className="goal-num">{cur + "/" + g.total}{done ? " ✓" : ""}</span>
                    {collectGoals.length >= 4 && <span className="remaining-num">{done ? "✓" : g.left}</span>}
                  </span>
                );
              })}
            </div>
            <div className="score-layers">
              <span className={"pass-score" + (passDone ? " done" : "") + (!passDone && urgentGoals ? " urgent" : "")} data-testid="pass-score">
                {passDone ? (remainingCount ? "分数达标 · 还差 " + remainingCount + " 项" : "目标全部完成 ✓") : "🎯 分数目标 " + hud.score + "/" + hud.goalScore}
              </span>
              <span className="star-challenge" data-testid="star-challenge">
                {hud.score >= hud.star3 ? "已达三星分数" : "距三星 " + (hud.star3 - hud.score) + " 分"}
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
        <div className="board-frame" data-testid="board-frame">
          <canvas
            ref={canvasRef}
            data-testid="board"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => { if (gameRef.current) gameRef.current.pointer = null; }}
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
            {f.kind === "animal" ? <BoardPet t={f.t} size={23} accessory={house.pets[f.t]?.worn} /> : <ObstacleIcon kind={f.kind} size={24} />}
          </span>
        ))}
        {hud.celebrate && <div className="celebrate-layer" data-testid="celebrate-layer" aria-hidden />}
        {(hud.overlay === "win" || hud.overlay === "allclear") && (
          <Victory key={hud.level} hud={hud} house={house} reward={lastReward}
            firstClear={!!saveRef.current.pendingClear?.firstClear}
            sound={wonLevel === hud.level ? sfxRef.current : null}
            covered={showMap || showHouse || showDaily}
            onMap={() => setShowMap(true)} onNext={nextLevel} />
        )}
        {hud.overlay === "lose" && (
          <div className="overlay" data-result="lose">
            <div className="overlay-card" data-testid="lose-modal">
                <div className="lose-companion" data-testid="lose-companion">
                  <BoardPet t={house.companionPet} size={44} accessory={companion.worn} level={companion.level} mood="cute" />
                  <div>
                    <div className="overlay-title">{loseGoals.length === 1 ? "还差最后一项目标" : "第 " + hud.level + " 关 · 步数用完了"}</div>
                    <div className="muted">{COMPANION_LOSE[house.companionPet % COMPANION_LOSE.length]}</div>
                  </div>
                </div>
                <div className={"lose-list" + (loseGoals.length > 2 ? " compact" : "")} data-testid="lose-details">
                  {loseGoals.length === 0 && <div>步数用完了，再试一次吧</div>}
                  {loseGoals.map((g) => (
                    <div key={g.kind + g.t} className="lose-item">
                      {g.kind === "animal" ? <BoardPet t={g.t} size={24} /> : g.kind === "score" ? <span>⭐</span> : <ObstacleIcon kind={g.kind} size={22} />}
                      <span>{loseGoals.length > 2 ? goalLabel(g.kind, g.t, g.left).replace("还差 ", "") : goalLabel(g.kind, g.t, g.left)}</span>
                    </div>
                  ))}
                  <div className="retry-note">
                    {loseGoals.some((g) => g.kind === "ice") ? (house.items.hammer > 0 ? "小锤子能一次敲碎双层冰，不扣步数。" : "优先消除冰格，卡住时从冰格下方消除。") :
                      loseGoals.some((g) => g.kind === "chain") ? "让被锁住的萌宠参与三连就能开锁。" :
                      loseGoals.some((g) => g.kind === "honey" || g.kind === "bubble") ? "消除障碍旁边的萌宠，一步能清掉好几格。" :
                      loseGoals.some((g) => g.kind === "animal") ? "点「提示」可查看这一手能收集哪些萌宠。" : "优先合成条纹和爱心炸弹，组合消除得分更高。"}
                  </div>
                </div>
              <div className="result-actions">
                <button type="button" style={btn(false)} onClick={() => setShowMap(true)}>地图</button>
                <button type="button" style={btn(true)} onClick={restart}>再玩一次</button>
              </div>
            </div>
          </div>
        )}
      </div>
      </div>

      <CompanionDock
        key={mode + "-" + hud.level + "-" + house.companionPet}
        hud={hud} house={house} onSkill={castSkill}
        onPet={() => sfxRef.current?.cry(house.companionPet)}
      >
        {tutorial && TUTORIALS[tutorial] && hud.phase === "idle" && (
          <div className="tutorial-tip" data-testid="tutorial-tip">
            <div>
              <b>{TUTORIALS[tutorial].title}</b>
              <span>{tutorial === 5 && !hud.hintNote ? "在蓝色冰格上消除萌宠就能破冰。" : TUTORIALS[tutorial].text}</span>
            </div>
            <button type="button" onClick={dismissTutorial}>知道啦</button>
          </div>
        )}
        {hud.bonus && (
          <button type="button" className="skip-bonus" data-testid="skip-bonus" onClick={() => gameRef.current?.skipBonusNow()}>
            快速结算
          </button>
        )}
        {toast && !tutorial && hud.phase === "idle" && !hud.notice && !hud.hintNote && hud.aimMode === "none" && (
          <div className="daily-toast" role="status" data-testid="item-toast">{toast}</div>
        )}
      </CompanionDock>

      <div className="item-bar" data-testid="item-bar">
        {(["hammer", "shuffle", "wand", "gift"] as ItemId[]).map((id) => (
          <button
            key={id}
            type="button"
            className={"item-btn" + (hud.aimMode === id ? " aiming" : "")}
            onClick={() => useItem(id)}
            data-testid={"item-" + id}
          >
            <ItemIcon item={id} />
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
        <button type="button" className="mini-btn" data-testid="open-help" aria-haspopup="dialog" onClick={() => { gameRef.current?.cancelAim(); helpRef.current?.showModal(); }}>
          玩法
        </button>
      </div>

      <div className="game-nav" data-testid="game-nav">
        <button type="button" className="nav-btn on" data-testid="nav-board">
          <BoardNavIcon />
          棋盘
        </button>
        <button type="button" className="nav-btn" onClick={() => { gameRef.current?.cancelAim(); setShowMap(true); }} data-testid="open-map">
          <MapNavIcon />
          冒险
        </button>
        <button type="button" className="nav-btn" onClick={() => { gameRef.current?.cancelAim(); setShowHouse(true); }} data-testid="open-house">
          <HouseNavIcon />
          小屋
        </button>
        <button type="button" className={"nav-btn" + (dailyReady ? " can-claim" : "")} onClick={() => { gameRef.current?.cancelAim(); setDailyToast(""); setDailyNotice(""); refreshDaily(); setShowDaily(true); }} data-testid="open-daily">
          <DailyNavIcon />
          {dailyReady ? <span role="status" aria-label={dailyToast + "，可领奖"} title={dailyToast} data-testid="daily-toast">每日领奖</span> : "每日"}
          {claimableDaily > 0 && (
            <span className="nav-badge" data-testid="daily-badge">
              {claimableDaily}
            </span>
          )}
        </button>
      </div>

      <dialog ref={helpRef} className="help-box" data-testid="game-help" aria-labelledby="help-title" onClose={() => setPractice(false)}
        onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="help-content">
          <header>
            <h2 id="help-title">{practice ? "组合试玩" : "怎么玩"}</h2>
            <button type="button" aria-label="关闭玩法" onClick={() => helpRef.current?.close()}>×</button>
          </header>
          {practice && sfxRef.current ? <FusionPractice sound={sfxRef.current} /> : <div className="help-rules">
            <p>滑动或依次点两只相邻萌宠交换位置。横竖连成三个相同的，就能消除。</p>
            <dl>
              <dt>四连</dt><dd>条纹萌宠扫清一行或一列</dd>
              <dt>L / T 形</dt><dd>爱心炸弹炸开周围 3×3 格</dd>
              <dt>五连</dt><dd>彩虹星星与萌宠交换，清除同类</dd>
              <dt>组合技</dt><dd>交换两只特殊萌宠，一起发动技能</dd>
            </dl>
            {mode === "level" && <p className="help-goal"><b>{chapter.name} · 第 {hud.level} 关</b>
              在步数用完前完成收集和分数目标。{hud.level < 5 ? "找不到下一步时，点「提示」看看金框。" : hud.level <= 20 ? "在冰格消除才能破冰。标有 2 的厚冰要消除两次，小锤子可以直接敲碎。" : chapter.preview}
            </p>}
            <div className="skill-note">
              <BoardPet t={house.companionPet} size={42} />
              <span><b>{skill.name}</b>消除萌宠蓄能，满格后点爪印。{skill.description}。</span>
            </div>
          </div>}
          {!practice && soundHint && (
            <div className="sound-hint-bar" data-testid="sound-hint">
              <span>萌宠音效</span>
              <button type="button" onClick={previewSound}>试听</button>
              <button type="button" className="ghost" onClick={dismissSoundHint}>稍后</button>
            </div>
          )}
          <footer>
            <button type="button" className="practice-toggle" data-testid="practice-toggle"
              onClick={() => { setPractice(!practice); helpRef.current?.scrollTo(0, 0); }}>
              {practice ? "返回玩法" : "组合试玩"}
            </button>
            <button type="button" className="primary-btn" onClick={() => helpRef.current?.close()}>继续游戏</button>
          </footer>
        </div>
      </dialog>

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
          onRoomSound={(action, t) => {
            sfxRef.current?.room(action, t);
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
          currentLevel={mode === "level" ? hud.level : saveRef.current.currentLevel}
          inProgress={levelInProgress}
          confirmSwitch={hasLevelProgress}
          maxUnlocked={saveRef.current.maxUnlocked}
          records={records}
          house={house}
          onClose={() => setShowMap(false)}
          onResume={() => { setShowMap(false); changeMode("level"); }}
          onPick={startLevel}
          onClaimChest={claimChest}
          runFrom={mapRun?.from}
          runTo={mapRun?.to}
          onRunDone={endMapRun}
        />
      )}
      {showDaily && (
        <DailyQuestModal
          daily={daily}
          house={house}
          onClose={() => setShowDaily(false)}
          notice={dailyNotice}
          onClaimQuest={(id) => collectDaily("quest", id)}
          onClaimOutfit={() => collectDaily("bonus")}
          onClaimAll={() => collectDaily("all")}
          onWearOutfit={wearDailyOutfit}
        />
      )}
    </div>
  );
}
