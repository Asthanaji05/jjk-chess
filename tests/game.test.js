import test from "node:test";
import assert from "node:assert/strict";
import {
  bindVow,
  createGame,
  domainsAtSquare,
  legalMoves,
  movePiece,
  positionAfterPly,
  randomSorcererRoster,
  reverseCursedTechniqueTargets,
  summonSorcerer,
  useReverseCursedTechnique,
  useSpecialMove,
} from "../src/game.js";
import sorcerers from "../src/data/sorcerers.json" with { type: "json" };
import { cursedEnergyChange } from "../src/energyFeedback.js";

test("game creation uses chosen rosters and random rosters contain eight unique characters", () => {
  const whiteRoster = sorcerers.slice(0, 8);
  const blackRoster = sorcerers.slice(4, 12);
  const game = createGame({ w: whiteRoster, b: blackRoster });

  assert.deepEqual(game.roster.w.map(({ id }) => id), whiteRoster.map(({ id }) => id));
  assert.deepEqual(game.roster.b.map(({ id }) => id), blackRoster.map(({ id }) => id));
  assert.notEqual(game.roster.w, whiteRoster);
  assert.deepEqual(game.ce, { w: 3, b: 3 });

  const randomRoster = randomSorcererRoster();
  assert.equal(randomRoster.length, 8);
  assert.equal(new Set(randomRoster.map(({ id }) => id)).size, 8);
});

test("a standard legal move advances the turn and awards one cursed energy", () => {
  const game = createGame();
  assert.equal(legalMoves(game, "e2").some((move) => move.to === "e4"), true);

  const result = movePiece(game, "e2", "e4");

  assert.equal(result.ok, true);
  assert.equal(game.ce.w, 4);
  assert.equal(game.chess.turn(), "b");
});

test("domain membership preserves both overlapping casters and clips to the board", () => {
  const zones = [
    { id: "mahito", owner: "w", center: "a2" },
    { id: "yuki", owner: "b", center: "c2" },
  ];
  assert.deepEqual(domainsAtSquare(zones, "a1"), [zones[0]]);
  assert.deepEqual(domainsAtSquare(zones, "b2"), zones);
  assert.deepEqual(domainsAtSquare(zones, "c1"), [zones[1]]);
  assert.deepEqual(domainsAtSquare(zones, "h2"), []);
  assert.deepEqual(domainsAtSquare([], "a1"), []);
});

test("energy feedback reports actual gains and spending, including a capped capture", () => {
  const mahito = sorcerers.find(({ id }) => id === "mahito");
  const game = createGame({ w: [mahito] });
  assert.deepEqual(cursedEnergyChange(undefined, 3), { amount: 0, label: "" });
  assert.deepEqual(cursedEnergyChange(3, 3), { amount: 0, label: "" });
  assert.equal(movePiece(game, "e2", "e4").ok, true);
  assert.deepEqual(cursedEnergyChange(3, game.ce.w), { amount: 1, label: "+1" });
  assert.equal(movePiece(game, "d7", "d5").ok, true);
  game.ce.w = 10;
  assert.equal(movePiece(game, "e4", "d5").ok, true);
  assert.deepEqual(cursedEnergyChange(10, game.ce.w), { amount: 2, label: "+2" });
  assert.equal(movePiece(game, "g8", "f6").ok, true);
  assert.equal(summonSorcerer(game, "mahito", "d5").ok, true);
  assert.deepEqual(cursedEnergyChange(12, game.ce.w), { amount: -8, label: "−8" });
});

test("an illegal move does not change the board or energy", () => {
  const game = createGame();

  const result = movePiece(game, "e2", "e5");

  assert.equal(result.ok, false);
  assert.equal(game.ce.w, 3);
  assert.equal(game.chess.turn(), "w");
  assert.equal(positionAfterPly(game, 1), null);
});

test("move history keeps the original position before a domain and records moves it makes possible", () => {
  const mahito = sorcerers.find(({ id }) => id === "mahito");
  const game = createGame({ w: [mahito] });
  game.ce.w = mahito.cost;

  assert.equal(movePiece(game, "d2", "d4").ok, true);
  assert.equal(movePiece(game, "d7", "d5").ok, true);
  const beforeDomain = game.chess.fen();
  assert.equal(legalMoves(game, "d4").some(({ to }) => to === "d5"), false);

  assert.equal(summonSorcerer(game, "mahito", "d4").ok, true);
  assert.equal(positionAfterPly(game, 2).fen(), beforeDomain);
  assert.equal(movePiece(game, "d4", "d5").ok, true);
  const afterMove = game.chess.fen();
  assert.deepEqual(game.moveHistory.map(({ san }) => san), ["d4", "d5", "d5"]);
  assert.deepEqual(positionAfterPly(game, 3).get("d5"), { type: "p", color: "w" });

  positionAfterPly(game, 3).remove("d5");
  assert.equal(game.chess.fen(), afterMove);
  assert.equal(movePiece(game, "g8", "f6").ok, true);
  assert.equal(positionAfterPly(game, 2).fen(), beforeDomain);
  assert.equal(positionAfterPly(game, 3).fen(), afterMove);
  assert.equal(positionAfterPly(game, 5), null);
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
    assert.equal(positionAfterPly(game, 1), null);

    const result = movePiece(game, "a7", "a8", promotion);

    assert.equal(result.ok, true);
    assert.deepEqual(game.chess.get("a8"), { type: promotion, color: "w" });
    assert.deepEqual(positionAfterPly(game, 1).get("a8"), { type: promotion, color: "w" });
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
  const unsupportedDomain = { ...yuki, domain: { ...yuki.domain, effect: "unsupported" } };
  game.roster.w = [unsupportedDomain];
  game.ce.w = unsupportedDomain.cost;
  game.chess.load("4k3/8/8/8/8/4p3/4P3/4K3 w - - 0 1");

  const result = summonSorcerer(game, unsupportedDomain.id, "e2");

  assert.equal(result.ok, true);
  assert.deepEqual(game.chess.get("e3"), { type: "p", color: "b" });
  assert.match(game.message, /effect is not implemented yet/);
});

