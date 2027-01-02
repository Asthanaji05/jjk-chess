import {
  MAX_CE,
  RCT_COST,
  bindVow,
  cursedToolCaptureTargets,
  createGame,
  domainsAtSquare,
  legalMoves,
  movePiece,
  positionAfterPly,
  randomSorcererRoster,
  reverseCursedTechniqueTargets,
  specialMoveTargets,
  summonSorcerer,
  useReverseCursedTechnique,
  useCursedToolActivation,
  useSpecialMove,
} from "./game.js";
import { renderChessPiece } from "./chessPieces.js";
import { squareInArrowDirection } from "./boardNavigation.js";
import { cursedEnergyChange } from "./energyFeedback.js";
import { MATCH_HISTORY_LIMIT, readMatchHistory, saveMatchRecord } from "./matchHistory.js";
import {
  PROFILE_ACHIEVEMENTS,
  applyLocalProfileSelection,
  createLocalProfile,
  readLocalProfiles,
  saveLocalProfile,
  updateProfilesForMatch,
} from "./localProfiles.js";
import sorcerers from "./data/sorcerers.json";
import bindingVows from "./data/bindingVows.json";
import cursedTools from "./data/cursedTools.json";
import "./style.css";
import "./sorcerer-theme.css";

const sorcererIcons = import.meta.glob("./assets/sorcerers-crests/*.svg", {
  eager: true,
  query: "?raw",
  import: "default",
});
const facePortraits = import.meta.glob("./assets/sorcerer-faces/96px/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});
const fullPortraits = import.meta.glob("./assets/sorcerer-faces/full/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});
const mascotArt = import.meta.glob("./assets/jujutsu-mascots/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});
const landingMascotArt = import.meta.glob("./assets/jujutsu-mascots/landing/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const momentPieceArt = import.meta.glob("./assets/chess-pieces/3d-staunton/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});
const cursedToolArt = import.meta.glob("./assets/cursed-tools/*.png", {
  query: "?url",
  import: "default",
});
const sorcererById = new Map(sorcerers.map((sorcerer) => [sorcerer.id, sorcerer]));
const cursedToolById = new Map(cursedTools.map((tool) => [tool.id, tool]));
const cursedToolImageSources = new Map();
const cursedToolImageLoads = new Map();
const PIECE_NAMES = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
const STARTING_TOOL_HOSTS = {
  w: ["a2", "b2", "c2", "d2", "e2", "f2", "g2", "h2", "a1", "b1", "c1", "d1", "f1", "g1", "h1"],
  b: ["a7", "b7", "c7", "d7", "e7", "f7", "g7", "h7", "a8", "b8", "c8", "d8", "f8", "g8", "h8"],
};
const PROMOTION_PIECES = [
  { type: "q", name: "Queen" },
  { type: "r", name: "Rook" },
  { type: "b", name: "Bishop" },
  { type: "n", name: "Knight" },
];
const app = document.querySelector("#app");
const energyAnnouncements = document.querySelector("#energy-announcements");
const compactMatch = window.matchMedia("(max-width: 900px)");
let game = createGame();
let screen = "landing";
let pendingCapture = null;
let captureFeedback = null;
let matchHistory = [];
let matchHistoryError = "";
let localProfiles = [];
let profileError = "";
let profileCreationColor = null;
let setup = {
  names: { w: "Player 1", b: "Player 2" },
  rosters: { w: [], b: [] },
  tools: { w: { id: "", square: "" }, b: { id: "", square: "" } },
  avatars: { w: null, b: null },
  profileIds: { w: null, b: null },
  // Multi-step, privacy-first flow: only the active player may see their
  // roster and hidden tool. The other side configures after a device pass.
  stage: "white-config",
  step: 0,
};

let settings = {
  reduceMotion: false,
  confirmCaptures: false,
  pieceStyle: "3d-staunton",
  flipBoardWithTurns: true,
};
let auxiliaryReturnScreen = "landing";
let lastRenderedScreen = null;
let summonCard = null;
let animateSummon = false;
let summonStage = null;
let summonChargeTimer = null;
let historyPreviewPly = null;
let matchControlsOpen = false;
let gameEndingFeedback = null;
let manualResult = null;
let specialEvent3D = null;
let specialEvent3DTimer = null;
let playerElapsedMs = { w: 0, b: 0 };
let turnStartedAt = null;
let renderedEnergy = {};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function characterImage(id, mode = "face", className = "") {
  const imageMap = mode === "mascot" ? mascotArt : mode === "full" ? fullPortraits : facePortraits;
  const folder = mode === "mascot" ? "jujutsu-mascots" : `sorcerer-faces/${mode === "full" ? "full" : "96px"}`;
  const lookup = (assets, assetFolder) => assets[`./assets/${assetFolder}/${id}.png`]
    || Object.entries(assets).find(([path]) => path.toLowerCase() === `./assets/${assetFolder}/${id}.png`)?.[1];
  const source = lookup(imageMap, folder)
    || (mode !== "mascot" ? lookup(mascotArt, "jujutsu-mascots") : null);
  if (!source) throw new Error(`Missing ${mode} art for sorcerer: ${id}`);
  return `<img class="${className}" src="${source}" alt="" aria-hidden="true">`;
}

function renderMomentPiece(type, color, className = "moment-piece") {
  const source = momentPieceArt[`./assets/chess-pieces/3d-staunton/${color}${type}.png`];
  return source ? `<img class="${className}" src="${source}" alt="" aria-hidden="true">` : "";
}

function setupName(color) {
  return setup.names[color].trim() || (color === "w" ? "Player 1" : "Player 2");
}

function rosterIsComplete(color) {
  return setup.rosters[color].length === 8;
}

function setupIsReady() {
  return ["w", "b"].every((color) => rosterIsComplete(color) && setupName(color)
    && cursedToolById.has(setup.tools[color].id)
    && STARTING_TOOL_HOSTS[color].includes(setup.tools[color].square));
}

function setupStageComplete(color) {
  return setupName(color) && rosterIsComplete(color)
    && cursedToolById.has(setup.tools[color].id)
    && STARTING_TOOL_HOSTS[color].includes(setup.tools[color].square);
}

function randomToolLoadout(color) {
  const tool = cursedTools[Math.floor(Math.random() * cursedTools.length)];
  const hostSquares = STARTING_TOOL_HOSTS[color];
  return {
    id: tool.id,
    square: hostSquares[Math.floor(Math.random() * hostSquares.length)],
  };
}

function showSummonCard(sorcerer, square, result) {
  summonCard = { sorcerer, square, result };
  animateSummon = true;
  summonStage = summonMotionEnabled() ? "charging" : "card";
  showSpecialEvent3D(sorcerer.domain ? "domain" : "summon", sorcerer.color, { hold: true });
  render();
  if (summonStage === "charging") {
    summonChargeTimer = setTimeout(() => {
      summonChargeTimer = null;
      summonStage = "card";
      const match = app.querySelector(".app-shell");
      if (match) match.inert = false;
      openSummonCinematic(square);
    }, 700);
  } else {
    openSummonCinematic(square);
  }
}

function summonMotionEnabled() {
  return !settings.reduceMotion && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function showSpecialEvent3D(kind, color = "#37d9b0", { hold = false } = {}) {
  clearTimeout(specialEvent3DTimer);
  specialEvent3D = { kind, color };
  specialEvent3DTimer = hold ? null : setTimeout(clearSpecialEvent3D, 3000);
}

function clearSpecialEvent3D() {
  const kind = specialEvent3D?.kind;
  specialEvent3D = null;
  specialEvent3DTimer = null;
  const eventView = app.querySelector(".special-event-3d");
  if (!eventView) return;
  eventView.classList.remove("special-event-3d", `event-${kind}`);
  eventView.style.removeProperty("--event-color");
  for (const piece of eventView.querySelectorAll(".board [data-resting-src]")) {
    piece.src = piece.dataset.restingSrc;
    piece.classList.remove("piece-three-d");
    delete piece.dataset.restingSrc;
  }
}

function resetMatchEffects() {
  clearTimeout(specialEvent3DTimer);
  clearTimeout(summonChargeTimer);
  specialEvent3DTimer = null;
  summonChargeTimer = null;
  summonStage = null;
  specialEvent3D = null;
  summonCard = null;
  animateSummon = false;
}

function formatPlayerTime(color, now = performance.now()) {
  const runningTime = screen === "match" && turnStartedAt !== null && currentColor() === color
    ? Math.max(0, now - turnStartedAt)
    : 0;
  return `${((playerElapsedMs[color] + runningTime) / 1000).toFixed(2)} s`;
}

function updatePlayerClocks() {
  const now = performance.now();
  for (const color of ["w", "b"]) {
    const clock = app.querySelector(`[data-player-clock="${color}"]`);
    if (clock) clock.textContent = formatPlayerTime(color, now);
  }
}

function finishPlayerTurnClock(color) {
  if (turnStartedAt === null) return;
  playerElapsedMs[color] += Math.max(0, performance.now() - turnStartedAt);
  turnStartedAt = game.chess.isGameOver() ? null : performance.now();
}

function resetSetup() {
  gameEndingFeedback = null;
  manualResult = null;
  pendingCapture = null;
  matchControlsOpen = false;
  resetMatchEffects();
  playerElapsedMs = { w: 0, b: 0 };
  turnStartedAt = null;
  setup.rosters = { w: randomSorcererRoster(), b: randomSorcererRoster() };
  setup.tools = { w: randomToolLoadout("w"), b: randomToolLoadout("b") };
  setup.avatars = { w: null, b: null };
  setup.profileIds = { w: null, b: null };
  setup.stage = "white-config";
  setup.step = 0;
}

function readableError(error) {
  return error instanceof Error ? error.message : "An unknown storage error occurred.";
}

function refreshLocalData() {
  try {
    matchHistory = readMatchHistory();
    matchHistoryError = "";
  } catch (error) {
    matchHistory = [];
    matchHistoryError = readableError(error);
  }
  try {
    localProfiles = readLocalProfiles();
    profileError = "";
  } catch (error) {
    localProfiles = [];
    profileError = readableError(error);
  }
}

function saveSelectedProfile(color) {
  const profileId = setup.profileIds[color];
  if (!profileId) return true;
  if (!rosterIsComplete(color)) {
    profileError = "Choose eight characters to save the profile roster.";
    return false;
  }

  const profile = localProfiles.find((item) => item.id === profileId);
  if (!profile) {
    profileError = "The selected local profile could not be found.";
    return false;
  }

  try {
    localProfiles = saveLocalProfile({
      ...profile,
      name: setupName(color),
      roster: setup.rosters[color].map(({ id }) => id),
      avatar: setup.avatars[color] || profile.avatar || setup.rosters[color][0]?.id,
    });
    profileError = "";
    return true;
  } catch (error) {
    profileError = readableError(error);
    return false;
  }
}

function renderProfileSummary(color) {
  const profile = localProfiles.find((item) => item.id === setup.profileIds[color]);
  if (!profile) return `<p class="profile-temporary">Temporary player · not saved as a profile.</p>`;
  const badges = PROFILE_ACHIEVEMENTS.map((achievement) => {
    const earned = profile.achievements.includes(achievement.id);
    return `<span class="profile-badge ${earned ? "badge-earned" : ""}" title="${escapeHtml(achievement.description)}">${escapeHtml(achievement.label)}</span>`;
  }).join("");
  const mastery = sorcerers.map((sorcerer) => {
    return `<li><span>${escapeHtml(sorcerer.name)}</span><b>${profile.mastery[sorcerer.id] || 0}</b></li>`;
  }).join("");
  return `<details class="profile-progress">
    <summary>${profile.stats.wins}W · ${profile.stats.losses}L · ${profile.stats.draws}D · ${profile.achievements.length} badges</summary>
    <div class="profile-progress-body">
      <p>${profile.stats.matches} matches · ${profile.stats.captures} captures · ${profile.stats.summons} summons</p>
      <div class="profile-badges">${badges}</div>
      <p class="profile-mastery-label">ROSTER MASTERY · COMPLETED MATCHES BY CHARACTER</p>
      <ul class="profile-mastery">${mastery}</ul>
    </div>
  </details>`;
}

function renderAvatarPicker(color) {
  const activeAvatar = setup.avatars[color] || setup.rosters[color][0]?.id || sorcerers[0].id;
  return `<div class="avatar-picker" role="radiogroup" aria-label="Profile picture">
    ${sorcerers.map((sorcerer) => `
      <button class="avatar-option ${activeAvatar === sorcerer.id ? "is-active" : ""}" type="button"
        role="radio" aria-checked="${activeAvatar === sorcerer.id}" aria-label="${escapeHtml(sorcerer.name)}"
        data-avatar-pick="${sorcerer.id}" data-avatar-color="${color}"
        title="${escapeHtml(sorcerer.name)}" style="--sorcerer-color:${sorcerer.color}">
        ${characterImage(sorcerer.id, "face", "avatar-face")}
      </button>`).join("")}
  </div>`;
}

function renderProfileControls(color) {
  const opponentColor = color === "w" ? "b" : "w";
  const selectedProfile = setup.profileIds[color];
  return `<section class="profile-control">
    <label><span>${color === "w" ? "WHITE" : "BLACK"} LOCAL PROFILE</span>
      <select data-profile-select="${color}">
        <option value="" ${selectedProfile ? "" : "selected"}>Temporary player</option>
        ${localProfiles.map((profile) => `<option value="${escapeHtml(profile.id)}" ${selectedProfile === profile.id ? "selected" : ""} ${setup.profileIds[opponentColor] === profile.id ? "disabled" : ""}>${escapeHtml(profile.name)}</option>`).join("")}
      </select>
    </label>
    ${renderAvatarPicker(color)}
    <button class="button profile-save-button" type="button" data-action="save-profile" data-profile-color="${color}" ${setupStageComplete(color) ? "" : "disabled"}>${selectedProfile ? "Save profile" : "Create profile"}</button>
    ${renderProfileSummary(color)}
  </section>`;
}

function renderCrest(id) {
  const icon = sorcererIcons[`./assets/sorcerers-crests/${id}.svg`];
  if (!icon) throw new Error(`Missing sorcerer crest: ${id}`);
  return icon.replace(/ id="[^"]+"/g, "").replace("<svg ", '<svg class="crest" aria-hidden="true" ');
}

function renderThemedCrest(id, className) {
  return `<span class="${className}" data-crest="${id}" aria-hidden="true">${renderCrest(id)}</span>`;
}

function currentColor() {
  return game.chess.turn();
}

function boardIsFlipped() {
  return settings.flipBoardWithTurns && currentColor() === "b";
}

function boardEntrySquare() {
  return currentColor() === "w" ? "e2" : "e7";
}

function historicalPosition() {
  if (historyPreviewPly === null) return game.chess;
  return positionAfterPly(game, historyPreviewPly) ?? game.chess;
}

function selectedMoves() {
  return game.selected ? legalMoves(game, game.selected).map((move) => move.to) : [];
}

function renderSquare(square, piece, row, file, destinations, specialTargets = [], toolTargets = [], flipped = false, position = game.chess, previewing = false) {
  const host = previewing ? null : game.hosts[square];
  const zones = previewing ? [] : domainsAtSquare(game.zones, square);
  const isSelected = game.selected === square;
  const hasMove = destinations.includes(square);
  const isToolTarget = toolTargets.includes(square);
  const isSpecialTarget = specialTargets.includes(square) || isToolTarget;
  const isFrozen = !previewing && Boolean(game.frozen[square] && game.frozen[square].color === currentColor());
  const isCheckedKing = piece?.type === "k" && piece.color === position.turn() && position.isCheck();
  const light = (row + file) % 2 === 0;
  const classes = ["square", light ? "light" : "dark"];
  if (isSelected) classes.push("selected");
  if (hasMove) classes.push(piece ? "capture-hint" : "move-hint");
  if (isSpecialTarget) classes.push("technique-target");
  if (isToolTarget) classes.push("tool-target");
  if (game.selectedSpecialMove?.firstTarget === square) classes.push("technique-first-target");
  if (zones.length) classes.push("domain-square");
  if (zones.length > 1) classes.push("domain-overlap");
  if (isFrozen) classes.push("frozen");
  if (isCheckedKing) classes.push("king-in-check");
  const zoneLabel = zones.map(({ id, owner }) =>
    `${owner === "w" ? "White" : "Black"} domain ${sorcererById.get(id).domain.name}`).join(", ");
  const squareLabel = `${square}${piece ? `, ${piece.color === "w" ? "white" : "black"} ${PIECE_NAMES[piece.type]}` : ""}${host ? ", sorcerer hosted" : ""}${isSelected ? ", selected" : ""}${hasMove ? piece ? ", legal capture destination" : ", legal move destination" : ""}${isToolTarget ? ", cursed-tool capture target" : isSpecialTarget ? ", special technique target" : ""}${isFrozen ? ", frozen" : ""}${isCheckedKing ? ", in check" : ""}${zoneLabel ? `, ${zoneLabel}` : ""}`;
  const isTabStop = !previewing && (game.selected ? isSelected : square === boardEntrySquare());

  const pieceContent = piece
    ? renderChessPiece(piece.type, piece.color, specialEvent3D ? "3d-staunton" : settings.pieceStyle, settings.pieceStyle)
    : "";
  const hostContent = host
    ? `<span class="host-mark" style="--sorcerer-color:${sorcererById.get(host.id).color}">${renderCrest(host.id)}</span>`
    : "";
  const coordinates = [
    file === 0 ? `<span class="rank-label">${flipped ? row + 1 : 8 - row}</span>` : "",
    row === 7 ? `<span class="file-label">${String.fromCharCode(97 + (flipped ? 7 - file : file))}</span>` : "",
  ].join("");
  const domainLayers = zones.map(({ id, color, center, owner }) => {
    const entering = animateSummon && summonCard.square === center && summonCard.sorcerer.id === id && owner === currentColor();
    return `<span class="domain-layer domain-${id}${entering ? " is-expanding" : ""}" style="--domain-color:${color}" aria-hidden="true"></span>`;
  }).join("");
  const isSummonHost = !previewing && summonStage && summonCard.square === square && summonMotionEnabled();
  if (isSummonHost) classes.push("summon-host-focus");
  const summonFlash = isSummonHost ? renderHostLight() : "";

  return `<button class="${classes.join(" ")}" data-square="${square}" aria-label="${escapeHtml(squareLabel)}" aria-pressed="${isSelected}" tabindex="${isTabStop ? "0" : "-1"}" type="button">${domainLayers}${pieceContent}${hostContent}${coordinates}${summonFlash}</button>`;
}

function renderHostLight() {
  const sparks = Array.from({ length: 8 }, (_, index) =>
    `<i style="--spark-angle:${index * 45 + 16}deg;--spark-delay:${index % 3 * 35}ms"></i>`).join("");
  return `<span class="summon-host-light" aria-hidden="true">
    <span class="summon-glass"></span>
    <span class="summon-sparks">${sparks}</span>
    <span class="summon-beam"></span>
    <span class="summon-shockwave"></span>
  </span>`;
}

function frameSummonHost() {
  const host = app.querySelector(".summon-host-focus");
  if (!host) return;
  const slot = host.closest(".board-slot");
  const frame = slot.querySelector(".board-frame").getBoundingClientRect();
  const square = host.getBoundingClientRect();
  const x = square.left - frame.left + square.width / 2;
  const y = square.top - frame.top + square.height / 2;
  slot.style.setProperty("--summon-pivot", `${x}px ${y}px`);
  slot.style.setProperty("--summon-yaw", x < frame.width / 2 ? "-9deg" : "9deg");
  slot.style.setProperty("--summon-light", summonCard.sorcerer.color);
  slot.classList.add("summon-focus");
}

function finishSummonFocus(hostSquare) {
  clearTimeout(summonChargeTimer);
  summonChargeTimer = null;
  summonStage = null;
  clearSpecialEvent3D();
  const match = app.querySelector(".app-shell");
  if (!match) return;
  match.inert = false;
  match.querySelector(".board-slot")?.classList.remove("summon-focus");
  match.querySelector(".summon-host-focus")?.classList.remove("summon-host-focus");
  match.querySelector(".summon-host-light")?.remove();
  match.querySelector(`[data-square="${hostSquare}"]`)?.focus({ preventScroll: true });
}

function renderBoard() {
  const flipped = boardIsFlipped();
  const previewing = historyPreviewPly !== null;
  const position = historicalPosition();
  const board = position.board();
  const destinations = previewing ? [] : selectedMoves();
  const selectedAbility = previewing ? null : game.selectedSpecialMove;
  const targets = selectedAbility
    ? specialMoveTargets(game, selectedAbility.hostSquare, selectedAbility.key, selectedAbility.firstTarget)
    : [];
  const toolTargets = game.selectedToolHostSquare
    ? cursedToolCaptureTargets(game, game.selectedToolHostSquare)
    : [];
  const visualBoard = flipped
    ? [...board].reverse().map((rank) => [...rank].reverse())
    : board;
  return visualBoard.map((rank, row) => rank.map((piece, file) => {
    const logicalRow = flipped ? 7 - row : row;
    const logicalFile = flipped ? 7 - file : file;
    const square = `${String.fromCharCode(97 + logicalFile)}${8 - logicalRow}`;
    return renderSquare(square, piece, row, file, destinations, targets, toolTargets, flipped, position, previewing);
  }).join("")).join("");
}

function renderRoster() {
  const color = currentColor();
  return game.roster[color].map((sorcerer) => {
    const used = game.used[color].includes(sorcerer.id);
    const affordable = game.ce[color] >= sorcerer.cost;
    const active = game.selectedSorcerer === sorcerer.id;
    const disabled = used || !affordable || game.summonedThisTurn || game.chess.isGameOver() || manualResult;
    const label = used ? "SUMMONED" : !affordable ? `${sorcerer.cost - game.ce[color]} CE NEEDED`
      : game.summonedThisTurn ? "NEXT TURN" : "READY";
    const details = sorcerer.specialMoves.map((move) => `${move.name}: ${move.description}`).join(" · ");
    const title = escapeHtml(`${sorcerer.name} · ${sorcerer.domain?.name || "No domain"} · ${label} · ${details}`);
    return `<button class="roster-card ${active ? "card-active" : ""}" data-summon="${sorcerer.id}" style="--sorcerer-color:${sorcerer.color}" type="button" ${disabled ? "disabled" : ""} aria-pressed="${active}" title="${title}">
      ${characterImage(sorcerer.id, "face", "roster-face")}
      ${renderThemedCrest(sorcerer.id, "roster-crest")}
      <span class="roster-overlay"><strong>${escapeHtml(sorcerer.name)}</strong><small>${label}</small></span>
      <span class="roster-ce-cost">${sorcerer.cost} CE</span>
    </button>`;
  }).join("");
}

function renderCursedToolControls() {
  const color = currentColor();
  const toolId = game.weaponChoices[color];
  if (!toolId) return "";
  const tool = cursedToolById.get(toolId);
  const hostSquare = Object.entries(game.toolHosts).find(([, host]) => host.color === color)?.[0];
  const canActivate = Boolean(tool?.effects.some((effect) => effect.trigger === "on-activation"));
  const targets = hostSquare ? cursedToolCaptureTargets(game, hostSquare) : [];
  const active = game.selectedToolHostSquare === hostSquare;
  const status = !hostSquare
    ? "HOST CAPTURED · TOOL INACTIVE"
    : tool?.implementationStatus === "deferred"
      ? "FUTURE MECHANIC"
      : tool?.implementationStatus === "core-rule"
        ? "CORE CHESS RULE"
        : game.toolUsedThisTurn && canActivate ? "USED THIS TURN" : "EQUIPPED";
  return `<details class="cursed-tool-section sidebar-foldout" ${active ? "open" : ""}>
    <summary><span class="foldout-label"><small>HIDDEN CURSED TOOL</small><strong>${escapeHtml(tool.name)}</strong></span><span class="roster-count">${status}</span></summary>
    <div class="foldout-body"><div class="cursed-tool-card">${toolImage(tool.id, "cursed-tool-art")}<p>${escapeHtml(tool.description)}</p></div>
    ${canActivate && hostSquare ? `<button class="tool-activation-button ${active ? "is-active" : ""}" type="button"
      data-tool-activation="${hostSquare}" aria-pressed="${active}"
      ${game.toolUsedThisTurn || !targets.length ? "disabled" : ""}>
      ${game.toolUsedThisTurn ? "Slaughter Demon · used" : `Activate Slaughter Demon${targets.length ? ` · ${targets.length} target${targets.length === 1 ? "" : "s"}` : ""}`}
    </button>` : ""}
    ${active ? `<p class="technique-hint" role="status">Choose an outlined piece two clear squares away. <button type="button" data-action="cancel-tool">Cancel</button></p>` : ""}
  </div></details>`;
}

function renderSpecialMoveControls() {
  const color = currentColor();
  const hosted = Object.entries(game.hosts)
    .filter(([, host]) => host.color === color)
    .map(([square, host]) => ({ square, sorcerer: sorcererById.get(host.id) }))
    .filter(({ sorcerer }) => sorcerer?.specialMoves.length);
  if (!hosted.length) {
    return `<details class="special-moves-section sidebar-foldout"><summary><span class="foldout-label"><small>HOSTED TECHNIQUES</small><strong>Special moves</strong></span><span class="roster-count">0</span></summary><div class="foldout-body"><p class="section-description">Summon a sorcerer to unlock their techniques.</p></div></details>`;
  }
  const hostControls = hosted.map(({ square, sorcerer }) => `
    <div class="special-host-group">
      <p><span class="sorcerer-avatar" style="--sorcerer-color:${sorcerer.color}">${renderCrest(sorcerer.id)}</span>
        <span><strong>${escapeHtml(sorcerer.name)}</strong><small>HOST · ${square.toUpperCase()}</small></span></p>
      <div class="special-move-list">${sorcerer.specialMoves.map((move) => {
        const used = game.usedSpecialMoves[color].includes(move.splMoveKey);
        const active = game.selectedSpecialMove?.key === move.splMoveKey
          && game.selectedSpecialMove.hostSquare === square;
        const noTargets = !specialMoveTargets(game, square, move.splMoveKey).length;
        const availability = used ? "Already used this match"
          : game.actionsSealed ? "Locked by Binding Vow"
            : game.specialMoveUsedThisTurn ? "Already used this turn"
              : game.ce[color] < move.cost ? `${move.cost - game.ce[color]} more CE needed`
                : noTargets ? "No valid target right now" : "Select to show targets";
        const disabled = used || game.ce[color] < move.cost || game.actionsSealed
          || game.specialMoveUsedThisTurn || noTargets;
        return `<button class="special-move-button ${active ? "is-active" : ""}" type="button"
          data-special-move="${escapeHtml(move.splMoveKey)}" data-host-square="${square}"
          aria-pressed="${active}" title="${escapeHtml(move.description)}" ${disabled ? "disabled" : ""}>
          <span class="special-move-copy"><strong>${escapeHtml(move.name)}</strong><small>${escapeHtml(move.description)}</small><small class="special-move-state">${escapeHtml(availability)}</small></span><b>${used ? "USED" : `${move.cost} CE`}</b>
        </button>`;
      }).join("")}</div>
    </div>`).join("");
  return `<details class="special-moves-section sidebar-foldout" ${game.selectedSpecialMove ? "open" : ""}>
    <summary><span class="foldout-label"><small>HOSTED TECHNIQUES</small><strong>Special moves</strong></span><span class="roster-count">${game.specialMoveUsedThisTurn ? "1/1" : "0/1"}</span></summary>
    <div class="foldout-body">
    <p class="section-description">Choose a technique, then select its highlighted target. Each move can be used once per match.</p>
    ${hostControls}
    ${game.selectedSpecialMove ? (() => {
      const selectedHost = hosted.find(({ square }) => square === game.selectedSpecialMove.hostSquare);
      const selectedMove = selectedHost?.sorcerer.specialMoves.find(({ splMoveKey }) => splMoveKey === game.selectedSpecialMove.key);
      const hint = selectedMove?.effect === "area-strike"
        ? "Choose a highlighted enemy square as the center. Up to two highest-value enemy pieces in its 3×3 impact area will be removed."
        : selectedMove?.effect === "area-freeze"
          ? "Choose a highlighted enemy square as the center of the 3×3 freeze area."
          : selectedMove?.effect === "strike"
            ? "Choose an enemy piece anywhere on the board to remove."
            : game.selectedSpecialMove.firstTarget
              ? "Select a highlighted square to complete the swap."
              : "Select a highlighted square to use this special move.";
      return `<p class="technique-hint" role="status">${escapeHtml(hint)} <button type="button" data-action="cancel-special">Cancel</button></p>`;
    })() : ""}
  </div></details>`;
}

function renderBindingVows() {
  const color = currentColor();
  return `<details class="binding-vows-section sidebar-foldout"><summary><span class="foldout-label"><small>MAKE A SACRIFICE</small><strong>Binding Vows</strong></span><span class="roster-count">${game.vowUsedThisTurn ? "BOUND" : "OPTIONAL"}</span></summary><div class="foldout-body">
    <p class="section-description">A vow can only be chosen once per turn; its consequence lasts through your next chess move.</p>
    <div class="binding-vow-list">${bindingVows.map((vow) => {
      const restraintBlocked = vow.effect === "restraint" && (game.summonedThisTurn || game.specialMoveUsedThisTurn);
      const disabled = game.vowUsedThisTurn || game.actionsSealed || restraintBlocked || game.ce[color] < vow.cost;
      return `<button class="binding-vow-button" type="button" data-vow-id="${vow.id}" title="${escapeHtml(vow.description)}" ${disabled ? "disabled" : ""}>
        <span><strong>${escapeHtml(vow.name)}</strong><small>${escapeHtml(vow.description)}</small></span><b>${vow.cost} CE</b>
      </button>`;
    }).join("")}</div>
  </div></details>`;
}

function renderEnergy(color, label) {
  const active = currentColor() === color && !game.chess.isGameOver();
  const value = game.ce[color];
  const previous = renderedEnergy[color];
  const delta = cursedEnergyChange(previous, value);
  const pips = Array.from({ length: MAX_CE }, (_, index) => {
    const filled = index < value;
    const gained = filled && delta.amount > 0 && index >= previous;
    return `<i class="${filled ? "filled" : ""}${gained ? " gained" : ""}"></i>`;
  }).join("");
  const inCheck = active && !manualResult && game.chess.isCheck();
  const side = color === "w" ? "White" : "Black";
  return `<section class="energy-block energy-side-${color} ${active ? `energy-active energy-active-${color}` : ""} ${inCheck ? "energy-check" : ""}" aria-label="${escapeHtml(label)}, ${side}, ${value} of ${MAX_CE} cursed energy${inCheck ? ", in check" : ""}">
    <div class="energy-head"><span class="player-dot ${color}"></span><strong>${escapeHtml(label)}</strong>${active ? '<span class="energy-turn">TURN</span>' : ""}
      <span class="energy-score"><b>${value}</b><small>/${MAX_CE} CE</small>${delta.label ? `<span class="energy-delta ${delta.amount < 0 ? "spent" : "gained"}" aria-hidden="true">${delta.label}</span>` : ""}</span>
    </div>
    <div class="energy-pips" aria-hidden="true">${pips}</div>
    <div class="energy-clock"><span>TIME</span><time data-player-clock="${color}">${formatPlayerTime(color)}</time></div>
  </section>`;
}

function announceEnergyChanges() {
  const changes = ["w", "b"].flatMap((color) => {
    const { amount } = cursedEnergyChange(renderedEnergy[color], game.ce[color]);
    if (!amount) return [];
    return [`${setupName(color)} ${amount > 0 ? "gained" : "spent"} ${Math.abs(amount)} cursed energy, ${game.ce[color]} of ${MAX_CE} remaining.`];
  });
  if (changes.length) energyAnnouncements.textContent = changes.join(" ");
  renderedEnergy = { ...game.ce };
}

function renderCapturedTray(color, className = "") {
  const pieces = game.capturedPieces[color];
  const capturedColor = color === "w" ? "b" : "w";
  const counts = pieces.reduce((totals, piece) => {
    totals[piece.type] = (totals[piece.type] || 0) + 1;
    return totals;
  }, {});
  const icons = ["q", "r", "b", "n", "p"]
    .filter((type) => counts[type])
    .map((type) => `<span class="captured-piece" title="${counts[type]} ${capturedColor === "w" ? "white" : "black"} ${PIECE_NAMES[type]}${counts[type] === 1 ? "" : "s"}">
      ${renderChessPiece(type, capturedColor, settings.pieceStyle)}${counts[type] > 1 ? `<b>${counts[type]}</b>` : ""}
    </span>`).join("");
  return `<section class="captured-tray ${className} ${color === "b" ? "captured-tray-right" : ""}" aria-label="${escapeHtml(setupName(color))} captures">
    <span class="captured-tray-label"><strong>${escapeHtml(setupName(color))}</strong><small>${pieces.length} captured</small></span>
    <div class="captured-icons" aria-live="polite">${icons || '<span class="capture-empty">—</span>'}</div>
  </section>`;
}

function renderMoveHistory() {
  const moves = game.moveHistory;
  if (!moves.length) return `<li class="history-empty">No moves yet</li>`;
  const turnCount = Math.ceil(moves.length / 2);
  const firstVisibleTurn = Math.max(0, turnCount - 7);
  const renderMove = (move, ply) => {
    if (!move) return `<span class="history-move history-move-empty">—</span>`;
    const active = historyPreviewPly === ply;
    const side = move.color === "w" ? "White" : "Black";
    return `<button class="history-move ${active ? "history-move-active" : ""}" type="button" data-history-ply="${ply}" aria-label="View move ${ply}: ${side} ${PIECE_NAMES[move.piece]} ${escapeHtml(move.san)}" aria-current="${active ? "true" : "false"}" title="View ${side.toLowerCase()} ${PIECE_NAMES[move.piece]} move ${escapeHtml(move.san)}">
      ${renderChessPiece(move.piece, move.color, "neo")}<span>${escapeHtml(move.san)}</span>
    </button>`;
  };
  return Array.from({ length: turnCount - firstVisibleTurn }, (_, offset) => {
    const index = firstVisibleTurn + offset;
    const whitePly = index * 2 + 1;
    const blackPly = whitePly + 1;
    const isLatest = historyPreviewPly === null && blackPly > moves.length;
    return `<li class="${isLatest ? "history-latest" : ""}">
      <span class="move-number">${index + 1}.</span>
      ${renderMove(moves[whitePly - 1], whitePly)}
      ${renderMove(moves[blackPly - 1], blackPly)}
    </li>`;
  }).join("");
}

function renderPlayerDock(color) {
  const isWhite = color === "w";
  const label = `${setupName(color)} · ${isWhite ? "WHITE · JUJUTSU HIGH" : "BLACK · CURSED SPIRITS"}`;
  return `<div class="player-dock ${currentColor() === color ? "player-dock-active" : ""}" aria-label="${escapeHtml(label)}">
    ${renderEnergy(color, setupName(color))}
    ${renderCapturedTray(color, "player-dock-captures")}
  </div>`;
}

function renderMatchEvent() {
  const visibleSummon = historyPreviewPly === null ? summonCard : null;
  const domainBadges = historyPreviewPly === null ? game.zones.map(({ id, owner, color, center }) => {
    const domain = sorcererById.get(id).domain;
    const side = owner === "w" ? "White" : "Black";
    return `<span class="active-domain" style="--sorcerer-color:${color}" title="${escapeHtml(domain.description)}">
      ${renderThemedCrest(id, "domain-crest")}
      <span><small>${side} · ${center.toUpperCase()}</small><b>${escapeHtml(domain.name)}</b></span>
    </span>`;
  }).join("") : "";
  return `<div class="match-event">
    <div class="summon-status"${visibleSummon ? ` style="--sorcerer-color:${visibleSummon.sorcerer.color}"` : ""}>
      ${visibleSummon ? `
        ${renderThemedCrest(visibleSummon.sorcerer.id, "summon-status-crest")}
        <div class="summon-outcome" role="status"><strong>${escapeHtml(visibleSummon.sorcerer.name)} · ${visibleSummon.square.toUpperCase()}</strong>
          ${visibleSummon.sorcerer.domain ? `<b>${escapeHtml(visibleSummon.sorcerer.domain.name)}</b>` : ""}
          <small>${escapeHtml(visibleSummon.result)}</small>
        </div>` : ""}
    </div>
    <div class="active-domains" aria-label="Active domains">${domainBadges}</div>
  </div>`;
}

function renderRevealMarquee(first, second, reverse = false) {
  const pair = `<span>${escapeHtml(first)}</span><span>${escapeHtml(second)}</span>`;
  const run = `<span class="cinematic-marquee-run">${pair.repeat(4)}</span>`;
  return `<div class="cinematic-marquee${reverse ? " cinematic-marquee-reverse" : ""}" aria-hidden="true">
    <div class="cinematic-marquee-track">${run}${run}</div>
  </div>`;
}

function renderSummonCinematic() {
  if (!summonCard || historyPreviewPly !== null) return "";
  const { sorcerer, square, result } = summonCard;
  const domain = sorcerer.domain;
  const activation = domain ? "Domain Expansion" : "Sorcerer Summon";
  const activationJa = domain ? "領域展開" : "召喚";
  const revealTitle = domain?.name ?? sorcerer.name;
  const cardTitle = sorcerer.cardTitle ?? (domain ? "" : sorcerer.specialMoves[0]?.name);
  return `<template class="summon-cinematic-template">
    <dialog class="summon-cinematic" style="--sorcerer-color:${sorcerer.color}"
      aria-labelledby="summon-cinematic-title" aria-describedby="summon-cinematic-result">
      <div class="cinematic-stage">
        ${renderRevealMarquee(sorcerer.name, domain?.name ?? activation)}
        ${renderRevealMarquee(activationJa, sorcerer.nameJa ?? sorcerer.name, true)}
        ${renderThemedCrest(sorcerer.id, "cinematic-watermark")}
        <span class="cinematic-kanji" lang="ja" aria-hidden="true">${activationJa}</span>
        <div class="cinematic-type-burst" aria-hidden="true">
          ${Array.from({ length: 3 }, () => `<span>${escapeHtml(revealTitle)}</span>`).join("")}
        </div>
        <div class="cinematic-art">${characterImage(sorcerer.id, "mascot", "cinematic-mascot")}</div>
        <div class="cinematic-copy">
          <div class="cinematic-impact">
            <p class="cinematic-kicker"><span>${activation}</span><span>Host ${square.toUpperCase()}</span></p>
            ${domain ? `<h2 id="summon-cinematic-title">${escapeHtml(domain.name)}</h2>` : ""}
          </div>
          <div class="cinematic-card">
            ${renderThemedCrest(sorcerer.id, "cinematic-card-crest")}
            <span class="cinematic-card-kanji" lang="ja" aria-hidden="true">${sorcerer.nameJa?.[0] ?? "呪"}</span>
            <div class="cinematic-card-copy">
              ${sorcerer.cardRank || sorcerer.nameJa ? `<div class="cinematic-card-meta">
                ${sorcerer.cardRank ? `<span class="cinematic-rank">${escapeHtml(sorcerer.cardRank)}</span>` : ""}
                ${sorcerer.nameJa ? `<span class="cinematic-name-ja" lang="ja">${escapeHtml(sorcerer.nameJa)}</span>` : ""}
              </div>` : ""}
              ${domain ? `<p class="cinematic-name">${escapeHtml(sorcerer.name)}</p>` : `<h2 class="cinematic-name" id="summon-cinematic-title">${escapeHtml(sorcerer.name)}</h2>`}
              ${cardTitle ? `<p class="cinematic-card-title">${escapeHtml(cardTitle)}</p>` : ""}
            </div>
            <span class="cinematic-card-cost">${sorcerer.cost} CE</span>
          </div>
          <p id="summon-cinematic-result">${escapeHtml(result)}</p>
        </div>
      </div>
    </dialog>
  </template>`;
}

function openSummonCinematic(hostSquare) {
  const template = app.querySelector(".summon-cinematic-template");
  if (!template) {
    finishSummonFocus(hostSquare);
    return;
  }
  const dialog = template.content.firstElementChild.cloneNode(true);
  document.body.append(dialog);
  const dismissTimer = setTimeout(() => dialog.close(), 2000);
  dialog.addEventListener("click", () => dialog.close(), { once: true });
  dialog.addEventListener("close", () => {
    clearTimeout(dismissTimer);
    dialog.remove();
    finishSummonFocus(hostSquare);
  }, { once: true });
  dialog.showModal();
  if (!summonMotionEnabled()) return;

  const stage = dialog.querySelector(".cinematic-stage");
  const card = dialog.querySelector(".cinematic-card");
  const stageBox = stage.getBoundingClientRect();
  const cardBox = card.getBoundingClientRect();
  const centerX = stageBox.left + stageBox.width / 2 - cardBox.left - cardBox.width / 2;
  const centerY = stageBox.top + stageBox.height / 2 - cardBox.top - cardBox.height / 2;
  stage.style.setProperty("--card-center-x", `${centerX}px`);
  stage.style.setProperty("--card-center-y", `${centerY}px`);
  const host = app.querySelector(".summon-host-focus")?.getBoundingClientRect();
  if (host) {
    const launchX = Math.min(stageBox.right - 24, Math.max(stageBox.left + 24, host.left + host.width / 2));
    const launchY = Math.min(stageBox.bottom - 24, Math.max(stageBox.top + 24, host.bottom));
    stage.style.setProperty("--card-launch-x", `${launchX - cardBox.left - cardBox.width / 2}px`);
    stage.style.setProperty("--card-launch-y", `${launchY - cardBox.top - cardBox.height / 2}px`);
  }
  dialog.classList.add("play-reveal");
}

function renderMatch(focusSquare = null) {
  const color = currentColor();
  const theme = historyPreviewPly === null
    ? game.roster[color].find(({ id }) => id === game.selectedSorcerer) ?? summonCard?.sorcerer
    : null;
  const captureConfirmationText = pendingCapture
    ? `${PIECE_NAMES[pendingCapture.pieceType]} on ${pendingCapture.to}`
    : "";
  const selectedHint = game.selectedSorcerer
    ? `Choose a non-king piece to host ${game.roster[color].find((item) => item.id === game.selectedSorcerer)?.name}.`
    : game.selected ? "Choose a highlighted square, or select another piece." : "Select a piece to see its legal moves.";
  const rctSquares = reverseCursedTechniqueTargets(game, color);
  const pendingPromotion = game.pendingPromotion;
  const promotionColor = pendingPromotion ? game.chess.get(pendingPromotion.from)?.color : null;
  const promotionOptions = pendingPromotion
    ? new Set(legalMoves(game, pendingPromotion.from)
      .filter((move) => move.to === pendingPromotion.to)
      .map((move) => move.promotion)
      .filter(Boolean))
    : new Set();

  app.innerHTML = `
    <div class="app-shell ${theme ? "sorcerer-themed" : ""} ${specialEvent3D ? `special-event-3d event-${specialEvent3D.kind}` : ""}" style="${theme ? `--match-aura:${theme.color};` : ""}${specialEvent3D ? `--event-color:${specialEvent3D.color}` : ""}" ${summonStage === "charging" ? "inert" : ""}>
      <header class="topbar">
        <a class="brand" href="#" aria-label="Cursed Clash home">
          <span class="brand-mark">呪</span>
          <span><strong>CURSED CLASH</strong><small>CHESS × JUJUTSU KAISEN</small></span>
        </a>
        <div class="topbar-meta"><span class="online-dot"></span> LOCAL MATCH <span class="meta-divider"></span> HOT-SEAT</div>
        <div class="match-nav">
          ${compactMatch.matches ? `<button class="button button-primary match-controls-toggle" type="button" data-action="open-match-controls" aria-haspopup="dialog" aria-controls="match-controls-dialog">Turn actions</button>` : ""}
          <button class="text-button board-flip-toggle" type="button" data-action="toggle-board-flip" aria-pressed="${settings.flipBoardWithTurns}">${settings.flipBoardWithTurns ? "FLIP WITH TURNS ON" : "FLIP WITH TURNS OFF"}</button>
          <button class="text-button" type="button" data-action="rules">HOW TO PLAY <span aria-hidden="true">↗</span></button>
          <button class="text-button" type="button" data-action="new-match">NEW MATCH</button>
        </div>
      </header>

      <main class="layout">
        <section class="play-area" aria-label="Chess game">
          <div class="match-heading">
            <div><p class="eyebrow">THE BATTLEFIELD</p><h1>One board. <em>Two curses.</em></h1></div>
            <button class="button button-quiet" data-action="new-match" type="button"><span aria-hidden="true">↻</span> New match</button>
          </div>
          ${renderPlayerDock(settings.flipBoardWithTurns && color === "b" ? "w" : "b")}
          ${renderMatchEvent()}
          <div class="board-slot">
            <div class="board-frame">
              <div class="board" role="group" aria-label="Chess board">${renderBoard()}</div>
            </div>
          </div>
          <div class="board-footer"><span>♙  PIECES MOVE BY STANDARD CHESS RULES</span><span>FILE <b>A—H</b> <i></i> RANK <b>1—8</b></span></div>
          ${historyPreviewPly !== null ? `<div class="history-preview-banner" role="status"><span>VIEWING MOVE ${historyPreviewPly} OF ${game.moveHistory.length}</span><button type="button" data-action="return-live-history">Return to live position</button></div>` : ""}
          ${renderPlayerDock(settings.flipBoardWithTurns ? color : "w")}
          ${game.selectedSorcerer ? `<div class="action-hint"><span class="hint-spark">✦</span>${selectedHint}<button type="button" data-action="cancel-summon">Cancel</button></div>` : ""}
          ${compactMatch.matches && game.selectedSpecialMove ? `<div class="action-hint" role="status">Choose a highlighted technique target.<button type="button" data-action="cancel-special">Cancel</button></div>` : ""}
          ${compactMatch.matches && game.selectedToolHostSquare ? `<div class="action-hint" role="status">Choose an outlined tool target.<button type="button" data-action="cancel-tool">Cancel</button></div>` : ""}
        </section>

        ${compactMatch.matches ? `<dialog id="match-controls-dialog" class="match-controls-dialog" aria-labelledby="match-controls-title">
          <header class="match-controls-header"><h2 id="match-controls-title">Turn actions</h2>
            <button class="button" type="button" data-action="close-match-controls" autofocus>Back to board</button>
          </header>` : ""}
        <aside class="side-panel" aria-label="Match controls">
          <section class="roster-section">
            <div class="section-heading"><div><p class="eyebrow">SORCERER ROSTER <span class="roster-kanji" lang="ja" aria-hidden="true">術師</span></p><h2>Choose a summon</h2></div><span class="roster-count">${game.used[color].length}/8</span></div>
            <div class="roster-list">${renderRoster()}</div>
          </section>
          ${renderSpecialMoveControls()}
          ${renderCursedToolControls()}
          ${renderBindingVows()}
          <details class="sidebar-foldout captured-foldout"><summary><span class="foldout-label"><small>MATERIAL</small><strong>Captured pieces</strong></span><span class="foldout-count">${game.capturedPieces.w.length + game.capturedPieces.b.length}</span></summary><div class="foldout-body captured-foldout-body">${renderCapturedTray("w")}${renderCapturedTray("b")}</div></details>
          ${rctSquares.length ? `<details class="rct-quick-action sidebar-foldout">
            <summary><span class="foldout-label"><small>OPTIONAL RECOVERY</small><strong>Reverse Cursed Technique</strong></span><small>${game.rctUses[color]}/2 used · ${RCT_COST} CE</small></summary>
            <label>Recovery square <select data-rct-square>${rctSquares.map((square) => `<option value="${square}">${square.toUpperCase()}</option>`).join("")}</select></label>
            <button class="button button-primary" type="button" data-action="use-rct">Restore captured ${PIECE_NAMES[game.lastCapture.piece.type]}</button>
          </details>` : ""}
          <section class="match-actions">
            <div class="section-heading"><div><p class="eyebrow">MATCH OPTIONS</p><h2>Game actions</h2></div></div>
            <div class="match-action-buttons"><button type="button" data-action="agree-draw" ${game.chess.isGameOver() || manualResult ? "disabled" : ""}>Agree to draw</button><button type="button" class="resign-action" data-action="resign" ${game.chess.isGameOver() || manualResult ? "disabled" : ""}>Resign</button></div>
          </section>
          <section class="move-history">
            <div class="section-heading"><div><p class="eyebrow">CHESS NOTATION</p><h2>Move history</h2></div><span class="move-total">${game.moveHistory.length} ply</span></div>
            <p class="history-help">Click a move to inspect the board · icons show the piece</p>
            <ol>${renderMoveHistory()}</ol>
          </section>
          <details class="match-log sidebar-foldout"><summary><span class="foldout-label"><small>MATCH FEED</small><strong>Recent actions</strong></span><span class="live-label"><i></i> LIVE</span></summary><div class="foldout-body"><ol>${game.log.slice(0, 4).map((entry, index) => `<li class="${index === 0 ? "latest" : ""}"><span class="log-index">${String(game.log.length - index).padStart(2, "0")}</span><span>${entry}</span></li>`).join("")}</ol></div></details>
        </aside>
        ${compactMatch.matches ? "</dialog>" : ""}
      </main>
    </div>
    <dialog class="rules-dialog" aria-labelledby="rules-title">
      <form method="dialog"><button class="dialog-close" aria-label="Close rules">×</button></form>
      <p class="eyebrow">FIELD GUIDE</p><h2 id="rules-title">How to play</h2>
      <ul>
        <li><b>Chess first.</b> Click a piece, then a highlighted square. Dots mark moves; rings mark captures. Use arrow keys to navigate the board when it has focus. When a pawn reaches the last rank, choose a queen, rook, bishop, or knight.</li>
        <li><b>Build cursed energy.</b> Both players start with 3 CE. Each move earns 1 CE; a capture earns 3 additional CE. The cap is 12.</li>
        <li><b>Summon a host.</b> Choose an affordable sorcerer from your roster, then select a non-king piece. Summoning costs the listed CE, does not use your move, and is limited to once per turn.</li>
        <li><b>Expand a domain.</b> A summon activates its 3×3 domain effect around the host. A domain cannot remove a king or leave its caster in check.</li>
        <li><b>Use a cursed tool.</b> Each player equips one tool to a starting non-king piece. Tool effects follow that piece; Slaughter Demon can make one clear two-square ranged capture per turn.</li>
        <li><b>Recover a piece (optional).</b> After a non-pawn capture, spend 5 CE to restore it to a safe home square. Each player may do this twice; pawns cannot be restored.</li>
        <li><b>Win or draw.</b> Checkmate wins. Stalemate, repetition, the 50-move rule, or insufficient material can end the game in a draw. Both players take turns on this device.</li>
      </ul>
      <p class="rules-footnote">Draw detections end the match automatically. Players can also agree to a draw at any time. The timers show elapsed turn time only; there is no time limit or claim procedure. Signature charges are not implemented; Sukuna's Finger signature effect is deferred.</p>
      <form method="dialog"><button class="button button-primary">Got it</button></form>
    </dialog>
    ${pendingCapture ? `<dialog class="capture-confirmation-dialog" aria-labelledby="capture-confirmation-title">
      <p class="eyebrow">CAPTURE AVAILABLE</p>
      <h2 id="capture-confirmation-title">Confirm capture?</h2>
      <p class="capture-confirmation-copy">Capture the ${captureConfirmationText}? You can also cancel and choose another move.</p>
      <div class="capture-confirmation-actions">
        <button class="button button-primary" type="button" data-action="confirm-capture">Capture piece</button>
        <button class="button" type="button" data-action="cancel-capture">Cancel</button>
      </div>
    </dialog>` : ""}
    ${pendingPromotion ? `<dialog class="promotion-dialog" aria-labelledby="promotion-title">
      <p class="eyebrow">PAWN PROMOTION</p>
      <h2 id="promotion-title">Choose a piece</h2>
      <div class="promotion-choices">
        ${PROMOTION_PIECES.filter(({ type }) => promotionOptions.has(type)).map(({ type, name }) => `
          <button class="promotion-choice" type="button" data-action="promote" data-piece="${type}" aria-label="Promote to ${name.toLowerCase()}">
            ${renderChessPiece(type, promotionColor, settings.pieceStyle)}
            <span>${name}</span>
          </button>`).join("")}
      </div>
      <button class="button promotion-cancel" type="button" data-action="cancel-promotion">Cancel</button>
    </dialog>` : ""}
    ${renderSummonCinematic()}`;

  const promotionDialog = app.querySelector(".promotion-dialog");
  frameSummonHost();
  animateSummon = false;
  announceEnergyChanges();
  const controlsDialog = app.querySelector(".match-controls-dialog");
  controlsDialog?.addEventListener("cancel", () => { matchControlsOpen = false; });
  if (matchControlsOpen) controlsDialog?.showModal();
  const captureDialog = app.querySelector(".capture-confirmation-dialog");
  captureDialog?.addEventListener("cancel", (event) => {
    event.preventDefault();
    cancelCaptureConfirmation();
  });
  if (captureDialog) captureDialog.showModal();
  promotionDialog?.addEventListener("cancel", () => {
    game.pendingPromotion = null;
  });
  if (focusSquare) {
    app.querySelector(`button.square[data-square="${focusSquare}"]`)?.focus({ preventScroll: true });
  }
}

function entryHeader(section, backAction = "back-home", backLabel = "Back to title") {
  return `<header class="entry-header">
    <a class="entry-brand" href="#" data-action="back-home" aria-label="Cursed Clash home">
      <span class="brand-mark">呪</span><strong>CURSED CLASH</strong>
    </a>
    <span class="entry-header-section">${section}</span>
    <button class="button button-quiet" type="button" data-action="${backAction}">${backLabel}</button>
  </header>`;
}

function renderLandingMascot(id) {
  const variant = (width) => landingMascotArt[`./assets/jujutsu-mascots/landing/${id}-${width}.webp`];
  return `<img class="hero-mascot" src="${variant(480)}" srcset="${variant(480)} 480w, ${variant(960)} 960w"
    sizes="(max-width: 760px) 56vw, (max-width: 1200px) 34vw, 450px"
    width="480" height="640" alt="" aria-hidden="true" loading="lazy" decoding="async">`;
}

function renderLanding() {
  app.innerHTML = `<div class="entry-shell landing-screen">
    <header class="entry-header">
      <a class="entry-brand" href="#" data-action="back-home" aria-label="Cursed Clash home">
        <span class="brand-mark">呪</span><strong>CURSED CLASH</strong>
      </a>
      <span class="entry-header-section">LOCAL HOT-SEAT · TWO PLAYERS · ONE DEVICE</span>
      <button class="text-button" type="button" data-action="settings">SETTINGS</button>
    </header>
    <main class="landing-hero">
      <section class="landing-copy">
        <p class="eyebrow">A JUJUTSU KAISEN CHESS BATTLE</p>
        <h1>CURSED<br><em>CLASH</em></h1>
        <p class="landing-description">Command a roster of sorcerers. Shape the battlefield. Checkmate your rival.</p>
        <div class="landing-actions">
          <button class="button button-primary landing-primary" type="button" data-action="begin-setup">Local play <span aria-hidden="true">→</span></button>
          <button class="button landing-secondary" type="button" data-action="rules">How to play</button>
          <button class="button landing-secondary" type="button" data-action="match-history">Match history <span class="history-count">${matchHistory.length}</span></button>
        </div>
        <p class="landing-local-note"><i></i> No account. No network. Just pass the device.</p>
        ${matchHistoryError ? `<p class="history-storage-error" role="alert">Local match history is unavailable: ${escapeHtml(matchHistoryError)}</p>` : ""}
        ${profileError ? `<p class="history-storage-error" role="alert">Local profiles are unavailable: ${escapeHtml(profileError)}</p>` : ""}
      </section>
      <section class="hero-stage" aria-label="Sorcerers facing off">
        ${renderThemedCrest("gojo", "hero-crest hero-crest-gojo")}
        ${renderThemedCrest("sukuna", "hero-crest hero-crest-sukuna")}
        <span class="hero-kanji" lang="ja" aria-hidden="true">呪術廻戦</span>
        <div class="hero-grid" aria-hidden="true"></div>
        <div class="hero-stage-label"><span>THE CURSED BATTLEFIELD</span></div>
        <div class="hero-board" aria-hidden="true"></div>
        <div class="hero-character hero-gojo">${renderLandingMascot("gojo")}</div>
        <div class="hero-character hero-sukuna">${renderLandingMascot("sukuna")}</div>
        <div class="hero-vs" aria-hidden="true">VS</div>
        <div class="hero-caption"><span lang="ja">${sorcererById.get("gojo").nameJa}</span><i></i><span lang="ja">${sorcererById.get("sukuna").nameJa}</span></div>
      </section>
    </main>
    <footer class="entry-footer"><span>CHESS × JUJUTSU KAISEN</span><span>BUILT FOR TWO PLAYERS, ONE SCREEN</span></footer>
  </div>`;
}

function renderHistoryMoves(moves) {
  const turns = Array.from({ length: Math.ceil(moves.length / 2) }, (_, index) => {
    const whiteMove = moves[index * 2];
    const blackMove = moves[index * 2 + 1];
    return `<li><span>${index + 1}.</span><span>${escapeHtml(whiteMove?.san || "—")}</span><span>${escapeHtml(blackMove?.san || "—")}</span></li>`;
  }).join("");
  return turns || `<li class="history-empty">No chess moves were recorded.</li>`;
}

function renderArchivedPlayer(color, record) {
  const side = color === "w" ? "White" : "Black";
  const player = record.players[color];
  return `<article class="result-player">
    <div class="result-player-heading"><span class="player-dot ${color}"></span><span><small>${side.toUpperCase()}</small><strong>${escapeHtml(player.name)}</strong></span></div>
    <dl class="result-stats">
      <div><dt>Moves</dt><dd>${player.moves}</dd></div>
      <div><dt>Captures</dt><dd>${player.captures}</dd></div>
      <div><dt>Summons</dt><dd>${player.summons}</dd></div>
      <div><dt>CE remaining</dt><dd>${player.remainingCe}</dd></div>
    </dl>
  </article>`;
}

function renderHistoryRecord(record) {
  const result = record.winnerColor
    ? `${escapeHtml(record.players[record.winnerColor].name)} wins`
    : escapeHtml(record.result);
  return `<article class="saved-match">
    <div class="saved-match-heading">
      <div><p class="eyebrow">${record.outcome === "checkmate" ? "CHECKMATE" : record.outcome === "resignation" ? "RESIGNATION" : "DRAW"}</p><h2>${result}</h2></div>
      <time datetime="${escapeHtml(record.completedAt)}">${escapeHtml(new Date(record.completedAt).toLocaleString())}</time>
    </div>
    <p class="saved-match-summary">${record.totalPlies} half-moves · ${record.captureCount} captures</p>
    <div class="results-players">${renderArchivedPlayer("w", record)}${renderArchivedPlayer("b", record)}</div>
    <details class="saved-match-notation">
      <summary>Move notation</summary>
      <ol>${renderHistoryMoves(record.moves)}</ol>
    </details>
  </article>`;
}

function renderMatchHistory() {
  app.innerHTML = `<div class="entry-shell content-screen history-screen">
    ${entryHeader("LOCAL MATCH HISTORY", "back-home", "Back to title")}
    <main class="content-panel match-history-panel">
      <p class="eyebrow">STORED ON THIS DEVICE · LATEST ${MATCH_HISTORY_LIMIT}</p>
      <h1>Match history</h1>
      <p class="content-lede">Completed matches and player stats stay in this browser. Nothing is sent to a server.</p>
      ${matchHistoryError ? `<p class="history-storage-error" role="alert">Could not load match history: ${escapeHtml(matchHistoryError)}</p>` : ""}
      ${matchHistory.length
        ? `<div class="saved-match-list">${matchHistory.map(renderHistoryRecord).join("")}</div>`
        : `<p class="history-empty-card">No completed matches have been saved on this device yet.</p>`}
      ${profileError ? `<p class="history-storage-error" role="alert">Local profiles are unavailable: ${escapeHtml(profileError)}</p>` : ""}
      <button class="button button-primary content-cta" type="button" data-action="begin-setup">Set up a match</button>
    </main>
  </div>`;
}

function renderHowToPlay() {
  app.innerHTML = `<div class="entry-shell content-screen">
    ${entryHeader("FIELD GUIDE", "close-auxiliary", "Back")}
    <main class="content-panel">
      <p class="eyebrow">THE RULES OF ENGAGEMENT</p>
      <h1>How to play</h1>
      <p class="content-lede">Classic chess, with cursed energy, sorcerer techniques, and domains layered on top.</p>
      <div class="guide-grid">
        <article class="guide-card"><span>01</span><h2>Review your roster</h2><p>Each player starts with eight randomly dealt sorcerers. Keep the roster, reroll all eight, or load a saved local profile. The two rosters may share characters. White moves first.</p></article>
        <article class="guide-card"><span>02</span><h2>Play chess</h2><p>Select a piece, then a highlighted square. Dots are moves; rings are captures. Standard chess rules and checkmate apply.</p></article>
        <article class="guide-card"><span>03</span><h2>Build cursed energy</h2><p>Gain 1 CE for a move and 3 extra CE for a capture. Spend the listed cost to summon a sorcerer onto a non-king piece.</p></article>
        <article class="guide-card"><span>04</span><h2>Use techniques</h2><p>A hosted sorcerer can use each listed special move once per match. A summon can also activate its domain around the host.</p></article>
        <article class="guide-card"><span>05</span><h2>Choose your vow</h2><p>Binding Vows trade CE for a turn-long benefit. After a non-pawn is captured, optionally open Reverse Cursed Technique to restore it for 5 CE; each player can use it twice.</p></article>
        <article class="guide-card"><span>06</span><h2>Keep it local</h2><p>There are no accounts or online matches. Names and rosters only set up this browser-based hot-seat game.</p></article>
      </div>
      <p class="asset-credit">Board piece styles and 3D Staunton moment art come from <a href="https://github.com/GiorgioMegrelli/chess.com-boards-and-pieces" target="_blank" rel="noreferrer">chess.com-boards-and-pieces</a>, which attributes the images to Chess.com. The source repository does not declare a license.</p>
      <button class="button button-primary content-cta" type="button" data-action="begin-setup">Set up a match</button>
    </main>
  </div>`;
}

function renderSettings() {
  app.innerHTML = `<div class="entry-shell content-screen">
    ${entryHeader("PREFERENCES", "close-auxiliary", "Back")}
    <main class="content-panel settings-panel">
      <p class="eyebrow">MAKE IT YOURS</p>
      <h1>Settings</h1>
      <p class="content-lede">Presentation options for this device. These do not change game rules.</p>
      <label class="setting-row">
        <span><strong>Reduce motion</strong><small>Minimize landing-page transitions and decorative movement.</small></span>
        <input type="checkbox" data-setting="reduceMotion" ${settings.reduceMotion ? "checked" : ""}>
      </label>
      <label class="setting-row">
        <span><strong>Confirm captures</strong><small>Ask before moving onto a capture square. Off by default to keep moves quick.</small></span>
        <input type="checkbox" data-setting="confirmCaptures" ${settings.confirmCaptures ? "checked" : ""}>
      </label>
      <label class="setting-row">
        <span><strong>Flip board with turns</strong><small>Keep the player to move at the bottom of the board.</small></span>
        <input type="checkbox" data-setting="flipBoardWithTurns" ${settings.flipBoardWithTurns ? "checked" : ""}>
      </label>
      <label class="setting-row">
        <span><strong>Chess piece style</strong><small>Switch the board pieces between 3D Staunton, Neo, and Wood. This changes artwork only.</small></span>
        <select data-setting="pieceStyle" aria-label="Chess piece style">
          ${[["3d-staunton", "3D Staunton (default)"], ["neo", "Neo (ejgfv)"], ["wood", "Wood"]].map(([value, label]) => `<option value="${value}" ${settings.pieceStyle === value ? "selected" : ""}>${label}</option>`).join("")}
        </select>
      </label>
      <div class="setting-row arena-setting">
        <span><strong>Battlefield</strong><small>The current single arena and board style.</small></span>
        <span class="arena-chip"><i></i> JUJUTSU HIGH · STANDARD</span>
      </div>
    </main>
  </div>`;
}

function renderSetupRoster(color) {
  return setup.rosters[color].map((sorcerer) => `
    <span class="setup-roster-slot" style="--sorcerer-color:${sorcerer.color}" title="${escapeHtml(sorcerer.name)} · ${escapeHtml(sorcerer.domain?.name || "No domain")}">
      ${characterImage(sorcerer.id, "face", "setup-face")}
      <span class="setup-sorcerer-name"><strong>${escapeHtml(sorcerer.name)}</strong>
        ${sorcerer.nameJa ? `<small lang="ja">${escapeHtml(sorcerer.nameJa)}</small>` : ""}</span>
      <b>${sorcerer.cost}<small>CE</small></b>
      ${renderThemedCrest(sorcerer.id, "setup-card-crest")}
    </span>`).join("");
}

function toolImage(id, className = "") {
  const source = cursedToolImageSources.get(id);
  if (source) return `<img class="${className}" src="${source}" alt="" aria-hidden="true">`;
  return `<span class="${className} tool-image-loading" data-tool-image="${id}" aria-hidden="true"></span>`;
}

function loadCursedToolImages() {
  for (const placeholder of app.querySelectorAll("[data-tool-image]")) {
    const id = placeholder.dataset.toolImage;
    if (cursedToolImageLoads.has(id)) continue;
    const loadImage = cursedToolArt[`./assets/cursed-tools/${id}.png`];
    if (!loadImage) throw new Error(`Missing cursed-tool art: ${id}`);
    const loading = loadImage();
    cursedToolImageLoads.set(id, loading);
    loading.then((source) => {
      cursedToolImageSources.set(id, source);
      for (const imagePlaceholder of app.querySelectorAll("[data-tool-image]")) {
        if (imagePlaceholder.dataset.toolImage !== id) continue;
        const image = document.createElement("img");
        image.className = imagePlaceholder.className.replace("tool-image-loading", "");
        image.src = source;
        image.alt = "";
        image.setAttribute("aria-hidden", "true");
        imagePlaceholder.replaceWith(image);
      }
    }).catch((error) => {
      cursedToolImageLoads.delete(id);
      for (const imagePlaceholder of app.querySelectorAll("[data-tool-image]")) {
        if (imagePlaceholder.dataset.toolImage !== id) continue;
        imagePlaceholder.textContent = "!";
        imagePlaceholder.classList.add("tool-image-error");
        imagePlaceholder.title = "Cursed-tool artwork could not be loaded.";
      }
      console.error(`Failed to load cursed-tool artwork for ${id}.`, error);
    });
  }
}

function toolHostLabel(square) {
  const type = square[1] === "2" || square[1] === "7"
    ? "p"
    : ({ a: "r", b: "n", c: "b", d: "q", f: "b", g: "n", h: "r" })[square[0]];
  return `${PIECE_NAMES[type]} · ${square.toUpperCase()}`;
}

function renderToolLoadout(color) {
  const sideName = color === "w" ? "White" : "Black";
  const loadout = setup.tools[color];
  const selectedTool = cursedToolById.get(loadout.id);
  const statusLabel = selectedTool?.implementationStatus === "deferred"
    ? "FUTURE MECHANIC"
    : selectedTool?.implementationStatus === "core-rule"
      ? "BUILT INTO CHESS"
      : selectedTool ? "ACTIVE" : "CHOOSE A TOOL";
  return `<article class="tool-loadout-card tool-loadout-${color}">
    <div class="tool-loadout-heading"><span class="player-dot ${color}"></span><h3>${sideName} cursed tool</h3></div>
    ${selectedTool ? `<div class="tool-loadout-preview">${toolImage(selectedTool.id, "tool-loadout-art")}
      <span><strong>${escapeHtml(selectedTool.name)}</strong><small>${statusLabel}</small></span></div>` : ""}
    <label>Tool
      <select data-setup-tool="${color}" aria-label="${sideName} cursed tool">
        <option value="">Choose a cursed tool</option>
        ${cursedTools.map((tool) => `<option value="${tool.id}" ${loadout.id === tool.id ? "selected" : ""}>${escapeHtml(tool.name)}</option>`).join("")}
      </select>
    </label>
    <label>Host piece
      <select data-setup-tool-host="${color}" aria-label="${sideName} cursed-tool host">
        <option value="">Choose a starting piece</option>
        ${STARTING_TOOL_HOSTS[color].map((square) => `<option value="${square}" ${loadout.square === square ? "selected" : ""}>${toolHostLabel(square)}</option>`).join("")}
      </select>
    </label>
    ${selectedTool ? `<p class="tool-loadout-description">${escapeHtml(selectedTool.description)}</p>` : ""}
  </article>`;
}

function setupStartLabel() {
  if (setup.stage === "white-config") {
    return setupStageComplete("w") ? "Lock in & pass the device" : "Finish your setup to continue";
  }
  return setupStageComplete("b") ? "Enter the battlefield" : "Finish your setup to continue";
}

function renderSetup() {
  const stage = setup.stage;
  const color = stage === "black-config" ? "b" : "w";
  const activeRoster = setup.rosters[color];
  const stageComplete = setupStageComplete(color);
  const isWhiteStage = stage === "white-config";
  const stepNumber = isWhiteStage ? "01" : "02";
  const sideLabel = isWhiteStage ? "White" : "Black";
  const stageTitle = isWhiteStage ? "Player 1 — take the device" : "Player 2 — take the device";
  const stageLede = isWhiteStage
    ? "Your roster, cursed tool, and host piece are ready. Review or change them, then lock in and pass the device. Player 2's choices stay hidden."
    : "Your roster, cursed tool, and host piece are ready. Review or change them, then enter the battlefield. Player 1's choices stay hidden.";
  app.innerHTML = `<div class="entry-shell content-screen setup-screen">
    <header class="entry-header">
      <a class="entry-brand" href="#" data-action="back-home" aria-label="Cursed Clash home">
        <span class="brand-mark">呪</span><strong>CURSED CLASH</strong>
      </a>
      <span class="entry-header-section">PRIVATE SETUP · STEP ${stepNumber} / 02</span>
      <div class="setup-header-actions">
        <button class="text-button" type="button" data-action="settings">SETTINGS</button>
        <button class="button button-quiet" type="button" data-action="back-home">Cancel match</button>
      </div>
    </header>
    <main class="setup-main">
      <div class="setup-title-row">
        <div><p class="eyebrow ${isWhiteStage ? "" : "side-black"}">PRIVACY FIRST · ${sideLabel.toUpperCase()} SIDE</p>
          <h1>${stageTitle}</h1>
          <p class="content-lede">${stageLede}</p></div>
        <span class="setup-step">${stepNumber} <i></i> 02</span>
      </div>
      <div class="setup-carousel-frame" aria-label="${sideLabel} setup steps">
        <div class="setup-carousel-track" style="--setup-step:${setup.step}">
          <section class="setup-slide" aria-label="Step 1: player details" ${setup.step === 0 ? "" : "aria-hidden=\"true\" inert"}>
            <div class="setup-slide-heading"><p class="eyebrow">01 · YOUR SIDE</p><h2>Make this side yours</h2><p>Choose a name and, if you want, connect a local profile.</p></div>
            <div class="setup-identity-grid">
              <label class="setup-name-field"><span><i class="player-dot ${color}"></i> ${sideLabel.toUpperCase()} PLAYER NAME</span>
                <input type="text" maxlength="20" autocomplete="off" data-player-name="${color}" value="${escapeHtml(setup.names[color])}" aria-label="${sideLabel} player name"></label>
              ${renderProfileControls(color)}
            </div>
            ${profileError ? `<p class="history-storage-error" role="alert">Local profile: ${escapeHtml(profileError)}</p>` : ""}
          </section>
          <section class="setup-slide" aria-label="Step 2: sorcerer roster" ${setup.step === 1 ? "" : "aria-hidden=\"true\" inert"}>
            <div class="section-heading"><div><p class="eyebrow">02 · FATE DEALS YOUR HAND</p><h2>Roster of eight</h2></div>
              <button class="button randomize-button" type="button" data-action="randomize-roster" aria-label="Randomize ${sideLabel} roster">↻ Reroll roster</button></div>
            <p class="section-description">Keep these eight sorcerers or reroll the whole roster. To use a saved roster, go back and choose a local profile.</p>
            <div class="setup-roster-grid">${renderSetupRoster(color)}</div>
          </section>
          <section class="setup-slide" aria-label="Step 3: cursed tool" ${setup.step === 2 ? "" : "aria-hidden=\"true\" inert"}>
            <div class="section-heading"><div><p class="eyebrow">03 · HIDDEN CURSED TOOL</p><h2>Choose your perk</h2></div><span class="roster-count">SECRET UNTIL REVEALED</span></div>
            <p class="section-description">Pick a tool and host piece. Your opponent only discovers it if they capture its host.</p>
            ${renderToolLoadout(color)}
          </section>
        </div>
      </div>
      <div class="setup-bottom">
        <div class="setup-carousel-status"><span class="setup-step-count">STEP ${String(setup.step + 1).padStart(2, "0")} <i></i> 03</span><div class="setup-step-dots" aria-hidden="true">${[0,1,2].map((index) => `<i class="${index <= setup.step ? "is-active" : ""}"></i>`).join("")}</div></div>
        <div class="setup-carousel-actions">
          <button class="button button-quiet" type="button" data-action="setup-back" ${setup.step === 0 ? "disabled" : ""}>Back</button>
          <button class="button button-primary setup-start" type="button" data-action="setup-next" ${setup.step === 2 && !stageComplete ? "disabled" : ""}>
            ${setup.step < 2 ? "Next" : isWhiteStage ? "Pass to Player 2" : "Enter the battlefield"}
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
      ${profileCreationColor ? `<dialog class="profile-dialog" aria-labelledby="profile-dialog-title">
      <p class="eyebrow">LOCAL PLAYER PROFILE</p>
      <h2 id="profile-dialog-title">Save ${sideLabel} player</h2>
      <p class="content-lede">Your name, avatar, and current roster will be stored in this browser.</p>
      ${profileError ? `<p class="history-storage-error" role="alert">${escapeHtml(profileError)}</p>` : ""}
      <label class="profile-name-input">Profile name<input type="text" maxlength="20" data-profile-name value="${escapeHtml(setupName(profileCreationColor))}"></label>
      <div class="profile-dialog-actions">
        <button class="button button-primary" type="button" data-action="confirm-create-profile">Create profile</button>
        <button class="button" type="button" data-action="cancel-profile">Cancel</button>
      </div>
    </dialog>` : ""}
  </div>`;
  const profileDialog = app.querySelector(".profile-dialog");
  profileDialog?.addEventListener("cancel", (event) => {
    event.preventDefault();
    profileCreationColor = null;
    render();
  });
  profileDialog?.showModal();
}

function renderIntroRoster(color) {
  return setup.rosters[color].map((sorcerer) => `
    <li class="intro-roster-character" title="${escapeHtml(sorcerer.name)}" style="--sorcerer-color:${sorcerer.color}">
      ${characterImage(sorcerer.id, "face", "")}
      <span class="visually-hidden">${escapeHtml(sorcerer.name)}</span>
    </li>`).join("");
}

function renderIntroduction() {
  const featured = (color) => {
    const id = setup.avatars[color] || setup.rosters[color][0]?.id;
    const otherId = setup.avatars.w || setup.rosters.w[0]?.id;
    if (color === "b" && !setup.avatars.b && id === otherId) {
      const distinct = setup.rosters.b.find((sorcerer) => sorcerer.id !== otherId);
      if (distinct) return sorcererById.get(distinct.id);
    }
    return sorcererById.get(id);
  };
  const playerCard = (color) => {
    const avatarId = featured(color)?.id;
    const sideName = color === "w" ? "WHITE · JUJUTSU HIGH" : "BLACK · CURSED SPIRITS";
    return `<article class="intro-player intro-${color}">
      <div class="intro-portrait" style="--sorcerer-color:${sorcererById.get(avatarId)?.color || "#37d9b0"}">${characterImage(avatarId, "face", "intro-avatar")}</div>
      <div class="intro-player-copy"><p class="eyebrow">${sideName}</p><h2>${escapeHtml(setupName(color))}</h2>
        <ul class="intro-roster" role="list" aria-label="${color === "w" ? "White" : "Black"} sorcerer roster">${renderIntroRoster(color)}</ul>
      </div>
    </article>`;
  };
  app.innerHTML = `<div class="entry-shell content-screen introduction-screen">
    ${entryHeader("REVEAL · BOTH SIDES", "back-to-setup", "Edit setup")}
    <main class="introduction-main">
      <div class="intro-background" aria-hidden="true">
        ${["w", "b"].map((color) => {
          const sorcerer = featured(color);
          return `<div class="intro-background-mascot intro-background-${color}" style="--featured-color:${sorcerer?.color || "#37d9b0"}">${characterImage(sorcerer?.id, "mascot", "")}</div>`;
        }).join("")}
      </div>
      <p class="eyebrow">TWO PLAYERS · ONE BATTLEFIELD</p>
      <h1>Meet the players</h1>
      <p class="content-lede">Review both rosters. Cursed tools and their hosts stay hidden from the opponent until revealed in play. White moves first. Pass the device after every chess move.</p>
      <div class="intro-versus">
        ${playerCard("w")}
        <span class="intro-vs">VS</span>
        ${playerCard("b")}
      </div>
      <div class="intro-footer"><span>JUJUTSU HIGH · STANDARD ARENA</span>
        <button class="button button-primary" type="button" data-action="begin-match">Enter the battlefield <span aria-hidden="true">→</span></button>
      </div>
    </main>
    <dialog class="orientation-dialog" aria-labelledby="orientation-title">
      <p class="eyebrow">BEFORE THE FIRST MOVE</p>
      <h2 id="orientation-title">Choose your board view</h2>
      <p class="content-lede">Keep the player whose turn it is at the bottom, or keep White at the bottom for the whole match.</p>
      <label class="orientation-choice"><input type="checkbox" data-match-flip ${settings.flipBoardWithTurns ? "checked" : ""}><span><strong>Flip board with turns</strong><small>You can also change this during the match.</small></span></label>
      <div class="orientation-actions"><button class="button" type="button" data-action="cancel-match-start">Back</button><button class="button button-primary" type="button" data-action="confirm-match-start">Start match <span aria-hidden="true">→</span></button></div>
    </dialog>
  </div>`;
}

function renderResults() {
  const history = game.moveHistory;
  const winnerColor = manualResult
    ? manualResult.winnerColor
    : game.chess.isCheckmate()
      ? game.chess.turn() === "w" ? "b" : "w"
    : null;
  const winnerRoster = winnerColor ? game.roster[winnerColor] : [];
  const winnerMascot = winnerColor
    ? [...game.used[winnerColor]].reverse().map((id) => winnerRoster.find((sorcerer) => sorcerer.id === id)).find(Boolean)
      || winnerRoster[0]
    : null;
  const headline = manualResult?.type === "resignation" ? "Resignation"
    : manualResult?.type === "agreed-draw" ? "Draw agreed"
      : winnerColor ? "Checkmate" : "Match drawn";
  const summary = winnerColor
    ? `${escapeHtml(setupName(winnerColor))} wins${manualResult?.type === "resignation" ? " by resignation" : ""}`
    : escapeHtml(game.message);
  const playerStats = (color) => {
    const side = color === "w" ? "White" : "Black";
    const moves = history.filter((move) => move.color === color).length;
    return `<article class="result-player ${winnerColor === color ? "result-winner" : ""}">
      <div class="result-player-heading"><span class="player-dot ${color}"></span><span><small>${side.toUpperCase()}</small><strong>${escapeHtml(setupName(color))}</strong></span>${winnerColor === color ? '<b class="winner-mark">WINNER</b>' : ""}</div>
      <dl class="result-stats">
        <div><dt>Moves</dt><dd>${moves}</dd></div>
        <div><dt>Captures</dt><dd>${game.capturedPieces[color].length}</dd></div>
        <div><dt>Summons</dt><dd>${game.used[color].length}</dd></div>
        <div><dt>CE remaining</dt><dd>${game.ce[color]}</dd></div>
        <div><dt>Time</dt><dd>${(playerElapsedMs[color] / 1000).toFixed(2)}s</dd></div>
      </dl>
    </article>`;
  };
  app.innerHTML = `<div class="entry-shell results-screen ${winnerMascot ? "has-winner" : ""} ${specialEvent3D ? "special-event-3d" : ""}" style="--winner-color:${winnerMascot?.color || "#37d9b0"};--event-color:${specialEvent3D?.color || "#37d9b0"}">
    ${winnerMascot ? `<div class="winner-background-art" aria-hidden="true">${characterImage(winnerMascot.id, "mascot", "winner-background-mascot")}</div>` : ""}
    <header class="entry-header"><span class="entry-brand"><span class="brand-mark">呪</span><strong>CURSED CLASH</strong></span>
      <span class="entry-header-section">MATCH COMPLETE</span><span></span></header>
    <main class="results-main">
      <p class="eyebrow">THE BATTLEFIELD FALLS SILENT</p>
      <h1>${headline}</h1>
      <p class="results-summary">${summary}</p>
      <div class="results-meta"><span>${history.length} half-moves</span><i></i><span>${game.capturedPieces.w.length + game.capturedPieces.b.length} captures</span></div>
      ${winnerMascot ? `<section class="winner-showcase" aria-label="Winning sorcerer">
        <p class="eyebrow">VICTORIOUS SORCERER · ${winnerColor === "w" ? "WHITE" : "BLACK"} SIDE</p>
        <h2>${escapeHtml(winnerMascot.name)}</h2>
        <p>${escapeHtml(winnerMascot.domain?.name || "The final move sealed the match.")}</p>
      </section>` : gameEndingFeedback ? `<div class="game-ending-reveal">${`${renderMomentPiece("k", "w", "ending-piece")}${renderMomentPiece("k", "b", "ending-piece")}`}<div><b>${escapeHtml(gameEndingFeedback.title)}</b><p>${escapeHtml(gameEndingFeedback.message)}</p></div></div>` : ""}
      ${matchHistoryError ? `<p class="history-storage-error" role="alert">Match ended, but history could not be saved: ${escapeHtml(matchHistoryError)}</p>` : ""}
      ${profileError ? `<p class="history-storage-error" role="alert">Profile progress could not be saved: ${escapeHtml(profileError)}</p>` : ""}
      <div class="results-players">${playerStats("w")}${playerStats("b")}</div>
      <div class="results-actions">
        <button class="button button-primary" type="button" data-action="rematch">Rematch <span aria-hidden="true">↻</span></button>
        <button class="button" type="button" data-action="match-history">Match history</button>
        <button class="button" type="button" data-action="edit-rosters">Edit rosters</button>
      </div>
    </main>
  </div>`;
}

function render(focusSquare = null) {
  app.classList.toggle("reduce-motion", settings.reduceMotion);
  const screenChanged = screen !== lastRenderedScreen;
  lastRenderedScreen = screen;
  if (screen === "match") {
    renderMatch(focusSquare);
    const moveList = app.querySelector(".move-history ol");
    if (moveList) moveList.scrollTop = moveList.scrollHeight;
  } else if (screen === "setup") {
    renderSetup();
  } else if (screen === "introduction") {
    renderIntroduction();
  } else if (screen === "results") {
    renderResults();
  } else if (screen === "match-history") {
    renderMatchHistory();
  } else if (screen === "how-to-play") {
    renderHowToPlay();
  } else if (screen === "settings") {
    renderSettings();
  } else {
    renderLanding();
  }
  loadCursedToolImages();
  if (screen === "results" && screenChanged) {
    app.querySelector(".results-screen")?.insertAdjacentHTML("beforeend", '<div class="victory-flash" aria-hidden="true"></div>');
  }
  updatePlayerClocks();
  if (screenChanged && !settings.reduceMotion) {
    app.firstElementChild?.classList.add("screen-enter");
  }
}

function handleSpecialMoveTarget(square) {
  const selected = game.selectedSpecialMove;
  if (!selected) return;
  const sorcerer = game.roster[currentColor()].find((item) => item.id === game.hosts[selected.hostSquare]?.id);
  const move = sorcerer?.specialMoves.find((item) => item.splMoveKey === selected.key);
  if (!move) {
    game.selectedSpecialMove = null;
    game.message = "That hosted special move is no longer available.";
    render();
    return;
  }

  if (move.effect === "swap" && !selected.firstTarget) {
    if (!specialMoveTargets(game, selected.hostSquare, selected.key).includes(square)) {
      game.message = "Choose one of your non-king pieces to swap.";
      render(square);
      return;
    }
    selected.firstTarget = square;
    game.message = `Choose a second friendly non-king piece to swap with ${square}.`;
    render(square);
    return;
  }

  const result = move.effect === "swap"
    ? useSpecialMove(game, selected.hostSquare, selected.key, selected.firstTarget, square)
    : useSpecialMove(game, selected.hostSquare, selected.key, square);
  if (!result.ok) {
    game.message = result.message;
    render(square);
    return;
  }
  captureFeedback = result.toolReveals?.length
    ? { toolReveal: result.toolReveals[0], piece: result.toolReveals[0].piece }
    : { kind: "technique", message: result.effectResult, piece: game.chess.get(selected.hostSquare) };
  showSpecialEvent3D("technique", sorcerer.color);
  render(square);
}

function attemptToolActivation(hostSquare, targetSquare) {
  const result = useCursedToolActivation(game, hostSquare, targetSquare);
  if (!result.ok) {
    game.message = result.message;
    render(targetSquare);
    return;
  }
  showSpecialEvent3D("cursed-tool", "#e8bd6a");
  render();
}

function cancelCaptureConfirmation() {
  const targetSquare = pendingCapture?.to;
  pendingCapture = null;
  render(targetSquare);
}

function showBoardForAction() {
  const fromControls = matchControlsOpen;
  matchControlsOpen = false;
  render(fromControls ? boardEntrySquare() : undefined);
}

function handleSquare(square) {
  if (historyPreviewPly !== null || game.chess.isGameOver()) return;
  if (game.selectedToolHostSquare) {
    const hostSquare = game.selectedToolHostSquare;
    if (!cursedToolCaptureTargets(game, hostSquare).includes(square)) {
      game.message = "Choose one of the outlined Slaughter Demon targets.";
      render(square);
      return;
    }
    if (settings.confirmCaptures) {
      pendingCapture = {
        kind: "tool",
        from: hostSquare,
        to: square,
        pieceType: game.chess.get(square).type,
      };
      render();
      return;
    }
    attemptToolActivation(hostSquare, square);
    return;
  }
  if (game.selectedSpecialMove) {
    handleSpecialMoveTarget(square);
    return;
  }
  if (game.selectedSorcerer) {
    const selectedSorcerer = game.roster[currentColor()].find((item) => item.id === game.selectedSorcerer);
    const result = summonSorcerer(game, game.selectedSorcerer, square);
    if (!result.ok) {
      game.message = result.message;
      render(square);
    } else {
      showSummonCard(selectedSorcerer, square, result.effectResult);
    }
    return;
  }
  const candidate = game.selected
    ? legalMoves(game, game.selected).find((move) => move.to === square)
    : null;
  if (candidate) {
    const from = game.selected;
    if (candidate.captured && settings.confirmCaptures) {
      pendingCapture = {
        kind: "move",
        from,
        to: square,
        pieceType: candidate.captured,
      };
      render();
      return;
    }
    attemptMove(from, square);
    return;
  }
  const piece = game.chess.get(square);
  game.selected = piece?.color === currentColor()
    ? game.selected === square ? null : square
    : null;
  render(square);
}

function attemptMove(from, to, promotion) {
  const result = movePiece(game, from, to, promotion);
  if (result.promotionRequired) {
    game.pendingPromotion = { from, to };
    render();
    app.querySelector(".promotion-dialog").showModal();
    return;
  }
  if (!result.ok) {
    game.message = result.message;
    render();
    return;
  }
  finishPlayerTurnClock(result.move.color);
  if (game.chess.isCheckmate() || game.chess.isStalemate() || game.chess.isDraw()) {
    showSpecialEvent3D("match-ending", game.chess.isCheckmate() ? "#e8bd6a" : "#6fd8f2");
  } else if (result.toolReveal) {
    showSpecialEvent3D("cursed-tool", "#e8bd6a");
  } else if (game.chess.isCheck()) {
    showSpecialEvent3D("check", "#e5484d");
  }
  const feedback = [];
  if (result.capturedPiece) {
    feedback.push(`${setupName(result.move.color)} captured a ${result.capturedPiece.color === "w" ? "white" : "black"} ${PIECE_NAMES[result.capturedPiece.type]}`);
  }
  if (result.toolCapture) {
    feedback.push(`${result.toolCapture.toolName} captured a ${result.toolCapture.capturedPiece.color === "w" ? "white" : "black"} ${PIECE_NAMES[result.toolCapture.capturedPiece.type]}`);
  }
  if (game.chess.isCheckmate()) {
    gameEndingFeedback = { kind: "checkmate", title: "CHECKMATE", message: game.message, color: game.chess.turn() };
    captureFeedback = null;
  } else if (game.chess.isStalemate()) {
    gameEndingFeedback = { kind: "stalemate", title: "STALEMATE", message: "The side to move has no legal move and is not in check." };
    captureFeedback = null;
  } else if (game.chess.isDraw()) {
    gameEndingFeedback = { kind: "draw", title: "DRAW", message: game.message };
    captureFeedback = null;
  } else if (result.toolReveal) {
    captureFeedback = { toolReveal: result.toolReveal, piece: result.toolReveal.piece };
  } else if (game.chess.isCheck()) {
    const checkedColor = game.chess.turn();
    captureFeedback = {
      kind: "check",
      piece: { type: "k", color: checkedColor },
      message: `${setupName(checkedColor)}'s king is in check. Find a legal response.`,
    };
  } else {
    captureFeedback = feedback.length ? { message: `${feedback.join("; ")}.`, piece: result.capturedPiece } : null;
  }
  finishMove();
  render();
}

