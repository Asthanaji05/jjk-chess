import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import sorcerers from "../src/data/sorcerers.json" with { type: "json" };

const crestDirectory = new URL("../src/assets/sorcerers-crests/", import.meta.url);
const crestFiles = readdirSync(crestDirectory).filter((file) => file.endsWith(".svg"));

test("each roster character has a dedicated colorable SVG crest", () => {
  const expectedFiles = sorcerers.map((sorcerer) => `${sorcerer.id}.svg`).sort();
  assert.deepEqual(crestFiles.sort(), expectedFiles);

  for (const file of crestFiles) {
    const svg = readFileSync(new URL(file, crestDirectory), "utf8");
    assert.match(svg, /fill="currentColor"/, `${file} should inherit its sorcerer's color`);
  }
});
