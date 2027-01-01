import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  createGame,
  cursedToolCaptureTargets,
  legalMoves,
  movePiece,
  positionAfterPly,
  reverseCursedTechniqueTargets,
  summonSorcerer,
  useCursedToolActivation,
  useReverseCursedTechnique,
  useSpecialMove,
} from "../src/game.js";
import cursedTools from "../src/data/cursedTools.json" with { type: "json" };
import sorcerers from "../src/data/sorcerers.json" with { type: "json" };

test("cursed-tool definitions have unique IDs, valid artwork, and structured effects", () => {
  const ids = cursedTools.map((tool) => tool.id);

  assert.equal(new Set(ids).size, ids.length, "weapon IDs should be unique");
  assert.equal(cursedTools.length, 10, "all ten documented cursed tools should be defined");

  for (const tool of cursedTools) {
    assert.match(tool.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `${tool.id} should use a stable kebab-case ID`);
    assert.ok(tool.name.length > 0, `${tool.id} should have a display name`);
    assert.ok(["active", "core-rule", "deferred"].includes(tool.implementationStatus), `${tool.id} should document its current implementation status`);
    assert.ok(existsSync(new URL(`../${tool.asset}`, import.meta.url)), `${tool.id} artwork should exist`);
    assert.ok(Array.isArray(tool.effects) && tool.effects.length > 0, `${tool.id} should define its intended effects`);

    for (const effect of tool.effects) {
      assert.ok(effect.trigger.length > 0, `${tool.id} effects should have a trigger`);
      assert.ok(effect.type.length > 0, `${tool.id} effects should have a type`);
    }
  }
});

test("game creation validates and places each player's starting cursed-tool host", () => {
  const game = createGame({
    tools: {
      w: { id: "playful-cloud", square: "e2" },
      b: { id: "ratio-blade", square: "d7" },
    },
  });

  assert.deepEqual(game.toolHosts.e2, { id: "playful-cloud", color: "w" });
  assert.deepEqual(game.toolHosts.d7, { id: "ratio-blade", color: "b" });
  assert.throws(() => createGame({ tools: { w: { id: "playful-cloud", square: "e1" } } }), /Invalid White cursed-tool loadout/);
});

test("a cursed tool follows its host and grants Playful Cloud CE on a chess capture", () => {
  const game = createGame({ tools: { w: { id: "playful-cloud", square: "a1" } } });
  game.chess.load("7k/8/8/8/8/p7/8/R3K3 w - - 0 1");

  const result = movePiece(game, "a1", "a3");

  assert.equal(result.ok, true);
  assert.deepEqual(game.toolHosts.a3, { id: "playful-cloud", color: "w" });
  assert.equal(game.toolHosts.a1, undefined);
  assert.equal(game.ce.w, 9);
});

test("cursed tools follow a rook through castling", () => {
  const game = createGame({ tools: { w: { id: "playful-cloud", square: "h1" } } });
  game.chess.load("4k3/8/8/8/8/8/8/4K2R w K - 0 1");

  assert.equal(movePiece(game, "e1", "g1").ok, true);

  assert.deepEqual(game.toolHosts.f1, { id: "playful-cloud", color: "w" });
  assert.equal(game.toolHosts.h1, undefined);
});

test("Ratio Blade grants its bonus only for pawn and bishop captures", () => {
  const pawnCapture = createGame({ tools: { w: { id: "ratio-blade", square: "a1" } } });
  pawnCapture.chess.load("7k/8/8/8/8/p7/8/R3K3 w - - 0 1");
  assert.equal(movePiece(pawnCapture, "a1", "a3").ok, true);
  assert.equal(pawnCapture.ce.w, 8);

  const knightCapture = createGame({ tools: { w: { id: "ratio-blade", square: "a1" } } });
  knightCapture.chess.load("7k/8/8/8/8/n7/8/R3K3 w - - 0 1");
  assert.equal(movePiece(knightCapture, "a1", "a3").ok, true);
  assert.equal(knightCapture.ce.w, 7);
});

