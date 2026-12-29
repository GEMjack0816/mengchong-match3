import { memo, useId } from "react";
import type { ChapterDef } from "../game/types";

export const STOPS = [
  ["草莓风车", "风一吹，风车就把莓果的香气送到山那边。"],
  ["花田邮局", "小兔把第一封春天的信藏进了花田。"],
  ["果酱工坊", "日落前最后一罐果酱，封住了满屋的晚霞。"],
  ["牧场灯塔", "灯一亮，迷路的萤火虫就知道回家的方向。"],
  ["云朵气球", "气球离开草地，奶油云在脚下慢慢铺开。"],
  ["星糖驿站", "飞行员在这里给小小的星糖秤重。"],
  ["彩虹港", "小猫收起帆，等彩虹搭到对岸。"],
  ["云端城堡", "推开最高的窗，能看见森林上方的薄雾。"],
  ["蘑菇小屋", "一场雨过后，小屋又悄悄长高了一点。"],
  ["树梢书店", "风从书架间吹过，叶片翻到了下一页。"],
  ["萤火灯塔", "小蛙数了整晚，还是数不清会飞的灯。"],
  ["橡果营地", "背包里装满了橡果，就差最后一颗。"],
  ["蜂蜜烤坊", "第一炉面包出炉，小熊早早守在门口。"],
  ["蜜糖磨坊", "磨掉糖粒的尖角，刚好能撒在松饼上。"],
  ["布丁小铺", "轻敲柜台，焦糖布丁也跟着晃了两下。"],
  ["焦糖王宫", "来参加舞会的客人，都带了一把小勺子。"],
  ["月牙飞船", "小狐把月牙当作船，划进一条星河。"],
  ["流星塔", "塔顶的望远镜里，流星正拖着长长的尾巴。"],
  ["晚安星球", "绕过星环，刚好赶上第二场日落。"],
  ["星光城堡", "旅途收集的光，点亮了城堡的每一扇窗。"],
] as const;

export const scenes = [
  ["#83DBFF","#FFF1CE","#BAE782","#87D991","#67BD81","#1A9169","#F55170","#A53659"],
  ["#77B7FF","#FFD6CF","#FFF3E6","#FFDEC6","#FEBFB6","#C680AE","#FF8544","#C14B4D"],
  ["#83D6CE","#D7FADC","#76D4A0","#50B790","#2D9C7A","#207565","#F38448","#A14231"],
  ["#FFC5BD","#FFF3D0","#FFDA96","#FFB876","#E48761","#B66050","#F06A99","#943E58"],
  ["#272862","#7157AF","#6958B6","#53449E","#403780","#332969","#B58AFF","#673AA5"],
];

type SiteKind = "mill" | "cottage" | "shop" | "tower" | "balloon" | "boat" | "palace" | "mushroom" | "planet";
const sites: SiteKind[] = [
  "mill","cottage","shop","tower", "balloon","cottage","boat","palace",
  "mushroom","cottage","tower","mushroom", "shop","mill","shop","palace", "boat","tower","planet","palace",
];

function Spire({ x, y, fill }: {x: number; y: number; fill: string}) {
  return <g transform={`translate(${x} ${y})`}>
    <path d="M-11 0V-41H11V0Z" fill="#FFE8BC" stroke="#B97A5B" strokeWidth="2"/>
    <path d="M-15-40L0-70L15-40Z" fill={fill}/>
    <path d="M0-70L15-40H4Z" fill="#643660" opacity=".35"/>
    <path d="M0-70V-81L15-77L0-73" fill="#FFCF49" stroke="#A8564C" strokeWidth="1.5"/>
    <rect x="-4" y="-33" width="8" height="13" rx="4" fill="#85465C"/>
  </g>;
}

