import { CELL, LOGICAL, N } from "./types";
import { drawPaw, ellipse, rr } from "./draw";

const gums = [
  ["#FFE1F0", "#FF94BE", "#F75992", "#BB376D"],
  ["#FFF1BC", "#FFC56C", "#FF8544", "#BC4A28"],
  ["#FAD9AB", "#CB9061", "#A35D42", "#753B32"],
  ["#DBFFA6", "#92EE8A", "#37BC83", "#25856A"],
  ["#FFFDC7", "#FFEE6F", "#FFBF24", "#D37F22"],
  ["#F5E5FF", "#D1ACFF", "#9B79FC", "#6C49BF"],
  ["#FFF9F6", "#FFD5F0", "#92BCFF", "#794EC6"],
];
const trays = [
  ["#70516e", "#a87b97", "#805c7d"],
  ["#754A56", "#BA7866", "#9B5C56"],
  ["#2C6269", "#488D86", "#396975"],
  ["#794463", "#AA667F", "#8A4769"],
  ["#292056", "#584C8B", "#3F3774"],
];

type Pen = CanvasRenderingContext2D;
function stamp(side: number, scale: number, paint: (ctx: Pen) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side * scale;
  const g = canvas.getContext("2d")!;
  g.scale(scale, scale);
  paint(g);
  return canvas;
}

const tiles: HTMLCanvasElement[] = [];
function buildTile(index: number) {
  const [light, mid, shade, edge] = gums[index];
  return stamp(CELL, 3, ctx => {
    ctx.translate(CELL / 2, CELL / 2);
    function layer(x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) {
      rr(ctx, x, y, w, h, r);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    layer(-22, -18, 45, 43, 14, "rgba(65,25,57,.32)");
    layer(-22, -22.8, 44, 45.5, 13, edge);
    layer(-21.2, -22, 42.4, 43, 12.5, shade);
    const enamel = ctx.createLinearGradient(-6, -22, 5, 19);
    enamel.addColorStop(0, light);
    enamel.addColorStop(.33, mid);
    enamel.addColorStop(.81, shade);
    enamel.addColorStop(1, mid);
    layer(-21, -22, 42, 41, 12.2, enamel);
    rr(ctx, -20, -21, 40, 39, 11.5);
    const lip = ctx.createLinearGradient(0, -21, 0, 18);
    lip.addColorStop(0, "rgba(255,255,255,.95)");
    lip.addColorStop(.6, "rgba(255,255,255,.14)");
    lip.addColorStop(1, "rgba(255,255,229,.58)");
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = lip;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ellipse(ctx, -14.8, -16.8, 3.5, 1.9, -.68);
    ctx.fill();
    ellipse(ctx, -17.8, -12, 1.1, 1.2);
    ctx.fill();
    ellipse(ctx, 15, 13.8, 2.8, .95, -.65);
    ctx.fill();
  });
}

export function drawTile(ctx: Pen, index: number) {
  const tile = tiles[index] ??= buildTile(index);
  ctx.drawImage(tile, -CELL / 2, -CELL / 2, CELL, CELL);
}

// Share one cached tray across both game canvases. Only chapter changes
// invalidate the textured background, not a hint, blink or falling piece.
let tray: { chapter: number; art: HTMLCanvasElement } | undefined;
export function drawTray(ctx: Pen, chapter: number) {
  if (!tray || tray.chapter !== chapter) {
    const colors = trays[chapter - 1];
    const art = stamp(LOGICAL, 2, pen => {
      rr(pen, 0, 0, LOGICAL, LOGICAL, 20);
      pen.clip();
      const well = pen.createLinearGradient(0, 0, 0, LOGICAL);
      well.addColorStop(0, colors[0]);
      well.addColorStop(.4, colors[1]);
      well.addColorStop(1, colors[2]);
      pen.fillStyle = well;
      pen.fillRect(0, 0, LOGICAL, LOGICAL);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const left = CELL * x, top = CELL * y;
        rr(pen, left + 2, top + 3, CELL - 4, CELL - 3, 18);
        pen.fillStyle = "#FFF7D32b";
        pen.fill();
        rr(pen, left + 2, top + 1, CELL - 4, CELL - 3, 18);
        pen.fillStyle = colors[(x + y) % 2 ? 2 : 0];
        pen.fill();
        const pocket = pen.createLinearGradient(left, top, left + 4, top + CELL);
        pocket.addColorStop(0, "rgba(48,16,49,.36)");
        pocket.addColorStop(.36, "rgba(62,20,55,.08)");
        pocket.addColorStop(.9, "rgba(255,205,223,.075)");
        pocket.addColorStop(1, "rgba(255,219,231,.2)");
        pen.fillStyle = pocket;
        pen.fill();
        drawPaw(pen, left + CELL / 2, top + CELL / 2, 17, "rgba(255,224,229,.13)");
      }
    });
    tray = { chapter, art };
  }
  ctx.drawImage(tray.art, 0, 0, LOGICAL, LOGICAL);
}
