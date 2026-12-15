import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import sorcerers from "../src/data/sorcerers.json" with { type: "json" };

const portraitVariants = ["96px", "full"];

test("each roster character has compact and full-size face portraits", () => {
  const expectedFiles = sorcerers.map((sorcerer) => `${sorcerer.id}.png`).sort();

  for (const variant of portraitVariants) {
    const portraitDirectory = new URL(`../src/assets/sorcerer-faces/${variant}/`, import.meta.url);
    const portraitFiles = readdirSync(portraitDirectory)
      .filter((file) => file.endsWith(".png"))
      .sort();

    assert.deepEqual(portraitFiles, expectedFiles, `${variant} portrait set should match the roster`);
  }
});
