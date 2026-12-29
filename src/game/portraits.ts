import { growthStage, type AccessoryId, type RarePetId } from "./types";

// Each portrait fits a 100-unit square. Use the same self-contained artwork
// in the board renderer, the room, the map, and the exported group photo.
export type Expression = "open" | "laugh" | "blink" | "wink";

// Warm top light, local colour, reflected bottom light and a darker contact edge.
// Keep the silhouettes distinct even in a monochrome or very small board.
const coats = [
  ["#fff9fa", "#ffb4d3", "#ff6da2", "#cc427a"],
  ["#ffe6ad", "#ff9a51", "#ff713d", "#c34c28"],
  ["#ffce8e", "#ca7644", "#995032", "#733132"],
  ["#dcff9e", "#6fe898", "#25bf95", "#168767"],
  ["#ffffb5", "#ffdf3f", "#ffb118", "#e4881a"],
  ["#eedaff", "#ba9bff", "#9072fa", "#6244ba"],
];
const mirror = (part: string) => part + '<g transform="translate(100 0) scale(-1 1)">' + part + "</g>";

// One continuous outline per animal avoids dark seams where the ears meet the head.
const faces = [
  "M15 40C3 13 14 -1 25 4Q35 8 41 26Q50 24 59 26C66 0 82 -4 88 10Q93 20 85 40C92 47 97 58 96 69C94 89 73 94 50 94S6 89 4 69Q3 54 15 40Z",
  "M9 44Q5 15 13 9Q17 5 39 22Q50 20 61 22Q82 5 87 9Q95 14 91 44C113 92 66 94 50 94S-13 92 9 44Z",
  "M12 43C-11 18 22 -6 37 19Q50 16 63 19C78 -6 111 18 88 43C105 87 75 94 50 94S-5 87 12 43Z",
  "M11 43C3 13 34 2 45 24H55C66 2 97 13 89 43C112 88 75 94 50 94S-12 88 11 43Z",
  "M39 20C31 13 31 6 44 10Q47 -2 56 12C70 4 69 13 61 20C83 24 95 45 95 62C95 84 75 94 50 94S5 84 5 62Q5 29 39 20Z",
  "M10 47Q2 29 5 10Q7 2 15 7L38 25Q50 22 62 25L85 7Q93 2 95 10Q98 29 90 47L97 43Q99 55 93 63L98 61Q90 86 50 95Q10 86 2 61L7 63Q1 55 3 43Z",
];
function markings(t: number) {
  switch (t) {
    case 0: return mirror(`<path d="M22 35C3 1 28 4 32 29Z" fill="#f477a2"/>
        <path d="M22 33Q15 16 21 15Q25 15 28 31" fill="#ff9ab8"/>`) +
      '<path d="M10 67C14 39 32 53 41 46Q50 40 59 46C68 53 86 39 90 67C95 96 5 96 10 67" fill="url(#milk)"/>';
    case 1: return mirror(`<path d="M16 36L15 20Q15 14 20 17L32 26Z" fill="#e86653"/>
        <path d="M17 33L18 21L27 27Z" fill="#ffa28b"/>
        <path d="M31 25L38 38Q42 42 41 37L39 21Z" fill="#d95622"/>
        <path d="M1 50L19 55L2 59M1 62L15 65L2 71" fill="#d95622"/>`) +
      `<path d="M45 20Q50 52 55 20" fill="#d95622"/>
       <path d="M4 64Q29 67 40 51Q50 36 60 51Q71 67 96 64Q87 94 50 91Q13 94 4 64" fill="url(#milk)"/>`;
    case 2: return mirror(`<circle cx="21" cy="25" r="11" fill="#ffca87"/>
       <circle cx="21" cy="26" r="8.5" fill="#99462f"/>
       <path d="M23 41Q27 37 32 39" stroke="#ffe5a8" stroke-width="4" fill="none"/>`) +
      '<ellipse cx="50" cy="68" rx="21" ry="18" fill="url(#milk)"/>';
    case 3: return `<path d="M9 73Q21 62 50 69Q79 62 91 73Q80 94 50 92Q20 94 9 73" fill="#e5ffba"/>
      ${mirror('<circle cx="29" cy="34" r="15" fill="#feffec"/><ellipse cx="45" cy="49" rx="1.9" ry="2.4" fill="#268160"/>')}`;
    case 4: return `<path d="M37 22Q48 17 63 22L58 29Q46 25 37 28Z" fill="#fff9a7"/>
      <path d="M12 71Q25 61 50 65Q75 61 88 71Q81 90 50 90Q19 90 12 71" fill="#fff895" opacity=".7"/>`;
    default: return mirror(`<path d="M17 44L11 15Q10 11 16 16L35 30Z" fill="#724cba"/>
       <path d="M18 42L16 26L23 32L26 27L31 36Z" fill="#ffd7fb"/>`) +
      `<path d="M2 55Q23 50 39 59Q50 67 61 59Q77 50 98 55L92 66L96 66Q89 85 50 94Q11 85 4 66H8Z" fill="url(#milk)"/>
       <path d="M36 31L45 35L50 26L55 35L64 31L50 46Z" fill="#fff4ff"/>`;
  }
}

