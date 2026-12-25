import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { useGrokTheme } from "./theme";

// ---------------- Types ----------------
type Sp = "none" | "row" | "col" | "heart" | "rainbow";
type Mode = "level" | "relax";
type Phase = "idle" | "busy" | "over";
type Overlay = "none" | "win" | "lose" | "allclear";
interface Piece {
  id: number;
  t: number;
  sp: Sp;
  popAt: number;
  appearAt: number;
  sq: number;
}
interface Tween {
  a: number;
  b: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  t0: number;
  dur: number;
}
interface Particle {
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
interface FloatText {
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
interface Beam {
  kind: "row" | "col" | "cross";
  x: number;
  y: number;
  color: string;
  t0: number;
  delay: number;
}
interface Ring {
  x: number;
  y: number;
  r: number;
  color: string;
  t0: number;
  style: "heart" | "rainbow" | "soft";
  delay: number;
}
interface Banner {
  text: string;
  sub: string;
  t0: number;
  life: number;
  color: string;
}
interface Group {
  cells: number[];
  s5: number[];
  s4: number[];
  inter: number[];
}
interface ClearResult {
  removed: Set<number>;
  kept: Set<number>;
}
interface Hud {
  level: number;
  score: number;
  moves: number;
  combo: number;
  goals: number[];
  goalScore: number;
  best: number;
  overlay: Overlay;
}
interface LevelDef {
  moves: number;
  score: number;
  goals: { t: number; n: number }[];
}
interface Palette {
  tile: string;
  tileEdge: string;
  face: string;
  ear: string;
  inner: string;
  accent: string;
  name: string;
}
type Grid = (Piece | null)[][];
type SoundName =
  | "select"
  | "swap"
  | "invalid"
  | "pop"
  | "special"
  | "coop"
  | "drop"
  | "win"
  | "lose"
  | "shuffle";

// ---------------- Constants ----------------
const N = 8;
const LOGICAL = 400;
const CELL = LOGICAL / N;
const POP_MS = 340;
const CUTE_FONT = "'ui-rounded', 'Hiragino Maru Gothic ProN', 'Yuanti SC', 'YouYuan', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif";
const MACARON = ["#FFB3CC", "#FFD1A8", "#F3C79A", "#BDE8B0", "#FFE79A", "#D3C4FA"];
const COMBO_WORDS = ["噗叽~", "好甜!", "贴贴!", "超萌连击!", "甜度爆表!"];

const PALETTES: Palette[] = [
  { tile: "#FFD6E3", tileEdge: "#F6A9C3", face: "#FFF5F8", ear: "#FFF5F8", inner: "#FFA8C6", accent: "#E85C86", name: "草莓小兔" },
  { tile: "#FFE3C9", tileEdge: "#F2B98A", face: "#FFF6EA", ear: "#FFF6EA", inner: "#FFC29E", accent: "#D9824C", name: "奶油小猫" },
  { tile: "#F1D6B8", tileEdge: "#D2A77E", face: "#C98E5C", ear: "#C98E5C", inner: "#F4CFA4", accent: "#8A5430", name: "蜂蜜小熊" },
  { tile: "#D3F2D0", tileEdge: "#9CD79A", face: "#A9E39C", ear: "#A9E39C", inner: "#D8F5C8", accent: "#3F8A45", name: "抹茶小蛙" },
  { tile: "#FFF3B8", tileEdge: "#EED27A", face: "#FFE58A", ear: "#FFE58A", inner: "#FFF4C2", accent: "#E89A2E", name: "柠檬小鸭" },
  { tile: "#E3DAFB", tileEdge: "#BCAAEF", face: "#C4B2F4", ear: "#C4B2F4", inner: "#FFF3F7", accent: "#6E55B8", name: "芋泥小狐" },
];

const LEVELS: LevelDef[] = [
  { moves: 20, score: 1500, goals: [{ t: 0, n: 12 }] },
  { moves: 22, score: 2200, goals: [{ t: 1, n: 14 }, { t: 4, n: 12 }] },
  { moves: 24, score: 3000, goals: [{ t: 2, n: 16 }, { t: 5, n: 14 }] },
  { moves: 24, score: 3800, goals: [{ t: 3, n: 18 }, { t: 0, n: 14 }] },
  { moves: 26, score: 4600, goals: [{ t: 4, n: 18 }, { t: 1, n: 16 }, { t: 2, n: 12 }] },
  { moves: 28, score: 5600, goals: [{ t: 5, n: 20 }, { t: 3, n: 16 }, { t: 0, n: 14 }] },
];

function levelDef(level: number): LevelDef {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  const k = level - LEVELS.length;
  const a = (level * 7) % 6;
  const b = (a + 2) % 6;
  const c = (a + 4) % 6;
  return {
    moves: Math.max(18, 28 - Math.floor(k / 3)),
    score: 5600 + k * 700,
    goals: [
      { t: a, n: 20 + Math.min(k, 8) },
      { t: b, n: 16 + Math.min(k, 6) },
      { t: c, n: 14 + Math.min(k, 6) },
    ],
  };
}

const rand = (n: number): number => Math.floor(Math.random() * n);
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const easeOutCubic = (p: number): number => 1 - Math.pow(1 - p, 3);
const easeInOut = (p: number): number => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
function easeOutBack(p: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}
function easeOutBounce(p: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (p < 1 / d1) return n1 * p * p;
  if (p < 2 / d1) return n1 * (p -= 1.5 / d1) * p + 0.75;
  if (p < 2.5 / d1) return n1 * (p -= 2.25 / d1) * p + 0.9375;
  return n1 * (p -= 2.625 / d1) * p + 0.984375;
}

// ---------------- Audio ----------------
type ToneOpts = {
  f: number;
  to?: number;
  mid?: number;
  at?: number;
  dur: number;
  type?: OscillatorType;
  vol: number;
  attack?: number;
  lp?: number;
  bp?: number;
  q?: number;
  vib?: number;
  vibRate?: number;
  dest?: AudioNode;
};

class Sfx {
  ctx: AudioContext | null = null;
  muted = false;
  master: GainNode | null = null;
  noiseBuf: AudioBuffer | null = null;
  lastCry = -10;
  lastDrop = -10;
  lastFx = -10;

  ensure(): void {
    if (!this.ctx) {
      try {
        const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const Ctor = w.AudioContext ?? w.webkitAudioContext;
        if (Ctor) this.ctx = new Ctor();
      } catch {
        this.ctx = null;
      }
    }
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.master) {
      try {
        // gentle master bus: soft low-pass keeps everything round and never harsh
        const master = ctx.createGain();
        master.gain.value = 0.9;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 6200;
        lp.Q.value = 0.5;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.004;
        comp.release.value = 0.18;
        master.connect(lp);
        lp.connect(comp);
        comp.connect(ctx.destination);
        this.master = master;
      } catch {
        this.master = null;
      }
    }
    if (ctx.state === "suspended") {
      try {
        const p = ctx.resume() as Promise<void> | undefined;
        if (p && typeof p.catch === "function") p.catch(() => undefined);
      } catch {
        // ignore
      }
    }
  }

  private out(): AudioNode | null {
    if (!this.ctx) return null;
    return this.master ?? this.ctx.destination;
  }

