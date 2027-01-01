import test from "node:test";
import assert from "node:assert/strict";
import { squareInArrowDirection } from "../src/boardNavigation.js";

test("arrow directions follow the board orientation", () => {
  for (const [key, white, black] of [
    ["ArrowLeft", "c4", "e4"],
    ["ArrowRight", "e4", "c4"],
    ["ArrowUp", "d5", "d3"],
    ["ArrowDown", "d3", "d5"],
  ]) {
    assert.equal(squareInArrowDirection("d4", key, false), white);
    assert.equal(squareInArrowDirection("d4", key, true), black);
  }
});

test("arrow navigation stops at the edges in either orientation", () => {
  for (const [corner, keys] of [
    ["a1", ["ArrowLeft", "ArrowDown"]],
    ["h8", ["ArrowRight", "ArrowUp"]],
  ]) {
    for (const key of keys) assert.equal(squareInArrowDirection(corner, key, false), null);
    for (const key of keys) assert.equal(squareInArrowDirection(corner === "a1" ? "h8" : "a1", key, true), null);
  }
  assert.equal(squareInArrowDirection("d4", "Enter", false), null);
});
