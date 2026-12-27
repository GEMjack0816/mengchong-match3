import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { CHAPTERS, chapterOf } from "../game/chapters";
import { chestReward } from "../game/petHouseData";
import type { LevelRecord, PetHouseState } from "../game/types";
import { ITEM_META, MAX_LEVEL, isChallengeLevel, isMilestoneChest } from "../game/types";
import { AnimalAvatar } from "./AnimalAvatar";
import { JourneyArt, LandmarkArt, STOPS, Treasure } from "./JourneyArt";

interface Props {
  currentLevel: number;
  inProgress: boolean;
  confirmSwitch: boolean;
  maxUnlocked: number;
  records: Record<string, LevelRecord>;
  house: PetHouseState;
  onClose: () => void;
  onResume: () => void;
  onPick: (level: number) => void;
  onClaimChest: (level: number) => void;
  runFrom?: number;
  runTo?: number;
  onRunDone?: () => void;
}

function nodePos(index: number) {
  return { x: 50 + Math.sin(index * Math.PI / 5) * 26, y: (118 + index * 67) / 1480 * 100 };
}

// Pass through every button, keeping the same tangent on both sides of a bend.
function smoothPath(points: { x: number; y: number }[], count = points.length): string {
  let d = "M" + points[0].x + " " + points[0].y;
  for (let i = 1; i < count; i++) {
    const a = points[i - 1], b = points[i];
    const dx = (b.x - (points[i - 2] ?? a).x) / 6;
    const ex = ((points[i + 1] ?? b).x - a.x) / 6;
    const dy = (b.y - a.y) / 3;
    d += ` C${a.x + dx} ${a.y + dy} ${b.x - ex} ${b.y - dy} ${b.x} ${b.y}`;
  }
  return d;
}

