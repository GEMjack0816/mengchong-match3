import { growthStage, type AccessoryId, type RarePetId } from "./types";

// Each portrait fits a 100-unit square. Use the same self-contained artwork
// in the board renderer, the room, the map, and the exported group photo.
export type Expression = "open" | "laugh" | "blink";

const coats = [
  ["#FFFDFC", "#FFF7F8", "#FFCBDE", "#C34976"],
  ["#FFF2C7", "#FFBF63", "#F17B37", "#BB4E28"],
  ["#FFDA98", "#C87D46", "#92402E", "#773A2E"],
  ["#D8FE86", "#86DB60", "#35A46A", "#247556"],
  ["#FFFFAC", "#FFDF43", "#FF9D20", "#C3731D"],
  ["#EED8FF", "#BD9AFF", "#8863E4", "#6845B4"],
];
const mirror = (part: string) => part + '<g transform="translate(100 0) scale(-1 1)">' + part + "</g>";

function features(t: number) {
  switch (t) {
    case 0: return mirror(`<path d="M24 43C10 13 24 -9 37 11Q43 20 42 36" fill="url(#fur)"/>
      <path d="M30 36C20 4 33 3 36 27L36 34Z" fill="#FF86A9" stroke="none"/>`);
    case 1: return mirror(`<path d="M11 49Q6 13 15 10Q21 8 43 29" fill="url(#fur)"/>
      <path d="M17 37L17 21Q20 18 31 30Z" fill="#EA7060" stroke="none"/>`);
    case 2: return mirror(`<circle cx="23" cy="26" r="17" fill="url(#fur)"/>
      <circle cx="23" cy="26" r="10" fill="#773E30" stroke="#FFD9A4" stroke-width="2.8"/>`);
    case 3: return mirror(`<circle cx="27" cy="33" r="21" fill="url(#fur)"/>`);
    case 4: return `<path d="M46 32Q24 6 44 13Q38 -2 51 7L57 17Q72 4 68 17L59 31" fill="#FFC12E"/>`;
    default: return mirror(`<path d="M16 49Q3 27 8 6Q19 4 44 31" fill="url(#fur)"/>
      <path d="M20 40Q12 26 15 16L33 32Z" stroke="none" fill="#8051BF"/>
      <path d="M20 39L17 25L25 31L25 26L31 35Z" stroke="none" fill="#FFDDF9"/>`);
  }
}

function markings(t: number) {
  switch (t) {
    case 0: return `<path d="M38 36Q46 24 53 33Q48 30 48 39Q44 34 38 36" fill="#FFBDCE"/>
      <ellipse cx="50" cy="70" rx="20" ry="13" fill="#FFF"/>`;
    case 1: return `<path d="M16 63Q35 64 41 51Q50 31 59 51Q65 64 84 63Q78 87 50 87Q22 87 16 63" fill="#FFF9E9"/>
      <path d="M35 27L40 40M50 23V34M65 27L60 40" stroke="#CE612E" stroke-width="6"/>
      ${mirror('<path d="M9 55L19 58M10 68L19 66" stroke="#B95427" stroke-width="4"/>')}`;
    case 2: return `<ellipse cx="50" cy="67" rx="21" ry="17" fill="#FFE5BC"/>
      ${mirror('<path d="M25 40Q30 36 35 38" fill="none" stroke="#83412E" stroke-width="3.4"/>')}`;
    case 3: return `<path d="M12 65Q46 52 88 65Q78 87 50 87Q21 87 12 65" fill="#F2FFD0"/>
      ${mirror('<circle cx="27" cy="33" r="15.5" fill="white"/><circle cx="45" cy="51" r="2" fill="#468653"/>')}`;
    case 4: return '<path d="M33 33Q45 24 59 29" fill="none" stroke="#FFFBC0" stroke-width="5"/>';
    default: return `<path d="M7 53Q31 43 50 65Q69 43 93 53Q88 82 50 88Q12 82 7 53" fill="#FFF6FF"/>
      <path d="M50 25L58 36L50 45L42 36Z" fill="#FAEBFF"/>
      ${mirror('<path d="M22 42L32 38" fill="none" stroke="#7151B5" stroke-width="3.6"/>')}`;
  }
}

function eyes(t: number, expression: Expression) {
  const frog = t === 3;
  const x = frog ? 27 : 32;
  const y = frog ? 33 : t === 5 ? 55 : 53;
  return [x, 100 - x].map(cx => {
    const start = `<g transform="translate(${cx} ${y})">`;
    if (expression !== "open") return start +
      `<path d="M-7 1Q0 ${expression === "blink" ? 7 : -12} 7 1" fill="none" stroke="#412638" stroke-width="4.6"/></g>`;
    return start + `<ellipse rx="${frog ? 9.5 : 7.5}" ry="9.7" fill="url(#eye)" stroke="#4C2837" stroke-width="1.8"/>
      <circle cx="-2.3" cy="-4.1" r="3.1" fill="#FFF"/>
      <circle cx="3.1" cy="3.3" r="1.5" fill="#FFF9D0"/></g>`;
  }).join("");
}

