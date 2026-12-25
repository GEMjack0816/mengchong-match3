import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { CHAPTERS, chapterOf, getLevel } from "../game/chapters";
import type { LevelRecord } from "../game/types";
import { MAX_LEVEL } from "../game/types";

interface Props {
  currentLevel: number;
  maxUnlocked: number;
  records: Record<string, LevelRecord>;
  onClose: () => void;
  onPick: (level: number) => void;
}

function Stars({ n }: { n: number }) {
  return (
    <span className="map-stars" aria-label={n + " 星"}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= n ? "lit" : ""} />
      ))}
    </span>
  );
}

export function ChapterMapModal({ currentLevel, maxUnlocked, records, onClose, onPick }: Props) {
  const initial = chapterOf(currentLevel).id;
  const [chapterId, setChapterId] = useState(initial);
  const [preview, setPreview] = useState(false);
  const chapter = CHAPTERS.find((c) => c.id === chapterId) ?? CHAPTERS[0];
  const totalStars = useMemo(() => Object.values(records).reduce((s, r) => s + (r.stars || 0), 0), [records]);
  const levels = [];
  for (let i = chapter.from; i <= chapter.to; i++) levels.push(i);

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
            <div className="house-title">🗺️ 萌宠地图</div>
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
        <div className="level-grid">
          {levels.map((lv) => {
            const locked = lv > maxUnlocked;
            const rec = records[String(lv)];
            const def = getLevel(lv);
            return (
              <button
                key={lv}
                type="button"
                className={"level-node" + (lv === currentLevel ? " current" : "") + (locked ? " locked" : "")}
                disabled={locked}
                onClick={() => onPick(lv)}
                data-testid={"level-" + lv}
              >
                <div className="lv-num">{locked ? "🔒" : lv}</div>
                <Stars n={rec?.stars ?? 0} />
                <div className="lv-meta">{def.moves}步</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
