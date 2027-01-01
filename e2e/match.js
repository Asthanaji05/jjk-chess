import { expect } from "@playwright/test";

export const action = (page, name) => page.locator(`[data-action="${name}"]`).first();
export const square = (page, id) => page.locator(`[data-square="${id}"]`);

export async function playMoves(page, moves) {
  for (const [from, to] of moves) {
    await square(page, from).click();
    await square(page, to).click();
    await expect(square(page, from).locator(".piece")).toHaveCount(0);
    await expect(square(page, to).locator(".piece")).toBeVisible();
  }
}

export async function enterMatch(page, { flip = false } = {}) {
  await action(page, "begin-match").click();
  await page.locator("[data-match-flip]").setChecked(flip);
  await action(page, "confirm-match-start").click();
  await expect(page.getByRole("group", { name: "Chess board" })).toBeVisible();
}

export async function startMatch(page, { confirmCaptures = false, pieceStyle, flip, whiteTool, whiteHost, whiteProfile } = {}) {
  // This leaves the original roster order intact, so Mahito and Yuki are always available.
  await page.addInitScript(() => { Math.random = () => 0.999999; });
  await page.goto("/");
  if (confirmCaptures || pieceStyle) {
    await action(page, "settings").click();
    if (confirmCaptures) await page.locator('[data-setting="confirmCaptures"]').check();
    if (pieceStyle) await page.locator('[data-setting="pieceStyle"]').selectOption(pieceStyle);
    await action(page, "close-auxiliary").click();
  }
  await action(page, "begin-setup").click();
  if (whiteProfile) await page.locator('[data-profile-select="w"]').selectOption(whiteProfile);
  for (const player of ["w", "b"]) {
    await action(page, "setup-next").click();
    await action(page, "setup-next").click();
    if (player === "w" && whiteTool) {
      await page.locator('[data-setup-tool="w"]').selectOption(whiteTool);
      await page.locator('[data-setup-tool-host="w"]').selectOption(whiteHost);
    }
    await action(page, "setup-next").click();
  }
  await enterMatch(page, { flip });
}

export async function seedProfiles(page, profiles) {
  await page.addInitScript((fixtures) => {
    const key = "cursed-clash.local-profiles.v1";
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify(fixtures.map((profile) => ({
      stats: { matches: 0, wins: 0, losses: 0, draws: 0, captures: 0, summons: 0, moves: 0, checkmates: 0 },
      mastery: {},
      achievements: [],
      ...profile,
    }))));
  }, profiles);
}

export async function expectBoardFitsViewport(page) {
  await expect.poll(() => page.evaluate(() => {
    const root = document.scrollingElement;
    const boxes = [...document.querySelectorAll(".board, .player-dock .energy-block")];
    return {
      overflow: [root.scrollWidth - root.clientWidth, root.scrollHeight - root.clientHeight],
      scroll: [scrollX, scrollY],
      visible: boxes.filter((node) => {
        const { left, top, right, bottom } = node.getBoundingClientRect();
        return left >= -1 && top >= -1 && right <= innerWidth + 1 && bottom <= innerHeight + 1;
      }).length,
    };
  })).toEqual({ overflow: [0, 0], scroll: [0, 0], visible: 3 });
}
