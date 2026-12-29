import { expect, test, type Page } from "@playwright/test";
import { Game } from "../src/game/engine";
import { Sfx } from "../src/game/audio";
import { N, SKILL_MAX, type SaveData } from "../src/game/types";

const silent = new Sfx();
silent.muted = true;

test("a first ice hint breaks ice, including after reload", () => {
  const game = new Game({ onHud() {} });
  for (let run = 0; run < 60; run++) {
    game.reset("level", 5);
    expect(game.hasMatch()).toBe(false);
    const opening = game.currentHint();
    expect(opening).toBeTruthy();
    game.restore(game.snapshot(), silent);
    expect(game.currentHint()).toEqual(opening);
    const before = game.iceCells().length;
    game.trySwap(opening![0], opening![1], silent);
    game.update(game.time + 170, 0.017);
    expect(game.iceCells().length).toBeLessThan(before);
  }
});

test("frog clears pieces without goals and bear blasts the full upgraded area", () => {
  for (const [pet, level, count] of [[3, 1, 5], [3, 4, 7], [2, 1, 9], [2, 2, 25]]) {
    const game = new Game({ onHud() {}, getCompanion: () => ({ pet, level, rare: null }) });
    game.reset("relax", 1);
    game.skillCharge = SKILL_MAX;
    expect(game.castCompanionSkill(silent)).toBe(true);
    expect(game.grid.flat().filter((p) => p && p.popAt >= 0)).toHaveLength(count);
    expect(game.score).toBeGreaterThan(0);
    expect(game.castCompanionSkill(silent)).toBe(false);
  }
});

test("automatic shuffle clears stale hints and announces its own reason", () => {
  const game = new Game({ onHud() {} });
  game.reset("level", 5);
  game.reshuffle(silent);
  expect(game.currentHint()).toBeNull();
  expect(game.fxSnapshot().banners).toContain("自动洗牌");
  expect(game.hasMove()).toBe(true);
  expect(game.hasMatch()).toBe(false);
  game.phase = "bonus";
  game.reshuffle(silent);
  expect(game.phase).toBe("bonus");
});

function seeded<T>(seed: number, run: () => T): T {
  const previous = Math.random;
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  try {
    return run();
  } finally {
    Math.random = previous;
  }
}

function finish(game: Game) {
  for (let n = 0; game.timers.length && n < 200; n++) game.update(game.time + 1000, 0.016);
  expect(game.timers.length).toBe(0);
}

test("restoring a swap, a pop or a fall commits the move and rewards once", () => {
  for (const delay of [0, 1, 2]) {
    const g = new Game({ onHud() {} });
    seeded(382, () => g.reset("level", 5));
    const [a, b] = g.currentHint()!;
    g.trySwap(a, b, silent);
    for (let k = 0; k < delay; k++) g.update(g.time + 1000, 0.016);
    const saved = structuredClone(g.snapshot());
    expect(saved.phase).toBe("busy");
    if (delay === 1) expect(saved.grid.flat()).toContain(null);
    const resumed = new Game({ onHud() {} });
    seeded(73, () => finish(g));
    seeded(73, () => {
      resumed.restore(saved, silent);
      finish(resumed);
    });
    expect(resumed.moves).toBe(19);
    expect(resumed.hasMatch()).toBe(false);
    expect(resumed.snapshot()).toMatchObject({
      grid: g.snapshot().grid, score: g.score, moves: g.moves, goals: g.goals, ice: g.ice, skillCharge: g.skillCharge,
    });
  }
});

test("an illegal swap never enters a saved grid", () => {
  const g = new Game({ onHud() {} });
  g.reset("level", 2);
  const grid = g.snapshot().grid;
  const left = Array.from({ length: N * N }, (_, i) => i).find((i) => i % N < N - 1 && !g.validSwap(i, i + 1))!;
  g.trySwap(left, left + 1, silent);
  g.update(130, .016);
  expect(g.snapshot().grid).toEqual(grid);
  finish(g);
  expect(g.movesUsed()).toBe(0);
});

test("bonus fast-forward and normal playback award the same points, XP and stars", () => {
  const run = (fast: boolean, seed: number) => seeded(seed, () => {
    const xp = new Array<number>(6).fill(0);
    const g = new Game({ onHud() {}, onMatchXp: counts => counts.forEach((n, i) => xp[i] += n) });
    g.reset("level", 4);
    g.goals.forEach((goal) => goal.n = 0);
    g.score = g.goalScore;
    g.beginWin(silent);
    if (fast) {
      g.skipBonusNow();
      expect(g.overlay).toBe("win");
    }
    finish(g);
    return { xp, score: g.score, moves: g.moves, stars: g.currentStars(), overlay: g.overlay };
  });
  for (const seed of [311, 968, 7, 29, 4003, 5098, 100, 237, 59, 806]) {
    expect(run(true, seed)).toEqual(run(false, seed));
  }
});