function mouth(t: number, happy: boolean) {
  if (t === 4) return `<path d="M36 66Q40 56 50 58Q60 56 64 66Q63 73 50 75Q37 73 36 66" fill="#FF812F" stroke="#CA5127" stroke-width="2.6"/>
    <path d="M38 66Q50 69 62 66" fill="none" stroke="#C45025" stroke-width="2"/>
    <path d="M44 62L49 61" stroke="#FFDB72" stroke-width="3"/>`;
  const nose = t === 3 ? "" : `<path d="M43 61Q42 56 50 57Q58 56 57 61Q50 71 43 61" fill="${t < 2 ? "#DC5776" : "#402435"}"/>
    <ellipse cx="48" cy="59.5" rx="2.8" ry="1.2" fill="#fff" opacity=".72"/>`;
  if (happy) return nose + `<path d="M40 66Q50 68 60 66C57 83 43 83 40 66" fill="#873549"/>
    <path d="M44 74Q50 69 56 74Q50 82 44 74" fill="#FC89A2"/>`;
  return nose + (t === 3 ? '<path d="M31 61Q50 78 69 61" stroke="#315933" stroke-width="4" fill="none"/>' :
    '<path d="M40 68Q45 74 50 66Q55 74 60 68" stroke="#693142" stroke-width="3.4" fill="none"/>');
}

// Accessories use the same anchor points in the house and on the board.
const outfits: Record<AccessoryId, string> = {
  none: "",
  scarf: '<path d="M22 81Q52 91 78 81L76 91Q50 99 24 91Z" fill="#FF5885" stroke="#BF366F" stroke-width="2"/>',
  bow: mirror('<path d="M50 23Q22 2 29 32Q34 36 50 25" fill="#FD4887" stroke="#CB275E" stroke-width="2"/>') + '<circle cx="50" cy="23" r="6" fill="#FFE174"/>',
  crown: '<path d="M31 9L41 19L50 4L59 19L69 9L64 28H36Z" stroke="#D48717" stroke-width="2.6" fill="#FFDA4D"/><circle cx="50" cy="21" r="4" fill="#FF6080"/>',
  sunglasses: '<path d="M16 45H84" stroke="#231C42" stroke-width="5"/>' + mirror('<rect x="17" y="44" width="30" height="18" rx="8" fill="#342D57"/><path d="M23 57L31 48" stroke="white" stroke-width="3"/>'),
  strawberry: '<path d="M68 16C43 14 53 40 66 41C82 38 88 14 68 16" fill="#FE285B" stroke="#AF2F4D" stroke-width="2"/><path d="M57 13L65 15L67 6L71 14L80 11L72 21H61Z" fill="#45B785"/><path d="M61 25H62M68 32H69M74 25H75" stroke="#FFEDAD" stroke-width="3"/>',
  moonHat: '<path d="M25 29Q47 -14 72 23L73 31Z" fill="#6148AC"/><path d="M56 11A7 7 0 1 0 64 20Q53 23 56 11" fill="#FFE473"/>',
  sakuraClip: '<g transform="translate(70 25)" fill="#FF6DAB" stroke="#FFF1FC" stroke-width="2">' +
    [0,72,144,216,288].map(a => `<ellipse rx="6" ry="8" cy="-7" transform="rotate(${a})"/>`).join("") +
    '<circle r="5" fill="#FFCE42"/></g>',
  rainbowBow: '<path d="M50 84Q19 63 29 95Q45 92 50 84" fill="#FC559D"/><path d="M50 84Q81 63 71 95Q55 92 50 84" fill="#46C6FF"/><circle cx="50" cy="84" r="7" fill="#FFDA5E"/>',
};

const rareCoats = {
  sakuraFold: ["#FFFDF7", "#FFD3E3", "#FF9DBA", "#AD466B"],
  starUnicorn: ["#FFFFFC", "#E3DFFF", "#9D8BF8", "#6742AA"],
  honeyPudding: ["#FFFCC7", "#FFCD4D", "#ED932F", "#B76729"],
  auroraFox: ["#F6FFFD", "#B2FBFF", "#77A5FF", "#3957A0"],
};

