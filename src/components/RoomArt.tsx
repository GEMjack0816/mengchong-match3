import { memo, useId } from "react";
import { roomLookOf, periodLookOf } from "../game/roomLook";
import type { DayPeriod, RoomThemeId } from "../game/types";

function Paw({ x, y, scale = 1, color = "#FFF6D9" }: { x: number; y: number; scale?: number; color?: string }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`} fill={color}>
    <path d="M-8 4Q0-9 8 4Q12 12 0 9Q-12 12-8 4Z"/>
    {[-11,-4,4,11].map((cx, i) => <ellipse key={cx} cx={cx} cy={i === 0 || i === 3 ? -2 : -8} rx="3" ry="4"/>)}
  </g>;
}

function Emblem({ theme }: {theme: RoomThemeId}) {
  switch (theme) {
    case "strawberry": return <>
      <path d="M0 12C-21-4-9-12 0-8C10-12 20-3 0 12" fill="#F85572" stroke="#BF3759" strokeWidth="1.5"/>
      <path d="M-10-11L-3-9L0-14L3-9L10-11L4-5H-5Z" fill="#439A70"/>
      <path d="M-5-2V0M4-2V0M0 4V6" stroke="#FFF8C8" strokeWidth="1.7"/>
    </>;
    case "mint": return <>
      <path d="M0 13V-4M0 6Q-16 6-13-6Q0-6 0 6M0-1Q1-14 14-12Q14 0 0-1" fill="#49B68C" stroke="#237565" strokeWidth="2"/>
      <circle cx="10" cy="7" r="4" fill="#FFC85C"/>
    </>;
    case "cream": return <path d="M-10 7C-23 7-20-6-11-4C-8-14 6-14 8-5C20-8 23 8 10 7Z" stroke="#D98247" strokeWidth="1.5" fill="#FFFDF4"/>;
    case "starry": return <path d="M-3-13A13 13 0 1 0 12 4Q-6 8-3-13M7-11L9-7L14-6L9-4L7 0L5-4L1-6L5-7Z" fill="#FFE588"/>;
  }
}

// The room and the exported portrait share a single illustration. Interactive
// furniture targets sit over the corresponding shapes in this 400 x 320 view.
export const RoomArt = memo(function RoomArt({ theme, period }: { theme: RoomThemeId; period: DayPeriod }) {
  const base = "home" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const paint = (id: string) => `url(#${base}${id})`;
  const themeLook = roomLookOf(theme);
  const light = periodLookOf(period);
  const night = period === "night";
  const dark = theme === "starry";
  const glow = night || period === "dusk" || dark;
  const { wallTop, wallMid, wallBot, curtain, curtainEdge, accent, floorTop, floorBot } = themeLook;
  const wood = dark ? "#946794" : "#BA7052";
  const trim = dark ? "#E7BDCE" : "#FFE0AF";
  const gold = "#FFD275";
  const fabric = theme === "cream" ? "#ED9759" : accent;
  return <svg className="room-art" viewBox="0 0 400 320" preserveAspectRatio="none" width="1200" height="960"
    strokeLinejoin="round" strokeLinecap="round" data-testid="room-art" aria-hidden="true">
    <defs>
      {[
        ["wall",wallTop,wallMid,wallBot], ["floor",floorBot,floorTop,floorBot],
        ["sky",light.skyDeep,light.sky,night ? "#805B9C" : "#FFF2C5"],
        ["timber",trim,"#F3BC87",wood], ["cushion","#FFF3D8","#FFD8AD","#EA976D"],
        ["fabric",curtain,curtainEdge,fabric],
      ].map(([key, a, b, c]) => <linearGradient key={key} id={base+key} x2="0" y2="1">
        <stop stopColor={a}/><stop offset=".57" stopColor={b}/><stop offset="1" stopColor={c}/>
      </linearGradient>)}
      <radialGradient id={base+"aura"}><stop stopColor="#FFF7BB" stopOpacity=".96"/><stop offset="1" stopColor="#FFCD70" stopOpacity="0"/></radialGradient>
      <pattern id={base+"pattern"} width="64" height="54" patternUnits="userSpaceOnUse">
        {theme === "strawberry" && <path fill="#FFB0C3" opacity=".45" d="M0 0H12V54H0ZM32 0H44V54H32Z"/>}
        <g transform="translate(19 11) scale(.54)"><Emblem theme={theme}/></g>
        <circle cx="49" cy="36" r="3.3" fill={dark ? "#B6B3FF" : fabric}/>
      </pattern>
      <pattern id={base+"planks"} width="149" height="54" patternUnits="userSpaceOnUse">
        <path d="M0 0H149M0 27H149M33 0V27M115 27V54" stroke={themeLook.plank} strokeWidth="2.5" fill="none"/>
        <path d="M0 2H149M0 29H149M35 1V26M117 28V53" stroke={themeLook.plankGap} strokeWidth="2"/>
        <path d="M56 11Q65 8 81 10T133 10M15 45Q28 40 43 43T93 43" stroke={wood} strokeWidth="1.3" fill="none" opacity=".27"/>
      </pattern>
      <clipPath id={base+"pane"}><rect x="246" y="34" width="120" height="106" rx="19"/></clipPath>
    </defs>
    <rect width="400" height="181" fill={paint("wall")}/>
    <rect width="400" height="170" fill={paint("pattern")} opacity={dark ? .56 : .25}/>
    <rect y="165" width="400" height="155" fill={paint("floor")}/>
    <rect y="165" width="400" height="155" fill={paint("planks")}/>
    <path d="M0 123H400V166H0Z" fill={curtainEdge} opacity=".38"/>
    {Array.from({length:15},(_,i)=><rect key={i} x={i*28+3} y="130" width="22" height="31" rx="5" fill={curtain} stroke={curtainEdge} strokeWidth="1.6" opacity=".75"/>)}
    {[121,163].map(y=><rect key={y} y={y} width="400" height="7" fill={paint("timber")}/>)}
    <rect y="170" width="400" height="5" fill={wood} opacity=".32"/>
    <path d="M0 0H400V6H0Z" fill={wood} opacity=".24"/>
    {/* Themed picture rail and a little library */}
    <g transform="translate(15 34)">
      <path d="M4 24L26 5L48 24M65 26L82 13L101 26" fill="none" stroke={wood} strokeWidth="2.3"/>
      <circle cx="26" cy="5" r="3.6" fill={gold}/>
      <rect y="18" width="52" height="50" fill={paint("timber")} rx="6" stroke={wood} strokeWidth="2"/>
      <rect x="6" y="23" width="40" height="38" rx="4" fill={dark?"#44316D":"#FFFAE8"}/>
      <g transform="translate(26 43) scale(1.28)"><Emblem theme={theme}/></g>
      <rect x="60" y="25" width="44" height="40" rx="6" fill="#FFF3D3" stroke={wood} strokeWidth="2"/>
      <rect x="65" y="30" width="34" height="30" rx="4" fill={fabric}/><Paw x={82} y={45} scale={.85}/>
    </g>
    <g transform="translate(125 69)">
      {[fabric, "#7AC4B8", "#F2B24E","#C399E6"].map((color,i)=><g key={i} transform={`translate(${8+9*i} ${i%2*4}) rotate(${i===3?12:0} 0 29)`}>
        <rect width="9" height={31-i%2*4} rx="2" fill={color}/>
        <path d="M2 5H7M2 21H7" stroke="#FFF9CE" strokeWidth="2"/>
      </g>)}
      <ellipse cx="64" cy="20" rx="16" ry="14" fill="#FFD788" stroke="#B76A44" strokeWidth="2"/>
      <circle cx="58" cy="19" r="1.9" fill="#833F43"/><circle cx="69" cy="19" r="1.9" fill="#833F43"/>
      <path d="M58 23Q64 20 70 23L64 26Z" fill="#F98840"/>
      <rect y="31" width="92" height="9" rx="4" fill={paint("timber")} stroke={wood} strokeWidth="1.6"/>
      <path d="M9 40V51L21 40M69 40L81 51V40" fill={wood}/>
    </g>
    {/* Arch window, skyline and curtains */}
    <rect x="237" y="26" width="137" height="124" rx="22" fill={wood} opacity=".46"/>
    <rect x="240" y="28" width="132" height="118" rx="21" fill="#FFFAE5" stroke={wood} strokeWidth="2.5"/>
    <g clipPath={paint("pane")}>
      <rect x="246" y="34" width="120" height="106" fill={paint("sky")}/>
      {night ? <>
        <path d="M280 45A15 15 0 1 0 293 68Q274 68 280 45Z" fill="#FFF4A8"/>
        {[[300,46],[332,68],[278,76],[315,77],[346,50],[268,53]].map(([x,y])=><path key={x} d={`M${x} ${y-4}l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z`} fill="#FFFBC5"/>)}
      </> : <>
        <circle cx={period === "day"?330:281} cy={period === "day"?59:78} r="16" fill="#FFF4A4"/>
        <path d="M254 76Q246 66 269 65Q276 48 288 65Q308 65 301 76Z" fill="#FFF" opacity=".92"/>
      </>}
      <path d="M243 118Q263 66 306 104Q342 74 373 97V144H242Z" fill={night?"#524789":"#8DCED0"}/>
      <path d="M240 122Q280 96 320 120L369 97V144H240Z" fill={night?"#363065":"#7BB881"}/>
      {[261,288,328,350].map((x,i)=><g key={x} transform={`translate(${x} ${104+i%2*11})`}>
        <rect y="7" width="18" height="25" fill={night?"#5C478A":"#FFECC0"}/>
        <path d="M-3 9L8-3L21 9Z" fill={night?"#362B58":fabric}/>
        <rect x="7" y="12" width="5" height="7" fill={night?gold:"#A86356"}/>
      </g>)}
      <path d="M306 30V143M239 87H368" stroke="#FFF9EC" strokeWidth="5"/>
    </g>
    <rect x="227" y="18" width="158" height="7" rx="3" fill={wood}/>
    {[false,true].map(r=><g key={String(r)} transform={r?"translate(612 0) scale(-1 1)":""}>
      <path d="M233 23H271Q270 61 246 85L263 139Q248 150 225 144Q224 102 236 85Q221 61 233 23" fill={paint("fabric")} stroke={fabric} strokeWidth="2"/>
      <path d="M243 30Q236 63 243 81M257 31Q256 55 246 76M242 94Q238 108 239 138" fill="none" stroke="#FFF4EB" opacity=".65" strokeWidth="3"/>
      <rect x="232" y="81" width="18" height="9" rx="4" fill={gold} stroke={wood} strokeWidth="1.5"/>
    </g>)}
    <rect x="229" y="142" width="154" height="9" rx="4" fill={paint("timber")} stroke={wood} strokeWidth="1.2"/>
    <path d="M254 145L348 146L244 291L23 239Z" fill={night?"#E5FCFF":"#FFFFBE"} opacity={night?.08:.27}/>
    <g data-testid="room-light">
      <path d="M-6 7Q83 53 203 10L205 1" stroke={wood} strokeWidth="2" fill="none"/>
      {[12,39,68,99,130,160,187].map((x,i)=><g key={x} transform={`translate(${x} ${[16,25,30,32,31,26,20][i]})`}>
        <path d="M0-4V6" stroke={wood} strokeWidth="2"/>
        <circle cy="7" r="12" fill={paint("aura")} opacity={glow?1:.44}/>
        <circle cy="7" r="4" fill={glow?"#FFFFBA":"#FFF6C2"} stroke="#F9AB54"/>
      </g>)}
      <path d="M204 0V37" stroke={wood} strokeWidth="3"/>
      <circle cx="204" cy="56" r="41" fill={paint("aura")} opacity={glow?1:.38}/>
      <circle cx="204" cy="57" r="9" fill="#FFFAD5" stroke="#F2BE67" strokeWidth="2"/>
      <path d="M185 54Q188 33 204 33Q220 33 223 54Z" fill={paint("fabric")} stroke={wood} strokeWidth="2"/>
      <path d="M185 54H223" stroke={gold} strokeWidth="4"/>
    </g>
    {/* Lofted cushions with seams, a stitched throw and a low pet bed */}
    <ellipse cx="131" cy="194" rx="89" ry="12" fill="#77364B" opacity=".2"/>
    <g transform="translate(50 116)" strokeWidth="2.1" stroke={wood}>
      <rect x="17" y="56" width="12" height="24" rx="4" fill="#C3804D"/>
      <rect x="130" y="56" width="12" height="24" rx="4" fill="#C3804D"/>
      <rect x="9" y="0" width="140" height="70" rx="21" fill={paint("fabric")}/>
      {[15,80].map(x=><g key={x}>
        <rect x={x} y="4" width="63" height="43" rx="14" fill={paint("cushion")}/>
        <circle cx={x+31} cy="22" r="4" fill="#EAA175" stroke="#FFE4C9"/>
      </g>)}
      <rect x="16" y="40" width="127" height="22" rx="11" fill={paint("cushion")}/>
      <path d="M21 50Q79 55 140 50" strokeDasharray="3 5" fill="none" stroke="#D98E72"/>
      {[0,134].map(x=><rect key={x} x={x} y="25" width="25" height="43" rx="12" fill={paint("fabric")}/>)}
      <g transform="translate(42 31) rotate(12)">
        <rect x="-16" y="-16" width="32" height="32" rx="8" fill={dark?"#53407C":"#FFFCDE"} stroke={fabric}/>
        <g stroke="none"><Emblem theme={theme}/></g>
      </g>
      <path d="M112 28Q138 26 136 42L134 68L102 65L106 40Z" fill={fabric} stroke={wood}/>
      <path d="M109 54L132 57M108 60L130 63" stroke="#FFF6D5"/>
    </g>
    <g data-testid="corner-plant" transform="translate(28 158)">
      <ellipse cy="26" rx="27" ry="6" fill="#613A4A" opacity=".18"/>
      <path d="M0 2Q-28-4-21-29Q-3-28 0 2M1 0Q-8-29 4-47Q19-21 1 0M3 1Q6-28 27-23Q25-1 3 1" fill="#409877" stroke="#31856D" strokeWidth="2"/>
      <path d="M0 7L4-31M-1 3L-14-18M4 2L20-16" stroke="#BDDB77" strokeWidth="2.5"/>
      <path d="M-17-3H17L13 25H-12Z" fill={paint("cushion")} stroke={wood} strokeWidth="2"/>
      <rect x="-19" y="-4" width="38" height="9" rx="4" fill={fabric}/>
      <Paw x={0} y={15} scale={.43} color={fabric}/>
    </g>
    <g transform="translate(315 182)">
      <ellipse cy="24" rx="59" ry="10" opacity=".17" fill="#622D4C"/>
      <path d="M-52 0Q-48-40-28-30Q0-39 28-30Q49-40 52 0Z" fill={paint("fabric")} stroke={wood} strokeWidth="2"/>
      <ellipse cy="3" rx="54" ry="24" fill={paint("fabric")} stroke={wood} strokeWidth="2.5"/>
      <ellipse rx="44" ry="15" fill={dark?"#534484":"#EE986D"}/>
      <ellipse cy="4" rx="39" ry="12" fill="#FFF3D9"/>
      <path d="M-40 15Q0 27 40 15" fill="none" stroke="#FFFBE9" strokeDasharray="3 4" strokeWidth="1.6"/>
      <Paw x={0} y={21} scale={.58}/>
    </g>
    <g transform="translate(201 255)">
      <ellipse cy="5" rx="163" ry="56" fill="#562F53" opacity=".18"/>
      <ellipse rx="164" ry="56" fill={fabric} stroke={wood} strokeWidth="2.5"/>
      <ellipse rx="155" ry="51" stroke="#FFF8D2" strokeDasharray="5 5" strokeWidth="3" fill="none"/>
      <ellipse rx="146" ry="46" fill={curtain} stroke="#FFF7E0" strokeWidth="3"/>
      <ellipse rx="102" ry="38" fill="#FFFBEB" opacity={dark ? .3 : .56}/>
      <Paw x={0} y={0} scale={1.76} color={curtainEdge}/>
      {[-125,125].map(x=><g key={x} transform={`translate(${x} 0)`}><Emblem theme={theme}/></g>)}
    </g>
    <rect width="400" height="320" fill={light.overlay}/>
    {glow && <>
      <ellipse cx="203" cy="95" rx="85" ry="104" fill={paint("aura")} opacity=".29"/>
      <ellipse cx="131" cy="197" rx="120" ry="50" fill={paint("aura")} opacity=".16"/>
    </>}
  </svg>;
});
