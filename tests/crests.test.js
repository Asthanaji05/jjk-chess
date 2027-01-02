import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import sorcerers from "../src/data/sorcerers.json" with { type: "json" };

const crestDirectory = new URL("../src/assets/sorcerers-crests/", import.meta.url);
const crestFiles = readdirSync(crestDirectory).filter((file) => file.endsWith(".svg"));

test("each roster character has a dedicated outline crest tinted by currentColor", () => {
  const expectedFiles = sorcerers.map((sorcerer) => `${sorcerer.id}.svg`).sort();
  assert.deepEqual(crestFiles.sort(), expectedFiles);

  for (const file of crestFiles) {
    const svg = readFileSync(new URL(file, crestDirectory), "utf8");
    assert.match(svg, /<svg [^>]*\bfill="none"/, `${file} must default to a transparent fill`);
    assert.match(svg, /<svg [^>]*\bstroke="currentColor"/, `${file} must inherit its sorcerer's stroke color`);
    for (const [, fill] of svg.matchAll(/\bfill="([^"]+)"/g)) assert.equal(fill, "none", file);
    for (const [, stroke] of svg.matchAll(/\bstroke="([^"]+)"/g)) assert.equal(stroke, "currentColor", file);
  }
});