test("freeze, selective, multi-target, and strongest-piece domains resolve as configured", () => {
  const castDomain = (id, fen) => {
    const game = createGame();
    const sorcerer = sorcerers.find((item) => item.id === id);
    game.roster.w = [sorcerer];
    game.ce.w = sorcerer.cost;
    game.chess.load(fen);
    assert.equal(summonSorcerer(game, id, "e2").ok, true);
    return game;
  };
  const pawns = "4k3/8/8/8/8/3ppp2/4P3/4K3 w - - 0 1";

  const frozen = castDomain("gojo", pawns);
  assert.deepEqual(Object.keys(frozen.frozen).sort(), ["d3", "e3", "f3"]);

  const twoPawns = castDomain("dagon", pawns);
  assert.equal(twoPawns.chess.get("d3"), undefined);
  assert.equal(twoPawns.chess.get("e3"), undefined);
  assert.deepEqual(twoPawns.chess.get("f3"), { type: "p", color: "b" });

  const selective = castDomain("sukuna", "4k3/8/8/8/8/3np3/4P3/4K3 w - - 0 1");
  assert.equal(selective.chess.get("d3"), undefined);
  assert.equal(selective.chess.get("e3"), undefined);

  const strongest = castDomain("kenjaku", "4k3/8/8/8/8/3rqp2/4P3/4K3 w - - 0 1");
  assert.equal(strongest.chess.get("e3"), undefined);
  assert.deepEqual(strongest.chess.get("d3"), { type: "r", color: "b" });
});

test("a hosted special move spends CE, applies its rule, and is limited to one per turn", () => {
  const game = createGame();
  const gojo = sorcerers.find((item) => item.id === "gojo");
  game.roster.w = [gojo];
  game.used.w.push(gojo.id);
  game.hosts.e2 = { id: gojo.id, color: "w" };
  game.ce.w = 3;
  game.chess.load("4k3/8/8/8/8/4p3/4R3/4K3 w - - 0 1");

  const result = useSpecialMove(game, "e2", "gojo-hollow-purple", "e3");

  assert.equal(result.ok, true);
  assert.equal(game.chess.get("e3"), undefined);
  assert.equal(game.ce.w, 0);
  assert.equal(game.chess.turn(), "w");
  assert.deepEqual(game.capturedPieces.w, [{ type: "p", color: "b" }]);
  assert.equal(useSpecialMove(game, "e2", "gojo-blue", "e3").ok, false);
});

test("a special move cannot expose its caster's king to check", () => {
  const game = createGame();
  const gojo = sorcerers.find((item) => item.id === "gojo");
  game.roster.w = [gojo];
  game.used.w.push(gojo.id);
  game.hosts.h1 = { id: gojo.id, color: "w" };
  game.ce.w = 3;
  game.chess.load("4r1k1/8/8/8/8/8/4p3/4K2R w - - 0 1");

  const result = useSpecialMove(game, "h1", "gojo-hollow-purple", "e2");

  assert.equal(result.ok, false);
  assert.deepEqual(game.chess.get("e2"), { type: "p", color: "b" });
  assert.equal(game.ce.w, 3);
  assert.equal(game.usedSpecialMoves.w.length, 0);
});

test("an area technique consumes guards without removing protected targets", () => {
  const game = createGame();
  const gojo = sorcerers.find((item) => item.id === "gojo");
  const areaGojo = {
    ...gojo,
    specialMoves: [{ ...gojo.specialMoves[0], splMoveKey: "test-area-strike", effect: "area-strike", cost: 1 }],
  };
  game.roster.w = [areaGojo];
  game.used.w.push(gojo.id);
  game.hosts.e2 = { id: gojo.id, color: "w" };
  game.ce.w = 1;
  game.guarded.e3 = { color: "b", throughMove: 1 };
  game.chess.load("4k3/8/8/8/8/3pp3/4R3/4K3 w - - 0 1");

  const result = useSpecialMove(game, "e2", "test-area-strike", "e3");

  assert.equal(result.ok, true);
  assert.deepEqual(game.chess.get("e3"), { type: "p", color: "b" });
  assert.equal(game.chess.get("d3"), undefined);
  assert.equal(game.guarded.e3, undefined);
});

