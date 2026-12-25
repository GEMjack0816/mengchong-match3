import type { CSSProperties } from "react";
import type { AccessoryId, GoalKind, GrowthStage } from "../game/types";
import { PALETTES, growthStage } from "../game/types";

interface Props {
  t: number;
  size?: number;
  accessory?: AccessoryId;
  dimmed?: boolean;
  level?: number;
  mood?: "idle" | "pet" | "cute" | "sleep" | "chase";
}

function Accessory({ id, size }: { id: AccessoryId; size: number }) {
  if (id === "none") return null;
  const s = size;
  if (id === "bow") {
    return (
      <g>
        <ellipse cx={s * 0.38} cy={s * 0.16} rx={s * 0.12} ry={s * 0.08} fill="#FF7AA8" />
        <ellipse cx={s * 0.62} cy={s * 0.16} rx={s * 0.12} ry={s * 0.08} fill="#FF7AA8" />
        <circle cx={s * 0.5} cy={s * 0.17} r={s * 0.045} fill="#FFE08A" />
      </g>
    );
  }
  if (id === "crown") {
    return <polygon points={`${s * 0.32},${s * 0.22} ${s * 0.38},${s * 0.08} ${s * 0.46},${s * 0.18} ${s * 0.5},${s * 0.05} ${s * 0.54},${s * 0.18} ${s * 0.62},${s * 0.08} ${s * 0.68},${s * 0.22}`} fill="#FFD56A" />;
  }
  if (id === "strawberry") {
    return (
      <g>
        <ellipse cx={s * 0.5} cy={s * 0.14} rx={s * 0.13} ry={s * 0.11} fill="#FF6F8F" />
        <polygon points={`${s * 0.44},${s * 0.08} ${s * 0.5},${s * 0.02} ${s * 0.56},${s * 0.08}`} fill="#7BC67A" />
      </g>
    );
  }
  if (id === "scarf") {
    return <rect x={s * 0.28} y={s * 0.68} width={s * 0.44} height={s * 0.1} rx={s * 0.05} fill="#FFB3CC" />;
  }
  if (id === "sunglasses") {
    return (
      <g>
        <rect x={s * 0.22} y={s * 0.38} width={s * 0.22} height={s * 0.12} rx={s * 0.04} fill="#4A3140" />
        <rect x={s * 0.56} y={s * 0.38} width={s * 0.22} height={s * 0.12} rx={s * 0.04} fill="#4A3140" />
      </g>
    );
  }
  if (id === "moonHat") {
    return (
      <g>
        <path d={`M${s * 0.28} ${s * 0.22} Q${s * 0.5} ${s * 0.0} ${s * 0.72} ${s * 0.22} Z`} fill="#6E55B8" />
        <circle cx={s * 0.58} cy={s * 0.12} r={s * 0.035} fill="#FFE08A" />
      </g>
    );
  }
  if (id === "sakuraClip") {
    return (
      <g>
        <circle cx={s * 0.7} cy={s * 0.22} r={s * 0.05} fill="#FF9EC4" />
        <circle cx={s * 0.76} cy={s * 0.18} r={s * 0.04} fill="#FFB3CC" />
        <circle cx={s * 0.66} cy={s * 0.17} r={s * 0.035} fill="#FFE08A" />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx={s * 0.4} cy={s * 0.72} rx={s * 0.1} ry={s * 0.06} fill="#FF7AA8" />
      <ellipse cx={s * 0.6} cy={s * 0.72} rx={s * 0.1} ry={s * 0.06} fill="#8FD3FF" />
      <circle cx={s * 0.5} cy={s * 0.72} r={s * 0.035} fill="#FFE08A" />
    </g>
  );
}

function StageMarks({ stage, size }: { stage: GrowthStage; size: number }) {
  if (stage === "baby") {
    return (
      <g>
        <path d={`M${size * 0.5} ${size * 0.08} Q${size * 0.58} ${size * 0.0} ${size * 0.54} ${size * 0.16}`} fill="#8FCB7A" />
        <ellipse cx={size * 0.5} cy={size * 0.78} rx={size * 0.07} ry={size * 0.05} fill="#FFD6E3" />
        <circle cx={size * 0.5} cy={size * 0.8} r={size * 0.025} fill="#FF8FB1" />
        <ellipse cx={size * 0.28} cy={size * 0.6} rx={size * 0.09} ry={size * 0.055} fill="rgba(255,122,160,0.72)" />
        <ellipse cx={size * 0.72} cy={size * 0.6} rx={size * 0.09} ry={size * 0.055} fill="rgba(255,122,160,0.72)" />
      </g>
    );
  }
  if (stage === "grow") {
    return (
      <g>
        <ellipse cx={size * 0.4} cy={size * 0.36} rx={size * 0.12} ry={size * 0.05} fill="rgba(255,255,255,0.82)" />
        <ellipse cx={size * 0.62} cy={size * 0.34} rx={size * 0.08} ry={size * 0.035} fill="rgba(255,255,255,0.55)" />
      </g>
    );
  }
  return (
    <g>
      <circle cx={size * 0.5} cy={size * 0.5} r={size * 0.47} fill="none" stroke="#FFE08A" strokeWidth={size * 0.035} opacity="0.85" />
      <polygon points={`${size * 0.34},${size * 0.2} ${size * 0.4},${size * 0.08} ${size * 0.46},${size * 0.18} ${size * 0.5},${size * 0.04} ${size * 0.54},${size * 0.18} ${size * 0.6},${size * 0.08} ${size * 0.66},${size * 0.2}`} fill="#FFD56A" />
      <path d={`M${size * 0.2} ${size * 0.7} Q${size * 0.5} ${size * 0.96} ${size * 0.8} ${size * 0.7}`} fill="#C9A8FF" opacity="0.9" />
    </g>
  );
}

export function AnimalAvatar({ t, size = 36, accessory = "none", dimmed = false, level = 1, mood = "idle" }: Props) {
  const p = PALETTES[t] ?? PALETTES[0];
  const stage = growthStage(level);
  const sleeping = mood === "sleep";
  const scale = stage === "baby" ? 0.82 : stage === "adult" ? 1.08 : 1;
  const style: CSSProperties = {
    width: size,
    height: size,
    display: "block",
    opacity: dimmed ? 0.55 : 1,
    filter: dimmed ? "grayscale(0.15)" : undefined,
    transform: "scale(" + scale + ")",
    transformOrigin: "center bottom",
  };
  return (
    <svg viewBox={`0 0 ${size} ${size}`} style={style} aria-hidden data-accessory={accessory} data-stage={stage}>
      <defs>
        <radialGradient id={`face-${t}-${size}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor={p.face} />
          <stop offset="100%" stopColor={p.tileEdge} />
        </radialGradient>
      </defs>
      <ellipse cx={size * 0.5} cy={size * 0.86} rx={size * 0.28} ry={size * 0.07} fill="rgba(120,70,90,0.16)" />
      {t === 0 && (
        <>
          <ellipse cx={size * 0.34} cy={size * 0.22} rx={size * 0.09} ry={size * 0.22} fill={p.ear} transform={`rotate(-12 ${size * 0.34} ${size * 0.22})`} />
          <ellipse cx={size * 0.66} cy={size * 0.22} rx={size * 0.09} ry={size * 0.22} fill={p.ear} transform={`rotate(12 ${size * 0.66} ${size * 0.22})`} />
          <ellipse cx={size * 0.34} cy={size * 0.24} rx={size * 0.045} ry={size * 0.14} fill={p.inner} />
          <ellipse cx={size * 0.66} cy={size * 0.24} rx={size * 0.045} ry={size * 0.14} fill={p.inner} />
        </>
      )}
      {t === 1 && (
        <>
          <polygon points={`${size * 0.22},${size * 0.38} ${size * 0.28},${size * 0.08} ${size * 0.42},${size * 0.28}`} fill={p.ear} />
          <polygon points={`${size * 0.78},${size * 0.38} ${size * 0.72},${size * 0.08} ${size * 0.58},${size * 0.28}`} fill={p.ear} />
          <polygon points={`${size * 0.28},${size * 0.34} ${size * 0.31},${size * 0.16} ${size * 0.4},${size * 0.28}`} fill={p.inner} />
          <polygon points={`${size * 0.72},${size * 0.34} ${size * 0.69},${size * 0.16} ${size * 0.6},${size * 0.28}`} fill={p.inner} />
        </>
      )}
      {t === 2 && (
        <>
          <circle cx={size * 0.28} cy={size * 0.28} r={size * 0.13} fill={p.ear} />
          <circle cx={size * 0.72} cy={size * 0.28} r={size * 0.13} fill={p.ear} />
          <circle cx={size * 0.28} cy={size * 0.28} r={size * 0.07} fill={p.inner} />
          <circle cx={size * 0.72} cy={size * 0.28} r={size * 0.07} fill={p.inner} />
        </>
      )}
      {t === 3 && (
        <>
          <circle cx={size * 0.32} cy={size * 0.28} r={size * 0.13} fill={p.face} />
          <circle cx={size * 0.68} cy={size * 0.28} r={size * 0.13} fill={p.face} />
          <circle cx={size * 0.32} cy={size * 0.28} r={size * 0.07} fill="#fff" />
          <circle cx={size * 0.68} cy={size * 0.28} r={size * 0.07} fill="#fff" />
        </>
      )}
      {t === 4 && (
        <>
          <ellipse cx={size * 0.5} cy={size * 0.16} rx={size * 0.04} ry={size * 0.1} fill="#F6C453" />
          <ellipse cx={size * 0.42} cy={size * 0.18} rx={size * 0.035} ry={size * 0.09} fill="#F6C453" transform={`rotate(-24 ${size * 0.42} ${size * 0.18})`} />
          <ellipse cx={size * 0.58} cy={size * 0.18} rx={size * 0.035} ry={size * 0.09} fill="#F6C453" transform={`rotate(24 ${size * 0.58} ${size * 0.18})`} />
        </>
      )}
      {t === 5 && (
        <>
          <polygon points={`${size * 0.18},${size * 0.4} ${size * 0.24},${size * 0.06} ${size * 0.42},${size * 0.28}`} fill={p.ear} />
          <polygon points={`${size * 0.82},${size * 0.4} ${size * 0.76},${size * 0.06} ${size * 0.58},${size * 0.28}`} fill={p.ear} />
          <polygon points={`${size * 0.26},${size * 0.34} ${size * 0.28},${size * 0.14} ${size * 0.38},${size * 0.28}`} fill={p.inner} />
          <polygon points={`${size * 0.74},${size * 0.34} ${size * 0.72},${size * 0.14} ${size * 0.62},${size * 0.28}`} fill={p.inner} />
        </>
      )}
      <ellipse cx={size * 0.5} cy={size * 0.52} rx={size * 0.34} ry={size * 0.3} fill={`url(#face-${t}-${size})`} />
      <ellipse cx={size * 0.38} cy={size * 0.4} rx={size * 0.08} ry={size * 0.04} fill="rgba(255,255,255,0.7)" />
      {sleeping ? (
        <>
          <path d={`M${size * 0.32} ${size * 0.5} Q${size * 0.38} ${size * 0.54} ${size * 0.44} ${size * 0.5}`} stroke="#3E2A36" strokeWidth={size * 0.03} fill="none" />
          <path d={`M${size * 0.56} ${size * 0.5} Q${size * 0.62} ${size * 0.54} ${size * 0.68} ${size * 0.5}`} stroke="#3E2A36" strokeWidth={size * 0.03} fill="none" />
        </>
      ) : mood === "pet" || mood === "cute" ? (
        <>
          <path d={`M${size * 0.32} ${size * 0.5} Q${size * 0.38} ${size * 0.46} ${size * 0.44} ${size * 0.5}`} stroke="#3E2A36" strokeWidth={size * 0.03} fill="none" />
          <path d={`M${size * 0.56} ${size * 0.5} Q${size * 0.62} ${size * 0.46} ${size * 0.68} ${size * 0.5}`} stroke="#3E2A36" strokeWidth={size * 0.03} fill="none" />
        </>
      ) : (
        <>
          {t !== 3 && (
            <>
              <ellipse cx={size * 0.38} cy={size * 0.5} rx={size * 0.045} ry={size * 0.055} fill="#3E2A36" />
              <ellipse cx={size * 0.62} cy={size * 0.5} rx={size * 0.045} ry={size * 0.055} fill="#3E2A36" />
              <circle cx={size * 0.365} cy={size * 0.485} r={size * 0.016} fill="#fff" />
              <circle cx={size * 0.605} cy={size * 0.485} r={size * 0.016} fill="#fff" />
            </>
          )}
          {t === 3 && (
            <>
              <circle cx={size * 0.32} cy={size * 0.28} r={size * 0.03} fill="#2F3B2F" />
              <circle cx={size * 0.68} cy={size * 0.28} r={size * 0.03} fill="#2F3B2F" />
            </>
          )}
        </>
      )}
      <ellipse cx={size * 0.3} cy={size * 0.6} rx={size * 0.07} ry={size * 0.045} fill="rgba(255,122,160,0.5)" />
      <ellipse cx={size * 0.7} cy={size * 0.6} rx={size * 0.07} ry={size * 0.045} fill="rgba(255,122,160,0.5)" />
      <StageMarks stage={stage} size={size} />
      <Accessory id={accessory} size={size} />
      {mood === "pet" && (
        <text x={size * 0.78} y={size * 0.22} fontSize={size * 0.22}>
          ❤
        </text>
      )}
      {sleeping && (
        <text x={size * 0.7} y={size * 0.2} fontSize={size * 0.18} fill="#6E55B8">
          Zzz
        </text>
      )}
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

export function RareAvatar({ id, size = 56 }: { id: string; size?: number }) {
  const map: Record<string, { body: string; accent: string; name: string }> = {
    sakuraFold: { body: "#FFD6E8", accent: "#F28BB0", name: "樱" },
    starUnicorn: { body: "#E4D9FF", accent: "#8E74E0", name: "星" },
    honeyPudding: { body: "#F6D7A8", accent: "#D4924A", name: "蜜" },
    auroraFox: { body: "#D9F3FF", accent: "#6EB6E0", name: "雪" },
  };
  const p = map[id] ?? map.sakuraFold;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <ellipse cx="32" cy="54" rx="16" ry="4" fill="rgba(120,70,90,0.16)" />
      <circle cx="32" cy="32" r="20" fill={p.body} stroke={p.accent} strokeWidth="2" />
      <circle cx="25" cy="30" r="2.4" fill="#3E2A36" />
      <circle cx="39" cy="30" r="2.4" fill="#3E2A36" />
      <circle cx="24.2" cy="29.2" r="0.8" fill="#fff" />
      <circle cx="38.2" cy="29.2" r="0.8" fill="#fff" />
      <ellipse cx="22" cy="36" rx="3.2" ry="2" fill="rgba(255,122,160,0.5)" />
      <ellipse cx="42" cy="36" rx="3.2" ry="2" fill="rgba(255,122,160,0.5)" />
      <text x="32" y="48" textAnchor="middle" fontSize="9" fill={p.accent} fontWeight="700">
        {p.name}
      </text>
    </svg>
  );
}
