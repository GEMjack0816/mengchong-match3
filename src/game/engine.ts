import { PARTY_MS, moveSocial, victoryPose } from "./boardSocial";
import { BoardEmotions, drawReaction, moveReaction } from "./boardEmotions";
import { drawHopAccents, HOP_MS, IdleMotion, selectHop } from "./plushMotion";
import { Sfx } from "./audio";
import { drawFusion, drawSkillMarks, FUSIONS, FUSION_MS, type Fusion } from "./feedback";
import { dressBurst, drawBurstParticle, drawTakeoff, popPose, releaseAt } from "./plushPop";
import { drawTile, drawTray } from "./boardArt";
import { chapterOf, getLevel, mulberry32 } from "./chapters";
import {
  MACARON_RAINBOW,
  drawAnimal,
  plushSize,
  drawBubbleOverlay,
  drawChainOverlay,
  drawHoneyOverlay,
  drawIceOverlay,
  drawPortalMark,
  drawPulseHalo,
  drawRainbowStar,
  drawRainbowStarburst,
  drawCandyArrow,
  drawHeartBadge,
  drawOrbitSparkles,
  drawStripeCandyBands,
  heartPath,
  rr,
  sparklePath,
  starPath,
} from "./draw";
import type {
  AccessoryId,
  AimMode,
  Banner,
  Beam,
  BoardSnapshot,
  ClearResult,
  ClearStreak,
  FloatText,
  Goal,
  Grid,
  Group,
  Hud,
  Mode,
  Overlay,
  Particle,
  Phase,
  Piece,
  PortalPair,
  RarePetId,
  Ring,
  SavedPiece,
  Sp,
  Tween,
} from "./types";
import {
  CELL,
  COMBO_WORDS,
  CUTE_FONT,
  LOGICAL,
  MACARON,
  MAX_LEVEL,
  N,
  PALETTES,
  POP_MS,
  SKILL_MAX,
  clamp,
  easeInOut,
  easeOutBack,
  easeOutBounce,
  easeOutCubic,
  emptyGrid,
  rand,
  starsForScore,
} from "./types";
import { companionSkill, skillChargeGain } from "./petHouseData";

type MatchSound = Pick<Sfx, "fx" | "play">;
const quietMatch: MatchSound = { fx() {}, play() {} };
const silentBonus = new Sfx();
silentBonus.muted = true;

export interface GameHooks {
  onHud: (h: Hud) => void;
  onCollect?: (info: { cell: number; kind: Goal["kind"]; t: number; goalIndex: number }) => void;
  onMatchXp?: (counts: number[]) => void;
  onSettled?: () => void;
  onWinReady?: (info: { level: number; score: number; stars: number; lastMoveWin: boolean }) => void;
  onBonusProgress?: (info: { level: number; score: number; stars: number }) => void;
  onMatchStats?: (info: { animals: number; specials: number; combo: number }) => void;
  onSkillCharge?: (charge: number) => void;
  onItemUsed?: (id: "hammer" | "wand") => void;
  getWorn?: (t: number) => AccessoryId;
  getPetLevel?: (t: number) => number;
  getCompanion?: () => { pet: number; level: number; rare: RarePetId | null };
}

const BONUS_POP_MS = 110;

export class Game {
  grid: Grid = [];
  pos = new Map<number, { x: number; y: number }>();
  nextId = 1;
  tweens: Tween[] = [];
  particles: Particle[] = [];
  floats: FloatText[] = [];
  beams: Beam[] = [];
  rings: Ring[] = [];
  banners: Banner[] = [];
  timers: { at: number; fn: () => void }[] = [];
  time = 0;
  phase: Phase = "idle";
  mode: Mode = "level";
  level = 1;
  score = 0;
  moves = 20;
  combo = 0;
  best = 0;
  goals: Goal[] = [];
  goalScore = 0;
  star2 = 2000;
  star3 = 2600;
  overlay: Overlay = "none";
  selected: number | null = null;
  lastAction = 0;
  hint: [number, number] | null = null;
  private hintNote = "";
  private pendingSwap: [number, number] | null = null;
  pointer: { x: number; y: number; cell: number; moved: boolean } | null = null;
  shake = 0;
  hudKey = "";
  hooks: GameHooks;
  ice: number[][] = emptyGrid(0);
  honey: boolean[][] = emptyGrid(false);
  bubbles: boolean[][] = emptyGrid(false);
  chains: boolean[][] = emptyGrid(false);
  portals: PortalPair[] = [];
  private idleMotion = new IdleMotion();
  private emotions = new BoardEmotions();
  private partyAt: number | null = null;
  private selectedAt = -Infinity;
  slowUntil = 0;
  lastMoveWin = false;
  bonusLeft = 0;
  private bonusRandom = mulberry32(0);
  skipBonus = false;
  confettiUntil = 0;
  winSettled = false;
  rainbowChargeUntil = 0;
  skillCharge = 0;
  aimMode: AimMode = "none";
  celebrateUntil = 0;
  reducedMotion = false;
  private fusion: Fusion | null = null;
  private skillMarks: { cells: number[]; t0: number } | null = null;
  private streak?: ClearStreak;
  private streakUntil = 0;

  private resetFeedback(): void {
    this.partyAt = null;
    this.emotions.wake(this.time);
    this.banners = [];
    this.fusion = null;
    this.skillMarks = null;
    this.streak = undefined;
    this.streakUntil = 0;
    this.celebrateUntil = 0;
    this.confettiUntil = 0;
    this.shake = 0;
  }

  constructor(hooks: GameHooks) {
    this.hooks = hooks;
  }

  after(ms: number, fn: () => void): void {
    this.timers.push({ at: this.time + ms, fn });
  }

  makePiece(t: number, sp: Sp = "none"): Piece {
    return { id: this.nextId++, t, sp, popAt: -1, appearAt: -1, sq: -1, chained: false };
  }

  reset(mode: Mode, level: number): void {
    this.idleMotion.reset(this.time);
    this.pendingSwap = null;
    this.pointer = null;
    this.mode = mode;
    this.level = Math.max(1, Math.min(MAX_LEVEL, level));
    this.score = 0;
    this.combo = 0;
    const def = getLevel(this.level);
    this.moves = mode === "level" ? def.moves : 0;
    this.goals =
      mode === "level"
        ? def.goals.map((g) => ({ kind: g.kind, t: g.t, n: g.n, total: g.n }))
        : [];
    if (mode === "level") {
      this.goals.push({ kind: "score", t: -1, n: def.score, total: def.score });
    }
    this.goalScore = mode === "level" ? def.score : 0;
    this.star2 = def.star2;
    this.star3 = def.star3;
    this.overlay = "none";
    this.phase = "idle";
    this.selected = null;
    this.hint = null;
    this.hintNote = "";
    this.tweens = [];
    this.timers = [];
    this.particles = [];
    this.floats = [];
    this.beams = [];
    this.rings = [];
    this.banners = [];
    this.pos.clear();
    this.lastMoveWin = false;
    this.bonusLeft = 0;
    this.skipBonus = false;
    this.winSettled = false;
    this.rainbowChargeUntil = 0;
    this.skillCharge = 0;
    this.aimMode = "none";
    this.resetFeedback();
    this.applyLevelObstacles(mode === "level" ? def : null);
    this.fillFresh(mode === "level" && this.level === 5);
    this.lastAction = this.time;
    if (mode === "level" && this.level === 1) this.hint = this.findGoalHint();
    this.syncHud(true);
    this.hooks.onSettled?.();
  }

  applyLevelObstacles(def: ReturnType<typeof getLevel> | null): void {
    this.ice = emptyGrid(0);
    this.honey = emptyGrid(false);
    this.bubbles = emptyGrid(false);
    this.chains = emptyGrid(false);
    this.portals = [];
    if (!def) return;
    for (const cell of def.ice) this.ice[cell.r][cell.c] = cell.hp;
    for (const cell of def.honey) this.honey[cell.r][cell.c] = true;
    for (const cell of def.bubbles) this.bubbles[cell.r][cell.c] = true;
    for (const cell of def.chains) this.chains[cell.r][cell.c] = true;
    this.portals = def.portals.map((p) => ({ enter: { ...p.enter }, exit: { ...p.exit } }));
  }

  snapshot(): BoardSnapshot {
    // Popping pieces have already granted XP, score and goal progress.
    const grid: (SavedPiece | null)[][] = this.grid.map((row) =>
      row.map((p) => (p && p.popAt < 0 ? { t: p.t, sp: p.sp, chained: p.chained } : null)),
    );
    return {
      mode: this.mode,
      level: this.level,
      score: this.score,
      moves: this.moves,
      goals: this.goals.map((g) => ({ ...g })),
      goalScore: this.goalScore,
      star2: this.star2,
      star3: this.star3,
      grid,
      ice: this.ice.map((r) => [...r]),
      honey: this.honey.map((r) => [...r]),
      bubbles: this.bubbles.map((r) => [...r]),
      chains: this.chains.map((r) => [...r]),
      portals: this.portals.map((p) => ({ enter: { ...p.enter }, exit: { ...p.exit } })),
      nextId: this.nextId,
      overlay: this.winSettled || this.overlay === "win" || this.overlay === "allclear"
        ? this.level >= MAX_LEVEL
          ? "allclear"
          : "win"
        : this.overlay,
      phase: this.winSettled ? "over" : this.phase,
      pendingSwap: this.pendingSwap ?? undefined,
      combo: this.phase === "busy" ? this.combo : undefined,
      streak: this.phase === "busy" ? this.streak : undefined,
      skillCharge: this.skillCharge,
    };
  }

  restore(snap: BoardSnapshot, sfx: Sfx): void {
    this.idleMotion.reset(this.time);
    this.pendingSwap = null;
    this.pointer = null;
    this.lastAction = this.time;
    this.mode = snap.mode;
    this.level = snap.level;
    this.score = snap.score;
    this.moves = snap.moves;
    this.goals = (snap.goals ?? []).map((g) => ({ ...g }));
    this.goalScore = snap.goalScore;
    this.star2 = snap.star2;
    this.star3 = snap.star3;
    this.overlay = snap.overlay === "win" || snap.overlay === "lose" || snap.overlay === "allclear" ? snap.overlay : "none";
    this.phase = this.overlay !== "none" ? "over" : "idle";
    this.ice = snap.ice.map((r) => [...r]);
    this.honey = snap.honey.map((r) => [...r]);
    this.bubbles = snap.bubbles.map((r) => [...r]);
    this.chains = snap.chains.map((r) => [...r]);
    this.portals = snap.portals.map((p) => ({ enter: { ...p.enter }, exit: { ...p.exit } }));
    this.nextId = Math.max(1, snap.nextId);
    this.grid = [];
    this.pos.clear();
    this.tweens = [];
    this.timers = [];
    this.particles = [];
    this.floats = [];
    this.beams = [];
    this.rings = [];
    this.banners = [];
    this.selected = null;
    this.hint = null;
    this.hintNote = "";
    this.combo = 0;
    this.bonusLeft = 0;
    this.lastMoveWin = false;
    this.winSettled = this.overlay === "win" || this.overlay === "allclear";
    this.rainbowChargeUntil = 0;
    this.skillCharge = Math.max(0, Math.min(SKILL_MAX, snap.skillCharge ?? 0));
    this.aimMode = "none";
    this.resetFeedback();
    if (this.winSettled) this.completeCollectGoals();
    for (let r = 0; r < N; r++) {
      const row: (Piece | null)[] = [];
      for (let c = 0; c < N; c++) {
        const s = snap.grid[r]?.[c] ?? null;
        if (!s) {
          row.push(null);
          continue;
        }
        const p = this.makePiece(s.t, s.sp);
        p.chained = !!s.chained || this.chains[r][c];
        row.push(p);
        this.pos.set(p.id, { x: c, y: r });
      }
      this.grid.push(row);
    }
    if (this.overlay !== "none") {
      this.syncHud(true);
      return;
    }
    const pair = snap.pendingSwap;
    if (snap.phase === "busy" && Array.isArray(pair) && pair.length === 2 &&
        pair.every((i) => Number.isInteger(i) && i >= 0 && i < N * N) &&
        this.adjacent(pair[0], pair[1]) && this.validSwap(pair[0], pair[1])) {
      this.trySwap(pair[0], pair[1], sfx);
      return;
    }
    const gaps = this.grid.some((row) => row.includes(null));
    if (snap.phase === "busy" || gaps || (this.mode === "level" && (this.moves === 0 || this.goalsDone()))) {
      this.phase = "busy";
      this.combo = Math.max(0, snap.combo ?? 0);
      if (snap.streak) {
        this.streak = { ...snap.streak };
        this.streakUntil = this.time + 1200;
      }
      const delay = gaps ? this.collapse(sfx) : 0;
      this.after(delay + 20, () => this.resolve(sfx, []));
      this.syncHud(true);
      return;
    }
    // Old saves could mark a scored match as idle. Never pay it twice.
    if (this.hasMatch() || !this.hasMove()) this.reshuffle(sfx);
    if (this.mode === "level" && this.level === 1 && this.movesUsed() === 0 && this.phase === "idle") {
      this.hint = this.findGoalHint();
    }
    if (this.mode === "level" && this.level === 5 && this.movesUsed() === 0 && this.phase === "idle") {
      this.hint = this.findGoalHint(true);
    }
    this.syncHud(true);
  }

