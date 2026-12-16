import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import cursedTools from "../src/data/cursedTools.json" with { type: "json" };

test("cursed-tool definitions have unique IDs, valid artwork, and structured effects", () => {
  const ids = cursedTools.map((tool) => tool.id);

  assert.equal(new Set(ids).size, ids.length, "weapon IDs should be unique");
  assert.equal(cursedTools.length, 10, "all ten documented cursed tools should be defined");

  for (const tool of cursedTools) {
    assert.match(tool.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `${tool.id} should use a stable kebab-case ID`);
    assert.ok(tool.name.length > 0, `${tool.id} should have a display name`);
    assert.ok(existsSync(new URL(`../${tool.asset}`, import.meta.url)), `${tool.id} artwork should exist`);
    assert.ok(Array.isArray(tool.effects) && tool.effects.length > 0, `${tool.id} should define its intended effects`);

    for (const effect of tool.effects) {
      assert.ok(effect.trigger.length > 0, `${tool.id} effects should have a trigger`);
      assert.ok(effect.type.length > 0, `${tool.id} effects should have a type`);
    }
  }
});
