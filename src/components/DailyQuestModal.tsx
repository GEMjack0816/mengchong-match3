import type { CSSProperties } from "react";
import { ACCESSORY_META } from "../game/petHouseData";
import type { DailyState, PetHouseState } from "../game/types";
import { CoinIcon, FishIcon } from "./Icons";

interface Props {
  daily: DailyState;
  house: PetHouseState;
  onClose: () => void;
  onClaimQuest: (id: string) => void;
  onClaimOutfit: () => void;
}

export function DailyQuestModal({ daily, house, onClose, onClaimQuest, onClaimOutfit }: Props) {
  const overlay: CSSProperties = {
    position: "fixed",
    inset: 0,
    background: "rgba(70, 62, 88, 0.28)",
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "center",
    zIndex: 42,
    padding: "12px 8px calc(12px + env(safe-area-inset-bottom))",
  };
  const allDone = daily.quests.every((q) => q.progress >= q.target);
  const outfitName = daily.outfitId === "none" ? "限定装扮" : ACCESSORY_META[daily.outfitId].name;
  const owned = house.dailyOutfits.includes(daily.outfitId);

  return (
    <div style={overlay} role="dialog" aria-label="每日任务" data-testid="daily-modal">
      <div className="house-sheet">
        <div className="house-head">
          <div>
            <div className="house-title">每日任务</div>
            <div className="house-wallet">{daily.date} · 完成后可领小鱼干和金币</div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭每日任务">
            ×
          </button>
        </div>
        <div className="daily-list">
          {daily.quests.map((q) => {
            const done = q.progress >= q.target;
            return (
              <div key={q.id} className={"daily-card" + (done ? " done" : "")} data-testid={"daily-" + q.kind}>
                <div>
                  <div className="shop-name">{q.title}</div>
                  <div className="muted">
                    {Math.min(q.progress, q.target)}/{q.target}
                    {done ? " ✅" : ""}
                  </div>
                </div>
                <button
                  type="button"
                  className={"chip" + (done && !q.claimed ? " on" : "")}
                  disabled={!done || q.claimed}
                  onClick={() => onClaimQuest(q.id)}
                  data-testid={"claim-" + q.kind}
                >
                  {q.claimed ? "已领取" : done ? "领取" : "进行中"}
                </button>
              </div>
            );
          })}
        </div>
        <div className="daily-outfit">
          <div className="shop-name">今日限定装扮 · {outfitName}</div>
          <div className="muted">三项任务全部完成后即可解锁，解锁后可在小屋穿戴并同步到棋盘。</div>
          <div className="wallet-amount" style={{ marginTop: 6 }}>
            <FishIcon size={15} />
            <span>全部完成额外奖励</span>
            <CoinIcon size={15} />
          </div>
          <button
            type="button"
            className="primary-btn"
            disabled={!allDone || daily.outfitClaimed || owned}
            onClick={onClaimOutfit}
            data-testid="claim-daily-outfit"
          >
            {daily.outfitClaimed || owned ? "已解锁 " + outfitName : allDone ? "领取限定装扮" : "完成全部任务后解锁"}
          </button>
        </div>
      </div>
    </div>
  );
}
