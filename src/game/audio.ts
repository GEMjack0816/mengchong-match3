import type { SoundName } from "./types";
import { mulberry32 } from "./chapters";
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
  private silent = false;
  private lastAccent = new Map<SoundName, number>();

  get muted() { return this.silent; }
  set muted(value: boolean) {
    this.silent = value;
    if (!this.ctx || !this.master) return;
    // Fade scheduled tails too. Checking the flag alone only blocks new notes.
    const t = this.ctx.currentTime;
    const gain = this.master.gain;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(gain.value, t);
    gain.linearRampToValueAtTime(value ? 0 : 1.18, t + .012);
  }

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
        master.gain.value = this.muted ? 0 : 1.18;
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
        const random = mulberry32(8147);
        for (let i = 0; i < len; i++) d[i] = random() * 2 - 1;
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
  cry(t: number, at = .03): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    if (now - this.lastCry < 0.35) return;
    this.lastCry = now;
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

  // A short, centered low impact, then a rounded pop and spatial glass rim.
  // Number of audio voices stays bounded even on a board-wide clear.
  clear(hit: number, count: number, x: number, animal: number) {
    const ctx = this.ctx, out = this.out();
    if (!ctx || !out || this.muted) return;
    const power = Math.min(1, Math.max(0, (count - 3) / 10));
    const pitch = [392, 494, 587, 659, 784, 880, 988, 1175][Math.min(hit, 8) - 1];
    const special = ctx.currentTime - this.lastFx < .10;
    const gain = special ? .52 : 1;
    let dest = out;
    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.min(.46, Math.max(-.46, x - .5));
      panner.connect(out);
      dest = panner;
    }
    this.tone({ f: 235 - 30 * power, to: 91, dur: .12 + .12 * power, vol: (.09 + power * .075) * gain, attack: .004 });
    this.noise(0, .045, .06 * gain, 2200, 800);
    this.tone({ f: pitch * .74, mid: pitch * 1.22, to: pitch, dur: .145, attack: .007, vol: .123 * gain, dest });
    this.tone({ f: pitch * 2.02, to: pitch * 2, dur: .14, at: .019, attack: .004, vol: .033 * gain, dest });
    if (hit >= 2 || power >= .3) this.tone({ f: pitch * 1.5, at: .067, dur: .28, vol: .058 * gain, dest });
    if (hit >= 4) {
      this.tone({ f: pitch / 2, at: .055, dur: .33, vol: .076, type: "triangle", dest });
      this.chime(pitch * 2, .108, .033);
    }
    if (hit >= 7) {
      this.noise(.04, .25, .035, 950, 4600);
      this.chime(pitch * 2.5, .17, .024);
    }
    if (hit === 1 && !special && animal >= 0 && ctx.currentTime - this.lastCry > 1.65) this.cry(animal, .125);
  }

  fx(kind: "stripe" | "heart" | "rainbow"): void {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.currentTime - this.lastFx < .12) return;
    this.lastFx = ctx.currentTime;
    if (kind === "stripe") {
      this.noise(0, .26, .12, 580, 4100, "bandpass", .85);
      this.tone({ f: 440, to: 1480, dur: .24, vol: .087, attack: .052 });
      this.chime(1568, .17, .046);
    } else if (kind === "heart") {
      this.tone({ f: 295, to: 77, dur: .34, vol: .2, attack: .01 });
      this.noise(0, .21, .13, 980, 185, "lowpass");
      this.bubble(468, .078, .13);
      this.bubble(694, .155, .078);
    } else {
      this.noise(0, .34, .055, 600, 4200);
      this.tone({ f: 395, to: 1570, dur: .34, vol: .075, attack: .035 });
      [784, 1175, 1568, 1976].forEach((f, i) => this.chime(f, .076 * i, .066 - i * .008));
    }
  }

  room(action: "sleep" | "chase" | "window" | "feed" | "pet" | "cute", pet: number) {
    if (!this.ctx || this.muted) return;
    if (action === "sleep") {
      this.noise(0, .34, .065, 1400, 420);
      this.tone({ f: 320, to: 178, dur: .37, vol: .077, attack: .07 });
    } else if (action === "window") {
      this.noise(0, .35, .043, 650, 2640);
      this.chime(1568, .015, .055);
      this.chime(2349, .14, .03);
    } else if (action === "chase") {
      for (let i = 0; i < 4; i++) this.bubble(i % 2 ? 580 : 400, .095 * i, .075);
    } else {
      if (action === "feed") this.play("feed");
      if (action === "cute") this.bubble(740, .02, .08);
      this.cry(pet, action === "feed" ? .12 : .025);
    }
  }

  play(name: SoundName, combo = 1): void {
    if (!this.ctx || this.muted) return;
    // One crack per material per wave, regardless of how many cells broke.
    if (name === "ice" || name === "chain" || name === "honey" || name === "portal" ||
        name === "bubble" || name === "special" || name === "collect") {
      const now = this.ctx.currentTime;
      if (now - (this.lastAccent.get(name) ?? -1) < .115) return;
      this.lastAccent.set(name, now);
    }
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
      case "special":
        this.tone({ f: 740, to: 1480, at: .05, dur: .12, vol: .052 });
        this.chime(1760, .15, .042);
        break;
      case "coop":
        this.lastFx = this.ctx.currentTime;
        this.tone({ f: 195, to: 69, dur: .43, vol: .19, attack: .01 });
        this.noise(.025, .42, .095, 490, 4100);
        [587, 880, 1175, 1760, 2349].forEach((f, i) => this.chime(f, .082 * i, .085 - .01 * i));
        break;
      case "drop": {
        const now = this.ctx.currentTime;
        if (now - this.lastDrop < 0.15) break;
        this.lastDrop = now;
        this.tone({ f: 285, mid: 351, to: 178, dur: .09, vol: .059, attack: .005 });
        this.noise(0, .06, .032, 960, 370);
        break;
      }
      case "win":
        this.tone({ f: 180, to: 90, dur: .28, attack: .008, vol: .17 });
        this.noise(0, .25, .055, 540, 3200);
        this.bubble(400, .01, .085);
        break;
      case "lose":
        [4, 2, 1, 0].forEach((s, i) => this.tone({ f: penta[s] / 2, dur: 0.4, type: "sine", vol: 0.08, at: i * 0.17, attack: 0.04, lp: 1800 }));
        break;
      case "shuffle":
        for (let i = 0; i < 6; i++) this.musicBox(penta[3 + rand(6)], i * 0.055, 0.045, 0.25);
        break;
      case "bonus":
        this.tone({ f: 525, mid: 699, to: 553, dur: .098, vol: .06, attack: .006 });
        this.noise(.06, .06, .034, 1250, 550);
        break;
      case "star": {
        const f = [659, 880, 1175][Math.max(0, Math.min(2, combo - 1))];
        this.musicBox(f, 0, .12, .47);
        this.tone({ f: f * .5, dur: .24, vol: .075, type: "triangle", attack: .005 });
        this.chime(f * 2, .036, .037);
        break;
      }
      case "collect":
        this.tone({ f: 890, to: 1310, at: .136, dur: .115, vol: .036, attack: .01 });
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
}