test("Yuki's gravity domain grounds the strongest enemy piece in range", () => {
  const game = createGame();
  const yuki = sorcerers.find((item) => item.id === "yuki");
  game.roster.w = [yuki];
  game.ce.w = yuki.cost;
  game.chess.load("4k3/8/8/8/8/3pn3/4P3/4K3 w - - 0 1");

  const result = summonSorcerer(game, yuki.id, "e2");

  assert.equal(result.ok, true);
  assert.equal(game.frozen.e3?.color, "b");
  assert.equal(game.frozen.d3, undefined);
  assert.deepEqual(game.chess.get("e3"), { type: "n", color: "b" });
});

test("Reverse Cursed Technique is optional, restores non-pawns, and is limited to two uses", () => {
  const game = createGame();
  game.ce.b = 5;
  game.chess.load("4k3/8/8/8/8/n7/8/R3K3 w - - 0 1");

  const capture = movePiece(game, "a1", "a3");
  assert.equal(capture.ok, true);
  assert.equal(game.chess.turn(), "b");
  assert.ok(reverseCursedTechniqueTargets(game, "b").includes("b8"));

  const recovery = useReverseCursedTechnique(game, "b", "b8");

  assert.equal(recovery.ok, true);
  assert.deepEqual(game.chess.get("b8"), { type: "n", color: "b" });
  assert.equal(game.ce.b, 0);
  assert.equal(game.rctUses.b, 1);
  assert.equal(game.chess.turn(), "b");
  assert.equal(useReverseCursedTechnique(game, "b", "b7").ok, false);

  game.ce.b = 5;
  game.chess.load("7k/8/8/8/8/8/8/R3K3 b - - 0 1");
  game.lastCapture = { piece: { type: "r", color: "b" }, capturedColor: "b", blockRCT: false };
  assert.ok(reverseCursedTechniqueTargets(game, "b").length > 0);
  assert.equal(useReverseCursedTechnique(game, "b", "a8").ok, true);
  assert.equal(game.rctUses.b, 2);

  game.ce.b = 5;
  game.lastCapture = { piece: { type: "b", color: "b" }, capturedColor: "b", blockRCT: false };
  assert.deepEqual(reverseCursedTechniqueTargets(game, "b"), []);
  assert.equal(useReverseCursedTechnique(game, "b", "b8").ok, false);
});

test("Reverse Cursed Technique cannot restore a captured pawn", () => {
  const game = createGame();
  game.ce.b = 10;
  game.chess.load("4k3/8/8/8/8/p7/8/R3K3 w - - 0 1");
  assert.equal(movePiece(game, "a1", "a3").ok, true);
  assert.deepEqual(reverseCursedTechniqueTargets(game, "b"), []);
  assert.match(useReverseCursedTechnique(game, "b", "a7").message, /cannot restore pawns/);
});

test("Binding Vows charge CE and apply their turn-bound consequences", () => {
  const restraint = createGame();
  restraint.ce.w = 2;
  restraint.selected = "e2";
  restraint.selectedSorcerer = "gojo";
  restraint.selectedSpecialMove = { hostSquare: "e2", key: "gojo-blue" };
  const restraintResult = bindVow(restraint, "restraint");

  assert.equal(restraintResult.ok, true);
  assert.equal(restraint.ce.w, 4);
  assert.equal(restraint.actionsSealed, true);
  assert.equal(restraint.selected, null);
  assert.equal(restraint.selectedSorcerer, null);
  assert.equal(restraint.selectedSpecialMove, null);
  assert.equal(bindVow(restraint, "hunter").ok, false);
  assert.equal(summonSorcerer(restraint, restraint.roster.w[0].id, "e2").ok, false);
  assert.equal(movePiece(restraint, "e2", "e4").ok, true);
  assert.equal(restraint.actionsSealed, false);

  const hunter = createGame();
  hunter.ce.w = 3;
  hunter.chess.load("4k3/8/8/8/8/p7/8/R3K3 w - - 0 1");
  assert.equal(bindVow(hunter, "hunter").ok, true);
  assert.equal(hunter.ce.w, 0);
  assert.equal(movePiece(hunter, "a1", "a3").ok, true);
  assert.equal(hunter.ce.w, 7);
  assert.equal(hunter.activeVow, null);

  const hunterTechnique = createGame();
  const gojo = sorcerers.find((item) => item.id === "gojo");
  hunterTechnique.roster.w = [gojo];
  hunterTechnique.used.w.push(gojo.id);
  hunterTechnique.hosts.e2 = { id: gojo.id, color: "w" };
  hunterTechnique.ce.w = 6;
  hunterTechnique.chess.load("4k3/8/8/8/8/4p3/4R3/4K3 w - - 0 1");
  assert.equal(bindVow(hunterTechnique, "hunter").ok, true);
  const techniqueCapture = useSpecialMove(hunterTechnique, "e2", "gojo-hollow-purple", "e3");
  assert.equal(techniqueCapture.ok, true);
  assert.equal(hunterTechnique.ce.w, 3);
  assert.equal(hunterTechnique.activeVow, null);
});