  /** Soft enveloped oscillator with optional glide, vibrato and low/band-pass filtering. */
  tone(o: ToneOpts): void {
    const ctx = this.ctx;
    const out = this.out();
    if (!ctx || !out || this.muted) return;
    try {
      const t0 = ctx.currentTime + (o.at ?? 0);
      const dur = Math.max(0.03, o.dur);
      const osc = ctx.createOscillator();
      osc.type = o.type ?? "sine";
      osc.frequency.setValueAtTime(Math.max(20, o.f), t0);
      if (o.mid) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.mid), t0 + dur * 0.45);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to ?? o.mid), t0 + dur);
      } else if (o.to) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + dur);
      }
      const gain = ctx.createGain();
      const atk = Math.min(o.attack ?? 0.012, dur * 0.5);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol), t0 + atk);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      let node: AudioNode = osc;
      if (o.bp) {
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = o.bp;
        bp.Q.value = o.q ?? 2;
        node.connect(bp);
        node = bp;
      }
      if (o.lp) {
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = o.lp;
        lp.Q.value = 0.7;
        node.connect(lp);
        node = lp;
      }
      node.connect(gain);
      gain.connect(o.dest ?? out);
      if (o.vib) {
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.value = o.vibRate ?? 6;
        lg.gain.setValueAtTime(0.0001, t0);
        lg.gain.linearRampToValueAtTime(o.vib, t0 + dur * 0.4);
        lfo.connect(lg);
        lg.connect(osc.frequency);
        lfo.start(t0);
        lfo.stop(t0 + dur + 0.05);
      }
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // audio is best-effort
    }
  }

  /** Filtered noise puff (soft whoosh / airy sparkle). */
  noise(at: number, dur: number, vol: number, from: number, to: number, type: BiquadFilterType = "bandpass", q = 1.2): void {
    const ctx = this.ctx;
    const out = this.out();
    if (!ctx || !out || this.muted) return;
    try {
      if (!this.noiseBuf) {
        const len = Math.floor(ctx.sampleRate * 1.2);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
      }
      const t0 = ctx.currentTime + at;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = ctx.createBiquadFilter();
      flt.type = type;
      flt.Q.value = q;
      flt.frequency.setValueAtTime(from, t0);
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(flt);
      flt.connect(gain);
      gain.connect(out);
      src.start(t0);
      src.stop(t0 + dur + 0.05);
    } catch {
      // audio is best-effort
    }
  }

  /** Music-box / celesta like note: sine fundamental + soft bell partials. */
  musicBox(f: number, at: number, vol = 0.09, dur = 0.5): void {
    this.tone({ f, at, dur, type: "sine", vol, attack: 0.006, lp: 5000 });
    this.tone({ f: f * 2, at, dur: dur * 0.62, type: "sine", vol: vol * 0.28, attack: 0.004 });
    this.tone({ f: f * 4.02, at, dur: dur * 0.32, type: "sine", vol: vol * 0.08, attack: 0.003 });
  }

  /** Tiny fairy wind-chime sparkle. */
  chime(f: number, at: number, vol = 0.035): void {
    this.tone({ f, at, dur: 0.58, type: "sine", vol, attack: 0.004 });
    this.tone({ f: f * 2.76, at, dur: 0.32, type: "sine", vol: vol * 0.35, attack: 0.003 });
  }

  /** Soft bubble "啵/噗叽": slightly slower downward-then-up pitch blip with a rounded body. */
  bubble(f: number, at: number, vol = 0.12): void {
    this.tone({ f: f * 0.7, mid: f * 1.35, to: f * 0.95, at, dur: 0.2, type: "sine", vol, attack: 0.012, lp: 2600 });
    this.tone({ f: f * 1.6, to: f * 2.2, at: at + 0.03, dur: 0.12, type: "sine", vol: vol * 0.25, attack: 0.008 });
  }

  // ---------- cute animal voices ----------
  /** 奶油小猫: soft "喵~" with formant filters, gentle rise then a little fall. */
  private meow(at: number): void {
    const ctx = this.ctx;
    const out = this.out();
    if (!ctx || !out || this.muted) return;
    try {
      const t0 = ctx.currentTime + at;
      const dur = 0.52;
      const src = ctx.createOscillator();
      src.type = "sawtooth";
      // pitch: soft start -> rounded rise -> hold -> gentle fall
      src.frequency.setValueAtTime(560, t0);
      src.frequency.exponentialRampToValueAtTime(640, t0 + 0.09);
      src.frequency.exponentialRampToValueAtTime(880, t0 + 0.22);
      src.frequency.exponentialRampToValueAtTime(820, t0 + 0.34);
      src.frequency.exponentialRampToValueAtTime(690, t0 + dur);
      const vib = ctx.createOscillator();
      const vibG = ctx.createGain();
      vib.frequency.value = 5.5;
      vibG.gain.setValueAtTime(0, t0);
      vibG.gain.linearRampToValueAtTime(14, t0 + 0.28);
      vib.connect(vibG);
      vibG.connect(src.frequency);
      // formants sweeping from "ee" toward "ah-ow" give the vowel of a meow
      const f1 = ctx.createBiquadFilter();
      f1.type = "bandpass";
      f1.Q.value = 4.5;
      f1.frequency.setValueAtTime(700, t0);
      f1.frequency.exponentialRampToValueAtTime(1150, t0 + 0.22);
      f1.frequency.exponentialRampToValueAtTime(760, t0 + dur);
      const f2 = ctx.createBiquadFilter();
      f2.type = "bandpass";
      f2.Q.value = 5;
      f2.frequency.setValueAtTime(2100, t0);
      f2.frequency.exponentialRampToValueAtTime(2500, t0 + 0.22);
      f2.frequency.exponentialRampToValueAtTime(1900, t0 + dur);
      const g2 = ctx.createGain();
      g2.gain.value = 0.55;
      const soft = ctx.createBiquadFilter();
      soft.type = "lowpass";
      soft.frequency.value = 3600;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.exponentialRampToValueAtTime(0.05, t0 + 0.07);
      env.gain.exponentialRampToValueAtTime(0.2, t0 + 0.2);
      env.gain.setValueAtTime(0.2, t0 + 0.34);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f1);
      src.connect(f2);
      f1.connect(soft);
      f2.connect(g2);
      g2.connect(soft);
      soft.connect(env);
      env.connect(out);
      // a pure sine body keeps it sweet and round
      const body = ctx.createOscillator();
      body.type = "sine";
      body.frequency.setValueAtTime(560, t0);
      body.frequency.exponentialRampToValueAtTime(880, t0 + 0.22);
      body.frequency.exponentialRampToValueAtTime(820, t0 + 0.34);
      body.frequency.exponentialRampToValueAtTime(690, t0 + dur);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t0);
      bg.gain.exponentialRampToValueAtTime(0.07, t0 + 0.2);
      bg.gain.setValueAtTime(0.07, t0 + 0.34);
      bg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      body.connect(bg);
      bg.connect(out);
      src.start(t0);
      vib.start(t0);
      body.start(t0);
      src.stop(t0 + dur + 0.05);
      vib.stop(t0 + dur + 0.05);
      body.stop(t0 + dur + 0.05);
    } catch {
      // audio is best-effort
    }
  }

  /** 柠檬小鸭: squeaky rubber-duck "嘎~". */
  private quack(at: number): void {
    const ctx = this.ctx;
    const out = this.out();
    if (!ctx || !out || this.muted) return;
    try {
      for (let k = 0; k < 2; k++) {
        const t0 = ctx.currentTime + at + k * 0.22;
        const dur = k === 0 ? 0.2 : 0.24;
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(k === 0 ? 520 : 560, t0);
        osc.frequency.exponentialRampToValueAtTime(k === 0 ? 700 : 760, t0 + 0.05);
        osc.frequency.exponentialRampToValueAtTime(k === 0 ? 470 : 430, t0 + dur);
        const nasal = ctx.createBiquadFilter();
        nasal.type = "bandpass";
        nasal.frequency.value = 1500;
        nasal.Q.value = 3.2;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 2800;
        // fast tremolo gives the reedy "squeeze" texture, kept gentle
        const trem = ctx.createGain();
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.value = 28;
        lg.gain.value = 0.35;
        trem.gain.value = 0.65;
        lfo.connect(lg);
        lg.connect(trem.gain);
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.exponentialRampToValueAtTime(k === 0 ? 0.2 : 0.17, t0 + 0.028);
        env.gain.setValueAtTime(k === 0 ? 0.2 : 0.17, t0 + dur * 0.55);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(nasal);
        nasal.connect(lp);
        lp.connect(trem);
        trem.connect(env);
        env.connect(out);
        osc.start(t0);
        lfo.start(t0);
        osc.stop(t0 + dur + 0.04);
        lfo.stop(t0 + dur + 0.04);
      }
    } catch {
      // audio is best-effort
    }
  }

  /** 抹茶小蛙: bouncy "啵呱". */
  private ribbit(at: number): void {
    this.bubble(420, at, 0.13);
    const a = at + 0.14;
    this.tone({ f: 300, mid: 380, to: 250, at: a, dur: 0.32, type: "triangle", vol: 0.13, attack: 0.02, bp: 900, q: 2.2, vib: 22, vibRate: 24, lp: 2200 });
    this.tone({ f: 600, mid: 760, to: 500, at: a, dur: 0.28, type: "sine", vol: 0.04, attack: 0.02 });
  }

  /** 草莓小兔: light hopping "啾叽". */
  private bunny(at: number): void {
    this.tone({ f: 1200, to: 1900, at, dur: 0.15, type: "sine", vol: 0.1, attack: 0.014 });
    this.tone({ f: 1500, mid: 2100, to: 1700, at: at + 0.16, dur: 0.2, type: "sine", vol: 0.09, attack: 0.016 });
    this.tone({ f: 2400, to: 3200, at: at + 0.16, dur: 0.14, type: "sine", vol: 0.025, attack: 0.012 });
  }

  /** 蜂蜜小熊: warm, chubby "唔姆". */
  private bear(at: number): void {
    this.tone({ f: 230, mid: 270, to: 210, at, dur: 0.52, type: "triangle", vol: 0.16, attack: 0.07, lp: 900, vib: 6, vibRate: 5 });
    this.tone({ f: 460, mid: 540, to: 420, at: at + 0.03, dur: 0.44, type: "sine", vol: 0.05, attack: 0.07, lp: 1200 });
    this.tone({ f: 180, to: 150, at: at + 0.32, dur: 0.24, type: "sine", vol: 0.08, attack: 0.04, lp: 700 });
  }

  /** 芋泥小狐: sweet nimble "嘤呜" with a bell overtone. */
  private fox(at: number): void {
    this.tone({ f: 880, mid: 1180, to: 980, at, dur: 0.48, type: "sine", vol: 0.1, attack: 0.04, vib: 12, vibRate: 7 });
    this.tone({ f: 1320, mid: 1760, to: 1470, at, dur: 0.42, type: "triangle", vol: 0.025, attack: 0.04, lp: 4000 });
    this.chime(2637, at + 0.3, 0.03);
  }

  /** Preview the cream-cat meow with a light ding, used by the sound prompt. */
  previewCreamCat(): void {
    this.ensure();
    this.muted = false;
    this.meow(0.02);
    this.musicBox(1760, 0.16, 0.09, 0.55);
    this.chime(2349, 0.28, 0.038);
  }

  /** Play one cute voice for the main animal of a clear; throttled so voices never pile up. */
  cry(t: number): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    if (now - this.lastCry < 0.35) return;
    this.lastCry = now;
    const at = 0.03;
    switch (t) {
      case 0:
        this.bunny(at);
        break;
      case 1:
        this.meow(at);
        break;
      case 2:
        this.bear(at);
        break;
      case 3:
        this.ribbit(at);
        break;
      case 4:
        this.quack(at);
        break;
      case 5:
        this.fox(at);
        break;
      default:
        this.chime(2093, at, 0.05);
        break;
    }
  }

  /** Special-piece activation sounds, lightly throttled. */
  fx(kind: "stripe" | "heart" | "rainbow"): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    if (now - this.lastFx < 0.12) return;
    this.lastFx = now;
    if (kind === "stripe") {
      // sweet "嗖叮" swoosh + ding
      this.noise(0, 0.36, 0.05, 900, 3800, "bandpass", 1.4);
      this.tone({ f: 700, to: 1800, dur: 0.28, type: "sine", vol: 0.06, attack: 0.03 });
      this.musicBox(1568, 0.16, 0.08, 0.56);
    } else if (kind === "heart") {
      // fluffy "嘭噗~" + cute ding-dong
      this.tone({ f: 260, to: 120, dur: 0.32, type: "sine", vol: 0.18, attack: 0.014, lp: 1200 });
      this.bubble(520, 0.08, 0.1);
      this.musicBox(1318.5, 0.14, 0.08, 0.56);
      this.musicBox(1046.5, 0.32, 0.08, 0.68);
    } else {
      // dreamy music-box arpeggio + stardust chimes
      [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => this.musicBox(f, i * 0.07, 0.07, 0.68));
      [3136, 2637, 3520, 4186].forEach((f, i) => this.chime(f, 0.24 + i * 0.08, 0.03));
    }
  }

  play(name: SoundName, combo = 1): void {
    if (!this.ctx || this.muted) return;
    // C major pentatonic, climbing with combos
    const penta = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0, 2349.32];
    switch (name) {
      case "select":
        this.tone({ f: 1568, to: 1760, dur: 0.1, type: "sine", vol: 0.07, attack: 0.008 });
        this.tone({ f: 3136, dur: 0.06, type: "sine", vol: 0.015, attack: 0.005 });
        break;
      case "swap":
        this.tone({ f: 620, to: 880, dur: 0.12, type: "sine", vol: 0.08, attack: 0.015, lp: 3000 });
        this.musicBox(1174.66, 0.06, 0.045, 0.25);
        break;
      case "invalid":
        // soft squishy "唔唔" wobble
        this.tone({ f: 420, to: 380, dur: 0.13, type: "sine", vol: 0.09, attack: 0.02, lp: 1600, vib: 10, vibRate: 9 });
        this.tone({ f: 350, to: 310, at: 0.12, dur: 0.17, type: "sine", vol: 0.08, attack: 0.02, lp: 1400, vib: 10, vibRate: 9 });
        break;
      case "pop": {
        const idx = Math.min(penta.length - 1, Math.max(0, combo - 1) + 1);
        const f = penta[idx];
        this.bubble(Math.min(900, f * 0.8), 0, 0.11);
        this.musicBox(f, 0.04, 0.085, 0.58);
        if (combo >= 3) this.musicBox(penta[Math.min(penta.length - 1, idx + 2)], 0.11, 0.05, 0.52);
        if (combo >= 4) {
          [2637, 3136, 3520].forEach((c, i) => this.chime(c, 0.14 + i * 0.07, 0.03));
        }
        if (combo >= 6) {
          [4186, 3520, 4699].forEach((c, i) => this.chime(c, 0.32 + i * 0.06, 0.022));
        }
        break;
      }
      case "special":
        [0, 1, 2].forEach((i) => this.musicBox(penta[5 + i], i * 0.08, 0.075, 0.62));
        this.chime(3136, 0.24, 0.03);
        break;
      case "coop":
        [0, 1, 2, 3, 4, 5, 7].forEach((s, i) => this.musicBox(penta[Math.min(penta.length - 1, s + 2)], i * 0.075, 0.075, 0.74));
        [3136, 2637, 3520, 4186, 3136].forEach((c, i) => this.chime(c, 0.36 + i * 0.07, 0.03));
        this.noise(0, 0.55, 0.03, 2000, 6000, "highpass", 0.7);
        break;
      case "drop": {
        const now = this.ctx.currentTime;
        if (now - this.lastDrop < 0.15) break;
        this.lastDrop = now;
        // tiny jelly "boing" landing
        this.tone({ f: 380, mid: 520, to: 440, dur: 0.11, type: "sine", vol: 0.045, attack: 0.01, lp: 1800 });
        break;
      }
      case "win":
        [0, 2, 4, 5, 7, 9].forEach((s, i) => this.musicBox(penta[s], i * 0.12, 0.09, 0.6));
        [2637, 3136, 3520, 4186].forEach((c, i) => this.chime(c, 0.7 + i * 0.08, 0.03));
        this.meow(0.75);
        break;
      case "lose":
        [4, 2, 1, 0].forEach((s, i) => this.tone({ f: penta[s] / 2, dur: 0.4, type: "sine", vol: 0.08, at: i * 0.17, attack: 0.04, lp: 1800 }));
        break;
      case "shuffle":
        for (let i = 0; i < 6; i++) this.musicBox(penta[3 + rand(6)], i * 0.055, 0.045, 0.25);
        break;
    }
  }
}