  pickType(): number {
    const weights = [1, 1, 1, 1, 1, 1];
    if (this.mode === "level" && this.level <= 3) {
      for (const g of this.goals) {
        if (g.kind === "animal" && g.t >= 0 && g.t < 6) weights[g.t] *= 1.32;
      }
    }
    if (this.mode === "level" && this.moves <= 5) {
      for (const g of this.goals) {
        if (g.kind === "animal" && g.n > 0 && g.t >= 0 && g.t < 6) weights[g.t] *= 1.5;
      }
    }
    const sum = weights.reduce((a, b) => a + b, 0);
    let roll = Math.random() * sum;
    for (let i = 0; i < 6; i++) {
      roll -= weights[i];
      if (roll <= 0) return i;
    }
    return 5;
  }

  fillFresh(teachIce = false): void {
    for (let attempt = 0; attempt < 50; attempt++) {
      this.grid = [];
      this.pos.clear();
      for (let r = 0; r < N; r++) {
        const row: (Piece | null)[] = [];
        for (let c = 0; c < N; c++) {
          let t = this.pickType();
          let guard = 0;
          while (guard++ < 30 && this.wouldMatchAt(row, r, c, t)) t = this.pickType();
          const p = this.makePiece(t);
          p.chained = this.chains[r][c];
          row.push(p);
          this.pos.set(p.id, { x: c, y: r });
        }
        this.grid.push(row);
      }
      // Find an actual three-match on ice before showing the first ice lesson.
      if (teachIce) {
        this.hint = this.findGoalHint(true);
        if (this.hint) return;
        if (attempt < 49) continue;
      }
      if (this.hasMove()) return;
    }
  }

  wouldMatchAt(row: (Piece | null)[], r: number, c: number, t: number): boolean {
    if (c >= 2) {
      const a = row[c - 1];
      const b = row[c - 2];
      if (a && b && a.sp !== "rainbow" && b.sp !== "rainbow" && a.t === t && b.t === t) return true;
    }
    if (r >= 2) {
      const a = this.grid[r - 1][c];
      const b = this.grid[r - 2][c];
      if (a && b && a.sp !== "rainbow" && b.sp !== "rainbow" && a.t === t && b.t === t) return true;
    }
    return false;
  }

  banner(text: string, sub: string, color: string, life = 1400): void {
    this.banners.push({ text, sub, t0: this.time, life, color });
    this.syncHud();
  }

  currentStars(): number {
    return starsForScore(this.score, this.star2, this.star3, this.goalsDone() || this.winSettled);
  }

  completeCollectGoals(): void {
    for (const g of this.goals) {
      if (g.kind === "score") g.n = Math.min(0, g.total - this.score);
      else g.n = 0;
    }
  }

  presentSettledWin(score: number, stars: number, lastMoveWin: boolean): void {
    this.score = Math.max(this.score, score);
    this.winSettled = true;
    this.phase = "over";
    this.overlay = this.level >= MAX_LEVEL ? "allclear" : "win";
    this.lastMoveWin = lastMoveWin;
    this.bonusLeft = 0;
    this.moves = 0;
    this.completeCollectGoals();
    void stars;
    this.syncHud(true);
  }

  movesUsed(): number {
    if (this.mode === "relax") return this.moves;
    const start = getLevel(this.level).moves;
    return Math.max(0, start - this.moves);
  }

  isRoundActive(): boolean {
    return this.overlay === "none" && this.phase !== "over";
  }

  syncHud(force = false): void {
    const goals = this.goals
      .filter((g) => g.kind !== "score")
      .map((g) => ({ kind: g.kind, t: g.t, left: Math.max(0, g.n), total: g.total }));
    const stars = this.mode === "level" ? starsForScore(this.score, this.star2, this.star3, true) : 0;
    const banner = this.banners.at(-1);
    const notice = banner?.text ?? "";
    const hintNote = this.hint && this.aimMode === "none" ? this.hintNote : "";
    const key = [
      notice,
      hintNote,
      this.level,
      this.score,
      this.moves,
      this.combo,
      this.streak?.hits,
      this.streak?.points,
      goals.map((g) => g.kind + g.t + ":" + g.left).join(","),
      this.goalScore,
      this.best,
      this.overlay,
      this.mode,
      stars,
      this.phase,
      this.lastMoveWin ? 1 : 0,
      this.skillCharge,
      this.aimMode,
      this.phase,
      this.celebrateUntil > this.time ? 1 : 0,
    ].join("|");
    if (!force && key === this.hudKey) return;
    this.hudKey = key;
    this.hooks.onHud({
      level: this.level,
      score: this.score,
      moves: this.moves,
      combo: this.combo,
      streak: this.streak,
      goals,
      notice,
      hintNote,
      goalScore: this.goalScore,
      star2: this.star2,
      star3: this.star3,
      stars: this.overlay === "win" || this.overlay === "allclear" ? this.currentStars() : stars,
      best: this.best,
      overlay: this.overlay,
      mode: this.mode,
      bonus: this.phase === "bonus",
      lastMoveWin: this.lastMoveWin,
      skillCharge: this.skillCharge,
      aimMode: this.aimMode,
      phase: this.phase,
      celebrate: this.celebrateUntil > this.time,
    });
  }

  syncPos(id: number): void {
    const cell = this.cellOf(id);
    if (cell) this.pos.set(id, { x: cell.c, y: cell.r });
  }

