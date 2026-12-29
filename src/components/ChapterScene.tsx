import { memo, type CSSProperties } from "react";
import { LandmarkArt, scenes } from "./JourneyArt";
import type { ChapterDef } from "../game/types";
import { portraitUri } from "../game/portraits";

function Daisy({ x, y, size = 1, pink = false }: { x: number; y: number; size?: number; pink?: boolean }) {
  return <g transform={`translate(${x} ${y}) scale(${size}) rotate(${x % 60})`}>
    {[0,72,144,216,288].map(a => <ellipse key={a} cy="-7" rx="5.3" ry="8" fill={pink ? "#ffb4c9" : "#fffdf1"} transform={`rotate(${a})`}/>)}
    <circle r="5.2" fill="#ffbe45"/><circle cx="-1.4" cy="-2" r="1.7" fill="#fff0ad"/>
  </g>;
}

const friends = [[0,2], [1,4], [3,0], [2,1], [5,0]];

function Friend({ berry, pet }: { berry: boolean; pet: number }) {
  const fur = ["#ffbbd3","#ff9955","#da884b","#6de2a2","#ffda58","#b399ff"][pet];
  const line = ["#c87094","#d15a3b","#a5553e","#238a77","#d0872c","#684cac"][pet];
  return <g transform={berry ? "translate(54 52) rotate(-6 148 220)" : "translate(61 51) rotate(6 148 220)"}>
    <ellipse cx="149" cy="252" rx="116" ry="19" fill="#6ba571" opacity=".4" transform={berry ? "rotate(6 148 220)" : "rotate(-6 148 220)"}/>
    <ellipse cx="148" cy="190" rx="82" ry="67" fill={fur} stroke={line} strokeWidth="4"/>
    <ellipse cx="148" cy="205" rx="63" ry="49" fill="#fff2cf"/>
    <image href={portraitUri(pet, "open", 1, "none")} x="42" y="-32" width="212" height="212"/>
    {berry ? <g transform="translate(99 154) rotate(8 50 50)">
      <path d="M50 94C26 92 -3 55 0 34Q4 6 50 14Q96 6 100 34C103 55 74 92 50 94" fill="url(#berry)" stroke="#d94569" strokeWidth="4"/>
      <path d="M50 11Q23 -2 15 13L37 21L21 33Q33 38 49 26Q54 44 68 39L63 23L85 18Q74 5 59 10Q65 -2 57 -7Z" fill="#99dd76" stroke="#5ea25e" strokeWidth="3"/>
      {[[19,42],[43,46],[69,50],[35,64],[56,72],[79,35]].map(([x,y])=><ellipse key={x} cx={x} cy={y} rx="3" ry="5" fill="#ffe3a7"/>)}
    </g> : <g transform="translate(99 161)">
      <rect x="5" y="13" width="90" height="73" rx="27" stroke="#a75236" strokeWidth="4" fill="#e08944"/>
      <path d="M9 12H91V31Q87 42 79 33V43Q70 55 64 41V30Q42 40 33 28V48Q24 59 20 47V36Q5 36 9 12" fill="#ffcb41" stroke="#ca7524" strokeWidth="3"/>
      <rect x="2" y="4" width="96" height="15" rx="7" fill="#ffe991" stroke="#ad5726" strokeWidth="4"/>
      <path d="M50 57C33 40 26 61 50 74C74 61 67 40 50 57" fill="#fff0b9"/>
    </g>}
    {[-1,1].map(i=><g key={i} transform={`translate(148 0) scale(${i} 1)`}>
      <ellipse cx="73" cy="235" rx="28" ry="34" transform="rotate(24 73 235)" fill={fur} stroke={line} strokeWidth="4"/>
      <ellipse cx="71" cy="239" rx="13" ry="12" fill={berry ? "#ff8fa9" : "#ffa784"}/>
      <path d="M63 221h0M73 218h0M83 222h0" stroke="#ffe4d1" strokeWidth="7" strokeLinecap="round"/>
      <ellipse cx="54" cy="187" rx="26" ry="20" transform="rotate(-29 54 187)" fill={fur} stroke={line} strokeWidth="4"/>
      <path d="M34 190Q37 179 49 175" fill="none" stroke="#fff" opacity=".7" strokeWidth="5" strokeLinecap="round"/>
    </g>)}
  </g>;
}

