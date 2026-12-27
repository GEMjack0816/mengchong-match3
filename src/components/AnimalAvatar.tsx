import type { CSSProperties } from "react";
import type { AccessoryId, GoalKind, RarePetId } from "../game/types";
import { growthStage } from "../game/types";
import { portraitUri } from "../game/portraits";

interface Props {
  t: number;
  size?: number;
  accessory?: AccessoryId;
  dimmed?: boolean;
  level?: number;
  mood?: "idle" | "pet" | "cute" | "sleep" | "chase";
}

export function AnimalAvatar({ t, size = 36, accessory = "none", dimmed = false, level = 1, mood = "idle" }: Props) {
  const stage = growthStage(level);
  const scale = stage === "baby" ? .92 : stage === "adult" ? 1.06 : 1;
  const state = mood === "sleep" ? "blink" : mood === "cute" || mood === "pet" ? "laugh" : "open";
  const style: CSSProperties = {
    width: size, height: size, display: "block", opacity: dimmed ? .55 : 1,
    filter: dimmed ? "grayscale(.15)" : undefined,
    transform: "scale(" + scale + ")", transformOrigin: "center bottom",
  };
  return (
    <svg viewBox="0 0 100 100" style={style} aria-hidden data-accessory={accessory} data-stage={stage}>
      <image href={portraitUri(t, state, level, accessory)} width="100" height="100" />
      {mood === "pet" && <path d="M85 14C74 -1 61 17 85 30C109 17 96 -1 85 14" fill="#FF3679" stroke="white" strokeWidth="3" />}
      {mood === "sleep" && <text x={69} y={22} fontSize={20} fontWeight="bold" fill="#6243AD">Zz</text>}
    </svg>
  );
}

export function ObstacleIcon({ kind, size = 28 }: { kind: GoalKind; size?: number }) {
  const label = kind === "ice" ? "冰" : kind === "honey" ? "蜜" : kind === "bubble" ? "泡" : kind === "chain" ? "锁" : "分";
  const bg = kind === "ice" ? "#CDEEFF" : kind === "honey" ? "#FFE0A3" : kind === "bubble" ? "#D9F4FF" : kind === "chain" ? "#F3E0B8" : "#FFE3EE";
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: 8,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        background: bg,
        fontSize: size * 0.42,
        fontWeight: 800,
        color: "#6A4454",
        border: "1.5px solid rgba(255,255,255,0.8)",
      }}
    >
      {label}
    </span>
  );
}

export function RareAvatar({ id, size = 56 }: { id: RarePetId; size?: number }) {
  const species = { sakuraFold: 1, starUnicorn: 0, honeyPudding: 2, auroraFox: 5 };
  const src = portraitUri(species[id], "open", 1, "none", id);
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      <image href={src} width="100" height="100" />
    </svg>
  );
}
