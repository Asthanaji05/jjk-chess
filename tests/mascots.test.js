import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import sorcerers from "../src/data/sorcerers.json" with { type: "json" };
import mascotManifest from "../src/assets/jujutsu-mascots/manifest.json" with { type: "json" };

test("the mascot manifest includes an image for every roster character", () => {
  const expectedIds = sorcerers.map((sorcerer) => sorcerer.id).sort();
  const mascotIds = mascotManifest.sorcerers.map((mascot) => mascot.id).sort();

  assert.deepEqual(mascotIds, expectedIds);
  assert.equal(mascotManifest.sorcerers_count, expectedIds.length);

  for (const mascot of mascotManifest.sorcerers) {
    assert.equal(mascot.file, `${mascot.id}.png`);
    assert.ok(existsSync(new URL(`../src/assets/jujutsu-mascots/${mascot.file}`, import.meta.url)));
    assert.equal(mascot.transparent, true);
  }
});
