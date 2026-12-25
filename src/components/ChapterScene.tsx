import type { ChapterDef } from "../game/types";

export function ChapterScene({ chapter }: { chapter: ChapterDef }) {
  const id = chapter.id;
  return (
    <div className={"chapter-scene scene-" + id} data-testid="chapter-scene" aria-hidden>
      <svg viewBox="0 0 540 180" preserveAspectRatio="xMidYMid slice">
        {id === 1 && (
          <>
            <rect width="540" height="180" fill="#FFE8F1" />
            <ellipse cx="90" cy="46" rx="54" ry="22" fill="#FFF7FB" />
            <ellipse cx="150" cy="40" rx="40" ry="18" fill="#FFFFFF" />
            <ellipse cx="430" cy="38" rx="62" ry="24" fill="#FFF4F8" />
            <path d="M0 128 Q90 96 180 126 T360 122 T540 130 V180 H0 Z" fill="#CDEBB8" />
            <path d="M0 148 Q120 128 240 150 T540 146 V180 H0 Z" fill="#B7E0A4" />
            <rect x="36" y="108" width="8" height="36" rx="2" fill="#E8C9A0" />
            <rect x="78" y="108" width="8" height="36" rx="2" fill="#E8C9A0" />
            <rect x="32" y="116" width="58" height="5" rx="2" fill="#F3D7B0" />
            <circle cx="470" cy="118" r="16" fill="#F7D7A8" />
            <rect x="466" y="118" width="8" height="34" fill="#E8C9A0" />
            <circle cx="62" cy="92" r="7" fill="#FF8FB1" />
            <circle cx="78" cy="86" r="6" fill="#FFB3CC" />
          </>
        )}
        {id === 2 && (
          <>
            <rect width="540" height="180" fill="#FFF4E4" />
            <ellipse cx="120" cy="52" rx="70" ry="26" fill="#FFFFFF" />
            <ellipse cx="190" cy="44" rx="48" ry="20" fill="#FFFDF8" />
            <ellipse cx="400" cy="48" rx="80" ry="28" fill="#FFFFFF" />
            <path d="M70 92 Q150 40 230 92" stroke="#FFB3CC" strokeWidth="8" fill="none" />
            <path d="M78 92 Q150 50 222 92" stroke="#FFE08A" strokeWidth="6" fill="none" />
            <path d="M86 92 Q150 60 214 92" stroke="#BDE8B0" strokeWidth="5" fill="none" />
            <path d="M0 140 Q140 118 280 142 T540 136 V180 H0 Z" fill="#F6E2C4" />
          </>
        )}
        {id === 3 && (
          <>
            <rect width="540" height="180" fill="#E7F6E4" />
            <ellipse cx="80" cy="70" rx="50" ry="70" fill="#B7D9A8" />
            <ellipse cx="150" cy="78" rx="42" ry="64" fill="#9FCB90" />
            <ellipse cx="470" cy="74" rx="56" ry="72" fill="#A8D19A" />
            <ellipse cx="400" cy="86" rx="38" ry="58" fill="#8FBE84" />
            <path d="M0 138 Q160 120 320 140 T540 134 V180 H0 Z" fill="#CDE8B8" />
            <ellipse cx="250" cy="132" rx="16" ry="10" fill="#F3C79A" />
            <rect x="246" y="132" width="8" height="16" fill="#E8C9A0" />
            <ellipse cx="292" cy="136" rx="12" ry="8" fill="#FFB3CC" />
          </>
        )}
        {id === 4 && (
          <>
            <rect width="540" height="180" fill="#FFF1DC" />
            <rect x="48" y="78" width="70" height="62" rx="8" fill="#F6D7A8" />
            <polygon points="48,78 83,48 118,78" fill="#E8A86A" />
            <rect x="72" y="104" width="18" height="36" fill="#C9841A" />
            <rect x="200" y="70" width="86" height="70" rx="10" fill="#FFE0B8" />
            <polygon points="200,70 243,38 286,70" fill="#F0B429" />
            <circle cx="430" cy="108" r="28" fill="#FFD6E3" />
            <circle cx="430" cy="92" r="16" fill="#FF8FB1" />
            <path d="M0 146 Q180 128 360 148 T540 142 V180 H0 Z" fill="#F3D7B0" />
          </>
        )}
        {id === 5 && (
          <>
            <rect width="540" height="180" fill="#2C2750" />
            <circle cx="80" cy="36" r="2" fill="#FFF6C8" />
            <circle cx="140" cy="58" r="1.6" fill="#FFFFFF" />
            <circle cx="220" cy="28" r="2.2" fill="#FFE08A" />
            <circle cx="310" cy="50" r="1.5" fill="#FFFFFF" />
            <circle cx="390" cy="32" r="2" fill="#FFF6C8" />
            <circle cx="470" cy="62" r="1.8" fill="#FFFFFF" />
            <path d="M430 28 A22 22 0 1 0 452 58 A16 16 0 1 1 430 28" fill="#FFE9A8" />
            <path d="M0 132 Q90 110 180 134 T360 128 T540 136 V180 H0 Z" fill="#3D3768" />
            <path d="M40 150 Q160 120 280 154" stroke="#C9A8FF" strokeWidth="3" fill="none" opacity="0.7" />
          </>
        )}
      </svg>
    </div>
  );
}