function Hillside({ left, pet }: { left: boolean; pet: number }) {
  return <svg viewBox="0 0 400 380" className={left ? "field-friend left" : "field-friend right"} overflow="visible">
    <g transform={left ? "" : "translate(400) scale(-1 1)"}>
      <path stroke="#ecb199" strokeWidth="22" d="M-60 146L421 185M-60 193L421 232"/>
      <path stroke="#fff2d3" strokeWidth="17" d="M-60 143L421 182M-60 190L421 229"/>
      {[-25,40,105,170,235,300,365,430].map(x=><g key={x} transform={`translate(${x} ${100 + x*.08}) rotate(5)`}>
        <path d="M-16 148V8L0 -9L16 8V148" fill="#fff6dd" stroke="#ebb397" strokeWidth="3" strokeLinejoin="round"/>
        <circle cy="45" r="4" fill="#e4b296"/>
      </g>)}
      <path d="M-80 185Q32 109 121 221T292 223Q355 150 415 199L414 290H-80" fill="var(--leaf)"/>
      <path d="M-76 265Q223 192 430 275V355H-76Z" fill="var(--high)"/>
    </g>
    <Friend berry={left} pet={pet}/>
    <g transform={left ? "" : "translate(400) scale(-1 1)"}>
      <path d="M-80 227Q-38 176 12 241Q56 216 60 273Q96 262 110 309Q164 301 168 348Q216 297 276 327Q302 280 328 294Q373 234 450 298V440H-80Z" fill="var(--leaf)"/>
      <path d="M-80 285Q-10 206 54 290Q84 275 127 336Q164 319 204 367Q270 313 306 345Q367 275 450 314V560H-80Z" fill="var(--low)"/>
      {[[12,237,1.4],[61,274,.65],[89,306,1],[134,341,1.55],[198,374,.8],[276,339,.9],[331,308,1.5],[375,279,.7],[44,356,1.8],[242,395,1.3],[382,375,1.9]].map(([x,y,s],i) =>
        <Daisy key={x} x={x} y={y} size={s} pink={i%3===0}/>)}
      {[[10,292],[86,347],[296,370],[363,334],[218,356],[358,218],[18,177]].map(([x,y])=><path key={x} transform={`translate(${x} ${y})`} d="M0 0Q-10 -27 -25 -24Q-24 -5 0 0Q-4 -36 11 -38Q20 -23 0 0Q16 -23 30 -17Q23 -2 0 0" fill="var(--shade)"/>)}
    </g>
    <path d="M215 13C201 -15 180 5 208 28C241 21 240 1 215 13" transform={left ? "translate(108 50) rotate(13 210 15)" : "translate(-130 32) rotate(-20 210 15)"} fill="#ff83a1" stroke="#fff" strokeWidth="4"/>
  </svg>;
}

function Windmill() {
  return <svg className="mill" viewBox="0 0 260 240">
    <path d="M65 225L97 87H153L184 225" fill="#fff8d8" stroke="#ea986c" strokeWidth="4"/>
    <path d="M64 94Q125 -37 186 94Z" fill="#ff9891" stroke="#d26a66" strokeWidth="5"/>
    <path d="M67 201H185M72 184H180" stroke="#eeae75" strokeWidth="9"/>
    <path d="M110 226V197A15 15 0 0 1 140 197V226" fill="#bc7475"/>
    <circle cx="125" cy="141" r="12" fill="#83ced8" stroke="#eca168" strokeWidth="4"/>
    <g className="windmill">
      {[20,110,200,290].map(a=><g key={a} transform={`rotate(${a} 125 98)`}>
        <path d="M125 98V7H151L141 69H125" stroke="#bb7772" strokeWidth="4" fill="#fff5cb" strokeLinejoin="round"/>
        <path d="M125 24H146M125 40H145M125 56H142" stroke="#ebaa78" strokeWidth="3"/>
      </g>)}
      <circle cx="125" cy="98" r="14" fill="#ffcb57" stroke="#c77458" strokeWidth="4"/>
    </g>
    <path d="M0 238Q19 170 58 205Q94 196 99 225Q164 228 178 208Q213 171 222 204Q243 193 260 238" fill="#8dd399"/>
  </svg>;
}

