import { Chess } from "chess.js";
import sorcerers from "./data/sorcerers.json" with { type: "json" };

export const MAX_CE = 12;
export const PIECE_VALUES = { p: 1, n: 2, b: 3, r: 5, q: 9, k: 0 };
const ROSTER_SIZE = 8;
const SUPPORTED_DOMAIN_EFFECTS = new Set([
  "freeze",
  "kill-pawn",
  "kill-two-pawns",
  "kill-light",
  "kill-strongest",
]);

function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function randomSorcererRoster() {
  return shuffled(sorcerers).slice(0, ROSTER_SIZE);
}

export function createGame(rosters = {}) {
  return {
    chess: new Chess(),
    ce: { w: 0, b: 0 },
    roster: {
      w: rosters.w ? [...rosters.w] : randomSorcererRoster(),
      b: rosters.b ? [...rosters.b] : randomSorcererRoster(),
    },
    capturedPieces: { w: [], b: [] },
    used: { w: [], b: [] },
    hosts: {},
    zones: [],
    frozen: {},
    turnMoves: 0,
    summonedThisTurn: false,
    log: ["White to move. Summoning is optional; make a chess move to pass the turn."],
    message: "White to move",
    selected: null,
    selectedSorcerer: null,
    pendingPromotion: null,
  };
}

function addCe(game, color, amount) {
  game.ce[color] = Math.min(MAX_CE, game.ce[color] + amount);
}

function squareParts(square) {
  return { file: square.charCodeAt(0) - 97, rank: Number(square[1]) - 1 };
}

function isInZone(square, center) {
  const a = squareParts(square);
  const b = squareParts(center);
  return Math.abs(a.file - b.file) <= 1 && Math.abs(a.rank - b.rank) <= 1;
}

function areaSquares(center) {
  return Array.from({ length: 64 }, (_, index) => {
    const file = String.fromCharCode(97 + (index % 8));
    const rank = String(Math.floor(index / 8) + 1);
    return `${file}${rank}`;
  }).filter((square) => square !== center && isInZone(square, center));
}

