import { expect, test } from "@playwright/test";
import { Game } from "../src/game/engine";
import { Sfx } from "../src/game/audio";
import { FUSIONS } from "../src/game/feedback";
import type { Hud, SaveData, Sp } from "../src/game/types";

const sfx = new Sfx();
sfx.muted = true;

test("special pairs identify the right effects, clip to the board and charge only one move", () => {
  const pairs: [Sp, Sp, keyof typeof FUSIONS, number, number][] = [
    ["row", "col", "cross", 15, 15],
    ["col", "heart", "sweep", 39, 28],
    ["heart", "heart", "love", 25, 9],
    ["rainbow", "rainbow", "nova", 64, 64],
    ["rainbow", "none", "prism", 0, 0],
    ["rainbow", "heart", "bouquet", 0, 0],
    ["row", "rainbow", "fireworks", 0, 0],
  ];
  for (const [left, right, key, middle, edge] of pairs) {
    for (const [a, b, expected] of [[27, 28, middle], [1, 0, edge]]) {
      let hud!: Hud;
      const game = new Game({ onHud(h) { hud = h; } });
      game.reset("relax", 1);
      for (const [i, sp] of [[a, left], [b, right]] as const) {
        const p = game.grid[Math.floor(i / 8)][i % 8]!;
        p.sp = sp;
        if (sp === "rainbow") p.t = -1;
      }
      game.reducedMotion = b === 0;
      game.trySwap(a, b, sfx);
      game.update(140, .016);
      expect(hud.notice).toBe(FUSIONS[key]);
      expect(hud.moves).toBe(1);
      expect(hud.streak).toEqual({ hits: 1, points: hud.score });
      const gone = game.snapshot().grid.flat().filter(p => !p).length;
      if (expected) expect(gone).toBe(expected);
      else expect(gone).toBeGreaterThanOrEqual(2);
      if (game.reducedMotion) expect(game.shake).toBe(0);
      for (let n = 0; n < 100 && game.timers.length; n++) game.update(game.time + 650, .016);
      expect(hud.phase).toBe("idle");
      expect(hud.moves).toBe(1);
      expect(hud.streak?.points).toBe(hud.score);
      game.update(game.time + 2000, .016);
      expect(hud.streak).toBeUndefined();
      expect(hud.notice).toBe("");
    }
  }
});

test("a special followed by a cascade keeps the correct running total across a reload", () => {
  const game = new Game({ onHud() {} });
  game.reset("relax", 1);
  game.grid[3][3]!.sp = "row";
  game.grid[3][4]!.sp = "col";
  game.trySwap(27, 28, sfx);
  game.update(130, .016);
  game.update(400, .016);
  const snap = game.snapshot();
  expect(snap.streak?.hits).toBe(1);
  for (const cell of snap.grid[0].slice(0, 3)) cell!.t = 1;
  let hud!: Hud;
  const resumed = new Game({ onHud(h) { hud = h; } });
  resumed.restore(snap, sfx);
  resumed.update(30, .016);
  expect(hud.streak).toEqual({ hits: 2, points: hud.score });
  expect(hud.score).toBeGreaterThan(snap.score);
  expect(hud.moves).toBe(1);
});

type PageAPI = Window & { __MC: { getSave(): SaveData; getHud(): Hud; fillSkill(): void } };

test.describe("companion touch and practice", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });
  test("pet, charge hint and skill target cues keep the board stable", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "知道啦" }).tap();
    const before = await page.getByTestId("board").boundingBox();
    const state = () => page.evaluate(() => (window as unknown as PageAPI).__MC.getHud());
    const initial = await state();
    await page.getByTestId("pet-touch").tap();
    await expect(page.getByTestId("play-note")).toContainText("耳朵");
    await page.getByTestId("pet-touch").tap();
    await expect(page.getByTestId("play-note")).toContainText("草莓心");
    await page.getByTestId("companion-skill").tap();
    await expect(page.getByTestId("play-note")).toContainText("再攒");
    expect(await state()).toMatchObject({ score: initial.score, moves: initial.moves, skillCharge: 0 });
    await page.evaluate(() => (window as unknown as PageAPI).__MC.fillSkill());
    await page.getByTestId("companion-skill").tap();
    await expect(page.getByTestId("companion-dock")).toHaveAttribute("data-reaction", "cast");
    await expect(page.getByTestId("play-note")).toContainText("爪印");
    expect(await state()).toMatchObject({ moves: initial.moves, skillCharge: 0 });
    expect(await page.getByTestId("board").boundingBox()).toEqual(before);
  });

  test("every practice combination can replay without changing the real board or wallet", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/");
    await page.getByRole("button", { name: "知道啦" }).tap();
    const capture = () => page.evaluate(() => {
      const api = (window as unknown as PageAPI).__MC;
      const { boards, daily, petHouse, levels } = api.getSave();
      const { score, moves, skillCharge } = api.getHud();
      return { boards, daily, petHouse, levels, score, moves, skillCharge };
    });
    const before = await capture();
    await page.getByTestId("open-help").tap();
    await page.getByTestId("practice-toggle").tap();
    for (const [key, title] of Object.entries(FUSIONS)) {
      await page.getByTestId("demo-" + key).tap();
      await expect(page.getByTestId("practice")).toContainText(title);
      await page.waitForTimeout(930);
    }
    for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await expect(page.getByTestId("practice")).toBeInViewport({ ratio: .99 });
      await expect(page.getByRole("button", { name: "继续游戏" })).toBeInViewport();
      expect(await page.locator(".practice-grid button").evaluateAll(list =>
        list.every(btn => btn.scrollWidth <= btn.clientWidth + 1))).toBe(true);
    }
    await page.getByRole("button", { name: "重播当前组合" }).tap();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("practice")).toHaveCount(0);
    expect(await capture()).toEqual(before);
    expect(errors).toEqual([]);
  });
});
