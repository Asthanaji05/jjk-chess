import test from "node:test";
import assert from "node:assert/strict";
import sorcerers from "../src/data/sorcerers.json" with { type: "json" };
import effects from "../src/data/specialMoveEffects.json" with { type: "json" };

const specialMoves = sorcerers.flatMap((sorcerer) => sorcerer.specialMoves);
const supportedGameplayEffects = new Set([
  "strike",
  "area-strike",
  "freeze",
  "area-freeze",
  "pull",
  "push",
  "swap",
  "guard",
  "guard-area",
  "focus",
  "transfigure",
]);

test("every special move has a unique key and a matching visual-effects definition", () => {
  const keys = specialMoves.map((move) => move.splMoveKey);

  assert.ok(keys.every((key) => typeof key === "string" && key.length > 0));
  assert.equal(new Set(keys).size, keys.length, "special move keys should be unique");
  assert.deepEqual(Object.keys(effects).sort(), [...keys].sort());

  for (const [key, definition] of Object.entries(effects)) {
    assert.ok(definition.animation, `${key} should define an animation type`);
    assert.ok(definition.params && typeof definition.params === "object", `${key} should define animation params`);
  }
  for (const sorcerer of sorcerers) {
    for (const move of sorcerer.specialMoves) {
      assert.ok(supportedGameplayEffects.has(move.effect), `${move.name} should have a supported gameplay effect`);
    }
  }
});

test("Gojo and Sukuna visual definitions capture the requested animation concepts", () => {
  assert.equal(effects["gojo-red"].animation, "projectile");
  assert.equal(effects["gojo-red"].params.shape, "energy-orb");
  assert.equal(effects["gojo-red"].params.color, "#ff263f");
  assert.match(effects["gojo-red"].params.path, /slow/);

  assert.equal(effects["gojo-blue"].params.color, "#168cff");
  assert.equal(effects["gojo-hollow-purple"].params.shape, "void-orb");

  assert.equal(effects["sukuna-dismantle"].animation, "slash-field");
  assert.equal(effects["sukuna-dismantle"].params.area, "domain");
  assert.ok(effects["sukuna-dismantle"].params.colors.includes("#fff4eb"));
  assert.ok(effects["sukuna-dismantle"].params.colors.includes("#ff344d"));

  assert.equal(effects["sukuna-flame-arrow"].params.shape, "flame-arrow");
  assert.equal(effects["sukuna-flame-arrow"].params.destination, "target");
});