const eyePositions = [[30,58],[29,54],[28,54],[29,35],[29,53],[28,55]];
function eyes(t: number, expression: Expression) {
  const [x, y] = eyePositions[t];
  return [x, 100 - x].map((cx, i) => {
    const start = `<g transform="translate(${cx} ${y})">`;
    if (expression === "blink" || expression === "laugh" || expression === "wink" && i === 1)
      return start + `<path d="M-7 1Q0 ${expression === "blink" ? 8 : -11} 7 1" fill="none" stroke="#472235" stroke-width="4.6"/></g>`;
    return start + `<ellipse rx="8.6" ry="10.2" fill="#fff" opacity=".72" cy="1"/>
      <ellipse rx="8.3" ry="9.6" fill="url(#eye)" stroke="#482037" stroke-width="1.6"/>
      <ellipse cy="-1.7" rx="7.5" ry="6.6" fill="#32192c"/>
      <circle cx="-2.8" cy="-4.2" r="3.45" fill="#fff"/>
      <circle cx="3.4" cy="3.6" r="1.8" fill="#fff4cb"/></g>`;
  }).join("");
}

function mouth(t: number, happy: boolean) {
  if (t === 4) return `<ellipse cx="50" cy="68" rx="13" ry="${happy ? 11 : 7}" fill="#ef6422" stroke="#cd5021" stroke-width="2.2"/>
    <path d="M35 65Q35 61 44 59Q50 55 56 59Q65 61 65 65Q50 70 35 65" fill="#ff9434" stroke="#e56421" stroke-width="2.5"/>
    <path d="M42 62L48 60" stroke="#ffdf81" stroke-width="3"/>`;
  const nose = t === 3 ? "" : `<path d="M44 60Q43 56 50 56Q57 56 56 60Q50 68 44 60" fill="${t < 2 ? "#b64260" : "#452337"}"/>
    <ellipse cx="48" cy="58.4" rx="2.4" ry="1.1" fill="#fff" opacity=".76"/>`;
  if (happy || t === 3) return nose + `<path d="M37 63Q50 67 63 63C60 82 40 82 37 63" fill="#793048"/>
    <path d="M42 72Q50 66 58 72Q50 80 42 72" fill="#ff91a2"/>`;
  if (t === 2) return nose + '<path d="M50 62V67Q53 73 58 68M50 67Q47 73 42 68" stroke="#572635" stroke-width="3.2" fill="none"/>';
  return nose + '<path d="M40 67Q44 73 50 66Q56 73 60 67" stroke="#693142" stroke-width="3.5" fill="none"/>';
}

