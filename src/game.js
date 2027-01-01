import { Chess } from "chess.js";
import sorcerers from "./data/sorcerers.json" with { type: "json" };
import bindingVows from "./data/bindingVows.json" with { type: "json" };
import cursedTools from "./data/cursedTools.json" with { type: "json" };

export const MAX_CE = 12;
export const PIECE_VALUES = { p: 1, n: 2, b: 3, r: 5, q: 9, k: 0 };
export const RCT_COST = 5;
const ROSTER_SIZE = 8;
const cursedToolById = new Map(cursedTools.map((tool) => [tool.id, tool]));
const SUPPORTED_DOMAIN_EFFECTS = new Set([
  "freeze",
  "gravity",
  "kill-pawn",
  "kill-two-pawns",
  "kill-light",
  "kill-strongest",
]);
const SUPPORTED_SPECIAL_EFFECTS = new Set([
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
const HOME_FILES = {
  p: ["a", "b", "c", "d", "e", "f", "g", "h"],
  n: ["b", "g"],
  b: ["c", "f"],
  r: ["a", "h"],
  q: ["d"],
};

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
  const chess = new Chess();
  const toolHosts = {};
  const weaponChoices = {};
  for (const color of ["w", "b"]) {
    const loadout = rosters.tools?.[color];
    if (!loadout) continue;
    const piece = chess.get(loadout.square);
    if (!cursedToolById.has(loadout.id) || !piece || piece.color !== color || piece.type === "k") {
      throw new Error(`Invalid ${color === "w" ? "White" : "Black"} cursed-tool loadout.`);
    }
    toolHosts[loadout.square] = { id: loadout.id, color };
    weaponChoices[color] = loadout.id;
  }

  return {
    chess,
    moveHistory: [],
    ce: { w: 3, b: 3 },
    roster: {
      w: rosters.w ? [...rosters.w] : randomSorcererRoster(),
      b: rosters.b ? [...rosters.b] : randomSorcererRoster(),
    },
    capturedPieces: { w: [], b: [] },
    used: { w: [], b: [] },
    usedSpecialMoves: { w: [], b: [] },
    rctUses: { w: 0, b: 0 },
    hosts: {},
    toolHosts,
    weaponChoices,
    zones: [],
    frozen: {},
    guarded: {},
    focused: { w: null, b: null },
    turnMoves: 0,
    summonedThisTurn: false,
    specialMoveUsedThisTurn: false,
    toolUsedThisTurn: false,
    vowUsedThisTurn: false,
    actionsSealed: false,
    activeVow: null,
    lastCapture: null,
    selectedToolHostSquare: null,
    pendingToolCapture: null,
    revealedToolsThisAction: [],
    log: ["White to move. Summoning is optional; make a chess move to pass the turn."],
    message: "White to move",
    selected: null,
    selectedSorcerer: null,
    selectedSpecialMove: null,
    pendingPromotion: null,
  };
}

function addCe(game, color, amount) {
  game.ce[color] = Math.min(MAX_CE, game.ce[color] + amount);
  return game.ce[color];
}

function squareParts(square) {
  return { file: square.charCodeAt(0) - 97, rank: Number(square[1]) - 1 };
}

function isInZone(square, center) {
  const a = squareParts(square);
  const b = squareParts(center);
  return Math.abs(a.file - b.file) <= 1 && Math.abs(a.rank - b.rank) <= 1;
}

export function domainsAtSquare(zones, square) {
  return zones.filter(({ center }) => isInZone(square, center));
}

function areaSquares(center) {
  return Array.from({ length: 64 }, (_, index) => {
    const file = String.fromCharCode(97 + (index % 8));
    const rank = String(Math.floor(index / 8) + 1);
    return `${file}${rank}`;
  }).filter((square) => square !== center && isInZone(square, center));
}

function isGuarded(game, square) {
  const guard = game.guarded[square];
  return Boolean(guard && guard.throughMove >= game.turnMoves);
}

function consumeGuard(game, square) {
  if (!isGuarded(game, square)) return false;
  delete game.guarded[square];
  return true;
}

function applyDomain(game, sorcerer, center, owner) {
  if (!sorcerer.domain) return "No Domain Expansion; this sorcerer's listed special moves are still available.";
  const domainEffect = sorcerer.domain.effect;
  if (!SUPPORTED_DOMAIN_EFFECTS.has(domainEffect)) return "Domain formed; this effect is not implemented yet.";
  const enemy = owner === "w" ? "b" : "w";
  let targets = areaSquares(center)
    .map((square) => ({ square, piece: game.chess.get(square) }))
    .filter(({ piece }) => piece && piece.color === enemy && piece.type !== "k");

  if (domainEffect === "freeze") {
    const frozen = targets.filter(({ square }) => !consumeGuard(game, square));
    for (const { square } of frozen) {
      game.frozen[square] = { color: enemy, throughMove: game.turnMoves + 1, sourceDomain: { owner, id: sorcerer.id } };
    }
    return frozen.length
      ? `Froze ${frozen.length} enemy piece${frozen.length === 1 ? "" : "s"} at ${frozen.map(({ square }) => square.toUpperCase()).join(", ")} for their next turn.`
      : "No enemy pieces were affected in the domain zone.";
  }

  if (domainEffect === "gravity") {
    const target = [...targets].sort((a, b) => PIECE_VALUES[b.piece.type] - PIECE_VALUES[a.piece.type])[0];
    if (!target) return "The domain formed; no enemy piece was in its zone.";
    if (consumeGuard(game, target.square)) return "The strongest enemy piece was protected from the domain.";
    game.frozen[target.square] = { color: enemy, throughMove: game.turnMoves + 1, sourceDomain: { owner, id: sorcerer.id } };
    return `Gravity grounds the enemy ${target.piece.type === "n" ? "knight" : target.piece.type === "b" ? "bishop" : target.piece.type === "r" ? "rook" : target.piece.type === "q" ? "queen" : "pawn"} on ${target.square.toUpperCase()} for its next turn.`;
  }

  const eligible = targets.filter(({ square, piece }) => {
    if (isGuarded(game, square)) return false;
    if (domainEffect === "kill-pawn" || domainEffect === "kill-two-pawns") return piece.type === "p";
    if (domainEffect === "kill-light") return piece.type === "p" || piece.type === "n";
    return true;
  });
  const protectedTargets = targets.filter(({ square }) => isGuarded(game, square));
  const valueOrder = [...eligible].sort((a, b) => PIECE_VALUES[b.piece.type] - PIECE_VALUES[a.piece.type]);
  const limit = domainEffect === "kill-two-pawns" ? 2 : 1;
  const victims = domainEffect === "kill-strongest" ? valueOrder.slice(0, 1)
    : domainEffect === "kill-light" ? eligible
      : eligible.slice(0, limit);

  if (!victims.length) {
    protectedTargets.forEach(({ square }) => consumeGuard(game, square));
    return protectedTargets.length
      ? "The domain formed; protection absorbed its effect."
      : "The domain formed; no valid enemy target was in its zone.";
  }

  const trial = new Chess(game.chess.fen());
  victims.forEach(({ square }) => trial.remove(square));
  if (trial.isCheck()) return "Domain blocked: its effect would leave your king in check.";

  protectedTargets.forEach(({ square }) => consumeGuard(game, square));
  victims.forEach(({ square }) => {
    game.chess.remove(square);
    delete game.hosts[square];
    delete game.toolHosts[square];
    delete game.guarded[square];
    delete game.frozen[square];
  });
  const names = victims.map(({ piece, square }) => `${({ p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen" })[piece.type]} on ${square.toUpperCase()}`);
  return `Domain removed ${names.join(" and ")}.`;
}

function moveAttachment(attachments, from, to) {
  if (!attachments[from]) return;
  attachments[to] = attachments[from];
  delete attachments[from];
}

function relocateHost(game, move) {
  const host = game.hosts[move.from];
  if (move.captured) {
    const capturedSquare = move.flags.includes("e") ? `${move.to[0]}${move.from[1]}` : move.to;
    delete game.hosts[capturedSquare];
    delete game.toolHosts[capturedSquare];
    delete game.guarded[capturedSquare];
    delete game.frozen[capturedSquare];
  }
  if (host) {
    moveAttachment(game.hosts, move.from, move.to);
  }
  moveAttachment(game.toolHosts, move.from, move.to);
  if (move.flags.includes("k") || move.flags.includes("q")) {
    const rank = move.from[1];
    const rookFrom = move.flags.includes("k") ? `h${rank}` : `a${rank}`;
    const rookTo = move.flags.includes("k") ? `f${rank}` : `d${rank}`;
    moveAttachment(game.hosts, rookFrom, rookTo);
    moveAttachment(game.toolHosts, rookFrom, rookTo);
  }
}

function findSpecialMove(game, hostSquare, moveKey) {
  const host = game.hosts[hostSquare];
  if (!host || host.color !== game.chess.turn()) return null;
  const sorcerer = game.roster[host.color].find((item) => item.id === host.id);
  const move = sorcerer?.specialMoves.find((item) => item.splMoveKey === moveKey);
  return move ? { host, sorcerer, move } : null;
}

function isSafeAfterMove(game, from, to) {
  const trial = new Chess(game.chess.fen());
  const piece = trial.remove(from);
  if (!piece || trial.get(to) || !trial.put(piece, to)) return false;
  return !trial.isCheck();
}

function isColorInCheck(position, color) {
  const fen = position.fen().split(" ");
  fen[1] = color;
  fen[3] = "-";
  return new Chess(fen.join(" ")).isCheck();
}

function isSafeAfterRelocation(game, from, to, safeColor) {
  const trial = new Chess(game.chess.fen());
  const piece = trial.remove(from);
  if (!piece || trial.get(to) || !trial.put(piece, to)) return false;
  return !isColorInCheck(trial, safeColor);
}

function isSafeAfterSwap(game, first, second) {
  const trial = new Chess(game.chess.fen());
  const firstPiece = trial.remove(first);
  const secondPiece = trial.remove(second);
  if (!firstPiece || !secondPiece || !trial.put(firstPiece, second) || !trial.put(secondPiece, first)) return false;
  return !trial.isCheck();
}

function isSafeAfterTransfiguration(game, square) {
  const trial = new Chess(game.chess.fen());
  const piece = trial.get(square);
  if (!piece || piece.type === "p" || piece.type === "k") return false;
  trial.remove(square);
  trial.put({ type: "p", color: piece.color }, square);
  return !trial.isCheck();
}

function displacementDestination(game, hostSquare, targetSquare, effect) {
  const host = squareParts(hostSquare);
  const target = squareParts(targetSquare);
  const direction = effect === "push" ? 1 : -1;
  const file = target.file + direction * Math.sign(target.file - host.file);
  const rank = target.rank + direction * Math.sign(target.rank - host.rank);
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${String.fromCharCode(97 + file)}${rank + 1}`;
}

function areaEffectTargets(game, center, owner) {
  const enemy = owner === "w" ? "b" : "w";
  return [center, ...areaSquares(center)]
    .map((square) => ({ square, piece: game.chess.get(square) }))
    .filter(({ piece }) => piece && piece.color === enemy && piece.type !== "k");
}

function isSafeAfterRemoval(game, squares) {
  const trial = new Chess(game.chess.fen());
  squares.forEach((square) => trial.remove(square));
  return !trial.isCheck();
}

export function specialMoveTargets(game, hostSquare, moveKey, firstTarget = null) {
  const context = findSpecialMove(game, hostSquare, moveKey);
  if (!context || game.chess.isGameOver() || game.actionsSealed || game.specialMoveUsedThisTurn) return [];
  const { host, move } = context;
  if (!SUPPORTED_SPECIAL_EFFECTS.has(move.effect)
    || game.usedSpecialMoves[host.color].includes(moveKey)
    || game.ce[host.color] < move.cost) return [];

  const board = game.chess.board();
  const ownPieces = board.flatMap((rank, row) => rank.map((piece, file) => {
    if (!piece || piece.color !== host.color || piece.type === "k") return null;
    return `${String.fromCharCode(97 + file)}${8 - row}`;
  })).filter(Boolean);
  const enemies = board.flatMap((rank, row) => rank.map((piece, file) => {
    if (!piece || piece.color === host.color || piece.type === "k") return null;
    return `${String.fromCharCode(97 + file)}${8 - row}`;
  })).filter(Boolean);

  if (["guard", "guard-area", "focus"].includes(move.effect)) return [hostSquare];
  if (move.effect === "swap") {
    if (!firstTarget) return ownPieces;
    return ownPieces.filter((square) => square !== firstTarget && isSafeAfterSwap(game, firstTarget, square));
  }
  if (move.effect === "push" || move.effect === "pull") {
    return enemies.filter((square) => {
      const destination = displacementDestination(game, hostSquare, square, move.effect);
      return destination && !game.chess.get(destination) && isSafeAfterMove(game, square, destination);
    });
  }
  if (move.effect === "transfigure") return enemies.filter((square) => isSafeAfterTransfiguration(game, square));
  if (move.effect === "area-strike") {
    return enemies.filter((center) => {
      const victims = areaEffectTargets(game, center, host.color)
        .sort((a, b) => PIECE_VALUES[b.piece.type] - PIECE_VALUES[a.piece.type])
        .slice(0, 2);
      return victims.length > 0 && isSafeAfterRemoval(game, victims.map(({ square }) => square));
    });
  }
  if (move.effect === "strike") {
    return enemies.filter((square) => isSafeAfterRemoval(game, [square]));
  }
  return enemies;
}

function pullNearestEnemyPiece(game, color, wielderSquare) {
  const wielder = squareParts(wielderSquare);
  const enemy = color === "w" ? "b" : "w";
  const candidates = game.chess.board().flatMap((rank, row) => rank.map((piece, file) => {
    if (!piece || piece.color !== enemy || piece.type === "k") return null;
    const square = `${String.fromCharCode(97 + file)}${8 - row}`;
    const target = squareParts(square);
    const distance = Math.max(Math.abs(target.file - wielder.file), Math.abs(target.rank - wielder.rank));
    if (!distance) return null;
    const destination = `${String.fromCharCode(97 + target.file - Math.sign(target.file - wielder.file))}${target.rank - Math.sign(target.rank - wielder.rank) + 1}`;
    return { square, destination, piece, distance };
  })).filter((candidate) => candidate && !game.chess.get(candidate.destination))
    .sort((a, b) => a.distance - b.distance || a.square.localeCompare(b.square));

  const candidate = candidates.find(({ square, destination }) =>
    isSafeAfterRelocation(game, square, destination, color));
  if (!candidate) return null;

  game.chess.remove(candidate.square);
  game.chess.put(candidate.piece, candidate.destination);
  moveAttachment(game.hosts, candidate.square, candidate.destination);
  moveAttachment(game.toolHosts, candidate.square, candidate.destination);
  return candidate.destination;
}

function resolveCursedToolCapture(game, color, attackerSquare, capturedSquare, capturedPiece, attackerTool, capturedTool) {
  const messages = [];
  let blockRCT = false;
  let revealedTool = null;
  const attackerDefinition = attackerTool && cursedToolById.get(attackerTool.id);
  const capturedDefinition = capturedTool && cursedToolById.get(capturedTool.id);
  const bypassCapturedEffects = attackerDefinition?.effects.some((effect) =>
    effect.trigger === "on-capture" && effect.type === "bypass-immortality");

  for (const effect of attackerDefinition?.effects || []) {
    if (effect.trigger !== "on-capture") continue;
    if (effect.type === "gain-ce" && (!effect.params?.targetTypes || effect.params.targetTypes.includes(capturedPiece.type))) {
      const previousCe = game.ce[color];
      addCe(game, color, effect.params.amount);
      const gainedCe = game.ce[color] - previousCe;
      if (gainedCe) messages.push(`+${gainedCe} CE from ${attackerDefinition.name}`);
    } else if (effect.type === "pull-enemy-piece") {
      const pulledTo = pullNearestEnemyPiece(game, color, attackerSquare);
      if (pulledTo) messages.push(`pulled an enemy piece to ${pulledTo}`);
    } else if (effect.type === "cancel-domain-effect") {
      const enemy = color === "w" ? "b" : "w";
      const activeDomains = game.zones.filter((zone) => zone.owner === enemy);
      game.zones = game.zones.filter((zone) => zone.owner !== enemy);
      for (const [square, frozen] of Object.entries(game.frozen)) {
        if (frozen.sourceDomain?.owner === enemy) delete game.frozen[square];
      }
      if (activeDomains.length) messages.push("cancelled the enemy domain");
    } else if (effect.type === "freeze-adjacent-enemies") {
      const enemy = color === "w" ? "b" : "w";
      const throughMove = game.turnMoves + (game.chess.turn() === color ? 1 : 0);
      let frozenCount = 0;
      for (const { square, piece } of areaEffectTargets(game, attackerSquare, color)) {
        if (piece.color !== enemy || consumeGuard(game, square)) continue;
        game.frozen[square] = { color: enemy, throughMove };
        frozenCount += 1;
      }
      if (frozenCount) messages.push(`froze ${frozenCount} adjacent enemy piece${frozenCount === 1 ? "" : "s"}`);
    }
  }

  if (!bypassCapturedEffects) {
    for (const effect of capturedDefinition?.effects || []) {
      if (effect.trigger !== "on-captured") continue;
      if (effect.type === "grant-ce-to-capturer") {
        const previousCe = game.ce[color];
        addCe(game, color, effect.params.amount);
        const gainedCe = game.ce[color] - previousCe;
        if (gainedCe) messages.push(`+${gainedCe} CE from the captured ${capturedDefinition.name}`);
      } else if (effect.type === "block-rct") {
        blockRCT = true;
        messages.push("the captured Zenin Cursed Tool blocks RCT");
      }
    }
  }

  if (capturedDefinition) {
    const previousCe = game.ce[color];
    addCe(game, color, 2);
    const gainedCe = game.ce[color] - previousCe;
    revealedTool = { id: capturedDefinition.id, name: capturedDefinition.name, gainedCe };
    messages.push(`revealed ${capturedDefinition.name}${gainedCe ? ` · +${gainedCe} CE` : ""}`);
  }

  return { messages, blockRCT, revealedTool };
}

function recordTechniqueCapture(game, color, square, piece, attackerSquare) {
  const attackerTool = game.toolHosts[attackerSquare] || null;
  const capturedTool = game.toolHosts[square] || null;
  const toolResult = resolveCursedToolCapture(game, color, attackerSquare, square, piece, attackerTool, capturedTool);
  if (toolResult.revealedTool) game.revealedToolsThisAction.push({ ...toolResult.revealedTool, piece });
  game.capturedPieces[color].push({ type: piece.type, color: piece.color });
  delete game.hosts[square];
  delete game.toolHosts[square];
  delete game.guarded[square];
  delete game.frozen[square];
  const captureBonus = consumeCaptureBonuses(game, color);
  if (captureBonus) addCe(game, color, captureBonus);
  return toolResult;
}

export function cursedToolCaptureTargets(game, hostSquare) {
  const host = game.toolHosts[hostSquare];
  if (!host || host.color !== game.chess.turn() || game.chess.isGameOver()
    || game.toolUsedThisTurn) return [];
  const tool = cursedToolById.get(host.id);
  const activation = tool?.effects.find((effect) => effect.trigger === "on-activation" && effect.type === "ranged-capture");
  if (!activation) return [];

  const origin = squareParts(hostSquare);
  const distance = activation.params.distance;
  return game.chess.board().flatMap((rank, row) => rank.map((piece, file) => {
    if (!piece || piece.color === host.color || piece.type === "k") return null;
    const square = `${String.fromCharCode(97 + file)}${8 - row}`;
    const target = squareParts(square);
    const fileDistance = Math.abs(target.file - origin.file);
    const rankDistance = Math.abs(target.rank - origin.rank);
    if (!(fileDistance === distance && rankDistance === 0)
      && !(rankDistance === distance && fileDistance === 0)
      && !(fileDistance === distance && rankDistance === distance)) return null;
    const middle = `${String.fromCharCode(97 + (target.file + origin.file) / 2)}${(target.rank + origin.rank) / 2 + 1}`;
    if (game.chess.get(middle)) return null;
    const trial = new Chess(game.chess.fen());
    trial.remove(square);
    return isColorInCheck(trial, host.color) ? null : square;
  })).filter(Boolean);
}

export function useCursedToolActivation(game, hostSquare, targetSquare) {
  const host = game.toolHosts[hostSquare];
  const tool = host && cursedToolById.get(host.id);
  if (!host || host.color !== game.chess.turn() || !tool) {
    return { ok: false, message: "That piece does not carry an active cursed tool." };
  }
  if (game.chess.isGameOver()) return { ok: false, message: "The match is over." };
  if (game.toolUsedThisTurn) return { ok: false, message: "A cursed-tool activation has already been used this turn." };
  if (!cursedToolCaptureTargets(game, hostSquare).includes(targetSquare)) {
    return { ok: false, message: "Choose an enemy non-king piece two clear squares away in a straight or diagonal line." };
  }

  const color = host.color;
  const capturedPiece = game.chess.remove(targetSquare);
  const capturedTool = game.toolHosts[targetSquare] || null;
  const toolResult = resolveCursedToolCapture(game, color, hostSquare, targetSquare, capturedPiece, host, capturedTool);
  delete game.hosts[targetSquare];
  delete game.toolHosts[targetSquare];
  delete game.guarded[targetSquare];
  delete game.frozen[targetSquare];
  game.capturedPieces[color].push({ type: capturedPiece.type, color: capturedPiece.color });
  game.toolUsedThisTurn = true;
  game.selected = null;
  game.selectedSorcerer = null;
  game.selectedSpecialMove = null;
  game.selectedToolHostSquare = null;
  game.pendingToolCapture = { capturedBy: color, capturedPiece, toolName: tool.name };
  const details = toolResult.messages.length ? ` · ${toolResult.messages.join(" · ")}` : "";
  game.message = `${tool.name} captured the enemy ${capturedPiece.type === "p" ? "pawn" : capturedPiece.type === "n" ? "knight" : capturedPiece.type === "b" ? "bishop" : capturedPiece.type === "r" ? "rook" : "queen"} on ${targetSquare}.${details}`;
  game.log = [game.message, ...game.log].slice(0, 8);
  return { ok: true, message: game.message, capturedPiece };
}

function applySpecialEffect(game, context, targetSquare, secondTarget) {
  const { host, move } = context;
  const color = host.color;
  const enemy = color === "w" ? "b" : "w";
  const target = game.chess.get(targetSquare);
  const protectedTarget = target?.color === enemy && isGuarded(game, targetSquare);

  if (move.effect === "guard" || move.effect === "guard-area") {
    const guardedSquares = move.effect === "guard"
      ? [targetSquare]
      : areaSquares(targetSquare).concat(targetSquare);
    const protectedSquares = [];
    for (const square of guardedSquares) {
      const piece = game.chess.get(square);
      if (piece?.color === color && piece.type !== "k") {
        game.guarded[square] = { color, throughMove: game.turnMoves + 1 };
        protectedSquares.push(square.toUpperCase());
      }
    }
    return protectedSquares.length
      ? `protected your pieces on ${protectedSquares.join(", ")} until the opponent's next move`
      : "no friendly pieces were in the protective area";
  }

  if (move.effect === "focus") {
    game.focused[color] = { throughMove: game.turnMoves + 1, bonusCe: 2 };
    return "your next capture this turn gains 2 additional CE";
  }

  if (move.effect === "swap") {
    const firstPiece = game.chess.get(targetSquare);
    const secondPiece = game.chess.get(secondTarget);
    game.chess.remove(targetSquare);
    game.chess.remove(secondTarget);
    game.chess.put(firstPiece, secondTarget);
    game.chess.put(secondPiece, targetSquare);
    for (const attachments of [game.hosts, game.toolHosts]) {
      const firstAttachment = attachments[targetSquare];
      const secondAttachment = attachments[secondTarget];
      delete attachments[targetSquare];
      delete attachments[secondTarget];
      if (firstAttachment) attachments[secondTarget] = firstAttachment;
      if (secondAttachment) attachments[targetSquare] = secondAttachment;
    }
    return `swapped pieces on ${targetSquare} and ${secondTarget}`;
  }

  if (protectedTarget && !["area-freeze", "area-strike"].includes(move.effect)) {
    consumeGuard(game, targetSquare);
    return "the target's protection absorbed the technique";
  }

  if (move.effect === "push" || move.effect === "pull") {
    const destination = displacementDestination(game, context.hostSquare, targetSquare, move.effect);
    const piece = game.chess.remove(targetSquare);
    game.chess.put(piece, destination);
    moveAttachment(game.hosts, targetSquare, destination);
    moveAttachment(game.toolHosts, targetSquare, destination);
    return `${move.effect === "push" ? "pushed" : "pulled"} the target to ${destination}`;
  }

  if (move.effect === "freeze") {
    game.frozen[targetSquare] = { color: enemy, throughMove: game.turnMoves + 1 };
    return `froze the target on ${targetSquare.toUpperCase()} for its next turn`;
  }

  if (move.effect === "area-freeze") {
    const targets = areaEffectTargets(game, targetSquare, color);
    const frozenSquares = [];
    for (const { square } of targets) {
      if (consumeGuard(game, square)) continue;
      game.frozen[square] = { color: enemy, throughMove: game.turnMoves + 1 };
      frozenSquares.push(square);
    }
    return frozenSquares.length
      ? `froze ${frozenSquares.length} enemy piece${frozenSquares.length === 1 ? "" : "s"} on ${frozenSquares.map((square) => square.toUpperCase()).join(", ")} for a turn`
      : "protection absorbed the technique";
  }

  if (move.effect === "transfigure") {
    const piece = game.chess.get(targetSquare);
    game.chess.remove(targetSquare);
    game.chess.put({ type: "p", color: piece.color }, targetSquare);
    delete game.hosts[targetSquare];
    return `transfigured the target on ${targetSquare.toUpperCase()} into a pawn`;
  }

  const areaTargets = move.effect === "area-strike" ? areaEffectTargets(game, targetSquare, color) : [];
  const victims = move.effect === "area-strike"
    ? areaTargets
      .filter(({ square }) => !isGuarded(game, square))
      .sort((a, b) => PIECE_VALUES[b.piece.type] - PIECE_VALUES[a.piece.type])
      .slice(0, 2)
    : [{ square: targetSquare, piece: target }];
  if (move.effect === "area-strike") {
    areaTargets.filter(({ square }) => isGuarded(game, square)).forEach(({ square }) => consumeGuard(game, square));
  }
  const blockedVictims = victims.filter(({ square }) => consumeGuard(game, square));
  const unguardedVictims = victims.filter(({ square }) => !blockedVictims.some((item) => item.square === square));
  if (!unguardedVictims.length) return "the target's protection absorbed the technique";

  const trial = new Chess(game.chess.fen());
  unguardedVictims.forEach(({ square }) => trial.remove(square));
  if (trial.isCheck()) return "the technique was blocked to keep your king safe";
  unguardedVictims.forEach(({ square }) => game.chess.remove(square));
  const toolEffects = unguardedVictims.map(({ square, piece }) =>
    recordTechniqueCapture(game, color, square, piece, context.hostSquare));
  const effectMessages = [...new Set(toolEffects.flatMap(({ messages }) => messages))];
  const removed = unguardedVictims.map(({ square, piece }) => `${({ p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen" })[piece.type]} on ${square.toUpperCase()}`);
  return `removed ${removed.join(" and ")}${effectMessages.length ? ` · ${effectMessages.join(" · ")}` : ""}`;
}

