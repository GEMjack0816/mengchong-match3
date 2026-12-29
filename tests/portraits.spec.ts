import { expect, test } from "@playwright/test";
import { portraitUri, type Expression } from "../src/game/portraits";

test.use({ hasTouch: true, isMobile: true, reducedMotion: "reduce" });

test("all six faces have distinct silhouettes and readable expressions at tile size", async ({ page }) => {
  const states: Expression[] = ["open", "wink", "blink", "laugh"];
  const art = Array.from({ length: 6 }, (_, t) => states.map(state => portraitUri(t, state, 1, "none")));
  const results = await page.evaluate(async groups => {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    const shapes = new Set<string>();
    const counts = [];
    for (const group of groups) {
      const faces = new Set<string>();
      for (const uri of group) {
        const img = new Image();
        img.src = uri;
        await img.decode();
        ctx.clearRect(0, 0, 32, 32);
        ctx.drawImage(img, 0, 0, 32, 32);
        if (faces.size === 0) {
          const pixels = ctx.getImageData(0, 0, 32, 32).data;
          const mask = pixels.filter((_, i) => i % 4 === 3).map(a => a >= 128 ? 1 : 0);
          if (mask.reduce((a, b) => a + b, 0) > 400) shapes.add(mask.join(""));
        }
        faces.add(c.toDataURL());
      }
      counts.push(faces.size);
    }
    return { silhouettes: shapes.size, counts };
  }, art);
  expect(results).toEqual({ silhouettes: 6, counts: [4, 4, 4, 4, 4, 4] });
});

test("scenery leaves the board and all controls tappable from compact phone to desktop", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "知道啦" }).tap();
  for (const [width, height] of [[320, 568], [390, 844], [568, 320], [844, 390], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator("[data-layout]")).toHaveAttribute("data-layout", height < 521 ? "landscape" : "portrait");
    await expect.poll(() => page.evaluate(() => {
      const elements = document.querySelectorAll("canvas, .top-row button, .seg button, .item-btn, .mini-btn, .nav-btn, .companion-stage button");
      return Array.from(elements).filter(el => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2);
        return !el.contains(hit) || r.bottom > innerHeight + 1 || r.right > innerWidth + 1;
      }).map(el => el.className);
    })).toEqual([]);
    const board = await page.getByTestId("board").boundingBox();
    expect(board!.width).toBeGreaterThanOrEqual(Math.min(220, width * .68));
  }
});
