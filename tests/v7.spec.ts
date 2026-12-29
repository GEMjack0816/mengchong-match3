import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const ARTIFACTS = path.resolve("test-results", "artifacts");

async function boot(page: Page, viewport: { width: number; height: number }) {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.setViewportSize(viewport);
  await page.goto("/");
  await page.getByTestId("board").waitFor();
  if (await page.getByTestId("tutorial-tip").count()) {
    await page.getByRole("button", { name: "知道啦" }).click();
  }
  return errors;
}

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function saveShot(page: Page, name: string): Promise<Buffer> {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  return page.screenshot({ path: path.join(ARTIFACTS, name), fullPage: false });
}

async function samplePng(page: Page, dataUrl: string) {
  return page.evaluate(async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("ctx");
    ctx.drawImage(img, 0, 0);
    const pix = (x: number, y: number) => Array.from(ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data);
    const wall = pix(canvas.width * 0.38, canvas.height * 0.12);
    const win = pix(canvas.width * 0.8, canvas.height * 0.18);
    const floor: number[][] = [];
    for (let i = 0; i < 16; i++) floor.push(pix(canvas.width * (0.18 + i * 0.04), canvas.height * 0.84));
    return { wall, win, floor, width: canvas.width, height: canvas.height };
  }, dataUrl);
}

async function assertLandscapeBoard(page: Page) {
  await expect(page.locator("[data-layout='landscape']")).toBeVisible();
  const metrics = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight + 2);
  const board = await page.getByTestId("board").boundingBox();
  expect(board).toBeTruthy();
  expect(board!.width).toBeGreaterThanOrEqual(300);
  expect(board!.height).toBeGreaterThanOrEqual(300);
  expect(board!.width / 8).toBeGreaterThanOrEqual(36);
  expect(board!.height / 8).toBeGreaterThanOrEqual(36);
  const ids = ["hud-stack", "companion-dock", "companion-skill", "item-bar", "item-hammer", "item-shuffle", "item-wand", "item-gift", "game-nav"] as const;
  for (const id of ids) {
    const box = await page.getByTestId(id).boundingBox();
    expect(box, id).toBeTruthy();
    expect(box!.y + box!.height).toBeLessThanOrEqual(metrics.innerHeight + 2);
    expect(box!.x + box!.width).toBeLessThanOrEqual(metrics.innerWidth + 2);
    expect(boxesOverlap(board!, box!)).toBeFalsy();
  }
}

