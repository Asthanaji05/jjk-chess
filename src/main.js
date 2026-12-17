import {
  RCT_COST,
  bindVow,
  cursedToolCaptureTargets,
  createGame,
  declineReverseCursedTechnique,
  legalMoves,
  movePiece,
  randomSorcererRoster,
  reverseCursedTechniqueTargets,
  specialMoveTargets,
  summonSorcerer,
  useReverseCursedTechnique,
  useCursedToolActivation,
  useSpecialMove,
} from "./game.js";
import { renderChessPiece } from "./chessPieces.js";
import { MATCH_HISTORY_LIMIT, readMatchHistory, saveMatchRecord } from "./matchHistory.js";
import {
  PROFILE_ACHIEVEMENTS,
  createLocalProfile,
  readLocalProfiles,
  saveLocalProfile,
  updateProfilesForMatch,
} from "./localProfiles.js";
import sorcerers from "./data/sorcerers.json";
import bindingVows from "./data/bindingVows.json";
import cursedTools from "./data/cursedTools.json";
import "./style.css";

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
let game = createGame();
let screen = "landing";
let pendingCapture = null;
let pendingToolActivation = null;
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
  activeColor: "w",
  previewId: sorcerers[0].id,
  // Multi-step, privacy-first flow: only the active player may see their
  // roster and hidden tool. The other side is configured after a handoff.
  stage: "white-config",
  randomizeOnly: true,
};

const SETUP_STAGES = ["white-config", "white-handoff", "black-config", "ready"];
let settings = {
  showMascots: false,
  reduceMotion: false,
  confirmCaptures: false,
  showCinematics: true,
  cinematicQuality: "balanced",
};
let auxiliaryReturnScreen = "landing";
let lastRenderedScreen = null;
let activeCinematic = null;
let stopCinematic = null;
let cinematicSequence = 0;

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
  const source = imageMap[`./assets/${folder}/${id}.png`];
  if (!source) throw new Error(`Missing ${mode} art for sorcerer: ${id}`);
  return `<img class="${className}" src="${source}" alt="" aria-hidden="true">`;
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

function resetSetup() {
  setup.rosters = { w: randomSorcererRoster(), b: randomSorcererRoster() };
  setup.tools = { w: { id: "", square: "" }, b: { id: "", square: "" } };
  setup.avatars = { w: null, b: null };
  setup.profileIds = { w: null, b: null };
  setup.stage = "white-config";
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
  return icon.replace("<svg ", '<svg class="crest" aria-hidden="true" ');
}

function currentColor() {
  return game.chess.turn();
}

function selectedMoves() {
  return game.selected ? legalMoves(game, game.selected).map((move) => move.to) : [];
}

function renderSquare(square, piece, row, file, destinations, specialTargets = [], toolTargets = []) {
  const host = game.hosts[square];
  const toolHost = game.toolHosts[square];
  const zone = game.zones.find((item) => {
    const df = Math.abs(item.center.charCodeAt(0) - square.charCodeAt(0));
    const dr = Math.abs(Number(item.center[1]) - Number(square[1]));
    return df <= 1 && dr <= 1;
  });
  const isSelected = game.selected === square;
  const hasMove = destinations.includes(square);
  const isToolTarget = toolTargets.includes(square);
  const isSpecialTarget = specialTargets.includes(square) || isToolTarget;
  const isFrozen = Boolean(game.frozen[square] && game.frozen[square].color === currentColor());
  const isCheckedKing = piece?.type === "k" && piece.color === currentColor() && game.chess.isCheck();
  const light = (row + file) % 2 === 0;
  const classes = ["square", light ? "light" : "dark"];
  if (isSelected) classes.push("selected");
  if (hasMove) classes.push(piece ? "capture-hint" : "move-hint");
  if (isSpecialTarget) classes.push("technique-target");
  if (isToolTarget) classes.push("tool-target");
  if (game.selectedSpecialMove?.firstTarget === square) classes.push("technique-first-target");
  if (zone) classes.push("domain-square");
  if (isFrozen) classes.push("frozen");
  if (isCheckedKing) classes.push("king-in-check");
  const squareLabel = `${square}${piece ? `, ${piece.color === "w" ? "white" : "black"} ${PIECE_NAMES[piece.type]}` : ""}${host ? ", sorcerer hosted" : ""}${toolHost?.color === currentColor() ? ", carries your cursed tool" : ""}${isSelected ? ", selected" : ""}${hasMove ? piece ? ", legal capture destination" : ", legal move destination" : ""}${isToolTarget ? ", cursed-tool capture target" : isSpecialTarget ? ", special technique target" : ""}${isFrozen ? ", frozen" : ""}${isCheckedKing ? ", in check" : ""}`;
  const isTabStop = game.selected ? isSelected : square === (currentColor() === "w" ? "e2" : "e7");

  const pieceContent = piece ? renderChessPiece(piece.type, piece.color) : "";
  const hostContent = host
    ? `<span class="host-mark" style="--sorcerer-color:${sorcererById.get(host.id).color}">${renderCrest(host.id)}</span>`
    : "";
  const toolContent = toolHost?.color === currentColor()
    ? `<span class="weapon-mark" title="Your hidden cursed tool">${toolImage(toolHost.id, "weapon-mark-art")}</span>`
    : "";
  const coordinates = [
    file === 0 ? `<span class="rank-label">${8 - row}</span>` : "",
    row === 7 ? `<span class="file-label">${String.fromCharCode(97 + file)}</span>` : "",
  ].join("");

  return `<button class="${classes.join(" ")}" data-square="${square}" aria-label="${squareLabel}" aria-pressed="${isSelected}" tabindex="${isTabStop ? "0" : "-1"}" type="button">${pieceContent}${hostContent}${toolContent}${coordinates}</button>`;
}

