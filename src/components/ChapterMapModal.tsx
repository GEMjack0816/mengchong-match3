import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { CHAPTERS, chapterOf } from "../game/chapters";
import { chestReward } from "../game/petHouseData";
import type { LevelRecord, PetHouseState } from "../game/types";
import { MAX_LEVEL, isChallengeLevel, isMilestoneChest } from "../game/types";
import { AnimalAvatar } from "./AnimalAvatar";
import { ChapterScene } from "./ChapterScene";

interface Props {
  currentLevel: number;
  maxUnlocked: number;
  records: Record<string, LevelRecord>;
  house: PetHouseState;
  onClose: () => void;
  onPick: (level: number) => void;
  onClaimChest: (level: number) => void;
  runFrom?: number;
  runTo?: number;
  onRunDone?: () => void;
}

function nodePos(index: number, total: number): { x: number; y: number } {
  const t = total <= 1 ? 0 : index / (total - 1);
  const x = 50 + Math.sin(index * 0.72) * 28;
  const y = 7 + t * 86;
  return { x, y };
}

function smoothPath(points: { x: number; y: number }[]): string {
  if (!points.length) return "";
  let d = "M" + points[0].x + " " + points[0].y;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const cur = points[i];
    const mx = (prev.x + cur.x) / 2;
    const my = (prev.y + cur.y) / 2;
    d += " Q" + prev.x + " " + prev.y + " " + mx + " " + my;
  }
  const last = points[points.length - 1];
  d += " T" + last.x + " " + last.y;
  return d;
}

