import { expect, test, type Page } from "@playwright/test";

const SAVE_KEY = "mengchong-match3:save:v3";

async function boot(page: Page, viewport: { width: number; height: number }) {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.setViewportSize(viewport);
  await page.goto("/");
  await page.getByTestId("board").waitFor();
  return errors;
}

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

test.describe("V5 bug locks and gameplay", () => {
  test("bug1 board top stays put after first click", async ({ page }) => {
    const errors = await boot(page, { width: 390, height: 844 });
    const board = page.getByTestId("board");
    const before = await board.evaluate((el) => el.getBoundingClientRect().top);
    await board.click({ position: { x: 24, y: 24 } });
    await page.waitForTimeout(250);
    const after = await board.evaluate((el) => el.getBoundingClientRect().top);
    expect(Math.abs(after - before)).toBeLessThan(1);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("bug2 companion stage never overlaps the board", async ({ page }) => {
    for (const vp of [
      { width: 1280, height: 800 },
      { width: 390, height: 844 },
      { width: 375, height: 667 },
    ]) {
      await boot(page, vp);
      const board = await page.getByTestId("board").boundingBox();
      const companion = await page.getByTestId("companion-dock").boundingBox();
      expect(board).toBeTruthy();
      expect(companion).toBeTruthy();
      expect(boxesOverlap(board!, companion!)).toBeFalsy();
      expect(companion!.y).toBeGreaterThanOrEqual(board!.y + board!.height - 1);
      const cell00 = { x: board!.x, y: board!.y, width: board!.width / 8, height: board!.height / 8 };
      expect(boxesOverlap(cell00, companion!)).toBeFalsy();
    }
  });

  test("bug3 daily moon hat stays worn after reload", async ({ page }) => {
    const errors = await boot(page, { width: 390, height: 844 });
    await page.evaluate(() => {
      (window as unknown as { __MC: { completeDaily: () => void } }).__MC.completeDaily();
    });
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
    await expect(page.locator("[data-accessory='moonHat']").first()).toBeVisible();
    await page.getByTestId("open-house").click();
    await expect(page.getByTestId("pet-house").locator("[data-accessory='moonHat']").first()).toBeVisible();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("bug4 cleared goals stay complete after reload", async ({ page }) => {
    const errors = await boot(page, { width: 390, height: 844 });
    await page.evaluate(() => {
      const mc = (window as unknown as { __MC: { forceWinReady: () => void; skipBonus: () => void } }).__MC;
      mc.forceWinReady();
      mc.skipBonus();
    });
    await expect(page.getByTestId("win-modal")).toBeVisible({ timeout: 8000 });
    await expect(page.getByTestId("win-rewards")).toBeVisible();
    await page.reload();
    await page.getByTestId("board").waitFor();
    await expect(page.getByTestId("goal-0")).toContainText("12/12");
    await expect(page.getByTestId("goal-0")).not.toContainText("0/12");
    const save = await page.evaluate(() => (window as unknown as { __MC: { getSave: () => { maxUnlocked: number; levels: Record<string, { stars: number }> } } }).__MC.getSave());
    expect(save.maxUnlocked).toBeGreaterThanOrEqual(2);
    expect(save.levels["1"]?.stars ?? 0).toBeGreaterThanOrEqual(1);
    await page.getByTestId("open-map").click();
    await expect(page.getByTestId("level-2")).toBeEnabled();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("bug5 restart asks for confirmation after a move", async ({ page }) => {
    const errors = await boot(page, { width: 390, height: 844 });
    await page.evaluate(() => {
      (window as unknown as { __MC: { swapHint: () => void } }).__MC.swapHint();
    });
    await expect(page.getByTestId("board-wrap")).toHaveAttribute("data-phase", "idle", { timeout: 10000 });
    await expect(page.getByTestId("score-value")).not.toHaveText("0");
    const score = await page.getByTestId("score-value").innerText();
    await page.getByTestId("restart-btn").click();
    await expect(page.getByTestId("restart-confirm")).toBeVisible();
    await expect(page.getByTestId("score-value")).toHaveText(score);
    await page.getByTestId("restart-cancel").click();
    await expect(page.getByTestId("restart-confirm")).toHaveCount(0);
    await expect(page.getByTestId("score-value")).toHaveText(score);
    await page.getByTestId("restart-btn").click();
    await page.getByTestId("restart-ok").click();
    await expect(page.getByTestId("score-value")).toHaveText("0");
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("v5 features: items, house, daily, map", async ({ page }) => {
    const errors = await boot(page, { width: 1280, height: 800 });
    await expect(page.getByTestId("chapter-scene")).toBeVisible();
    await expect(page.getByTestId("board-frame")).toBeVisible();
    await expect(page.getByTestId("item-hammer")).toBeVisible();
    await expect(page.getByTestId("item-shuffle")).toBeVisible();
    await expect(page.getByTestId("item-wand")).toBeVisible();
    await expect(page.getByTestId("item-gift")).toBeVisible();
    await expect(page.getByTestId("companion-skill")).toBeVisible();
    if (await page.getByTestId("tutorial-tip").count()) {
      await page.getByRole("button", { name: "知道啦" }).click();
    }

    await page.getByTestId("item-shuffle").click();
    await page.waitForTimeout(800);
    await page.getByTestId("item-gift").click();
    await page.waitForTimeout(200);
    await page.getByTestId("item-hammer").click();
    await expect(page.getByTestId("aim-banner")).toBeVisible();
    await page.getByTestId("board").click({ position: { x: 40, y: 40 } });
    await page.waitForTimeout(900);
    await page.getByTestId("item-wand").click();
    await expect(page.getByTestId("aim-banner")).toBeVisible();
    await page.getByTestId("board").click({ position: { x: 80, y: 80 } });
    await page.waitForTimeout(300);
    await page.evaluate(() => (window as unknown as { __MC: { fillSkill: () => void } }).__MC.fillSkill());
    await page.getByTestId("companion-skill").click({ force: true });
    await page.waitForTimeout(800);

    await page.getByTestId("open-house").scrollIntoViewIfNeeded();
    await page.getByTestId("open-house").click();
    await expect(page.getByTestId("pet-house-scene")).toBeVisible();
    await expect(page.getByTestId("live-pet-0")).toBeVisible();
    await page.getByTestId("period-chip").click({ force: true });
    await expect(page.getByTestId("pet-house-scene")).toHaveAttribute("data-period", /dawn|day|dusk|night/);
    await page.getByTestId("room-window").click({ force: true });
    await page.getByTestId("room-sofa").click({ force: true });
    await page.getByTestId("room-bed").click({ force: true });
    await page.getByTestId("act-pet").click({ force: true });
    await page.getByLabel("关闭小屋").click({ force: true });

    await page.evaluate(() => (window as unknown as { __MC: { completeDaily: () => void } }).__MC.completeDaily());
    await expect(page.getByTestId("daily-badge")).toBeVisible();
    await page.getByTestId("open-daily").click();
    await page.getByTestId("claim-all-daily").click();
    await expect(page.getByTestId("wear-daily-outfit")).toBeVisible();
    await page.getByLabel("关闭每日任务").click();

    await page.evaluate(() => (window as unknown as { __MC: { grantChestLevel: (n: number) => void } }).__MC.grantChestLevel(5));
    await page.getByTestId("open-map").click();
    await expect(page.getByTestId("adventure-map")).toBeVisible();
    await expect(page.getByTestId("chest-5")).toBeEnabled();
    await page.getByTestId("chest-5").click({ force: true });
    await expect(page.getByTestId("level-20")).toContainText("主题挑战");
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("legacy v3 save keeps stars outfits furniture", async ({ page }) => {
    await page.addInitScript((key) => {
      const legacy = {
        version: 4,
        maxUnlocked: 6,
        currentLevel: 3,
        currentMode: "level",
        levels: { "1": { bestScore: 2200, stars: 3, cleared: true }, "2": { bestScore: 1800, stars: 2, cleared: true } },
        relaxBest: 900,
        muted: false,
        soundHintSeen: true,
        tutorialSeen: { "1": true },
        boards: { level: null, relax: null },
        petHouse: {
          fish: 11,
          coins: 77,
          pets: [
            {
              xp: 50,
              level: 2,
              unlockedAccessories: ["none", "bow", "scarf"],
              worn: "bow",
              unlockedExpressions: ["happy", "wink"],
              expression: "happy",
            },
            { xp: 0, level: 1, unlockedAccessories: ["none"], worn: "none", unlockedExpressions: ["happy"], expression: "happy" },
            { xp: 0, level: 1, unlockedAccessories: ["none"], worn: "none", unlockedExpressions: ["happy"], expression: "happy" },
            { xp: 0, level: 1, unlockedAccessories: ["none"], worn: "none", unlockedExpressions: ["happy"], expression: "happy" },
            { xp: 0, level: 1, unlockedAccessories: ["none"], worn: "none", unlockedExpressions: ["happy"], expression: "happy" },
            { xp: 0, level: 1, unlockedAccessories: ["none"], worn: "none", unlockedExpressions: ["happy"], expression: "happy" },
          ],
          ownedFurniture: ["pawCushion"],
          placedFurniture: ["pawCushion"],
          furniturePos: { pawCushion: { x: 20, y: 30 } },
          rarePets: [],
          shards: { sakuraFold: 1, starUnicorn: 0, honeyPudding: 0, auroraFox: 0 },
          eggs: [],
          relaxMilestone: 0,
          companionPet: 0,
          roomTheme: "mint",
          dailyOutfits: ["sakuraClip"],
        },
        pendingClear: null,
        daily: {
          date: "2099-01-01",
          quests: [],
          outfitId: "moonHat",
          outfitClaimed: false,
        },
      };
      localStorage.setItem(key, JSON.stringify(legacy));
    }, SAVE_KEY);
    await boot(page, { width: 390, height: 844 });
    const save = await page.evaluate(() => (window as unknown as { __MC: { getSave: () => Record<string, unknown> } }).__MC.getSave());
    const house = save.petHouse as { fish: number; coins: number; ownedFurniture: string[]; pets: { worn: string }[]; dailyOutfits: string[]; roomTheme: string };
    expect(save.maxUnlocked).toBe(6);
    expect((save.levels as Record<string, { stars: number }>)["1"].stars).toBe(3);
    expect(house.fish).toBe(11);
    expect(house.coins).toBe(77);
    expect(house.ownedFurniture).toContain("pawCushion");
    expect(house.pets[0].worn).toBe("bow");
    expect(house.dailyOutfits).toContain("sakuraClip");
    expect(house.roomTheme).toBe("mint");
  });
});
