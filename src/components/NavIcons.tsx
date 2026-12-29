import type { ItemId } from "../game/types";

export function BoardNavIcon() {
  return <svg viewBox="0 0 32 32" aria-hidden>
    {["#ff709d","#ffbf44","#61d6ae","#a58bfb"].map((c,i)=>
      <g key={c} transform={`translate(${2 + i%2*15} ${2 + Math.floor(i/2)*15})`}>
        <rect y="1" width="13" height="13" rx="5" fill="#975572"/>
        <rect width="13" height="12" rx="5" fill={c}/>
        <path d="M3 5Q3 3 6 3" stroke="white" strokeWidth="2.3" strokeLinecap="round" fill="none"/>
      </g>)}
  </svg>;
}

export function MapNavIcon() {
  return <svg viewBox="0 0 32 32" aria-hidden strokeLinejoin="round">
    <path d="M2 10L12 6L21 10L30 6V25L21 29L12 25L2 29Z" fill="#fff1b8" stroke="#c37b3e" strokeWidth="2"/>
    <path d="M3 11L11 8V24L3 27M22 11L29 8V24L22 27" fill="#95daa3"/>
    <path d="M6 22Q12 13 14 19T23 21" fill="none" stroke="#c87555" strokeWidth="2" strokeDasharray="3 1.5"/>
    <path d="M21 18C-3 -2 45 -2 21 18" fill="#ff648c" stroke="#bc4061" strokeWidth="1.7"/>
    <circle cx="21" cy="8" r="2.8" fill="#fff4de"/>
  </svg>;
}

export function HouseNavIcon() {
  return <svg viewBox="0 0 32 32" aria-hidden strokeLinejoin="round" strokeWidth="1.7">
    <rect x="5" y="11" width="22" height="18" rx="4" fill="#ffe4ab" stroke="#bf7555"/>
    <path d="M3 12L12 4Q16 1 20 4L29 12Q33 18 26 18L16 10L6 18Q-1 18 3 12Z" fill="#ff8997" stroke="#c44f68"/>
    <path d="M12 29V23A4 4 0 0 1 20 23V29Z" fill="#86c9ba" stroke="#529294"/>
    <path d="M16 13C6 6 14 4 16 7C18 4 26 6 16 13" fill="#fff2d6"/>
  </svg>;
}

export function DailyNavIcon() {
  return <svg viewBox="0 0 32 32" aria-hidden strokeLinejoin="round" strokeLinecap="round">
    <rect x="3" y="6" width="26" height="23" rx="5" fill="#fff4c6" stroke="#c17443" strokeWidth="2"/>
    <path d="M4 12V10Q4 6 9 6H23Q28 6 28 10V12" fill="#ff8c6f"/>
    <path d="M10 3V8M22 3V8" stroke="#996593" strokeWidth="4"/>
    <path d="M10 20L14 24L22 16" stroke="#46bd95" strokeWidth="3.6" fill="none"/>
  </svg>;
}

export function ItemIcon({ item }: { item: ItemId }) {
  return <svg viewBox="0 0 40 40" aria-hidden className="treat-icon" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
    {item === "hammer" && <g transform="rotate(35 20 20)">
      <rect x="16" y="14" width="8" height="25" rx="4" fill="#ffcd61" stroke="#b65d3c"/>
      <rect x="5" y="5" width="30" height="16" rx="5" fill="#ff87af" stroke="#bd3c6f"/>
      <rect x="3" y="4" width="7" height="18" rx="3.5" fill="#fff0e3" stroke="#ce5576"/>
      <rect x="30" y="4" width="7" height="18" rx="3.5" fill="#fff0e3" stroke="#ce5576"/>
      <path d="M20 18C6 8 17 6 20 10C23 6 34 8 20 18" fill="#fff2f3"/>
      <path d="M19 25V33" stroke="#fff5aa"/>
    </g>}
    {item === "shuffle" && <>
      <path d="M6 22C4 6 22 1 30 10L34 6V19L22 17L26 14C21 8 10 12 12 22Z" fill="#62d7fc" stroke="#337dbd"/>
      <path d="M34 20C36 35 18 41 10 32L6 36V23L18 25L14 28C19 34 30 30 28 20Z" fill="#71e3cc" stroke="#348d98"/>
      <path d="M10 13Q15 7 21 8M27 31L31 27" stroke="#e6ffff"/>
    </>}
    {item === "wand" && <>
      <path d="M24 16L6 35" stroke="#8144a7" strokeWidth="8"/>
      <path d="M24 16L6 35" stroke="#be8cff" strokeWidth="4.5"/>
      <path d="M26 2L30 9L38 11L32 17L33 25L25 21L18 24L19 16L13 10L22 9Z" stroke="#d38321" fill="#ffd552"/>
      <path d="M26 7L28 13H33L28 16L29 19L25 16L22 18L23 14L20 12H24Z" fill="#fff9bd"/>
      <path d="M6 15V21M3 18H9M29 29V35M26 32H32" stroke="#bd77df" strokeWidth="2.7"/>
    </>}
    {item === "gift" && <>
      <path d="M20 14C-7 12 12 -10 20 14C28 -10 47 12 20 14" fill="#ffadbc" stroke="#ce4765" strokeWidth="3"/>
      <rect x="5" y="16" width="30" height="20" rx="4" fill="#ffd361" stroke="#ba6737"/>
      <rect x="3" y="12" width="34" height="9" rx="3" fill="#ffe999" stroke="#bf6f33"/>
      <path d="M16 12H24V36H16Z" fill="#ff718b" stroke="#d74b6a"/>
      <path d="M8 15H12M9 25V29" stroke="#fff"/>
    </>}
  </svg>;
}

export function SoundIcon({ muted }: { muted: boolean }) {
  return <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.7">
    <path d="M4 12H10L18 5V27L10 20H4Z" fill={muted ? "#c1afcf" : "#ff86a6"} stroke="#984573"/>
    <path d={muted ? "M23 13L29 19M29 13L23 19" : "M23 12Q26 16 23 20M27 8Q33 16 27 24"} fill="none" stroke="#975478"/>
  </svg>;
}
