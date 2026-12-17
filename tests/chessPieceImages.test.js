import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const colors = ["w", "b"];
const types = ["p", "r", "n", "b", "q", "k"];
const styles = ["neo", "wood"];
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

test("each bundled chess-piece set has a valid PNG for every color and piece", () => {
  for (const style of styles) {
    for (const color of colors) {
      for (const type of types) {
        const file = new URL(`../src/assets/chess-pieces/${style}/${color}${type}.png`, import.meta.url);
        const image = readFileSync(file);
        assert.deepEqual(image.subarray(0, pngSignature.length), pngSignature, `${style}/${color}${type}.png should be a PNG`);
      }
    }
  }
});

test("the 3D Staunton moment-art set has a valid PNG for every color and piece", () => {
  for (const color of colors) {
    for (const type of types) {
      const file = new URL(`../src/assets/chess-pieces/3d-staunton/${color}${type}.png`, import.meta.url);
      const image = readFileSync(file);
      assert.deepEqual(image.subarray(0, pngSignature.length), pngSignature, `3d-staunton/${color}${type}.png should be a PNG`);
    }
  }
});
