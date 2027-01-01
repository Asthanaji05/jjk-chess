import { expect, test } from "@playwright/test";
import { action, playMoves, seedProfiles, square, startMatch } from "./match.js";

test.use({ viewport: { width: 1440, height: 900 } });

test("history preserves the board before and after a domain-enabled move (#2)", async ({ page }) => {
  await startMatch(page);
  await playMoves(page, [
    ["d2", "d4"], ["d7", "d5"], ["b1", "c3"], ["b8", "c6"],
    ["g1", "f3"], ["g8", "f6"], ["c1", "f4"], ["c8", "f5"],
    ["e2", "e3"], ["e7", "e6"], ["f1", "e2"], ["f8", "e7"],
  ]);
  const blockedSquare = square(page, "d5");
  await square(page, "d4").click();
  await expect(blockedSquare).toHaveAccessibleName("d5, black pawn");

  await page.locator('[data-summon="mahito"]').click();
  await square(page, "d4").click();
  await expect(blockedSquare.locator(".piece")).toHaveCount(0);
  await playMoves(page, [["d4", "d5"]]);

  await page.locator('[data-history-ply="12"]').click();
  await expect(blockedSquare).toHaveAccessibleName("d5, black pawn");
  await page.locator('[data-history-ply="13"]').click();
  await expect(blockedSquare).toHaveAccessibleName("d5, white pawn");
  await action(page, "return-live-history").click();
  await playMoves(page, [["e8", "g8"]]);
  await expect(square(page, "g8")).toHaveAccessibleName("g8, black king");
});

for (const capture of ["standard", "Slaughter Demon"]) {
  test(`${capture} capture prompts cancel with Escape and Cancel, then allow confirmation (#3)`, async ({ page }) => {
    const toolCapture = capture === "Slaughter Demon";
    await startMatch(page, {
      confirmCaptures: true,
      ...(toolCapture ? { whiteTool: "slaughter-demon", whiteHost: "e2" } : {}),
    });
    const target = square(page, toolCapture ? "e6" : "d5");
    await playMoves(page, [["e2", "e4"], toolCapture ? ["e7", "e6"] : ["d7", "d5"]]);
    if (toolCapture) {
      await page.locator(".cursed-tool-section summary").click();
      await page.locator('[data-tool-activation="e4"]').click();
    } else {
      await square(page, "e4").click();
    }
    const prompt = page.locator(".capture-confirmation-dialog");
    for (const cancel of [() => page.keyboard.press("Escape"), () => action(page, "cancel-capture").click()]) {
      await target.click();
      await expect(prompt).toBeVisible();
      await cancel();
      await expect(prompt).toHaveCount(0);
      await expect(target).toBeFocused();
      await expect(target).toHaveAccessibleName(/black pawn/);
    }
    await target.click();
    await action(page, "confirm-capture").click();
    if (toolCapture) {
      await expect(target.locator(".piece")).toHaveCount(0);
      await expect(square(page, "e4")).toHaveAccessibleName("e4, white pawn");
    } else {
      await expect(target).toHaveAccessibleName("d5, white pawn");
    }
  });
}

test("switching saved and legacy profiles preserves each avatar (#4)", async ({ page }) => {
  const roster = ["gojo", "naoya", "yuki", "sukuna", "yuta", "kenjaku", "hakari", "mahito"];
  await seedProfiles(page, [
    { id: "alpha", name: "Alpha", avatar: "sukuna", roster },
    { id: "beta", name: "Beta", avatar: "mahito", roster },
    { id: "legacy", name: "Legacy", roster },
  ]);
  await page.goto("/");
  await action(page, "begin-setup").click();
  const select = page.locator('[data-profile-select="w"]');
  const avatar = page.locator('[data-avatar-color="w"][aria-checked="true"]');
  await select.selectOption("alpha");
  await expect(avatar).toHaveAttribute("data-avatar-pick", "sukuna");
  await page.locator('[data-avatar-color="w"][data-avatar-pick="yuki"]').click();
  await select.selectOption("beta");
  await expect(avatar).toHaveAttribute("data-avatar-pick", "mahito");
  await action(page, "save-profile").click();
  await select.selectOption("legacy");
  await expect(avatar).toHaveAttribute("data-avatar-pick", "gojo");
  await select.selectOption("beta");
  await select.selectOption("");
  await expect(avatar).toHaveAttribute("data-avatar-pick", "gojo");
  await select.selectOption("alpha");
  await expect(avatar).toHaveAttribute("data-avatar-pick", "yuki");
  await select.selectOption("beta");
  await expect(avatar).toHaveAttribute("data-avatar-pick", "mahito");
});

test("summon expiry preserves an open rules dialog and restores the selected piece art (#6)", async ({ page }) => {
  await startMatch(page, { pieceStyle: "neo" });
  await playMoves(page, [["e2", "e4"], ["d7", "d5"], ["e4", "d5"], ["d8", "d5"]]);
  const piece = square(page, "h1").locator(".piece");
  const restingArt = await piece.getAttribute("src");
  await page.locator('[data-summon="mahito"]').click();
  await square(page, "a2").click();
  await expect(piece).not.toHaveAttribute("src", restingArt);
  await action(page, "rules").click();
  const dialog = page.getByRole("dialog", { name: "How to play" });
  const close = dialog.getByRole("button", { name: "Close rules" });
  await expect(close).toBeFocused();
  await expect(page.locator(".summon-reveal")).toHaveCount(0, { timeout: 6_000 });
  await expect(page.locator(".special-event-3d")).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await expect(close).toBeFocused();
  await expect(piece).toHaveAttribute("src", restingArt);
});

test("cursed-tool event expiry keeps keyboard focus on the board (#6)", async ({ page }) => {
  await startMatch(page, { whiteTool: "slaughter-demon", whiteHost: "e2" });
  await playMoves(page, [["e2", "e4"], ["e7", "e6"]]);
  await page.locator(".cursed-tool-section summary").click();
  await page.locator('[data-tool-activation="e4"]').click();
  await square(page, "e6").click();
  await expect(page.locator(".special-event-3d")).toBeVisible();
  await square(page, "e4").press("Enter");
  await expect(square(page, "e4")).toBeFocused();
  await expect(page.locator(".special-event-3d")).toHaveCount(0, { timeout: 6_000 });
  await expect(square(page, "e4")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(square(page, "e5")).toBeFocused();
});

test("a finished match opens results and is available in the local archive", async ({ page }) => {
  await startMatch(page);
  await playMoves(page, [["f2", "f3"], ["e7", "e5"], ["g2", "g4"]]);
  await square(page, "d8").click();
  await square(page, "h4").click();
  await expect(page.getByRole("heading", { name: "Checkmate" })).toBeVisible();
  await action(page, "match-history").click();
  await expect(page.locator(".saved-match")).toHaveCount(1);
  await page.locator(".saved-match details summary").click();
  await expect(page.locator(".saved-match details")).toContainText("Qh4#");
});
