import { createGame, legalMoves, movePiece, summonSorcerer } from "./game.js";
import { renderChessPiece } from "./chessPieces.js";
import sorcerers from "./data/sorcerers.json";
import "./style.css";

const sorcererIcons = import.meta.glob("./assets/sorcerers-crests/*.svg", {
  eager: true,
  query: "?raw",
  import: "default",
});
const sorcererById = new Map(sorcerers.map((sorcerer) => [sorcerer.id, sorcerer]));
const PIECE_NAMES = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
const PROMOTION_PIECES = [
  { type: "q", name: "Queen" },
  { type: "r", name: "Rook" },
  { type: "b", name: "Bishop" },
  { type: "n", name: "Knight" },
];
const app = document.querySelector("#app");
let game = createGame();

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

function renderSquare(square, piece, row, file, destinations) {
  const host = game.hosts[square];
  const zone = game.zones.find((item) => {
    const df = Math.abs(item.center.charCodeAt(0) - square.charCodeAt(0));
    const dr = Math.abs(Number(item.center[1]) - Number(square[1]));
    return df <= 1 && dr <= 1;
  });
  const isSelected = game.selected === square;
  const hasMove = destinations.includes(square);
  const isFrozen = Boolean(game.frozen[square] && game.frozen[square].color === currentColor());
  const light = (row + file) % 2 === 0;
  const classes = ["square", light ? "light" : "dark"];
  if (isSelected) classes.push("selected");
  if (hasMove) classes.push(piece ? "capture-hint" : "move-hint");
  if (zone) classes.push("domain-square");
  if (isFrozen) classes.push("frozen");
  const squareLabel = `${square}${piece ? `, ${piece.color === "w" ? "white" : "black"} ${PIECE_NAMES[piece.type]}` : ""}${host ? ", sorcerer hosted" : ""}${isSelected ? ", selected" : ""}${hasMove ? piece ? ", legal capture destination" : ", legal move destination" : ""}${isFrozen ? ", frozen" : ""}`;
  const isTabStop = game.selected ? isSelected : square === (currentColor() === "w" ? "e2" : "e7");

  const pieceContent = piece ? renderChessPiece(piece.type, piece.color) : "";
  const hostContent = host
    ? `<span class="host-mark" style="--sorcerer-color:${sorcererById.get(host.id).color}">${renderCrest(host.id)}</span>`
    : "";
  const coordinates = [
    file === 0 ? `<span class="rank-label">${8 - row}</span>` : "",
    row === 7 ? `<span class="file-label">${String.fromCharCode(97 + file)}</span>` : "",
  ].join("");

  return `<button class="${classes.join(" ")}" data-square="${square}" aria-label="${squareLabel}" aria-pressed="${isSelected}" tabindex="${isTabStop ? "0" : "-1"}" type="button">${pieceContent}${hostContent}${coordinates}</button>`;
}

