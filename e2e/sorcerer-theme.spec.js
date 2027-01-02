import { expect, test } from "@playwright/test";
import { action, expectBoardFitsViewport, playMoves, seedProfiles, square, startMatch } from "./match.js";

test("Gojo and Sukuna use their own crests, colors, and Japanese names in the Domain Expansion cut-in", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await startMatch(page);
  await expect(page.locator(".roster-card .roster-crest .crest")).toHaveCount(8);
  await expect(page.locator('[data-summon="gojo"] .roster-ce-cost')).toHaveText("9 CE");
  await playMoves(page, [
    ["e2", "e4"], ["d7", "d5"], ["e4", "d5"], ["d8", "d5"],
    ["b1", "c3"], ["d5", "d6"], ["d2", "d4"], ["g8", "f6"],
  ]);
  const viewReveal = action(page, "view-summon");
  for (const [id, host, title, name, color] of [
    ["gojo", "a2", "Unlimited Void", "五条 悟", "#63b8ff"],
    ["sukuna", "a7", "Malevolent Shrine", "両面 宿儺", "#ff5d68"],
  ]) {
    await page.locator(`[data-summon="${id}"]`).click();
    await square(page, host).click();
    await expect(page.locator(".domain-crest .crest")).not.toHaveCount(0);
    await expectBoardFitsViewport(page);
    await viewReveal.click();
    const cinematic = page.getByRole("dialog", { name: title });
    await expect(cinematic.locator(".cinematic-name-ja")).toHaveText(name);
    await expect(cinematic.locator(".cinematic-kanji")).toHaveText("領域展開");
    await expect(cinematic.locator(`.cinematic-watermark[data-crest="${id}"] .crest`)).toHaveCount(1);
    await expect.poll(() => cinematic.evaluate((dialog) =>
      getComputedStyle(dialog).getPropertyValue("--sorcerer-color").trim())).toBe(color);
    await expect(cinematic.getByRole("button", { name: "Back to board" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(cinematic).toHaveCount(0);
    await expect(viewReveal).toBeFocused();
    if (id === "gojo") {
      await expect(page.locator(".summon-reveal")).toHaveCount(0, { timeout: 6_000 });
      await viewReveal.click();
      await expect(cinematic).toBeVisible();
      await cinematic.getByRole("button", { name: "Back to board" }).click();
      await playMoves(page, [["g1", "f3"]]);
    }
  }
  await expect(square(page, "a7")).toHaveAccessibleName(/sorcerer hosted/);
});

test.describe("phone cut-in", () => {
  test.use({ hasTouch: true, isMobile: true, reducedMotion: "reduce", viewport: { width: 390, height: 844 } });

  test("a non-domain summon uses a static cut-in that fits portrait and short landscape", async ({ page }) => {
    await seedProfiles(page, [{
      id: "fixture", name: "Player", roster: ["mai", "gojo", "naoya", "yuki", "sukuna", "yuta", "hakari", "mahito"],
    }]);
    await startMatch(page, { whiteProfile: "fixture" });
    await action(page, "open-match-controls").tap();
    await page.locator('[data-summon="mai"]').tap();
    await square(page, "a2").tap();
    await action(page, "view-summon").tap();
    const cinematic = page.getByRole("dialog", { name: "Mai Zenin" });
    await expect(cinematic).toBeVisible();
    await expect(cinematic.locator(".cinematic-kanji")).toHaveText("召喚");
    const duration = await cinematic.locator(".cinematic-mascot").evaluate((image) =>
      Number.parseFloat(getComputedStyle(image).animationDuration));
    expect(duration).toBeLessThan(0.001);
    await expect(cinematic).toContainText("No Domain Expansion");
    await page.setViewportSize({ width: 667, height: 375 });
    const back = cinematic.getByRole("button", { name: "Back to board" });
    await expect(back).toBeInViewport();
    await back.tap();
    await expect(cinematic).toHaveCount(0);
    await expectBoardFitsViewport(page);
    await expect(page.locator(".domain-layer")).toHaveCount(0);
  });
});