export function useSpecialMove(game, hostSquare, moveKey, targetSquare, secondTarget = null) {
  const context = findSpecialMove(game, hostSquare, moveKey);
  if (!context) return { ok: false, message: "That sorcerer is not hosted by an active piece." };
  const { host, sorcerer, move } = context;
  if (game.chess.isGameOver()) return { ok: false, message: "The match is over." };
  if (game.actionsSealed) return { ok: false, message: "Your Binding Vow prevents special moves this turn." };
  if (game.specialMoveUsedThisTurn) return { ok: false, message: "Only one special move is allowed per turn." };
  if (!SUPPORTED_SPECIAL_EFFECTS.has(move.effect)) return { ok: false, message: "This special move has no implemented game effect." };
  if (game.usedSpecialMoves[host.color].includes(moveKey)) return { ok: false, message: "That special move has already been used." };
  if (game.ce[host.color] < move.cost) return { ok: false, message: "Not enough cursed energy." };

  const targets = specialMoveTargets(game, hostSquare, moveKey, move.effect === "swap" ? targetSquare : null);
  if (!targets.includes(move.effect === "swap" ? secondTarget : targetSquare)) {
    return { ok: false, message: "Choose a valid target for that special move." };
  }
  game.revealedToolsThisAction = [];
  const result = applySpecialEffect(game, { ...context, hostSquare }, targetSquare, secondTarget);
  game.ce[host.color] -= move.cost;
  game.usedSpecialMoves[host.color].push(moveKey);
  game.specialMoveUsedThisTurn = true;
  game.selected = null;
  game.selectedSorcerer = null;
  game.selectedSpecialMove = null;
  game.message = `${sorcerer.name} used ${move.name} on ${targetSquare.toUpperCase()} · ${result}.`;
  game.log = [`${sorcerer.name} used ${move.name} · ${result}`, ...game.log].slice(0, 8);
  return {
    ok: true,
    message: game.message,
    effectResult: result,
    toolReveals: [...game.revealedToolsThisAction],
  };
}

