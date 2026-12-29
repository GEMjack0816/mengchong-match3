import { expect, test, type Page } from "@playwright/test";
import { Sfx } from "../src/game/audio";

test("one material accent per wave, spatial clear and muted playback", () => {
  const fx = new Sfx();
  const notes: number[] = [];
  const pan = { value: 0 };
  const t = { currentTime: 0, destination: {}, createStereoPanner: () => ({ pan, connect() {} }) };
  fx.ctx = t as unknown as AudioContext;
  fx.tone = o => { notes.push(o.f); };
  fx.noise = () => {};
  for (let i = 0; i < 64; i++) fx.play("ice");
  const one = notes.length;
  expect(one).toBeGreaterThan(0);
  t.currentTime += .2;
  fx.play("ice");
  expect(notes.length).toBe(2 * one);
  const layer = (hit: number) => {
    notes.length = 0;
    fx.clear(hit, 5, .25, -1);
    return [...notes];
  };
  const low = layer(1), high = layer(7);
  expect(pan.value).toBeLessThan(0);
  expect(high.length).toBeGreaterThan(low.length);
  expect(Math.max(...high)).toBeGreaterThan(Math.max(...low));
  fx.muted = true;
  expect(layer(4)).toEqual([]);
  fx.play("win");
  fx.play("star", 3);
  expect(notes).toEqual([]);
});

test.use({ hasTouch: true, isMobile: true });
type GameWindow = Window & { __MC: {
  forceWinReady(): void;
  skipBonus(): void;
  getSave(): { petHouse: { fish: number; coins: number }; muted: boolean };
} };

async function play(page: Page, width = 390, height = 844) {
  await page.setViewportSize({ width, height });
  await page.goto("/");
  await page.getByRole("button", { name: "知道啦" }).tap();
}
async function settle(page: Page) {
  await page.evaluate(() => {
    const mc = (window as unknown as GameWindow).__MC;
    mc.forceWinReady();
    mc.skipBonus();
  });
  await expect(page.getByTestId("win-modal")).toBeVisible();
}

test("muted small-screen win persists stars and never pays twice after reload", async ({ page }) => {
  await play(page, 320, 568);
  await page.getByTestId("sound-toggle").tap();
  await settle(page);
  await expect(page.getByTestId("win-stars").locator(".lit")).toHaveCount(3);
  await expect(page.getByTestId("won-stamp")).toContainText("草莓风车");
  await expect(page.getByTestId("next-level")).toBeInViewport({ ratio: 1 });
  const wallet = () => page.evaluate(() => {
    const { muted, petHouse } = (window as unknown as GameWindow).__MC.getSave();
    return [muted, petHouse.coins, petHouse.fish];
  });
  const before = await wallet();
  expect(before[0]).toBe(true);
  await page.reload();
  await expect(page.getByTestId("win-modal")).toBeVisible();
  expect(await wallet()).toEqual(before);
  await page.getByTestId("next-level").tap();
  await expect(page.getByTestId("win-modal")).toHaveCount(0);
});

test("reduced motion skips the star delay and short landscape fits both columns", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await play(page, 568, 320);
  await expect(page.getByTestId("game-nav")).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId("board")).toBeInViewport({ ratio: 1 });
  const overlaps = await page.evaluate(() => {
    const goals = document.querySelector(".goal-layers")!.getBoundingClientRect();
    return goals.bottom > document.querySelector(".companion-stage")!.getBoundingClientRect().top;
  });
  expect(overlaps).toBe(false);
  await settle(page);
  await expect(page.getByTestId("win-modal")).toHaveClass(/settled/);
  await expect(page.locator(".victory-shower")).toBeHidden();
  await expect(page.getByTestId("win-stars").locator(".lit")).toHaveCount(3);
});

test("room keeps its position while changing pets and clears a stale bedtime reaction", async ({ page }) => {
  await play(page);
  await page.getByTestId("open-house").tap();
  const scene = page.getByTestId("pet-house-scene");
  // Wait for the real projected hit targets. Retrying a tap on the hidden
  // loading-state sofa can cause Playwright itself to scroll the sheet.
  await expect(page.getByTestId("room-3d")).toHaveAttribute("data-ready","true",{timeout:10000});
  const top = (await scene.boundingBox())!.y;
  await page.getByTestId("room-sofa").tap();
  await expect(page.getByTestId("live-pet-1")).toHaveAttribute("data-pose","rest");
  expect((await scene.boundingBox())!.y).toBe(top);
  await page.getByTestId("room-bed").tap();
  await expect(page.getByTestId("rabbit-peek")).toBeVisible();
  await page.getByTestId("act-chase").tap();
  await expect(page.getByTestId("rabbit-peek")).toHaveCount(0);
  await expect(page.getByTestId("social-zzz")).toHaveCount(0);
  await page.getByTestId("theme-starry").tap();
  await page.getByTestId("room-window").tap();
  await expect(page.locator(".window-spark")).toHaveCount(1);
  await expect(scene).toHaveAttribute("data-theme","starry");
});
