import type { ChapterDef } from "../game/types";

export function ChapterScene({ chapter, full = false }: { chapter: ChapterDef; full?: boolean }) {
  const id = chapter.id;
  const h = full ? 900 : 180;
  return (
    <div className={"chapter-scene scene-" + id + (full ? " map-scene" : "")} data-testid={full ? "map-scene" : "chapter-scene"} aria-hidden>
      {!full && (
        <div className="scene-atmos" aria-hidden>
          <span className="atmos-cloud c1" />
          <span className="atmos-cloud c2" />
          <span className="atmos-petal p1" />
          <span className="atmos-petal p2" />
          <span className="atmos-petal p3" />
          <span className="atmos-spark s1" />
          <span className="atmos-spark s2" />
          <span className="atmos-fly f1" />
        </div>
      )}
      <svg viewBox={"0 0 540 " + h} preserveAspectRatio={full ? "none" : "xMidYMid slice"}>
        {id === 1 && <FarmScene h={h} />}
        {id === 2 && <CloudScene h={h} />}
        {id === 3 && <ForestScene h={h} />}
        {id === 4 && <DessertScene h={h} />}
        {id === 5 && <StarScene h={h} />}
      </svg>
    </div>
  );
}

function FarmScene({ h }: { h: number }) {
  return (
    <>
      <rect width="540" height={h} fill="#FFE8F1" />
      <ellipse cx="90" cy="46" rx="54" ry="22" fill="#FFF7FB" />
      <ellipse cx="430" cy="38" rx="62" ry="24" fill="#FFF4F8" />
      <g className="windmill">
        <circle cx="468" cy="92" r="18" fill="#F7D7A8" />
        <path d="M468 92 L468 48 M468 92 L512 92 M468 92 L468 136 M468 92 L424 92" stroke="#E8A86A" strokeWidth="7" />
      </g>
      <rect x="464" y="92" width="8" height="70" fill="#E8C9A0" />
      {Array.from({ length: Math.ceil(h / 90) }, (_, i) => (
        <g key={i}>
          <path d={"M0 " + (140 + i * 90) + " Q120 " + (110 + i * 90) + " 240 " + (142 + i * 90) + " T540 " + (136 + i * 90) + " V" + h + " H0 Z"} fill={i % 2 ? "#B7E0A4" : "#CDEBB8"} />
          <rect x="28" y={148 + i * 90} width="10" height="34" rx="2" fill="#FFF8EE" />
          <rect x="86" y={148 + i * 90} width="10" height="34" rx="2" fill="#FFF8EE" />
          <rect x="24" y={156 + i * 90} width="78" height="6" rx="2" fill="#FFFFFF" />
          <rect x="24" y={168 + i * 90} width="78" height="6" rx="2" fill="#FFFFFF" />
          <circle cx="150" cy={132 + i * 90} r="11" fill="#FF5D7A" />
          <circle cx="168" cy={126 + i * 90} r="10" fill="#FF8FB1" />
          <circle cx="184" cy={136 + i * 90} r="9" fill="#FF5D7A" />
          <ellipse cx="176" cy={118 + i * 90} rx="8" ry="4" fill="#7BC67A" />
          <ellipse cx="300" cy={150 + i * 90} rx="10" ry="6" fill="#FFE08A" />
          <circle cx="80" cy={120 + i * 90} r="4" fill="#FFB3CC" className="flutter" />
        </g>
      ))}
    </>
  );
}

function CloudScene({ h }: { h: number }) {
  return (
    <>
      <rect width="540" height={h} fill="#FFF4E4" />
      {Array.from({ length: Math.ceil(h / 110) }, (_, i) => (
        <g key={i}>
          <ellipse cx="120" cy={52 + i * 110} rx="70" ry="26" fill="#FFFFFF" />
          <ellipse cx="400" cy={70 + i * 110} rx="80" ry="28" fill="#FFFDF8" />
          <ellipse cx="250" cy={90 + i * 110} rx="54" ry="18" fill="#FFE8C9" />
          <path d={"M70 " + (120 + i * 110) + " Q150 " + (70 + i * 110) + " 230 " + (120 + i * 110)} stroke="#FFB3CC" strokeWidth="8" fill="none" />
          <path d={"M78 " + (120 + i * 110) + " Q150 " + (80 + i * 110) + " 222 " + (120 + i * 110)} stroke="#FFE08A" strokeWidth="6" fill="none" />
          <path d={"M86 " + (120 + i * 110) + " Q150 " + (90 + i * 110) + " 214 " + (120 + i * 110)} stroke="#BDE8B0" strokeWidth="5" fill="none" />
          <ellipse cx="430" cy={130 + i * 110} rx="16" ry="20" fill="#FFB3CC" />
          <path d={"M430 " + (150 + i * 110) + " v18"} stroke="#C9844A" strokeWidth="2" />
          <ellipse cx="470" cy={150 + i * 110} rx="14" ry="18" fill="#BDE8B0" />
        </g>
      ))}
    </>
  );
}