// Fixed scenery lives outside the board canvas so a swap never redraws the field.
export const ChapterScene = memo(function ChapterScene({ chapter }: { chapter: ChapterDef }) {
  const i = chapter.id - 1;
  const [sky, horizon, high, low, leaf, dark] = scenes[i];
  const paint = { "--sky": sky, "--light": horizon, "--high": high, "--low": low, "--leaf": leaf, "--shade": dark } as CSSProperties;
  return <div className="meadow" data-testid="chapter-scene" style={paint} aria-hidden>
    <svg className="skyline" viewBox="0 0 1440 850" preserveAspectRatio="none">
      <defs>
        <linearGradient id="berry" x2="0" y2="1"><stop stopColor="#ff99a2"/><stop offset="1" stopColor="#f93565"/></linearGradient>
        <g id="farm-cloud">
          <path d="M0 80Q0 54 28 53C30 4 92 1 101 43Q122 28 140 56Q171 52 173 80Z" fill="#fffaf0"/>
          <path d="M12 81Q86 73 170 81" fill="none" stroke="#ffd6df" strokeWidth="6" strokeLinecap="round"/>
        </g>
      </defs>
      <use href="#farm-cloud" x="58" y="168"/><use href="#farm-cloud" x="1075" y="155"/>
      <use href="#farm-cloud" x="272" y="68"/><use href="#farm-cloud" x="1275" y="41"/>
      <path d="M-40 420Q120 275 285 345T756 337T1129 364T1510 320V850H-40" fill="var(--light)" opacity=".74"/>
      <path d="M-40 400Q126 372 285 418T756 390T1129 385T1510 395V850H-40" fill="var(--light)"/>
      <path d="M-40 438Q237 339 449 458T988 448T1490 400V850H-40" fill="var(--high)"/>
      <path d="M-40 510Q302 394 613 556T1510 432V850H-40" fill="var(--low)"/>
      <path d="M-40 560Q174 630 547 550T1510 574V850H-40" fill="var(--high)"/>
      <path d="M-40 730Q692 637 1490 767V850H-40" fill="var(--leaf)"/>
      {Array.from({length: 32}, (_,k) => <path key={k} className="glint" transform={`translate(${(k*179+29*(k%5)+35)%1440} ${(k*53+71*(k%7)+17)%350}) scale(${.44+(k%5)/7})`} d="M0 -12Q1 -1 10 0Q1 2 0 12Q-2 2 -10 0Q-2 -1 0 -12" fill="#fffde4"/>)}
    </svg>
    {i === 0 ? <>
      <Windmill/>
      <svg className="rainbow" viewBox="0 0 300 173">
      {["#ff97aa","#ffbc8a","#ffe190","#9bdfbc","#a7c8f7","#ccb1f8"].map((c,i)=>
        <path key={c} d={`M${15+i*13} 150a${135-i*13} ${135-i*13} 0 0 1 ${270-i*26} 0`} stroke={c} strokeWidth="14" fill="none"/>)}
      <use href="#farm-cloud" transform="translate(-48 95) scale(.78)"/>
      <use href="#farm-cloud" transform="translate(222 117) scale(.62)"/>
    </svg>
    </> : <>
      <div className="distant-site left"><LandmarkArt index={i * 4 + (i === 4 ? 2 : 0)}/></div>
      <div className="distant-site right"><LandmarkArt index={i * 4 + 3}/></div>
    </>}
    {[false,true].map(right=><svg key={Number(right)} viewBox="0 0 450 150" className={right ? "bunting right" : "bunting left"}>
      <path d="M-15 7Q159 194 461 -20" fill="none" stroke="#e09387" strokeWidth="5"/>
      {[.09,.21,.34,.46,.58,.7,.82,.93].map((t,i)=><g key={i} transform={`translate(${-15+348*t+128*t*t} ${7+374*t-401*t*t}) rotate(${Math.atan2(374-802*t,348+256*t)*180/Math.PI})`}>
        <path d="M-20 0H20L0 39Z" fill={["#ff91a9","#ffca58","#84d9be","#bd9ff8"][i%4]} stroke="#fffbea" strokeWidth="4" strokeLinejoin="round"/>
        <path d="M-11 7H11" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="3 2"/>
      </g>)}
    </svg>)}
    <Hillside left pet={friends[i][0]}/><Hillside left={false} pet={friends[i][1]}/>
  </div>;
});
