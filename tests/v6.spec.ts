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

async function itemCounts(page: Page): Promise<{ hammer: string; wand: string }> {
  return {
    hammer: (await page.getByTestId("item-count-hammer").innerText()).trim(),
    wand: (await page.getByTestId("item-count-wand").innerText()).trim(),
  };
}

function saveShot(page: Page, name: string): Promise<Buffer> {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  return page.screenshot({ path: path.join(ARTIFACTS, name), fullPage: false });
}

test.describe("V6 P0 and P1 locks", () => {
  test("P0-1 tools are not consumed until actually used", async ({ page }) => {
    const errors = await boot(page, { width: 390, height: 844 });
    expect(await itemCounts(page)).toEqual({ hammer: "2", wand: "2" });

    await page.getByTestId("item-hammer").click();
    expect(await itemCounts(page)).toEqual({ hammer: "2", wand: "2" });

    await page.getByTestId("item-wand").click();
    expect(await itemCounts(page)).toEqual({ hammer: "2", wand: "2" });

    await page.getByTestId("item-wand").click();
    expect(await itemCounts(page)).toEqual({ hammer: "2", wand: "2" });

    await page.getByTestId("item-hammer").click();
    await page.reload();
    await page.getByTestId("board").waitFor();
    expect(await itemCounts(page)).toEqual({ hammer: "2", wand: "2" });

    await page.getByTestId("item-hammer").click();
    const before = await page.evaluate(() => (window as unknown as { __MC: { cellHasPiece: (c: number) => boolean } }).__MC.cellHasPiece(0));
    expect(before).toBeTruthy();
    await page.getByTestId("board").click({ position: { x: 28, y: 28 } });
    await page.waitForTimeout(200);
    expect(await itemCounts(page)).toEqual({ hammer: "1", wand: "2" });
    const score = Number(await page.getByTestId("score-value").innerText());
    expect(score).toBeGreaterThan(0);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("P0-2 aim hint stays off the board and bottom row is clickable", async ({ page }) => {
    const errors = await boot(page, { width: 390, height: 844 });
    await page.getByTestId("item-hammer").click();
    const banner = page.getByTestId("aim-banner");
    await expect(banner).toBeVisible();
    const board = await page.getByTestId("board").boundingBox();
    const hint = await banner.boundingBox();
    expect(board).toBeTruthy();
    expect(hint).toBeTruthy();
    expect(hint!.y).toBeGreaterThanOrEqual(board!.y + board!.height - 1);
    const pe = await banner.evaluate((el) => getComputedStyle(el).pointerEvents);
    expect(pe).toBe("none");

    const cellW = board!.width / 8;
    const cellH = board!.height / 8;
    const x = board!.x + cellW * 0.5;
    const y = board!.y + cellH * 7 + cellH * 0.78;
    await page.mouse.click(x, y);
    await page.waitForTimeout(250);
    expect(await itemCounts(page)).toEqual({ hammer: "1", wand: "2" });
    const score = Number(await page.getByTestId("score-value").innerText());
    expect(score).toBeGreaterThan(0);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("P0-3 four viewports stay fully playable in one screen", async ({ page }) => {
    const viewports = [
      { width: 390, height: 844 },
      { width: 360, height: 740 },
      { width: 375, height: 667 },
      { width: 1366, height: 768 },
    ];
    for (const vp of viewports) {
      const errors = await boot(page, vp);
      const metrics = await page.evaluate(() => ({
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
      }));
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight + 2);

      const ids = ["hud-stack", "board", "item-bar", "companion-dock", "game-nav"] as const;
      const boxes = [];
      for (const id of ids) {
        const box = await page.getByTestId(id).boundingBox();
        expect(box, id + " missing at " + vp.width + "x" + vp.height).toBeTruthy();
        expect(box!.y + box!.height).toBeLessThanOrEqual(metrics.innerHeight + 1);
        boxes.push({ id, box: box! });
      }
      const board = boxes.find((b) => b.id === "board")!.box;
      expect(board.height).toBeGreaterThan(160);
      expect(Math.abs(board.width - board.height)).toBeLessThan(3);

      const before = await page.getByTestId("board").evaluate((el) => el.getBoundingClientRect().top);
      await page.getByTestId("board").click({ position: { x: 20, y: 20 } });
      await page.waitForTimeout(200);
      const after = await page.getByTestId("board").evaluate((el) => el.getBoundingClientRect().top);
      expect(Math.abs(after - before)).toBeLessThan(1);

      if (vp.width === 375 || vp.width === 360) {
        await saveShot(page, "v6-" + vp.width + "x" + vp.height + "-onescreen.png");
      }
      expect(errors, errors.join("\n")).toEqual([]);
    }
  });

  test("P1 combo tiers, delayed daily toast, house and map polish", async ({ page }) => {
    const errors = await boot(page, { width: 390, height: 844 });

    await page.waitForTimeout(1600);
    await page.evaluate(() => (window as unknown as { __MC: { forceCombo: (n: number) => void } }).__MC.forceCombo(2));
    const fx2 = await page.evaluate(() => (window as unknown as { __MC: { getFx: () => { banners: string[]; floats: string[]; shake: number; celebrate: boolean } } }).__MC.getFx());
    expect(fx2.floats.some((t) => t.startsWith("+"))).toBeTruthy();
    expect(fx2.banners.join("")).not.toMatch(/太棒|超厉害|无敌|连击/);
    expect(fx2.shake).toBe(0);
    await expect(page.getByTestId("celebrate-layer")).toHaveCount(0);
    await expect(page.getByTestId("combo-badge")).toHaveCount(0);

    await page.evaluate(() => (window as unknown as { __MC: { forceCombo: (n: number) => void } }).__MC.forceCombo(5));
    await expect(page.getByTestId("combo-badge")).toBeVisible();
    const badge = await page.getByTestId("combo-badge").boundingBox();
    const board = await page.getByTestId("board").boundingBox();
    expect(badge!.y).toBeGreaterThanOrEqual(board!.y + board!.height - 1);

    await page.evaluate(() => (window as unknown as { __MC: { forceCombo: (n: number) => void } }).__MC.forceCombo(7));
    await expect(page.getByTestId("celebrate-layer")).toBeVisible();

    await page.evaluate(() => (window as unknown as { __MC: { seedDailyAnimals: (n: number) => void } }).__MC.seedDailyAnimals(27));
    await page.evaluate(() => (window as unknown as { __MC: { swapHint: () => void } }).__MC.swapHint());
    await expect(page.getByTestId("daily-toast")).toHaveCount(0);
    await page.waitForFunction(() => document.querySelector("[data-testid='board-wrap']")?.getAttribute("data-phase") === "idle", null, {
      timeout: 8000,
    });
    await expect(page.getByTestId("daily-toast")).toBeVisible({ timeout: 4000 });

    await page.getByTestId("open-house").click();
    await expect(page.getByTestId("pet-house-scene")).toBeVisible();
    const sceneText = await page.getByTestId("pet-house-scene").innerText();
    expect(sceneText).not.toMatch(/沙发|毯|窝/);
    await saveShot(page, "v6-pet-house.png");

    await page.getByRole("button", { name: "家具仓库" }).click();
    await page.getByTestId("buy-pawCushion").click();
    await expect(page.getByTestId("furn-pawCushion")).toBeVisible();
    const furn = page.getByTestId("furn-pawCushion");
    const beforePos = await furn.evaluate((el) => ({ left: (el as HTMLElement).style.left, top: (el as HTMLElement).style.top }));
    const box = await furn.boundingBox();
    await furn.hover();
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width / 2 + 48, box!.y + box!.height / 2 + 28, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(120);
    await furn.click({ force: true });
    await expect(page.getByTestId("furn-toolbar")).toBeVisible();
    await page.getByTestId("furn-rotate").click();
    const rot = await furn.getAttribute("data-rot");
    expect(Number(rot)).toBeGreaterThan(0);

    await page.reload();
    await page.getByTestId("board").waitFor();
    await page.getByTestId("open-house").click();
    const furn2 = page.getByTestId("furn-pawCushion");
    await expect(furn2).toBeVisible();
    expect(await furn2.getAttribute("data-rot")).toBe(rot);
    const afterPos = await furn2.evaluate((el) => ({ left: (el as HTMLElement).style.left, top: (el as HTMLElement).style.top }));
    expect(afterPos.left === beforePos.left && afterPos.top === beforePos.top).toBeFalsy();

    await furn2.click({ force: true });
    await page.getByTestId("furn-store").click();
    await expect(page.getByTestId("furn-pawCushion")).toHaveCount(0);
    await page.reload();
    await page.getByTestId("board").waitFor();
    await page.getByTestId("open-house").click();
    await expect(page.getByTestId("furn-pawCushion")).toHaveCount(0);

    await page.getByTestId("live-pet-0").click();
    await expect(page.getByTestId("social-hearts")).toBeVisible();
    await page.getByTestId("act-chase").click();
    await expect(page.getByTestId("live-pet-1")).toHaveAttribute("data-pose", /chase|walk|nuzzle|sleep|rest|roll|stretch|idle/);

    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("save-house-shot").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain(".png");
    const shotPath = path.join(ARTIFACTS, "v6-house-download.png");
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    await download.saveAs(shotPath);
    expect(fs.statSync(shotPath).size).toBeGreaterThan(1000);
    await expect(page.getByTestId("house-shot-preview")).toBeVisible();
    await page.getByLabel("关闭小屋").click();

    await page.getByTestId("open-map").click();
    await expect(page.getByTestId("map-scene")).toBeVisible();
    for (const id of [1, 2, 3, 4, 5]) {
      await page.getByTestId("chapter-tab-" + id).click();
      const scene = page.getByTestId("map-scene");
      const map = page.getByTestId("adventure-map");
      const sceneBox = await scene.boundingBox();
      const mapBox = await map.boundingBox();
      expect(sceneBox!.height).toBeGreaterThan(mapBox!.height * 0.9);
      const svgKids = await scene.locator("svg *").count();
      expect(svgKids).toBeGreaterThan(18);
    }
    await page.getByTestId("chapter-tab-1").click();
    await saveShot(page, "v6-adventure-map.png");
    await page.getByLabel("关闭地图").click();

    await page.evaluate(() => {
      const mc = (window as unknown as { __MC: { forceWinReady: () => void; skipBonus: () => void } }).__MC;
      mc.forceWinReady();
      mc.skipBonus();
    });
    await expect(page.getByTestId("win-modal")).toBeVisible({ timeout: 8000 });
    await page.getByRole("button", { name: "地图" }).click();
    await expect(page.getByTestId("map-runner")).toBeVisible({ timeout: 4000 });
    expect(errors, errors.join("\n")).toEqual([]);
  });
});