function buildMatchRecord() {
  const moves = game.moveHistory;
  const winnerColor = manualResult
    ? manualResult.winnerColor
    : game.chess.isCheckmate()
      ? game.chess.turn() === "w" ? "b" : "w"
    : null;
  const playerStats = (color) => ({
    profileId: setup.profileIds[color],
    name: setupName(color),
    moves: moves.filter((move) => move.color === color).length,
    captures: game.capturedPieces[color].length,
    summons: game.used[color].length,
    remainingCe: game.ce[color],
  });
  return {
    id: `match-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`,
    completedAt: new Date().toISOString(),
    outcome: manualResult?.type === "resignation" ? "resignation" : winnerColor ? "checkmate" : "draw",
    result: manualResult?.label || game.message,
    winnerColor,
    totalPlies: moves.length,
    captureCount: game.capturedPieces.w.length + game.capturedPieces.b.length,
    players: { w: playerStats("w"), b: playerStats("b") },
    moves: moves.map(({ color, san }) => ({ color, san })),
  };
}

function saveCompletedMatch() {
  const record = buildMatchRecord();
  try {
    matchHistory = saveMatchRecord(record);
    matchHistoryError = "";
  } catch (error) {
    matchHistoryError = readableError(error);
  }
  try {
    localProfiles = updateProfilesForMatch(setup.profileIds, record, {
      w: setup.rosters.w.map(({ id }) => id),
      b: setup.rosters.b.map(({ id }) => id),
    });
    profileError = "";
  } catch (error) {
    profileError = readableError(error);
  }
}