export function ChapterMapModal({
  currentLevel,
  maxUnlocked,
  records,
  house,
  onClose,
  onPick,
  onClaimChest,
  runFrom,
  runTo,
  onRunDone,
}: Props) {
  const initial = chapterOf(currentLevel).id;
  const [chapterId, setChapterId] = useState(initial);
  const [preview, setPreview] = useState(false);
  const [runner, setRunner] = useState<{ x: number; y: number } | null>(null);
  const [prints, setPrints] = useState<{ id: number; x: number; y: number }[]>([]);
  const [cheer, setCheer] = useState(false);
  const pathRef = useRef<SVGPathElement | null>(null);
  const chapter = CHAPTERS.find((c) => c.id === chapterId) ?? CHAPTERS[0];
  const totalStars = useMemo(() => Object.values(records).reduce((s, r) => s + (r.stars || 0), 0), [records]);
  const levels = [];
  for (let i = chapter.from; i <= chapter.to; i++) levels.push(i);
  const companion = house.pets[house.companionPet] ?? house.pets[0];
  const standLevel = Math.min(maxUnlocked, chapter.to);
  const points = levels.map((_, i) => {
    const p = nodePos(i, levels.length);
    return { x: (p.x / 100) * 320, y: (p.y / 100) * 860 };
  });
  const path = smoothPath(points);

  useEffect(() => {
    if (!runFrom || !runTo) return;
    if (runFrom < chapter.from || runTo > chapter.to) return;
    const pathEl = pathRef.current;
    if (!pathEl) return;
    const fromIdx = runFrom - chapter.from;
    const toIdx = runTo - chapter.from;
    const len = pathEl.getTotalLength();
    const start = (fromIdx / Math.max(1, levels.length - 1)) * len;
    const end = (toIdx / Math.max(1, levels.length - 1)) * len;
    const t0 = performance.now();
    const dur = 1600;
    let raf = 0;
    let printId = 1;
    const tick = (now: number): void => {
      const q = Math.min(1, (now - t0) / dur);
      const at = start + (end - start) * q;
      const pt = pathEl.getPointAtLength(at);
      setRunner({ x: (pt.x / 320) * 100, y: (pt.y / 860) * 100 });
      if (printId < 10 && q > printId / 10) {
        setPrints((prev) => [...prev, { id: printId, x: (pt.x / 320) * 100, y: (pt.y / 860) * 100 }]);
        printId += 1;
      }
      if (q < 1) raf = requestAnimationFrame(tick);
      else {
        setCheer(true);
        window.setTimeout(() => {
          setCheer(false);
          setRunner(null);
          onRunDone?.();
        }, 700);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [runFrom, runTo, chapter.from, chapter.to, levels.length, onRunDone]);

  const overlay: CSSProperties = {
    position: "fixed",
    inset: 0,
    background: "rgba(70, 62, 88, 0.28)",
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "center",
    zIndex: 40,
    padding: "12px 8px calc(12px + env(safe-area-inset-bottom))",
  };

  return (
    <div style={overlay} role="dialog" aria-label="关卡地图" data-testid="chapter-map">
      <div className="house-sheet map-sheet" style={{ background: chapter.bg }}>
        <div className="house-head">
          <div>
            <div className="house-title">🗺️ 冒险小路</div>
            <div className="house-wallet">
              总星数 {totalStars} / {MAX_LEVEL * 3} · 已解锁 {maxUnlocked} 关
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭地图">
            ×
          </button>
        </div>
        <div className="chapter-tabs">
          {CHAPTERS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={c.id === chapterId ? "on" : ""}
              data-testid={"chapter-tab-" + c.id}
              onClick={() => setChapterId(c.id)}
              style={{ borderColor: c.accent }}
            >
              {c.icon} {c.name}
            </button>
          ))}
        </div>
        <div className="chapter-preview">
          <div>
            <b>
              {chapter.icon} {chapter.name}
            </b>
            <span className="muted"> · {chapter.subtitle}</span>
          </div>
          <button type="button" className="chip" onClick={() => setPreview((v) => !v)} data-testid="obstacle-preview">
            {preview ? "收起玩法" : "障碍预览"}
          </button>
        </div>
        {preview && <div className="preview-box">{chapter.preview}</div>}
        <div className="adventure-map" data-testid="adventure-map">
          <div className="map-canvas">
          <ChapterScene chapter={chapter} full />
          <svg className="adventure-path" viewBox="0 0 320 860" preserveAspectRatio="none">
            <path d={path} fill="none" stroke="#F6E2C4" strokeWidth="14" strokeLinecap="round" />
            <path ref={pathRef} d={path} fill="none" stroke="#E8C9A0" strokeWidth="6" strokeLinecap="round" strokeDasharray="8 8" />
          </svg>
          {prints.map((p) => (
            <span key={p.id} className="map-print" style={{ left: p.x + "%", top: p.y + "%" }} />
          ))}
          {runner && (
            <div className={"map-runner" + (cheer ? " cheer" : "")} data-testid="map-runner" style={{ left: runner.x + "%", top: runner.y + "%" }}>
              <AnimalAvatar t={house.companionPet} size={40} accessory={companion.worn} level={companion.level} mood="cute" />
            </div>
          )}
          {levels.map((lv, i) => {
            const locked = lv > maxUnlocked;
            const rec = records[String(lv)];
            const pos = nodePos(i, levels.length);
            const chest = isMilestoneChest(lv);
            const challenge = isChallengeLevel(lv);
            const claimed = house.claimedChests.includes(lv);
            const canClaim = chest && !!rec?.cleared && !claimed;
            return (
              <div key={lv} className="adv-node-wrap" style={{ left: pos.x + "%", top: pos.y + "%" }}>
                <button
                  type="button"
                  className={
                    "level-node adv-node" +
                    (lv === currentLevel ? " current" : "") +
                    (locked ? " locked" : "") +
                    (challenge ? " challenge" : "")
                  }
                  disabled={locked}
                  onClick={() => onPick(lv)}
                  data-testid={"level-" + lv}
                >
                  <div className="lv-num">{locked ? "🔒" : challenge ? "👑" + lv : lv}</div>
                  <div className="map-stars">
                    {[1, 2, 3].map((s) => (
                      <span key={s} className={s <= (rec?.stars ?? 0) ? "lit" : ""} />
                    ))}
                  </div>
                  {challenge && <div className="challenge-tag">主题挑战</div>}
                </button>
                {chest && (
                  <button
                    type="button"
                    className={"chest-btn" + (canClaim ? " ready" : "") + (claimed ? " opened" : "")}
                    disabled={!canClaim}
                    onClick={() => onClaimChest(lv)}
                    data-testid={"chest-" + lv}
                    aria-label={"第" + lv + "关宝箱"}
                  >
                    {claimed ? "📭" : "🎁"}
                  </button>
                )}
                {!runner && lv === standLevel && standLevel >= chapter.from && standLevel <= chapter.to && (
                  <div className="map-companion" data-testid="map-companion">
                    <AnimalAvatar t={house.companionPet} size={36} accessory={companion.worn} level={companion.level} />
                  </div>
                )}
              </div>
            );
          })}
          <div className="map-chest-hint">每 5 关有宝箱 · 每 20 关是主题挑战 · 奖励含金币 {chestReward(5).coins}+</div>
          </div>
        </div>
      </div>
    </div>
  );
}
