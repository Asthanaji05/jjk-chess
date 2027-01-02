import { expect, test } from "@playwright/test";
import { action, expectBoardFitsViewport, playMoves, square, startMatch } from "./match.js";

const openingCaptures = [["e2", "e4"], ["d7", "d5"], ["e4", "d5"], ["d8", "d5"]];
const midgame = [...openingCaptures,
  ["b1", "c3"], ["d5", "d6"], ["d2", "d4"], ["g8", "f6"],
  ["g1", "f3"], ["e7", "e6"], ["f1", "d3"], ["f8", "e7"],
  ["e1", "g1"], ["e8", "g8"], ["f1", "e1"], ["c7", "c5"],
];

test("arrows follow the visible board in either orientation and stop at the edge (#5)", async ({ page }) => {
  await startMatch(page, { flip: true });
  await square(page, "e2").focus();
  await page.keyboard.press("ArrowRight");
  await expect(square(page, "f2")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(square(page, "f3")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(square(page, "e3")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(square(page, "e2")).toBeFocused();
  await playMoves(page, [["e2", "e4"]]);

  await square(page, "e7").focus();
  await page.keyboard.press("ArrowRight");
  await expect(square(page, "d7")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(square(page, "d6")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(square(page, "e6")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(square(page, "e7")).toBeFocused();
  await square(page, "a1").focus();
  await page.keyboard.press("ArrowRight");
  await expect(square(page, "a1")).toBeFocused();
});

test("desktop sidebar accepts wheel and keyboard input without scrolling the board (#9)", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await startMatch(page);
  await playMoves(page, midgame);
  const sidebar = page.getByRole("complementary", { name: "Match controls" });
  const vows = sidebar.locator(".binding-vows-section");
  await vows.locator("summary").click();
  await expect(vows).toHaveAttribute("open", "");
  const bounds = await sidebar.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => sidebar.evaluate((panel) => panel.scrollTop)).toBeGreaterThan(0);
  await expectBoardFitsViewport(page);
  const recent = sidebar.locator(".match-log");
  await recent.locator("summary").press("Enter");
  await expect(recent).toHaveAttribute("open", "");
});

test("both CE meters and the full board fit nine viewport sizes (#11)", async ({ page }) => {
  await startMatch(page);
  for (const [width, height] of [
    [1440, 900], [1366, 768], [1024, 600], [901, 768], [900, 768],
    [768, 1024], [390, 844], [375, 667], [667, 375],
  ]) {
    await test.step(`${width} × ${height}`, async () => {
      await page.setViewportSize({ width, height });
      await expect(action(page, "open-match-controls")).toHaveCount(width <= 900 ? 1 : 0);
      await expectBoardFitsViewport(page);
    });
  }
});

test.describe("touch and reduced motion", () => {
  test.use({ hasTouch: true, isMobile: true, reducedMotion: "reduce", viewport: { width: 390, height: 844 } });

  test("touch controls reach the roster, techniques, tools, and vows during play (#8, #11)", async ({ page }) => {
    await startMatch(page);
    for (const [from, to] of openingCaptures) {
      await square(page, from).tap();
      await square(page, to).tap();
      await expect(square(page, from).locator(".piece")).toHaveCount(0);
    }
    await expectBoardFitsViewport(page);
    await action(page, "open-match-controls").tap();
    const dialog = page.getByRole("dialog", { name: "Turn actions" });
    for (const panel of [".special-moves-section", ".cursed-tool-section", ".binding-vows-section"]) {
      const foldout = dialog.locator(panel);
      await foldout.locator("summary").tap();
      await expect(foldout).toHaveAttribute("open", "");
      await foldout.locator("summary").tap();
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await action(page, "open-match-controls").tap();
    await dialog.locator('[data-summon="mahito"]').tap();
    await expect(dialog).toBeHidden();
    await square(page, "a2").tap();
    await expect(page.locator(".summon-outcome")).toContainText("Mahito");
    const duration = await page.locator(".cinematic-mascot").evaluate((mascot) =>
      Number.parseFloat(getComputedStyle(mascot).animationDuration));
    expect(duration).toBeLessThan(0.001);
    await expectBoardFitsViewport(page);
    await page.setViewportSize({ width: 667, height: 375 });
    await expectBoardFitsViewport(page);
    await expect.poll(async () => (await page.locator(".board").boundingBox()).width).toBeGreaterThan(225);
  });
});

test("summons preserve board layout and overlapping domains expire independently (#8, #10)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await startMatch(page);
  await playMoves(page, midgame.slice(0, 8));
  const board = page.locator(".board");
  const layout = () => board.evaluate((element) => {
    const slot = element.closest(".board-slot").getBoundingClientRect();
    return [slot.left, slot.top, element.offsetWidth, element.offsetHeight];
  });
  const before = await layout();
  await page.locator('[data-summon="mahito"]').click();
  await square(page, "d4").click();
  await expect(page.locator(".domain-mahito.is-expanding").first()).toHaveCSS("animation-name", "domainRipple");
  expect(await layout()).toEqual(before);
  await playMoves(page, [["g1", "f3"]]);
  await page.locator('[data-summon="yuki"]').click();
  await square(page, "f6").click();
  await expect(page.locator(".domain-yuki.is-expanding").first()).toHaveCSS("animation-name", "domainGravity");
  const shared = square(page, "e5");
  await expect(shared.locator(".domain-layer")).toHaveCount(2);
  await expect(shared).toHaveAccessibleName(/White domain Self-Embodiment of Perfection, Black domain Star Rage Domain/);
  await expect(page.locator(".active-domain")).toHaveCount(2);
  await expect(page.locator(".board-slot")).not.toHaveClass(/summon-focus/);
  await expect(page.locator(".summon-outcome")).toContainText("Yuki Tsukumo");
  await playMoves(page, [["e7", "e6"]]);
  await expect(shared.locator(".domain-layer")).toHaveCount(1);
  await expect(shared).toHaveAccessibleName(/Black domain Star Rage Domain/);
  await expect(page.locator(".active-domain")).toHaveCount(1);
});

test("CE feedback tracks moves, captures, spending, and summon cost (#12)", async ({ page }) => {
  await startMatch(page);
  const gain = page.locator(".energy-delta.gained");
  const spend = page.locator(".energy-delta.spent");
  await expect(gain).toHaveCount(0);
  await square(page, "e2").click();
  await expect(gain).toHaveCount(0);
  await square(page, "e4").click();
  await expect(gain).toHaveText("+1");
  await playMoves(page, openingCaptures.slice(1, 3));
  await expect(gain).toHaveText("+4");
  await playMoves(page, [["d8", "d5"]]);
  const mahito = page.locator('[data-summon="mahito"]');
  await expect(mahito.locator(".roster-ce-cost")).toHaveText("8 CE");
  await mahito.click();
  await square(page, "a2").click();
  await expect(spend).toHaveText("−8");
  await expect(page.locator("#energy-announcements")).toContainText("spent 8 cursed energy");
  await expect(page.locator(".energy-side-w")).toHaveAccessibleName(/0 of 12 cursed energy/);
});

for (const flip of [false, true]) {
  test(`domains leave rank and file anchors in place with flipping ${flip ? "on" : "off"} (#14)`, async ({ page }) => {
    await startMatch(page, { flip });
    await playMoves(page, flip ? [...openingCaptures, ["b1", "c3"]] : openingCaptures);
    const corner = square(page, flip ? "h8" : "a1");
    const anchors = () => corner.evaluate((node) => {
      const bounds = node.getBoundingClientRect();
      return [...node.querySelectorAll(".rank-label, .file-label")].map((label) => {
        const box = label.getBoundingClientRect();
        return [getComputedStyle(label).position,
          Math.round(box.left - bounds.left), Math.round(box.top - bounds.top)];
      });
    });
    const before = await anchors();
    expect(before).toHaveLength(2);
    expect(before.every(([position]) => position === "absolute")).toBe(true);
    await page.locator('[data-summon="mahito"]').click();
    await square(page, flip ? "h7" : "a2").click();
    await expect(corner.locator(".domain-layer")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(page.locator(".board-frame")).toHaveCSS("transform", "none");
    expect(await anchors()).toEqual(before);
  });
}
