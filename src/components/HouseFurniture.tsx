import type { FurnitureId } from "../game/types";

export function FurnitureArt({ id }: { id: FurnitureId | "sofa" | "bed" | "rug" | "window" }) {
  if (id === "starCurtain" || id === "sofa") return <SofaArt />;
  if (id === "creamBed" || id === "bed") return <BedArt />;
  if (id === "strawberryRug" || id === "rug") return <RugArt />;
  if (id === "cloudLamp") return <LampArt />;
  if (id === "dessertTable") return <TableArt />;
  if (id === "matchaPlant") return <PlantArt />;
  if (id === "honeyShelf") return <CartArt />;
  if (id === "pawCushion") return <CatTreeArt />;
  return <WindowArt />;
}

function SofaArt() {
  return (
    <svg viewBox="0 0 120 78" aria-hidden>
      <ellipse cx="60" cy="70" rx="46" ry="6" fill="rgba(120,80,70,0.16)" />
      <rect x="14" y="28" width="92" height="32" rx="14" fill="#F7C9A8" />
      <rect x="18" y="18" width="84" height="24" rx="12" fill="#FFE0C2" />
      <rect x="22" y="22" width="34" height="18" rx="8" fill="#FFD1A8" />
      <rect x="64" y="22" width="34" height="18" rx="8" fill="#FFD1A8" />
      <ellipse cx="38" cy="30" rx="10" ry="6" fill="#FFF4E4" />
      <ellipse cx="82" cy="30" rx="10" ry="6" fill="#FFF4E4" />
      <rect x="22" y="56" width="8" height="12" rx="3" fill="#C9844A" />
      <rect x="90" y="56" width="8" height="12" rx="3" fill="#C9844A" />
      <path d="M20 40 Q60 48 100 40" stroke="#F0B48A" strokeWidth="2" fill="none" />
    </svg>
  );
}

function BedArt() {
  return (
    <svg viewBox="0 0 90 64" aria-hidden>
      <ellipse cx="45" cy="56" rx="34" ry="6" fill="rgba(120,80,70,0.14)" />
      <ellipse cx="45" cy="40" rx="34" ry="18" fill="#FF8FB1" />
      <ellipse cx="45" cy="38" rx="26" ry="13" fill="#FFD6E3" />
      <ellipse cx="45" cy="40" rx="16" ry="8" fill="#FFF4F8" />
      <path d="M28 18 Q45 6 62 18" fill="#FF7AA8" />
      <circle cx="45" cy="16" r="5" fill="#FFE08A" />
      <path d="M18 34 Q45 28 72 34" stroke="#F6A9C3" strokeWidth="3" fill="none" />
    </svg>
  );
}

function RugArt() {
  return (
    <svg viewBox="0 0 110 48" aria-hidden>
      <ellipse cx="55" cy="26" rx="48" ry="16" fill="#F7E7C8" />
      <ellipse cx="55" cy="26" rx="38" ry="12" fill="#FFF6E4" />
      <ellipse cx="55" cy="26" rx="22" ry="7" fill="#FFE8C9" />
      <path d="M10 26 Q8 40 14 42" stroke="#E8C9A0" strokeWidth="2" fill="none" />
      <path d="M100 26 Q104 40 96 42" stroke="#E8C9A0" strokeWidth="2" fill="none" />
      <path d="M22 38 Q24 46 20 47" stroke="#E8C9A0" strokeWidth="2" fill="none" />
      <path d="M88 38 Q86 46 90 47" stroke="#E8C9A0" strokeWidth="2" fill="none" />
    </svg>
  );
}

function LampArt() {
  return (
    <svg viewBox="0 0 70 90" aria-hidden>
      <ellipse cx="35" cy="84" rx="16" ry="4" fill="rgba(120,80,70,0.16)" />
      <rect x="32" y="40" width="6" height="40" rx="3" fill="#E8C9A0" />
      <ellipse cx="35" cy="80" rx="14" ry="5" fill="#D2A77E" />
      <path d="M16 40 Q35 8 54 40 Z" fill="#FFE08A" />
      <path d="M22 38 Q35 18 48 38" fill="#FFF4C2" />
      <circle cx="35" cy="22" r="5" fill="#FF8FB1" />
      <path d="M28 20 Q35 12 42 20" fill="#FFB3CC" />
    </svg>
  );
}

function TableArt() {
  return (
    <svg viewBox="0 0 90 64" aria-hidden>
      <ellipse cx="45" cy="56" rx="30" ry="5" fill="rgba(120,80,70,0.14)" />
      <ellipse cx="45" cy="30" rx="32" ry="12" fill="#F3D7B0" />
      <ellipse cx="45" cy="28" rx="28" ry="10" fill="#FFE8C9" />
      <rect x="22" y="36" width="6" height="16" rx="2" fill="#C9844A" />
      <rect x="62" y="36" width="6" height="16" rx="2" fill="#C9844A" />
      <circle cx="34" cy="26" r="5" fill="#FFB3CC" />
      <circle cx="46" cy="24" r="5" fill="#BDE8B0" />
      <circle cx="56" cy="27" r="4.5" fill="#D3C4FA" />
    </svg>
  );
}