  cellOf(id: number): { r: number; c: number } | null {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.grid[r][c]?.id === id) return { r, c };
    return null;
  }

  findGroups(): Group[] {
    const hRun = new Array<number>(N * N).fill(-1);
    const vRun = new Array<number>(N * N).fill(-1);
    const hLen: number[] = [];
    const vLen: number[] = [];
    const same = (a: Piece | null, b: Piece | null): boolean =>
      !!a && !!b && a.sp !== "rainbow" && b.sp !== "rainbow" && a.t === b.t;
    for (let r = 0; r < N; r++) {
      let c = 0;
      while (c < N) {
        let e = c;
        while (e + 1 < N && same(this.grid[r][c], this.grid[r][e + 1])) e++;
        if (e - c + 1 >= 3 && this.grid[r][c]) {
          const id = hLen.length;
          hLen.push(e - c + 1);
          for (let k = c; k <= e; k++) hRun[r * N + k] = id;
        }
        c = e + 1;
      }
    }
    for (let c = 0; c < N; c++) {
      let r = 0;
      while (r < N) {
        let e = r;
        while (e + 1 < N && same(this.grid[r][c], this.grid[e + 1][c])) e++;
        if (e - r + 1 >= 3 && this.grid[r][c]) {
          const id = vLen.length;
          vLen.push(e - r + 1);
          for (let k = r; k <= e; k++) vRun[k * N + c] = id;
        }
        r = e + 1;
      }
    }
    const parent = new Map<string, string>();
    const find = (x: string): string => {
      let p = parent.get(x) ?? x;
      while (p !== (parent.get(p) ?? p)) p = parent.get(p) ?? p;
      parent.set(x, p);
      return p;
    };
    const union = (a: string, b: string): void => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent.set(ra, rb);
    };
    for (let i = 0; i < N * N; i++) {
      if (hRun[i] >= 0) parent.set("h" + hRun[i], parent.get("h" + hRun[i]) ?? "h" + hRun[i]);
      if (vRun[i] >= 0) parent.set("v" + vRun[i], parent.get("v" + vRun[i]) ?? "v" + vRun[i]);
      if (hRun[i] >= 0 && vRun[i] >= 0) union("h" + hRun[i], "v" + vRun[i]);
    }
    const groups = new Map<string, Group>();
    const runSeen = new Set<string>();
    for (let i = 0; i < N * N; i++) {
      if (hRun[i] < 0 && vRun[i] < 0) continue;
      const key = find(hRun[i] >= 0 ? "h" + hRun[i] : "v" + vRun[i]);
      let g = groups.get(key);
      if (!g) {
        g = { cells: [], s5: [], s4: [], inter: [] };
        groups.set(key, g);
      }
      g.cells.push(i);
      if (hRun[i] >= 0 && vRun[i] >= 0) g.inter.push(i);
      if (hRun[i] >= 0 && !runSeen.has("h" + hRun[i])) {
        runSeen.add("h" + hRun[i]);
        if (hLen[hRun[i]] >= 5) g.s5.push(i);
        else if (hLen[hRun[i]] === 4) g.s4.push(i + 1000);
      }
      if (vRun[i] >= 0 && !runSeen.has("v" + vRun[i])) {
        runSeen.add("v" + vRun[i]);
        if (vLen[vRun[i]] >= 5) g.s5.push(i);
        else if (vLen[vRun[i]] === 4) g.s4.push(i);
      }
    }
    return [...groups.values()];
  }

  fourRunHorizontal(i: number): boolean {
    const r = Math.floor(i / N);
    const c = i % N;
    const p = this.grid[r][c];
    if (!p) return false;
    let count = 1;
    for (let k = c - 1; k >= 0; k--) {
      const q = this.grid[r][k];
      if (q && q.sp !== "rainbow" && q.t === p.t) count++;
      else break;
    }
    for (let k = c + 1; k < N; k++) {
      const q = this.grid[r][k];
      if (q && q.sp !== "rainbow" && q.t === p.t) count++;
      else break;
    }
    return count >= 4;
  }

  hasMatch(): boolean {
    return this.findGroups().length > 0;
  }

  swapCells(a: number, b: number): void {
    const ar = Math.floor(a / N);
    const ac = a % N;
    const br = Math.floor(b / N);
    const bc = b % N;
    const tmp = this.grid[ar][ac];
    this.grid[ar][ac] = this.grid[br][bc];
    this.grid[br][bc] = tmp;
    const pa = this.grid[ar][ac];
    const pb = this.grid[br][bc];
    if (pa) pa.chained = this.chains[ar][ac];
    if (pb) pb.chained = this.chains[br][bc];
  }

  isSpecial(i: number): boolean {
    const p = this.grid[Math.floor(i / N)][i % N];
    return !!p && p.sp !== "none";
  }

  locked(i: number): boolean {
    const p = this.grid[Math.floor(i / N)][i % N];
    return !!p && (p.chained || this.chains[Math.floor(i / N)][i % N]);
  }

  validSwap(a: number, b: number): boolean {
    const pa = this.grid[Math.floor(a / N)][a % N];
    const pb = this.grid[Math.floor(b / N)][b % N];
    if (!pa || !pb) return false;
    if (this.locked(a) || this.locked(b)) return false;
    if (pa.sp === "rainbow" || pb.sp === "rainbow") return true;
    if (pa.sp !== "none" && pb.sp !== "none") return true;
    this.swapCells(a, b);
    const ok = this.hasMatch();
    this.swapCells(a, b);
    return ok;
  }

  findHint(): [number, number] | null {
    if (this.mode === "level" && !this.goalsDone()) {
      if (this.level === 5 && this.movesUsed() === 0) {
        const ice = this.findGoalHint(true);
        if (ice) return ice;
      }
      const goal = this.findGoalHint();
      if (goal) return goal;
    }
    return this.findBestHint();
  }

  findBestHint(): [number, number] | null {
    const found: [number, number][] = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const i = r * N + c;
        if (c + 1 < N && this.validSwap(i, i + 1)) found.push([i, i + 1]);
        if (r + 1 < N && this.validSwap(i, i + N)) found.push([i, i + N]);
      }
    }
    if (!found.length) return null;
    const special = found.find(([a, b]) => this.isSpecial(a) || this.isSpecial(b));
    return special ?? found[rand(found.length)];
  }

  // Simulate just the first clear, including special combinations and splash
  // damage. Drops are unknown to the player, so hints never look at future RNG.
  private rateSwap(a: number, b: number, teachIce: boolean) {
    const probe = new Game({ onHud() {} });
    probe.grid = this.grid.map((row) => row.map((p) => p && { ...p }));
    probe.bubbles = this.bubbles;
    probe.chains = this.chains;
    probe.swapCells(a, b);
    const at = (i: number) => probe.grid[Math.floor(i / N)][i % N]!;
    const combo = at(a).sp === "rainbow" || at(b).sp === "rainbow" ||
      (at(a).sp !== "none" && at(b).sp !== "none");
    const groups = combo ? [] : probe.findGroups();
    if (teachIce && !groups.some((g) => g.cells.length === 3 &&
        g.cells.some((i) => this.ice[Math.floor(i / N)][i % N]))) return null;
    const { removed, kept } = combo ? probe.specialSwap(a, b, quietMatch)
      : probe.matchResult(groups, [b, a], quietMatch);
    const hit = new Set([...removed, ...kept]);
    const nearby = new Set(hit);
    const animals = new Array<number>(6).fill(0);
    let ice = 0, thick = 0, chain = 0, honey = 0, bubble = 0, depth = 0;
    for (const i of hit) {
      const r = Math.floor(i / N), c = i % N;
      if (removed.has(i)) {
        if (this.ice[r][c]) ice++;
        if (this.ice[r][c] > 1) thick++;
        if (at(i).sp !== "rainbow") animals[at(i).t]++;
        depth += r;
      }
      if (this.chains[r][c]) chain++;
      if (c > 0) nearby.add(i - 1);
      if (c < N - 1) nearby.add(i + 1);
      if (r > 0) nearby.add(i - N);
      if (r < N - 1) nearby.add(i + N);
    }
    for (const i of nearby) {
      if (this.honey[Math.floor(i / N)][i % N]) honey++;
      if (this.bubbles[Math.floor(i / N)][i % N]) bubble++;
    }
    let collected = 0;
    const notes: string[] = [];
    if (ice > thick) notes.push("破冰 " + (ice - thick) + " 格");
    if (thick) notes.push(thick + " 格厚冰减一层");
    if (chain) notes.push("开锁 " + chain + " 格");
    if (honey) notes.push("清蜂蜜 " + honey + " 格");
    if (bubble) notes.push("破气泡 " + bubble + " 个");
    for (const goal of this.goals) {
      if (goal.kind !== "animal" || goal.n <= 0) continue;
      const n = Math.min(goal.n, animals[goal.t]);
      if (n) notes.push(PALETTES[goal.t].name + " +" + n);
      collected += n;
    }
    // When no direct hit is possible, move pieces underneath stranded ice.
    let support = 0;
    if (!ice) {
      for (const cell of this.iceCells()) {
        for (const i of removed) {
          if (i % N === cell.c && Math.floor(i / N) > cell.r) {
            support++;
            break;
          }
        }
      }
    }
    const power = groups.reduce((sum, g) => sum + (g.s5.length ? 3 : g.inter.length ? 2 : g.s4.length ? 1 : 0), 0);
    const score = ice * 55 + chain * 45 + (honey + bubble) * 30 + collected * 11 +
      removed.size * 2 + power * 8 + support * 5 + depth / 100;
    const note = notes.slice(0, 2).join(" · ") || (power ? "这一手可以合成特殊萌宠" :
      support ? "从下方消除，让冰格里的萌宠换位" : "这一步能消除 " + removed.size + " 只萌宠");
    return { score, note };
  }

  findGoalHint(teachIce = false): [number, number] | null {
    let best: [number, number] | null = null;
    let bestScore = -1;
    this.hintNote = "";
    for (let i = 0; i < N * N; i++) {
      for (const j of [i + 1, i + N]) {
        if (j >= N * N || !this.adjacent(i, j) || !this.validSwap(i, j)) continue;
        const rated = this.rateSwap(i, j, teachIce);
        if (rated && rated.score > bestScore) {
          bestScore = rated.score;
          best = [i, j];
          this.hintNote = rated.note;
        }
      }
    }
    return best;
  }

  iceCells(): { r: number; c: number; hp: number }[] {
    const out: { r: number; c: number; hp: number }[] = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.ice[r][c] > 0) out.push({ r, c, hp: this.ice[r][c] });
    return out;
  }

  hasMove(): boolean {
    for (let i = 0; i < N * N; i++) {
      if (i % N < N - 1 && this.validSwap(i, i + 1)) return true;
      if (i + N < N * N && this.validSwap(i, i + N)) return true;
    }
    return false;
  }

  adjacent(a: number, b: number): boolean {
    const ar = Math.floor(a / N);
    const ac = a % N;
    const br = Math.floor(b / N);
    const bc = b % N;
    return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
  }

  cellFromXY(x: number, y: number): number {
    const c = Math.floor(x / CELL);
    const r = Math.floor(y / CELL);
    if (r < 0 || c < 0 || r >= N || c >= N) return -1;
    return r * N + c;
  }

  pointerDown(x: number, y: number, sfx: Sfx): void {
    sfx.ensure();
    if (this.phase !== "idle") return;
    const cell = this.cellFromXY(x, y);
    if (cell < 0) return;
    this.emotions.wake(this.time);
    if (this.aimMode !== "none") {
      this.applyAim(cell, sfx);
      return;
    }
    this.pointer = { x, y, cell, moved: false };
    this.lastAction = this.time;
    if (!this.hint?.includes(cell) && this.hint) {
      this.hint = null;
      this.syncHud();
    }
  }

  pointerMove(x: number, y: number, sfx: Sfx): void {
    const p = this.pointer;
    if (!p || p.moved || this.phase !== "idle") return;
    const dx = x - p.x;
    const dy = y - p.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < CELL * 0.35) return;
    p.moved = true;
    const r = Math.floor(p.cell / N);
    const c = p.cell % N;
    let tr = r;
    let tc = c;
    if (Math.abs(dx) > Math.abs(dy)) tc += dx > 0 ? 1 : -1;
    else tr += dy > 0 ? 1 : -1;
    if (tr < 0 || tc < 0 || tr >= N || tc >= N) return;
    this.selected = null;
    this.trySwap(p.cell, tr * N + tc, sfx);
  }

  pointerUp(sfx: Sfx): void {
    const p = this.pointer;
    this.pointer = null;
    if (!p || p.moved || this.phase !== "idle") return;
    const cell = p.cell;
    if (this.selected === null) {
      this.selected = cell;
      this.selectedAt = this.time;
      sfx.play("select");
      return;
    }
    if (this.selected === cell) {
      this.selected = null;
      return;
    }
    if (this.adjacent(this.selected, cell)) {
      const a = this.selected;
      this.selected = null;
      this.trySwap(a, cell, sfx);
    } else {
      this.selected = cell;
      this.selectedAt = this.time;
      sfx.play("select");
    }
  }

  showHint(): void {
    if (this.phase !== "idle") return;
    this.cancelAim();
    this.selected = null;
    this.pointer = null;
    this.hint = this.findHint();
    this.emotions.wake(this.time);
    this.lastAction = this.time - 5000;
    this.syncHud();
  }

  currentHint(): [number, number] | null {
    return this.hint;
  }

  animateSwap(a: number, b: number, dur: number): void {
    const pa = this.grid[Math.floor(a / N)][a % N];
    const pb = this.grid[Math.floor(b / N)][b % N];
    if (!pa || !pb) return;
    const ap = this.pos.get(pa.id);
    const bp = this.pos.get(pb.id);
    if (!ap || !bp) return;
    this.tweens.push({ a: pa.id, b: pb.id, ax: ap.x, ay: ap.y, bx: bp.x, by: bp.y, t0: this.time, dur });
  }

  trySwap(a: number, b: number, sfx: Sfx): void {
    if (this.phase !== "idle") return;
    const pa = this.grid[Math.floor(a / N)][a % N];
    const pb = this.grid[Math.floor(b / N)][b % N];
    if (!pa || !pb) return;
    if (this.locked(a) || this.locked(b)) {
      if (!this.reducedMotion) this.emotions.pout(this.time,pa,pb);
      sfx.play("invalid");
      return;
    }
    this.phase = "busy";
    this.hint = null;
    this.lastAction = this.time;
    this.combo = 0;
    this.resetFeedback();
    const ok = this.validSwap(a, b);
    this.pendingSwap = ok ? [a, b] : null;
    this.syncHud();
    this.animateSwap(a, b, 115);
    sfx.play("swap");
    this.after(125, () => {
      if (!ok) {
        // Bounce back visually without ever saving an illegal swap.
        this.after(35, () => {
          this.animateSwap(a, b, 105);
          sfx.play("invalid");
          this.after(115, () => {
            this.syncPos(pa.id);
            this.syncPos(pb.id);
            this.phase = "idle";
            if (!this.reducedMotion) this.emotions.pout(this.time,pa,pb);
            this.lastAction = this.time;
            this.syncHud();
          });
        });
        return;
      }
      this.pendingSwap = null;
      this.swapCells(a, b);
      this.syncPos(pa.id);
      this.syncPos(pb.id);
      if (this.mode === "level") this.moves = Math.max(0, this.moves - 1);
      else this.moves += 1;
      const A = this.grid[Math.floor(a / N)][a % N];
      const B = this.grid[Math.floor(b / N)][b % N];
      if (A && B && (A.sp === "rainbow" || B.sp === "rainbow" || (A.sp !== "none" && B.sp !== "none"))) {
        const res = this.specialSwap(a, b, sfx);
        this.applyClear(res, sfx, a);
        return;
      }
      this.resolve(sfx, [b, a]);
    });
  }

  cx(i: number): number {
    return ((i % N) + 0.5) * CELL;
  }
  cy(i: number): number {
    return (Math.floor(i / N) + 0.5) * CELL;
  }

  addScore(n: number): void {
    this.score += n;
    if (this.mode === "relax" && this.score > this.best) this.best = this.score;
    const scoreGoal = this.goals.find((g) => g.kind === "score");
    if (scoreGoal) scoreGoal.n = Math.max(0, this.goalScore - this.score);
  }

  bumpGoal(kind: Goal["kind"], t: number, cell: number): void {
    const idx = this.goals.findIndex((g) => g.kind === kind && (kind !== "animal" || g.t === t) && g.n > 0);
    if (idx < 0) return;
    this.goals[idx].n -= 1;
    this.hooks.onCollect?.({ cell, kind, t, goalIndex: idx });
  }

  collect(p: Piece, cell: number): void {
    if (p.sp === "rainbow") return;
    this.bumpGoal("animal", p.t, cell);
  }

  burst(i: number, color: string, count: number, spread = 1, tint = "#FFFFFF", delay = 0.12): void {
    if (this.particles.length > 420) return;
    const x = this.cx(i);
    const y = this.cy(i);
    for (let k = 0; k < count; k++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = (50 + Math.random() * 110) * spread;
      const roll = Math.random();
      const kind = roll < 0.26 ? 0 : roll < 0.46 ? 1 : roll < 0.66 ? 2 : roll < 0.84 ? 3 : 4;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 50,
        life: 0,
        max: 0.55 + Math.random() * 0.45,
        size: (kind === 3 ? 5 : 4) + Math.random() * 5,
        color: k % 4 === 0 ? "#FFFFFF" : k % 4 === 2 ? tint : color,
        kind,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 7,
        grav: kind === 3 ? -30 : 70,
        drag: 2.4,
        delay,
        tint,
      });
    }
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: -8,
      life: 0,
      max: 0.42,
      size: CELL * 0.34 * spread,
      color,
      kind: 5,
      rot: 0,
      vr: 0,
      grav: 0,
      drag: 0,
      delay,
      tint,
    });
  }

  float(i: number, text: string, color: string, size = 18, style: FloatText["style"] = "score"): void {
    this.floats.push({
      x: clamp(this.cx(i), 46, LOGICAL - 46),
      y: this.cy(i),
      text,
      color,
      t0: this.time,
      life: style === "combo" ? 1150 : 950,
      size,
      style,
      tilt: (Math.random() - 0.5) * 0.16,
    });
  }

  popBubble(r: number, c: number, sfx: Sfx): void {
    if (!this.bubbles[r][c]) return;
    this.bubbles[r][c] = false;
    this.bumpGoal("bubble", -1, r * N + c);
    sfx.play("bubble");
  }

  clearHoney(r: number, c: number, sfx: Sfx): void {
    if (!this.honey[r][c]) return;
    this.honey[r][c] = false;
    this.bumpGoal("honey", -1, r * N + c);
    sfx.play("honey");
  }

  hitIce(r: number, c: number, sfx: Sfx): void {
    if (this.ice[r][c] <= 0) return;
    this.ice[r][c] -= 1;
    sfx.play("ice");
    this.burst(r * N + c, "#7DD3FC", 14, 1.15, "#E0F2FE", 0.04);
    this.burst(r * N + c, "#38BDF8", 8, 0.9, "#FFFFFF", 0.02);
    if (this.ice[r][c] <= 0) this.bumpGoal("ice", -1, r * N + c);
    else if (this.aimMode !== "hammer") this.float(r * N + c, "还剩一层", "#026DA2", 15, "label");
  }

  unlockChain(r: number, c: number, sfx: Sfx): void {
    if (!this.chains[r][c]) return;
    this.chains[r][c] = false;
    const p = this.grid[r][c];
    if (p) p.chained = false;
    this.bumpGoal("chain", -1, r * N + c);
    sfx.play("chain");
  }

  clearPiece(i: number, removed: Set<number>, kept: Set<number>, queue: number[]): void {
    if (removed.has(i) || kept.has(i)) return;
    const r = Math.floor(i / N);
    const c = i % N;
    const p = this.grid[r][c];
    if (!p) return;
    if (this.bubbles[r][c]) {
      kept.add(i);
      return;
    }
    removed.add(i);
    if (p.sp !== "none") queue.push(i);
  }

  activate(i: number, removed: Set<number>, kept: Set<number>, queue: number[], colorHint: number, sfx: MatchSound): void {
    const r = Math.floor(i / N);
    const c = i % N;
    const p = this.grid[r][c];
    if (!p) return;
    if (p.sp === "row" || p.sp === "col") sfx.fx("stripe");
    else if (p.sp === "heart") sfx.fx("heart");
    else if (p.sp === "rainbow") sfx.fx("rainbow");
    if (p.sp === "row") {
      this.beams.push({ kind: "row", x: this.cx(i), y: this.cy(i), color: "#FF9FC0", t0: this.time, delay: 110 });
      for (let k = 0; k < N; k++) this.clearPiece(r * N + k, removed, kept, queue);
    } else if (p.sp === "col") {
      this.beams.push({ kind: "col", x: this.cx(i), y: this.cy(i), color: "#FF9FC0", t0: this.time, delay: 110 });
      for (let k = 0; k < N; k++) this.clearPiece(k * N + c, removed, kept, queue);
    } else if (p.sp === "heart") {
      this.rings.push({ x: this.cx(i), y: this.cy(i), r: CELL * 1.7, color: "#FF7FA6", t0: this.time, style: "heart", delay: 110 });
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          const rr2 = r + dr;
          const cc = c + dc;
          if (rr2 >= 0 && cc >= 0 && rr2 < N && cc < N) this.clearPiece(rr2 * N + cc, removed, kept, queue);
        }
    } else if (p.sp === "rainbow") {
      let color2 = colorHint;
      if (color2 < 0) {
        const counts = new Array<number>(6).fill(0);
        for (let k = 0; k < N * N; k++) {
          const q = this.grid[Math.floor(k / N)][k % N];
          if (q && q.sp !== "rainbow") counts[q.t]++;
        }
        color2 = counts.indexOf(Math.max(...counts));
      }
      this.rings.push({ x: this.cx(i), y: this.cy(i), r: CELL * 3, color: "#C9A8FF", t0: this.time, style: "rainbow", delay: 110 });
      for (let k = 0; k < N * N; k++) {
        const q = this.grid[Math.floor(k / N)][k % N];
        if (q && q.sp !== "rainbow" && q.t === color2) this.clearPiece(k, removed, kept, queue);
      }
    }
  }

  specialSwap(a: number, b: number, sfx: MatchSound): ClearResult {
    const removed = new Set<number>();
    const kept = new Set<number>();
    const queue: number[] = [];
    const pa = this.grid[Math.floor(a / N)][a % N] as Piece;
    const pb = this.grid[Math.floor(b / N)][b % N] as Piece;
    const r = Math.floor(b / N);
    const c = b % N;
    const isStripe = (s: Sp): boolean => s === "row" || s === "col";
    let kind: Fusion["kind"];
    let origin = b;
    const targets: number[] = [];
    let sub = "";
    const inBoard = (rr2: number, cc: number): boolean => rr2 >= 0 && cc >= 0 && rr2 < N && cc < N;
    if (pa.sp === "rainbow" && pb.sp === "rainbow") {
      kind = "nova";
      sub = "彩虹满天星 · 清空全场";
      removed.add(a);
      removed.add(b);
      for (let k = 0; k < N * N; k++) this.clearPiece(k, removed, kept, queue);
    } else if (pa.sp === "rainbow" || pb.sp === "rainbow") {
      const ri = pa.sp === "rainbow" ? a : b;
      origin = ri;
      const oi = pa.sp === "rainbow" ? b : a;
      const other = oi === a ? pa : pb;
      removed.add(ri);
      if (other.sp === "none") {
        kind = "prism";
        sub = "彩虹星星找到所有" + PALETTES[other.t].name;
        removed.add(oi);
        for (let k = 0; k < N * N; k++) {
          const q = this.grid[Math.floor(k / N)][k % N];
          if (q && q.sp !== "rainbow" && q.t === other.t) {
            targets.push(k);
            this.clearPiece(k, removed, kept, queue);
          }
        }
      } else {
        kind = isStripe(other.sp) ? "fireworks" : "bouquet";
        targets.push(oi);
        sub = isStripe(other.sp) ? "全场条纹小动物一起冲！" : "全场爱心炸弹一起爆！";
        removed.add(oi);
        let flip = 0;
        for (let k = 0; k < N * N; k++) {
          const q = this.grid[Math.floor(k / N)][k % N];
          if (q && q.sp !== "rainbow" && q.t === other.t && !removed.has(k)) {
            targets.push(k);
            if (isStripe(other.sp)) q.sp = flip++ % 2 === 0 ? "row" : "col";
            else q.sp = "heart";
            this.clearPiece(k, removed, kept, queue);
          }
        }
      }
    } else if (isStripe(pa.sp) && isStripe(pb.sp)) {
      kind = "cross";
      sub = "十字冲刺 · 清除一整行和一整列";
      removed.add(a);
      removed.add(b);
      for (let k = 0; k < N; k++) {
        this.clearPiece(r * N + k, removed, kept, queue);
        this.clearPiece(k * N + c, removed, kept, queue);
      }
    } else if ((isStripe(pa.sp) && pb.sp === "heart") || (pa.sp === "heart" && isStripe(pb.sp))) {
      kind = "sweep";
      sub = "三行三列大扫除";
      removed.add(a);
      removed.add(b);
      for (let d = -1; d <= 1; d++) {
        if (r + d >= 0 && r + d < N) {
          for (let k = 0; k < N; k++) this.clearPiece((r + d) * N + k, removed, kept, queue);
        }
        if (c + d >= 0 && c + d < N) {
          for (let k = 0; k < N; k++) this.clearPiece(k * N + c + d, removed, kept, queue);
        }
      }
    } else {
      kind = "love";
      sub = "爱心大爆炸 · 5×5";
      removed.add(a);
      removed.add(b);
      for (let dr = -2; dr <= 2; dr++)
        for (let dc = -2; dc <= 2; dc++) if (inBoard(r + dr, c + dc)) this.clearPiece((r + dr) * N + c + dc, removed, kept, queue);
    }
    if (sfx !== quietMatch) {
      this.fusion = { kind, origin, targets: targets.length ? targets : [...removed], t0: this.time };
      this.shake = this.reducedMotion ? 0 : kind === "nova" ? .9 : .48;
      this.banner(FUSIONS[kind], sub, "#FF7FA6", 1450);
      if (kind === "nova") sfx.play("coop");
      else sfx.fx(kind === "love" || kind === "bouquet" ? "heart" :
        kind === "cross" || kind === "sweep" ? "stripe" : "rainbow");
    }
    const seen = new Set<number>();
    while (queue.length) {
      const i = queue.shift() as number;
      if (seen.has(i)) continue;
      seen.add(i);
      this.activate(i, removed, kept, queue, -1, sfx);
    }
    return { removed, kept };
  }

  resolve(sfx: Sfx, prefer: number[]): void {
    const groups = this.findGroups();
    if (!groups.length) {
      this.settle(sfx);
      return;
    }
    this.combo += 1;
    const result = this.matchResult(groups, prefer, sfx);
    this.applyClear(result, sfx, result.removed.values().next().value ?? 0);
  }

  private matchResult(groups: Group[], prefer: number[], sfx: MatchSound): ClearResult {
    const removed = new Set<number>();
    const kept = new Set<number>();
    const queue: number[] = [];
    const created: { i: number; sp: Sp }[] = [];
    let longest = 0;
    for (const g of groups) {
      longest = Math.max(longest, g.cells.length);
      const pick = (cands: number[]): number => {
        for (const p of prefer) if (cands.includes(p)) return p;
        for (const cnd of cands) if (!this.isSpecial(cnd)) return cnd;
        return cands[0];
      };
      let at = -1;
      let sp: Sp = "none";
      if (g.s5.length) {
        at = pick(g.s5);
        sp = "rainbow";
        this.slowUntil = this.time + 140;
        this.rainbowChargeUntil = this.time + 140;
        this.rings.push({ x: this.cx(at), y: this.cy(at), r: CELL * 3.8, color: "#C9A8FF", t0: this.time, style: "rainbow", delay: 140 });
        this.rings.push({ x: this.cx(at), y: this.cy(at), r: CELL * 2.2, color: "#FFE79A", t0: this.time, style: "soft", delay: 0 });
      } else if (g.inter.length) {
        at = pick(g.inter);
        sp = "heart";
      } else if (g.s4.length) {
        const raw = g.s4.map((v) => (v >= 1000 ? v - 1000 : v));
        at = pick(raw);
        sp = this.fourRunHorizontal(at) ? "col" : "row";
        const horiz = this.fourRunHorizontal(at);
        this.beams.push({
          kind: horiz ? "row" : "col",
          x: this.cx(at),
          y: this.cy(at),
          color: "#FFE08A",
          t0: this.time,
          delay: 0,
        });
        this.beams.push({
          kind: horiz ? "row" : "col",
          x: this.cx(at),
          y: this.cy(at),
          color: "#8FD3FF",
          t0: this.time,
          delay: 30,
        });
      }
      for (const i of g.cells) this.clearPiece(i, removed, kept, queue);
      if (at >= 0) {
        kept.add(at);
        removed.delete(at);
        created.push({ i: at, sp });
      }
    }
    const seen = new Set<number>();
    while (queue.length) {
      const i = queue.shift() as number;
      if (seen.has(i)) continue;
      seen.add(i);
      if (kept.has(i)) continue;
      this.activate(i, removed, kept, queue, -1, sfx);
    }
    for (const cr of created) {
      const p = this.grid[Math.floor(cr.i / N)][cr.i % N];
      if (!p) continue;
      p.sp = cr.sp;
      if (cr.sp === "rainbow") p.t = -1;
      p.appearAt = this.time;
      const label = cr.sp === "rainbow" ? "彩虹星星精灵！" : cr.sp === "heart" ? "爱心炸弹！" : "条纹小动物！";
      this.floats.push({
        x: clamp(this.cx(cr.i), 60, LOGICAL - 60),
        y: this.cy(cr.i) - CELL * 0.55,
        text: label,
        color: "#FFFFFF",
        t0: this.time,
        life: 1000,
        size: 15,
        style: "label",
        tilt: 0,
      });
      sfx.play("special", this.combo);
      this.hooks.onMatchStats?.({ animals: 0, specials: 1, combo: this.combo });
    }
    if (longest >= 5) this.slowUntil = this.time + 140;
    return { removed, kept };
  }

  applyClear(res: ClearResult, sfx: Sfx, anchor: number): void {
    let gained = 0;
    let n = 0;
    const counts = new Array<number>(6).fill(0);
    let sx = 0;
    let sy = 0;
    const bonus = this.phase === "bonus";
    const popWait = bonus ? BONUS_POP_MS : POP_MS;
    const hit = new Set<number>([...res.removed, ...res.kept]);
    for (const i of hit) {
      const r = Math.floor(i / N);
      const c = i % N;
      this.popBubble(r, c, sfx);
      this.clearHoney(r, c, sfx);
      this.unlockChain(r, c, sfx);
      for (const [dr, dc] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ]) {
        const rr2 = r + dr;
        const cc = c + dc;
        if (rr2 < 0 || cc < 0 || rr2 >= N || cc >= N) continue;
        this.popBubble(rr2, cc, sfx);
        this.clearHoney(rr2, cc, sfx);
      }
    }
    for (const i of res.removed) {
      const r = Math.floor(i / N);
      const c = i % N;
      const p = this.grid[r][c];
      if (!p) continue;
      this.hitIce(r, c, sfx);
      p.popAt = this.time;
      this.collect(p, i);
      const rainbow = p.sp === "rainbow" || p.t < 0;
      const col = rainbow ? "#C9A8FF" : PALETTES[p.t].tileEdge;
      const tint = rainbow ? "#FFE6F2" : MACARON[p.t];
      if (!rainbow) counts[p.t]++;
      sx += this.cx(i);
      sy += this.cy(i);
      const start = this.particles.length;
      this.burst(i, col, p.sp !== "none" ? 14 : 9, p.sp !== "none" ? 1.45 : 1.15, tint);
      if (!rainbow) {
        const tier = 1 + (this.streak?.hits ?? 0) + (p.sp === "none" ? 0 : 1);
        dressBurst(this.particles, start, p.t, this.time + popWait * releaseAt, tier, bonus);
      }
      gained += p.sp === "none" ? 60 : 150;
      n++;
    }
    gained = Math.round(gained * (1 + 0.25 * Math.max(0, this.combo - 1)));
    this.addScore(gained);
    if (n > 0) {
      this.hooks.onMatchXp?.(counts);
      // The initial special swap scores separately from the game's multiplier.
      // Count it as the first visible wave without changing points or XP.
      if (this.phase !== "bonus") {
        this.streak = { hits: (this.streak?.hits ?? 0) + 1, points: (this.streak?.points ?? 0) + gained };
        this.streakUntil = this.time + 1240;
      }
      const hit = this.phase === "bonus" ? 1 : this.streak?.hits ?? 1;
      if (hit >= 2 && !this.reducedMotion) this.emotions.celebrate(this.time,this.grid,res.removed,hit);
      const anchorPiece = res.removed.has(anchor) ? this.grid[Math.floor(anchor / N)][anchor % N] : null;
      let main = counts.indexOf(Math.max(...counts));
      if (anchorPiece && anchorPiece.sp !== "rainbow" && anchorPiece.t >= 0 && counts[anchorPiece.t] > 0 && counts[anchorPiece.t] >= Math.max(...counts) - 1) {
        main = anchorPiece.t;
      }
      if (Math.max(...counts) === 0) main = -1;
      if (this.phase !== "bonus" && this.fusion?.t0 !== this.time) {
        sfx.clear(hit, n, sx / (n * LOGICAL), main);
      }
      const at = res.removed.has(anchor) ? anchor : [...res.removed][0] ?? 0;
      this.playComboFeedback(at, gained, n, sx, sy, hit);
      this.hooks.onMatchStats?.({
        animals: n,
        specials: 0,
        combo: this.combo,
      });
      this.addSkillCharge(n);
    }
    this.syncHud();
    this.after(popWait, () => {
      for (const i of res.removed) {
        const r = Math.floor(i / N);
        const c = i % N;
        const piece = this.grid[r][c];
        if (piece) this.pos.delete(piece.id);
        this.grid[r][c] = null;
      }
      if (this.phase === "bonus") {
        if (!this.skipBonus) this.hooks.onBonusProgress?.({ level: this.level, score: this.score, stars: Math.max(1, this.currentStars()) });
        this.after(30, () => this.stepBonus(sfx));
        return;
      }
      const fallMs = this.collapse(sfx);
      if (fallMs > 0) this.after(Math.max(0, fallMs - 35), () => sfx.play("drop"));
      this.after(fallMs + 20, () => this.resolve(sfx, []));
    });
  }

  portalAt(r: number, c: number): PortalPair | null {
    return this.portals.find((p) => (p.enter.r === r && p.enter.c === c) || (p.exit.r === r && p.exit.c === c)) ?? null;
  }

  collapse(sfx: Sfx): number {
    let maxDur = 0;
    const compact = (): boolean => {
      let moved = false;
      for (let c = 0; c < N; c++) {
        let write = N - 1;
        for (let r = N - 1; r >= 0; r--) {
          const p = this.grid[r][c];
          if (!p) continue;
          if (write !== r) {
            this.grid[write][c] = p;
            this.grid[r][c] = null;
            p.chained = this.chains[write][c];
            const dist = write - r;
            const dur = 100 + dist * 29;
            this.pos.set(p.id, { x: c, y: r });
            p.sq = this.time + dur;
            this.tweens.push({ a: p.id, b: -1, ax: c, ay: r, bx: c, by: write, t0: this.time, dur });
            maxDur = Math.max(maxDur, dur);
            moved = true;
          }
          write--;
        }
      }
      return moved;
    };
    compact();
    for (const portal of this.portals) {
      const er = portal.enter.r;
      const ec = portal.enter.c;
      const xr = portal.exit.r;
      const xc = portal.exit.c;
      const piece = this.grid[er][ec];
      if (piece && !this.grid[xr][xc]) {
        this.grid[xr][xc] = piece;
        this.grid[er][ec] = null;
        piece.chained = this.chains[xr][xc];
        this.pos.set(piece.id, { x: ec, y: er });
        this.tweens.push({ a: piece.id, b: -1, ax: ec, ay: er, bx: xc, by: xr, t0: this.time, dur: 180 });
        maxDur = Math.max(maxDur, 180);
        sfx.play("portal");
      }
    }
    compact();
    for (let c = 0; c < N; c++) {
      let empty = 0;
      for (let r = 0; r < N; r++) if (!this.grid[r][c]) empty++;
      for (let r = 0; r < N; r++) {
        if (this.grid[r][c]) continue;
        const p = this.makePiece(this.pickType());
        p.chained = this.chains[r][c];
        this.grid[r][c] = p;
        const startY = r - empty;
        const dur = 120 + empty * 29;
        this.pos.set(p.id, { x: c, y: startY });
        p.sq = this.time + dur;
        this.tweens.push({ a: p.id, b: -1, ax: c, ay: startY, bx: c, by: r, t0: this.time, dur });
        maxDur = Math.max(maxDur, dur);
      }
    }
    return maxDur;
  }

  goalsDone(): boolean {
    return this.goals.every((g) => g.n <= 0);
  }

  remainingGoals(): { kind: Goal["kind"]; t: number; left: number }[] {
    return this.goals.filter((g) => g.n > 0).map((g) => ({ kind: g.kind, t: g.t, left: g.n }));
  }

  settle(sfx: Sfx): void {
    this.combo = 0;
    if (!this.hasMove()) {
      this.reshuffle(sfx);
      return;
    }
    if (this.phase === "bonus") {
      this.after(90, () => this.stepBonus(sfx));
      return;
    }
    if (this.mode === "level") {
      if (this.goalsDone()) {
        this.beginWin(sfx);
        return;
      }
      if (this.moves <= 0) {
        this.phase = "over";
        this.overlay = "lose";
        sfx.play("lose");
        this.syncHud(true);
        this.hooks.onSettled?.();
        return;
      }
    }
    this.phase = "idle";
    // Even after a slow frame, leave time to read the completed move.
    if (this.streak) this.streakUntil = Math.max(this.streakUntil, this.time + 750);
    this.lastAction = this.time;
    this.syncHud();
    this.hooks.onSettled?.();
  }

  beginWin(sfx: Sfx): void {
    const last = this.moves <= 0;
    this.lastMoveWin = last;
    this.winSettled = true;
    this.phase = "busy";
    const stars = Math.max(1, this.currentStars());
    this.hooks.onWinReady?.({ level: this.level, score: this.score, stars, lastMoveWin: last });
    this.hooks.onSettled?.();
    // Save the win immediately, while the full board is still in place.
    // Enter the skippable bonus phase before the first reward consumes a toy.
    this.emotions.wake(this.time);
    this.partyAt = this.reducedMotion ? null : this.time;
    if (this.partyAt !== null) this.confettiUntil = this.time + PARTY_MS;
    if (last) {
      this.banner("极限通关！", "最后一步刚好完成目标～", "#FF8FB1", 700);
      this.after(this.reducedMotion ? 220 : PARTY_MS, () => this.finishWin());
    } else this.startBonus(sfx);
  }

  startBonus(sfx: Sfx): void {
    // Particles and sound effects draw random numbers at different frame rates.
    // Keep the reward sequence independent of the speed of playback.
    this.bonusRandom = mulberry32(Math.floor(Math.random() * 4294967296));
    this.phase = "bonus";
    this.bonusLeft = this.moves;
    this.skipBonus = false;
    const reward = () => {
      this.partyAt = null;
      if (!this.skipBonus) this.banner("剩余步数大奖励", "点跳过可立刻结算", "#E0A100", 900);
      this.stepBonus(sfx);
    };
    this.syncHud(true);
    if (this.partyAt === null) reward();
    else this.after(PARTY_MS, reward);
  }

  skipBonusNow(): void {
    if (this.phase !== "bonus" || this.skipBonus) return;
    this.skipBonus = true;
    // Resolve the same queued blasts as normal play. Each remaining move
    // queues at most three callbacks (activate, remove, advance).
    const limit = 3 * (this.bonusLeft + 2);
    for (let i = 0; i < limit && this.phase === "bonus" && this.timers.length; i++) {
      this.timers.shift()!.fn();
    }
  }

  stepBonus(sfx: Sfx): void {
    if (this.bonusLeft <= 0) {
      this.moves = 0;
      this.bonusLeft = 0;
      this.finishWin();
      return;
    }
    const candidates: number[] = [];
    for (let i = 0; i < N * N; i++) {
      const p = this.grid[Math.floor(i / N)][i % N];
      if (p && p.sp === "none" && !p.chained) candidates.push(i);
    }
    if (!candidates.length) {
      this.addScore(this.bonusLeft * 180);
      this.bonusLeft = 0;
      this.moves = 0;
      this.finishWin();
      return;
    }
    const i = candidates[Math.floor(this.bonusRandom() * candidates.length)];
    const p = this.grid[Math.floor(i / N)][i % N];
    if (!p) {
      this.bonusLeft--;
      this.moves = this.bonusLeft;
      this.after(40, () => this.stepBonus(sfx));
      return;
    }
    p.sp = this.bonusLeft % 3 === 0 ? "heart" : this.bonusRandom() < 0.5 ? "row" : "col";
    p.appearAt = this.time;
    this.bonusLeft--;
    this.moves = this.bonusLeft;
    if (!this.skipBonus) sfx.play("bonus");
    this.syncHud();
    this.after(70, () => {
      const effects = this.skipBonus ? silentBonus : sfx;
      const removed = new Set<number>();
      const kept = new Set<number>();
      const queue: number[] = [i];
      this.clearPiece(i, removed, kept, queue);
      const seen = new Set<number>();
      while (queue.length) {
        const k = queue.shift() as number;
        if (seen.has(k)) continue;
        seen.add(k);
        this.activate(k, removed, kept, queue, p.t, quietMatch);
      }
      this.applyClear({ removed, kept }, effects, i);
    });
  }

  finishWin(): void {
    this.partyAt = null;
    this.phase = "over";
    this.winSettled = true;
    this.completeCollectGoals();
    this.overlay = this.level >= MAX_LEVEL ? "allclear" : "win";
    this.confettiUntil = this.time + 1400;
    for (let k = 0; k < 40; k++) this.burst(rand(N * N), ["#FF9FC0", "#FFE08A", "#A8E6A1", "#C9A8FF"][k % 4], 2, 1.6);
    this.hooks.onBonusProgress?.({ level: this.level, score: this.score, stars: Math.max(1, this.currentStars()) });
    this.syncHud(true);
    this.hooks.onSettled?.();
  }

  reshuffle(sfx: Sfx, source: "auto" | "item" = "auto"): void {
    this.selected = null;
    this.hint = null;
    if (this.phase !== "bonus") this.phase = "busy";
    if (source === "item") this.banner("洗牌成功", "小动物们重新排好队啦～", "#8FB8E8", 1200);
    else this.banner("自动洗牌", "暂时没有可交换的组合，本次不消耗道具", "#8FB8E8", 1700);
    sfx.play("shuffle");
    const pieces: Piece[] = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const p = this.grid[r][c];
      if (p) pieces.push(p);
    }
    let ok = false;
    for (let attempt = 0; attempt < 80 && !ok; attempt++) {
      for (let i = pieces.length - 1; i > 0; i--) {
        const j = rand(i + 1);
        const t = pieces[i];
        pieces[i] = pieces[j];
        pieces[j] = t;
      }
      let k = 0;
      for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++) {
          const p = pieces[k++];
          this.grid[r][c] = p;
          if (p) p.chained = this.chains[r][c];
        }
      ok = !this.hasMatch() && this.hasMove();
    }
    if (!ok) {
      const specials = pieces.filter((p) => p.sp !== "none");
      this.fillFresh();
      let s = 0;
      for (let r = 0; r < N && s < specials.length; r++)
        for (let c = 0; c < N && s < specials.length; c++) {
          const cur = this.grid[r][c];
          if (cur && cur.sp === "none") this.grid[r][c] = specials[s++];
        }
      if (this.hasMatch() || !this.hasMove()) this.fillFresh();
    }
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const p = this.grid[r][c];
        if (!p) continue;
        p.chained = this.chains[r][c];
        p.appearAt = this.time;
        this.pos.set(p.id, { x: c, y: r });
      }
    this.tweens = [];
    this.after(500, () => {
      if (this.hasMatch()) this.resolve(sfx, []);
      else this.settle(sfx);
    });
  }

  update(now: number, dt: number): void {
    const scale = now < this.slowUntil ? 0.45 : 1;
    const step = dt * scale;
    this.time = now;
    if (this.timers.length) {
      const due = this.timers.filter((t) => t.at <= now).sort((x, y) => x.at - y.at);
      this.timers = this.timers.filter((t) => t.at > now);
      for (const t of due) t.fn();
    }
    this.tweens = this.tweens.filter((tw) => {
      const p = clamp((now - tw.t0) / tw.dur, 0, 1);
      const e = tw.b < 0 ? easeOutBounce(p) : easeInOut(p);
      const pa = this.pos.get(tw.a);
      if (pa) {
        pa.x = tw.ax + (tw.bx - tw.ax) * e;
        pa.y = tw.ay + (tw.by - tw.ay) * e;
      }
      if (tw.b >= 0) {
        const pb = this.pos.get(tw.b);
        if (pb) {
          pb.x = tw.bx + (tw.ax - tw.bx) * e;
          pb.y = tw.by + (tw.ay - tw.by) * e;
        }
      }
      return p < 1;
    });
    for (const pt of this.particles) {
      if (pt.emitAt !== undefined) {
        // Lock the explosion to the toy, even during special-candy slow motion.
        pt.life = (now - pt.emitAt) / 1000;
        continue;
      }
      if (pt.delay > 0) {
        pt.delay -= step;
        continue;
      }
      pt.life += step;
      pt.x += pt.vx * step;
      pt.y += pt.vy * step;
      pt.vy += pt.grav * step;
      const damp = Math.max(0, 1 - pt.drag * step);
      pt.vx *= damp;
      pt.vy *= damp;
      if (pt.kind !== 5) pt.x += Math.sin(pt.life * 9 + pt.rot) * 10 * step;
      pt.rot += pt.vr * step;
    }
    this.particles = this.particles.filter((pt) => pt.life < pt.max);
    this.floats = this.floats.filter((f) => now - f.t0 < f.life);
    this.beams = this.beams.filter((b) => now - b.t0 < 640);
    this.rings = this.rings.filter((b) => now - b.t0 < 760);
    if (this.fusion && now - this.fusion.t0 >= FUSION_MS) this.fusion = null;
    if (this.skillMarks && now - this.skillMarks.t0 >= 660) this.skillMarks = null;
    if (this.streak && now >= this.streakUntil && this.phase !== "busy") {
      this.streak = undefined;
      this.syncHud();
    }
    if (this.celebrateUntil && now >= this.celebrateUntil) {
      this.celebrateUntil = 0;
      this.syncHud();
    }
    if (this.banners.length) {
      const latest = this.banners.at(-1);
      this.banners = this.banners.filter((b) => now - b.t0 < b.life);
      if (this.banners.at(-1) !== latest) this.syncHud();
    }
    this.shake = Math.max(0, this.shake - step * 2.2);
    const resting = this.phase === "idle" && this.overlay === "none" && this.aimMode === "none";
    if (this.reducedMotion || this.overlay !== "none" || this.phase === "bonus") {
      this.emotions.wake(now);
    } else {
      this.emotions.update(now,this.grid,resting && !this.pointer && this.selected===null,i=>{
        const r=Math.floor(i/N),c=i%N;
        return !!this.hint?.includes(i) || this.ice[r][c]>0 || !!this.honey[r][c] || !!this.bubbles[r][c] || this.chains[r][c] ||
          this.portals.some(({enter,exit})=>(enter.r===r && enter.c===c)||(exit.r===r && exit.c===c));
      });
    }
    if (resting && !this.reducedMotion) {
      this.idleMotion.update(now,this.grid,i=>this.selected===i || !!this.hint?.includes(i));
    }
    if (this.phase !== "idle" || this.aimMode !== "none") {
      this.hint = null;
    } else if (!this.hint && !this.pointer && this.selected === null &&
        ((this.mode === "level" && this.moves <= 3 && !this.goalsDone()) || now - this.lastAction > 5000)) {
      this.hint = this.findHint();
      this.syncHud();
    }
  }

  drawPiece(ctx: CanvasRenderingContext2D, p: Piece, now: number, cell: { r: number; c: number }): void {
    const pos = this.pos.get(p.id);
    if (!pos) return;
    let x = (pos.x + 0.5) * CELL;
    let y = (pos.y + 0.5) * CELL;
    const seed = (p.id * 37) % 100;
    const breath = this.reducedMotion ? 1 : 1 + 0.012 * Math.sin(now / 520 + seed);
    let sx = breath;
    let sy = breath;
    if (p.sp === "heart") {
      const beat = 0.5 + 0.5 * Math.sin(now / 240 + seed);
      sx *= 1 + 0.04 * beat;
      sy *= 1 + 0.04 * beat;
    } else if (p.sp === "rainbow") {
      const twinkle = 1 + 0.035 * (0.5 + 0.5 * Math.sin(now / 280 + seed));
      sx *= twinkle;
      sy *= twinkle;
    }
    let alpha = 1;
    let landY = 0;
    if (p.sq >= 0 && p.popAt < 0 && !this.reducedMotion) {
      const q = (now - p.sq) / 380;
      if (q >= 0 && q < 1) {
        const k = Math.sin(q * Math.PI * 2.4) * Math.exp(-q * 3.4) * 0.24;
        sx += k;
        sy -= k;
        landY = Math.max(0, k) * CELL * 0.12;
      }
    }
    if (p.appearAt >= 0) {
      const q = (now - p.appearAt) / 320;
      if (q < 1) {
        const s = Math.max(0.05, easeOutBack(clamp(q, 0, 1)));
        sx *= s;
        sy *= s;
      }
    }
    const popping = p.popAt >= 0;
    let popQ = 0, angle = 0;
    if (popping) {
      const bonus = this.phase === "bonus";
      popQ = clamp((now - p.popAt) / (bonus ? BONUS_POP_MS : POP_MS), 0, 1);
      const pose = popPose(popQ, y, seed, this.reducedMotion, bonus);
      if (!this.reducedMotion) drawTakeoff(ctx, x, y, popQ);
      sx *= pose.x;
      sy *= pose.y;
      landY += pose.offset;
      angle = pose.angle;
      alpha = pose.alpha;
    }
    const happy = popping && popQ >= .29;
    const cellIndex = cell.r * N + cell.c;
    const selected = this.selected === cellIndex && this.phase === "idle";
    const live = !this.reducedMotion && !popping && this.phase === "idle" &&
      this.aimMode === "none" && this.overlay === "none";
    const hinted = !!this.hint?.includes(cellIndex);
    const reaction = !this.reducedMotion && !popping && !selected && p.t>=0 && this.aimMode==="none" &&
      this.overlay==="none" && (this.phase==="busy" || live) ? this.emotions.current(p.id,now) : undefined;
    const social = this.partyAt !== null && !this.reducedMotion && p.t>=0 && !popping
      ? victoryPose(now-this.partyAt,cell.r,cell.c)
      : live && !selected && !hinted && !reaction ? this.emotions.neighbours.pose(p.id,cellIndex,now) : undefined;
    const idle = live && !selected && !hinted && !reaction && !social ? this.idleMotion.pose(p.id,now) : undefined;
    const blink = popping ? popQ < .29 : idle === "blink";
    const age = now - this.selectedAt;
    const hop = live && selected && p.t >= 0 && age >= 0 && age < HOP_MS ? selectHop(age,cell.r) : null;
    if (hinted && !reaction && !selected && !popping && !this.reducedMotion) {
      const k = 0.08 * (0.5 + 0.5 * Math.sin(now / 160));
      sx += k;
      sy += k;
      y -= 2 * (0.5 + 0.5 * Math.sin(now / 160));
    }
    const size = CELL - 7;
    const half = size / 2;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(x, y + landY);
    if (angle) ctx.rotate(angle);
    ctx.scale(sx, sy);

    if (p.sp === "row" || p.sp === "col") {
      drawPulseHalo(ctx, half, size, now, seed, "#FFFFFF", "#FF8FB5");
    } else if (p.sp === "heart") {
      drawPulseHalo(ctx, half, size, now, seed, "#FFD27A", "#FF7AA8");
    } else if (p.sp === "rainbow") {
      drawRainbowStarburst(ctx, half, now);
      drawPulseHalo(ctx, half, size, now, seed, "#FFFFFF", "#C9A8FF");
    }
    // The lacquered square is a visual cue reserved for power-ups.
    if (p.sp !== "none") drawTile(ctx, p.sp === "rainbow" ? 6 : p.t);

    if (p.sp === "row" || p.sp === "col") {
      ctx.save();
      rr(ctx, -half, -half, size, size, 13);
      ctx.clip();
      const wash = ctx.createRadialGradient(0, 0, half * 0.2, 0, 0, half * 1.15);
      wash.addColorStop(0, "rgba(255,255,255,0.08)");
      wash.addColorStop(0.72, "rgba(255,214,232,0.18)");
      wash.addColorStop(1, "rgba(255,143,181,0.42)");
      ctx.fillStyle = wash;
      ctx.fillRect(-half, -half, size, size);
      ctx.restore();
      drawStripeCandyBands(ctx, half, size, now, p.sp === "row");
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = "#FFFFFF";
      rr(ctx, -half + 0.6, -half + 0.6, size - 1.2, size - 1.2, 12.5);
      ctx.stroke();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = "#FF7EAE";
      rr(ctx, -half + 2.4, -half + 2.4, size - 4.8, size - 4.8, 11);
      ctx.stroke();
      const flow = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now / 280 + seed));
      ctx.globalAlpha *= flow;
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = "#FFE08A";
      rr(ctx, -half + 0.2, -half + 0.2, size - 0.4, size - 0.4, 13);
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, alpha);
    } else if (p.sp === "heart") {
      const pulse = 0.5 + 0.5 * Math.sin(now / 220 + seed);
      ctx.save();
      rr(ctx, -half, -half, size, size, 13);
      ctx.clip();
      const wash = ctx.createRadialGradient(0, 0, half * 0.15, 0, 0, half * 1.2);
      wash.addColorStop(0, "rgba(255,255,255,0.1)");
      wash.addColorStop(0.7, "rgba(255,196,168,0.22)");
      wash.addColorStop(1, "rgba(255,122,168,0.4)");
      ctx.fillStyle = wash;
      ctx.fillRect(-half, -half, size, size);
      ctx.restore();
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = "#FFFFFF";
      rr(ctx, -half + 0.5, -half + 0.5, size - 1, size - 1, 12.5);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255,111,156," + (0.75 + 0.25 * pulse).toFixed(3) + ")";
      rr(ctx, -half + 2.5, -half + 2.5, size - 5, size - 5, 11);
      ctx.stroke();
      ctx.globalAlpha *= 0.55 + 0.45 * pulse;
      ctx.strokeStyle = "#FFD27A";
      ctx.lineWidth = 2.2;
      rr(ctx, -half - 0.4, -half - 0.4, size + 0.8, size + 0.8, 13.5);
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, alpha);
    } else if (p.sp === "rainbow") {
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = "#FFFFFF";
      rr(ctx, -half + 0.5, -half + 0.5, size - 1, size - 1, 12.5);
      ctx.stroke();
      const rim = ctx.createLinearGradient(-half, -half, half, half);
      rim.addColorStop(0, "#FF9EC4");
      rim.addColorStop(0.5, "#FFD27A");
      rim.addColorStop(1, "#8FD3FF");
      ctx.lineWidth = 2;
      ctx.strokeStyle = rim;
      rr(ctx, -half + 2.5, -half + 2.5, size - 5, size - 5, 11);
      ctx.stroke();
      const glow = 0.5 + 0.5 * Math.sin(now / 240 + seed);
      ctx.globalAlpha *= 0.55 + 0.45 * glow;
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = "#FFFFFF";
      rr(ctx, -half - 0.6, -half - 0.6, size + 1.2, size + 1.2, 13.5);
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, alpha);
    }

    // Keep the cell, selection border and obstacle overlays fixed under the hop.
    if (selected) {
      ctx.save();
      ctx.strokeStyle = "#fff4c6";
      ctx.lineWidth = 3.2;
      const k = this.reducedMotion ? 1 : 1 + 0.04 * Math.sin(now / 150);
      rr(ctx, -half * k - 1, -half * k - 1, size * k + 2, size * k + 2, 14);
      ctx.stroke();
      ctx.restore();
    }
    const R = CELL * .3;
    ctx.save();
    const worn = p.t >= 0 ? this.hooks.getWorn?.(p.t) ?? "none" : "none";
    const level = p.t >= 0 ? this.hooks.getPetLevel?.(p.t) ?? 1 : 1;
    if (social) moveSocial(ctx,social,p.t,worn,plushSize(R,level,p.sp!=="none"));
    else if (reaction) moveReaction(ctx,reaction,cell.r);
    if (hop) {
      drawHopAccents(ctx,0,0,hop);
      ctx.translate(0,hop.offset);
      ctx.rotate(hop.angle);
      ctx.scale(hop.x,hop.y);
    }
    if (p.sp === "rainbow") drawRainbowStar(ctx, R * 1.05, now, blink);
    else {
      // Neighbours turn toward the tapped toy, never across a row boundary.
      const watching = live && this.selected !== null &&
        Math.floor(this.selected / N) === cell.r ? this.selected - cellIndex : 0;
      const look = watching === 1 ? "right" : watching === -1 ? "left" : undefined;
      drawAnimal(ctx, p.t, R, blink, happy, {
        accessory: worn,
        special: p.sp !== "none",
        selected,
        pose: hop?.frame ?? social?.frame ?? reaction?.frame ?? look ?? idle,
        stage: level,
      });
    }
    ctx.restore();

    if (reaction) drawReaction(ctx,reaction);
    if (cell) {
      if (this.honey[cell.r][cell.c]) drawHoneyOverlay(ctx, half);
      if (this.ice[cell.r][cell.c] > 0) drawIceOverlay(ctx, half, this.ice[cell.r][cell.c]);
      if (this.bubbles[cell.r][cell.c]) drawBubbleOverlay(ctx, half, now);
      if (this.chains[cell.r][cell.c] || p.chained) drawChainOverlay(ctx, half);
    }

    if (p.sp === "row") {
      drawCandyArrow(ctx, -half + 0.4, 0, "left", 11.2, now, seed);
      drawCandyArrow(ctx, half - 0.4, 0, "right", 11.2, now, seed);
    } else if (p.sp === "col") {
      drawCandyArrow(ctx, 0, -half + 0.4, "up", 11.2, now, seed);
      drawCandyArrow(ctx, 0, half - 0.4, "down", 11.2, now, seed);
    } else if (p.sp === "heart") {
      drawHeartBadge(ctx, half * 0.56, -half * 0.58, 18.5, now, seed);
      drawOrbitSparkles(ctx, now, seed, 3, half * 0.98, ["#FFD27A", "#FF7AA8", "#FFFFFF"]);
    } else if (p.sp === "rainbow") {
      drawOrbitSparkles(ctx, now, seed, 4, half * 1.08, MACARON_RAINBOW);
    }
    ctx.restore();

    if (hinted && !popping && !selected) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,171,32," + (0.8 + 0.2 * Math.sin(now / 160)).toFixed(3) + ")";
      ctx.lineWidth = 3.5;
      rr(ctx, x - half - 1, y - half - 1, size + 2, size + 2, 14);
      ctx.stroke();
      ctx.restore();
    }
  }

  draw(ctx: CanvasRenderingContext2D, now: number): void {
    ctx.save();
    if (this.shake > 0 && !this.reducedMotion) ctx.translate(Math.sin(now * .087) * 3 * this.shake, Math.cos(now * .054) * 2 * this.shake);
    drawTray(ctx, chapterOf(this.level).id);
    ctx.save();
    rr(ctx, 0, 0, LOGICAL, LOGICAL, 22);
    ctx.clip();
    for (const b of this.beams) {
      if (this.reducedMotion) break;
      const q = clamp((now - b.t0 - b.delay) / 380, 0, 1);
      if (now - b.t0 < b.delay) continue;
      ctx.save();
      const fade = q < 0.2 ? q / 0.2 : 1 - (q - 0.2) / 0.8;
      const grow = easeOutCubic(clamp(q / 0.45, 0, 1));
      const w = CELL * (0.95 - 0.45 * q);
      const drawBand = (horizontal: boolean): void => {
        const len = LOGICAL * grow;
        ctx.save();
        ctx.globalAlpha = 0.62 * fade;
        ctx.fillStyle = b.color;
        if (horizontal) rr(ctx, b.x - len, b.y - w * 0.85, len * 2, w * 1.7, w);
        else rr(ctx, b.x - w * 0.85, b.y - len, w * 1.7, len * 2, w);
        ctx.fill();
        ctx.globalAlpha = 0.95 * fade;
        ctx.fillStyle = "#FFFFFF";
        if (horizontal) rr(ctx, b.x - len, b.y - w * 0.22, len * 2, w * 0.44, w);
        else rr(ctx, b.x - w * 0.22, b.y - len, w * 0.44, len * 2, w);
        ctx.fill();
        ctx.restore();
      };
      if (b.kind === "row" || b.kind === "cross") drawBand(true);
      if (b.kind === "col" || b.kind === "cross") drawBand(false);
      ctx.restore();
    }
    for (const rg of this.rings) {
      if (this.reducedMotion) break;
      if (now - rg.t0 < rg.delay) continue;
      const q = clamp((now - rg.t0 - rg.delay) / 640, 0, 1);
      const fade = q < 0.15 ? q / 0.15 : 1 - (q - 0.15) / 0.85;
      const rad = rg.r * easeOutCubic(q);
      ctx.save();
      ctx.globalAlpha = 0.8 * fade;
      ctx.strokeStyle = rg.style === "meteor" ? "#FFD27A" : rg.color;
      ctx.lineWidth = 6 * (1 - q) + 1.5;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      if (rg.style === "meteor" || rg.style === "rainbow") {
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 - q * 1.4;
          ctx.fillStyle = MACARON_RAINBOW[k % MACARON_RAINBOW.length];
          starPath(ctx, rg.x + Math.cos(a) * rad, rg.y + Math.sin(a) * rad, 7 * (1 - q * 0.4), 3.2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    // Lift jumping toys above their neighbours without reordering the grid.
    let lifted = false;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const p = this.grid[r][c];
      if (!p) continue;
      if (p.popAt >= 0) lifted = true;
      else this.drawPiece(ctx, p, now, { r, c });
    }
    if (lifted) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const p = this.grid[r][c];
      if (p && p.popAt >= 0) this.drawPiece(ctx, p, now, { r, c });
    }
    if (!this.reducedMotion && this.phase==="idle") this.emotions.neighbours.heart(ctx,now);
    // Portals belong to the board, not to the moving animal on top.
    for (const pair of this.portals) {
      for (const kind of ["in", "out"] as const) {
        const {r, c} = kind === "in" ? pair.enter : pair.exit;
        ctx.save();
        ctx.translate((c + .5) * CELL, (r + .5) * CELL);
        drawPortalMark(ctx, CELL / 2 - 2, kind, this.reducedMotion ? 0 : now);
        ctx.restore();
      }
    }

    // Keep the destination ring, but leave the toy's face clear in flight.
    const hopping = this.selected !== null && !this.reducedMotion && now-this.selectedAt < HOP_MS;
    if (!hopping && this.hint && this.phase === "idle" && this.overlay === "none" && this.aimMode === "none") {
      const [a, b] = this.hint;
      ctx.save();
      ctx.translate((this.cx(a) + this.cx(b)) / 2, (this.cy(a) + this.cy(b)) / 2);
      if (Math.abs(a - b) === N) ctx.rotate(Math.PI / 2);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(-7, -4);
      ctx.lineTo(-11, 0);
      ctx.lineTo(-7, 4);
      ctx.moveTo(-11, 0);
      ctx.lineTo(11, 0);
      ctx.moveTo(7, -4);
      ctx.lineTo(11, 0);
      ctx.lineTo(7, 4);
      ctx.strokeStyle = "#FFFDF5";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = "#C76509";
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.restore();
    }

    // Sample the existing particles evenly across the board on heavy clears.
    // The render budget must never influence the random sequence for drops.
    const stride = Math.max(1, Math.ceil(this.particles.length / (this.fusion ? 64 : 140)));
    for (let k = 0; !this.reducedMotion && k < this.particles.length; k += stride) {
      // Vary the offset within each group so a stride of 10 doesn't hide
      // every star when many identical bursts fire at the same instant.
      const offset = stride === 1 ? 0 : Math.floor(((k / stride) * .618034 % 1) * stride);
      const pt = this.particles[Math.min(k + offset, this.particles.length - 1)];
      if (pt.delay > 0) continue;
      if (pt.emitAt !== undefined) {
        if (pt.life <= 0) continue;
        ctx.save();
        ctx.globalAlpha = this.fusion ? .54 : stride > 1 ? .77 : 1;
        drawBurstParticle(ctx,pt);
        ctx.restore();
        continue;
      }
      const q = clamp(pt.life / pt.max, 0, 1);
      const grow = q < 0.18 ? easeOutBack(q / 0.18) : 1 - 0.45 * ((q - 0.18) / 0.82);
      ctx.save();
      ctx.globalAlpha = clamp((.85 - q) / .52, 0, 1) * (this.fusion ? .48 : .88);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.scale(Math.max(0.01, grow), Math.max(0.01, grow));
      ctx.fillStyle = pt.color;
      if (pt.kind === 0) {
        heartPath(ctx, 0, -pt.size * 0.4, pt.size * 1.4);
        ctx.fill();
      } else if (pt.kind === 1) {
        starPath(ctx, 0, 0, pt.size * 0.85, pt.size * 0.4);
        ctx.fill();
      } else if (pt.kind === 2) {
        sparklePath(ctx, 0, 0, pt.size * 0.85);
        ctx.fill();
      } else if (pt.kind === 3) {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.9, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 4) {
        rr(ctx, -pt.size * 0.55, -pt.size * 0.45, pt.size * 1.1, pt.size * 0.9, pt.size * 0.4);
        ctx.fill();
      } else {
        const rr4 = pt.size * (0.4 + 1.6 * easeOutCubic(q));
        ctx.globalAlpha *= 0.8 * (1 - q);
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 3 * (1 - q) + 0.8;
        ctx.beginPath();
        ctx.arc(0, 0, rr4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.fusion) drawFusion(ctx, this.fusion, now, this.reducedMotion);
    if (this.skillMarks) drawSkillMarks(ctx, this.skillMarks.cells, now - this.skillMarks.t0, this.reducedMotion);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const f of this.floats) {
      if (now < f.t0) continue;
      const q = clamp((now - f.t0) / f.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - q) / .4);
      const intro = !this.reducedMotion && q < 0.21 ? easeOutBack(q / 0.21) : 1;
      ctx.translate(f.x, Math.max(f.size * .64, f.y - (this.reducedMotion ? 0 : easeOutCubic(q) * 32)));
      if (!this.reducedMotion) ctx.rotate(f.tilt * (1 - q));
      ctx.scale(Math.max(0.01, intro), Math.max(0.01, intro));
      ctx.font = (f.style === "combo" ? 900 : 800) + " " + f.size + "px " + CUTE_FONT;
      ctx.lineJoin = "round";
      ctx.lineWidth = 7;
      ctx.strokeStyle = "#FFFFFF";
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.style === "combo" ? f.color : "#DF407F";
      ctx.fillText(f.text, 0, 0);
      if (f.style === "combo" && !this.reducedMotion) {
        const width = ctx.measureText(f.text).width / 2;
        for (const sign of [-1, 1]) {
          sparklePath(ctx, sign * (width + 10), sign * (-5), 8 * (1 - q));
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.fillStyle = "#FFB423";
          ctx.fill();
        }
      }
      ctx.restore();
    }
    if (!this.reducedMotion && now < this.confettiUntil) {
      for (let i = 0; i < 18; i++) {
        const q = 1 - (this.confettiUntil - now) / 1600;
        const x = ((i * 53) % LOGICAL) + Math.sin(now / 200 + i) * 10;
        const y = ((now / 8 + i * 30) % (LOGICAL + 40)) - 20;
        ctx.save();
        ctx.globalAlpha = 0.85 * (1 - q * 0.3);
        ctx.fillStyle = MACARON[i % MACARON.length];
        if (i % 2) heartPath(ctx, x, y, 8);
        else starPath(ctx, x, y, 6, 3);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.restore();
  }

  addSkillCharge(animals: number): void {
    if (animals <= 0 || this.overlay !== "none") return;
    const info = this.hooks.getCompanion?.();
    const level = info?.level ?? this.hooks.getPetLevel?.(info?.pet ?? 0) ?? 1;
    this.skillCharge = Math.min(SKILL_MAX, this.skillCharge + skillChargeGain(level, animals));
    this.hooks.onSkillCharge?.(this.skillCharge);
    this.syncHud();
  }

  setAim(mode: AimMode): void {
    if (this.overlay !== "none") return;
    if (this.phase !== "idle" && this.aimMode !== mode) return;
    this.aimMode = this.aimMode === mode ? "none" : mode;
    this.hint = null;
    this.pointer = null;
    this.lastAction = this.time;
    this.selected = null;
    this.syncHud(true);
  }

  cancelAim(): void {
    if (this.aimMode === "none") return;
    this.aimMode = "none";
    this.syncHud(true);
  }

  applyAim(cell: number, sfx: Sfx): void {
    const mode = this.aimMode;
    if (mode === "hammer") {
      const ok = this.hammerAt(cell, sfx);
      if (ok) {
        this.aimMode = "none";
        this.hooks.onItemUsed?.("hammer");
      }
      this.syncHud(true);
      return;
    }
    if (mode === "wand") {
      const ok = this.wandAt(cell, sfx);
      if (ok) {
        this.aimMode = "none";
        this.hooks.onItemUsed?.("wand");
      }
      this.syncHud(true);
      return;
    }
    this.syncHud(true);
  }

  playComboFeedback(at: number, gained: number, n: number, sx: number, sy: number, hit = this.combo): void {
    const big = hit >= 2 || n >= 8;
    const margin = big ? 72 : 46;
    const cxp = clamp(n ? sx / n : this.cx(at), margin, LOGICAL - margin);
    let cyp = clamp(n ? sy / n : this.cy(at), 42, LOGICAL - 30);
    // Avoid stamping two scores over each other in a vertical cascade.
    if (this.floats.some(f => Math.abs(f.x - cxp) < 78 && Math.abs(f.y - cyp) < 36)) {
      cyp += cyp < LOGICAL - 78 ? 42 : -44;
    }
    this.floats.push({
      x: cxp,
      y: cyp,
      text: "+" + gained,
      color: hit >= 7 || n > 30 ? "#B96804" : hit >= 4 || n >= 12 ? "#7744CC" : "#DC386E",
      t0: this.time + (this.reducedMotion ? 25 : (this.phase === "bonus" ? BONUS_POP_MS : POP_MS) * releaseAt),
      life: big ? 735 : 615,
      size: big ? Math.min(31, 22 + hit * 1.6 + (n >= 12 ? 3 : 0)) : 18,
      style: big ? "combo" : "score",
      tilt: big ? -.11 : 0,
    });
    if (this.combo >= 4 && this.combo <= 6) {
      for (let k = 0; k < 8 + this.combo; k++) {
        this.burst(at, MACARON[k % MACARON.length], 1, 1.25, "#FFE6F2", 0.01);
      }
    }
    if (hit >= 7) {
      if (!this.reducedMotion) this.shake = Math.max(this.shake, 0.62);
      this.celebrateUntil = this.time + 1400;
      this.confettiUntil = Math.max(this.confettiUntil, this.time + 1400);
      const word = COMBO_WORDS[Math.min(COMBO_WORDS.length - 1, hit - 2)];
      this.banner(word, hit + " 连击！", "#8E74E0", 1100);
      for (let k = 0; k < 22; k++) this.burst(at, MACARON[k % MACARON.length], 1, 1.9, "#FFE79A", 0.02);
    }
  }

  fxSnapshot(): { banners: string[]; floats: string[]; shake: number; combo: number; celebrate: boolean } {
    return {
      banners: this.banners.map((b) => b.text),
      floats: this.floats.map((f) => f.text),
      shake: this.shake,
      combo: this.combo,
      celebrate: this.celebrateUntil > this.time,
    };
  }

  hammerAt(cell: number, sfx: Sfx): boolean {
    if (this.phase !== "idle" || this.overlay !== "none") return false;
    this.resetFeedback();
    const r = Math.floor(cell / N);
    const c = cell % N;
    this.popBubble(r, c, sfx);
    this.clearHoney(r, c, sfx);
    this.unlockChain(r, c, sfx);
    this.hitIce(r, c, sfx);
    const p = this.grid[r][c];
    if (!p) {
      this.phase = "busy";
      this.after(80, () => this.settle(sfx));
      this.syncHud(true);
      this.hooks.onSettled?.();
      return true;
    }
    this.phase = "busy";
    this.combo = 1;
    const removed = new Set<number>([cell]);
    const kept = new Set<number>();
    const queue: number[] = [];
    if (p.sp !== "none") {
      queue.push(cell);
      const seen = new Set<number>();
      while (queue.length) {
        const k = queue.shift() as number;
        if (seen.has(k)) continue;
        seen.add(k);
        this.activate(k, removed, kept, queue, p.t, sfx);
      }
    }
    this.applyClear({ removed, kept }, sfx, cell);
    this.hooks.onSettled?.();
    return true;
  }

  wandAt(cell: number, sfx: Sfx): boolean {
    if (this.phase !== "idle" || this.overlay !== "none") return false;
    const r = Math.floor(cell / N);
    const c = cell % N;
    const p = this.grid[r][c];
    if (!p || p.sp !== "none" || p.chained) {
      sfx.play("invalid");
      this.syncHud(true);
      return false;
    }
    this.resetFeedback();
    p.sp = rand(3) === 0 ? "heart" : rand(2) === 0 ? "row" : "col";
    p.appearAt = this.time;
    sfx.play("special");
    this.hooks.onMatchStats?.({ animals: 0, specials: 1, combo: this.combo });
    this.syncHud(true);
    this.hooks.onSettled?.();
    return true;
  }

  shuffleBoard(sfx: Sfx): boolean {
    if (this.phase !== "idle" || this.overlay !== "none") return false;
    this.resetFeedback();
    this.reshuffle(sfx, "item");
    this.hooks.onSettled?.();
    return true;
  }

  openGift(sfx: Sfx): boolean {
    if (this.phase !== "idle" || this.overlay !== "none") return false;
    this.resetFeedback();
    const spots: number[] = [];
    for (let i = 0; i < N * N; i++) {
      const p = this.grid[Math.floor(i / N)][i % N];
      if (p && p.sp === "none" && !p.chained) spots.push(i);
    }
    if (spots.length < 1) {
      sfx.play("invalid");
      return false;
    }
    const kinds: Sp[] = ["row", "col", "heart", "rainbow"];
    let made = 0;
    while (spots.length && made < 2) {
      const idx = rand(spots.length);
      const cell = spots.splice(idx, 1)[0];
      const p = this.grid[Math.floor(cell / N)][cell % N];
      if (!p) continue;
      p.sp = kinds[rand(kinds.length)];
      p.appearAt = this.time;
      made++;
    }
    sfx.play("special");
    this.banner("幸运礼盒", "两颗特殊方块降临棋盘！", "#E0A100", 1200);
    this.hooks.onMatchStats?.({ animals: 0, specials: made, combo: this.combo });
    this.syncHud(true);
    this.hooks.onSettled?.();
    return made > 0;
  }

  placeSpecial(sp: Sp): boolean {
    const spots: number[] = [];
    for (let i = 0; i < N * N; i++) {
      const p = this.grid[Math.floor(i / N)][i % N];
      if (p && p.sp === "none" && !p.chained) spots.push(i);
    }
    if (!spots.length) return false;
    const cell = spots[rand(spots.length)];
    const p = this.grid[Math.floor(cell / N)][cell % N];
    if (!p) return false;
    this.skillMarks?.cells.push(cell);
    p.sp = sp;
    p.appearAt = this.time;
    return true;
  }

  blastCells(cells: number[], sfx: Sfx): void {
    this.skillMarks?.cells.push(...new Set(cells));
    const removed = new Set<number>();
    const kept = new Set<number>();
    const queue: number[] = [];
    for (const i of cells) this.clearPiece(i, removed, kept, queue);
    const seen = new Set<number>();
    while (queue.length) {
      const k = queue.shift() as number;
      if (seen.has(k)) continue;
      seen.add(k);
      const p = this.grid[Math.floor(k / N)][k % N];
      this.activate(k, removed, kept, queue, p?.t ?? -1, sfx);
    }
    this.phase = "busy";
    this.combo = Math.max(1, this.combo);
    this.applyClear({ removed, kept }, sfx, cells[0] ?? 0);
  }

  castCompanionSkill(sfx: Sfx): boolean {
    if (this.phase !== "idle" || this.overlay !== "none") return false;
    if (this.skillCharge < SKILL_MAX) {
      sfx.play("invalid");
      return false;
    }
    const info = this.hooks.getCompanion?.() ?? { pet: 0, level: 1, rare: null };
    this.resetFeedback();
    this.skillMarks = { cells: [], t0: this.time };
    this.hint = null;
    this.selected = null;
    this.lastAction = this.time;
    this.skillCharge = 0;
    this.hooks.onSkillCharge?.(0);
    sfx.play("cheer");
    const { name, description, boost } = companionSkill(info.pet, info.level);
    if (info.rare) {
      this.banner("稀有萌宠技能", "星光连消降临！", "#8E74E0", 1300);
      const cells: number[] = [];
      for (let i = 0; i < N * N; i++) cells.push(i);
      this.placeSpecial("heart");
      this.placeSpecial(rand(2) === 0 ? "row" : "col");
      const color = rand(6);
      const extra: number[] = [];
      for (let i = 0; i < N * N; i++) {
        const p = this.grid[Math.floor(i / N)][i % N];
        if (p && p.t === color) extra.push(i);
      }
      this.blastCells(extra.slice(0, 10 + boost * 4), sfx);
      this.hooks.onSettled?.();
      return true;
    }
    if (info.pet === 0) {
      this.placeSpecial(rand(2) === 0 ? "row" : "col");
      this.placeSpecial(rand(2) === 0 ? "row" : "col");
      if (boost) this.placeSpecial("heart");
      this.banner(name, description, "#FF8FB1", 1200);
      this.syncHud(true);
      this.hooks.onSettled?.();
      return true;
    }
    if (info.pet === 1) {
      let bestR = 0;
      let bestC = 0;
      let best = -1;
      for (let r = 0; r < N; r++) {
        let n = 0;
        for (let c = 0; c < N; c++) {
          const p = this.grid[r][c];
          if (p && this.goals.some((g) => g.kind === "animal" && g.t === p.t && g.n > 0)) n++;
        }
        if (n > best) {
          best = n;
          bestR = r;
        }
      }
      best = -1;
      for (let c = 0; c < N; c++) {
        let n = 0;
        for (let r = 0; r < N; r++) {
          const p = this.grid[r][c];
          if (p && this.goals.some((g) => g.kind === "animal" && g.t === p.t && g.n > 0)) n++;
        }
        if (n > best) {
          best = n;
          bestC = c;
        }
      }
      const cells: number[] = [];
      for (let k = 0; k < N; k++) {
        cells.push(bestR * N + k);
        cells.push(k * N + bestC);
      }
      this.banner(name, "横扫一整行和一整列！", "#F2B98A", 1200);
      this.blastCells(cells, sfx);
      this.hooks.onSettled?.();
      return true;
    }
    if (info.pet === 2) {
      const rad = boost ? 2 : 1;
      let br = rad;
      let bc = rad;
      let best = -1;
      for (let r = rad; r < N - rad; r++)
        for (let c = rad; c < N - rad; c++) {
          let n = 0;
          for (let y = r - rad; y <= r + rad; y++)
            for (let x = c - rad; x <= c + rad; x++) {
              const piece = this.grid[y][x];
              if (this.ice[y][x] || this.honey[y][x] || this.bubbles[y][x] || this.chains[y][x]) n += 3;
              if (piece && this.goals.some((g) => g.kind === "animal" && g.n > 0 && g.t === piece.t)) n++;
            }
          if (n > best) {
            best = n;
            br = r;
            bc = c;
          }
        }
      const cells: number[] = [];
      for (let y = br - rad; y <= br + rad; y++)
        for (let x = bc - rad; x <= bc + rad; x++) cells.push(y * N + x);
      this.banner(name, boost ? "甜蜜 5×5 大范围开花！" : "甜蜜 3×3 大范围开花！", "#D2A77E", 1200);
      this.blastCells(cells, sfx);
      this.hooks.onSettled?.();
      return true;
    }
    if (info.pet === 3) {
      const targets: number[] = [];
      const obstacles: number[] = [];
      const other: number[] = [];
      for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++) {
          const p = this.grid[r][c];
          if (!p) continue;
          const cell = r * N + c;
          if (this.goals.some((g) => g.kind === "animal" && g.n > 0 && g.t === p.t)) targets.push(cell);
          else if (this.ice[r][c] || this.honey[r][c] || this.bubbles[r][c] || this.chains[r][c]) obstacles.push(cell);
          else other.push(cell);
        }
      const cells = [...targets, ...obstacles];
      while (cells.length < 5 + boost && other.length) cells.push(other.splice(rand(other.length), 1)[0]);
      this.banner(name, "小蛙跳过的格子一起消除！", "#9CD79A", 1200);
      this.blastCells(cells.slice(0, 5 + boost), sfx);
      this.hooks.onSettled?.();
      return true;
    }
    if (info.pet === 4) {
      this.placeSpecial("rainbow");
      if (boost) this.placeSpecial("rainbow");
      this.banner(name, description, "#EED27A", 1200);
      this.syncHud(true);
      this.hooks.onSettled?.();
      return true;
    }
    const counts = new Array<number>(6).fill(0);
    for (let i = 0; i < N * N; i++) {
      const p = this.grid[Math.floor(i / N)][i % N];
      if (p) counts[p.t]++;
    }
    const color = counts.indexOf(Math.max(...counts));
    const cells: number[] = [];
    for (let i = 0; i < N * N && cells.length < 6 + boost * 2; i++) {
      const p = this.grid[Math.floor(i / N)][i % N];
      if (p && p.t === color) cells.push(i);
    }
    this.banner(name, "同色萌宠一起连爆！", "#BCAAEF", 1200);
    this.blastCells(cells, sfx);
    this.hooks.onSettled?.();
    return true;
  }
}