export const LandmarkArt = memo(function LandmarkArt({ index }: {index: number}) {
  const kind = sites[index];
  const colors = scenes[Math.floor(index / 4)];
  const roof = ["#ED5071","#3ABDB4","#E83962","#FF7146","#FF8080","#FFAD33","#FF8061","#7392F1",
    "#FF5B69","#419B65","#FF7B43","#E59640","#F48A47","#F6609F","#FF7793","#B96545",
    "#B58AFF","#8270EF","#FFAE52","#B58AFF"][index];
  const shadow = colors[7];
  const wall = index >= 16 ? "#E7E3FF" : "#FFF3D5";
  const edge = index >= 16 ? "#817DD8" : "#D89256";
  const leafy = index >= 16 ? "#9982E3" : index >= 12 ? "#F28C7D" : index >= 4 && index < 8 ? "#FFACB7" : "#50BC75";
  const cloud = index >= 4 && index < 8;
  return <svg viewBox="0 0 128 118" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx="63" cy="100" rx="55" ry="12" fill="#3C2C6E" opacity=".17"/>
    <ellipse cx="63" cy="95" rx="53" ry="12" fill={cloud ? "white" : index >= 16 ? "#CCBBFF" : "#DAEC74"}/>
    {kind === "tower" && <path d="M59 42L2 25V55L59 49M69 42L126 25V55L69 49" fill="#FFF5A4" opacity=".7"/>}
    {kind === "balloon" ? <>
      <path d="M46 67L56 93M82 67L72 93" stroke="#83446A" strokeWidth="3"/>
      <path d="M54 84H74L71 100H57Z" fill="#D78542" stroke="#A45D37" strokeWidth="2"/>
      <path d="M55 78C-18 15 78-19 99 31Q105 56 73 78Z" fill="#FF7087" stroke="#D84E68" strokeWidth="3"/>
      <path d="M58 77C11 11 66 -5 83 23Q99 42 70 77" fill="#FFF7DF"/>
      <path d="M61 77Q41 13 64 10Q84 20 67 77" fill="#FFC54D"/>
      <path d="M31 42Q63 71 97 41L94 51Q65 79 35 52" fill="#EC537B"/>
      <path d="M42 28L35 38" stroke="white" strokeWidth="5"/>
    </> : kind === "planet" ? <>
      <circle cx="62" cy="53" r="40" fill="#FFAF60"/>
      <circle cx="58" cy="49" r="36" fill="#FFE58A"/>
      <circle cx="44" cy="30" r="8" fill="#FFF9DA"/>
      <ellipse cx="61" cy="56" rx="61" ry="15" transform="rotate(-24 61 56)" fill="none" stroke="#E08FFF" strokeWidth="7"/>
      <path d="M24 46Q57 24 92 26Q63-2 35 24Z" fill="#FFE58A"/>
      <circle cx="79" cy="47" r="7" fill="#F4AC50"/>
      <circle cx="60" cy="38" r="4" fill="#F4AC50"/>
    </> : kind === "boat" ? <>
      <path d="M62 14V82" stroke="#643969" strokeWidth="5"/>
      <path d="M62 16V4L85 10Z" fill={roof}/>
      <path d="M56 17L20 67Q40 60 56 69Z" fill="#FFF9D8" stroke="#E0AE66" strokeWidth="2"/>
      <path d="M68 15Q95 30 103 68Q85 60 68 68" fill={roof}/>
      <path d="M68 34Q82 33 92 45L98 56Q82 47 68 51" fill="#FFF9D8"/>
      <path d="M13 70Q60 81 115 66Q94 103 44 96Z" fill="#D87B49" stroke="#954758" strokeWidth="3"/>
      <path d="M18 73Q62 85 110 70" fill="none" stroke="#FFE182" strokeWidth="6"/>
      {[43,63,83].map(x=><circle key={x} cx={x} cy="86" r="4" fill="#744165"/>)}
    </> : <>
      {kind === "palace" && <><Spire x={27} y={96} fill={roof}/><Spire x={99} y={96} fill={roof}/><Spire x={63} y={84} fill={roof}/></>}
      <path d={kind === "tower" || kind === "mill" ? "M37 97L47 32H81L91 97Z" : "M29 96V51H99V96Z"} fill={wall} stroke={edge} strokeWidth="3"/>
      {kind === "mushroom" ? <>
        <path d="M13 55C7 28 46 3 69 9C104 12 125 50 111 59Q69 73 13 55" fill={index === 8 ? "#FF5B69" : "#FFAF50"} stroke="#B84846" strokeWidth="3"/>
        {[32,60,93].map((x,i)=><circle key={x} cx={x} cy={i===1?25:43} r="9" fill="#FFF9DB"/>)}
      </> : kind === "tower" || kind === "mill" ? <>
        <path d="M41 65H86L87 77H39" fill={roof}/>
        <path d="M35 37Q65 -8 93 37Z" fill={roof} stroke={shadow} strokeWidth="3"/>
        <rect x="53" y="40" width="22" height="20" rx="5" fill="#754656"/>
        <rect x="57" y="42" width="14" height="13" rx="3" fill="#FFD767"/>
      </> : <>
        <path d="M22 57L40 26H87L107 57Z" fill={roof} stroke={shadow} strokeWidth="3"/>
        <path d="M42 29L32 51M61 31V50M84 30L96 50" stroke="#FFDD9B" strokeWidth="3" opacity=".55"/>
        {kind === "cottage" && <path d="M47 54L63 31L81 54Z" fill={wall} stroke={shadow} strokeWidth="3"/>}
        {kind === "shop" && [0,1,2,3,4,5,6].map(i=><rect x={22+i*12} y="48" width="12" height="18" rx="5" fill={i%2 ? "#FFFAE4" : roof} key={i}/>)}
        {[38,79].map(x=><g key={x}><rect x={x} y="68" width="12" height="15" rx="4" fill="#7ADDDA" stroke="#AE6055" strokeWidth="2"/><path d={`M${x+6} 68v15`} stroke="#FFFCE7" strokeWidth="2"/></g>)}
      </>}
      <path d="M54 97V82C54 67 74 67 74 82V97Z" fill="#98555C" stroke="#683D54" strokeWidth="2"/>
      <circle cx="68" cy="85" r="2.4" fill="#FFE787"/>
      {index === 1 && <g transform="rotate(-12 37 30)" stroke="#AC4C50" strokeWidth="2.5">
        <rect x="17" y="15" width="39" height="27" rx="4" fill="#FFFADC"/>
        <path d="M18 16L37 31L56 16" fill="none"/>
        <circle cx="37" cy="31" r="4" fill="#F15164"/>
      </g>}
      {index === 5 && <path d="M63 6L69 19L84 22L74 32L76 46L63 39L50 46L52 32L42 22L57 19Z" fill="#FFDC55" stroke="#CB6C3E" strokeWidth="3"/>}
      {index === 9 && <g stroke="#975954" strokeWidth="2.5"><path d="M40 12Q58 12 64 20Q70 12 88 12V36Q72 35 64 42Q56 35 40 36Z" fill="#FFFCD5"/><path d="M64 20V41" /></g>}
      {index === 11 && <path d="M9 100L34 57L61 100Z M26 100L35 80L43 100" fill="#FFD14A" stroke="#A2523D" strokeWidth="3"/>}
      {index === 2 && <><path d="M64 45C26 15 58 8 64 17C72 7 100 17 64 45" fill="#FF547A" stroke="#AD354B" strokeWidth="3"/><path d="M49 11L59 14L64 6L69 14L79 11L66 24Z" fill="#4EAB5E"/></>}
      {index === 12 && <g transform="translate(30 10) rotate(-10 30 14)">
        <rect x="4" y="2" width="56" height="29" rx="14" fill="#FFBF4D" stroke="#A65B2C" strokeWidth="3"/>
        <path d="M20 4L16 15M33 4L29 15M46 4L42 15" stroke="#FFF2A2" strokeWidth="5"/>
      </g>}
      {index === 14 && <><path d="M45 34L50 13H78L83 34Z" stroke="#B56830" strokeWidth="3" fill="#FFE681"/><path d="M47 17H81L78 9H50Z" fill="#C76A3D"/><circle cx="66" cy="8" r="6" fill="#F73A59"/></>}
      {kind === "mill" && <g transform="translate(64 43)">
        <g className="sails">{[0,90,180,270].map(a=><path key={a} transform={`rotate(${a})`} d="M0 0L-2 -10L-13 -36L-1 -43L4 -17Z" fill="#FFFEF0" stroke="#AA645C" strokeWidth="2"/>)}</g>
        <circle r="7" fill="#FFCE54" stroke="#A3524C" strokeWidth="3"/>
      </g>}
    </>}
    {index === 16 && <path d="M29 31A15 15 0 1 1 19 7Q2 23 29 31" fill="#FFE888"/>}
    {[12,25,103,115].map((x,i)=><g key={i}><circle cx={x} cy={i%2?92:96} r={i%2?11:8} fill={leafy}/>
      <circle cx={x-2} cy={i%2?88:93} r="4" fill={cloud ? "white" : "#FFF599"}/></g>)}
  </svg>;
});

