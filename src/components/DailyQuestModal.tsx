import type { CSSProperties } from "react";
import { ACCESSORY_META, DAILY_PAY, dailyClaimCount } from "../game/petHouseData";
import type { DailyState, PetHouseState } from "../game/types";
import { CoinIcon, FishIcon } from "./Icons";

interface Props {
  daily: DailyState;
  house: PetHouseState;
  notice: string;
  onClose: () => void;
  onClaimQuest: (id: string) => void;
  onClaimOutfit: () => void;
  onClaimAll: () => void;
  onWearOutfit: () => void;
}

function DailyPay({ kind }: { kind: keyof typeof DAILY_PAY }) {
  return (
    <span className="daily-pay">
      <CoinIcon size={15} />+{DAILY_PAY[kind].coins}
      <FishIcon size={16} />+{DAILY_PAY[kind].fish}
    </span>
  );
}

export function DailyQuestModal({ daily, house, notice, onClose, onClaimQuest, onClaimOutfit, onClaimAll, onWearOutfit }: Props) {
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
  const wearing = house.pets[house.companionPet]?.worn === daily.outfitId;
  const claimable = dailyClaimCount(daily);
  const doneCount = daily.quests.filter((q) => q.progress >= q.target).length;

  return (
    <div style={overlay} role="dialog" aria-label="每日任务" data-testid="daily-modal">
      <div className="house-sheet daily-sheet">
        <div className="house-head">
          <div>
            <div className="house-title">每日任务</div>
            <div className="house-wallet">{daily.date} · 已完成 {doneCount}/{daily.quests.length}</div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭每日任务">
            ×
          </button>
        </div>
        <button type="button" className="primary-btn" disabled={claimable <= 0} onClick={onClaimAll} data-testid="claim-all-daily">
          {claimable > 0 ? "一键领取 · " + claimable + " 份奖励" : allDone ? "今日奖励已领完" : "暂时没有可领取的奖励"}
        </button>
        {notice && <div className="daily-receipt" role="status" data-testid="daily-receipt">{notice}</div>}
        <div className="daily-list">
          {daily.quests.map((q) => {
            const done = q.progress >= q.target;
            return (
              <div key={q.id} className={"daily-card" + (done ? " done" : "")} data-testid={"daily-" + q.kind}>
                <div className="quest-detail">
                  <div className="quest-title">
                    <b>{q.title.replace(/^今日/, "")}</b>
                    <span>{Math.min(q.progress, q.target)}/{q.target}</span>
                  </div>
                  <progress value={Math.min(q.progress, q.target)} max={q.target} aria-label={q.title} />
                  <DailyPay kind="quest" />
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
          <div className="quest-title">
            <b>{owned ? "已拥有" : "今日装扮"} · {outfitName}</b>
            <DailyPay kind="bonus" />
          </div>
          <div className="muted">{daily.outfitClaimed ? "今日额外奖励已到账" : owned ?
            "已拥有这件装扮，完成全部任务仍可领取额外奖励。" : "完成全部任务，解锁装扮并领取额外奖励。"}</div>
          {!daily.outfitClaimed && <button
            type="button"
            className="primary-btn"
            disabled={!allDone}
            onClick={onClaimOutfit}
            data-testid="claim-daily-outfit"
          >
            {allDone ? (owned ? "领取额外奖励" : "领取限定装扮和额外奖励") : "还差 " + (daily.quests.length - doneCount) + " 项任务"}
          </button>}
          {owned && (
            <button type="button" disabled={wearing} className="primary-btn wear-now" onClick={onWearOutfit} data-testid="wear-daily-outfit">
              {wearing ? "陪玩萌宠已穿戴" : "给陪玩萌宠穿戴"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
