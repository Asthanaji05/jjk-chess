import test from "node:test";
import assert from "node:assert/strict";
import sorcerers from "../src/data/sorcerers.json" with { type: "json" };

const expectedCharacters = [
  [3, "Choso"],
  [10, "Toji Fushiguro"],
  [13, "Smallpox Deity"],
  [51, "Kenjaku"],
  [59, "Dagon"],
  [63, "Hanami"],
  [64, "Jogo"],
  [66, "Mahito"],
  [76, "Yorozu"],
  [79, "Hiromi Higuruma"],
  [92, "Sukuna"],
  [99, "Aoi Todo"],
  [100, "Yoshinobu Gakuganji"],
  [106, "Mai Zenin"],
  [108, "Nobara Kugisaki"],
  [110, "Kinji Hakari"],
  [111, "Panda"],
  [112, "Toge Inumaki"],
  [113, "Kento Nanami"],
  [114, "Yuta Okkotsu"],
  [115, "Maki Zenin"],
  [116, "Yuji Itadori"],
  [120, "Atsuya Kusakabe"],
  [121, "Megumi Fushiguro"],
  [122, "Satoru Gojo"],
  [123, "Yuki Tsukumo"],
  [125, "Naoya Zenin"]
];

test("the game roster includes every character from the source character data", () => {
  const actual = sorcerers.map(({ sourceId, name }) => [sourceId, name]).sort((a, b) => a[0] - b[0]);
  assert.deepEqual(actual, expectedCharacters);
});

test("each character has optional domain data and a special-move list", () => {
  for (const sorcerer of sorcerers) {
    assert.ok(Array.isArray(sorcerer.specialMoves), `${sorcerer.name} should have a specialMoves array`);
    assert.ok(sorcerer.domain === undefined || typeof sorcerer.domain.name === "string");
    for (const move of sorcerer.specialMoves) {
      assert.equal(typeof move.splMoveKey, "string", `${sorcerer.name}'s ${move.name} should have a splMoveKey`);
    }
  }
});