function flourishes(t: number) {
  if (t === 0) return `<g transform="translate(74 31) rotate(15)">
    ${[0,72,144,216,288].map(a=>`<ellipse cy="-6.2" rx="4.4" ry="6" fill="#fff9ee" transform="rotate(${a})"/>`).join("")}
    <circle r="4.6" fill="#ffbd2b"/></g>`;
  if (t === 3) return '<path d="M50 26Q49 13 37 12Q37 24 50 26Q65 25 65 8Q50 8 50 26" fill="#79ce56" stroke="#319956" stroke-width="2.3"/>';
  if (t === 1) return mirror('<path d="M15 64L3 61M15 69L5 73" stroke="#973d21" stroke-width="2.8"/>');
  return "";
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
  const kind = faces[t] ? t : 0;
  const head = rare === "sakuraFold" ? "M5 61C5 8 95 8 95 61C95 106 5 106 5 61Z" : faces[kind];
  const cheeks = kind === 3 ? 54 : kind === 0 ? 71 : 67;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192" stroke-linejoin="round" stroke-linecap="round">
    <defs>
      <radialGradient id="fur" cx=".38" cy=".24" r=".77">
        <stop stop-color="${light}"/><stop offset=".56" stop-color="${base}"/><stop offset=".9" stop-color="${shade}"/><stop offset="1" stop-color="${base}"/>
      </radialGradient>
      <linearGradient id="edge" x2="0" y2="1"><stop stop-color="${light}"/><stop offset=".65" stop-color="${line}"/><stop offset="1" stop-color="${line}"/></linearGradient>
      <linearGradient id="rim" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".55" stop-color="#fff8cd" stop-opacity=".08"/><stop offset="1" stop-color="#fff5c3" stop-opacity=".56"/></linearGradient>
      <linearGradient id="milk" x2="0" y2="1"><stop stop-color="#fffefa"/><stop offset=".62" stop-color="#fff8eb"/><stop offset="1" stop-color="${light}"/></linearGradient>
      <linearGradient id="eye" x2="0" y2="1"><stop stop-color="#452330"/><stop offset=".63" stop-color="#622b3e"/><stop offset="1" stop-color="#ffad57"/></linearGradient>
      <radialGradient id="blush"><stop stop-color="#ff547b"/><stop offset="1" stop-color="#ff6c8a" stop-opacity="0"/></radialGradient>
      <clipPath id="face"><path d="${head}"/></clipPath>
    </defs>
    <ellipse cx="50" cy="91" rx="35" ry="7.5" fill="#48243b" opacity=".24"/>
    <path d="${head}" transform="translate(0 2.3)" stroke="${line}" stroke-width="2" fill="${line}"/>
    <path d="${head}" stroke="url(#edge)" stroke-width="2.8" fill="url(#fur)"/>
    <g clip-path="url(#face)">
      ${rare === "sakuraFold" ? "" : markings(kind)}
      <path d="${head}" stroke="url(#rim)" stroke-width="6" fill="none"/>
      <path d="M17 46Q21 39 26 37" fill="none" opacity=".38" stroke="white" stroke-width="3"/>
      ${mirror(`<g transform="translate(18 ${cheeks})"><ellipse rx="14" ry="9" fill="url(#blush)"/>
        <ellipse rx="8" ry="4.8" fill="#ff7892" opacity=".7"/><ellipse cx="-3" cy="-1.4" rx="2.6" ry="1.4" fill="#fff1e1"/></g>`)}
    </g>
    ${eyes(kind, state)}
    ${mouth(kind, state === "laugh" || state === "wink")}
    ${!rare && accessory === "none" ? flourishes(kind) : kind === 1 ? flourishes(1) : ""}
    ${state === "wink" || state === "laugh" ? mirror(`<g transform="translate(27 84) rotate(19)"><ellipse rx="11" ry="10" stroke="${line}" stroke-width="2.2" fill="url(#fur)"/><ellipse cy="1" rx="5" ry="4" fill="#ff9a95"/><path d="M-4 -4h0M0 -6h0M4 -4h0" stroke="#fff" stroke-width="2.8"/></g>`) : ""}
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