function consumeCaptureBonuses(game, color) {
  let bonus = 0;
  if (game.activeVow?.color === color && game.activeVow.effect === "capture-bonus") {
    bonus += game.activeVow.bonusCe;
    game.activeVow = null;
  }
  const focus = game.focused[color];
  if (focus && focus.throughMove >= game.turnMoves) {
    bonus += focus.bonusCe;
    game.focused[color] = null;
  }
  return bonus;
}

function isSafeRecoverySquare(game, piece, square) {
  const trial = new Chess(game.chess.fen());
  if (trial.get(square) || !trial.put(piece, square)) return false;
  return !trial.isCheck();
}

export function reverseCursedTechniqueTargets(game, color) {
  const capture = game.lastCapture;
  if (!capture || capture.capturedColor !== color || color !== game.chess.turn()
    || capture.piece.type === "p" || capture.blockRCT || game.rctUses[color] >= 2
    || game.ce[color] < RCT_COST || game.chess.isGameOver()) return [];
  const homeRank = color === "w" ? "2" : "7";
  const backRank = color === "w" ? "1" : "8";
  const rank = capture.piece.type === "p" ? homeRank : backRank;
  return HOME_FILES[capture.piece.type]
    .map((file) => `${file}${rank}`)
    .filter((square) => isSafeRecoverySquare(game, capture.piece, square));
}

