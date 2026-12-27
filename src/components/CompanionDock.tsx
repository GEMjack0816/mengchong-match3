import { useEffect, useRef, useState, type ReactNode } from "react";
import { COMPANION_CHEERS, companionSkill } from "../game/petHouseData";
import { PALETTES, SKILL_MAX, type Hud, type PetHouseState } from "../game/types";
import { AnimalAvatar } from "./AnimalAvatar";

const greetings = [
  ["耳朵痒痒的，再摸一下！", "蹦蹦！送你一颗草莓心"],
  ["呼噜噜…下巴也要挠挠", "喵，借你我的好运爪！"],
  ["给你一个蜂蜜味的抱抱", "熊掌击个掌！"],
  ["呱！要比比谁跳得高吗？", "一、二、三，起跳！"],
  ["嘎嘎！一起去追彩虹吧", "翅膀拍两下，好运来啦"],
  ["悄悄告诉你，我最喜欢你", "蹭蹭你，尾巴借你抱"],
];

interface Props {
  hud: Hud;
  house: PetHouseState;
  onPet: () => void;
  onSkill: () => void;
  children: ReactNode;
}

export function CompanionDock({ hud, house, onPet, onSkill, children }: Props) {
  const index = house.companionPet;
  const pet = house.pets[index];
  const skill = companionSkill(index, pet.level);
  const name = PALETTES[index].name;
  const [touch, setTouch] = useState<{ id: number; message: string; pet: boolean } | null>(null);
  const taps = useRef(0);
  const active = !hud.bonus && hud.overlay === "none";
  const canTouch = active && hud.phase === "idle" && hud.aimMode === "none";
  const ready = hud.skillCharge >= SKILL_MAX;
  const pressed = canTouch ? touch : null;
  const casting = active && (hud.notice === skill.name || hud.notice === "稀有萌宠技能");
  const hits = active && hud.aimMode === "none" ? hud.streak?.hits ?? hud.combo : 0;
  const showChain = hits >= 2 && !pressed;
  const tier = hits >= 7 ? "gold" : hits >= 4 ? "purple" : "pink";
  const cheers = COMPANION_CHEERS[hits >= 7 ? 8 : hits >= 4 ? 5 : hits >= 3 ? 3 : 2];
  const reaction = pressed?.pet ? "pet" : casting ? "cast" : showChain ? "cheer" :
    active && ready ? "ready" : hits === 1 ? "bounce" : "";
  const beats = pressed ? pressed.id : hud.streak?.points ?? hits;

  useEffect(() => {
    if (!touch) return;
    if (!canTouch) { setTouch(null); return; }
    const timer = window.setTimeout(() => setTouch(null), 1650);
    return () => window.clearTimeout(timer);
  }, [canTouch, touch]);

  function petCompanion() {
    if (!canTouch) return;
    const id = taps.current++;
    setTouch({ id, pet: true, message: greetings[index][id % 2] });
    onPet();
  }

  function skillTap() {
    if (!active || hud.phase !== "idle") return;
    if (!ready) {
      if (canTouch) setTouch({ id: taps.current, pet: false, message: "再攒 " + (SKILL_MAX - hud.skillCharge) + "% 就能放技能啦" });
      return;
    }
    setTouch(null);
    onSkill();
  }

  const message = hud.aimMode === "hammer" ? "点格子敲碎 · 再点锤子取消" :
    hud.aimMode === "wand" ? "点普通萌宠 · 再点魔法棒取消" :
    hud.bonus ? "剩余步数正在兑换奖励" :
    !active ? (hud.overlay === "lose" ? "再试一次，一起完成目标" : "奖励已收入小屋") :
    pressed ? pressed.message :
    hud.hintNote || (casting ? "看我的！留意金色爪印" : hud.notice) ||
    (ready && hud.phase === "idle" ? "点右边的爪印，免费放技能！" :
      showChain ? cheers[(hits + hud.moves) % cheers.length] :
      hud.phase === "busy" ? "正在收集能量…" :
      hud.moves <= 5 && hud.mode === "level" && hud.goals.some(g => g.kind === "ice" && g.left > 0)
        ? "小锤子能直接敲冰，不扣步数" : "消除来充能 · 点头像摸摸我");

  return (
    <div className="companion-stage" data-testid="companion-dock"
      data-tier={showChain ? tier : undefined} data-reaction={reaction} data-ready={active && ready}>
      <button type="button" className="pet-touch" data-testid="pet-touch"
        disabled={!canTouch} aria-label={"摸摸" + name} onClick={petCompanion}>
        <span key={reaction + beats} className="pet-motion">
          <AnimalAvatar t={index} size={48} accessory={pet.worn} level={pet.level}
            mood={reaction === "pet" ? "pet" : reaction && reaction !== "bounce" ? "cute" : "idle"} />
          {(reaction === "pet" || showChain || casting) && <span aria-hidden className="pet-sparks">
            <i>{reaction === "pet" ? "♥" : "✦"}</i><i>✦</i><i>♥</i>
          </span>}
        </span>
      </button>
      <div className="companion-meta">
        <div className="companion-name">
          {showChain ?
            <span key={hits} className="chain-summary" data-testid="chain-summary">
              <strong data-testid={hits >= 4 ? "combo-badge" : undefined}>{hits} 连消</strong>
              {hud.streak && <b>本步 +{hud.streak.points}</b>}
            </span> :
            <>{name}<span className="pet-separator">·</span>{skill.name}</>}
        </div>
        <div className={"play-note" + (hud.aimMode !== "none" ? " aiming" : pressed ? " touched" : hud.hintNote ? " guiding" : "")}
          data-testid={hud.aimMode !== "none" ? "aim-banner" : hud.hintNote && !pressed ? "hint-note" : "play-note"}>
          {message}
        </div>
        <div className="skill-bar" data-testid="skill-bar">
          <div style={{ width: Math.min(100, hud.skillCharge) + "%" }} />
        </div>
      </div>
      {active && <button type="button" className={"skill-btn skill-orb" + (ready ? " ready" : "")}
        onClick={skillTap} data-testid="companion-skill" aria-label="萌宠技能"
        title={skill.name + " · " + skill.description} disabled={hud.phase !== "idle"}>
        <svg className="skill-ring" viewBox="0 0 56 56" data-testid="skill-ring" aria-hidden>
          <circle cx="28" cy="28" r="22" fill="none" stroke="#E9E3FF" strokeWidth="5" />
          <circle cx="28" cy="28" r="22" fill="none" stroke={ready ? "#FFE198" : "#A683EB"}
            strokeWidth="5" strokeLinecap="round" pathLength="100"
            strokeDasharray={hud.skillCharge + " 100"} transform="rotate(-90 28 28)" />
          {ready && <g fill="#fff">
            <ellipse cx="28" cy="33" rx="9" ry="7" />
            {[18, 25, 32, 39].map((x, i) => <ellipse key={i} cx={x} cy={i === 0 || i === 3 ? 24 : 19} rx="2.8" ry="4"/>)}
          </g>}
        </svg>
        {!ready && <span className="skill-orb-core">{hud.skillCharge}%</span>}
      </button>}
      {children}
    </div>
  );
}