test("Chain of a Thousand Miles pulls a safe nearby enemy piece toward its wielder", () => {
  const game = createGame({ tools: { w: { id: "chain-of-a-thousand-miles", square: "a1" } } });
  game.chess.load("7k/8/8/8/3n4/p7/8/R3K3 w - - 0 1");

  const result = movePiece(game, "a1", "a3");

  assert.equal(result.ok, true);
  assert.equal(game.chess.get("d4"), undefined);
  assert.deepEqual(game.chess.get("c3"), { type: "n", color: "b" });
  assert.equal(positionAfterPly(game, 1).fen(), game.chess.fen());
  assert.notEqual(result.move.after, game.moveHistory[0].fen);
});

test("Black Rope cancels enemy domains and their sourced freezes, not unrelated freezes", () => {
  const game = createGame({ tools: { w: { id: "black-rope", square: "a1" } } });
  game.chess.load("7k/8/8/8/8/p7/8/R3K3 w - - 0 1");
  game.zones = [{ owner: "b", id: "gojo", center: "e4", expiresAfter: 2 }];
  game.frozen.e4 = { color: "b", throughMove: 1, sourceDomain: { owner: "b", id: "gojo" } };
  game.frozen.f4 = { color: "b", throughMove: 1 };

  assert.equal(movePiece(game, "a1", "a3").ok, true);

  assert.deepEqual(game.zones, []);
  assert.equal(game.frozen.e4, undefined);
  assert.ok(game.frozen.f4);
});

test("Dragon-Bone adds CE and freezes adjacent enemy pieces for one opposing ply", () => {
  const game = createGame({ tools: { w: { id: "dragon-bone", square: "a1" } } });
  game.chess.load("7k/8/8/8/1n6/p7/8/R3K3 w - - 0 1");

  assert.equal(movePiece(game, "a1", "a3").ok, true);

  assert.equal(game.ce.w, 8);
  assert.equal(game.frozen.b4?.throughMove, game.turnMoves);
  assert.deepEqual(legalMoves(game, "b4"), []);
  assert.equal(movePiece(game, "h8", "g8").ok, true);
  assert.equal(game.frozen.b4, undefined);
});

test("a technique capture also resolves the capturing host's cursed-tool effect", () => {
  const gojo = sorcerers.find((item) => item.id === "gojo");
  const game = createGame({ tools: { w: { id: "playful-cloud", square: "e2" } } });
  game.roster.w = [gojo];
  game.used.w.push(gojo.id);
  game.hosts.e2 = { id: gojo.id, color: "w" };
  game.ce.w = 3;
  game.chess.load("4k3/8/8/8/8/4p3/4R3/4K3 w - - 0 1");

  const result = useSpecialMove(game, "e2", "gojo-hollow-purple", "e3");

  assert.equal(result.ok, true);
  assert.equal(game.ce.w, 2);
  assert.deepEqual(game.capturedPieces.w, [{ type: "p", color: "b" }]);
});

test("Slaughter Demon captures only clear two-square enemy non-king targets, once per turn", () => {
  const game = createGame({ tools: { w: { id: "slaughter-demon", square: "e2" } } });
  game.chess.load("k7/8/8/8/4p3/8/4R3/4K3 w - - 0 1");
  game.actionsSealed = true;

  assert.deepEqual(cursedToolCaptureTargets(game, "e2"), ["e4"]);
  const activation = useCursedToolActivation(game, "e2", "e4");
  assert.equal(activation.ok, true);
  assert.equal(game.chess.get("e4"), undefined);
  assert.equal(game.chess.turn(), "w");
  assert.equal(game.ce.w, 4);
  assert.equal(game.toolUsedThisTurn, true);
  assert.equal(useCursedToolActivation(game, "e2", "e4").ok, false);

  assert.equal(movePiece(game, "e2", "e3").ok, true);
  assert.equal(game.toolUsedThisTurn, false);
  assert.equal(game.actionsSealed, false);
});