export const Treasure = memo(function Treasure({ opened }: {opened: boolean}) {
  return <svg viewBox="0 0 48 48" aria-hidden="true">
    <ellipse cx="24" cy="40" rx="20" ry="5" fill="#5C354D" opacity=".2"/>
    <g stroke="#8D4226" strokeWidth="2.4" strokeLinejoin="round">
      <rect x="5" y="17" width="38" height="22" rx="5" fill="#D66430"/>
      <path d="M11 21V37M37 21V37" stroke="#FFC72E" strokeWidth="5"/>
      <g transform={opened ? "translate(0 -7)" : undefined}>
        <path d="M4 23V18Q4 9 13 9H35Q44 9 44 18V23Z" fill={opened?"#BB8E79":"#FFB629"}/>
        <path d="M10 17Q11 13 15 13H31" fill="none" stroke="#FFF6AC" strokeLinecap="round" strokeWidth="3"/>
      </g>
      {opened && <path d="M6 18H42L40 24H8Z" fill="#72352A"/>}
      <rect x="17" y="19" width="14" height="12" rx="4" fill="#FFE571"/>
    </g>
    <path d="M24 22L27 25L24 29L21 25Z" fill="#AD4927"/>
  </svg>;
});

// Align the ambient scenery with the four five-level stretches of the trail.
export const JourneyArt = memo(function JourneyArt({ chapter }: {chapter: ChapterDef}) {
  const id = chapter.id;
  const prefix = "scene" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [sky, horizon, high, low, leaf, dark] = scenes[id - 1];
  const night = id === 5;
  const clouds = id === 2;
  const forest = id === 3;
  const dessert = id === 4;
  const use = (name: string, x: number, y: number, scale = 1) => (
    <use href={"#" + prefix + name} transform={`translate(${x} ${y}) scale(${scale})`}/>
  );
  return <div className="map-scene" data-testid="map-scene" aria-hidden="true">
    <svg viewBox="0 0 360 1480" preserveAspectRatio="none">
      <defs>
        <linearGradient id={prefix + "sky"} x2="0" y2="1">
          <stop stopColor={sky}/><stop offset="1" stopColor={horizon}/>
        </linearGradient>
        <g id={prefix+"cloud"} fill="#FFF">
          <path d="M-49 3C-54-9-34-21-23-14C-13-43 20-37 25-17C47-19 61 5 42 9H-41Q-47 9-49 3" />
          <ellipse cx="15" cy="17" rx="20" ry="2.6" opacity=".65"/>
        </g>
        <g id={prefix+"tree"}>
          <ellipse cy="3" rx="22" ry="6" fill={dark} opacity=".4"/>
          <rect x="-4" y="-30" width="9" height="34" rx="4" fill="#99544A"/>
          {forest ? <>
            <path d="M0-88L-22-45H-15L-31-15Q-1-6 31-15L16-45H23Z" fill={dark}/>
            <path d="M0-88L-22-45H-15L-31-15Q-8-21 1-35Z" fill="#8AC958"/>
            <path d="M0-89L-18-53Q-2-48 15-57Z" fill="#AFE385"/>
          </> : dessert ? <>
            <circle cy="-44" r="26" fill="#F96F8E" stroke="white" strokeWidth="3"/>
            <path d="M0-44Q9-30 13-44C18-66-18-67-20-44Q-20-28 0-21" fill="none" stroke="#FFECC4" strokeWidth="6"/>
          </> : <>
            <ellipse cy="-43" rx="23" ry="31" fill="#329A6D"/>
            <ellipse cx="-4" cy="-48" rx="21" ry="28" fill="#6FC755"/>
            <ellipse cx="-9" cy="-58" rx="13" ry="15" fill="#B1E968"/>
            <circle cx="8" cy="-53" r="5" fill="#FF5866"/>
            <circle cx="-10" cy="-37" r="4.5" fill="#F84960"/>
          </>}
        </g>
        <g id={prefix+"berry"}>
          <path d="M-16 1C-23-18 22-19 16 0Q1 35-16 1" fill="#F34968" stroke="#D33C53" strokeWidth="2"/>
          <path d="M-16-16L-5-13L0-21L5-13L15-16L7-9L13-4L0-7L-9-2L-7-10Z" fill="#338B52"/>
          <path d="M-7 0v2M6-1v2M0 8v2" stroke="#FFF5C4" strokeWidth="3" strokeLinecap="round"/>
        </g>
        <g id={prefix+"flower"}>
          {[0,72,144,216,288].map(a=><ellipse key={a} transform={`rotate(${a})`} cy="-5" rx="3.5" ry="5" fill={dessert?"#FFF7BF":"#FFFEF9"}/>)}
          <circle r="4" fill="#FFB728"/>
        </g>
        <path id={prefix+"star"} d="M0-11L3-3L10 0L3 3L0 11L-3 3L-10 0L-3-3Z" fill={night ? "#FFE996" : "#FFF"}/>
        <g id={prefix+"fence"}>
          <rect x="-33" y="-8" width="66" height="7" rx="3" fill="#F1C484"/>
          {[-25,0,25].map(x=><path key={x} d={`M${x-4} 7v-22l4-4 4 4V7Z`} fill="#FFF6DB" stroke="#EDC590" strokeWidth="1.5"/>)}
        </g>
      </defs>
      <rect width="360" height="1480" fill={night ? sky : high}/>
      <rect width="360" height="211" fill={`url(#${prefix}sky)`}/>
      <circle cx="273" cy="55" r="34" fill={night?"#FFF5AC":"#FFF4AB"}/>
      {night && <circle cx="287" cy="43" r="32" fill="#41387D"/>}
      <g opacity={night ? .18 : .87}>
        {use("cloud",57,58,.75)}{use("cloud",320,83,.95)}{use("cloud",138,30,.36)}
      </g>
      <path d="M0 127Q51 85 119 116T263 118T380 86V212H0" fill={clouds?"#FFF":low}/>
      <path d="M0 149Q80 116 168 148T360 127V230H0Z" fill={high}/>
      {!night && !clouds && <>{use("tree",333,177,.9)}{use("tree",303,173,.57)}{use("tree",22,158,.76)}</>}
      {[0,1,2,3].map(i=>{
        const y = 161 + i*335;
        return <g key={i} transform={`translate(${i%2?360:0} ${y}) scale(${i%2?-1:1} 1)`}>
          <path d="M0 23Q72 -7 167 33T360 5V285Q269 351 166 290T0 315" fill={low} opacity=".58"/>
          <path d="M0 128Q70 89 170 148T360 130V265Q265 217 132 281T0 270" fill={leaf} opacity=".39"/>
          {night || clouds ? <>
            {[0,1,2,3,4,5,6,7,8].map(j=><g key={j} opacity={j%2?.65:.92}>
              {use("star", (j*79+147+i*53)%353, (j*47+7+i*36)%331, .35 + j%3*.32)}
            </g>)}
            <g opacity={night ? .18 : .93}>{use("cloud",154,128,.52)}{use("cloud",20,210,1.18)}{use("cloud",348,105,.78)}</g>
            {night ? <>
              <path d="M215 188L314 129L251 201L323 213" stroke="#CAB5FF" strokeWidth="1.5" fill="none" opacity=".48"/>
              <circle cx="304" cy="254" r="22" fill="#DB8AC8"/><ellipse cx="304" cy="254" rx="37" ry="10" stroke="#FFE676" strokeWidth="4" fill="none" transform="rotate(-26 304 254)"/>
            </> : <path d="M-16 286Q84 161 172 292" fill="none" stroke="#FA86A6" strokeWidth="9" strokeDasharray="6 5" opacity=".75"/>}
          </> : <>
            <path d="M-10 264Q43 296 123 271T240 269Q310 294 380 233" stroke={dessert?"#F6BD72":"#A7F2EE"} fill="none" strokeWidth="39"/>
            <path d="M-10 264Q43 296 123 271T240 269Q310 294 380 233" stroke={dessert?"#C37B46":"#58C7DD"} fill="none" strokeWidth="29"/>
            <path d="M3 264L17 269M82 282L96 279M255 273L265 275M312 267L326 261" stroke="white" opacity=".79" strokeWidth="3" strokeLinecap="round"/>
            {use("fence",105,181,.9)}{use("tree",325,202,1.1)}{use("tree",354,205,.67)}
            {use("tree",18,235,.86)}{use("tree",43,246,.59)}{use("tree",292,343,.88)}
            {!forest && !dessert && <>{use("berry",42,154,.78)}{use("berry",299,214,.85)}{use("berry",324,220,.58)}</>}
            {[0,1,2,3,4,5,6,7,8].map(j=><g key={j}>
              {use("flower", (j*79+137+i*25)%349, (j*59+12+i*33)%262,.46+j%3*.18)}
              <path d="M-4-4L0 0L2-7L4 1" transform={`translate(${(j*53+15)%337} ${(j*37+38)%256})`}
                fill="none" stroke={dark} opacity=".53" strokeWidth="2.8" strokeLinecap="round"/>
            </g>)}
          </>}
        </g>;
      })}
    </svg>
  </div>;
});