export function useReverseCursedTechnique(game, color, square) {
  const capture = game.lastCapture;
  if (!capture || capture.capturedColor !== color || color !== game.chess.turn()) {
    return { ok: false, message: "There is no captured piece available for recovery." };
  }
  if (capture.blockRCT) return { ok: false, message: "The captured Zenin Cursed Tool blocks Reverse Cursed Technique." };
  if (capture.piece.type === "p") return { ok: false, message: "Reverse Cursed Technique cannot restore pawns." };
  if (game.rctUses[color] >= 2) return { ok: false, message: "Reverse Cursed Technique has reached its two-use limit." };
  if (game.ce[color] < RCT_COST) return { ok: false, message: `Reverse Cursed Technique costs ${RCT_COST} CE.` };
  if (!reverseCursedTechniqueTargets(game, color).includes(square)) {
    return { ok: false, message: "Choose an unoccupied home square that keeps your king safe." };
  }

  game.chess.put(capture.piece, square);
  if (capture.host) game.hosts[square] = capture.host;
  if (capture.toolHost) game.toolHosts[square] = capture.toolHost;
  game.ce[color] -= RCT_COST;
  game.rctUses[color] += 1;
  game.lastCapture = null;
  game.message = `Reverse Cursed Technique restored your ${capture.piece.type === "p" ? "pawn" : capture.piece.type === "n" ? "knight" : capture.piece.type === "b" ? "bishop" : capture.piece.type === "r" ? "rook" : "queen"} on ${square}.`;
  game.log = [game.message, ...game.log].slice(0, 8);
  return { ok: true, square, piece: capture.piece };
}

