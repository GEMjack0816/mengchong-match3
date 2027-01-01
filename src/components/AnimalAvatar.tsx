import { useSyncExternalStore, type CSSProperties } from "react";
import { poses, sheetFor } from "../game/plushTiles";
import type { AccessoryId, GoalKind, RarePetId } from "../game/types";
import { growthStage } from "../game/types";
import { portraitUri } from "../game/portraits";

// The same SVG is serialized for the room's group photo. Keep the body, paws
// and face together so posing and taking a photo never use different artwork.
function Plush({ src, t, rare = false }: { src: string; t: number; rare?: boolean }) {
  const [fur, edge] = rare ? ["#ffebf9", "#9974c0"] : [
    ["#ffbdd6","#d55a8b"], ["#ffa663","#c55422"], ["#cf7b47","#803f2f"],
    ["#69dc9c","#238965"], ["#ffdf3c","#db812a"], ["#b99bff","#7453c9"],
  ][t];
  const duck = t === 4;
  const fox = t === 5;
  return <>
    <ellipse cx="50" cy="93" rx="36" ry="6" fill="#582250" opacity=".26"/>
    <g stroke={edge} fill={fur} strokeWidth="2.4">
      {t === 0 && <circle cx="77" cy="78" r="10" fill="#fff8fd"/>}
      {(t === 1 || fox) && <path d="M66 84Q88 91 94 68Q99 52 88 52Q80 51 80 64Q79 73 66 72Z"/>}
      {fox && <path d="M94 65Q98 56 92 45Q78 54 80 65L85 61L89 67L91 62Z" fill="#fff9f4"/>}
      <ellipse cx="50" cy="73" rx="25" ry="22"/>
      <ellipse cx="50" cy="80" rx="17" ry="13" fill="#fff8dc" stroke="none"/>
      {[-1,1].map(side => <g key={side} transform={`translate(50 0) scale(${side} 1)`}>
        <ellipse cx="19" cy="87" rx="10.5" ry={duck ? 7 : 11} fill={duck ? "#ff9233" : fur} transform="rotate(22 19 87)"/>
        {!duck && <ellipse stroke="none" fill="#ff97a6" cx="19" cy="89" rx="5.3" ry="4.4"/>}
        <ellipse cx="18" cy="72" rx="8" ry="10" transform="rotate(-23 18 72)"/>
      </g>)}
      <path d="M51 87C32 76 46 72 50 77Q59 69 59 78Q59 81 51 87" stroke="none" fill="#ff6893"/>
    </g>
    <image href={src} width="78" height="78" x="11" y="0"/>
  </>;
}

interface Props {
  seated?: boolean;
  t: number;
  size?: number;
  accessory?: AccessoryId;
  dimmed?: boolean;
  level?: number;
  mood?: "idle" | "pet" | "cute" | "sleep" | "chase";
}

export function AnimalAvatar({ t, seated = false, size = 36, accessory = "none", dimmed = false, level = 1, mood = "idle" }: Props) {
  const stage = growthStage(level);
  const scale = stage === "baby" ? .92 : stage === "adult" ? 1.06 : 1;
  const state = mood === "sleep" ? "blink" : mood === "cute" || mood === "pet" ? "laugh" : "open";
  const src = portraitUri(t, state, level, accessory);
  const style: CSSProperties = {
    width: size, height: size, display: "block", opacity: dimmed ? .55 : 1,
    filter: dimmed ? "grayscale(.15)" : undefined,
    transform: "scale(" + scale + ")", transformOrigin: "center bottom",
  };
  return (
    <svg viewBox="0 0 100 100" style={style} aria-hidden data-accessory={accessory} data-stage={stage}>
      {seated ? <Plush src={src} t={t}/> : <image href={src} width="100" height="100" />}
      {mood === "pet" && <path d="M85 14C74 -1 61 17 85 30C109 17 96 -1 85 14" fill="#FF3679" stroke="white" strokeWidth="3" />}
      {mood === "sleep" && <text x={69} y={22} fontSize={20} fontWeight="bold" fill="#6243AD">Zz</text>}
    </svg>
  );
}

// Mirror the board's tile in the HUD, including the currently worn outfit.
// The illustrated room still uses its self-contained SVGs for photo export.
export function BoardPet(props: Omit<Props,"seated">) {
  const {t,size=36,accessory="none",level=1,mood="idle",dimmed}=props;
  const sheet=sheetFor(accessory);
  const loaded=useSyncExternalStore(notify=>{
    sheet?.addEventListener("load",notify);
    return ()=>sheet?.removeEventListener("load",notify);
  },()=>!!sheet?.naturalWidth);
  if(!sheet || !loaded)return <AnimalAvatar {...props}/>;
  const row=poses.indexOf(mood==="sleep"?"blink":mood==="cute"||mood==="pet"?"laugh":"open");
  return (
    <svg viewBox="0 0 100 100" style={{display:"block",width:size,height:size,overflow:"hidden",opacity:dimmed?.55:1}}
      aria-hidden data-accessory={accessory} data-stage={growthStage(level)} data-plush={t}>
      <image href={sheet.src} width={600} height={poses.length*100} x={-100*t} y={-100*row}/>
      {mood==="pet" && <path d="M85 14C74 -1 61 17 85 30C109 17 96 -1 85 14" stroke="white" strokeWidth="3" fill="#FF3679"/>}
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

export function RareAvatar({ id, size = 56, seated = false }: { id: RarePetId; size?: number; seated?: boolean }) {
  const species = { sakuraFold: 1, starUnicorn: 0, honeyPudding: 2, auroraFox: 5 };
  const src = portraitUri(species[id], "open", 1, "none", id);
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      {seated ? <Plush src={src} t={species[id]} rare/> : <image href={src} width="100" height="100" />}
    </svg>
  );
}