function ForestScene({ h }: { h: number }) {
  return (
    <>
      <rect width="540" height={h} fill="#E7F6E4" />
      {Array.from({ length: Math.ceil(h / 120) }, (_, i) => (
        <g key={i}>
          <ellipse cx="80" cy={70 + i * 120} rx="50" ry="70" fill="#B7D9A8" />
          <ellipse cx="470" cy={74 + i * 120} rx="56" ry="72" fill="#A8D19A" />
          <path d={"M0 " + (150 + i * 120) + " Q160 " + (130 + i * 120) + " 320 " + (154 + i * 120) + " T540 " + (148 + i * 120)} stroke="#8FD3FF" strokeWidth="10" fill="none" />
          <ellipse cx="250" cy={132 + i * 120} rx="18" ry="12" fill="#FF5D7A" />
          <circle cx="244" cy={128 + i * 120} r="3" fill="#FFF" />
          <circle cx="256" cy={134 + i * 120} r="2.4" fill="#FFF" />
          <rect x="246" y={140 + i * 120} width="8" height="16" fill="#F3C79A" />
          <rect x="330" y={100 + i * 120} width="46" height="36" rx="8" fill="#C9844A" />
          <polygon points={"330," + (100 + i * 120) + " 353," + (78 + i * 120) + " 376," + (100 + i * 120)} fill="#8A5430" />
          <circle cx="180" cy={90 + i * 120} r="3" fill="#FFE08A" className="firefly" />
          <circle cx="390" cy={150 + i * 120} r="2.4" fill="#FFF6C8" className="firefly" />
        </g>
      ))}
    </>
  );
}

function DessertScene({ h }: { h: number }) {
  return (
    <>
      <rect width="540" height={h} fill="#FFF1DC" />
      {Array.from({ length: Math.ceil(h / 130) }, (_, i) => (
        <g key={i}>
          <rect x="48" y={78 + i * 130} width="70" height="62" rx="8" fill="#F6D7A8" />
          <polygon points={"48," + (78 + i * 130) + " 83," + (48 + i * 130) + " 118," + (78 + i * 130)} fill="#E8A86A" />
          <rect x="200" y={70 + i * 130} width="86" height="70" rx="10" fill="#FFE0B8" />
          <path d={"M196 " + (70 + i * 130) + " H290"} stroke="#FF8FB1" strokeWidth="10" />
          <path d={"M196 " + (70 + i * 130) + " H290"} stroke="#FFF6E4" strokeWidth="10" strokeDasharray="10 10" />
          <ellipse cx="430" cy={100 + i * 130} rx="28" ry="22" fill="#F0B429" />
          <path d={"M418 " + (100 + i * 130) + " h24 M430 " + (88 + i * 130) + " v24"} stroke="#C9841A" strokeWidth="2" />
          <circle cx="150" cy={150 + i * 130} r="10" fill="#FFB3CC" />
          <circle cx="176" cy={156 + i * 130} r="8" fill="#BDE8B0" />
          <circle cx="500" cy={160 + i * 130} r="9" fill="#D3C4FA" />
        </g>
      ))}
    </>
  );
}

function StarScene({ h }: { h: number }) {
  return (
    <>
      <rect width="540" height={h} fill="#2C2750" />
      {Array.from({ length: Math.ceil(h / 100) }, (_, i) => (
        <g key={i}>
          <circle cx="80" cy={36 + i * 100} r="2" fill="#FFF6C8" />
          <circle cx="220" cy={28 + i * 100} r="2.2" fill="#FFE08A" />
          <circle cx="390" cy={32 + i * 100} r="2" fill="#FFF6C8" />
          <circle cx="140" cy={70 + i * 100} r="18" fill="#C9A8FF" />
          <ellipse cx="140" cy={70 + i * 100} rx="28" ry="6" fill="none" stroke="#FFE08A" strokeWidth="3" />
          <path d={"M40 " + (50 + i * 100) + " L90 " + (30 + i * 100)} stroke="#FFF6C8" strokeWidth="2" />
          <path d={"M430 " + (28 + i * 100) + " A22 22 0 1 0 452 " + (58 + i * 100) + " A16 16 0 1 1 430 " + (28 + i * 100)} fill="#FFE9A8" />
          <path d={"M300 " + (80 + i * 100) + " Q360 " + (40 + i * 100) + " 420 " + (86 + i * 100)} stroke="#8FD3FF" strokeWidth="6" fill="none" opacity="0.7" />
          <path d={"M40 " + (150 + i * 100) + " Q160 " + (120 + i * 100) + " 280 " + (154 + i * 100)} stroke="#C9A8FF" strokeWidth="3" fill="none" opacity="0.7" />
        </g>
      ))}
    </>
  );
}
