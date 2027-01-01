import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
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

test("landing mascot variants preserve transparency within their transfer budgets", () => {
  for (const [width, byteBudget] of [[480, 130 * 1024], [960, 350 * 1024]]) {
    let totalBytes = 0;
    for (const id of ["gojo", "sukuna"]) {
      const asset = readFileSync(new URL(`../src/assets/jujutsu-mascots/landing/${id}-${width}.webp`, import.meta.url));
      assert.equal(asset.toString("ascii", 0, 4), "RIFF");
      assert.equal(asset.toString("ascii", 8, 16), "WEBPVP8X");
      assert.ok(asset[20] & 0x10, "WebP has an alpha channel");
      assert.equal(asset.readUIntLE(24, 3) + 1, width);
      assert.equal(asset.readUIntLE(27, 3) + 1, width * 4 / 3);
      totalBytes += asset.length;
    }
    assert.ok(totalBytes <= byteBudget, `${width}px landing mascots used ${totalBytes} bytes`);
  }
});