test("a special combination is considered by the hint without changing the live board", () => {
  const game = new Game({ onHud() {} });
  game.reset("level", 12);
  game.grid[0][0]!.sp = "rainbow";
  game.grid[0][1]!.sp = "rainbow";
  const before = game.snapshot();
  const fx = game.fxSnapshot();
  expect(game.findHint()).toEqual([0, 1]);
  expect(game.snapshot()).toEqual(before);
  expect(game.fxSnapshot()).toEqual(fx);
});

type TestWindow = Window & { __MC: {
  getSave(): SaveData;
  getFx(): { banners: string[] };
  startLevel(n: number): void;
  setMoves(n: number): void;
  forceLose(): void;
  completeDaily(): void;
  grantChestLevel(lv: number): void;
  swapHint(): void;
  getHud(): { score: number; moves: number; phase: string };
  getHint(): [number, number];
  getIceCells(): unknown[];
} };

async function openGame(page: Page, width = 390, height = 844) {
  await page.setViewportSize({ width, height });
  await page.goto("/");
  await page.getByRole("button", { name: "知道啦" }).tap();
  const later = page.getByRole("button", { name: "稍后" });
  if (await later.isVisible()) await later.tap();
}

test.describe("mobile controls", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("map centers on progress, resumes the same board and confirms a different level", async ({ page }) => {
    await openGame(page, 375, 667);
    await page.evaluate(() => {
      const mc = (window as unknown as TestWindow).__MC;
      mc.startLevel(19);
      mc.swapHint();
    });
    await page.waitForFunction(() => {
      const hud = (window as unknown as TestWindow).__MC.getHud();
      return hud.score > 0 && hud.phase === "idle";
    });
    const progress = () => page.evaluate(() => {
      const hud = (window as unknown as TestWindow).__MC.getHud();
      return [hud.score, hud.moves];
    });
    const original = await progress();
    await page.getByTestId("open-map").tap();
    await expect(page.getByTestId("level-19")).toBeInViewport({ ratio: 1 });
    await page.getByTestId("level-18").tap();
    await page.getByRole("button", { name: "留在地图" }).tap();
    await page.getByTestId("level-19").tap();
    await expect(page.getByTestId("chapter-map")).toHaveCount(0);
    expect(await progress()).toEqual(original);
    await page.getByText("休闲模式", { exact: true }).tap();
    await page.getByTestId("open-map").tap();
    await page.getByTestId("level-19").tap();
    await expect.poll(progress).toEqual(original);
    await page.getByTestId("open-map").tap();
    await page.getByTestId("level-18").tap();
    await page.getByRole("button", { name: "确认换关" }).tap();
    await expect(page.getByTestId("chapter-map")).toHaveCount(0);
    expect((await progress())[0]).toBe(0);
  });

  test("an already owned outfit still allows the daily bonus exactly once", async ({ page }) => {
    await openGame(page);
    const save = await page.evaluate(() => {
      const api = (window as unknown as TestWindow).__MC;
      api.completeDaily();
      const current = api.getSave();
      current.petHouse.dailyOutfits.push(current.daily.outfitId);
      return current;
    });
    await page.goto("about:blank");
    await page.addInitScript((saved) => {
      if (location.protocol === "http:" && !sessionStorage.getItem("seeded")) {
        localStorage.setItem("mengchong-match3:save:v3", JSON.stringify(saved));
        sessionStorage.setItem("seeded", "1");
      }
    }, save);
    await page.goto("/");
    await expect(page.getByTestId("daily-badge")).toHaveText("4");
    await page.getByTestId("open-daily").tap();
    await page.getByTestId("claim-clearLevel").tap();
    await expect(page.getByTestId("daily-receipt")).toContainText("金币 +16");
    await page.getByTestId("claim-all-daily").tap();
    await expect(page.getByTestId("daily-receipt")).toContainText("金币 +62");
    await expect(page.getByTestId("claim-all-daily")).toBeDisabled();
    await page.reload();
    await page.getByTestId("board").waitFor();
    const after = await page.evaluate(() => (window as unknown as TestWindow).__MC.getSave());
    expect(after.petHouse.coins).toBe(save.petHouse.coins + 78);
    expect(after.petHouse.fish).toBe(save.petHouse.fish + 15);
    expect(after.petHouse.dailyOutfits).toEqual(save.petHouse.dailyOutfits);
    await expect(page.getByTestId("daily-badge")).toHaveCount(0);
  });

  test("map shortcut and chest button share a single reward", async ({ page }) => {
    await openGame(page);
    await page.evaluate(() => (window as unknown as TestWindow).__MC.grantChestLevel(5));
    await page.getByTestId("open-map").tap();
    await page.getByTestId("map-claim").tap();
    await expect(page.getByTestId("chest-5")).toBeDisabled();
    await expect(page.getByTestId("map-claim")).toHaveCount(0);
    await expect(page.getByRole("status")).toContainText("金币 +29");
    await page.reload();
    await page.getByTestId("open-map").tap();
    await expect(page.getByTestId("chest-5")).toBeDisabled();
    const house = await page.evaluate(() => (window as unknown as TestWindow).__MC.getSave().petHouse);
    expect([house.coins, house.fish, house.items.shuffle]).toEqual([89, 12, 3]);
  });

  test("tapping hint disarms tools and no longer spends a hammer on the suggested move", async ({ page }) => {
    await openGame(page);
    await page.getByTestId("item-hammer").tap();
    await expect(page.getByTestId("aim-banner")).toBeVisible();
    await page.getByRole("button", { name: "提示", exact: true }).tap();
    await expect(page.getByTestId("aim-banner")).toHaveCount(0);
    await expect(page.getByTestId("hint-note")).toBeVisible();
    const pair = await page.evaluate(() => (window as unknown as TestWindow).__MC.getHint());
    const rect = (await page.getByTestId("board").boundingBox())!;
    for (const i of pair) await page.touchscreen.tap(rect.x + (i % N + .5) * rect.width / N, rect.y + (Math.floor(i / N) + .5) * rect.height / N);
    await expect.poll(async () => Number(await page.getByTestId("score-value").innerText())).toBeGreaterThan(0);
    await expect(page.getByTestId("item-count-hammer")).toHaveText("2");
  });

  test("small screens keep the tutorial, all six missed goals and retry accessible", async ({ page }) => {
    await openGame(page, 320, 568);
    await page.evaluate(() => (window as unknown as TestWindow).__MC.startLevel(12));
    const tip = page.getByTestId("tutorial-tip");
    await expect(tip).toContainText("双层冰");
    const board = (await page.getByTestId("board").boundingBox())!;
    expect((await tip.boundingBox())!.y).toBeGreaterThan(board.y + board.height);
    await tip.getByRole("button").tap();
    await page.evaluate(() => {
      const api = (window as unknown as TestWindow).__MC;
      api.startLevel(100);
      api.forceLose();
    });
    const card = page.getByTestId("lose-modal");
    await expect(card.locator(".lose-item")).toHaveCount(6);
    await expect(card).toBeVisible();
    for (const [width, height] of [[320, 568], [375, 667], [390, 844], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await expect(page.locator(".page-shell")).toHaveAttribute("data-layout", width > height ? "landscape" : "portrait");
      await expect.poll(() => card.evaluate((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1),
        { message: "result card at " + width }).toBe(false);
      const cardBox = (await card.boundingBox())!;
      const dock = (await page.getByTestId("companion-dock").boundingBox())!;
      expect(cardBox.y + cardBox.height <= dock.y || cardBox.x + cardBox.width <= dock.x).toBe(true);
    }
    await card.getByRole("button", { name: "再玩一次" }).tap();
    await expect(card).toHaveCount(0);
  });
  test("help is dismissible with touch or Escape at three screen sizes", async ({ page }) => {
    await openGame(page);
    const modal = page.getByTestId("game-help");
    for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
      await page.setViewportSize({ width, height });
      const open = page.getByTestId("open-help");
      await open.tap();
      await expect(modal).toBeVisible();
      await expect(modal.getByRole("button", { name: "关闭玩法" })).toBeInViewport();
      await expect(modal.getByRole("button", { name: "继续游戏" })).toBeInViewport();
      await modal.getByRole("button", { name: "继续游戏" }).tap();
      await expect(modal).toBeHidden();
      await open.tap();
      await page.touchscreen.tap(4, 4);
      await expect(modal).toBeHidden();
      await open.tap();
      await page.keyboard.press("Escape");
      await expect(modal).toBeHidden();
      await open.tap();
      await modal.getByRole("button", { name: "关闭玩法" }).tap();
      await expect(modal).toBeHidden();
    }
  });

  test("ice tip avoids the suggested swap and the two taps break ice", async ({ page }) => {
    await openGame(page);
    await page.evaluate(() => (window as unknown as TestWindow).__MC.startLevel(5));
    const tip = page.getByTestId("tutorial-tip");
    await expect(tip).toContainText("第一次破冰");
    const pair = await page.evaluate(() => (window as unknown as TestWindow).__MC.getHint());
    const box = (await page.getByTestId("board").boundingBox())!;
    const banner = (await tip.boundingBox())!;
    const side = box.width / N;
    const cells = pair.map((i) => ({ x: box.x + (i % N + 0.5) * side, y: box.y + (Math.floor(i / N) + 0.5) * side }));
    for (const cell of cells) expect(cell.y < banner.y || cell.y > banner.y + banner.height).toBe(true);
    await tip.getByRole("button").tap();
    const iceCount = () => page.evaluate(() => (window as unknown as TestWindow).__MC.getIceCells().length);
    const before = await iceCount();
    for (const cell of cells) await page.touchscreen.tap(cell.x, cell.y);
    await expect.poll(iceCount).toBeLessThan(before);
  });

  test("each fragment spends only the selected currency", async ({ page }) => {
    await openGame(page, 320, 568);
    await page.getByTestId("open-house").tap();
    await expect(page.getByTestId("skill-preview")).toContainText("草莓爱心");
    await page.getByRole("button", { name: "图鉴" }).tap();
    const fish = page.getByTestId("buy-shard-sakuraFold-fish");
    const coins = page.getByTestId("buy-shard-sakuraFold-coins");
    const wallet = () => page.evaluate(() => {
      const house = (window as unknown as TestWindow).__MC.getSave().petHouse;
      return [house.fish, house.coins, house.shards.sakuraFold];
    });
    await expect(fish).toHaveText("3");
    await expect(coins).toHaveText("40");
    await fish.tap();
    await fish.tap();
    await expect(fish).toBeDisabled();
    await expect.poll(wallet).toEqual([2, 60, 2]);
    await coins.tap();
    await expect(coins).toBeDisabled();
    await expect.poll(wallet).toEqual([2, 20, 3]);
    await page.reload();
    await expect.poll(wallet).toEqual([2, 20, 3]);
  });

  test("manual shuffle spends one item and shows just the manual message", async ({ page }) => {
    await openGame(page);
    const count = page.getByTestId("item-count-shuffle");
    const before = Number(await count.innerText());
    await page.getByTestId("item-shuffle").tap();
    const banners = await page.evaluate(() => (window as unknown as TestWindow).__MC.getFx().banners);
    expect(banners).toContain("洗牌成功");
    expect(banners).not.toContain("自动洗牌");
    await expect(count).toHaveText(String(before - 1));
  });

  test("late-game goals fit even on a narrow screen with the last moves warning", async ({ page }) => {
    await openGame(page, 320, 568);
    await page.evaluate(() => {
      const api = (window as unknown as TestWindow).__MC;
      api.startLevel(100);
      api.setMoves(3);
    });
    await expect(page.getByTestId("goal-4")).toHaveAttribute("data-urgent", "1");
    for (const [width, height] of [[320, 568], [375, 667], [390, 844], [844, 390], [1366, 768]]) {
      await page.setViewportSize({ width, height });
      for (const selector of [".goal-row", ".score-layers"]) {
        const overflow = await page.locator(selector).evaluate((el) => el.scrollWidth - el.clientWidth);
        expect(overflow, selector + " at " + width).toBeLessThanOrEqual(1);
      }
    }
  });

  test("illustrated room exports all six SVG pets above furniture in every theme", async ({ page }) => {
    await openGame(page);
    await page.getByTestId("open-house").tap();
    if (await page.getByTestId("room-mode").isVisible()) await page.getByTestId("room-mode").click();
    await expect(page.getByTestId("room-art")).toBeVisible();
    await page.evaluate(() => {
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...args: Parameters<typeof draw>) {
        const img = args[0];
        if (this.canvas.width >= 1080 && img instanceof HTMLImageElement) {
          const isPet = decodeURIComponent(img.src).includes("data-stage=");
          document.body.dataset.draws = (document.body.dataset.draws ?? "") + (isPet ? "P" : "F");
        }
        return draw.apply(this, args);
      } as typeof draw;
    });
    for (const theme of ["strawberry", "cream", "mint", "starry"]) {
      await page.getByTestId("theme-" + theme).tap();
      await page.evaluate(() => { document.body.dataset.draws = ""; });
      const download = page.waitForEvent("download");
      await page.getByTestId("save-house-shot").tap();
      expect((await download).suggestedFilename()).toMatch(/\.png$/);
      await expect(page.locator("body")).toHaveAttribute("data-draws", /F+P{6}$/);
      const img = page.getByTestId("house-shot-preview");
      await expect(img).toBeVisible();
      await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThanOrEqual(1080);
      await page.getByRole("button", { name: "收起合影预览" }).tap();
      await expect(img).toBeHidden();
    }
  });
});
