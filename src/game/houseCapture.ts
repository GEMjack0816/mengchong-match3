function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image"));
    img.src = src;
  });
}

async function svgToImage(svg: SVGElement): Promise<HTMLImageElement | null> {
  try {
    const xml = new XMLSerializer().serializeToString(svg);
    return await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml));
  } catch {
    return null;
  }
}

async function drawNodeSvgs(
  ctx: CanvasRenderingContext2D,
  node: HTMLElement,
  rect: DOMRect,
  shadow: boolean,
): Promise<void> {
  const svgs = Array.from(node.querySelectorAll("svg"));
  for (const svg of svgs) {
    const box = svg.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    const img = await svgToImage(svg);
    if (!img) continue;
    const x = box.left - rect.left;
    const y = box.top - rect.top;
    if (shadow) {
      ctx.save();
      ctx.fillStyle = "rgba(80, 56, 40, 0.2)";
      ctx.beginPath();
      ctx.ellipse(x + box.width / 2, y + box.height - 3, box.width * 0.34, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.drawImage(img, x, y, box.width, box.height);
  }
}

// Capture the cast before awaiting any images. The pets keep moving in the room.
function portraitSprites(scene: HTMLElement) {
  return Array.from(scene.querySelectorAll<SVGSVGElement>(".live-pet svg"), (svg) => {
    const copy = svg.cloneNode(true) as SVGSVGElement;
    copy.style.removeProperty("transform");
    copy.style.width = copy.style.height = "192px";
    return { image: svgToImage(copy), stage: svg.dataset.stage };
  });
}

async function drawPortrait(ctx: CanvasRenderingContext2D, rect: DOMRect, pets: ReturnType<typeof portraitSprites>) {
  const rows = pets.length > 4 ? [pets.slice(0, Math.ceil(pets.length / 2)), pets.slice(Math.ceil(pets.length / 2))] : [pets];
  if (!pets.length) throw new Error("empty portrait");
  const size = Math.min(rect.height * 0.24, rect.width * 0.88 / rows[0].length);
  for (const [rowIndex, row] of rows.entries()) {
    const back = rowIndex === 0 && rows.length > 1;
    const gap = Math.min(size * 1.26, rect.width * 0.90 / row.length);
    for (const [index, pet] of row.entries()) {
      const img = await pet.image;
      if (!img) throw new Error("pet portrait");
      const offset = index - (row.length - 1) / 2;
      const cx = rect.width / 2 + gap * offset;
      const floor = rect.height * (back ? 0.704 : 0.945) - Math.abs(offset) * size * 0.045;
      const side = size * (back ? 0.94 : 1) * (pet.stage === "baby" ? 0.94 : 1);
      // Regular pet SVGs already include a shadow.
      if (!pet.stage) {
        ctx.fillStyle = "rgba(95, 55, 56, 0.16)";
        ctx.beginPath();
        ctx.ellipse(cx, floor - side * 0.10, side * 0.32, side * 0.075, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.drawImage(img, cx - side / 2, floor - side, side, side);
    }
  }
}

export async function captureHousePng(scene: HTMLElement): Promise<string> {
  const rect = scene.getBoundingClientRect();
  const pets = portraitSprites(scene);
  const scale = Math.max(2, 1080 / Math.max(1, rect.width));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(rect.width * scale));
  canvas.height = Math.max(1, Math.round(rect.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.scale(scale, scale);
  const illustration = scene.querySelector<SVGSVGElement>(".room-art");
  const background = illustration && await svgToImage(illustration);
  if (!background) throw new Error("room illustration");
  ctx.drawImage(background, 0, 0, rect.width, rect.height);

  const nodes = Array.from(scene.querySelectorAll<HTMLElement>(".furn-drag"));
  nodes.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  for (const node of nodes) {
    await drawNodeSvgs(ctx, node, rect, true);
  }

  await drawPortrait(ctx, rect, pets);
  return canvas.toDataURL("image/png");
}

export function downloadPng(dataUrl: string, name: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
