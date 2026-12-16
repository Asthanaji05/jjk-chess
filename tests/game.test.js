import test from "node:test";
import assert from "node:assert/strict";
import { createGame, legalMoves, movePiece, randomSorcererRoster, summonSorcerer } from "../src/game.js";
import sorcerers from "../src/data/sorcerers.json" with { type: "json" };

test("game creation uses chosen rosters and random rosters contain eight unique characters", () => {
  const whiteRoster = sorcerers.slice(0, 8);
  const blackRoster = sorcerers.slice(4, 12);
  const game = createGame({ w: whiteRoster, b: blackRoster });

  assert.deepEqual(game.roster.w.map(({ id }) => id), whiteRoster.map(({ id }) => id));
  assert.deepEqual(game.roster.b.map(({ id }) => id), blackRoster.map(({ id }) => id));
  assert.notEqual(game.roster.w, whiteRoster);

  const randomRoster = randomSorcererRoster();
  assert.equal(randomRoster.length, 8);
  assert.equal(new Set(randomRoster.map(({ id }) => id)).size, 8);
});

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

test("a promotion requires a choice and accepts each legal promotion piece", () => {
  for (const promotion of ["q", "r", "b", "n"]) {
    const game = createGame();
    game.chess.load("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");

    const awaitingChoice = movePiece(game, "a7", "a8");

    assert.equal(awaitingChoice.promotionRequired, true);
    assert.deepEqual([...awaitingChoice.promotions].sort(), ["b", "n", "q", "r"]);
    assert.equal(game.chess.get("a7").type, "p");
    assert.equal(game.chess.get("a8"), undefined);

    const result = movePiece(game, "a7", "a8", promotion);

    assert.equal(result.ok, true);
    assert.deepEqual(game.chess.get("a8"), { type: promotion, color: "w" });
    assert.equal(game.chess.turn(), "b");
  }
});

test("a chess.js fifty-move draw is reported with its reason", () => {
  const game = createGame();
  game.chess.load("7k/8/8/8/8/8/8/K6R w - - 99 50");

  const result = movePiece(game, "h1", "g1");

  assert.equal(result.ok, true);
  assert.equal(game.chess.isGameOver(), true);
  assert.equal(game.message, "Draw by the 50-move rule");
});

test("insufficient material after a capture is reported as a draw", () => {
  const game = createGame();
  game.chess.load("7k/8/8/8/8/8/1n6/KB6 w - - 0 1");

  const result = movePiece(game, "a1", "b2");

  assert.equal(result.ok, true);
  assert.equal(game.chess.isInsufficientMaterial(), true);
  assert.equal(game.message, "Draw by insufficient material");
  assert.deepEqual(game.capturedPieces.w, [{ type: "n", color: "b" }]);
});

test("en passant captures are attributed and recorded for the moving player", () => {
  const game = createGame();
  game.chess.load("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");

  const result = movePiece(game, "e5", "d6");

  assert.equal(result.ok, true);
  assert.deepEqual(result.capturedPiece, { type: "p", color: "b" });
  assert.deepEqual(game.capturedPieces.w, [{ type: "p", color: "b" }]);
  assert.equal(game.chess.get("d5"), undefined);
});

test("stalemate and threefold repetition are reported as draws", () => {
  const stalemate = createGame();
  stalemate.chess.load("7k/8/5KQ1/8/8/8/8/8 w - - 0 1");
  const stalemateResult = movePiece(stalemate, "g6", "f7");

  assert.equal(stalemateResult.ok, true);
  assert.equal(stalemate.chess.isStalemate(), true);
  assert.equal(stalemate.message, "Draw by stalemate");

  const repetition = createGame();
  repetition.chess.load("7k/8/8/8/8/8/8/KN6 w - - 0 1");
  const cycle = [["b1", "c3"], ["h8", "g8"], ["c3", "b1"], ["g8", "h8"]];
  for (const [from, to] of [...cycle, ...cycle]) {
    assert.equal(movePiece(repetition, from, to).ok, true);
  }

  assert.equal(repetition.chess.isThreefoldRepetition(), true);
  assert.equal(repetition.message, "Draw by threefold repetition");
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

test("an unsupported domain effect does not fall through to piece removal", () => {
  const game = createGame();
  const yuki = sorcerers.find((item) => item.id === "yuki");
  game.roster.w = [yuki];
  game.ce.w = yuki.cost;
  game.chess.load("4k3/8/8/8/8/4p3/4P3/4K3 w - - 0 1");

  const result = summonSorcerer(game, yuki.id, "e2");

  assert.equal(result.ok, true);
  assert.deepEqual(game.chess.get("e3"), { type: "p", color: "b" });
  assert.match(game.message, /effect is not implemented yet/);
});