test.describe("V7 P0 and P1 locks", () => {
  test("P0-1 landscape dual column stays playable", async ({ page }) => {
    const errors = await boot(page, { width: 844, height: 390 });
    await assertLandscapeBoard(page);
    await saveShot(page, "v7-844x390-landscape.png");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    await expect(page.locator("[data-layout='portrait']")).toBeVisible();
    const portrait = await page.getByTestId("board").boundingBox();
    expect(portrait!.height).toBeGreaterThan(160);

    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(250);
    await assertLandscapeBoard(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    await expect(page.locator("[data-layout='portrait']")).toBeVisible();
    const back = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }));
    expect(back.scrollHeight).toBeLessThanOrEqual(back.innerHeight + 2);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("P0-2 illustrated photo restores mint night wood floor and grounded cat tree", async ({ page }) => {
    const errors = await boot(page, { width: 390, height: 844 });
    await page.getByTestId("open-house").click();
    if (await page.getByTestId("room-mode").isVisible()) await page.getByTestId("room-mode").click();
    await expect(page.getByTestId("room-art")).toBeVisible();
    await expect(page.getByTestId("pet-house-scene")).toBeVisible();
    await page.getByTestId("theme-mint").click();
    for (let i = 0; i < 4; i++) {
      const period = await page.getByTestId("pet-house-scene").getAttribute("data-period");
      if (period === "night") break;
      await page.getByTestId("period-chip").click();
    }
    await expect(page.getByTestId("pet-house-scene")).toHaveAttribute("data-period", "night");
    await expect(page.getByTestId("pet-house-scene")).toHaveAttribute("data-theme", "mint");

    await page.getByRole("button", { name: "家具仓库" }).click();
    await page.getByTestId("buy-pawCushion").click();
    const tree = page.getByTestId("furn-pawCushion");
    await expect(tree).toBeVisible();
    const treeBox = await tree.boundingBox();
    const plantBox = await page.getByTestId("corner-plant").boundingBox();
    const sceneBox = await page.getByTestId("pet-house-scene").boundingBox();
    expect(treeBox).toBeTruthy();
    expect(plantBox).toBeTruthy();
    expect(sceneBox).toBeTruthy();
    const treeCenterY = ((treeBox!.y + treeBox!.height / 2 - sceneBox!.y) / sceneBox!.height) * 100;
    expect(treeCenterY).toBeGreaterThanOrEqual(60);
    expect(treeCenterY).toBeLessThanOrEqual(88);
    expect(boxesOverlap(treeBox!, plantBox!)).toBeFalsy();

    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("save-house-shot").click();
    const download = await downloadPromise;
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    const mintPath = path.join(ARTIFACTS, "v7-mint-night-house.png");
    await download.saveAs(mintPath);
    const mintUrl = await page.getByTestId("house-shot-preview").getAttribute("src");
    expect(mintUrl).toBeTruthy();
    const mint = await samplePng(page, mintUrl!);
    expect(mint.wall[1]).toBeGreaterThan(mint.wall[0] + 8);
    expect(mint.wall[1]).toBeGreaterThan(mint.wall[2] - 6);
    expect(mint.wall[1]).toBeGreaterThan(140);
    expect(mint.win[0] + mint.win[1] + mint.win[2]).toBeLessThan(280);
    const floorLuma = mint.floor.map((p) => p[0] + p[1] + p[2]);
    expect(Math.max(...floorLuma) - Math.min(...floorLuma)).toBeGreaterThan(12);

    await page.getByTestId("theme-starry").click();
    const starDownload = page.waitForEvent("download");
    await page.getByTestId("save-house-shot").click();
    await starDownload;
    const starUrl = await page.getByTestId("house-shot-preview").getAttribute("src");
    const star = await samplePng(page, starUrl!);
    expect(star.wall[2]).toBeGreaterThan(star.wall[0] + 10);
    expect(star.wall[2]).toBeGreaterThan(star.wall[1]);
    expect(star.wall[0] + star.wall[1] + star.wall[2]).toBeLessThan(420);
    fs.writeFileSync(path.join(ARTIFACTS, "v7-starry-house.png"), Buffer.from(starUrl!.split(",")[1], "base64"));
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("P1-1 level 5 score goal, preview stars, ice and hints", async ({ page }) => {
    const errors = await boot(page, { width: 390, height: 844 });
    await page.evaluate(() => (window as unknown as { __MC: { startLevel: (n: number) => void } }).__MC.startLevel(5));
    await page.waitForTimeout(200);
    if (await page.getByTestId("tutorial-tip").count()) {
      await page.getByRole("button", { name: "知道啦" }).click();
    }
    await expect(page.getByTestId("pass-score")).toContainText("分数目标");
    await expect(page.getByTestId("pass-score")).not.toContainText("通关");
    await expect(page.getByTestId("star-marks")).toHaveAttribute("data-preview", "1");

    const ice = await page.evaluate(() => (window as unknown as { __MC: { getIceCells: () => { r: number; c: number; hp: number }[] } }).__MC.getIceCells());
    expect(ice.length).toBeGreaterThan(0);
    const iceLook = await page.evaluate((cell) => {
      const canvas = document.querySelector("[data-testid='board']") as HTMLCanvasElement;
      const ctx = canvas.getContext("2d");
      if (!ctx) return { b: 0, g: 0, r: 0 };
      const x = Math.floor(((cell.c + 0.5) * canvas.width) / 8);
      const y = Math.floor(((cell.r + 0.5) * canvas.height) / 8);
      const p = ctx.getImageData(x, y, 1, 1).data;
      return { r: p[0], g: p[1], b: p[2] };
    }, ice[0]);
    expect(iceLook.b).toBeGreaterThan(iceLook.r + 12);
    expect(iceLook.b).toBeGreaterThan(140);

    const hud = await page.evaluate(() => (window as unknown as { __MC: { getHud: () => { star3: number } } }).__MC.getHud());
    await page.evaluate((score) => (window as unknown as { __MC: { boostScore: (n: number) => void } }).__MC.boostScore(score), hud.star3);
    await expect(page.getByTestId("star-marks")).toHaveAttribute("data-preview", "1");
    const previewOpacity = await page.locator("[data-testid='star-marks'] .preview").first().evaluate((el) => getComputedStyle(el).opacity);
    expect(Number(previewOpacity)).toBeLessThan(0.6);

    await page.evaluate(() => (window as unknown as { __MC: { setMoves: (n: number) => void } }).__MC.setMoves(5));
    await expect(page.locator("[data-urgent='1']").first()).toBeVisible();

    await page.evaluate(() => (window as unknown as { __MC: { setMoves: (n: number) => void } }).__MC.setMoves(3));
    await page.waitForTimeout(80);
    const hint = await page.evaluate(() => (window as unknown as { __MC: { getHint: () => [number, number] | null } }).__MC.getHint());
    expect(hint).toBeTruthy();
    await saveShot(page, "v7-level5-ice-skill-stars.png");
    const board = (await page.getByTestId("board").boundingBox())!;
    for (const cell of hint!) {
      await page.mouse.click(board.x + ((cell % 8) + 0.5) * board.width / 8, board.y + (Math.floor(cell / 8) + 0.5) * board.height / 8);
    }
    await expect.poll(() => page.evaluate(() => (window as unknown as { __MC: { getHud: () => { moves: number } } }).__MC.getHud().moves)).toBe(2);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("P1-2 only one pet skill button and four items", async ({ page }) => {
    const errors = await boot(page, { width: 390, height: 844 });
    await expect(page.getByTestId("companion-skill")).toHaveCount(1);
    await expect(page.getByTestId("item-skill")).toHaveCount(0);
    await expect(page.getByTestId("skill-ring")).toHaveCount(1);
    await expect(page.getByTestId("item-bar").locator("button")).toHaveCount(4);
    await expect(page.getByTestId("item-hammer")).toBeVisible();
    await expect(page.getByTestId("item-shuffle")).toBeVisible();
    await expect(page.getByTestId("item-wand")).toBeVisible();
    await expect(page.getByTestId("item-gift")).toBeVisible();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("regression one-screen, first click, items, daily outfit", async ({ page }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 375, height: 667 },
      { width: 360, height: 740 },
      { width: 1366, height: 768 },
    ]) {
      const errors = await boot(page, vp);
      const metrics = await page.evaluate(() => ({
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
      }));
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight + 2);
      const board = page.getByTestId("board");
      const before = await board.evaluate((el) => el.getBoundingClientRect().top);
      await board.click({ position: { x: 20, y: 20 } });
      await page.waitForTimeout(200);
      const after = await board.evaluate((el) => el.getBoundingClientRect().top);
      expect(Math.abs(after - before)).toBeLessThan(1);
      expect(errors, errors.join("\n")).toEqual([]);
    }

    await boot(page, { width: 390, height: 844 });
    await page.getByTestId("item-hammer").click();
    expect((await page.getByTestId("item-count-hammer").innerText()).trim()).toBe("2");
    await page.getByTestId("item-wand").click();
    expect((await page.getByTestId("item-count-wand").innerText()).trim()).toBe("2");

    await page.evaluate(() => (window as unknown as { __MC: { completeDaily: () => void } }).__MC.completeDaily());
    await page.getByTestId("open-daily").click();
    await page.getByTestId("claim-daily-outfit").click();
    await page.getByTestId("wear-daily-outfit").click();
    await page.reload();
    await page.getByTestId("board").waitFor();
    const worn = await page.evaluate(() => {
      const save = (window as unknown as { __MC: { getSave: () => { petHouse: { pets: { worn: string }[]; dailyOutfits: string[] } } } }).__MC.getSave();
      return { worn: save.petHouse.pets[0].worn, outfits: save.petHouse.dailyOutfits };
    });
    expect(worn.outfits).toContain("moonHat");
    expect(worn.worn).toBe("moonHat");
  });
});