function PlantArt() {
  return (
    <svg viewBox="0 0 64 80" aria-hidden>
      <ellipse cx="32" cy="74" rx="16" ry="4" fill="rgba(80,90,70,0.16)" />
      <path d="M20 52 L24 72 H40 L44 52 Z" fill="#E8A86A" />
      <ellipse cx="32" cy="52" rx="14" ry="5" fill="#F3C79A" />
      <path d="M32 50 Q18 28 22 16 Q34 30 32 50" fill="#7BC67A" />
      <path d="M32 50 Q48 26 44 14 Q30 30 32 50" fill="#5EAE62" />
      <path d="M32 48 Q32 18 38 10 Q40 28 32 48" fill="#8FCB7A" />
      <circle cx="24" cy="28" r="3" fill="#CDEBB8" />
    </svg>
  );
}

function CartArt() {
  return (
    <svg viewBox="0 0 90 70" aria-hidden>
      <ellipse cx="45" cy="64" rx="28" ry="4" fill="rgba(120,80,70,0.14)" />
      <rect x="16" y="22" width="58" height="28" rx="8" fill="#F6D7A8" />
      <rect x="20" y="18" width="50" height="10" rx="4" fill="#FFE0B8" />
      <circle cx="28" cy="54" r="6" fill="#C9844A" />
      <circle cx="62" cy="54" r="6" fill="#C9844A" />
      <rect x="26" y="26" width="12" height="14" rx="3" fill="#F0B429" />
      <rect x="42" y="24" width="12" height="16" rx="3" fill="#FFB3CC" />
      <rect x="56" y="28" width="10" height="12" rx="3" fill="#BDE8B0" />
    </svg>
  );
}

function CatTreeArt() {
  return (
    <svg viewBox="0 0 70 96" aria-hidden>
      <ellipse cx="35" cy="90" rx="20" ry="4" fill="rgba(120,80,70,0.16)" />
      <rect x="30" y="28" width="10" height="58" rx="4" fill="#D2A77E" />
      <ellipse cx="35" cy="28" rx="22" ry="8" fill="#F3D7B0" />
      <ellipse cx="35" cy="52" rx="18" ry="7" fill="#E8C9A0" />
      <rect x="18" y="70" width="34" height="10" rx="5" fill="#C9844A" />
      <circle cx="35" cy="26" r="4" fill="#FFB3CC" />
    </svg>
  );
}

function WindowArt() {
  return (
    <svg viewBox="0 0 92 74" aria-hidden>
      <rect x="8" y="8" width="76" height="58" rx="10" fill="#D9F3FF" stroke="#FFF" strokeWidth="5" />
      <path d="M46 10 V64" stroke="#FFF" strokeWidth="3" />
      <path d="M10 36 H82" stroke="#FFF" strokeWidth="3" />
    </svg>
  );
}

export function CurtainArt() {
  return (
    <svg viewBox="0 0 92 78" aria-hidden>
      <path d="M4 4 Q18 40 8 74 Q22 50 28 8 Z" fill="#FFD6E3" />
      <path d="M88 4 Q74 40 84 74 Q70 50 64 8 Z" fill="#FFD6E3" />
      <path d="M10 8 Q20 36 14 68" stroke="#F6A9C3" strokeWidth="2" fill="none" />
      <path d="M82 8 Q72 36 78 68" stroke="#F6A9C3" strokeWidth="2" fill="none" />
    </svg>
  );
}

export function FrameArt() {
  return (
    <svg viewBox="0 0 86 54" aria-hidden>
      <rect x="2" y="6" width="36" height="40" rx="4" fill="#FFF" stroke="#E8C9A0" strokeWidth="3" />
      <circle cx="20" cy="24" r="8" fill="#FFD6E3" />
      <ellipse cx="20" cy="34" rx="10" ry="6" fill="#FFE3C9" />
      <rect x="46" y="10" width="36" height="34" rx="4" fill="#FFF" stroke="#C9A8FF" strokeWidth="3" />
      <circle cx="64" cy="24" r="7" fill="#D3F2D0" />
      <ellipse cx="64" cy="34" rx="9" ry="5" fill="#F1D6B8" />
    </svg>
  );
}

export function CornerPlantArt() {
  return (
    <svg viewBox="0 0 70 70" aria-hidden>
      <path d="M18 48 L22 66 H40 L44 48 Z" fill="#E8A86A" />
      <path d="M30 46 Q8 28 16 12 Q32 28 30 46" fill="#5EAE62" />
      <path d="M32 46 Q54 24 50 10 Q34 28 32 46" fill="#7BC67A" />
      <circle cx="52" cy="54" r="8" fill="#CDEBB8" />
      <rect x="48" y="56" width="8" height="10" rx="2" fill="#E8A86A" />
    </svg>
  );
}