function renderBoard() {
  const board = game.chess.board();
  const destinations = selectedMoves();
  const selectedAbility = game.selectedSpecialMove;
  const targets = selectedAbility
    ? specialMoveTargets(game, selectedAbility.hostSquare, selectedAbility.key, selectedAbility.firstTarget)
    : [];
  const toolTargets = game.selectedToolHostSquare
    ? cursedToolCaptureTargets(game, game.selectedToolHostSquare)
    : [];
  return board.map((rank, row) => rank.map((piece, file) => {
    const square = `${String.fromCharCode(97 + file)}${8 - row}`;
    return renderSquare(square, piece, row, file, destinations, targets, toolTargets);
  }).join("")).join("");
}

function renderRoster() {
  const color = currentColor();
  return game.roster[color].map((sorcerer) => {
    const used = game.used[color].includes(sorcerer.id);
    const affordable = game.ce[color] >= sorcerer.cost;
    const active = game.selectedSorcerer === sorcerer.id;
    const disabled = used || !affordable || game.summonedThisTurn || game.chess.isGameOver();
    const label = used ? "SUMMONED" : affordable ? "READY" : `${sorcerer.cost - game.ce[color]} CE NEEDED`;
      const subline = sorcerer.domain?.name || sorcerer.specialMoves[0]?.name || "No domain or special moves";
      const details = sorcerer.specialMoves.map((move) => `${move.name}: ${move.description}`).join(" · ");
      return `<button class="roster-card ${active ? "card-active" : ""}" data-summon="${sorcerer.id}" style="--sorcerer-color:${sorcerer.color}" type="button" ${disabled ? "disabled" : ""} aria-pressed="${active}" title="${details || "No special moves listed"}">
      <span class="sorcerer-avatar" style="--sorcerer-color:${sorcerer.color}">${renderCrest(sorcerer.id)}</span>
        <span class="sorcerer-info"><strong>${sorcerer.name}</strong><small>${subline}</small></span>
      <span class="sorcerer-cost">${sorcerer.cost}<small>CE</small></span>
      <span class="card-state">${label}</span>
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
  return `<section class="cursed-tool-section">
    <div class="section-heading"><div><p class="eyebrow">YOUR HIDDEN CURSED TOOL</p><h2>${escapeHtml(tool.name)}</h2></div><span class="roster-count">${status}</span></div>
    <div class="cursed-tool-card">${toolImage(tool.id, "cursed-tool-art")}<p>${escapeHtml(tool.description)}</p></div>
    ${canActivate && hostSquare ? `<button class="tool-activation-button ${active ? "is-active" : ""}" type="button"
      data-tool-activation="${hostSquare}" aria-pressed="${active}"
      ${game.toolUsedThisTurn || !targets.length ? "disabled" : ""}>
      ${game.toolUsedThisTurn ? "Slaughter Demon · used" : `Activate Slaughter Demon${targets.length ? ` · ${targets.length} target${targets.length === 1 ? "" : "s"}` : ""}`}
    </button>` : ""}
    ${active ? `<p class="technique-hint" role="status">Choose an outlined piece two clear squares away. <button type="button" data-action="cancel-tool">Cancel</button></p>` : ""}
  </section>`;
}

function renderSpecialMoveControls() {
  const color = currentColor();
  const hosted = Object.entries(game.hosts)
    .filter(([, host]) => host.color === color)
    .map(([square, host]) => ({ square, sorcerer: sorcererById.get(host.id) }))
    .filter(({ sorcerer }) => sorcerer?.specialMoves.length);
  if (!hosted.length) {
    return `<section class="special-moves-section"><div class="section-heading"><div><p class="eyebrow">HOSTED TECHNIQUES</p><h2>Special moves</h2></div></div><p class="section-description">Summon a sorcerer to unlock their techniques.</p></section>`;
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
        const disabled = used || game.ce[color] < move.cost || game.actionsSealed
          || game.specialMoveUsedThisTurn || noTargets;
        return `<button class="special-move-button ${active ? "is-active" : ""}" type="button"
          data-special-move="${escapeHtml(move.splMoveKey)}" data-host-square="${square}"
          aria-pressed="${active}" title="${escapeHtml(move.description)}" ${disabled ? "disabled" : ""}>
          <span>${escapeHtml(move.name)}</span><b>${used ? "USED" : `${move.cost} CE`}</b>
        </button>`;
      }).join("")}</div>
    </div>`).join("");
  return `<section class="special-moves-section">
    <div class="section-heading"><div><p class="eyebrow">HOSTED TECHNIQUES</p><h2>Special moves</h2></div><span class="roster-count">${game.specialMoveUsedThisTurn ? "1/1" : "0/1"}</span></div>
    <p class="section-description">Choose a technique, then select its highlighted target. Each move can be used once per match.</p>
    ${hostControls}
    ${game.selectedSpecialMove ? `<p class="technique-hint" role="status">Select a highlighted square${game.selectedSpecialMove.firstTarget ? " to complete the swap" : ""}. <button type="button" data-action="cancel-special">Cancel</button></p>` : ""}
  </section>`;
}

function renderBindingVows() {
  const color = currentColor();
  return `<section class="binding-vows-section">
    <div class="section-heading"><div><p class="eyebrow">MAKE A SACRIFICE</p><h2>Binding Vows</h2></div><span class="roster-count">${game.vowUsedThisTurn ? "BOUND" : "OPTIONAL"}</span></div>
    <p class="section-description">A vow can only be chosen once per turn; its consequence lasts through your next chess move.</p>
    <div class="binding-vow-list">${bindingVows.map((vow) => {
      const restraintBlocked = vow.effect === "restraint" && (game.summonedThisTurn || game.specialMoveUsedThisTurn);
      const disabled = game.vowUsedThisTurn || game.actionsSealed || restraintBlocked || game.ce[color] < vow.cost;
      return `<button class="binding-vow-button" type="button" data-vow-id="${vow.id}" title="${escapeHtml(vow.description)}" ${disabled ? "disabled" : ""}>
        <span><strong>${escapeHtml(vow.name)}</strong><small>${escapeHtml(vow.description)}</small></span><b>${vow.cost} CE</b>
      </button>`;
    }).join("")}</div>
  </section>`;
}

function renderEnergy(color, label) {
  const active = currentColor() === color && !game.chess.isGameOver();
  const pips = Array.from({ length: 12 }, (_, index) => `<i class="${index < game.ce[color] ? "filled" : ""}"></i>`).join("");
  return `<section class="energy-block ${active ? "energy-active" : ""}" aria-label="${escapeHtml(label)} cursed energy">
    <div class="energy-head"><span class="player-dot ${color}"></span><strong>${escapeHtml(label)}</strong><b>${game.ce[color]} <small>CE</small></b></div>
    <div class="energy-pips">${pips}</div>
  </section>`;
}

function renderCapturedTray(color) {
  const pieces = game.capturedPieces[color];
  const capturedColor = color === "w" ? "b" : "w";
  const counts = pieces.reduce((totals, piece) => {
    totals[piece.type] = (totals[piece.type] || 0) + 1;
    return totals;
  }, {});
  const icons = ["q", "r", "b", "n", "p"]
    .filter((type) => counts[type])
    .map((type) => `<span class="captured-piece" title="${counts[type]} ${capturedColor === "w" ? "white" : "black"} ${PIECE_NAMES[type]}${counts[type] === 1 ? "" : "s"}">
      ${renderChessPiece(type, capturedColor)}${counts[type] > 1 ? `<b>${counts[type]}</b>` : ""}
    </span>`).join("");
  return `<section class="captured-tray ${color === "b" ? "captured-tray-right" : ""}" aria-label="${escapeHtml(setupName(color))} captures">
    <span class="captured-tray-label"><strong>${escapeHtml(setupName(color))}</strong><small>${pieces.length} captured</small></span>
    <div class="captured-icons" aria-live="polite">${icons || '<span class="capture-empty">—</span>'}</div>
  </section>`;
}

function renderMoveHistory() {
  const moves = game.chess.history({ verbose: true });
  if (!moves.length) return `<li class="history-empty">No moves yet</li>`;
  const turns = Array.from({ length: Math.ceil(moves.length / 2) }, (_, index) => {
    const whiteMove = moves[index * 2];
    const blackMove = moves[index * 2 + 1];
    const isLatest = index === Math.floor((moves.length - 1) / 2);
    return `<li class="${isLatest ? "history-latest" : ""}">
      <span class="move-number">${index + 1}.</span>
      <span class="history-white">${whiteMove.san}</span>
      <span class="history-black">${blackMove?.san || "—"}</span>
    </li>`;
  }).join("");
  return turns;
}

function renderMatch(focusSquare = null) {
  const color = currentColor();
  const player = escapeHtml(setupName(color)).toUpperCase();
  const whiteName = escapeHtml(setupName("w"));
  const blackName = escapeHtml(setupName("b"));
  const selectedPiece = game.selected ? game.chess.get(game.selected) : null;
  const selectedMoveCount = selectedPiece
    ? new Set(legalMoves(game, game.selected).map((move) => move.to)).size
    : 0;
  const selectedPieceLabel = selectedPiece
    ? `${selectedPiece.color === "w" ? "White" : "Black"} ${PIECE_NAMES[selectedPiece.type]} selected`
    : "";
  const outcome = game.chess.isGameOver()
    ? game.chess.isCheckmate() ? `${escapeHtml(setupName(game.chess.turn() === "w" ? "b" : "w")).toUpperCase()} WINS` : "MATCH DRAW"
    : `${player}'S TURN`;
  const inCheck = game.chess.isCheck() && !game.chess.isGameOver();
  const checkText = inCheck ? " · CHECK" : "";
  const captureConfirmation = pendingCapture || pendingToolActivation;
  const captureConfirmationText = pendingCapture
    ? `${PIECE_NAMES[pendingCapture.pieceType]} on ${pendingCapture.to}`
    : pendingToolActivation
      ? `${PIECE_NAMES[pendingToolActivation.pieceType]} on ${pendingToolActivation.targetSquare}`
      : "";
  const selectedHint = game.selectedSorcerer
    ? `Choose a non-king piece to host ${game.roster[color].find((item) => item.id === game.selectedSorcerer)?.name}.`
    : game.selected ? "Choose a highlighted square, or select another piece." : "Select a piece to see its legal moves.";
  const activeZone = game.zones[game.zones.length - 1];
  const activeSorcerer = activeZone && sorcerers.find((item) => item.id === activeZone.id);
  const rctTurn = game.lastCapture?.capturedColor === color && !game.chess.isGameOver();
  const rctSquares = rctTurn ? reverseCursedTechniqueTargets(game, color) : [];
  const rctUnavailable = game.rctUsed[color]
    ? "Reverse Cursed Technique has already been used this match."
    : game.lastCapture?.blockRCT
      ? "The captured Zenin Cursed Tool blocks Reverse Cursed Technique."
      : game.ce[color] < RCT_COST
        ? `You need ${RCT_COST} CE to recover a piece.`
        : "No safe, empty home square is available for that piece.";
  const pendingPromotion = game.pendingPromotion;
  const promotionColor = pendingPromotion ? game.chess.get(pendingPromotion.from)?.color : null;
  const promotionOptions = pendingPromotion
    ? new Set(legalMoves(game, pendingPromotion.from)
      .filter((move) => move.to === pendingPromotion.to)
      .map((move) => move.promotion)
      .filter(Boolean))
    : new Set();

  app.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <a class="brand" href="#" aria-label="Cursed Clash home">
          <span class="brand-mark">呪</span>
          <span><strong>CURSED CLASH</strong><small>CHESS × JUJUTSU KAISEN</small></span>
        </a>
        <div class="topbar-meta"><span class="online-dot"></span> LOCAL MATCH <span class="meta-divider"></span> HOT-SEAT</div>
        <div class="match-nav">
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
          <div class="player-strip">
            <div class="player-label"><span class="player-dot w"></span><strong title="${whiteName}">${whiteName}</strong><small>WHITE · JUJUTSU HIGH</small></div>
            ${renderEnergy("w", setupName("w"))}
            <span class="vs">VS</span>
            ${renderEnergy("b", setupName("b"))}
            <div class="player-label right"><span class="player-dot b"></span><strong title="${blackName}">${blackName}</strong><small>BLACK · CURSED SPIRITS</small></div>
          </div>
          <div class="captured-trays">${renderCapturedTray("w")}<span class="captures-divider">CAPTURES</span>${renderCapturedTray("b")}</div>
          <div class="turn-banner ${color === "b" ? "black-turn" : ""} ${inCheck ? "check-active" : ""}" role="status" aria-live="polite">
            <span class="turn-indicator"></span><strong>${outcome}${checkText}</strong><span>${game.message}</span>
          </div>
          ${captureFeedback ? `<div class="capture-feedback" role="status"><span>${captureFeedback.rctMessage ? "RECOVERY" : "CAPTURE"}</span><strong>${escapeHtml(captureFeedback.rctMessage || captureFeedback.message || "")}</strong></div>` : ""}
          ${rctTurn ? `<section class="rct-offer" aria-label="Reverse Cursed Technique">
            <p class="eyebrow">REVERSE CURSED TECHNIQUE</p>
            <h2>Restore your captured ${PIECE_NAMES[game.lastCapture.piece.type]}?</h2>
            ${rctSquares.length ? `<p>Spend ${RCT_COST} CE to return it to an empty home square. You can use this once per match.</p>
              <label>Recovery square <select data-rct-square>${rctSquares.map((square) => `<option value="${square}">${square.toUpperCase()}</option>`).join("")}</select></label>
              <div class="rct-actions"><button class="button button-primary" type="button" data-action="use-rct">Restore piece · ${RCT_COST} CE</button>
                <button class="button" type="button" data-action="decline-rct">Decline</button></div>`
              : `<p>${rctUnavailable} Your turn can continue normally.</p>`}
          </section>` : ""}
          <div class="board-frame">
            <div class="board" role="group" aria-label="Chess board">${renderBoard()}</div>
          </div>
          <div class="board-footer"><span>♙  PIECES MOVE BY STANDARD CHESS RULES</span><span>FILE <b>A—H</b> <i></i> RANK <b>1—8</b></span></div>
          ${selectedPiece ? `<div class="selection-guidance" role="status" aria-live="polite">
            <span><strong>${selectedPieceLabel}</strong> · ${selectedMoveCount ? `${selectedMoveCount} legal destinations. Dots are moves; rings are captures.` : "No legal destinations. Select another piece or clear selection."}</span>
            <button type="button" data-action="clear-selection">Clear</button>
          </div>` : ""}
          ${game.selectedSorcerer ? `<div class="action-hint"><span class="hint-spark">✦</span>${selectedHint}<button type="button" data-action="cancel-summon">Cancel</button></div>` : ""}
          ${activeSorcerer && activeZone ? `<div class="active-domain" style="--sorcerer-color:${activeSorcerer.color}"><span class="domain-icon">✧</span><span><b>${escapeHtml(activeSorcerer.domain.name)}</b><small>DOMAIN ACTIVE · 3×3 zone</small></span><i></i></div>` : ""}
        </section>

        <aside class="side-panel">
          <section class="roster-section">
            <div class="section-heading"><div><p class="eyebrow">YOUR CURSED TECHNIQUES</p><h2>Summon a sorcerer</h2></div><span class="roster-count">${game.used[color].length}/8</span></div>
            <p class="section-description">Choose a ready sorcerer, then select one of your pieces to host them.</p>
            <div class="roster-list">${renderRoster()}</div>
          </section>
          ${renderCursedToolControls()}
          <section class="ability-note">
            <span class="note-icon">✦</span>
            <div><strong>${activeSorcerer?.domain ? "DOMAIN EXPANSION" : "CURSED TECHNIQUES"}</strong><p>${activeSorcerer?.domain ? activeSorcerer.domain.description : activeSorcerer ? "This character has no domain expansion. Their hosted special moves remain available." : "Summoning activates a domain in the 3×3 area around its host and unlocks its special moves."}</p></div>
          </section>
          ${renderSpecialMoveControls()}
          ${renderBindingVows()}
          <section class="match-log">
            <div class="section-heading"><div><p class="eyebrow">MATCH FEED</p><h2>Recent actions</h2></div><span class="live-label"><i></i> LIVE</span></div>
            <ol>${game.log.map((entry, index) => `<li class="${index === 0 ? "latest" : ""}"><span class="log-index">${String(game.log.length - index).padStart(2, "0")}</span><span>${entry}</span></li>`).join("")}</ol>
          </section>
          <section class="move-history">
            <div class="section-heading"><div><p class="eyebrow">CHESS NOTATION</p><h2>Move history</h2></div><span class="move-total">${game.chess.history().length} ply</span></div>
            <ol>${renderMoveHistory()}</ol>
          </section>
          <div class="local-note"><span aria-hidden="true">◈</span> Your match stays in this browser. No account or server.</div>
        </aside>
      </main>
      <footer class="footer"><span>CURSED CLASH <i>·</i> PROTOTYPE</span><span>BUILT FOR TWO PLAYERS, ONE SCREEN</span></footer>
    </div>
    <dialog class="rules-dialog" aria-labelledby="rules-title">
      <form method="dialog"><button class="dialog-close" aria-label="Close rules">×</button></form>
      <p class="eyebrow">FIELD GUIDE</p><h2 id="rules-title">How to play</h2>
      <ul>
        <li><b>Chess first.</b> Click a piece, then a highlighted square. Dots mark moves; rings mark captures. Use arrow keys to navigate the board when it has focus. When a pawn reaches the last rank, choose a queen, rook, bishop, or knight.</li>
        <li><b>Build cursed energy.</b> Each move earns 1 CE; a capture earns 3 additional CE. The cap is 12.</li>
        <li><b>Summon a host.</b> Choose an affordable sorcerer from your roster, then select a non-king piece. Summoning costs the listed CE, does not use your move, and is limited to once per turn.</li>
        <li><b>Expand a domain.</b> A summon activates its 3×3 domain effect around the host. A domain cannot remove a king or leave its caster in check.</li>
        <li><b>Use a cursed tool.</b> Each player equips one tool to a starting non-king piece. Tool effects follow that piece; Slaughter Demon can make one clear two-square ranged capture per turn.</li>
        <li><b>Recover a capture.</b> The next player may spend 5 CE once per match to restore a captured piece, unless the Zenin Cursed Tool blocks RCT.</li>
        <li><b>Win or draw.</b> Checkmate wins. Stalemate, repetition, the 50-move rule, or insufficient material can end the game in a draw. Both players take turns on this device.</li>
      </ul>
      <p class="rules-footnote">Draw detections end the match automatically. Clocks, draw claims/offers, and signature charges are not implemented; Sukuna's Finger signature effect is deferred.</p>
      <form method="dialog"><button class="button button-primary">Got it</button></form>
    </dialog>
    ${captureConfirmation ? `<dialog class="capture-confirmation-dialog" aria-labelledby="capture-confirmation-title">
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
            ${renderChessPiece(type, promotionColor)}
            <span>${name}</span>
          </button>`).join("")}
      </div>
      <button class="button promotion-cancel" type="button" data-action="cancel-promotion">Cancel</button>
    </dialog>` : ""}`;

  const promotionDialog = app.querySelector(".promotion-dialog");
  const captureDialog = app.querySelector(".capture-confirmation-dialog");
  captureDialog?.addEventListener("cancel", (event) => {
    event.preventDefault();
    pendingCapture = null;
    render();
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
        <div class="hero-grid" aria-hidden="true"></div>
        <div class="hero-stage-label"><span>THE CURSED BATTLEFIELD</span><span>01 — 08</span></div>
        <div class="hero-board" aria-hidden="true"></div>
        <div class="hero-character hero-gojo">${characterImage("gojo", "mascot", "hero-mascot")}</div>
        <div class="hero-character hero-sukuna">${characterImage("sukuna", "mascot", "hero-mascot")}</div>
        <div class="hero-vs" aria-hidden="true">VS</div>
        <div class="hero-caption"><span>JUJUTSU HIGH</span><i></i><span>CURSED SPIRITS</span></div>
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
      <div><p class="eyebrow">${record.outcome === "checkmate" ? "CHECKMATE" : "DRAW"}</p><h2>${result}</h2></div>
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
        <article class="guide-card"><span>01</span><h2>Choose your side</h2><p>Each player picks eight characters from the roster. You may share characters. White moves first.</p></article>
        <article class="guide-card"><span>02</span><h2>Play chess</h2><p>Select a piece, then a highlighted square. Dots are moves; rings are captures. Standard chess rules and checkmate apply.</p></article>
        <article class="guide-card"><span>03</span><h2>Build cursed energy</h2><p>Gain 1 CE for a move and 3 extra CE for a capture. Spend the listed cost to summon a sorcerer onto a non-king piece.</p></article>
        <article class="guide-card"><span>04</span><h2>Use techniques</h2><p>A hosted sorcerer can use each listed special move once per match. A summon can also activate its domain around the host.</p></article>
        <article class="guide-card"><span>05</span><h2>Choose your vow</h2><p>Binding Vows trade CE for a turn-long benefit. After a capture, the next player may spend 5 CE on one safe piece recovery.</p></article>
        <article class="guide-card"><span>06</span><h2>Keep it local</h2><p>There are no accounts or online matches. Names and rosters only set up this browser-based hot-seat game.</p></article>
      </div>
      <p class="asset-credit">Optional 3D scenes use “Chess Set” by MSEECS 298, <a href="https://sketchfab.com/3d-models/chess-set-7f595dbb58cb409bbb893ad36a00381f" target="_blank" rel="noreferrer">Sketchfab</a>, under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Modified: pieces split, recentered, and scaled into a piece-only model.</p>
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
        <span><strong>WebGL cinematic reveals</strong><small>Show optional 3D summon, domain, technique, recovery, and victory scenes. Normal chess remains on the 2D board.</small></span>
        <input type="checkbox" data-setting="showCinematics" ${settings.showCinematics ? "checked" : ""}>
      </label>
      <label class="setting-row">
        <span><strong>Cinematic quality</strong><small>Lower quality reduces pixel density and particle counts on slower devices.</small></span>
        <select data-setting="cinematicQuality" aria-label="Cinematic graphics quality">
          ${[["low", "Low"], ["balanced", "Balanced"], ["high", "High"]].map(([value, label]) => `<option value="${value}" ${settings.cinematicQuality === value ? "selected" : ""}>${label}</option>`).join("")}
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
  return setup.rosters[color].map((sorcerer, index) => `
    <span class="setup-roster-slot" style="--sorcerer-color:${sorcerer.color}" title="${escapeHtml(sorcerer.name)} · ${escapeHtml(sorcerer.domain?.name || "No domain")}">
      ${characterImage(sorcerer.id, "face", "setup-face")}
      <b>${sorcerer.cost}<small>CE</small></b>
      <i>${index + 1}</i>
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
    ? "Randomize your roster, choose a cursed tool and host, then lock in and pass the device. Player 2 picks nothing — it stays hidden."
    : "Randomize your roster and choose your cursed tool. Player 1's choices stay hidden until the match begins.";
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
      <div class="player-name-fields single">
        <label><span><i class="player-dot ${color}"></i> ${sideLabel.toUpperCase()} PLAYER NAME</span>
          <input type="text" maxlength="20" autocomplete="off" data-player-name="${color}" value="${escapeHtml(setup.names[color])}" aria-label="${sideLabel} player name"></label>
      </div>
      <div class="local-profile-grid single">${renderProfileControls(color)}</div>
      ${profileError ? `<p class="history-storage-error" role="alert">Local profile: ${escapeHtml(profileError)}</p>` : ""}
      <div class="setup-workspace">
        <section class="roster-draft-panel" aria-label="${sideLabel} randomized roster">
          <div class="section-heading"><div><p class="eyebrow">FATE DEALS YOUR HAND</p><h2>Roster of eight</h2></div>
            <button class="button randomize-button" type="button" data-action="randomize-roster" aria-label="Randomize ${sideLabel} roster">↻ Reroll roster</button></div>
          <p class="section-description">Sorcerers are drawn at random — every match is a new hand to master. The pick does not change standard chess pieces or their moves.</p>
          <div class="setup-roster-grid">${renderSetupRoster(color)}</div>
          <section class="tool-loadouts" aria-label="Choose cursed tool and host piece">
            <div class="tool-loadouts-intro"><p class="eyebrow">YOUR HIDDEN CURSED TOOL</p><p>Kept secret until the match begins.</p></div>
            ${renderToolLoadout(color)}
          </section>
        </section>
      </div>
      <div class="setup-bottom">
        <div class="arena-summary"><span class="arena-icon">◈</span><span><strong>Jujutsu High</strong><small>Single default arena · Standard 2D chess board</small></span></div>
        <button class="button button-primary setup-start" type="button" data-action="${isWhiteStage ? "advance-to-black" : "start-introduction"}" ${stageComplete ? "" : "disabled"}>
          ${setupStartLabel()}
          <span aria-hidden="true">→</span>
        </button>
      </div>
      ${profileCreationColor ? `<dialog class="profile-dialog" aria-labelledby="profile-dialog-title">
      <p class="eyebrow">LOCAL PLAYER PROFILE</p>
      <h2 id="profile-dialog-title">Save ${sideLabel} player</h2>
      <p class="content-lede">The name, avatar, and randomized roster will be stored in this browser.</p>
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
    <span class="intro-roster-character" title="${escapeHtml(sorcerer.name)}" style="--sorcerer-color:${sorcerer.color}">
      ${characterImage(sorcerer.id, "face", "")}
    </span>`).join("");
}

function renderIntroduction() {
  const playerCard = (color) => {
    const avatarId = setup.avatars[color] || setup.rosters[color][0]?.id;
    const sideName = color === "w" ? "WHITE · JUJUTSU HIGH" : "BLACK · CURSED SPIRITS";
    return `<article class="intro-player intro-${color}">
      <div class="intro-portrait" style="--sorcerer-color:${sorcererById.get(avatarId)?.color || "#37d9b0"}">${characterImage(avatarId, "face", "intro-avatar")}</div>
      <div class="intro-player-copy"><p class="eyebrow">${sideName}</p><h2>${escapeHtml(setupName(color))}</h2>
        <p>8 randomized sorcerers · hidden cursed tool equipped.</p>
        <div class="intro-roster">${renderIntroRoster(color)}</div>
      </div>
    </article>`;
  };
  app.innerHTML = `<div class="entry-shell content-screen introduction-screen">
    ${entryHeader("REVEAL · BOTH SIDES", "back-to-setup", "Edit setup")}
    <main class="introduction-main">
      <p class="eyebrow">TWO PLAYERS · ONE BATTLEFIELD</p>
      <h1>Meet the players</h1>
      <p class="content-lede">The secret is over — both rosters and tools are revealed. White moves first; pass the device after every move.</p>
      <div class="intro-versus">
        ${playerCard("w")}
        <span class="intro-vs">VS</span>
        ${playerCard("b")}
      </div>
      <div class="intro-footer"><span>JUJUTSU HIGH · STANDARD ARENA</span>
        <button class="button button-primary" type="button" data-action="begin-match">Enter the battlefield <span aria-hidden="true">→</span></button>
      </div>
    </main>
  </div>`;
}

function renderHandoff() {
  const name = setupName(handoffColor);
  const featured = setup.rosters[handoffColor][0];
  const sideName = handoffColor === "w" ? "WHITE" : "BLACK";
  const inCheck = game.chess.isCheck();
  const isRecoveryTurn = game.lastCapture?.capturedColor === handoffColor;
  const recoverySquares = isRecoveryTurn ? reverseCursedTechniqueTargets(game, handoffColor) : [];
  const recoveryUnavailable = game.rctUsed[handoffColor]
    ? "Reverse Cursed Technique has already been used this match."
    : game.lastCapture?.blockRCT
      ? "The captured Zenin Cursed Tool blocks Reverse Cursed Technique."
    : game.ce[handoffColor] < RCT_COST
      ? `You need ${RCT_COST} CE to recover a piece.`
      : "No safe, empty home square is available for that piece.";
  const captureNotice = captureFeedback
    ? `<div class="handoff-capture" role="status"><span>${captureFeedback.rctMessage ? "RECOVERY" : "CAPTURE"}</span><strong>${escapeHtml(captureFeedback.rctMessage || captureFeedback.message || `${setupName(captureFeedback.capturedBy)} captured a ${captureFeedback.capturedPiece.color === "w" ? "white" : "black"} ${PIECE_NAMES[captureFeedback.capturedPiece.type]}.`)}</strong></div>`
    : "";
  app.innerHTML = `<div class="entry-shell handoff-screen">
    <header class="entry-header"><span class="entry-brand"><span class="brand-mark">呪</span><strong>CURSED CLASH</strong></span>
      <span class="entry-header-section">LOCAL HOT-SEAT · DEVICE HANDOFF</span><span></span></header>
    <main class="handoff-main">
      <div class="handoff-orbit" aria-hidden="true"></div>
      <div class="handoff-art">${featuredCharacterArt(featured.id, "handoff-character")}</div>
      <p class="eyebrow ${inCheck ? "check-warning" : ""}">${sideName} TO MOVE${inCheck ? " · CHECK" : ""} · ${handoffColor === "w" ? "JUJUTSU HIGH" : "CURSED SPIRITS"}</p>
      <h1>Pass the device to<br><em>${escapeHtml(name)}</em></h1>
      <p class="content-lede">Ready when you are. The board stays hidden until you take over.</p>
      ${captureNotice}
      ${isRecoveryTurn && !captureFeedback?.rctMessage ? `<section class="rct-offer" aria-label="Reverse Cursed Technique">
        <p class="eyebrow">REVERSE CURSED TECHNIQUE</p>
        <h2>Restore your captured ${PIECE_NAMES[game.lastCapture.piece.type]}?</h2>
        ${recoverySquares.length ? `<p>Spend ${RCT_COST} CE to return it to an empty home square. You can use this once per match.</p>
          <label>Recovery square <select data-rct-square>${recoverySquares.map((square) => `<option value="${square}">${square.toUpperCase()}</option>`).join("")}</select></label>
          <div class="rct-actions"><button class="button button-primary" type="button" data-action="use-rct">Restore piece · ${RCT_COST} CE</button>
            <button class="button" type="button" data-action="decline-rct">Decline</button></div>`
          : `<p>${recoveryUnavailable} Your turn can continue normally.</p>`}
      </section>` : ""}
      <button class="button button-primary handoff-ready" type="button" data-action="ready-turn">I'm ready <span aria-hidden="true">→</span></button>
      <span class="handoff-caption">FEATURED SORCERER · ${escapeHtml(featured.name.toUpperCase())}</span>
    </main>
  </div>`;
}

function renderResults() {
  const history = game.chess.history({ verbose: true });
  const winnerColor = game.chess.isCheckmate()
    ? game.chess.turn() === "w" ? "b" : "w"
    : null;
  const headline = winnerColor ? "Checkmate" : "Match drawn";
  const summary = winnerColor
    ? `${escapeHtml(setupName(winnerColor))} wins`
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
      </dl>
    </article>`;
  };
  app.innerHTML = `<div class="entry-shell results-screen">
    <header class="entry-header"><span class="entry-brand"><span class="brand-mark">呪</span><strong>CURSED CLASH</strong></span>
      <span class="entry-header-section">MATCH COMPLETE</span><span></span></header>
    <main class="results-main">
      <p class="eyebrow">THE BATTLEFIELD FALLS SILENT</p>
      <h1>${headline}</h1>
      <p class="results-summary">${summary}</p>
      <div class="results-meta"><span>${history.length} half-moves</span><i></i><span>${game.capturedPieces.w.length + game.capturedPieces.b.length} captures</span></div>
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

function cinematicCopy(event) {
  if (event.kind === "victory") {
    const winner = event.winnerColor ? setupName(event.winnerColor) : "The battlefield";
    return { title: event.winnerColor ? `${winner} wins` : "Match complete", label: "FINAL MOMENT", detail: "Checkmate on the 2D board." };
  }
  if (event.kind === "rct") return { title: "Reverse Cursed Technique", label: "REGENERATION", detail: `A piece returns on ${event.to?.toUpperCase() || "the board"}.` };
  if (event.kind === "special-move") {
    const move = sorcerers.flatMap((item) => item.specialMoves).find((item) => item.splMoveKey === event.key);
    return { title: move?.name || "Cursed Technique", label: "SPECIAL MOVE", detail: move?.description || "A technique strikes the battlefield." };
  }
  const sorcerer = sorcererById.get(event.sorcererId);
  return event.kind === "domain"
    ? { title: sorcerer?.domain?.name || "Domain Expansion", label: "DOMAIN EXPANSION", detail: `${sorcerer?.name || "A sorcerer"} shapes the battlefield.` }
    : { title: `${sorcerer?.name || "Sorcerer"} summoned`, label: "CURSED ENERGY", detail: "A new presence joins the host piece." };
}

function showCinematicError(id, error) {
  if (activeCinematic?.id !== id) return;
  console.error("WebGL cinematic could not be rendered.", error);
  const message = app.querySelector(".cinematic-error");
  if (message) {
    message.hidden = false;
    message.textContent = "The 3D scene is unavailable in this browser. The match continues on the 2D board.";
  }
}

function closeCinematic(id = activeCinematic?.id) {
  if (!activeCinematic || activeCinematic.id !== id) return;
  const stop = stopCinematic;
  stopCinematic = null;
  activeCinematic = null;
  stop?.();
  app.querySelector(".cinematic-overlay")?.remove();
}

function renderCinematicOverlay() {
  if (!activeCinematic || app.querySelector(".cinematic-overlay")) return;
  const { id, event, position, quality } = activeCinematic;
  const copy = cinematicCopy(event);
  app.insertAdjacentHTML("beforeend", `<section class="cinematic-overlay" role="dialog" aria-modal="true" aria-labelledby="cinematic-title">
    <canvas class="cinematic-canvas" aria-label="Three-dimensional chess scene"></canvas>
    <div class="cinematic-caption">
      <p class="eyebrow">${escapeHtml(copy.label)}</p>
      <h2 id="cinematic-title">${escapeHtml(copy.title)}</h2>
      <p>${escapeHtml(copy.detail)}</p>
      <p class="cinematic-error" role="alert" hidden></p>
      <button class="button button-primary" type="button" data-action="skip-cinematic">Continue</button>
      <small>OPTIONAL WEBGL PRESENTATION · NORMAL PLAY REMAINS 2D</small>
    </div>
  </section>`);
  app.querySelector("[data-action='skip-cinematic']")?.focus({ preventScroll: true });

  import("./cinematic3d.js").then(({ createCinematic }) => {
    if (activeCinematic?.id !== id) return;
    const canvas = app.querySelector(".cinematic-canvas");
    if (!canvas) return;
    const player = createCinematic(canvas, position, event, quality);
    stopCinematic = player.stop;
    player.finished.then(() => closeCinematic(id)).catch((error) => showCinematicError(id, error));
  }).catch((error) => showCinematicError(id, error));
}

function showCinematic(event) {
  if (!event || !settings.showCinematics || settings.reduceMotion) {
    render();
    return;
  }
  activeCinematic = {
    id: ++cinematicSequence,
    event,
    quality: settings.cinematicQuality,
    position: {
      board: game.chess.board(),
      hosts: Object.fromEntries(Object.entries(game.hosts).map(([square, host]) => [square, { ...host }])),
      zones: game.zones.map((zone) => ({ ...zone })),
    },
  };
  render();
}

function render(focusSquare = null) {
  app.classList.toggle("reduce-motion", settings.reduceMotion);
  const screenChanged = screen !== lastRenderedScreen;
  lastRenderedScreen = screen;
  if (screen === "match") {
    renderMatch(focusSquare);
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
  if (activeCinematic) renderCinematicOverlay();
  loadCursedToolImages();
  if (screen === "results" && screenChanged) {
    app.querySelector(".results-screen")?.insertAdjacentHTML("beforeend", '<div class="victory-flash" aria-hidden="true"></div>');
  }
  if (screenChanged && !settings.reduceMotion && !activeCinematic) {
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
  showCinematic(result.cinematic);
}

function attemptToolActivation(hostSquare, targetSquare) {
  const result = useCursedToolActivation(game, hostSquare, targetSquare);
  if (!result.ok) {
    game.message = result.message;
    render(targetSquare);
    return;
  }
  pendingToolActivation = null;
  render();
}

function handleSquare(square) {
  if (game.chess.isGameOver()) return;
  if (game.selectedToolHostSquare) {
    const hostSquare = game.selectedToolHostSquare;
    if (!cursedToolCaptureTargets(game, hostSquare).includes(square)) {
      game.message = "Choose one of the outlined Slaughter Demon targets.";
      render(square);
      return;
    }
    if (settings.confirmCaptures) {
      pendingToolActivation = {
        hostSquare,
        targetSquare: square,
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
    const result = summonSorcerer(game, game.selectedSorcerer, square);
    if (!result.ok) {
      game.message = result.message;
      render(square);
    } else {
      showCinematic(result.cinematic);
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
  const feedback = [];
  if (result.capturedPiece) {
    feedback.push(`${setupName(result.move.color)} captured a ${result.capturedPiece.color === "w" ? "white" : "black"} ${PIECE_NAMES[result.capturedPiece.type]}`);
  }
  if (result.toolCapture) {
    feedback.push(`${result.toolCapture.toolName} captured a ${result.toolCapture.capturedPiece.color === "w" ? "white" : "black"} ${PIECE_NAMES[result.toolCapture.capturedPiece.type]}`);
  }
  captureFeedback = feedback.length ? { message: `${feedback.join("; ")}.` } : null;
  finishMove();
  if (screen === "results") {
    const winnerColor = game.chess.isCheckmate()
      ? game.chess.turn() === "w" ? "b" : "w"
      : null;
    showCinematic({ kind: "victory", winnerColor });
  } else {
    render();
  }
}

function buildMatchRecord() {
  const moves = game.chess.history({ verbose: true });
  const winnerColor = game.chess.isCheckmate()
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
    outcome: winnerColor ? "checkmate" : "draw",
    result: game.message,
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
  if (game.chess.isGameOver()) {
    saveCompletedMatch();
    captureFeedback = null;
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
    render();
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
    render();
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
    render();
    return;
  }

  const vow = event.target.closest("[data-vow-id]");
  if (vow && !vow.disabled) {
    const result = bindVow(game, vow.dataset.vowId);
    game.message = result.message;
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

  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "match-history") {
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
    screen = "match";
    render();
  } else if (action === "confirm-capture") {
    if (pendingCapture) {
      const { from, to } = pendingCapture;
      pendingCapture = null;
      attemptMove(from, to);
    } else if (pendingToolActivation) {
      const { hostSquare, targetSquare } = pendingToolActivation;
      pendingToolActivation = null;
      attemptToolActivation(hostSquare, targetSquare);
    }
  } else if (action === "cancel-capture") {
    pendingCapture = null;
    pendingToolActivation = null;
    render();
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
      profileError = "Enter a profile name and choose eight characters before saving.";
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
    captureFeedback = null;
    pendingCapture = null;
    pendingToolActivation = null;
    screen = "introduction";
    render();
  } else if (action === "edit-rosters") {
    screen = "setup";
    render();
  } else if (action === "clear-selection") {
    const focusSquare = game.selected;
    game.selected = null;
    render(focusSquare);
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
      captureFeedback = { rctMessage: game.message };
      showCinematic(result.cinematic);
    }
  } else if (action === "decline-rct") {
    declineReverseCursedTechnique(game, currentColor());
    render();
  } else if (action === "skip-cinematic") {
    closeCinematic();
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
    setup.profileIds[color] = nextProfileId;
    const profile = localProfiles.find((item) => item.id === nextProfileId);
    if (profile) {
      setup.names[color] = profile.name;
      setup.rosters[color] = profile.roster.map((id) => sorcererById.get(id));
    }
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

  const square = squareButton.dataset.square;
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  const nextFile = file + (event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0);
  const nextRank = rank + (event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0);
  if (nextFile < 0 || nextFile > 7 || nextRank < 1 || nextRank > 8) return;

  event.preventDefault();
  const nextSquare = `${String.fromCharCode(97 + nextFile)}${nextRank}`;
  app.querySelector(`button.square[data-square="${nextSquare}"]`)?.focus();
});

refreshLocalData();
render();
