import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const modelPath = new URL("../src/assets/chess_pieces.glb", import.meta.url);
const expectedPieces = ["pawn", "rook", "knight", "bishop", "queen", "king"];

test("prepared chess piece GLB contains named light and dark pieces with attribution", () => {
  const glb = readFileSync(modelPath);
  assert.equal(glb.toString("ascii", 0, 4), "glTF");
  assert.equal(glb.readUInt32LE(4), 2);
  assert.equal(glb.readUInt32LE(8), glb.length);

  const jsonLength = glb.readUInt32LE(12);
  assert.equal(glb.toString("ascii", 16, 20), "JSON");
  const model = JSON.parse(glb.toString("utf8", 20, 20 + jsonLength));
  const nodeNames = model.nodes.map((node) => node.name).sort();
  const expectedNames = ["white", "black"]
    .flatMap((color) => expectedPieces.map((piece) => `${color}_${piece}`))
    .sort();

  assert.deepEqual(nodeNames, expectedNames);
  assert.deepEqual(model.materials.map((material) => material.name), ["white", "black"]);
  assert.match(model.asset.copyright, /CC-BY-4\.0/);
  assert.equal(model.asset.extras.unit, "1.0 = one board square");

  const binaryHeaderOffset = 20 + jsonLength;
  const binaryLength = glb.readUInt32LE(binaryHeaderOffset);
  assert.equal(glb.toString("ascii", binaryHeaderOffset + 4, binaryHeaderOffset + 8), "BIN\0");
  assert.equal(binaryHeaderOffset + 8 + binaryLength, glb.length);
  assert.equal(model.buffers[0].byteLength, binaryLength);
});
