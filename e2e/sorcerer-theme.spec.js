import { expect, test } from "@playwright/test";
import { action, expectBoardFitsViewport, playMoves, seedProfiles, square, startMatch } from "./match.js";

test("the board tracks Gojo and Sukuna’s hosts before the two-second cut-in", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await startMatch(page, { flip: true, pieceStyle: "neo" });
  await expect(page.locator(".roster-card .roster-crest .crest")).toHaveCount(8);
  await expect(page.locator('[data-summon="gojo"] .roster-ce-cost')).toHaveText("9 CE");
  await playMoves(page, [
    ["e2", "e4"], ["d7", "d5"], ["e4", "d5"], ["d8", "d5"],
    ["b1", "c3"], ["d5", "d6"], ["d2", "d4"], ["g8", "f6"],
  ]);
  await page.clock.install({ time: new Date("2026-09-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-09-01T00:00:01Z"));
  const boardSlot = page.locator(".board-slot");
  const boardFrame = page.locator(".board-frame");
  for (const [id, host, title, name, color] of [
    ["gojo", "a2", "Unlimited Void", "五条 悟", "#63b8ff"],
    ["sukuna", "a7", "Malevolent Shrine", "両面 宿儺", "#ff5d68"],
  ]) {
    const restingArt = await square(page, host).locator(".piece").getAttribute("src");
    await page.locator(`[data-summon="${id}"]`).click();
    await square(page, host).click();
    const cinematic = page.getByRole("dialog", { name: title });
    await expect(cinematic).toHaveCount(0);
    await expect(page.locator(".app-shell")).toHaveAttribute("inert", "");
    await expect(boardSlot).toHaveClass(/summon-focus/);
    await expect(boardFrame).toHaveCSS("transform", /^matrix3d/);
    const focused = square(page, host);
    await expect(focused).toHaveClass(/summon-host-focus/);
    await expect(focused.locator(".summon-glass")).toHaveCount(1);
    await expect(focused.locator(".summon-sparks i")).toHaveCount(8);
    const beam = focused.locator(".summon-beam");
    await expect(beam).toHaveCSS("animation-delay", "0.48s");
    if (id === "gojo") {
      const flash = await beam.evaluate((element) => {
        const [animation] = element.getAnimations();
        const { delay, duration } = animation.effect.getComputedTiming();
        animation.pause();
        animation.currentTime = delay + duration * 0.45;
        const { opacity, transform } = getComputedStyle(element);
        animation.play();
        return [Number(opacity), new DOMMatrix(transform).d];
      });
      expect(flash[0]).toBeGreaterThan(0.8);
      expect(flash[1]).toBeGreaterThan(0.8);
    }
    const pivot = await boardSlot.evaluate((slot) => {
      const [x, y] = slot.style.getPropertyValue("--summon-pivot").split(" ").map(Number.parseFloat);
      const frame = slot.querySelector(".board-frame");
      return [x > frame.offsetWidth / 2, y > frame.offsetHeight / 2];
    });
    expect(pivot).toEqual([id === "sukuna", true]);
    await page.clock.runFor(699);
    await expect(cinematic).toHaveCount(0);
    await page.clock.runFor(1);
    await expect(cinematic).toBeVisible();
    await expect(page.locator(`.domain-crest[data-crest="${id}"] .crest`)).toHaveCSS("fill", "none");
    await expect(cinematic.getByRole("button")).toHaveCount(0);
    await expect(cinematic.locator(".cinematic-name-ja")).toHaveText(name);
    await expect(cinematic.locator(".cinematic-kanji")).toHaveText("領域展開");
    await expect(cinematic.locator(`.cinematic-watermark[data-crest="${id}"] .crest`)).toHaveCount(1);
    await expect(cinematic.locator(`.cinematic-card-crest[data-crest="${id}"] .crest`)).toHaveCSS("fill", "none");
    await expect(cinematic.locator(".cinematic-card-cost")).toHaveText(id === "gojo" ? "9 CE" : "10 CE");
    await expect(cinematic.locator(".cinematic-card-title")).toHaveText(id === "gojo" ? "Limitless & Six Eyes" : "King of Curses");
    await expect(cinematic.locator(".cinematic-marquee-track")).toHaveCount(2);
    await expect(cinematic.locator(".cinematic-marquee-track").first()).toHaveCSS("animation-name", "summon-marquee");
    await expect(cinematic.locator(".cinematic-marquee-track").last()).toHaveCSS("animation-direction", "reverse");
    await expect(cinematic.locator(".cinematic-card")).toHaveCSS("animation-name", "cinematic-card-flight");
    await expect(cinematic.locator(".cinematic-impact")).toHaveCSS("animation-delay", "0.54s");
    await expect(cinematic.locator(".cinematic-type-burst span")).toHaveCount(3);
    await expect(cinematic.locator(".cinematic-mascot")).toHaveCSS("animation-delay", "0.98s");
    if (id === "gojo") {
      const motion = await cinematic.evaluate((dialog) => {
        const stage = dialog.querySelector(".cinematic-stage");
        const card = dialog.querySelector(".cinematic-card");
        const [flight] = card.getAnimations();
        const duration = flight.effect.getComputedTiming().duration;
        flight.pause();
        flight.currentTime = duration;
        const restingCard = card.getBoundingClientRect();
        const s = stage.getBoundingClientRect();
        const host = document.querySelector(".summon-host-focus").getBoundingClientRect();
        flight.currentTime = 0;
        const launch = new DOMMatrix(getComputedStyle(card).transform);
        const launchGap = Math.hypot(
          restingCard.left + restingCard.width / 2 + launch.m41 - (host.left + host.width / 2),
          restingCard.top + restingCard.height / 2 + launch.m42 - Math.min(host.bottom, s.bottom - 24),
        );
        flight.currentTime = duration * 0.15;
        const flipsIn3D = !new DOMMatrix(getComputedStyle(card).transform).is2D;
        flight.currentTime = duration * 0.57;
        const c = card.getBoundingClientRect();
        const centerGap = Math.hypot(
          c.left + c.width / 2 - s.left - s.width / 2,
          c.top + c.height / 2 - s.top - s.height / 2,
        );
        const matrix = new DOMMatrix(getComputedStyle(card).transform);
        const flat = [matrix.m12, matrix.m21, matrix.m13, matrix.m23, matrix.m31, matrix.m32]
          .every((value) => Math.abs(value) < 0.001);
        flight.play();

        const echo = dialog.querySelector(".cinematic-type-burst span");
        const [bang] = echo.getAnimations();
        const { delay, duration: echoDuration } = bang.effect.getComputedTiming();
        bang.pause();
        const sample = (progress) => {
          bang.currentTime = delay + echoDuration * progress;
          const style = getComputedStyle(echo);
          return { scale: new DOMMatrix(style.transform).a, opacity: Number(style.opacity) };
        };
        const early = sample(0.23);
        const late = sample(0.74);
        bang.play();
        return { launchGap, flipsIn3D, flat, centerGap, early, late };
      });
      expect(motion.launchGap).toBeLessThan(3);
      expect(motion.flipsIn3D).toBe(true);
      expect(motion.centerGap).toBeLessThan(3);
      expect(motion.flat).toBe(true);
      expect(motion.late.scale).toBeGreaterThan(motion.early.scale);
      expect(motion.late.opacity).toBeLessThan(motion.early.opacity);
      await expect(cinematic.locator(".cinematic-type-burst span").first()).toHaveCSS("opacity", "0");
      await expect(cinematic.locator(".cinematic-type-burst span").last()).toHaveCSS("opacity", "0");
      await expect(cinematic.getByRole("heading", { name: title })).toBeVisible();
    }
    await expect.poll(() => cinematic.evaluate((dialog) =>
      getComputedStyle(dialog).getPropertyValue("--sorcerer-color").trim())).toBe(color);
    if (id === "gojo") {
      await page.clock.runFor(1999);
      await expect(cinematic).toBeVisible();
      await page.clock.runFor(1);
      await expect(cinematic).toHaveCount(0);
      await expect(square(page, host)).toBeFocused();
    } else {
      await page.keyboard.press("Escape");
      await expect(cinematic).toHaveCount(0);
      await expect(square(page, host)).toBeFocused();
    }
    await expect(boardSlot).not.toHaveClass(/summon-focus/);
    await expect(boardFrame).toHaveCSS("transform", "none");
    await expect(focused.locator(".summon-host-light")).toHaveCount(0);
    await expect(focused.locator(".piece")).toHaveAttribute("src", restingArt);
    await expect(focused).toHaveAccessibleName(/sorcerer hosted/);
    await expect(focused.locator(".domain-layer")).toHaveCount(1);
    await expectBoardFitsViewport(page);
    if (id === "gojo") await playMoves(page, [["g1", "f3"]]);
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
    await expect(page.locator(".board-slot")).not.toHaveClass(/summon-focus/);
    await expect(page.locator(".summon-host-light")).toHaveCount(0);
    const cinematic = page.getByRole("dialog", { name: "Mai Zenin" });
    await expect(cinematic).toBeVisible();
    await expect(cinematic.locator(".cinematic-kanji")).toHaveText("召喚");
    const duration = await cinematic.locator(".cinematic-mascot").evaluate((image) =>
      Number.parseFloat(getComputedStyle(image).animationDuration));
    expect(duration).toBeLessThan(0.001);
    await expect(cinematic.locator(".cinematic-marquee-track").first()).toHaveCSS("animation-name", "none");
    await expect(cinematic.locator(".cinematic-card")).toHaveCSS("animation-name", "none");
    await expect(cinematic.locator(".cinematic-type-burst")).toBeHidden();
    await expect(cinematic).toContainText("No Domain Expansion");
    await page.setViewportSize({ width: 667, height: 375 });
    await expect(cinematic.getByRole("heading", { name: "Mai Zenin" })).toBeInViewport();
    await cinematic.tap();
    await expect(cinematic).toHaveCount(0);
    await expectBoardFitsViewport(page);
    await expect(page.locator(".domain-layer")).toHaveCount(0);
  });
});
