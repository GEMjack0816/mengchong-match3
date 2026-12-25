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

export async function captureHousePng(scene: HTMLElement): Promise<string> {
  const rect = scene.getBoundingClientRect();
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(rect.width * scale));
  canvas.height = Math.max(1, Math.round(rect.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffe8f0";
  ctx.fillRect(0, 0, rect.width, rect.height);
  ctx.fillStyle = "rgba(255,143,177,0.16)";
  for (let x = 0; x < rect.width; x += 22) ctx.fillRect(x, 0, 10, rect.height * 0.62);
  ctx.fillStyle = "#e2bc96";
  ctx.fillRect(0, rect.height * 0.58, rect.width, rect.height * 0.42);
  const light = ctx.createLinearGradient(0, 0, rect.width, rect.height);
  light.addColorStop(0.36, "rgba(255,236,180,0)");
  light.addColorStop(0.5, "rgba(255,236,180,0.28)");
  light.addColorStop(0.64, "rgba(255,236,180,0)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, rect.width, rect.height);

  const svgs = Array.from(scene.querySelectorAll("svg"));
  for (const svg of svgs) {
    const box = svg.getBoundingClientRect();
    const img = await svgToImage(svg);
    if (!img) continue;
    ctx.drawImage(img, box.left - rect.left, box.top - rect.top, box.width, box.height);
  }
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
