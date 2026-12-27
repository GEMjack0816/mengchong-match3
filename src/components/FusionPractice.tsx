import { useEffect, useRef, useState } from "react";
import type { Sfx } from "../game/audio";
import { Game } from "../game/engine";
import { FUSIONS } from "../game/feedback";
import { LOGICAL, type Sp } from "../game/types";

const samples = [
  ["cross", "双条纹", "row", "col", "横竖各清一条线"],
  ["sweep", "条纹＋爱心", "row", "heart", "横竖各扫三条线"],
  ["love", "双爱心", "heart", "heart", "炸开周围 5 × 5 格"],
  ["prism", "彩虹＋萌宠", "rainbow", "none", "清除同种萌宠"],
  ["fireworks", "彩虹＋条纹", "rainbow", "row", "同色萌宠变条纹，横竖齐发"],
  ["bouquet", "彩虹＋爱心", "rainbow", "heart", "同色萌宠变爱心，连环爆破"],
  ["nova", "双彩虹", "rainbow", "rainbow", "所有萌宠一起消除"],
] as const satisfies readonly [keyof typeof FUSIONS, string, Sp, Sp, string][];

export function FusionPractice({ sound }: { sound: Sfx }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [demo, setDemo] = useState({ index: 1 });
  const [kind, , first, second, info] = samples[demo.index];
  const [count, setCount] = useState(0);
  const replay = () => setDemo({ index: demo.index });

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    // A separate game with no storage, inventory, collection or reward hooks.
    const game = new Game({ onHud: h => {
      if (!h.moves || h.streak) setCount(h.streak?.hits ?? 0);
    } });
    game.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    game.reset("relax", 1);
    for (const [col, sp] of [[3, first], [4, second]] as const) {
      const piece = game.grid[3][col]!;
      piece.sp = sp;
      if (sp === "rainbow") piece.t = -1;
    }
    game.hint = [27, 28];
    game.after(440, () => game.trySwap(27, 28, sound));
    let raf = 0;
    let settledAt = 0;
    let previous = performance.now();
    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(50, now - previous));
      previous = now;
      game.update(game.time + dt, dt / 1000);
      ctx.setTransform(el.width / LOGICAL, 0, 0, el.height / LOGICAL, 0, 0);
      ctx.clearRect(0, 0, LOGICAL, LOGICAL);
      game.draw(ctx, game.time);
      if (game.moves > 0 && game.phase === "idle" && !settledAt) settledAt = game.time;
      if (!settledAt || game.time - settledAt < 1150) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [demo, first, second, sound]);

  return (
    <div className="fusion-lab" data-testid="practice">
      <button type="button" aria-label="重播当前组合" className="practice-board" onClick={replay}>
        <canvas ref={canvas} width={720} height={720} />
      </button>
      <div>
        <div className="practice-caption">
          <b>{FUSIONS[kind]}</b>
          {count > 1 && <strong>{count} 连消</strong>}
        </div>
        <p>{info}</p>
        <div className="practice-grid">
          {samples.map(([id, label], index) =>
            <button type="button" key={id} aria-pressed={demo.index === index} data-testid={"demo-" + id}
              onClick={() => setDemo({ index })}>{label}</button>)}
          <button type="button" className="replay" onClick={replay}>↻ 重播</button>
        </div>
        <p className="practice-note">点选组合直接体验，不消耗步数或道具</p>
      </div>
    </div>
  );
}
