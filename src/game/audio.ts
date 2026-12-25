import type { SoundName } from "./types";
import { rand } from "./types";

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

export class Sfx {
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
      case "bonus":
        this.musicBox(1318.5, 0, 0.07, 0.28);
        this.chime(2093, 0.08, 0.03);
        break;
      case "star":
        [1568, 2093, 2637].forEach((f, i) => this.musicBox(f, i * 0.09, 0.07, 0.4));
        break;
      case "collect":
        this.tone({ f: 1400, to: 1900, dur: 0.12, type: "sine", vol: 0.05, attack: 0.01 });
        break;
      case "ice":
        this.tone({ f: 2400, to: 1400, dur: 0.12, type: "triangle", vol: 0.07, attack: 0.004, lp: 6000 });
        this.chime(3520, 0.02, 0.03);
        this.chime(4186, 0.06, 0.022);
        this.noise(0, 0.42, 0.02, 2400, 7000, "highpass", 0.8);
        break;
      case "honey":
        this.tone({ f: 280, to: 180, dur: 0.22, type: "sine", vol: 0.08, attack: 0.03, lp: 900 });
        break;
      case "bubble":
        this.bubble(760, 0, 0.1);
        break;
      case "chain":
        this.tone({ f: 520, to: 780, dur: 0.14, type: "triangle", vol: 0.07, attack: 0.01 });
        this.chime(1760, 0.08, 0.025);
        break;
      case "portal":
        this.noise(0, 0.28, 0.04, 600, 2400, "bandpass", 1.1);
        this.musicBox(1174.66, 0.06, 0.05, 0.3);
        break;
      case "feed":
        this.tone({ f: 660, to: 880, dur: 0.16, type: "sine", vol: 0.08, attack: 0.02 });
        this.musicBox(1318.5, 0.1, 0.05, 0.3);
        break;
      case "unlock":
        [0, 2, 4, 7].forEach((s, i) => this.musicBox(penta[s], i * 0.08, 0.07, 0.42));
        break;
      case "praise": {
        const idx = Math.min(penta.length - 1, Math.max(0, combo + 2));
        this.musicBox(penta[idx], 0, 0.08, 0.36);
        this.musicBox(penta[Math.min(penta.length - 1, idx + 2)], 0.08, 0.07, 0.4);
        if (combo >= 8) {
          [2637, 3136, 3520, 4186].forEach((c, i) => this.chime(c, 0.12 + i * 0.06, 0.034));
        }
        break;
      }
      case "hatch":
        [0, 2, 4, 5, 7, 9].forEach((s, i) => this.musicBox(penta[s], i * 0.09, 0.08, 0.5));
        [2637, 3136, 3520].forEach((c, i) => this.chime(c, 0.5 + i * 0.08, 0.03));
        break;
      case "cheer":
        this.tone({ f: 880, to: 1320, dur: 0.16, type: "sine", vol: 0.07, attack: 0.01 });
        this.musicBox(1568, 0.08, 0.05, 0.28);
        break;
    }
  }

  comboChord(): void {
    if (!this.ctx || this.muted) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.musicBox(f, i * 0.06, 0.08, 0.7));
    [2637, 3136, 3520, 4186].forEach((c, i) => this.chime(c, 0.28 + i * 0.07, 0.032));
    this.noise(0, 0.5, 0.028, 1800, 6200, "highpass", 0.7);
  }
}

