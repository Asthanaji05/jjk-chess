import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import sorcerers from "../src/data/sorcerers.json" with { type: "json" };

const portraitVariants = ["96px", "full"];

test("each roster character has compact and full-size face portraits", () => {
  const expectedFiles = sorcerers.map((sorcerer) => `${sorcerer.id}.png`).sort();
  const portraitSets = [];

  for (const variant of portraitVariants) {
    const portraitDirectory = new URL(`../src/assets/sorcerer-faces/${variant}/`, import.meta.url);
    const portraitFiles = readdirSync(portraitDirectory)
      .filter((file) => file.endsWith(".png"))
      .sort();
    portraitSets.push(portraitFiles);

    for (const expectedFile of expectedFiles) {
      assert.ok(portraitFiles.includes(expectedFile), `${variant} portraits should include ${expectedFile}`);
    }
  }

  assert.deepEqual(portraitSets[0], portraitSets[1], "compact and full-size portrait sets should match");
});