export function ChapterMapModal({
  currentLevel,
  inProgress,
  confirmSwitch,
  maxUnlocked,
  records,
  house,
  onClose,
  onResume,
  onPick,
  onClaimChest,
  runFrom,
  runTo,
  onRunDone,
}: Props) {
  const focusLevel = inProgress ? currentLevel : runTo ?? (records[String(currentLevel)]?.cleared ? maxUnlocked : currentLevel);
  const [destination, visit] = useState({ level: focusLevel });
  const chapter = chapterOf(destination.level);
  const active = chapterOf(focusLevel).id === chapter.id;
  const album = useRef<HTMLDialogElement>(null);
  const [stamp, setStamp] = useState(0);
  const [bookOpen, setBookOpen] = useState(false);
  const showStamp = (index: number) => {
    setStamp(index);
    setBookOpen(true);
  };
  useLayoutEffect(() => {
    if (bookOpen) album.current?.showModal();
  }, [bookOpen]);
  const hasStamp = (i: number) => !!records[String(i * 5 + 1)]?.cleared;
  const stampCount = STOPS.filter((_, i) => hasStamp(i)).length;
  const first = stamp * 5 + 1;
  const regionStars = Array.from({ length: 5 }, (_, i) => records[String(first + i)]?.stars ?? 0)
    .reduce((a, b) => a + b, 0);
  const [picked, setPicked] = useState<number | null>(null);
  const [chestNotice, setChestNotice] = useState("");
  const changeDialog = useRef<HTMLDialogElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState(false);
  const [runner, setRunner] = useState<{ x: number; y: number } | null>(null);
  const [prints, setPrints] = useState<{ id: number; x: number; y: number }[]>([]);
  const [cheer, setCheer] = useState(false);
  const pathRef = useRef<SVGPathElement | null>(null);
  const totalStars = useMemo(() => Object.values(records).reduce((s, r) => s + (r.stars || 0), 0), [records]);
  const levels = [];
  for (let i = chapter.from; i <= chapter.to; i++) levels.push(i);
  const companion = house.pets[house.companionPet] ?? house.pets[0];
  const unfinished = levels.findIndex(lv => !records[String(lv)]?.cleared);
  const cleared = unfinished < 0 ? levels.length : unfinished;
  const progress = levels.filter(lv => records[String(lv)]?.cleared).length;
  const points = levels.map((_, i) => {
    const p = nodePos(i);
    return { x: (p.x / 100) * 320, y: (p.y / 100) * 860 };
  });
  const path = smoothPath(points);

  const pickLevel = (lv: number) => {
    if (!inProgress) return onPick(lv);
    if (lv === currentLevel) return onResume();
    if (!confirmSwitch) return onPick(lv);
    setPicked(lv);
    changeDialog.current?.showModal();
  };

  useLayoutEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const lv = destination.level;
    const node = el.querySelector<HTMLElement>('[data-testid="level-' + lv + '"]');
    if (!node) return;
    const center = () => {
      const rect = node.getBoundingClientRect();
      el.scrollTop += rect.top + rect.height / 2 - el.getBoundingClientRect().top - el.clientHeight / 2;
    };
    center();
    const observer = new ResizeObserver(center);
    observer.observe(el);
    return () => observer.disconnect();
  }, [destination]);

  const chest = levels.find((lv) => isMilestoneChest(lv) && records[String(lv)]?.cleared && !house.claimedChests.includes(lv));
  const openChest = (lv: number) => {
    const gift = chestReward(lv);
    onClaimChest(lv);
    setChestNotice("金币 +" + gift.coins + " · 小鱼干 +" + gift.fish + (gift.item ? " · " + ITEM_META[gift.item].name + " +1" : ""));
  };

  useEffect(() => {
    setRunner(null);
    setPrints([]);
    setCheer(false);
    setChestNotice("");
    if (!runFrom || !runTo) return;
    if (runFrom < chapter.from || runTo > chapter.to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onRunDone?.();
      return;
    }
    const pathEl = pathRef.current;
    if (!pathEl) return;
    const fromIdx = runFrom - chapter.from;
    const toIdx = runTo - chapter.from;
    // Equal spacing by level number does not mean equal length along a bend.
    const lengthAt = (index: number) => {
      const goalY = nodePos(index).y * 8.6;
      let low = 0, high = pathEl.getTotalLength();
      for (let i = 0; i < 14; i++) {
        const mid = (low + high) / 2;
        if (pathEl.getPointAtLength(mid).y < goalY) low = mid;
        else high = mid;
      }
      return (low + high) / 2;
    };
    const start = lengthAt(fromIdx);
    const end = lengthAt(toIdx);
    const t0 = performance.now();
    const dur = 1600;
    let raf = 0;
    let timer = 0;
    let printId = 1;
    const tick = (now: number): void => {
      const q = Math.min(1, (now - t0) / dur);
      const at = start + (end - start) * q;
      const pt = pathEl.getPointAtLength(at);
      setRunner({ x: (pt.x / 320) * 100, y: (pt.y / 860) * 100 });
      if (printId < 10 && q > printId / 10) {
        const id = printId++;
        setPrints((prev) => [...prev, { id, x: (pt.x / 320) * 100, y: (pt.y / 860) * 100 }]);
      }
      if (q < 1) raf = requestAnimationFrame(tick);
      else {
        setCheer(true);
        timer = window.setTimeout(() => {
          setCheer(false);
          setRunner(null);
          onRunDone?.();
        }, 700);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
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
            <div className="house-title">冒险小路</div>
            <div className="house-wallet">★ {totalStars}/{MAX_LEVEL * 3} · 解锁至 {maxUnlocked} 关</div>
          </div>
          <button type="button" className="album-trigger" data-testid="open-album"
            onClick={() => showStamp(Math.floor((destination.level - 1) / 5))}>
            印章册 <strong>{stampCount}/{STOPS.length}</strong>
          </button>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭地图">
            ×
          </button>
        </div>
        <div className="chapter-tabs">
          {CHAPTERS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={c.id === chapter.id ? "on" : ""}
              data-testid={"chapter-tab-" + c.id}
              aria-pressed={c.id === chapter.id}
              aria-label={c.name}
              onClick={() => visit({ level: chapterOf(focusLevel).id === c.id ? focusLevel : c.from })}
            >
              {["牧场", "云海", "森林", "甜品镇", "星空"][c.id - 1]}
            </button>
          ))}
        </div>
        <div className="chapter-preview">
          <div>
            <b>{chapter.name}</b>
            <span className="muted"> · 通关 {progress}/20</span>
          </div>
          <button type="button" className="chip" onClick={() => setPreview((v) => !v)} data-testid="obstacle-preview">
            {preview ? "收起玩法" : "障碍预览"}
          </button>
        </div>
        {preview && <div className="preview-box">{chapter.preview}</div>}
        <div className="map-info">
          <span role="status">{chestNotice || (chest ? "发现宝箱！" : chapter.from > maxUnlocked
            ? "通过第 " + (chapter.from - 1) + " 关解锁本章"
            : active && inProgress ? "点第 " + currentLevel + " 关继续 · 点地标看故事" : "点地标看故事 · 每 5 关有宝箱")}</span>
          <button className="chip" type="button" data-testid="locate-level" onClick={() => visit({level: focusLevel})}>回到本关</button>
          {chest && <button className="chip on" type="button" data-testid="map-claim" onClick={() => openChest(chest)}>领第 {chest} 关宝箱</button>}
        </div>
        <div ref={mapRef} className="adventure-map" data-testid="adventure-map">
          <div className="map-canvas">
          <JourneyArt chapter={chapter} />
          <svg className="adventure-path" viewBox="0 0 320 860" preserveAspectRatio="none" aria-hidden="true" fill="none" strokeLinecap="round">
            <path d={path} stroke="#995F40" strokeOpacity=".35" strokeWidth="19" />
            <path d={path} stroke="#FFF1BE" strokeWidth="15" />
            <path ref={pathRef} d={path} stroke="#E9B472" strokeWidth="3" strokeDasharray="2 7" />
            {cleared > 0 && <path d={smoothPath(points, Math.min(points.length, cleared + 1))} stroke="#FF922C" strokeWidth="7" />}
          </svg>
          {[0, 1, 2, 3].map(i => {
            const index = (chapter.id - 1) * 4 + i;
            return <button key={index} type="button" className="landmark"
              style={{ left: i % 2 ? "79%" : "21%", top: nodePos(i * 5 + 2.1).y + "%" }}
              onClick={() => showStamp(index)} data-testid={"landmark-" + (index + 1)}>
              <LandmarkArt index={index} />
              <span>{hasStamp(index) && <b>✓ </b>}{STOPS[index][0]}</span>
            </button>;
          })}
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
            const pos = nodePos(i);
            const chest = isMilestoneChest(lv);
            const challenge = isChallengeLevel(lv);
            const claimed = house.claimedChests.includes(lv);
            const canClaim = chest && !!rec?.cleared && !claimed;
            return (
              <div key={lv} className={"adv-node-wrap" + (pos.x > 50 ? " east" : "")} style={{ left: pos.x + "%", top: pos.y + "%" }}>
                <button
                  type="button"
                  className={
                    "level-node adv-node" +
                    (lv === focusLevel ? " current" : rec?.cleared ? " passed" : "") +
                    (locked ? " locked" : "") +
                    (challenge ? " challenge" : "")
                  }
                  disabled={locked}
                  aria-label={"第 " + lv + " 关" + (locked ? " 未解锁" : inProgress && lv === currentLevel ? " 继续本局" : "")}
                  onClick={() => pickLevel(lv)}
                  data-testid={"level-" + lv}
                >
                  <div className="lv-num">{lv}</div>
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
                    onClick={() => openChest(lv)}
                    data-testid={"chest-" + lv}
                    aria-label={"第" + lv + "关宝箱"}
                  >
                    <Treasure opened={claimed} />
                  </button>
                )}
                {!runner && lv === focusLevel && (
                  <div className="map-companion" data-testid="map-companion">
                    <AnimalAvatar t={house.companionPet} size={36} accessory={companion.worn} level={companion.level} />
                  </div>
                )}
              </div>
            );
          })}
          </div>
        </div>
        {bookOpen && <dialog ref={album} onClose={() => setBookOpen(false)} className="help-box stamp-book" aria-labelledby="album-title" data-testid="stamp-book">
          <div className="house-head">
            <div className="house-title" id="album-title">旅行印章册 · {stampCount}/{STOPS.length}</div>
            <button type="button" className="icon-btn" onClick={() => album.current?.close()} aria-label="关闭印章册">×</button>
          </div>
          <div className="stamp-detail" aria-live="polite">
            <LandmarkArt index={stamp} />
            <div>
              <small>{chapterOf(first).name} · 第 {first}–{first + 4} 关</small>
              <h3>{STOPS[stamp][0]}</h3>
              <b>{hasStamp(stamp) ? "✓ 已收集" : "通过第 " + first + " 关收集"} <span>★ {regionStars}/15</span></b>
            </div>
          </div>
          <p>{STOPS[stamp][1]}</p>
          <div className="stamp-grid">
            {STOPS.map(([name], i) => (
              <button key={name} type="button" data-testid={"stamp-" + (i + 1)} aria-pressed={i === stamp}
                className={hasStamp(i) ? "collected" : ""} onClick={() => setStamp(i)}
                aria-label={name + (hasStamp(i) ? " 已收集" : " 未收集")}>
                <LandmarkArt index={i} />
                <span>{name}</span>
              </button>
            ))}
          </div>
          <button type="button" className="chip on" data-testid="locate-landmark" onClick={() => {
            album.current?.close();
            visit({ level: first + 2 });
          }}>在地图上查看</button>
        </dialog>}
        <dialog className="help-box change-level" ref={changeDialog} aria-labelledby="change-title" onClose={() => setPicked(null)}>
          <div className="overlay-title" id="change-title">切换到第 {picked} 关？</div>
          <p>第 {currentLevel} 关还没结束。换关后，本局的分数和棋盘进度会清空。</p>
          <div className="result-actions">
            <button className="chip" type="button" onClick={() => changeDialog.current?.close()}>留在地图</button>
            <button className="chip on" type="button" onClick={() => { if (picked) onPick(picked); }}>确认换关</button>
          </div>
        </dialog>
      </div>
    </div>
  );
}