function finishMove() {
  if (game.chess.isGameOver() || manualResult) {
    saveCompletedMatch();
    screen = "results";
    return;
  }
  screen = "match";
}

app.addEventListener("click", (event) => {
  const square = event.target.closest("[data-square]");
  if (square) {
    handleSquare(square.dataset.square);
    return;
  }

  const summon = event.target.closest("[data-summon]");
  if (summon && !summon.disabled) {
    game.selectedSorcerer = game.selectedSorcerer === summon.dataset.summon ? null : summon.dataset.summon;
    game.selected = null;
    game.message = game.selectedSorcerer
      ? "Select one of your non-king pieces to host the sorcerer."
      : `${currentColor() === "w" ? "White" : "Black"} to move`;
    showBoardForAction();
    return;
  }

  const specialMove = event.target.closest("[data-special-move]");
  if (specialMove && !specialMove.disabled) {
    const key = specialMove.dataset.specialMove;
    const hostSquare = specialMove.dataset.hostSquare;
    if (game.selectedSpecialMove?.key === key && game.selectedSpecialMove.hostSquare === hostSquare) {
      game.selectedSpecialMove = null;
      game.message = `${currentColor() === "w" ? "White" : "Black"} to move`;
    } else {
      game.selected = null;
      game.selectedSorcerer = null;
      game.selectedSpecialMove = { key, hostSquare, firstTarget: null };
      game.message = "Select a highlighted square to use the special move.";
    }
    showBoardForAction();
    return;
  }

  const toolActivation = event.target.closest("[data-tool-activation]");
  if (toolActivation && !toolActivation.disabled) {
    const hostSquare = toolActivation.dataset.toolActivation;
    game.selectedToolHostSquare = game.selectedToolHostSquare === hostSquare ? null : hostSquare;
    game.selected = null;
    game.selectedSorcerer = null;
    game.selectedSpecialMove = null;
    game.message = game.selectedToolHostSquare
      ? "Select an outlined enemy piece for the Slaughter Demon."
      : `${currentColor() === "w" ? "White" : "Black"} to move`;
    showBoardForAction();
    return;
  }

  const vow = event.target.closest("[data-vow-id]");
  if (vow && !vow.disabled) {
    const result = bindVow(game, vow.dataset.vowId);
    game.message = result.message;
    if (result.ok) showSpecialEvent3D("technique", "#a88bf0");
    render();
    return;
  }

  const avatarPick = event.target.closest("[data-avatar-pick]");
  if (avatarPick) {
    const color = avatarPick.dataset.avatarColor;
    setup.avatars[color] = avatarPick.dataset.avatarPick;
    saveSelectedProfile(color);
    render();
    return;
  }

  const historyMove = event.target.closest("[data-history-ply]");
  if (historyMove) {
    historyPreviewPly = Number(historyMove.dataset.historyPly);
    game.selected = null;
    game.selectedSorcerer = null;
    game.selectedSpecialMove = null;
    game.selectedToolHostSquare = null;
    matchControlsOpen = false;
    render();
    app.querySelector("[data-action='return-live-history']")?.focus({ preventScroll: true });
    return;
  }

  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "open-match-controls") {
    matchControlsOpen = true;
    app.querySelector(".match-controls-dialog").showModal();
  } else if (action === "close-match-controls") {
    matchControlsOpen = false;
    app.querySelector(".match-controls-dialog").close();
  } else if (action === "toggle-board-flip") {
    settings.flipBoardWithTurns = !settings.flipBoardWithTurns;
    render();
  } else if (action === "return-live-history") {
    historyPreviewPly = null;
    render();
  } else if (action === "match-history") {
    refreshLocalData();
    screen = "match-history";
    render();
  } else if (action === "begin-setup" || action === "new-match") {
    resetSetup();
    screen = "setup";
    render();
  } else if (action === "back-home") {
    screen = "landing";
    render();
  } else if (action === "settings") {
    auxiliaryReturnScreen = screen;
    screen = "settings";
    render();
  } else if (action === "close-auxiliary") {
    screen = auxiliaryReturnScreen;
    render();
  } else if (action === "rules") {
    if (screen === "match") {
      app.querySelector(".rules-dialog").showModal();
    } else {
      auxiliaryReturnScreen = screen;
      screen = "how-to-play";
      render();
    }
  } else if (action === "setup-back") {
    if (setup.step > 0) {
      setup.step -= 1;
      render();
    }
  } else if (action === "setup-next") {
    if (setup.step < 2) {
      setup.step += 1;
      render();
    } else if (setup.stage === "white-config" && setupStageComplete("w")) {
      saveSelectedProfile("w");
      setup.stage = "black-config";
      setup.step = 0;
      render();
    } else if (setup.stage === "black-config" && setupIsReady()) {
      saveSelectedProfile("w");
      saveSelectedProfile("b");
      game = createGame({ w: setup.rosters.w, b: setup.rosters.b, tools: setup.tools });
      screen = "introduction";
      render();
    }
  } else if (action === "advance-to-black") {
    if (!setupStageComplete("w")) return;
    saveSelectedProfile("w");
    setup.stage = "black-config";
    render();
  } else if (action === "start-introduction") {
    if (!setupIsReady()) return;
    saveSelectedProfile("w");
    saveSelectedProfile("b");
    game = createGame({ w: setup.rosters.w, b: setup.rosters.b, tools: setup.tools });
    screen = "introduction";
    render();
  } else if (action === "back-to-setup") {
    screen = "setup";
    render();
  } else if (action === "begin-match") {
    app.querySelector(".orientation-dialog").showModal();
  } else if (action === "cancel-match-start") {
    app.querySelector(".orientation-dialog")?.close();
  } else if (action === "confirm-match-start") {
    settings.flipBoardWithTurns = Boolean(app.querySelector("[data-match-flip]")?.checked);
    historyPreviewPly = null;
    renderedEnergy = {};
    energyAnnouncements.textContent = "";
    playerElapsedMs = { w: 0, b: 0 };
    manualResult = null;
    turnStartedAt = performance.now();
    screen = "match";
    render();
  } else if (action === "agree-draw" && !game.chess.isGameOver() && !manualResult) {
    if (window.confirm("Both players agree to end this match as a draw?")) {
      finishPlayerTurnClock(currentColor());
      turnStartedAt = null;
      manualResult = { type: "agreed-draw", winnerColor: null, label: "Draw agreed by both players" };
      game.message = manualResult.label;
      gameEndingFeedback = { title: "DRAW AGREED", message: manualResult.label };
      showSpecialEvent3D("match-ending", "#6fd8f2");
      finishMove();
      render();
    }
  } else if (action === "resign" && !game.chess.isGameOver() && !manualResult) {
    const resigningColor = currentColor();
    if (window.confirm(`${setupName(resigningColor)}, resign this match?`)) {
      finishPlayerTurnClock(resigningColor);
      turnStartedAt = null;
      const winnerColor = resigningColor === "w" ? "b" : "w";
      manualResult = { type: "resignation", winnerColor, label: `${setupName(resigningColor)} resigned` };
      game.message = manualResult.label;
      gameEndingFeedback = { title: "RESIGNATION", message: manualResult.label };
      showSpecialEvent3D("match-ending", "#e8bd6a");
      finishMove();
      render();
    }
  } else if (action === "confirm-capture") {
    if (pendingCapture) {
      const { kind, from, to } = pendingCapture;
      pendingCapture = null;
      if (kind === "tool") attemptToolActivation(from, to);
      else attemptMove(from, to);
    }
  } else if (action === "cancel-capture") {
    cancelCaptureConfirmation();
  } else if (action === "randomize-roster") {
    const color = setup.stage === "black-config" ? "b" : "w";
    setup.rosters[color] = randomSorcererRoster();
    saveSelectedProfile(color);
    render();
  } else if (action === "save-profile") {
    const color = event.target.closest("[data-profile-color]").dataset.profileColor;
    if (setup.profileIds[color]) {
      saveSelectedProfile(color);
      render();
    } else {
      profileCreationColor = color;
      profileError = "";
      render();
    }
  } else if (action === "confirm-create-profile") {
    const color = profileCreationColor;
    const name = app.querySelector("[data-profile-name]")?.value.trim();
    if (!color || !name || !rosterIsComplete(color)) {
      profileError = "Enter a profile name and make sure the roster has eight characters before saving.";
      render();
      return;
    }
    try {
      setup.names[color] = name.slice(0, 20);
      const profile = createLocalProfile(name, setup.rosters[color].map(({ id }) => id), globalThis.localStorage, setup.avatars[color]);
      localProfiles = readLocalProfiles();
      setup.profileIds[color] = profile.id;
      profileCreationColor = null;
      profileError = "";
    } catch (error) {
      profileError = readableError(error);
    }
    render();
  } else if (action === "cancel-profile") {
    profileCreationColor = null;
    render();
  } else if (action === "promote") {
    const pending = game.pendingPromotion;
    if (!pending) return;
    attemptMove(pending.from, pending.to, event.target.closest("[data-action]").dataset.piece);
  } else if (action === "cancel-promotion") {
    game.pendingPromotion = null;
    render();
  } else if (action === "rematch") {
    game = createGame({ w: setup.rosters.w, b: setup.rosters.b, tools: setup.tools });
    historyPreviewPly = null;
    manualResult = null;
    resetMatchEffects();
    captureFeedback = null;
    gameEndingFeedback = null;
    pendingCapture = null;
    screen = "introduction";
    render();
  } else if (action === "edit-rosters") {
    screen = "setup";
    render();
  } else if (action === "cancel-summon") {
    game.selectedSorcerer = null;
    game.message = "Summon cancelled. Select a piece to see its legal moves.";
    render();
  } else if (action === "cancel-special") {
    game.selectedSpecialMove = null;
    game.message = `${currentColor() === "w" ? "White" : "Black"} to move`;
    render();
  } else if (action === "cancel-tool") {
    game.selectedToolHostSquare = null;
    game.message = `${currentColor() === "w" ? "White" : "Black"} to move`;
    render();
  } else if (action === "use-rct") {
    const square = app.querySelector("[data-rct-square]")?.value;
    const result = useReverseCursedTechnique(game, currentColor(), square);
    if (!result.ok) {
      game.message = result.message;
      render();
    } else {
      captureFeedback = { rctMessage: game.message, piece: result.piece };
      showSpecialEvent3D("technique", "#a88bf0");
      render();
    }
  }
});

