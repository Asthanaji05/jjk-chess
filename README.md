# Cursed Clash — Chess × Jujutsu Kaisen

A client-side, two-player hot-seat chess prototype. Standard chess rules are combined with cursed energy, a draft of sorcerers, host pieces, and 3×3 domain effects. A match runs entirely in the browser; it has no account, backend, or API key.

The current direction keeps regular chess gameplay on a responsive 2D board. The supplied 3D chess set is reserved for optional cinematic presentation rather than required WebGL gameplay.

## Run locally

Requirements: Node.js 18 or newer.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. To create a production build:

```sh
npm test
npm run build
```

## Project structure

- `src/main.js` — browser UI and event handling
- `src/game.js` — chess integration and match rules
- `src/matchHistory.js` — validated local archive for the latest 50 completed matches
- `src/localProfiles.js` — browser-local player profiles, lifetime stats, achievements, and roster mastery
- `src/data/sorcerers.json` — all 26 roster characters, costs, optional domains, and special-move metadata
- `src/data/specialMoveEffects.json` — visual animation designs keyed by each move's `splMoveKey` (configuration only; not yet executed)
- `src/data/cursedTools.json` — cursed-tool IDs, descriptions, intended effects, and artwork paths
- `src/assets/sorcerers-crests/` — per-character SVG crests tinted from each roster entry's color
- `src/assets/sorcerer-faces/96px/` and `src/assets/sorcerer-faces/full/` — compact and full-size portraits for roster and character-introduction UI
- `src/assets/jujutsu-mascots/` — transparent full-body character art and a manifest matching all 26 roster entries
- `src/assets/cursed-tools/` — cursed-tool illustrations referenced by `src/data/cursedTools.json`
- `src/assets/chess_set.glb` — supplied 3D chess-set model; attribution: “Chess Set” by MSEECS 298, [Sketchfab](https://sketchfab.com/3d-models/chess-set-7f595dbb58cb409bbb893ad36a00381f), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- `src/assets/chess_pieces.glb` — prepared piece-only candidate with named light/dark meshes; generated from the source model, arranged for preview, not yet integrated into gameplay
- `Docs/chess_set.glb — Asset Report & 3D Integration Plan (Chess × JJK).md` — model inspection, preparation, performance, and optional cinematic integration plan
- `src/chessPieces.js` — individually shaped outline/solid SVG chess pieces for the board
- `tests/` — focused game-rule tests
- `Docs/` — design and rules documentation
- `Docs/Game Guide.md` — current player-facing controls and rules
- `AGENTS.md` — coding-agent guidance for this repository
- `TODO.md` — completed work and the project backlog

## MVP rules

This prototype reconciles the initial README and HTML concepts as follows:

- The chess board, legal moves, check, checkmate, castling, en passant, and promotion use `chess.js`; a promoting pawn can become a queen, rook, bishop, or knight. The app ends when `chess.js` detects stalemate, threefold repetition, the 50-move rule, or insufficient material.
- Each legal move awards its player **1 CE**. A capture awards **3 additional CE**. CE is capped at **12**.
- Before a match, players enter names and choose eight characters each, or randomize a roster. The two rosters may overlap. Summoning one costs its listed CE, attaches it to one of the player's non-king pieces, and does not consume the chess move. One summon is allowed per turn; the player then makes a normal chess move.
- Players can create or select browser-local profiles that preserve names and rosters. Completed results update lifetime profile stats, milestone achievements, and per-character roster-use counts; all 26 characters remain unlocked. The latest 50 completed matches, with results and move notation, are stored in browser localStorage and can be reviewed from the landing page. This data does not leave the browser.
- The game opens with a CSS-led landing page, a player/roster setup, a pre-match introduction, and a private turn-handoff screen between moves. The single Jujutsu High arena keeps normal gameplay on the 2D board. Full-body mascot art is an optional presentation setting.
- The match HUD shows each player's turn and cursed energy, captured material, character roster and domain/special-move reference, recent actions, and SAN move history. Selecting a piece highlights its legal moves and captures; check is emphasized on the board and during handoff.
- Captures are shown on the next player's private handoff screen. An optional **Confirm captures** setting adds a confirmation step before a capture; it is off by default. Checkmate and chess-detected draws open a results screen with per-player moves, captures, summons, remaining CE, and a rematch option.
- Characters may have no domain, one domain, and zero or more special moves. A domain, when present, activates its configured effect in the 3×3 area around its host. Effects cannot remove a king or leave the caster's king in check. A domain's highlighted area remains visible through the opponent's next move.
- Yuki Tsukumo's gravity domain is listed in the roster but its gameplay effect is not implemented yet; summoning her does not remove or freeze pieces.
- Special moves and their keyed visual-effect designs are data only in this MVP; they are not yet playable or animated actions. Roster cards provide character technique/domain references, not usable special-move actions.
- Sorcerer costs and domain concepts are drawn from the playable HTML reference; the simpler README CE economy is used for this MVP. Capturing a hosted piece awards the usual capture CE only.
- The client currently includes a prototype subset of the full concept. Hidden weapons, sorcerer X-factor capture rewards, signature moves, Reverse Cursed Technique, Binding Vows, AI opponents, and saving/resuming an in-progress match are not implemented yet.

The UI/data and code in this repository define the current implementation; the external HTML files are design and behavior references only.