test("Slaughter Demon cannot capture through a blocker or expose its king to check", () => {
  const blocked = createGame();
  blocked.chess.load("k7/8/8/8/4p3/4N3/8/4K3 w - - 0 1");
  blocked.toolHosts.e2 = { id: "slaughter-demon", color: "w" };
  blocked.weaponChoices.w = "slaughter-demon";
  assert.deepEqual(cursedToolCaptureTargets(blocked, "e2"), []);

  const exposesKing = createGame();
  exposesKing.chess.load("k6r/8/5N1p/8/8/8/8/7K w - - 0 1");
  exposesKing.toolHosts.f6 = { id: "slaughter-demon", color: "w" };
  exposesKing.weaponChoices.w = "slaughter-demon";
  assert.deepEqual(cursedToolCaptureTargets(exposesKing, "f6"), ["h8"]);

  const protectedKing = createGame();
  protectedKing.chess.load("8/8/8/8/8/2k5/8/R6K w - - 0 1");
  protectedKing.toolHosts.a1 = { id: "slaughter-demon", color: "w" };
  protectedKing.weaponChoices.w = "slaughter-demon";
  assert.deepEqual(cursedToolCaptureTargets(protectedKing, "a1"), []);
});

test("capturing a hidden cursed tool reveals it for +2 CE, blocks Zenin RCT, and restores with its host", () => {
  const game = createGame({ tools: { b: { id: "zenin-cursed-tool", square: "a7" } } });
  game.chess.load("7k/8/8/8/8/p7/8/R3K3 w - - 0 1");
  game.toolHosts.a3 = game.toolHosts.a7;
  delete game.toolHosts.a7;
  game.ce.b = 5;

  const capture = movePiece(game, "a1", "a3");
  assert.equal(capture.ok, true);
  assert.equal(game.ce.w, 9);
  assert.deepEqual(capture.toolReveal, { id: "zenin-cursed-tool", name: "Zenin Cursed Tool", gainedCe: 2, piece: { type: "p", color: "b" } });
  assert.equal(game.lastCapture.blockRCT, true);
  assert.deepEqual(reverseCursedTechniqueTargets(game, "b"), []);
  assert.match(useReverseCursedTechnique(game, "b", "a7").message, /blocks Reverse Cursed Technique/);

  const recoverable = createGame();
  recoverable.chess.load("4k3/8/8/8/8/n7/8/R3K3 w - - 0 1");
  recoverable.toolHosts.a3 = { id: "playful-cloud", color: "b" };
  recoverable.weaponChoices.b = "playful-cloud";
  recoverable.ce.b = 5;
  assert.equal(movePiece(recoverable, "a1", "a3").ok, true);
  assert.equal(useReverseCursedTechnique(recoverable, "b", "b8").ok, true);
  assert.deepEqual(recoverable.toolHosts.b8, { id: "playful-cloud", color: "b" });
});

test("Inverted Spear of Heaven bypasses the Zenin RCT effect but not the +2 CE reveal", () => {
  const game = createGame({ tools: { w: { id: "inverted-spear-of-heaven", square: "a1" } } });
  game.chess.load("7k/8/8/8/8/p7/8/R3K3 w - - 0 1");
  game.toolHosts.a3 = { id: "zenin-cursed-tool", color: "b" };
  game.weaponChoices.b = "zenin-cursed-tool";

  const capture = movePiece(game, "a1", "a3");
  assert.equal(capture.ok, true);

  assert.equal(game.ce.w, 9);
  assert.deepEqual(capture.toolReveal, { id: "zenin-cursed-tool", name: "Zenin Cursed Tool", gainedCe: 2, piece: { type: "p", color: "b" } });
  assert.equal(game.lastCapture.blockRCT, false);
});