function applyDomain(game, sorcerer, center, owner) {
  if (!sorcerer.domain) return "No domain expansion; special moves are not active in this MVP.";
  const domainEffect = sorcerer.domain.effect;
  if (!SUPPORTED_DOMAIN_EFFECTS.has(domainEffect)) return "Domain formed; this effect is not implemented yet.";
  const enemy = owner === "w" ? "b" : "w";
  const targets = areaSquares(center)
    .map((square) => ({ square, piece: game.chess.get(square) }))
    .filter(({ piece }) => piece && piece.color === enemy && piece.type !== "k");

  if (domainEffect === "freeze") {
    for (const { square } of targets) game.frozen[square] = { color: enemy, throughMove: game.turnMoves + 1 };
    return targets.length ? `Enemy pieces in the zone are frozen until their move.` : "The domain formed; no enemy pieces were in its zone.";
  }

  const eligible = targets.filter(({ piece }) => {
    if (domainEffect === "kill-pawn" || domainEffect === "kill-two-pawns") return piece.type === "p";
    if (domainEffect === "kill-light") return piece.type === "p" || piece.type === "n";
    return true;
  });
  const valueOrder = [...eligible].sort((a, b) => PIECE_VALUES[b.piece.type] - PIECE_VALUES[a.piece.type]);
  const limit = domainEffect === "kill-two-pawns" ? 2 : 1;
  const victims = domainEffect === "kill-strongest" ? valueOrder.slice(0, 1) : eligible.slice(0, limit);

  if (!victims.length) return "The domain formed; no valid enemy target was in its zone.";

  const trial = new Chess(game.chess.fen());
  victims.forEach(({ square }) => trial.remove(square));
  if (trial.isCheck()) return "Domain blocked: its effect would leave your king in check.";

  victims.forEach(({ square }) => {
    game.chess.remove(square);
    delete game.hosts[square];
  });
  const names = victims.map(({ piece }) => ({ p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen" })[piece.type]);
  return `Domain hit: ${names.join(" and ")} removed.`;
}

function relocateHost(game, move) {
  const host = game.hosts[move.from];
  if (move.captured) {
    const capturedSquare = move.flags.includes("e") ? `${move.to[0]}${move.from[1]}` : move.to;
    delete game.hosts[capturedSquare];
  }
  if (host) {
    delete game.hosts[move.from];
    game.hosts[move.to] = host;
  }
  if (move.flags.includes("k") || move.flags.includes("q")) {
    const rank = move.from[1];
    const rookFrom = move.flags.includes("k") ? `h${rank}` : `a${rank}`;
    const rookTo = move.flags.includes("k") ? `f${rank}` : `d${rank}`;
    if (game.hosts[rookFrom]) {
      game.hosts[rookTo] = game.hosts[rookFrom];
      delete game.hosts[rookFrom];
    }
  }
}

export function legalMoves(game, square) {
  const piece = game.chess.get(square);
  if (!piece || piece.color !== game.chess.turn()) return [];
  const frozen = game.frozen[square];
  if (frozen && frozen.color === piece.color && frozen.throughMove >= game.turnMoves) return [];
  return game.chess.moves({ square, verbose: true });
}

function drawMessage(chess) {
  if (chess.isStalemate()) return "Draw by stalemate";
  if (chess.isThreefoldRepetition()) return "Draw by threefold repetition";
  if (chess.isDrawByFiftyMoves()) return "Draw by the 50-move rule";
  if (chess.isInsufficientMaterial()) return "Draw by insufficient material";
  return "Draw";
}

export function movePiece(game, from, to, promotion) {
  const destinationMoves = legalMoves(game, from).filter((move) => move.to === to);
  if (!destinationMoves.length) return { ok: false, message: "That is not a legal move." };

  const promotionOptions = destinationMoves
    .map((move) => move.promotion)
    .filter(Boolean);
  if (promotionOptions.length && !promotion) {
    return {
      ok: false,
      promotionRequired: true,
      promotions: promotionOptions,
      message: "Choose a piece for promotion.",
    };
  }
  if (promotionOptions.length && !promotionOptions.includes(promotion)) {
    return { ok: false, message: "Choose a legal promotion piece." };
  }
  if (!promotionOptions.length && promotion) {
    return { ok: false, message: "This move does not promote a pawn." };
  }

  const candidate = destinationMoves[0];
  const capturedSquare = candidate.captured && candidate.flags.includes("e")
    ? `${to[0]}${from[1]}`
    : to;
  const capturedPiece = candidate.captured ? game.chess.get(capturedSquare) : null;
  const color = game.chess.turn();
  const move = game.chess.move({ from, to, ...(promotion ? { promotion } : {}) });
  if (capturedPiece) {
    game.capturedPieces[color].push({ type: capturedPiece.type, color: capturedPiece.color });
  }
  relocateHost(game, move);
  game.turnMoves += 1;
  addCe(game, color, 1 + (move.captured ? 3 : 0));
  game.summonedThisTurn = false;
  game.selected = null;
  game.selectedSorcerer = null;
  game.pendingPromotion = null;
  game.zones = game.zones.filter((zone) => zone.expiresAfter > game.turnMoves);
  for (const [square, frozen] of Object.entries(game.frozen)) {
    if (frozen.throughMove < game.turnMoves) delete game.frozen[square];
  }

  const mover = color === "w" ? "White" : "Black";
  const pieceName = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" }[move.piece];
  const capturedName = move.captured
    ? { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen" }[move.captured]
    : null;
  const captureText = capturedName ? ` captures a ${capturedName}` : "";
  const promotionText = move.promotion
    ? ` promotes to ${{ q: "queen", r: "rook", b: "bishop", n: "knight" }[move.promotion]}`
    : "";
  const next = game.chess.turn() === "w" ? "White" : "Black";
  game.message = game.chess.isGameOver()
    ? game.chess.isCheckmate() ? `${mover} wins by checkmate` : drawMessage(game.chess)
    : `${next} to move${game.chess.isCheck() ? " · check" : ""}`;
  const logEntry = `${mover} ${pieceName}${captureText}${promotionText} · +${1 + (move.captured ? 3 : 0)} CE`;
  game.log = [logEntry, ...game.log].slice(0, 8);
  return { ok: true, move, capturedPiece };
}

export function summonSorcerer(game, id, square) {
  const color = game.chess.turn();
  const sorcerer = game.roster[color].find((item) => item.id === id);
  if (!sorcerer || game.used[color].includes(id)) return { ok: false, message: "That sorcerer is not available." };
  if (game.summonedThisTurn) return { ok: false, message: "Only one summon is allowed per turn." };
  if (game.ce[color] < sorcerer.cost) return { ok: false, message: "Not enough cursed energy." };
  const piece = game.chess.get(square);
  if (!piece || piece.color !== color || piece.type === "k") return { ok: false, message: "Choose one of your non-king pieces as a host." };
  if (game.hosts[square]) return { ok: false, message: "That piece already has a sorcerer." };

  game.ce[color] -= sorcerer.cost;
  game.used[color].push(id);
  game.hosts[square] = { id, color };
  game.summonedThisTurn = true;
  if (sorcerer.domain) {
    game.zones = game.zones.filter((zone) => zone.expiresAfter > game.turnMoves);
    game.zones.push({ center: square, color: sorcerer.color, id, expiresAfter: game.turnMoves + 2 });
  }
  const effect = applyDomain(game, sorcerer, square, color);
  game.message = `${sorcerer.name} summoned · ${effect} Make your move to end the turn.`;
  game.log = [`${sorcerer.name} summoned on ${square} · ${effect}`, ...game.log].slice(0, 8);
  game.selected = null;
  game.selectedSorcerer = null;
  return { ok: true, message: game.message };
}
