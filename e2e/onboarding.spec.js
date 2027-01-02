import { expect, test } from "@playwright/test";
import { action, enterMatch, playMoves, seedProfiles, square, startMatch } from "./match.js";

const savedRoster = ["sukuna", "mahito", "mai", "gojo", "yuki", "naoya", "hakari", "yuta"];

for (const [label, viewport, deviceScaleFactor, width, budget] of [
  ["desktop", { width: 1440, height: 900 }, 1, 480, 130 * 1024],
  ["high-density desktop", { width: 1440, height: 900 }, 2, 960, 350 * 1024],
  ["high-density phone", { width: 390, height: 844 }, 2, 480, 130 * 1024],
]) {
  test.describe(label, () => {
    test.use({ viewport, deviceScaleFactor });
    test("landing loads only the responsive mascot variants within their byte budget (#7)", async ({ page }) => {
      const requests = [];
      page.on("request", (request) => requests.push(new URL(request.url()).pathname));
      await page.goto("/");
      await page.locator(".hero-stage").scrollIntoViewIfNeeded();
      const mascots = page.locator(".hero-mascot");
      await expect(mascots).toHaveCount(2);
      const assets = await mascots.evaluateAll(async (images) => {
        await Promise.all(images.map((image) => image.decode()));
        return images.map((image) => ({
          path: new URL(image.currentSrc).pathname,
          bytes: performance.getEntriesByName(image.currentSrc).at(-1)?.encodedBodySize,
        }));
      });
      for (const asset of assets) {
        expect(asset.path).toMatch(new RegExp(`/(gojo|sukuna)-${width}-[^/]+\\.webp$`));
        expect(asset.bytes).toBeGreaterThan(0);
      }
      expect(assets.reduce((total, { bytes }) => total + bytes, 0)).toBeLessThanOrEqual(budget);
      expect(requests.filter((path) => /\/(gojo|sukuna)-[^/]+\.webp$/.test(path))).toHaveLength(2);
      expect(requests.filter((path) => /\/(gojo|sukuna)-[^/]+\.png$/.test(path))).toHaveLength(0);
    });
  });
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`guide, setup, and briefing agree at ${viewport.width} × ${viewport.height} (#13)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await seedProfiles(page, [{ id: "saved", name: "Saved Player", avatar: "sukuna", roster: savedRoster }]);
    await page.addInitScript(() => {
      // Repeatable draws that still change on reroll.
      let state = 13;
      Math.random = () => {
        state = (Math.imul(1664525, state) + 1013904223) >>> 0;
        return state / 4294967296;
      };
    });
    await page.goto("/");
    await action(page, "rules").click();
    await expect(page.locator(".guide-card").first()).toContainText("eight randomly dealt sorcerers");
    await expect(page.locator(".guide-card").first()).toContainText("reroll all eight");
    await expect(page.locator(".guide-card").first()).toContainText("saved local profile");
    await action(page, "begin-setup").click();
    await page.locator('[data-profile-select="w"]').selectOption("saved");
    await action(page, "setup-next").click();
    const lineup = page.locator(".setup-slide:not([inert]) .setup-roster-slot strong");
    await expect(lineup).toHaveCount(8);
    await expect(lineup.first()).toHaveText("Sukuna");
    await action(page, "setup-next").click();
    await page.locator('[data-setup-tool="w"]').selectOption("black-rope");
    await page.locator('[data-setup-tool-host="w"]').selectOption("b1");
    await action(page, "setup-next").click();
    await expect(page.locator('[data-setup-tool="w"]')).toHaveCount(0);
    await action(page, "setup-next").click();
    const before = await lineup.allTextContents();
    await action(page, "randomize-roster").click();
    await expect(lineup).toHaveCount(8);
    expect(await lineup.allTextContents()).not.toEqual(before);
    await action(page, "setup-next").click();
    await page.locator('[data-setup-tool="b"]').selectOption("dragon-bone");
    await page.locator('[data-setup-tool-host="b"]').selectOption("g8");
    await action(page, "setup-next").click();

    const intro = page.locator(".introduction-main");
    await expect(intro).toContainText("Cursed tools and their hosts stay hidden");
    await expect(intro).not.toContainText(/Black Rope|Dragon-Bone|\bb1\b|\bg8\b/i);
    const whiteRoster = page.getByRole("list", { name: "White sorcerer roster" });
    const blackRoster = page.getByRole("list", { name: "Black sorcerer roster" });
    await expect(whiteRoster.getByRole("listitem")).toHaveCount(8);
    await expect(blackRoster.getByRole("listitem")).toHaveCount(8);
    await expect(whiteRoster.getByRole("listitem").first()).toHaveText("Sukuna");
    await enterMatch(page);
    await playMoves(page, [["e2", "e4"]]);
    await expect(square(page, "e4")).toHaveAccessibleName("e4, white pawn");
  });
}

test("a summon without a domain still reveals the character and reports the outcome (#8)", async ({ page }) => {
  await seedProfiles(page, [{ id: "saved", name: "Saved Player", roster: savedRoster }]);
  await startMatch(page, { whiteProfile: "saved" });
  await page.locator('[data-summon="mai"]').click();
  await square(page, "a2").click();
  const cutIn = page.getByRole("dialog", { name: "Mai Zenin" });
  await expect(cutIn.locator(".cinematic-mascot")).toBeVisible();
  await cutIn.click();
  await expect(page.locator(".summon-outcome")).toContainText("Mai Zenin");
  await expect(page.locator(".summon-outcome")).toContainText("No Domain Expansion");
  await expect(page.locator(".domain-layer")).toHaveCount(0);
});
