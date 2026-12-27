import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { Sfx } from "../game/audio";
import type { Hud, PetHouseState, RarePetId } from "../game/types";
import { isChallengeLevel } from "../game/types";
import { chapterOf } from "../game/chapters";
import { CoinIcon, FishIcon } from "./Icons";
import { AnimalAvatar } from "./AnimalAvatar";
import { STOPS } from "./JourneyArt";

interface Props {
  hud: Hud;
  house: PetHouseState;
  reward: { fish: number; coins: number; shard: RarePetId | null };
  firstClear: boolean;
  sound: Sfx | null;
  covered: boolean;
  onMap: () => void;
  onNext: () => void;
}

function MedalStar({ lit }: { lit: boolean }) {
  return <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M32 4Q35 4 42 21L59 24Q63 25 60 30L47 42L50 58Q50 63 45 61L32 54L17 61Q12 63 13 58L16 42L4 30Q0 25 5 24L22 21Q29 4 32 4Z"
      fill={lit ? "#FFCF2A" : "#DBCCDF"} stroke={lit ? "#D56518" : "#C5AFCD"} strokeWidth="3"/>
    {lit && <>
      <path d="M32 6L32 35L7 26L24 23ZM32 35L57 26L45 40L48 58ZM32 35V51L16 58Z" fill="#FFF18C"/>
      <path d="M32 6L41 24L57 26L32 35L45 40L48 58L32 51L16 58L19 40L7 26L32 35Z" fill="#FF940D" opacity=".48"/>
      <path d="M11 27L24 24L31 10" stroke="#FFFDF3" strokeLinecap="round" strokeWidth="4" fill="none"/>
      <path d="M43 19L46 26L53 28L46 31L44 38L41 31L34 28L41 26Z" fill="white"/>
    </>}
  </svg>;
}

export function Victory({ hud, house, reward, firstClear, sound, covered, onMap, onNext }: Props) {
  const { stars, level, score, lastMoveWin } = hud;
  const all = hud.overlay === "allclear";
  const pet = house.companionPet;
  const buddy = house.pets[pet] ?? house.pets[0];
  const stamp = firstClear && level % 5 === 1 ? STOPS[(level - 1) / 5]?.[0] : "";
  const title = all ? "百关全通！" : lastMoveWin ? "极限通关！" :
    isChallengeLevel(level) ? "挑战成功！" : stars === 3 ? "三星通关！" : "顺利过关！";
  const [lit, setLit] = useState(0);
  const [settled, setSettled] = useState(false);
  const active = useRef(true);
  if (covered) active.current = false;
  // Presentation only. Payout and score have already been committed by the game.
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !sound) { setLit(stars); setSettled(true); }
    if (!sound) return;
    const timers: number[] = [];
    const after = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const audible = () => active.current && !document.hidden;
    after(0, () => { if (audible()) sound.play("win"); });
    for (let n = 1; n <= stars; n++) {
      after(165 + 208 * (n - 1), () => {
        setLit(n);
        if (audible()) sound.play("star", n);
      });
    }
    after(195 + stars * 208, () => {
      setSettled(true);
      if (audible()) sound.cry(pet);
    });
    return () => timers.forEach(id => window.clearTimeout(id));
  }, [stars, sound, pet]);

  return <div className="overlay victory" data-result={hud.overlay}>
    <div className="victory-rays" aria-hidden="true"/>
    <div className="victory-shower" aria-hidden="true">
      {Array.from({ length: 22 }, (_, i) => <i key={i} style={{
        left: (i * 37 % 99) + "%", animationDelay: (i % 7) * .083 + "s",
        background: ["#FFE57E", "#FF91B7", "#64F6DB", "#DFB2FF"][i % 4],
        "--drift": (i % 2 ? -1 : 1) * (15 + i % 5 * 8) + "px",
      } as CSSProperties}/>)}
    </div>
    <div className={"victory-card" + (settled ? " settled" : "")} data-testid="win-modal">
      <div className="win-companion" data-testid="win-companion">
        <svg viewBox="0 0 190 74" aria-hidden="true">
          {[false, true].map(reverse => <g key={String(reverse)} transform={reverse ? "translate(190 0) scale(-1 1)" : ""}>
            <path d="M72 64Q34 61 30 19" fill="none" stroke="#FFCF49" strokeWidth="3"/>
            {[0,1,2,3].map(i => <g key={i} transform={`translate(${31 + i*i*2.55} ${28+i*10}) rotate(${-14*i})`}>
              <path d="M0 2Q-18 1-18-13Q-3-14 0 2" fill="#FFED79"/>
              <path d="M1 3Q-3-10 10-13Q15-4 1 3" fill="#FFBB37"/>
            </g>)}
            <path d="M53 2L56 10L63 13L56 16L53 24L50 16L43 13L50 10Z" fill="#FFF3AB"/>
          </g>)}
          <circle cx="95" cy="39" r="36" fill="#FFCB57" stroke="#FFF6CD" strokeWidth="3"/>
          <circle cx="95" cy="39" r="31" fill="#FFF6C5"/>
        </svg>
        <AnimalAvatar t={pet} size={60} accessory={buddy.worn} level={buddy.level} mood="cute"/>
      </div>
      <div className="victory-ribbon"><strong>{title}</strong></div>
      <div className="victory-content">
        <div className="victory-stars" data-testid="win-stars" aria-label={stars + " 星"}>
          {[1, 2, 3].map(i => <span key={i} className={i <= lit ? "lit" : ""} data-testid={"win-star-" + i}>
            <MedalStar lit={i <= lit}/>
          </span>)}
        </div>
        <div className="victory-score">{chapterOf(level).name} · 第 {level} 关 <b>{score}</b> 分</div>
        <div className="win-rewards" data-testid="win-rewards">
          <span aria-label={"金币 +" + reward.coins}><CoinIcon size={20}/>+{reward.coins}</span>
          <span aria-label={"小鱼干 +" + reward.fish}><FishIcon size={20}/>+{reward.fish}</span>
          {reward.shard && <span className="shard-drop">稀有碎片 +1</span>}
        </div>
        {stamp && <div className="won-stamp" data-testid="won-stamp">✓ 收集了「{stamp}」印章</div>}
        <div className="victory-actions">
          <button type="button" onClick={onMap}>地图</button>
          {!all && <button type="button" className="advance" onClick={onNext} data-testid="next-level">下一关</button>}
        </div>
      </div>
    </div>
  </div>;
}
