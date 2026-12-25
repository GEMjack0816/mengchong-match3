import { useMemo, useState } from "react";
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
}

function nodePos(index: number, total: number): { x: number; y: number } {
  const t = total <= 1 ? 0 : index / (total - 1);
  const x = 50 + Math.sin(index * 0.72) * 28;
  const y = 7 + t * 86;
  return { x, y };
}

export function ChapterMapModal({ currentLevel, maxUnlocked, records, house, onClose, onPick, onClaimChest }: Props) {
  const initial = chapterOf(currentLevel).id;
  const [chapterId, setChapterId] = useState(initial);
  const [preview, setPreview] = useState(false);
  const chapter = CHAPTERS.find((c) => c.id === chapterId) ?? CHAPTERS[0];
  const totalStars = useMemo(() => Object.values(records).reduce((s, r) => s + (r.stars || 0), 0), [records]);
  const levels = [];
  for (let i = chapter.from; i <= chapter.to; i++) levels.push(i);
  const companion = house.pets[house.companionPet] ?? house.pets[0];
  const standLevel = Math.min(maxUnlocked, chapter.to);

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

  const path = levels
    .map((_, i) => {
      const p = nodePos(i, levels.length);
      return (i === 0 ? "M" : "L") + (p.x / 100) * 320 + " " + (p.y / 100) * 420;
    })
    .join(" ");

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
            <button key={c.id} type="button" className={c.id === chapterId ? "on" : ""} onClick={() => setChapterId(c.id)} style={{ borderColor: c.accent }}>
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
          <ChapterScene chapter={chapter} />
          <svg className="adventure-path" viewBox="0 0 320 420" preserveAspectRatio="none">
            <path d={path} fill="none" stroke="#F6E2C4" strokeWidth="14" strokeLinecap="round" />
            <path d={path} fill="none" stroke="#E8C9A0" strokeWidth="6" strokeLinecap="round" strokeDasharray="8 8" />
          </svg>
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
                {lv === standLevel && standLevel >= chapter.from && standLevel <= chapter.to && (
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
  );
}