export function bindVow(game, vowId) {
  const vow = bindingVows.find((item) => item.id === vowId);
  const color = game.chess.turn();
  if (!vow) return { ok: false, message: "Choose a valid Binding Vow." };
  if (game.chess.isGameOver()) return { ok: false, message: "The match is over." };
  if (game.vowUsedThisTurn) return { ok: false, message: "Only one Binding Vow is allowed per turn." };
  if (game.ce[color] < vow.cost) return { ok: false, message: `That vow costs ${vow.cost} CE.` };
  if (vow.effect === "restraint" && (game.summonedThisTurn || game.specialMoveUsedThisTurn)) {
    return { ok: false, message: "Choose the Oath of Restraint before summoning or using a special move." };
  }

  game.ce[color] -= vow.cost;
  game.vowUsedThisTurn = true;
  if (vow.effect === "restraint") {
    addCe(game, color, vow.gainCe);
    game.actionsSealed = true;
    game.message = `${vow.name} bound · no summon or special move this turn; +${vow.gainCe} CE.`;
  } else {
    game.activeVow = { ...vow, color };
    game.message = `${vow.name} bound · your next capture this turn gains ${vow.bonusCe} additional CE.`;
  }
  game.selected = null;
  game.selectedSorcerer = null;
  game.selectedSpecialMove = null;
  game.log = [game.message, ...game.log].slice(0, 8);
  return { ok: true, message: game.message };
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
  const capturedHost = capturedPiece ? game.hosts[capturedSquare] || null : null;
  const capturedTool = capturedPiece ? game.toolHosts[capturedSquare] || null : null;
  const attackerTool = game.toolHosts[from] || null;
  const pendingToolCapture = game.pendingToolCapture;
  const color = game.chess.turn();
  const move = game.chess.move({ from, to, ...(promotion ? { promotion } : {}) });
  if (capturedPiece) {
    game.capturedPieces[color].push({ type: capturedPiece.type, color: capturedPiece.color });
    game.lastCapture = {
      piece: capturedPiece,
      capturedColor: capturedPiece.color,
      square: capturedSquare,
      host: capturedHost,
      toolHost: capturedTool,
    };
  } else {
    game.lastCapture = null;
  }
  relocateHost(game, move);
  game.turnMoves += 1;
  const baseCe = 1 + (move.captured ? 3 : 0);
  addCe(game, color, baseCe);
  const toolResult = capturedPiece
    ? resolveCursedToolCapture(game, color, to, capturedSquare, capturedPiece, attackerTool, capturedTool)
    : { messages: [], blockRCT: false };
  if (capturedPiece) game.lastCapture.blockRCT = toolResult.blockRCT;
  const captureBonus = move.captured ? consumeCaptureBonuses(game, color) : 0;
  if (captureBonus) addCe(game, color, captureBonus);
  game.activeVow = null;
  game.focused[color] = null;
  game.summonedThisTurn = false;
  game.specialMoveUsedThisTurn = false;
  game.toolUsedThisTurn = false;
  game.vowUsedThisTurn = false;
  game.actionsSealed = false;
  game.selected = null;
  game.selectedSorcerer = null;
  game.selectedSpecialMove = null;
  game.selectedToolHostSquare = null;
  game.pendingPromotion = null;
  game.pendingToolCapture = null;
  game.zones = game.zones.filter((zone) => zone.expiresAfter > game.turnMoves);
  for (const [square, frozen] of Object.entries(game.frozen)) {
    if (frozen.throughMove < game.turnMoves) delete game.frozen[square];
  }
  for (const [square, guard] of Object.entries(game.guarded)) {
    if (guard.throughMove < game.turnMoves) delete game.guarded[square];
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
  const toolText = toolResult.messages.length ? ` · ${toolResult.messages.join(" · ")}` : "";
  const logEntry = `${mover} ${pieceName}${captureText}${promotionText} · +${baseCe + captureBonus} CE${toolText}`;
  game.log = [logEntry, ...game.log].slice(0, 8);
  // Keep the position after the move and its capture effects, before the next turn's techniques.
  game.moveHistory.push({ color: move.color, piece: move.piece, san: move.san, fen: game.chess.fen() });
  return {
    ok: true,
    move,
    capturedPiece,
    toolCapture: pendingToolCapture,
    toolReveal: toolResult.revealedTool ? { ...toolResult.revealedTool, piece: capturedPiece } : null,
  };
}

export function positionAfterPly(game, ply) {
  const entry = game.moveHistory[ply - 1];
  return entry ? new Chess(entry.fen) : null;
}

export function summonSorcerer(game, id, square) {
  const color = game.chess.turn();
  const sorcerer = game.roster[color].find((item) => item.id === id);
  if (!sorcerer || game.used[color].includes(id)) return { ok: false, message: "That sorcerer is not available." };
  if (game.actionsSealed) return { ok: false, message: "Your Binding Vow prevents summoning this turn." };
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
    game.zones.push({ center: square, color: sorcerer.color, id, owner: color, expiresAfter: game.turnMoves + 2 });
  }
  const effect = applyDomain(game, sorcerer, square, color);
  game.message = `${sorcerer.name} summoned on ${square.toUpperCase()}${sorcerer.domain ? ` · ${sorcerer.domain.name}: ` : " · "}${effect} Make your move to end the turn.`;
  game.log = [`${sorcerer.name} summoned on ${square} · ${effect}`, ...game.log].slice(0, 8);
  game.selected = null;
  game.selectedSorcerer = null;
  game.selectedSpecialMove = null;
  return {
    ok: true,
    message: game.message,
    effectResult: effect,
  };
}
