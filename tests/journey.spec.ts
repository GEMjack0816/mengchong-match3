import { expect, test, type Page } from "@playwright/test";

test.use({ hasTouch: true, isMobile: true });

type JourneyWindow = Window & {
  __MC: {
    grantChestLevel(level: number): void;
    startLevel(level: number): void;
    getHud(): { level: number; moves: number; score: number };
  };
};

async function openMap(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto("/");
  await page.getByRole("button", { name: "知道啦" }).tap();
  await page.getByTestId("open-map").tap();
}

test("a locked landmark is safe to explore, and returning preserves the current game", async ({ page }) => {
  await openMap(page, 320, 568);
  const game = () => page.evaluate(() => {
    const { level, moves, score } = (window as unknown as JourneyWindow).__MC.getHud();
    return { level, moves, score };
  });
  const before = await game();
  await page.getByTestId("landmark-1").tap();
  const book = page.getByTestId("stamp-book");
  await expect(book.locator(".stamp-grid button")).toHaveCount(20);
  await expect(book.locator(".stamp-detail")).toContainText("通过第 1 关收集");
  await page.getByTestId("stamp-20").tap();
  await expect(book.locator("h3")).toHaveText("星光城堡");
  await page.getByTestId("locate-landmark").tap();
  await expect(page.getByTestId("landmark-20")).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId("level-98")).toBeDisabled();
  await expect(page.getByTestId("chapter-map").getByRole("status")).toContainText("通过第 80 关");
  await expect(page.getByTestId("map-companion")).toHaveCount(0);
  await page.getByTestId("locate-level").tap();
  await expect(page.getByTestId("map-companion")).toBeInViewport({ ratio: 1 });
  await page.getByTestId("level-1").tap();
  await expect(page.getByTestId("chapter-map")).toHaveCount(0);
  expect(await game()).toEqual(before);
});

test("stamps and regional stars follow cleared levels across reload, not unlocked level count", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "知道啦" }).tap();
  await page.evaluate(() => {
    const mc = (window as unknown as JourneyWindow).__MC;
    mc.grantChestLevel(1);
    mc.grantChestLevel(2);
    mc.grantChestLevel(21);
  });
  await page.reload();
  await page.getByTestId("open-map").tap();
  await expect(page.getByTestId("open-album")).toContainText("2/20");
  await page.getByTestId("landmark-1").tap();
  const detail = page.getByTestId("stamp-book").locator(".stamp-detail");
  await expect(detail).toContainText("已收集");
  await expect(detail).toContainText("6/15");
  await page.getByTestId("stamp-2").tap();
  await expect(detail).toContainText("通过第 6 关收集");
  await page.getByTestId("stamp-5").tap();
  await expect(detail).toContainText("3/15");
  await page.getByTestId("locate-landmark").tap();
  await expect(page.getByTestId("chapter-tab-2")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("landmark-5")).toBeInViewport();
});

test("all five trails keep landmarks and chests separate from level buttons on a small screen", async ({ page }) => {
  await openMap(page, 320, 568);
  for (let i = 1; i <= 5; i++) {
    await page.getByTestId("chapter-tab-" + i).tap();
    const errors = await page.getByTestId("adventure-map").evaluate(map => {
      const rect = map.getBoundingClientRect();
      const buttons = Array.from(map.querySelectorAll("button"));
      const bad: string[] = [];
      for (const [index, a] of buttons.entries()) {
        const r = a.getBoundingClientRect();
        if (r.left < rect.left || r.right > rect.right) bad.push(a.dataset.testid!);
        for (const b of buttons.slice(index + 1)) {
          const s = b.getBoundingClientRect();
          if (r.right > s.left && r.left < s.right && r.bottom > s.top && r.top < s.bottom) {
            bad.push([a.dataset.testid, b.dataset.testid].join("/"));
          }
        }
      }
      return bad;
    });
    expect(errors).toEqual([]);
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await page.getByTestId("open-album").tap();
  await expect(page.getByTestId("locate-landmark")).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId("stamp-20")).toBeInViewport({ ratio: 1 });
  await expect.poll(() => page.getByTestId("board").evaluate((board: HTMLCanvasElement) =>
    board.getContext("2d")!.getImageData(board.width / 2, board.height / 2, 1, 1).data[3]
  )).toBeGreaterThan(0);
});