app.addEventListener("input", (event) => {
  const nameInput = event.target.closest("[data-player-name]");
  if (nameInput) {
    setup.names[nameInput.dataset.playerName] = nameInput.value.slice(0, 20);
    return;
  }

  const setting = event.target.closest("[data-setting]");
  if (!setting || setting.type !== "checkbox") return;
  settings[setting.dataset.setting] = setting.checked;
  if (setting.dataset.setting === "reduceMotion") {
    app.classList.toggle("reduce-motion", settings.reduceMotion);
  }
  if (setting.dataset.setting === "flipBoardWithTurns") render();
});

app.addEventListener("change", (event) => {
  const toolSelect = event.target.closest("[data-setup-tool]");
  if (toolSelect) {
    setup.tools[toolSelect.dataset.setupTool].id = toolSelect.value;
    render();
    return;
  }

  const toolHostSelect = event.target.closest("[data-setup-tool-host]");
  if (toolHostSelect) {
    setup.tools[toolHostSelect.dataset.setupToolHost].square = toolHostSelect.value;
    render();
    return;
  }

  const setting = event.target.closest("select[data-setting]");
  if (setting) {
    settings[setting.dataset.setting] = setting.value;
    render();
    return;
  }

  const profileSelect = event.target.closest("[data-profile-select]");
  if (profileSelect) {
    const color = profileSelect.dataset.profileSelect;
    const nextProfileId = profileSelect.value || null;
    if (setup.profileIds[color] && !saveSelectedProfile(color) && nextProfileId) {
      render();
      return;
    }
    const profile = localProfiles.find((item) => item.id === nextProfileId);
    applyLocalProfileSelection(setup, color, profile, sorcererById);
    if (!nextProfileId) profileError = "";
    render();
    return;
  }

  const nameInput = event.target.closest("[data-player-name]");
  if (nameInput) {
    saveSelectedProfile(nameInput.dataset.playerName);
    render();
  }
});

app.addEventListener("keydown", (event) => {
  const squareButton = event.target.closest("button.square[data-square]");
  if (!squareButton || !event.key.startsWith("Arrow")) return;
  event.preventDefault();
  const nextSquare = squareInArrowDirection(squareButton.dataset.square, event.key, boardIsFlipped());
  if (nextSquare) app.querySelector(`button.square[data-square="${nextSquare}"]`)?.focus({ preventScroll: true });
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || summonStage !== "charging") return;
  event.preventDefault();
  finishSummonFocus(summonCard.square);
});

compactMatch.addEventListener("change", () => {
  matchControlsOpen = false;
  if (screen === "match") render();
});

refreshLocalData();
render();
setInterval(updatePlayerClocks, 50);