function renderBoard() {
  const board = game.chess.board();
  const destinations = selectedMoves();
  return board.map((rank, row) => rank.map((piece, file) => {
    const square = `${String.fromCharCode(97 + file)}${8 - row}`;
    return renderSquare(square, piece, row, file, destinations);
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

function renderEnergy(color, label) {
  const active = currentColor() === color && !game.chess.isGameOver();
  const pips = Array.from({ length: 12 }, (_, index) => `<i class="${index < game.ce[color] ? "filled" : ""}"></i>`).join("");
  return `<section class="energy-block ${active ? "energy-active" : ""}" aria-label="${label} cursed energy">
    <div class="energy-head"><span class="player-dot ${color}"></span><strong>${label}</strong><b>${game.ce[color]} <small>CE</small></b></div>
    <div class="energy-pips">${pips}</div>
  </section>`;
}

function render(focusSquare = null) {
  const color = currentColor();
  const player = color === "w" ? "WHITE" : "BLACK";
  const selectedPiece = game.selected ? game.chess.get(game.selected) : null;
  const selectedMoveCount = selectedPiece
    ? new Set(legalMoves(game, game.selected).map((move) => move.to)).size
    : 0;
  const selectedPieceLabel = selectedPiece
    ? `${selectedPiece.color === "w" ? "White" : "Black"} ${PIECE_NAMES[selectedPiece.type]} selected`
    : "";
  const outcome = game.chess.isGameOver()
    ? game.chess.isCheckmate() ? `${game.chess.turn() === "w" ? "BLACK" : "WHITE"} WINS` : "MATCH DRAW"
    : `${player}'S TURN`;
  const checkText = game.chess.isCheck() && !game.chess.isGameOver() ? " · CHECK" : "";
  const selectedHint = game.selectedSorcerer
    ? `Choose a non-king piece to host ${game.roster[color].find((item) => item.id === game.selectedSorcerer)?.name}.`
    : game.selected ? "Choose a highlighted square, or select another piece." : "Select a piece to see its legal moves.";
  const activeZone = game.zones[game.zones.length - 1];
  const activeSorcerer = activeZone && sorcerers.find((item) => item.id === activeZone.id);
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
        <button class="text-button" type="button" data-action="rules">HOW TO PLAY <span aria-hidden="true">↗</span></button>
      </header>

      <main class="layout">
        <section class="play-area" aria-label="Chess game">
          <div class="match-heading">
            <div><p class="eyebrow">THE BATTLEFIELD</p><h1>One board. <em>Two curses.</em></h1></div>
            <button class="button button-quiet" data-action="new-game" type="button"><span aria-hidden="true">↻</span> New match</button>
          </div>
          <div class="player-strip">
            <div class="player-label"><span class="player-dot w"></span><strong>JUJUTSU HIGH</strong><small>WHITE</small></div>
            ${renderEnergy("w", "White")}
            <span class="vs">VS</span>
            ${renderEnergy("b", "Black")}
            <div class="player-label right"><span class="player-dot b"></span><strong>CURSED SPIRITS</strong><small>BLACK</small></div>
          </div>
          <div class="turn-banner ${color === "b" ? "black-turn" : ""}" role="status" aria-live="polite">
            <span class="turn-indicator"></span><strong>${outcome}${checkText}</strong><span>${game.message}</span>
          </div>
          <div class="board-frame">
            <div class="board" role="group" aria-label="Chess board">${renderBoard()}</div>
          </div>
          <div class="board-footer"><span>♙  PIECES MOVE BY STANDARD CHESS RULES</span><span>FILE <b>A—H</b> <i></i> RANK <b>1—8</b></span></div>
          ${selectedPiece ? `<div class="selection-guidance" role="status" aria-live="polite">
            <span><strong>${selectedPieceLabel}</strong> · ${selectedMoveCount ? `${selectedMoveCount} legal destinations. Dots are moves; rings are captures.` : "No legal destinations. Select another piece or clear selection."}</span>
            <button type="button" data-action="clear-selection">Clear</button>
          </div>` : ""}
          ${game.selectedSorcerer ? `<div class="action-hint"><span class="hint-spark">✦</span>${selectedHint}<button type="button" data-action="cancel-summon">Cancel</button></div>` : ""}
          ${activeSorcerer && activeZone ? `<div class="active-domain" style="--sorcerer-color:${activeSorcerer.color}"><span class="domain-icon">✧</span><span><b>${activeSorcerer.domain}</b><small>DOMAIN ACTIVE · 3×3 zone</small></span><i></i></div>` : ""}
        </section>

        <aside class="side-panel">
          <section class="roster-section">
            <div class="section-heading"><div><p class="eyebrow">YOUR CURSED TECHNIQUES</p><h2>Summon a sorcerer</h2></div><span class="roster-count">${game.used[color].length}/8</span></div>
            <p class="section-description">Choose a ready sorcerer, then select one of your pieces to host them.</p>
            <div class="roster-list">${renderRoster()}</div>
          </section>
          <section class="ability-note">
            <span class="note-icon">✦</span>
            <div><strong>${activeSorcerer?.domain ? "DOMAIN EXPANSION" : "SPECIAL MOVES"}</strong><p>${activeSorcerer?.domain ? activeSorcerer.domain.description : activeSorcerer ? "This character has no domain expansion in the current rules." : "Summoning activates a domain in the 3×3 area around its host. Special moves are documented in the roster data."}</p></div>
          </section>
          <section class="match-log">
            <div class="section-heading"><div><p class="eyebrow">MATCH FEED</p><h2>Battle log</h2></div><span class="live-label"><i></i> LIVE</span></div>
            <ol>${game.log.map((entry, index) => `<li class="${index === 0 ? "latest" : ""}"><span class="log-index">${String(game.log.length - index).padStart(2, "0")}</span><span>${entry}</span></li>`).join("")}</ol>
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
        <li><b>Win or draw.</b> Checkmate wins. Stalemate, repetition, the 50-move rule, or insufficient material can end the game in a draw. Both players take turns on this device.</li>
      </ul>
      <p class="rules-footnote">MVP rules: draw detections end the match automatically. No clocks, draw claims/offers, hidden weapons, playable signatures, Reverse Cursed Technique, or Binding Vows yet.</p>
      <form method="dialog"><button class="button button-primary">Got it</button></form>
    </dialog>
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
  promotionDialog?.addEventListener("cancel", () => {
    game.pendingPromotion = null;
  });
  if (focusSquare) {
    app.querySelector(`button.square[data-square="${focusSquare}"]`)?.focus({ preventScroll: true });
  }
}

function handleSquare(square) {
  if (game.chess.isGameOver()) return;
  if (game.selectedSorcerer) {
    const result = summonSorcerer(game, game.selectedSorcerer, square);
    if (!result.ok) game.message = result.message;
    render(square);
    return;
  }
  if (game.selected && selectedMoves().some((move) => move === square)) {
    const from = game.selected;
    const result = movePiece(game, from, square);
    if (result.promotionRequired) {
      game.pendingPromotion = { from, to: square };
      render();
      app.querySelector(".promotion-dialog").showModal();
      return;
    }
    if (!result.ok) game.message = result.message;
    render(square);
    return;
  }
  const piece = game.chess.get(square);
  game.selected = piece?.color === currentColor()
    ? game.selected === square ? null : square
    : null;
  render(square);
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

  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "new-game") {
    game = createGame();
    render();
  } else if (action === "promote") {
    const pending = game.pendingPromotion;
    if (!pending) return;
    const result = movePiece(game, pending.from, pending.to, event.target.closest("[data-action]").dataset.piece);
    if (!result.ok) game.message = result.message;
    render();
  } else if (action === "cancel-promotion") {
    game.pendingPromotion = null;
    render();
  } else if (action === "clear-selection") {
    const focusSquare = game.selected;
    game.selected = null;
    render(focusSquare);
  } else if (action === "cancel-summon") {
    game.selectedSorcerer = null;
    game.message = "Summon cancelled. Select a piece to see its legal moves.";
    render();
  } else if (action === "rules") {
    app.querySelector(".rules-dialog").showModal();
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

render();