// ---------------- Drawing helpers ----------------
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}
function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x, y + s * 0.1, x - s * 0.5, y - s * 0.15, x - s * 0.5, y + s * 0.12);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.38, x - s * 0.18, y + s * 0.55, x, y + s * 0.75);
  ctx.bezierCurveTo(x + s * 0.18, y + s * 0.55, x + s * 0.5, y + s * 0.38, x + s * 0.5, y + s * 0.12);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 0.15, x, y + s * 0.1, x, y + s * 0.35);
  ctx.closePath();
}
function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, outer: number, inner: number, points = 5, rot = -Math.PI / 2): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / points;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
function sparklePath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x, y, x + s, y);
  ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s, y);
  ctx.quadraticCurveTo(x, y, x, y - s);
  ctx.closePath();
}

const MACARON_RAINBOW = ["#FF9EC4", "#FFD27A", "#A8E6A1", "#8FD3FF", "#C9A8FF", "#FFB7D5", "#FFE79A"];

function heartbeatPulse(now: number, seed: number): number {
  const t = ((now / 780) + seed * 0.013) % 1;
  if (t < 0.12) return Math.sin((t / 0.12) * Math.PI);
  if (t < 0.28) return 0.48 * Math.sin(((t - 0.12) / 0.16) * Math.PI);
  return 0;
}

function drawPulseHalo(
  ctx: CanvasRenderingContext2D,
  half: number,
  size: number,
  now: number,
  seed: number,
  inner: string,
  outer: string,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(now / 240 + seed);
  ctx.save();
  ctx.globalAlpha *= 0.42 + 0.38 * pulse;
  ctx.strokeStyle = outer;
  ctx.lineWidth = 9 + 4.5 * pulse;
  rr(ctx, -half - 4.5 - pulse * 2, -half - 4.5 - pulse * 2, size + 9 + pulse * 4, size + 9 + pulse * 4, 17);
  ctx.stroke();
  ctx.globalAlpha *= 0.95;
  ctx.strokeStyle = inner;
  ctx.lineWidth = 3.6 + 1.6 * pulse;
  rr(ctx, -half - 2, -half - 2, size + 4, size + 4, 15);
  ctx.stroke();
  ctx.restore();
}

function drawCandyArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: "left" | "right" | "up" | "down",
  size: number,
  now: number,
  seed: number,
): void {
  const breath = 1.8 * (0.5 + 0.5 * Math.sin(now / 260 + seed));
  let ox = 0;
  let oy = 0;
  let rot = 0;
  if (dir === "left") {
    ox = -breath;
    rot = Math.PI;
  } else if (dir === "right") {
    ox = breath;
  } else if (dir === "up") {
    oy = -breath;
    rot = -Math.PI / 2;
  } else {
    oy = breath;
    rot = Math.PI / 2;
  }
  ctx.save();
  ctx.translate(x + ox, y + oy);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(size * 0.62, 0);
  ctx.lineTo(-size * 0.38, -size * 0.58);
  ctx.lineTo(-size * 0.12, 0);
  ctx.lineTo(-size * 0.38, size * 0.58);
  ctx.closePath();
  const g = ctx.createLinearGradient(-size, -size, size, size);
  g.addColorStop(0, "#FF7EAE");
  g.addColorStop(0.45, "#FFD27A");
  g.addColorStop(1, "#8FD3FF");
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(3.1, size * 0.38);
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.beginPath();
  ctx.moveTo(size * 0.22, -size * 0.1);
  ctx.lineTo(-size * 0.1, -size * 0.32);
  ctx.lineTo(-size * 0.02, -size * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStripeCandyBands(
  ctx: CanvasRenderingContext2D,
  half: number,
  size: number,
  now: number,
  horizontal: boolean,
): void {
  ctx.save();
  rr(ctx, -half, -half, size, size, 13);
  ctx.clip();
  const flow = (now / 520) % (Math.PI * 2);
  const lanes = [-half * 0.62, half * 0.6];
  for (let i = 0; i < lanes.length; i++) {
    const wobble = Math.sin(flow + i * 1.4) * 1.6;
    const g = horizontal
      ? ctx.createLinearGradient(-half, 0, half, 0)
      : ctx.createLinearGradient(0, -half, 0, half);
    const shift = (Math.sin(flow * 1.3 + i) + 1) * 0.5;
    g.addColorStop(0, "rgba(255,126,174,0.55)");
    g.addColorStop(Math.max(0.12, shift * 0.4), "rgba(255,196,92,0.98)");
    g.addColorStop(Math.min(0.88, 0.32 + shift * 0.42), "rgba(255,255,255,1)");
    g.addColorStop(Math.min(0.96, 0.58 + shift * 0.3), "rgba(110,196,255,0.98)");
    g.addColorStop(1, "rgba(186,150,255,0.55)");
    ctx.fillStyle = g;
    if (horizontal) rr(ctx, -half - 2, lanes[i] - 5.1 + wobble, size + 4, 10.2, 5);
    else rr(ctx, lanes[i] - 5.1 + wobble, -half - 2, 10.2, size + 4, 5);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    if (horizontal) rr(ctx, -half - 2, lanes[i] - 1.5 + wobble, size + 4, 3, 1.5);
    else rr(ctx, lanes[i] - 1.5 + wobble, -half - 2, 3, size + 4, 1.5);
    ctx.fill();
  }
  const spark = ((now / 780) % 1) * (size + 16) - 8;
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  if (horizontal) {
    sparklePath(ctx, -half + spark, lanes[0], 4.2);
    ctx.fill();
    sparklePath(ctx, half - spark, lanes[1], 3.8);
    ctx.fill();
  } else {
    sparklePath(ctx, lanes[0], -half + spark, 4.2);
    ctx.fill();
    sparklePath(ctx, lanes[1], half - spark, 3.8);
    ctx.fill();
  }
  ctx.restore();
}

function drawHeartBadge(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, now: number, seed: number): void {
  const bounce = Math.sin(now / 170 + seed) * 1.5;
  const beat = 1 + 0.1 * heartbeatPulse(now, seed);
  ctx.save();
  ctx.translate(x, y + bounce);
  ctx.scale(beat, beat);
  ctx.lineJoin = "round";
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = "#FFFFFF";
  heartPath(ctx, 0, 0, s);
  ctx.stroke();
  const g = ctx.createRadialGradient(-s * 0.12, -s * 0.08, s * 0.08, 0, s * 0.1, s * 0.7);
  g.addColorStop(0, "#FFD0DE");
  g.addColorStop(0.35, "#FF7AA3");
  g.addColorStop(1, "#F04378");
  ctx.fillStyle = g;
  heartPath(ctx, 0, 0, s);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ellipse(ctx, -s * 0.18, -s * 0.02, s * 0.16, s * 0.1, -0.5);
  ctx.fill();
  ctx.restore();
}

function drawOrbitSparkles(
  ctx: CanvasRenderingContext2D,
  now: number,
  seed: number,
  count: number,
  radius: number,
  colors: string[],
): void {
  for (let k = 0; k < count; k++) {
    const a = now / (920 + k * 80) + seed * 0.07 + (k * Math.PI * 2) / count;
    const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now / 180 + k * 1.7 + seed));
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius * 0.92;
    ctx.save();
    ctx.globalAlpha *= twinkle;
    ctx.fillStyle = colors[k % colors.length];
    sparklePath(ctx, px, py, 4.6 + twinkle * 2.2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    sparklePath(ctx, px, py, 2.2 + twinkle * 0.9);
    ctx.fill();
    ctx.restore();
  }
}

function drawRainbowStarburst(ctx: CanvasRenderingContext2D, half: number, now: number): void {
  ctx.save();
  ctx.rotate(now / 1600);
  for (let k = 0; k < 12; k++) {
    ctx.rotate(Math.PI / 6);
    ctx.globalAlpha = 0.48 + 0.22 * Math.sin(now / 280 + k);
    ctx.fillStyle = MACARON_RAINBOW[k % MACARON_RAINBOW.length];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-7.2, -half - 12);
    ctx.lineTo(7.2, -half - 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.rotate(-now / 2100);
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, half + 5.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawEyes(ctx: CanvasRenderingContext2D, ex: number, ey: number, r: number, blink: boolean, happy: boolean): void {
  for (const s of [-1, 1]) {
    const x = s * ex;
    if (blink || happy) {
      ctx.strokeStyle = "#4A3140";
      ctx.lineWidth = r * 0.42;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (happy) ctx.arc(x, ey + r * 0.3, r * 0.9, Math.PI * 1.15, Math.PI * 1.85);
      else {
        ctx.moveTo(x - r * 0.8, ey);
        ctx.quadraticCurveTo(x, ey + r * 0.7, x + r * 0.8, ey);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = "#3E2A36";
      ellipse(ctx, x, ey, r * 0.82, r);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ellipse(ctx, x - r * 0.28, ey - r * 0.38, r * 0.34, r * 0.38);
      ctx.fill();
      ellipse(ctx, x + r * 0.3, ey + r * 0.36, r * 0.16, r * 0.17);
      ctx.fill();
    }
  }
}
function blush(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, color = "rgba(255,122,160,0.55)"): void {
  ctx.fillStyle = color;
  for (const s of [-1, 1]) {
    ellipse(ctx, s * x, y, rx, rx * 0.62);
    ctx.fill();
  }
}

/** Draws an animal face centered at (0,0) roughly within radius R. */
function drawAnimal(ctx: CanvasRenderingContext2D, t: number, R: number, blink: boolean, happy: boolean): void {
  const p = PALETTES[t];
  ctx.lineJoin = "round";
  if (t === 0) {
    // bunny: tall ears
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * R * 0.36, -R * 0.95);
      ctx.rotate(s * 0.16);
      ctx.fillStyle = p.ear;
      ellipse(ctx, 0, 0, R * 0.22, R * 0.62);
      ctx.fill();
      ctx.fillStyle = p.inner;
      ellipse(ctx, 0, R * 0.02, R * 0.11, R * 0.44);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = p.face;
    ellipse(ctx, 0, 0, R * 0.92, R * 0.82);
    ctx.fill();
    drawEyes(ctx, R * 0.36, -R * 0.06, R * 0.13, blink, happy);
    blush(ctx, R * 0.58, R * 0.2, R * 0.17);
    ctx.fillStyle = "#F27CA0";
    ellipse(ctx, 0, R * 0.14, R * 0.1, R * 0.07);
    ctx.fill();
    ctx.strokeStyle = "#B5566F";
    ctx.lineWidth = R * 0.05;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-R * 0.08, R * 0.2, R * 0.09, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.arc(R * 0.08, R * 0.2, R * 0.09, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (t === 1) {
    // kitty: triangle ears + whiskers
    for (const s of [-1, 1]) {
      ctx.fillStyle = p.ear;
      ctx.beginPath();
      ctx.moveTo(s * R * 0.82, -R * 0.28);
      ctx.lineTo(s * R * 0.66, -R * 1.02);
      ctx.lineTo(s * R * 0.2, -R * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.inner;
      ctx.beginPath();
      ctx.moveTo(s * R * 0.7, -R * 0.38);
      ctx.lineTo(s * R * 0.62, -R * 0.86);
      ctx.lineTo(s * R * 0.34, -R * 0.66);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = p.face;
    ellipse(ctx, 0, 0, R * 0.95, R * 0.82);
    ctx.fill();
    ctx.strokeStyle = "rgba(190,130,90,0.7)";
    ctx.lineWidth = R * 0.06;
    ctx.lineCap = "round";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * R * 0.12, -R * 0.74);
      ctx.lineTo(s * R * 0.12, -R * 0.56);
      ctx.moveTo(s * R * 0.3, -R * 0.7);
      ctx.lineTo(s * R * 0.28, -R * 0.54);
      ctx.moveTo(s * R * 0.72, R * 0.1);
      ctx.lineTo(s * R * 1.0, R * 0.04);
      ctx.moveTo(s * R * 0.72, R * 0.24);
      ctx.lineTo(s * R * 1.0, R * 0.3);
      ctx.stroke();
    }
    drawEyes(ctx, R * 0.36, -R * 0.06, R * 0.13, blink, happy);
    blush(ctx, R * 0.58, R * 0.22, R * 0.17);
    ctx.fillStyle = "#E58A7A";
    ctx.beginPath();
    ctx.moveTo(-R * 0.08, R * 0.12);
    ctx.lineTo(R * 0.08, R * 0.12);
    ctx.lineTo(0, R * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#9A5A45";
    ctx.lineWidth = R * 0.05;
    ctx.beginPath();
    ctx.arc(-R * 0.08, R * 0.2, R * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.arc(R * 0.08, R * 0.2, R * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (t === 2) {
    // bear: round ears
    for (const s of [-1, 1]) {
      ctx.fillStyle = p.ear;
      ellipse(ctx, s * R * 0.62, -R * 0.66, R * 0.32, R * 0.32);
      ctx.fill();
      ctx.fillStyle = p.inner;
      ellipse(ctx, s * R * 0.62, -R * 0.66, R * 0.17, R * 0.17);
      ctx.fill();
    }
    ctx.fillStyle = p.face;
    ellipse(ctx, 0, 0, R * 0.92, R * 0.84);
    ctx.fill();
    drawEyes(ctx, R * 0.34, -R * 0.12, R * 0.12, blink, happy);
    blush(ctx, R * 0.58, R * 0.16, R * 0.16, "rgba(255,130,140,0.5)");
    ctx.fillStyle = "#FBE3C6";
    ellipse(ctx, 0, R * 0.26, R * 0.36, R * 0.27);
    ctx.fill();
    ctx.fillStyle = "#5A3522";
    ellipse(ctx, 0, R * 0.16, R * 0.12, R * 0.08);
    ctx.fill();
    ctx.strokeStyle = "#5A3522";
    ctx.lineWidth = R * 0.05;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-R * 0.08, R * 0.25, R * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.arc(R * 0.08, R * 0.25, R * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (t === 3) {
    // frog: eye bumps
    for (const s of [-1, 1]) {
      ctx.fillStyle = p.face;
      ellipse(ctx, s * R * 0.46, -R * 0.62, R * 0.34, R * 0.32);
      ctx.fill();
      if (!blink && !happy) {
        ctx.fillStyle = "#FFFFFF";
        ellipse(ctx, s * R * 0.46, -R * 0.62, R * 0.22, R * 0.22);
        ctx.fill();
      }
    }
    ctx.fillStyle = p.face;
    ellipse(ctx, 0, R * 0.02, R * 0.98, R * 0.76);
    ctx.fill();
    if (!blink && !happy) {
      for (const s of [-1, 1]) {
        ctx.fillStyle = "#2F3B2F";
        ellipse(ctx, s * R * 0.46, -R * 0.6, R * 0.11, R * 0.14);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ellipse(ctx, s * R * 0.42, -R * 0.66, R * 0.05, R * 0.05);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = "#2F3B2F";
      ctx.lineWidth = R * 0.06;
      ctx.lineCap = "round";
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(s * R * 0.46, -R * 0.58, R * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
    blush(ctx, R * 0.64, R * 0.14, R * 0.19);
    ctx.strokeStyle = "#3F6B3A";
    ctx.lineWidth = R * 0.06;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, R * 0.02, R * 0.34, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  } else if (t === 4) {
    // chick: crest + beak + wings
    ctx.fillStyle = "#F6C453";
    for (const [dx, rot] of [
      [-0.14, -0.5],
      [0.0, 0],
      [0.14, 0.5],
    ] as [number, number][]) {
      ctx.save();
      ctx.translate(dx * R, -R * 0.86);
      ctx.rotate(rot);
      ellipse(ctx, 0, 0, R * 0.09, R * 0.22);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#F8D36A";
    for (const s of [-1, 1]) {
      ellipse(ctx, s * R * 0.86, R * 0.2, R * 0.16, R * 0.28, s * 0.4);
      ctx.fill();
    }
    ctx.fillStyle = p.face;
    ellipse(ctx, 0, 0, R * 0.88, R * 0.84);
    ctx.fill();
    drawEyes(ctx, R * 0.32, -R * 0.1, R * 0.12, blink, happy);
    blush(ctx, R * 0.56, R * 0.16, R * 0.16);
    ctx.fillStyle = "#F59A3C";
    ctx.beginPath();
    ctx.moveTo(-R * 0.16, R * 0.08);
    ctx.lineTo(R * 0.16, R * 0.08);
    ctx.lineTo(0, R * 0.3);
    ctx.closePath();
    ctx.fill();
  } else {
    // fox: pointy ears + cream muzzle
    for (const s of [-1, 1]) {
      ctx.fillStyle = p.ear;
      ctx.beginPath();
      ctx.moveTo(s * R * 0.86, -R * 0.2);
      ctx.lineTo(s * R * 0.72, -R * 1.08);
      ctx.lineTo(s * R * 0.14, -R * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#6A4F9E";
      ctx.beginPath();
      ctx.moveTo(s * R * 0.8, -R * 0.3);
      ctx.lineTo(s * R * 0.73, -R * 0.98);
      ctx.lineTo(s * R * 0.6, -R * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.inner;
      ctx.beginPath();
      ctx.moveTo(s * R * 0.66, -R * 0.36);
      ctx.lineTo(s * R * 0.66, -R * 0.84);
      ctx.lineTo(s * R * 0.34, -R * 0.62);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = p.face;
    ellipse(ctx, 0, 0, R * 0.94, R * 0.8);
    ctx.fill();
    ctx.fillStyle = p.inner;
    ellipse(ctx, 0, R * 0.34, R * 0.62, R * 0.4);
    ctx.fill();
    for (const s of [-1, 1]) {
      ellipse(ctx, s * R * 0.66, R * 0.22, R * 0.3, R * 0.3);
      ctx.fill();
    }
    drawEyes(ctx, R * 0.36, -R * 0.08, R * 0.13, blink, happy);
    blush(ctx, R * 0.62, R * 0.2, R * 0.16);
    ctx.fillStyle = "#4A3140";
    ellipse(ctx, 0, R * 0.2, R * 0.09, R * 0.07);
    ctx.fill();
    ctx.strokeStyle = "#4A3140";
    ctx.lineWidth = R * 0.045;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-R * 0.08, R * 0.26, R * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.arc(R * 0.08, R * 0.26, R * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  }
}

function drawRainbowStar(ctx: CanvasRenderingContext2D, R: number, time: number, blink: boolean): void {
  ctx.save();
  ctx.rotate(Math.sin(time / 900) * 0.12);
  const outer = R * 1.28;
  const inner = R * 0.7;
  ctx.save();
  ctx.shadowColor = "rgba(255, 186, 230, 0.85)";
  ctx.shadowBlur = 10;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = R * 0.22;
  starPath(ctx, 0, 0, outer, inner, 5);
  ctx.stroke();
  ctx.restore();
  const g = ctx.createLinearGradient(-R, -R, R, R);
  g.addColorStop(0, "#FF8FBE");
  g.addColorStop(0.22, "#FFD27A");
  g.addColorStop(0.45, "#9BE89A");
  g.addColorStop(0.68, "#7ECBFF");
  g.addColorStop(1, "#C49BFF");
  ctx.fillStyle = g;
  starPath(ctx, 0, 0, outer, inner, 5);
  ctx.fill();
  ctx.save();
  starPath(ctx, 0, 0, outer, inner, 5);
  ctx.clip();
  const sweep = ((time / 1700) % 1) * (R * 3.2) - R * 1.6;
  const shine = ctx.createLinearGradient(sweep - R * 0.45, -R, sweep + R * 0.45, R);
  shine.addColorStop(0, "rgba(255,255,255,0)");
  shine.addColorStop(0.45, "rgba(255,255,255,0.08)");
  shine.addColorStop(0.5, "rgba(255,255,255,0.78)");
  shine.addColorStop(0.55, "rgba(255,255,255,0.08)");
  shine.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = shine;
  ctx.fillRect(-R * 1.6, -R * 1.6, R * 3.2, R * 3.2);
  ctx.restore();
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ellipse(ctx, -R * 0.28, -R * 0.34, R * 0.22, R * 0.1, -0.5);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  sparklePath(ctx, -R * 0.7, -R * 0.62, R * 0.16);
  ctx.fill();
  drawEyes(ctx, R * 0.2, -R * 0.02, R * 0.1, blink, false);
  blush(ctx, R * 0.36, R * 0.18, R * 0.12);
  ctx.strokeStyle = "#7A4A60";
  ctx.lineWidth = R * 0.05;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, R * 0.12, R * 0.1, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

// ---------------- Game ----------------
class Game {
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
  goals: { t: number; n: number }[] = [];
  goalScore = 0;
  overlay: Overlay = "none";
  selected: number | null = null;
  lastAction = 0;
  hint: [number, number] | null = null;
  hintPair: [number, number] | null = null;
  pointer: { x: number; y: number; cell: number; moved: boolean } | null = null;
  shake = 0;
  hudKey = "";
  onHud: (h: Hud) => void;

  constructor(onHud: (h: Hud) => void) {
    this.onHud = onHud;
    this.reset("level", 1);
  }

  after(ms: number, fn: () => void): void {
    this.timers.push({ at: this.time + ms, fn });
  }

  makePiece(t: number, sp: Sp = "none"): Piece {
    return { id: this.nextId++, t, sp, popAt: -1, appearAt: -1, sq: -1 };
  }

  reset(mode: Mode, level: number): void {
    this.mode = mode;
    this.level = level;
    this.score = 0;
    this.combo = 0;
    const def = levelDef(level);
    this.moves = mode === "level" ? def.moves : 0;
    this.goals = mode === "level" ? def.goals.map((g) => ({ t: g.t, n: g.n })) : [];
    this.goalScore = mode === "level" ? def.score : 0;
    this.overlay = "none";
    this.phase = "idle";
    this.selected = null;
    this.hint = null;
    this.tweens = [];
    this.timers = [];
    this.particles = [];
    this.floats = [];
    this.beams = [];
    this.rings = [];
    this.banners = [];
    this.pos.clear();
    this.fillFresh();
    this.lastAction = this.time;
    if (mode === "level") {
      this.banner("第 " + level + " 关", "帮小动物们完成目标吧！", "#FF8FB1", 1500);
    } else {
      this.banner("休闲模式", "没有步数限制，尽情消除～", "#9CCB8E", 1500);
    }
    this.syncHud(true);
  }

  fillFresh(): void {
    for (let attempt = 0; attempt < 50; attempt++) {
      this.grid = [];
      this.pos.clear();
      for (let r = 0; r < N; r++) {
        const row: (Piece | null)[] = [];
        for (let c = 0; c < N; c++) {
          let t = rand(6);
          let guard = 0;
          while (guard++ < 30 && this.wouldMatchAt(row, r, c, t)) t = rand(6);
          const p = this.makePiece(t);
          row.push(p);
          this.pos.set(p.id, { x: c, y: r });
        }
        this.grid.push(row);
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
  }

  syncHud(force = false): void {
    const goals = this.goals.map((g) => g.n);
    const key = [this.level, this.score, this.moves, this.combo, goals.join(","), this.goalScore, this.best, this.overlay, this.mode].join("|");
    if (!force && key === this.hudKey) return;
    this.hudKey = key;
    this.onHud({
      level: this.level,
      score: this.score,
      moves: this.moves,
      combo: this.combo,
      goals,
      goalScore: this.goalScore,
      best: this.best,
      overlay: this.overlay,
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

  // ---------- matching ----------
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
        else if (hLen[hRun[i]] === 4) g.s4.push(i + 1000); // +1000 marks horizontal run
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
  }

  isSpecial(i: number): boolean {
    const p = this.grid[Math.floor(i / N)][i % N];
    return !!p && p.sp !== "none";
  }

  validSwap(a: number, b: number): boolean {
    const pa = this.grid[Math.floor(a / N)][a % N];
    const pb = this.grid[Math.floor(b / N)][b % N];
    if (!pa || !pb) return false;
    if (pa.sp === "rainbow" || pb.sp === "rainbow") return true;
    if (pa.sp !== "none" && pb.sp !== "none") return true;
    this.swapCells(a, b);
    const ok = this.hasMatch();
    this.swapCells(a, b);
    return ok;
  }

  findHint(): [number, number] | null {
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

  hasMove(): boolean {
    return this.findHint() !== null;
  }

  adjacent(a: number, b: number): boolean {
    const ar = Math.floor(a / N);
    const ac = a % N;
    const br = Math.floor(b / N);
    const bc = b % N;
    return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
  }

  // ---------- input ----------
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
    this.pointer = { x, y, cell, moved: false };
    this.lastAction = this.time;
    this.hint = null;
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
      sfx.play("select");
    }
  }

  showHint(): void {
    if (this.phase !== "idle") return;
    this.hint = this.findHint();
    this.lastAction = this.time - 5000;
  }

  // ---------- swapping ----------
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
    this.phase = "busy";
    this.hint = null;
    this.lastAction = this.time;
    this.combo = 0;
    const ok = this.validSwap(a, b);
    this.animateSwap(a, b, 150);
    sfx.play(ok ? "swap" : "swap");
    this.after(160, () => {
      this.swapCells(a, b);
      // the slide tween already moved both pieces to their new cells
      this.syncPos(pa.id);
      this.syncPos(pb.id);
      if (!ok) {
        this.after(60, () => {
          this.animateSwap(a, b, 150);
          sfx.play("invalid");
          this.after(160, () => {
            this.swapCells(a, b);
            this.syncPos(pa.id);
            this.syncPos(pb.id);
            this.phase = "idle";
            this.lastAction = this.time;
          });
        });
        return;
      }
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
  }

  collect(p: Piece): void {
    if (p.sp === "rainbow") return;
    for (const g of this.goals) if (g.t === p.t && g.n > 0) g.n -= 1;
  }

  /** Cute macaron burst: hearts, stars, sparkles, bubble rings and jelly crumbs that float up and fade. */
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
    // one soft bubble ring puffing out of the pop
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

  clearPiece(i: number, removed: Set<number>, kept: Set<number>, queue: number[]): void {
    if (removed.has(i) || kept.has(i)) return;
    const p = this.grid[Math.floor(i / N)][i % N];
    if (!p) return;
    removed.add(i);
    if (p.sp !== "none") queue.push(i);
  }

  activate(i: number, removed: Set<number>, kept: Set<number>, queue: number[], colorHint: number, sfx: Sfx): void {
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

  specialSwap(a: number, b: number, sfx: Sfx): ClearResult {
    const removed = new Set<number>();
    const kept = new Set<number>();
    const queue: number[] = [];
    const pa = this.grid[Math.floor(a / N)][a % N] as Piece;
    const pb = this.grid[Math.floor(b / N)][b % N] as Piece;
    const r = Math.floor(b / N);
    const c = b % N;
    const isStripe = (s: Sp): boolean => s === "row" || s === "col";
    sfx.play("coop");
    this.shake = 1;
    let label = "小动物大合作！";
    let sub = "";
    const inBoard = (rr2: number, cc: number): boolean => rr2 >= 0 && cc >= 0 && rr2 < N && cc < N;
    if (pa.sp === "rainbow" && pb.sp === "rainbow") {
      sub = "彩虹满天星 · 清空全场";
      removed.add(a);
      removed.add(b);
      for (let k = 0; k < N * N; k++) this.clearPiece(k, removed, kept, queue);
      this.rings.push({ x: LOGICAL / 2, y: LOGICAL / 2, r: LOGICAL * 0.8, color: "#C9A8FF", t0: this.time, style: "rainbow", delay: 110 });
    } else if (pa.sp === "rainbow" || pb.sp === "rainbow") {
      const ri = pa.sp === "rainbow" ? a : b;
      const oi = pa.sp === "rainbow" ? b : a;
      const other = oi === a ? pa : pb;
      removed.add(ri);
      if (other.sp === "none") {
        sub = "彩虹星星找到所有" + PALETTES[other.t].name;
        removed.add(oi);
        for (let k = 0; k < N * N; k++) {
          const q = this.grid[Math.floor(k / N)][k % N];
          if (q && q.sp !== "rainbow" && q.t === other.t) this.clearPiece(k, removed, kept, queue);
        }
        this.rings.push({ x: this.cx(ri), y: this.cy(ri), r: CELL * 3.2, color: "#C9A8FF", t0: this.time, style: "rainbow", delay: 110 });
        label = "彩虹星星出动！";
      } else {
        sub = isStripe(other.sp) ? "全场条纹小动物一起冲！" : "全场爱心炸弹一起爆！";
        removed.add(oi);
        let flip = 0;
        for (let k = 0; k < N * N; k++) {
          const q = this.grid[Math.floor(k / N)][k % N];
          if (q && q.sp !== "rainbow" && q.t === other.t && !removed.has(k)) {
            if (isStripe(other.sp)) q.sp = flip++ % 2 === 0 ? "row" : "col";
            else q.sp = "heart";
            this.clearPiece(k, removed, kept, queue);
          }
        }
      }
    } else if (isStripe(pa.sp) && isStripe(pb.sp)) {
      sub = "十字冲刺 · 清除一整行和一整列";
      removed.add(a);
      removed.add(b);
      this.beams.push({ kind: "cross", x: this.cx(b), y: this.cy(b), color: "#FF9FC0", t0: this.time, delay: 110 });
      for (let k = 0; k < N; k++) {
        this.clearPiece(r * N + k, removed, kept, queue);
        this.clearPiece(k * N + c, removed, kept, queue);
      }
    } else if ((isStripe(pa.sp) && pb.sp === "heart") || (pa.sp === "heart" && isStripe(pb.sp))) {
      sub = "三行三列大扫除";
      removed.add(a);
      removed.add(b);
      for (let d = -1; d <= 1; d++) {
        if (r + d >= 0 && r + d < N) {
          this.beams.push({ kind: "row", x: this.cx(b), y: (r + d + 0.5) * CELL, color: "#FFB3CC", t0: this.time, delay: 110 });
          for (let k = 0; k < N; k++) this.clearPiece((r + d) * N + k, removed, kept, queue);
        }
        if (c + d >= 0 && c + d < N) {
          this.beams.push({ kind: "col", x: (c + d + 0.5) * CELL, y: this.cy(b), color: "#FFB3CC", t0: this.time, delay: 110 });
          for (let k = 0; k < N; k++) this.clearPiece(k * N + c + d, removed, kept, queue);
        }
      }
    } else {
      sub = "爱心大爆炸 · 5×5";
      removed.add(a);
      removed.add(b);
      this.rings.push({ x: this.cx(b), y: this.cy(b), r: CELL * 2.8, color: "#FF7FA6", t0: this.time, style: "heart", delay: 110 });
      for (let dr = -2; dr <= 2; dr++)
        for (let dc = -2; dc <= 2; dc++) if (inBoard(r + dr, c + dc)) this.clearPiece((r + dr) * N + c + dc, removed, kept, queue);
    }
    this.banner(label, sub, "#FF7FA6", 1500);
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
    const removed = new Set<number>();
    const kept = new Set<number>();
    const queue: number[] = [];
    const created: { i: number; sp: Sp }[] = [];
    for (const g of groups) {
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
      } else if (g.inter.length) {
        at = pick(g.inter);
        sp = "heart";
      } else if (g.s4.length) {
        const raw = g.s4.map((v) => (v >= 1000 ? v - 1000 : v));
        at = pick(raw);
        // a horizontal run of 4 gives a vertical-clearing stripe and vice versa
        sp = this.fourRunHorizontal(at) ? "col" : "row";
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
      this.floats.push({ x: clamp(this.cx(cr.i), 60, LOGICAL - 60), y: this.cy(cr.i) - CELL * 0.55, text: label, color: "#FFFFFF", t0: this.time, life: 1000, size: 15, style: "label", tilt: 0 });
      sfx.play("special", this.combo);
    }
    this.applyClear({ removed, kept }, sfx, removed.size ? [...removed][0] : 0);
  }

  applyClear(res: ClearResult, sfx: Sfx, anchor: number): void {
    let gained = 0;
    let n = 0;
    const counts = new Array<number>(6).fill(0);
    let sx = 0;
    let sy = 0;
    for (const i of res.removed) {
      const p = this.grid[Math.floor(i / N)][i % N];
      if (!p) continue;
      p.popAt = this.time;
      this.collect(p);
      const rainbow = p.sp === "rainbow" || p.t < 0;
      const col = rainbow ? "#C9A8FF" : PALETTES[p.t].tileEdge;
      const tint = rainbow ? "#FFE6F2" : MACARON[p.t];
      if (!rainbow) counts[p.t]++;
      sx += this.cx(i);
      sy += this.cy(i);
      this.burst(i, col, p.sp !== "none" ? 11 : 6, p.sp !== "none" ? 1.35 : 1, tint);
      gained += p.sp === "none" ? 60 : 150;
      n++;
    }
    gained = Math.round(gained * (1 + 0.25 * Math.max(0, this.combo - 1)));
    this.addScore(gained);
    if (n > 0) {
      sfx.play("pop", Math.max(1, this.combo));
      // one cute voice for the main animal of this clear (anchor's type if it took part, else the most common)
      const anchorPiece = res.removed.has(anchor) ? this.grid[Math.floor(anchor / N)][anchor % N] : null;
      let main = counts.indexOf(Math.max(...counts));
      if (anchorPiece && anchorPiece.sp !== "rainbow" && anchorPiece.t >= 0 && counts[anchorPiece.t] > 0 && counts[anchorPiece.t] >= Math.max(...counts) - 1) {
        main = anchorPiece.t;
      }
      if (Math.max(...counts) === 0) main = -1;
      sfx.cry(main);
      const at = res.removed.has(anchor) ? anchor : [...res.removed][0];
      if (this.combo >= 2) {
        const word = COMBO_WORDS[Math.min(COMBO_WORDS.length - 1, this.combo - 2)];
        const cxp = clamp(sx / n, 80, LOGICAL - 80);
        // place the combo text above the cleared cluster, or below it near the top edge, so it stays on the board
        const above = sy / n - CELL * 1.15;
        const cyp = above > 34 ? above : Math.min(LOGICAL - 34, sy / n + CELL * 1.25);
        this.floats.push({
          x: cxp,
          y: cyp,
          text: word + " 连击 x" + this.combo,
          color: "#FF6F9C",
          t0: this.time + 120,
          life: 1150,
          size: Math.min(30, 23 + this.combo),
          style: "combo",
          tilt: (Math.random() - 0.5) * 0.1,
        });
        // tuck the score under the combo phrase, in the gap toward the cleared cluster
        const dir = cyp < sy / n ? 1 : -1;
        this.floats.push({
          x: cxp,
          y: clamp(cyp + dir * 27, 16, LOGICAL - 16),
          text: "+" + gained,
          color: "#FFFFFF",
          t0: this.time + 60,
          life: 950,
          size: 17,
          style: "score",
          tilt: 0,
        });
      } else {
        this.float(at, "+" + gained, "#FFFFFF", 20);
      }
    }
    this.syncHud();
    this.after(POP_MS, () => {
      for (const i of res.removed) this.grid[Math.floor(i / N)][i % N] = null;
      const fallMs = this.collapse();
      if (fallMs > 0) sfx.play("drop");
      this.after(fallMs + 40, () => this.resolve(sfx, []));
    });
  }

  collapse(): number {
    let maxDur = 0;
    for (let c = 0; c < N; c++) {
      let write = N - 1;
      for (let r = N - 1; r >= 0; r--) {
        const p = this.grid[r][c];
        if (!p) continue;
        if (write !== r) {
          this.grid[write][c] = p;
          this.grid[r][c] = null;
          const dist = write - r;
          const dur = 130 + dist * 45;
          this.pos.set(p.id, { x: c, y: r });
          p.sq = this.time + dur;
          this.tweens.push({ a: p.id, b: -1, ax: c, ay: r, bx: c, by: write, t0: this.time, dur });
          maxDur = Math.max(maxDur, dur);
        }
        write--;
      }
      const empties = write + 1;
      for (let k = 0; k < empties; k++) {
        const r = write - k;
        const p = this.makePiece(rand(6));
        this.grid[r][c] = p;
        const startY = r - empties;
        const dur = 150 + empties * 45;
        this.pos.set(p.id, { x: c, y: startY });
        p.sq = this.time + dur;
        this.tweens.push({ a: p.id, b: -1, ax: c, ay: startY, bx: c, by: r, t0: this.time, dur });
        maxDur = Math.max(maxDur, dur);
      }
    }
    return maxDur;
  }

  goalsDone(): boolean {
    return this.goals.every((g) => g.n <= 0) && this.score >= this.goalScore;
  }

  settle(sfx: Sfx): void {
    this.combo = 0;
    if (!this.hasMove()) {
      this.reshuffle(sfx);
      return;
    }
    if (this.mode === "level") {
      if (this.goalsDone()) {
        this.phase = "over";
        this.overlay = this.level >= 999 ? "allclear" : "win";
        sfx.play("win");
        for (let k = 0; k < 40; k++) this.burst(rand(N * N), ["#FF9FC0", "#FFE08A", "#A8E6A1", "#C9A8FF"][k % 4], 2, 1.6);
        this.syncHud(true);
        return;
      }
      if (this.moves <= 0) {
        this.phase = "over";
        this.overlay = "lose";
        sfx.play("lose");
        this.syncHud(true);
        return;
      }
    }
    this.phase = "idle";
    this.lastAction = this.time;
    this.syncHud();
  }

  reshuffle(sfx: Sfx): void {
    this.banner("小动物们重新排队啦", "没有可以交换的组合，帮它们换个位置～", "#8FB8E8", 1700);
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
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) this.grid[r][c] = pieces[k++];
      ok = !this.hasMatch() && this.hasMove();
    }
    if (!ok) {
      const specials = pieces.filter((p) => p.sp !== "none");
      this.fillFresh();
      let s = 0;
      for (let r = 0; r < N && s < specials.length; r++)
        for (let c = 0; c < N && s < specials.length; c++) {
          const cur = this.grid[r][c];
          if (cur && cur.sp === "none") {
            this.grid[r][c] = specials[s++];
          }
        }
      if (this.hasMatch() || !this.hasMove()) this.fillFresh();
    }
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const p = this.grid[r][c];
        if (!p) continue;
        p.appearAt = this.time;
        this.pos.set(p.id, { x: c, y: r });
      }
    this.tweens = [];
    this.after(500, () => {
      if (this.hasMatch()) this.resolve(sfx, []);
      else this.settle(sfx);
    });
  }

  // ---------- update & draw ----------
  update(now: number, dt: number): void {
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
      if (pt.delay > 0) {
        pt.delay -= dt;
        continue;
      }
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.grav * dt;
      const damp = Math.max(0, 1 - pt.drag * dt);
      pt.vx *= damp;
      pt.vy *= damp;
      // gentle floating sway
      if (pt.kind !== 5) pt.x += Math.sin(pt.life * 9 + pt.rot) * 10 * dt;
      pt.rot += pt.vr * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life < pt.max);
    this.floats = this.floats.filter((f) => now - f.t0 < f.life);
    this.beams = this.beams.filter((b) => now - b.t0 < 640);
    this.rings = this.rings.filter((b) => now - b.t0 < 760);
    this.banners = this.banners.filter((b) => now - b.t0 < b.life);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    if (this.phase === "idle" && !this.hint && now - this.lastAction > 5000) {
      this.hint = this.findHint();
      this.hintPair = this.hint;
    }
    if (this.phase !== "idle") this.hint = null;
  }

  drawBackground(ctx: CanvasRenderingContext2D, now: number): void {
    const g = ctx.createLinearGradient(0, 0, LOGICAL, LOGICAL);
    g.addColorStop(0, "#FFF1F6");
    g.addColorStop(0.5, "#FFF8EC");
    g.addColorStop(1, "#F1F6FF");
    rr(ctx, 0, 0, LOGICAL, LOGICAL, 22);
    ctx.fillStyle = g;
    ctx.fill();
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const x = c * CELL + 2.5;
        const y = r * CELL + 2.5;
        rr(ctx, x, y, CELL - 5, CELL - 5, 12);
        ctx.fillStyle = (r + c) % 2 === 0 ? "rgba(255,255,255,0.62)" : "rgba(255,214,230,0.38)";
        ctx.fill();
      }
    // decorative floating dots
    ctx.save();
    rr(ctx, 0, 0, LOGICAL, LOGICAL, 22);
    ctx.clip();
    for (let i = 0; i < 10; i++) {
      const x = ((i * 97) % LOGICAL) + Math.sin(now / 1500 + i) * 6;
      const y = ((i * 53) % LOGICAL) + Math.cos(now / 1700 + i) * 6;
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = i % 2 ? "#FF9FC0" : "#C9A8FF";
      if (i % 3 === 0) {
        heartPath(ctx, x, y, 10);
        ctx.fill();
      } else {
        sparklePath(ctx, x, y, 6);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawPiece(ctx: CanvasRenderingContext2D, p: Piece, now: number): void {
    const pos = this.pos.get(p.id);
    if (!pos) return;
    let x = (pos.x + 0.5) * CELL;
    let y = (pos.y + 0.5) * CELL;
    const seed = (p.id * 37) % 100;
    const breath = 1 + 0.025 * Math.sin(now / 520 + seed);
    let sx = breath;
    let sy = breath;
    if (p.sp === "heart") {
      const beat = heartbeatPulse(now, seed);
      sx *= 1 + 0.055 * beat;
      sy *= 1 + 0.055 * beat;
    } else if (p.sp === "rainbow") {
      const twinkle = 1 + 0.035 * (0.5 + 0.5 * Math.sin(now / 280 + seed));
      sx *= twinkle;
      sy *= twinkle;
    }
    let alpha = 1;
    let landY = 0;
    if (p.sq >= 0) {
      const q = (now - p.sq) / 380;
      if (q >= 0 && q < 1) {
        // jelly landing: squash flat, then rebound taller, then settle with a tiny wobble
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
    let popping = false;
    let popQ = 0;
    if (p.popAt >= 0) {
      popping = true;
      const q = clamp((now - p.popAt) / POP_MS, 0, 1);
      popQ = q;
      // squash & stretch: squeeze wide, puff up tall with chubby cheeks, then "噗叽" burst
      if (q < 0.24) {
        const k = easeInOut(q / 0.24);
        sx *= 1 + 0.26 * k;
        sy *= 1 - 0.22 * k;
      } else if (q < 0.52) {
        const k = easeOutBack(clamp((q - 0.24) / 0.28, 0, 1));
        sx *= 1.26 - 0.4 * k;
        sy *= 0.78 + 0.58 * k;
      } else if (q < 0.68) {
        const k = (q - 0.52) / 0.16;
        sx *= 0.86 + 0.5 * k;
        sy *= 1.36 + 0.08 * k;
      } else {
        const k = (q - 0.68) / 0.32;
        const s = 1.36 * (1 - k * k);
        sx *= Math.max(0.01, s * 1.08);
        sy *= Math.max(0.01, s * 0.92);
      }
      alpha = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3;
    }
    const happy = popping && popQ >= 0.18;
    const blinkPhase = (now + seed * 40) % 3400;
    const blink = popping ? popQ < 0.18 : blinkPhase < 130;
    const hinted = this.hint && (this.grid.flat().find((q) => q?.id === p.id) ? this.hint.some((h) => this.grid[Math.floor(h / N)][h % N]?.id === p.id) : false);
    if (hinted && !popping) {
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
    ctx.scale(sx, sy);

    const pal = p.sp === "rainbow" ? null : PALETTES[p.t];
    if (p.sp === "row" || p.sp === "col") {
      drawPulseHalo(ctx, half, size, now, seed, "#FFFFFF", "#FF8FB5");
    } else if (p.sp === "heart") {
      drawPulseHalo(ctx, half, size, now, seed, "#FFD27A", "#FF7AA8");
    } else if (p.sp === "rainbow") {
      drawRainbowStarburst(ctx, half, now);
      drawPulseHalo(ctx, half, size, now, seed, "#FFFFFF", "#C9A8FF");
    }
    // tile
    rr(ctx, -half, -half + 2, size, size, 13);
    ctx.fillStyle = "rgba(190,120,150,0.18)";
    ctx.fill();
    rr(ctx, -half, -half, size, size, 13);
    if (pal) {
      ctx.fillStyle = pal.tile;
      ctx.fill();
      if (p.sp === "none") {
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = pal.tileEdge;
        ctx.stroke();
      }
    } else {
      const g = ctx.createLinearGradient(-half, -half, half, half);
      g.addColorStop(0, "#FFE6F2");
      g.addColorStop(0.5, "#EFE6FF");
      g.addColorStop(1, "#E0F2FF");
      ctx.fillStyle = g;
      ctx.fill();
    }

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
    }

    // glossy highlight
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ellipse(ctx, -half * 0.42, -half * 0.62, half * 0.36, half * 0.16, -0.35);
    ctx.fill();

    const R = CELL * 0.3;
    ctx.save();
    ctx.translate(0, 2);
    if (p.sp === "rainbow") drawRainbowStar(ctx, R * 1.05, now, blink);
    else drawAnimal(ctx, p.t, R, blink, happy);
    ctx.restore();

    // chubby happy cheeks while puffing up before the pop
    if (popping && popQ > 0.2 && popQ < 0.8) {
      const puff = Math.sin(clamp((popQ - 0.2) / 0.6, 0, 1) * Math.PI);
      ctx.save();
      ctx.globalAlpha *= 0.35 + 0.45 * puff;
      ctx.fillStyle = "#FF8FB1";
      for (const sd of [-1, 1]) {
        ellipse(ctx, sd * R * 1.02, R * 0.34, R * (0.2 + 0.2 * puff), R * (0.15 + 0.15 * puff));
        ctx.fill();
      }
      ctx.restore();
      // tiny joy sparkle above the head
      ctx.save();
      ctx.globalAlpha *= puff;
      ctx.fillStyle = "#FFFFFF";
      sparklePath(ctx, R * 0.9, -R * 1.25, R * 0.22 * (0.6 + puff));
      ctx.fill();
      ctx.restore();
    }
    // white "噗叽" flash at the burst moment
    if (popping && popQ >= 0.62 && popQ < 0.86) {
      const f = (popQ - 0.62) / 0.24;
      ctx.save();
      ctx.globalAlpha *= 0.75 * (1 - f);
      ctx.fillStyle = "#FFFFFF";
      ellipse(ctx, 0, 0, half * (0.7 + 0.8 * f), half * (0.7 + 0.8 * f));
      ctx.fill();
      ctx.restore();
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

    // selection ring
    const cell = this.cellOf(p.id);
    if (cell && this.selected === cell.r * N + cell.c && this.phase === "idle") {
      ctx.save();
      ctx.strokeStyle = "#FF6F9C";
      ctx.lineWidth = 3;
      const k = 1 + 0.04 * Math.sin(now / 150);
      rr(ctx, x - half * k - 1, y - half * k - 1, size * k + 2, size * k + 2, 14);
      ctx.stroke();
      ctx.restore();
    }
    if (hinted && !popping) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,180,60," + (0.5 + 0.5 * Math.sin(now / 160)).toFixed(3) + ")";
      ctx.lineWidth = 3.5;
      rr(ctx, x - half - 1, y - half - 1, size + 2, size + 2, 14);
      ctx.stroke();
      ctx.restore();
    }
  }

  draw(ctx: CanvasRenderingContext2D, now: number): void {
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 8 * this.shake, (Math.random() - 0.5) * 8 * this.shake);
    this.drawBackground(ctx, now);
    ctx.save();
    rr(ctx, 0, 0, LOGICAL, LOGICAL, 22);
    ctx.clip();
    // beams: candy-stripe light ribbons that sweep out from the stripe with sparkles
    for (const b of this.beams) {
      const q = clamp((now - b.t0 - b.delay) / 520, 0, 1);
      if (now - b.t0 < b.delay) continue;
      ctx.save();
      const fade = q < 0.2 ? q / 0.2 : 1 - (q - 0.2) / 0.8;
      const grow = easeOutCubic(clamp(q / 0.45, 0, 1));
      const w = CELL * (0.95 - 0.45 * q);
      const drawBand = (horizontal: boolean): void => {
        const cx0 = horizontal ? b.x : b.x;
        const len = LOGICAL * grow;
        ctx.save();
        ctx.globalAlpha = 0.42 * fade;
        ctx.fillStyle = b.color;
        if (horizontal) rr(ctx, cx0 - len, b.y - w * 0.75, len * 2, w * 1.5, w);
        else rr(ctx, b.x - w * 0.75, b.y - len, w * 1.5, len * 2, w);
        ctx.fill();
        ctx.globalAlpha = 0.8 * fade;
        ctx.fillStyle = "#FFFFFF";
        if (horizontal) rr(ctx, cx0 - len, b.y - w * 0.22, len * 2, w * 0.44, w);
        else rr(ctx, b.x - w * 0.22, b.y - len, w * 0.44, len * 2, w);
        ctx.fill();
        // little sparkles riding the ribbon
        ctx.globalAlpha = 0.9 * fade;
        for (let k = -3; k <= 3; k++) {
          if (k === 0) continue;
          const d = k * CELL * 1.1 * grow;
          const px = horizontal ? b.x + d : b.x;
          const py = horizontal ? b.y : b.y + d;
          if (px < 0 || px > LOGICAL || py < 0 || py > LOGICAL) continue;
          ctx.fillStyle = k % 2 === 0 ? "#FFF4B8" : "#FFD1E3";
          const ss = 5 + 2 * Math.sin(now / 90 + k);
          sparklePath(ctx, px, py + (horizontal ? (k % 2) * 6 - 3 : 0), ss);
          ctx.fill();
        }
        ctx.restore();
      };
      if (b.kind === "row" || b.kind === "cross") drawBand(true);
      if (b.kind === "col" || b.kind === "cross") drawBand(false);
      ctx.restore();
    }
    for (const rg of this.rings) {
      if (now - rg.t0 < rg.delay) continue;
      const q = clamp((now - rg.t0 - rg.delay) / 640, 0, 1);
      const fade = q < 0.15 ? q / 0.15 : 1 - (q - 0.15) / 0.85;
      const rad = rg.r * easeOutCubic(q);
      ctx.save();
      if (rg.style === "heart") {
        // double soft pink ripple + little hearts riding the wave
        ctx.globalAlpha = 0.22 * fade;
        ctx.fillStyle = "#FFD1E3";
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.85 * fade;
        ctx.strokeStyle = "#FF8FB5";
        ctx.lineWidth = 7 * (1 - q) + 1.5;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.6 * fade;
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 3 * (1 - q) + 1;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rad * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        const hearts = 6;
        for (let k = 0; k < hearts; k++) {
          const a = (k / hearts) * Math.PI * 2 + q * 0.8;
          const hx = rg.x + Math.cos(a) * rad;
          const hy = rg.y + Math.sin(a) * rad;
          ctx.globalAlpha = 0.9 * fade;
          ctx.fillStyle = k % 2 ? "#FF9FC0" : "#FFC2D6";
          heartPath(ctx, hx, hy - 4, 9 * (1 - q * 0.5));
          ctx.fill();
        }
      } else {
        // rainbow stardust: pastel ring + orbiting stars
        const cols = ["#FF9EC4", "#FFD27A", "#A8E6A1", "#8FD3FF", "#C9A8FF"];
        ctx.globalAlpha = 0.8 * fade;
        ctx.lineWidth = 6 * (1 - q) + 1.5;
        for (let k = 0; k < cols.length; k++) {
          ctx.strokeStyle = cols[k];
          ctx.beginPath();
          const a0 = (k / cols.length) * Math.PI * 2 + q * 2;
          ctx.arc(rg.x, rg.y, rad, a0, a0 + (Math.PI * 2) / cols.length - 0.08);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.45 * fade;
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rad * 0.66, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 - q * 1.4;
          const rr3 = rad * (k % 2 ? 1.08 : 0.84);
          ctx.globalAlpha = 0.95 * fade;
          ctx.fillStyle = cols[k % cols.length];
          starPath(ctx, rg.x + Math.cos(a) * rr3, rg.y + Math.sin(a) * rr3, 7 * (1 - q * 0.4), 3.2 * (1 - q * 0.4));
          ctx.fill();
        }
      }
      ctx.restore();
    }
    // pieces
    const pieces: Piece[] = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const p = this.grid[r][c];
      if (p) pieces.push(p);
    }
    // pieces mid-pop that were removed from grid are already null after POP_MS, so draw while still in grid
    for (const p of pieces) this.drawPiece(ctx, p, now);

    // particles
    for (const pt of this.particles) {
      if (pt.delay > 0) continue;
      const q = clamp(pt.life / pt.max, 0, 1);
      // pop in with a tiny overshoot, then gently shrink away
      const grow = q < 0.18 ? easeOutBack(q / 0.18) : 1 - 0.45 * ((q - 0.18) / 0.82);
      ctx.save();
      ctx.globalAlpha = q < 0.65 ? 1 : 1 - (q - 0.65) / 0.35;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.scale(Math.max(0.01, grow), Math.max(0.01, grow));
      ctx.fillStyle = pt.color;
      if (pt.kind === 0) {
        heartPath(ctx, 0, -pt.size * 0.4, pt.size * 1.4);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ellipse(ctx, -pt.size * 0.22, -pt.size * 0.02, pt.size * 0.12, pt.size * 0.09);
        ctx.fill();
      } else if (pt.kind === 1) {
        starPath(ctx, 0, 0, pt.size * 0.85, pt.size * 0.4);
        ctx.fill();
      } else if (pt.kind === 2) {
        sparklePath(ctx, 0, 0, pt.size * 0.85);
        ctx.fill();
      } else if (pt.kind === 3) {
        // bubble
        ctx.globalAlpha *= 0.85;
        ctx.fillStyle = pt.tint;
        ctx.globalAlpha *= 0.45;
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = (q < 0.65 ? 1 : 1 - (q - 0.65) / 0.35) * 0.9;
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#FFFFFF";
        ellipse(ctx, -pt.size * 0.32, -pt.size * 0.34, pt.size * 0.2, pt.size * 0.14, -0.6);
        ctx.fill();
      } else if (pt.kind === 4) {
        // soft jelly crumb
        rr(ctx, -pt.size * 0.55, -pt.size * 0.45, pt.size * 1.1, pt.size * 0.9, pt.size * 0.4);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ellipse(ctx, -pt.size * 0.15, -pt.size * 0.18, pt.size * 0.22, pt.size * 0.1);
        ctx.fill();
      } else {
        // expanding bubble ring
        const rr4 = pt.size * (0.4 + 1.6 * easeOutCubic(q));
        ctx.globalAlpha *= 0.8 * (1 - q);
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 3 * (1 - q) + 0.8;
        ctx.beginPath();
        ctx.arc(0, 0, rr4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, rr4 * 1.12, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    // floating texts
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const f of this.floats) {
      if (now < f.t0) continue;
      const q = clamp((now - f.t0) / f.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = q < 0.72 ? 1 : 1 - (q - 0.72) / 0.28;
      // jelly pop-in: overshoot then a damped wobble
      const intro = q < 0.24 ? easeOutBack(q / 0.24) : 1;
      const wob = q >= 0.24 ? Math.sin((q - 0.24) * 22) * Math.exp(-(q - 0.24) * 7) * 0.08 : 0;
      const rise = f.style === "combo" ? q * 22 : q * 34;
      ctx.translate(f.x, f.y - rise);
      ctx.rotate(f.tilt * (1 - q));
      ctx.scale(Math.max(0.01, intro * (1 + wob)), Math.max(0.01, intro * (1 - wob)));
      const weight = f.style === "combo" ? 900 : 800;
      ctx.font = weight + " " + f.size + "px " + CUTE_FONT;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      if (f.style === "combo") {
        // candy outline: thick pink rim, white inner rim, sweet fill
        ctx.lineWidth = 9;
        ctx.strokeStyle = "#FF8FB5";
        ctx.strokeText(f.text, 0, 2);
        ctx.lineWidth = 6;
        ctx.strokeStyle = "#FFFFFF";
        ctx.strokeText(f.text, 0, 0);
        const g = ctx.createLinearGradient(0, -f.size * 0.6, 0, f.size * 0.6);
        g.addColorStop(0, "#FF9FC4");
        g.addColorStop(1, "#F25C92");
        ctx.fillStyle = g;
        ctx.fillText(f.text, 0, 0);
        // tiny hearts on both sides
        ctx.fillStyle = "#FFB3CC";
        const tw = ctx.measureText(f.text).width;
        heartPath(ctx, -tw / 2 - 12, -4, 11);
        ctx.fill();
        heartPath(ctx, tw / 2 + 12, -4, 11);
        ctx.fill();
      } else {
        ctx.lineWidth = f.style === "label" ? 6 : 7;
        ctx.strokeStyle = f.style === "label" ? "#FFB3CC" : "rgba(255,255,255,0.98)";
        ctx.strokeText(f.text, 0, 1.5);
        if (f.style === "label") {
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = "#FFFFFF";
          ctx.strokeText(f.text, 0, 0);
        }
        ctx.fillStyle = f.style === "label" ? "#E8558A" : f.color === "#FFFFFF" ? "#E8558A" : f.color;
        ctx.fillText(f.text, 0, 0);
      }
      ctx.restore();
    }
    // banners
    for (const b of this.banners) {
      const q = clamp((now - b.t0) / b.life, 0, 1);
      const inP = clamp(q / 0.18, 0, 1);
      const outP = q > 0.8 ? (q - 0.8) / 0.2 : 0;
      ctx.save();
      ctx.globalAlpha = 1 - outP;
      ctx.translate(LOGICAL / 2, LOGICAL * 0.5);
      const s = easeOutBack(inP);
      ctx.scale(s, s);
      const w = LOGICAL * 0.82;
      const h = b.sub ? 74 : 56;
      rr(ctx, -w / 2, -h / 2 + 3, w, h, 24);
      ctx.fillStyle = "rgba(200,110,150,0.25)";
      ctx.fill();
      rr(ctx, -w / 2, -h / 2, w, h, 24);
      ctx.fillStyle = "rgba(255,255,255,0.96)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = b.color;
      ctx.stroke();
      ctx.fillStyle = b.color;
      heartPath(ctx, -w / 2 + 26, -12, 18);
      ctx.fill();
      heartPath(ctx, w / 2 - 26, -12, 18);
      ctx.fill();
      ctx.fillStyle = "#D94F82";
      ctx.font = "800 24px system-ui, -apple-system, 'PingFang SC', sans-serif";
      ctx.fillText(b.text, 0, b.sub ? -12 : 0);
      if (b.sub) {
        ctx.fillStyle = "#8A6A78";
        ctx.font = "600 14px system-ui, -apple-system, 'PingFang SC', sans-serif";
        ctx.fillText(b.sub, 0, 18);
      }
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
  }
}

// ---------------- Component ----------------
export default function AnimalMatchGame() {
  const theme = useGrokTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const sfxRef = useRef<Sfx | null>(null);
  const [mode, setMode] = useState<Mode>("level");
  const modeRef = useRef<Mode>("level");
  const [muted, setMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [soundTip, setSoundTip] = useState<"show" | "leaving" | "gone">("show");
  const [soundTipCollapse, setSoundTipCollapse] = useState(false);
  const [soundTipFaded, setSoundTipFaded] = useState(false);
  const soundTipRef = useRef<"show" | "leaving" | "gone">("show");
  const soundTipHoldRef = useRef(false);
  const soundTipTimerRef = useRef<number | null>(null);
  const [hud, setHud] = useState<Hud>({ level: 1, score: 0, moves: 20, combo: 0, goals: [12], goalScore: 1500, best: 0, overlay: "none" });

  const collapseSoundTip = (): void => {
    if (soundTipRef.current === "gone") return;
    soundTipHoldRef.current = false;
    setSoundTipCollapse(true);
    if (soundTipTimerRef.current != null) window.clearTimeout(soundTipTimerRef.current);
    soundTipTimerRef.current = window.setTimeout(() => {
      soundTipRef.current = "gone";
      setSoundTip("gone");
      setSoundTipCollapse(false);
      setSoundTipFaded(false);
      soundTipTimerRef.current = null;
    }, 360);
  };

  const dismissSoundTip = (holdLayout = false): void => {
    if (soundTipRef.current !== "show") return;
    soundTipRef.current = "leaving";
    setSoundTip("leaving");
    if (holdLayout) {
      soundTipHoldRef.current = true;
      setSoundTipFaded(true);
      return;
    }
    collapseSoundTip();
  };

  const releaseSoundTipHold = (): void => {
    if (!soundTipHoldRef.current) return;
    collapseSoundTip();
  };

  useEffect(() => {
    const sfx = new Sfx();
    sfxRef.current = sfx;
    const game = new Game((h) => setHud(h));
    gameRef.current = game;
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
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("touchstart", unlockAudio);
      window.removeEventListener("touchend", unlockAudio);
      window.removeEventListener("click", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      canvas.removeEventListener("touchmove", blockScroll);
      if (soundTipTimerRef.current != null) window.clearTimeout(soundTipTimerRef.current);
    };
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
    dismissSoundTip(true);
    g.pointerDown(p.x, p.y, s);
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
    releaseSoundTipHold();
  };

  const changeMode = (m: Mode): void => {
    if (m === modeRef.current) return;
    modeRef.current = m;
    setMode(m);
    gameRef.current?.reset(m, m === "level" ? hud.level : 1);
  };
  const restart = (): void => {
    const g = gameRef.current;
    if (g) g.reset(modeRef.current, modeRef.current === "level" ? g.level : 1);
  };
  const nextLevel = (): void => {
    const g = gameRef.current;
    if (g) g.reset("level", g.level + 1);
  };
  const hint = (): void => gameRef.current?.showHint();
  const toggleMute = (): void => {
    const s = sfxRef.current;
    if (!s) return;
    s.ensure();
    s.muted = !s.muted;
    setMuted(s.muted);
    if (!s.muted) s.play("select");
  };
  const previewSound = (): void => {
    const s = sfxRef.current;
    if (s) {
      s.previewCreamCat();
      setMuted(false);
    }
    dismissSoundTip();
  };

  const def = levelDef(hud.level);
  const dark = theme.kind === "dark";
  const pillBg = dark ? "rgba(255,182,206,0.16)" : "#FFF0F5";
  const pillBorder = dark ? "rgba(255,182,206,0.35)" : "#F8C9D9";
  const accent = dark ? "#FFB0C8" : "#D94F82";

  const wrap: CSSProperties = {
    width: "100%",
    maxWidth: 440,
    margin: "0 auto",
    padding: "max(8px, env(safe-area-inset-top)) max(6px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(6px, env(safe-area-inset-left))",
    boxSizing: "border-box",
    color: theme.text.primary,
    background: theme.bg.base,
    fontFamily: theme.font.family,
    display: "flex",
    flexDirection: "column",
    gap: 8,
    userSelect: "none",
    WebkitUserSelect: "none",
  };
  const pill: CSSProperties = {
    background: pillBg,
    border: "1px solid " + pillBorder,
    borderRadius: 14,
    padding: "6px 8px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 0,
    flex: 1,
  };
  const label: CSSProperties = { fontSize: 11, color: theme.text.secondary, lineHeight: "14px" };
  const value: CSSProperties = { fontSize: 18, fontWeight: 700, lineHeight: "22px", color: theme.text.primary, fontVariantNumeric: "tabular-nums" };
  const btn = (primary: boolean): CSSProperties => ({
    flex: 1,
    border: "1px solid " + (primary ? "transparent" : pillBorder),
    background: primary ? (dark ? "#E77CA0" : "#FF8FB1") : pillBg,
    color: primary ? "#FFFFFF" : theme.text.primary,
    borderRadius: 999,
    padding: "9px 6px",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: "inherit",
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

  return (
    <div style={wrap}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ fontSize: 18, fontWeight: 800, color: accent, whiteSpace: "nowrap" }}>🐾 萌宠消消乐</div>
        <div style={{ display: "flex", background: pillBg, border: "1px solid " + pillBorder, borderRadius: 999, padding: 3, flex: "0 1 190px" }}>
          <button type="button" style={seg(mode === "level")} onClick={() => changeMode("level")}>关卡模式</button>
          <button type="button" style={seg(mode === "relax")} onClick={() => changeMode("relax")}>休闲模式</button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 6 }}>
        <div style={pill}>
          <div style={label}>{mode === "level" ? "关卡" : "模式"}</div>
          <div style={value}>{mode === "level" ? hud.level : "∞"}</div>
        </div>
        <div style={{ ...pill, flex: 2.2 }}>
          <div style={label}>{mode === "level" ? "目标" : "最高分"}</div>
          {mode === "level" ? (
            <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", justifyContent: "center" }}>
              {def.goals.map((g, i) => {
                const left = hud.goals[i] ?? 0;
                return (
                  <span key={g.t} style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 14, fontWeight: 700 }}>
                    <span style={{ width: 16, height: 16, borderRadius: 6, background: PALETTES[g.t].tile, border: "1.5px solid " + PALETTES[g.t].tileEdge, display: "inline-block" }} />
                    <span style={{ color: left <= 0 ? theme.text.tertiary : theme.text.primary }}>{left <= 0 ? "✓" : left}</span>
                  </span>
                );
              })}
              <span style={{ fontSize: 12, color: hud.score >= hud.goalScore ? theme.text.tertiary : theme.text.secondary }}>
                {hud.score >= hud.goalScore ? "分数 ✓" : hud.score + "/" + hud.goalScore}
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

      {soundTip !== "gone" && (
        <div
          className={
            "sound-tip" +
            (soundTip === "leaving" && !soundTipCollapse ? " sound-tip-leave" : "") +
            (soundTipCollapse ? " sound-tip-collapse" : "") +
            (soundTipCollapse && soundTipFaded ? " sound-tip-leave" : "")
          }
          role="status"
          aria-live="polite"
        >
          <p className="sound-tip-text">🐾 打开声音玩更治愈！内含小猫“喵~”等萌宠专属音效，记得调大音量哦～</p>
          <div className="sound-tip-actions">
            <button type="button" className="sound-tip-preview" onClick={previewSound}>
              🔊 试听一下
            </button>
            <button type="button" className="sound-tip-close" onClick={() => dismissSoundTip()} aria-label="关闭音效提示">
              ×
            </button>
          </div>
        </div>
      )}

      <div style={{ position: "relative", width: "100%" }}>
        <canvas
          ref={canvasRef}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          style={{ width: "100%", aspectRatio: "1 / 1", display: "block", touchAction: "none", borderRadius: 22, border: "1px solid " + pillBorder }}
        />
        {hud.combo >= 2 && (
          <div style={{ position: "absolute", top: 8, right: 10, background: "rgba(255,255,255,0.9)", color: "#E8558A", borderRadius: 999, padding: "2px 10px", fontSize: 13, fontWeight: 800, pointerEvents: "none" }}>
            连击 x{hud.combo}
          </div>
        )}
        {hud.overlay !== "none" && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,240,246,0.55)", borderRadius: 22 }}>
            <div style={{ background: "#FFFFFF", color: "#5A3A48", borderRadius: 22, padding: "18px 20px", width: "76%", textAlign: "center", boxShadow: "0 8px 24px rgba(200,110,150,0.25)", border: "2px solid #FFC1D6" }}>
              <div style={{ fontSize: 40, lineHeight: "44px" }}>{hud.overlay === "lose" ? "🥺" : "🎉"}</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: "#D94F82", marginTop: 4 }}>
                {hud.overlay === "win" ? "过关啦！" : hud.overlay === "lose" ? "差一点点～" : "全部通关！"}
              </div>
              <div style={{ fontSize: 13, marginTop: 6, color: "#8A6A78" }}>
                {hud.overlay === "lose" ? "步数用完了，小动物们还想再试一次" : "得分 " + hud.score + " · 小动物们谢谢你！"}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                {hud.overlay === "win" ? (
                  <button type="button" style={btn(true)} onClick={nextLevel}>下一关</button>
                ) : (
                  <button type="button" style={btn(true)} onClick={restart}>再玩一次</button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" style={btn(false)} onClick={restart}>重新开始</button>
        <button type="button" style={btn(false)} onClick={hint}>💡 提示</button>
        <button type="button" style={btn(false)} onClick={toggleMute}>{muted ? "🔇 音效关" : "🔊 音效开"}</button>
        <button type="button" style={btn(false)} onClick={() => setShowHelp((v) => !v)}>玩法</button>
      </div>

      {showHelp ? (
        <div style={{ background: pillBg, border: "1px solid " + pillBorder, borderRadius: 14, padding: "10px 12px", fontSize: 13, lineHeight: "20px", color: theme.text.primary }}>
          <div>· 滑动或点选相邻的两只小动物交换，三个相同即可消除。</div>
          <div>· 四个连成一线 → <b>条纹小动物</b>，消除一整行或一整列。</div>
          <div>· L / T 形 → <b>爱心炸弹小动物</b>，炸掉周围 3×3。</div>
          <div>· 五个连成一线 → <b>彩虹星星精灵</b>，和任意小动物交换可清除该种类的全部。</div>
          <div>· 两只特殊小动物互换 → <b>小动物大合作！</b> 触发超强组合技。</div>
        </div>
      ) : (
        <div style={{ fontSize: 12, color: theme.text.tertiary, textAlign: "center" }}>滑动或点选相邻小动物交换 · 特殊小动物互换可触发合作技</div>
      )}
    </div>
  );
}
