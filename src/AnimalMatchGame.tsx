import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { ChapterMapModal } from "./components/ChapterMapModal";
import { AnimalAvatar, ObstacleIcon } from "./components/AnimalAvatar";
import { DailyQuestModal } from "./components/DailyQuestModal";
import { CoinIcon, FishIcon, WalletAmount } from "./components/Icons";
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
  ensureDaily,
  evaluateRareUnlocks,
  pickShardDrop,
  starDeltaRewards,
  totalStars,
} from "./game/petHouseData";
import { loadSave, makeRunId, writeSave } from "./game/storage";
import type { CollectFly, DailyState, Goal, Hud, Mode, PendingClear, PetHouseState, SaveData } from "./game/types";
import { CELL, LOGICAL, MAX_LEVEL, PALETTES, localDateKey } from "./game/types";
import { useGrokTheme } from "./theme";

function goalLabel(kind: Goal["kind"], t: number, left: number): string {
  if (kind === "animal") return "还差 " + left + " 只" + PALETTES[t].name;
  if (kind === "ice") return "还差 " + left + " 块冰块";
  if (kind === "honey") return "还差 " + left + " 块蜂蜜";
  if (kind === "bubble") return "还差 " + left + " 个气泡";
  if (kind === "chain") return "还差 " + left + " 条锁链";
  return "还差 " + left + " 分";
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
  });
  const hudRef = useRef(hud);
  hudRef.current = hud;

  const persist = (mutator?: (d: SaveData) => void): void => {
    const d = saveRef.current;
    const g = gameRef.current;
    if (g) {
      d.boards[g.mode] = g.snapshot();
      d.currentMode = g.mode;
      if (g.mode === "level") d.currentLevel = g.level;
      if (g.mode === "relax") d.relaxBest = Math.max(d.relaxBest, g.best, g.score);
    }
    d.petHouse = houseRef.current;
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
    const delta = starDeltaRewards(paidStars, Math.max(paidStars, safeStars), firstClear);
    let nextHouse = houseRef.current;
    if (delta.fish || delta.coins) {
      nextHouse = {
        ...nextHouse,
        fish: nextHouse.fish + delta.fish,
        coins: nextHouse.coins + delta.coins,
      };
    }
    if (!sameRun) {
      const drop = pickShardDrop(safeStars, false);
      if (drop) nextHouse = addShard(nextHouse, drop, 1);
      applyDaily(bumpDaily(ensureDaily(dailyRef.current), "clearLevel", 1));
    }
    nextHouse = {
      ...nextHouse,
      rarePets: evaluateRareUnlocks(nextHouse, totalStars(saveRef.current.levels)),
    };
    houseRef.current = nextHouse;
    setHouse(nextHouse);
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
        let next = ensureDaily(dailyRef.current, localDateKey());
        if (info.animals > 0) next = bumpDaily(next, "clearAnimals", info.animals);
        if (info.specials > 0) next = bumpDaily(next, "makeSpecial", info.specials);
        dailyRef.current = next;
        setDaily(next);
        schedulePersist();
        if (info.combo >= 2) {
          const lines = COMPANION_CHEERS[info.combo >= 8 ? 8 : info.combo >= 5 ? 5 : info.combo >= 3 ? 3 : 2];
          setCompanionLine(lines[Math.floor(Math.random() * lines.length)]);
          sfx.play("cheer");
          window.setTimeout(() => setCompanionLine(""), 1400);
        }
      },
      onWinReady: (info) => settleClear(info.level, info.score, info.stars, info.lastMoveWin),
      onBonusProgress: (info) => settleClear(info.level, info.score, info.stars, gameRef.current?.lastMoveWin ?? false),
      onSettled: () => schedulePersist(),
      getWorn: (t) => houseRef.current.pets[t]?.worn ?? "none",
      getPetLevel: (t) => houseRef.current.pets[t]?.level ?? 1,
    });
    game.best = saved.relaxBest;
    const startMode = saved.currentMode;
    const startLevel = saved.currentLevel;
    const pending = saved.pendingClear;
    const snap = saved.boards[startMode];
    if (pending && startMode === "level" && pending.level === startLevel) {
      game.reset("level", pending.level);
      game.presentSettledWin(pending.score, pending.stars, pending.lastMoveWin);
      game.best = saved.relaxBest;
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
        g.score = Math.max(g.score, g.goalScore);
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
        g.combo = n;
        g.syncHud(true);
        const lines = n >= 8 ? ["无敌萌神！我要欢呼！"] : n >= 5 ? ["超厉害！我跳起来啦！"] : ["哇塞！太厉害啦～"];
        setCompanionLine(lines[0]);
      },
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

  const restart = (): void => {
    const g = gameRef.current;
    if (!g) return;
    persist((d) => {
      d.pendingClear = null;
    });
    g.reset(modeRef.current, modeRef.current === "level" ? g.level : 1);
    persist((d) => {
      d.boards[g.mode] = g.snapshot();
      d.pendingClear = null;
    });
  };

  const startLevel = (level: number): void => {
    const g = gameRef.current;
    if (!g) return;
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
  };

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

  const wrap: CSSProperties = {
    width: "100%",
    maxWidth: 540,
    margin: "0 auto",
    padding:
      "max(4px, env(safe-area-inset-top)) max(4px, env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom)) max(4px, env(safe-area-inset-left))",
    boxSizing: "border-box",
    color: theme.text.primary,
    background: "transparent",
    fontFamily: theme.font.family,
    display: "flex",
    flexDirection: "column",
    gap: 4,
    userSelect: "none",
    WebkitUserSelect: "none",
    minHeight: "100dvh",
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
    height: 52,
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
    <div style={wrap} className="page-shell">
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
        <div className="sound-hint-bar" data-testid="sound-hint">
          <span>开声更萌哦</span>
          <button type="button" onClick={previewSound}>
            试听
          </button>
          <button type="button" className="ghost" onClick={dismissSoundHint}>
            稍后
          </button>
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
            <div style={value}>{hud.score}</div>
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
                    className={"goal-slot" + (done ? " done" : "") + (goalPulse === i ? " pulse" : "")}
                    data-goal-index={i}
                  >
                    {g.kind === "animal" ? (
                      <AnimalAvatar t={g.t} size={20} accessory={house.pets[g.t]?.worn ?? "none"} level={house.pets[g.t]?.level ?? 1} />
                    ) : (
                      <ObstacleIcon kind={g.kind} size={20} />
                    )}
                    <span className="goal-num">{done ? cur + "/" + g.total + " ✅" : cur + "/" + g.total}</span>
                  </span>
                );
              })}
            </div>
            <div className="score-layers">
              <span className={"pass-score" + (passDone ? " done" : "")} data-testid="pass-score">
                🎯 通关 {hud.score}/{hud.goalScore}
                {passDone ? " ✅" : ""}
              </span>
              <span className="star-challenge" data-testid="star-challenge">
                ⭐⭐⭐ {hud.score}/{hud.star3}
              </span>
              <span className="star-marks">
                <span className={starsNow >= 1 ? "lit" : ""}>★</span>
                <span className={starsNow >= 2 ? "lit" : ""}>★</span>
                <span className={starsNow >= 3 ? "lit" : ""}>★</span>
              </span>
            </div>
          </div>
        ) : (
          <div className="goal-layers relax-best">最高分 {hud.best}</div>
        )}
      </div>

      <div ref={boardWrapRef} className="board-wrap" data-testid="board-wrap">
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
        <canvas
          ref={canvasRef}
          data-testid="board"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          style={{ width: "100%", aspectRatio: "1 / 1", display: "block", touchAction: "none", borderRadius: 22, border: "1px solid " + pillBorder }}
        />
        <div className={"companion-dock" + (hud.combo >= 2 ? " cheer" : "")} data-testid="companion-dock">
          <AnimalAvatar t={house.companionPet} size={42} accessory={companion.worn} level={companion.level} mood={hud.combo >= 2 ? "cute" : "idle"} />
          {companionLine && <div className="companion-bubble">{companionLine}</div>}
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
        {hud.combo >= 2 && <div className="combo-badge">连击 x{hud.combo}</div>}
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
                <div style={{ fontSize: 36, lineHeight: "40px" }}>🎉</div>
              )}
              <div className="overlay-title">{hud.overlay === "win" ? "过关啦！" : hud.overlay === "lose" ? "差一点点～" : "全部通关！"}</div>
              {hud.overlay !== "lose" && (
                <div className="overlay-stars">
                  {[1, 2, 3].map((i) => (
                    <span key={i} className={i <= hud.stars ? "lit" : ""}>
                      ★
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
                <div className="wallet-amount" style={{ justifyContent: "center", marginTop: 6 }}>
                  <FishIcon size={16} />
                  <CoinIcon size={16} />
                  <span>奖励已入账</span>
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

      <div className="bottom-actions">
        <button type="button" style={btn(false)} onClick={restart}>
          重开
        </button>
        <button type="button" style={btn(false)} onClick={hint}>
          提示
        </button>
        <button type="button" style={btn(false)} onClick={() => setShowHouse(true)} data-testid="open-house">
          小屋
        </button>
        <button type="button" style={btn(false)} onClick={() => setShowMap(true)} data-testid="open-map">
          地图
        </button>
        <button type="button" style={btn(false)} onClick={() => setShowDaily(true)} data-testid="open-daily">
          每日
        </button>
        <button type="button" style={btn(false)} onClick={() => setShowHelp((v) => !v)}>
          玩法
        </button>
      </div>

      {showHelp ? (
        <div className="help-box">
          <div>· 滑动或点选相邻的两只小动物交换，三个相同即可消除。</div>
          <div>· 四个连成一线 → 条纹小动物；L / T 形 → 爱心炸弹；五连 → 彩虹星星。</div>
          <div>· 两只特殊小动物互换 → 小动物大合作！</div>
          <div>· {chapter.name}：{chapter.preview}</div>
        </div>
      ) : (
        <div className="hint-line">滑动交换萌宠 · 小屋装扮会同步到棋盘</div>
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
          onClose={() => setShowMap(false)}
          onPick={(lv) => startLevel(lv)}
        />
      )}
      {showDaily && (
        <DailyQuestModal daily={daily} house={house} onClose={() => setShowDaily(false)} onClaimQuest={claimQuest} onClaimOutfit={claimOutfit} />
      )}
    </div>
  );
}
