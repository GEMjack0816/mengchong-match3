import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { ChapterMapModal } from "./components/ChapterMapModal";
import { AnimalAvatar, ObstacleIcon } from "./components/AnimalAvatar";
import { PetHouseModal } from "./components/PetHouseModal";
import { Sfx } from "./game/audio";
import { TUTORIALS, chapterOf } from "./game/chapters";
import { Game } from "./game/engine";
import { applyPetXp, evaluateRareUnlocks, totalStars, winRewards } from "./game/petHouseData";
import { loadSave, recordLevelResult, writeSave } from "./game/storage";
import type { CollectFly, Goal, Hud, Mode, PetHouseState, SaveData } from "./game/types";
import { CELL, LOGICAL, MAX_LEVEL, PALETTES } from "./game/types";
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
  const [soundHint, setSoundHint] = useState(!initial.soundHintSeen);
  const [tutorial, setTutorial] = useState<number | null>(null);
  const [house, setHouse] = useState<PetHouseState>(initial.petHouse);
  const houseRef = useRef(house);
  houseRef.current = house;
  const [saveTick, setSaveTick] = useState(0);
  const [flies, setFlies] = useState<(CollectFly & { toX: number; toY: number })[]>([]);
  const [goalPulse, setGoalPulse] = useState<number>(-1);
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

  useEffect(() => {
    const saved = loadSave();
    saveRef.current = saved;
    const sfx = new Sfx();
    sfx.muted = saved.muted;
    sfxRef.current = sfx;
    const game = new Game({
      onHud: (h) => setHud(h),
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
      onSettled: () => schedulePersist(),
      getWorn: (t) => houseRef.current.pets[t]?.worn ?? "none",
    });
    game.best = saved.relaxBest;
    const startMode = saved.currentMode;
    const startLevel = saved.currentLevel;
    const snap = saved.boards[startMode];
    if (snap && snap.mode === startMode && (startMode === "relax" || snap.level === startLevel)) {
      game.restore(snap);
      game.best = saved.relaxBest;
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
    g.reset(modeRef.current, modeRef.current === "level" ? g.level : 1);
    persist((d) => {
      d.boards[g.mode] = g.snapshot();
    });
  };

  const startLevel = (level: number): void => {
    const g = gameRef.current;
    if (!g) return;
    persist((d) => {
      d.boards.level = null;
      d.currentLevel = level;
      d.currentMode = "level";
    });
    modeRef.current = "level";
    setMode("level");
    g.reset("level", level);
    setShowMap(false);
    if (TUTORIALS[level] && !saveRef.current.tutorialSeen[String(level)]) setTutorial(level);
    persist();
  };

  const grantWinRewards = (): void => {
    const g = gameRef.current;
    if (!g || g.mode !== "level") return;
    const key = g.level + ":" + g.score;
    if (grantedRef.current === key) return;
    grantedRef.current = key;
    const stars = g.currentStars();
    const levelKey = String(g.level);
    const prev = saveRef.current.levels[levelKey];
    const first = !prev?.cleared;
    const improved = stars > (prev?.stars ?? 0);
    recordLevelResult(g.level, g.score, stars);
    saveRef.current = loadSave();
    if (!first && !improved) {
      persist();
      return;
    }
    const reward = first ? winRewards(stars, true) : { fish: Math.max(1, stars), coins: stars * 4 };
    const nextHouse = {
      ...houseRef.current,
      fish: houseRef.current.fish + reward.fish,
      coins: houseRef.current.coins + reward.coins,
    };
    nextHouse.rarePets = evaluateRareUnlocks(nextHouse, totalStars(saveRef.current.levels));
    applyHouse(nextHouse);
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

  const grantedRef = useRef("");
  useEffect(() => {
    const g = gameRef.current;
    if (!g) return;
    if (hud.overlay === "win" || hud.overlay === "allclear") {
      grantWinRewards();
    }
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
  const pillBg = dark ? "rgba(255,182,206,0.16)" : "#FFF0F5";
  const pillBorder = dark ? "rgba(255,182,206,0.35)" : "#F8C9D9";
  const accent = dark ? "#FFB0C8" : "#D94F82";
  const records = saveRef.current.levels;
  const starsNow = hud.score >= hud.star3 ? 3 : hud.score >= hud.star2 ? 2 : hud.score >= hud.goalScore ? 1 : 0;
  const loseGoals = gameRef.current?.remainingGoals() ?? [];

  const wrap: CSSProperties = {
    width: "100%",
    maxWidth: 440,
    margin: "0 auto",
    padding:
      "max(6px, env(safe-area-inset-top)) max(6px, env(safe-area-inset-right)) calc(24px + env(safe-area-inset-bottom)) max(6px, env(safe-area-inset-left))",
    boxSizing: "border-box",
    color: theme.text.primary,
    background: "transparent",
    fontFamily: theme.font.family,
    display: "flex",
    flexDirection: "column",
    gap: 6,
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
    height: 58,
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
    background: primary ? (dark ? "#E77CA0" : "#FF8FB1") : pillBg,
    color: primary ? "#FFFFFF" : theme.text.primary,
    borderRadius: 999,
    padding: "8px 4px",
    fontSize: 13,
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
    background: active ? (dark ? "#E77CA0" : "#FF8FB1") : "transparent",
    color: active ? "#FFFFFF" : theme.text.secondary,
  });

  void saveTick;

  return (
    <div style={wrap} className="page-shell">
      <div className="top-row">
        <div style={{ fontSize: 17, fontWeight: 800, color: accent, whiteSpace: "nowrap" }}>🐾 萌宠消消乐</div>
        <div className="top-actions">
          <button type="button" className="icon-btn" onClick={() => setShowMap(true)} data-testid="open-map" aria-label="关卡地图">
            🗺️
          </button>
          <button type="button" className="icon-btn" onClick={() => setShowHouse(true)} data-testid="open-house" aria-label="萌宠小屋">
            🏠
          </button>
          <div className="sound-wrap">
            <button type="button" className="icon-btn sound-btn" onClick={toggleMute} data-testid="sound-toggle" aria-label="开关音效">
              {muted ? "🔇" : "🔊"}
            </button>
            {soundHint && (
              <div className="sound-float" data-testid="sound-hint">
                <span>开声更萌哦</span>
                <button type="button" onClick={previewSound}>
                  试听
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mode-row">
        <div className="seg">
          <button type="button" style={seg(mode === "level")} onClick={() => changeMode("level")}>
            关卡模式
          </button>
          <button type="button" style={seg(mode === "relax")} onClick={() => changeMode("relax")}>
            休闲模式
          </button>
        </div>
        <div className="wallet-mini" style={{ visibility: soundHint ? "hidden" : "visible" }}>
          🐟{house.fish} 🪙{house.coins}
        </div>
      </div>

      <div className="hud-row" data-testid="hud">
        <div style={pill}>
          <div style={label}>{mode === "level" ? "关卡" : "模式"}</div>
          <div style={value}>{mode === "level" ? hud.level : "∞"}</div>
        </div>
        <div style={{ ...pill, flex: 2.4, height: 58 }}>
          <div style={label}>{mode === "level" ? chapter.icon + " 目标" : "最高分"}</div>
          {mode === "level" ? (
            <div className="goal-row">
              {hud.goals.map((g, i) => {
                const done = g.left <= 0;
                return (
                  <span key={g.kind + g.t + i} className={"goal-slot" + (done ? " done" : "") + (goalPulse === i ? " pulse" : "")} data-goal-index={i}>
                    {g.kind === "animal" ? <AnimalAvatar t={g.t} size={22} accessory={house.pets[g.t]?.worn ?? "none"} /> : <ObstacleIcon kind={g.kind} size={22} />}
                    <span className="goal-num">{done ? "✓" : g.left}</span>
                  </span>
                );
              })}
              <span className={"goal-score" + (hud.score >= hud.goalScore ? " done" : "")}>
                {hud.score >= hud.goalScore ? "分✓" : "分"}
              </span>
            </div>
          ) : (
            <div style={value}>{hud.best}</div>
          )}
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

      {mode === "level" && (
        <div className="star-bar" data-testid="star-bar">
          <div className="star-track">
            <div className="star-fill" style={{ width: Math.min(100, (hud.score / Math.max(1, hud.star3)) * 100) + "%" }} />
          </div>
          <div className="star-marks">
            <span className={starsNow >= 1 ? "lit" : ""}>★</span>
            <span className={starsNow >= 2 ? "lit" : ""}>★</span>
            <span className={starsNow >= 3 ? "lit" : ""}>★</span>
          </div>
          <span className="star-score">
            {hud.score}/{hud.star3}
          </span>
        </div>
      )}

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
        {hud.bonus && <div className="bonus-badge">剩余步数大奖励 · 点击跳过</div>}
        {hud.overlay !== "none" && (
          <div className="overlay">
            <div className="overlay-card" data-testid={hud.overlay === "lose" ? "lose-modal" : "win-modal"}>
              <div style={{ fontSize: 36, lineHeight: "40px" }}>{hud.overlay === "lose" ? "🥺" : "🎉"}</div>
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
        <button type="button" style={btn(false)} onClick={() => setShowHouse(true)}>
          小屋
        </button>
        <button type="button" style={btn(false)} onClick={() => setShowMap(true)}>
          地图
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
    </div>
  );
}
