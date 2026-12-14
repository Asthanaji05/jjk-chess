import test from "node:test";
import assert from "node:assert/strict";
import { createGame, legalMoves, movePiece, summonSorcerer } from "../src/game.js";
import sorcerers from "../src/data/sorcerers.json" with { type: "json" };

test("a standard legal move advances the turn and awards one cursed energy", () => {
  const game = createGame();
  assert.equal(legalMoves(game, "e2").some((move) => move.to === "e4"), true);

  const result = movePiece(game, "e2", "e4");

  assert.equal(result.ok, true);
  assert.equal(game.ce.w, 1);
  assert.equal(game.chess.turn(), "b");
});

test("an illegal move does not change the board or energy", () => {
  const game = createGame();

  const result = movePiece(game, "e2", "e5");

  assert.equal(result.ok, false);
  assert.equal(game.ce.w, 0);
  assert.equal(game.chess.turn(), "w");
});

test("a summon costs CE, hosts a non-king piece, and keeps the turn", () => {
  const game = createGame();
  const sorcerer = game.roster.w[0];
  game.ce.w = sorcerer.cost;

  const result = summonSorcerer(game, sorcerer.id, "e2");

  assert.equal(result.ok, true);
  assert.equal(game.ce.w, 0);
  assert.equal(game.hosts.e2.id, sorcerer.id);
  assert.equal(game.chess.turn(), "w");
  assert.equal(game.summonedThisTurn, true);
});

test("a king cannot be selected as a sorcerer host", () => {
  const game = createGame();
  const sorcerer = game.roster.w[0];
  game.ce.w = sorcerer.cost;

  const result = summonSorcerer(game, sorcerer.id, "e1");

  assert.equal(result.ok, false);
  assert.equal(game.hosts.e1, undefined);
  assert.equal(game.ce.w, sorcerer.cost);
});

test("a domain can remove a nearby non-king target without ending the turn", () => {
  const game = createGame();
  const sorcerer = sorcerers.find((item) => item.id === "higuruma");
  game.roster.w = [sorcerer];
  game.ce.w = sorcerer.cost;
  game.chess.load("4k3/8/8/8/8/4p3/4P3/4K3 w - - 0 1");

  const result = summonSorcerer(game, sorcerer.id, "e2");

  assert.equal(result.ok, true);
  assert.equal(game.chess.get("e3"), undefined);
  assert.equal(game.chess.turn(), "w");
});