function rareDetails(id: RarePetId) {
  switch (id) {
    case "sakuraFold": return mirror('<path d="M13 37Q7 7 32 20L38 23Q26 25 20 38Z" fill="#FFA1BF" stroke="#AE486D" stroke-width="2.5"/>') + outfits.sakuraClip;
    case "starUnicorn": return '<path d="M42 28L50 2L58 28Q50 33 42 28" fill="#FFE66B" stroke="#B66036" stroke-width="2.5"/><path d="M49 13L53 11M46 22L55 18" stroke="#FFF" stroke-width="3"/>' +
      mirror('<path d="M15 21L18 28L25 30L18 33L15 40L12 33L5 30L12 28Z" fill="#FFCF45" stroke="white" stroke-width="2"/>');
    case "honeyPudding": return '<path d="M24 32C26 8 74 8 76 32Q74 42 68 37V33Q56 40 44 33V41Q39 47 35 41V34Q26 39 24 32" fill="#E9811A" stroke="#BE5926" stroke-width="2.4"/><path d="M34 24L44 21" stroke="#FFF3B4" stroke-width="4"/><circle cx="54" cy="13" r="8" fill="#F73D58" stroke="#BA3944" stroke-width="2"/><path d="M54 6Q68 -3 70 8Q60 14 54 6" fill="#44AC7C"/>';
    case "auroraFox": return '<path d="M36 27L50 39L66 27L50 48Z" fill="#8380F7"/><path d="M50 18L58 31L50 40L42 31Z" fill="#25DFC2" stroke="white" stroke-width="2"/>' +
      mirror('<path d="M15 74L20 78L15 84L10 78Z" fill="#6C69EF" stroke="#FFF" stroke-width="2"/>');
  }
}

const sources = new Map<string, string>();
export function portraitUri(t: number, state: Expression, level: number, accessory: AccessoryId, rare?: RarePetId) {
  const stage = growthStage(level);
  const key = [t, state, stage, accessory, rare].join("/");
  const prior = sources.get(key);
  if (prior) return prior;
  const [light, base, shade, line] = rare ? rareCoats[rare] : coats[t] ?? coats[0];
  const head = t === 5 ? "M12 49Q14 21 50 21Q86 21 88 49L97 44L93 62L97 60Q91 78 50 90Q9 78 3 60L7 62L3 44Z" :
    t === 3 ? "M8 51Q10 29 50 28Q90 29 92 51Q102 91 50 90Q-2 91 8 51Z" :
    "M50 21C80 21 91 40 92 57C97 79 76 90 50 90C24 90 3 79 8 57C9 40 20 21 50 21";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192" stroke-linejoin="round" stroke-linecap="round">
    <defs>
      <radialGradient id="fur" cx=".4" cy=".2" r=".85"><stop stop-color="${light}"/><stop offset=".58" stop-color="${base}"/><stop offset="1" stop-color="${shade}"/></radialGradient>
      <linearGradient id="eye" x2="0" y2="1"><stop stop-color="#261A33"/><stop offset=".68" stop-color="#47253B"/><stop offset="1" stop-color="#AA6448"/></linearGradient>
    </defs>
    <ellipse cx="50" cy="91" rx="36" ry="7" fill="#452039" opacity=".22"/>
    <g stroke="${line}" stroke-width="3.4">
      ${rare === "sakuraFold" ? "" : features(t)}
      <path d="${head}" fill="url(#fur)" ${t === 3 ? 'stroke="none"' : ""}/>
      ${t === 3 ? '<path d="M9 46C-2 77 21 90 50 90C79 90 102 77 91 46M44 29Q50 27 56 29" fill="none"/>' : ""}
    </g>
    ${rare === "sakuraFold" ? markings(0) : markings(t)}
    ${mirror('<ellipse cx="20" cy="65" rx="8.7" ry="5.2" fill="#FF6790" opacity=".72"/><ellipse cx="18" cy="63.4" rx="2.8" ry="1.35" fill="#FFDFEB"/>')}
    ${eyes(t, state)}
    ${mouth(t, state === "laugh")}
    ${t === 1 ? mirror('<path d="M16 62L4 59M16 68L6 72" stroke="#84391E" stroke-width="2.5"/>') : ""}
    ${mirror(`<ellipse cx="28" cy="85" rx="10" ry="8" stroke="${line}" stroke-width="2.5" fill="url(#fur)"/>`)}
    ${stage === "adult" ? '<path d="M14 8L17 16L25 19L17 22L14 30L11 22L3 19L11 16Z" fill="#FFE752" stroke="#FFF" stroke-width="2"/>' : ""}
    ${rare ? rareDetails(rare) : outfits[accessory] ?? ""}
  </svg>`;
  const uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  sources.set(key, uri);
  return uri;
}

// Rasterize a given expression once instead of drawing the curves 64 times per frame.
const cache = new Map<string, HTMLCanvasElement>();
export function portraitTile(t: number, state: Expression, level: number, accessory: AccessoryId): HTMLCanvasElement {
  const uri = portraitUri(t, state, level, accessory);
  let tile = cache.get(uri);
  if (!tile) {
    const img = new Image();
    const canvas = document.createElement("canvas");
    canvas.width = 0;
    img.onload = () => {
      canvas.width = canvas.height = 144;
      canvas.getContext("2d")?.drawImage(img, 0, 0, 144, 144);
    };
    img.src = uri;
    if (cache.size >= 48) cache.delete(cache.keys().next().value!);
    cache.set(uri, canvas);
    tile = canvas;
  }
  if (!tile.width && state !== "open") return portraitTile(t, "open", level, accessory);
  return tile;
}
