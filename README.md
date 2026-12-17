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
- `src/data/specialMoveEffects.json` — visual animation designs keyed by each move's `splMoveKey`, executed by the optional cinematic renderer
- `src/data/cursedTools.json` — cursed-tool IDs, descriptions, intended effects, and artwork paths
- `src/assets/sorcerers-crests/` — per-character SVG crests tinted from each roster entry's color
- `src/assets/sorcerer-faces/96px/` and `src/assets/sorcerer-faces/full/` — compact and full-size portraits for roster and character-introduction UI
- `src/assets/jujutsu-mascots/` — transparent full-body character art and a manifest matching all 26 roster entries
- `src/assets/cursed-tools/` — cursed-tool illustrations referenced by `src/data/cursedTools.json`
- `src/assets/chess_set.glb` — supplied 3D chess-set model, “Chess Set” by MSEECS 298 on [Sketchfab](https://sketchfab.com/3d-models/chess-set-7f595dbb58cb409bbb893ad36a00381f), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- `src/assets/chess_pieces.glb` — prepared piece-only model with named light/dark meshes, used in optional cinematic scenes; modified by splitting pawns, recentering, and scaling
- `src/cinematic3d.js` — lazy-loaded Three.js renderer for optional summon, domain, technique, recovery, and victory scenes
- `Docs/chess_set.glb — Asset Report & 3D Integration Plan (Chess × JJK).md` — model inspection, preparation, performance, and optional cinematic integration plan
- `src/assets/chess-pieces/neo/` and `src/assets/chess-pieces/wood/` — local PNGs for both board piece styles, sourced from [GiorgioMegrelli/chess.com-boards-and-pieces](https://github.com/GiorgioMegrelli/chess.com-boards-and-pieces); Neo (`ejgfv`) is the default, and the style can be changed in Settings. The source repository attributes the images to Chess.com but does not declare a license.
- `src/chessPieces.js` — maps chess piece/color codes to the bundled PNG artwork
- `tests/` — focused game-rule tests
- `Docs/` — design and rules documentation
- `Docs/Game Guide.md` — current player-facing controls and rules
- `AGENTS.md` — coding-agent guidance for this repository
- `TODO.md` — completed work and the project backlog

## MVP rules

This prototype reconciles the initial README and HTML concepts as follows:

- The chess board, legal moves, check, checkmate, castling, en passant, and promotion use `chess.js`; a promoting pawn can become a queen, rook, bishop, or knight. The app ends when `chess.js` detects stalemate, threefold repetition, the 50-move rule, or insufficient material.
- Each legal move awards its player **1 CE**. A capture awards **3 additional CE**. CE is capped at **12**.
- Before a match, each player starts with a randomized eight-character roster, cursed tool, and starting non-king host piece. Players can review or change these choices and their names during the private hot-seat setup. The two rosters may overlap. Summoning one costs its listed CE, attaches it to one of the player's non-king pieces, and does not consume the chess move. One summon is allowed per turn; the player then makes a normal chess move.
- Cursed tools move with their host piece. Active effects include capture CE bonuses, adjacent-piece freezes, enemy-domain cancellation, safe piece-pulls, Zenin Cursed Tool capture protection, and Slaughter Demon's once-per-turn two-square ranged capture. Tool choices are made each match and are not stored in local profiles.
- Players can create or select browser-local profiles that preserve names and rosters. Completed results update lifetime profile stats, milestone achievements, and per-character roster-use counts; all 26 characters remain unlocked. The latest 50 completed matches, with results and move notation, are stored in browser localStorage and can be reviewed from the landing page. This data does not leave the browser.
- The game opens with a CSS-led landing page, a player/roster setup, a pre-match introduction, and a private turn-handoff screen between moves. The single Jujutsu High arena keeps normal gameplay on the 2D board. Full-body mascot art is an optional presentation setting.
- The match HUD shows each player's turn and cursed energy, captured material, character roster and domain/special-move reference, recent actions, and SAN move history. Selecting a piece highlights its legal moves and captures; check is emphasized on the board and during handoff.
- Captures are shown on the next player's private handoff screen. An optional **Confirm captures** setting adds a confirmation step before a capture; it is off by default. Checkmate and chess-detected draws open a results screen with per-player moves, captures, summons, remaining CE, and a rematch option.
- Characters may have no domain, one domain, and zero or more special moves. Domains activate on summoning in the 3×3 area around their host; supported effects include freeze, gravity, and selective piece removal. Effects cannot remove a king or leave the caster's king in check.
- Hosted sorcerers can use their rostered special moves by paying the listed CE cost. Each move can be used once per match; one special move may be used on a turn. Effects include strikes, area effects, displacement, swaps, protection, focus, and transfiguration. Targets exclude kings and board-changing effects preserve the caster's king safety. Special-move captures are tracked but do not grant the standard chess-capture CE; applicable cursed-tool effects still resolve.
- Reverse Cursed Technique is offered to the player whose piece was captured. Once per match, they may spend 5 CE to return that non-king piece to a safe, empty home-rank square; a captured host returns with it.
- A cursed tool's host looks like a normal piece to its opponent. Capturing that host reveals the tool in a popup and grants the capturer +2 CE (up to the cap). The Zenin Cursed Tool also blocks RCT for that capture. Slaughter Demon's special capture does not replace the chess move or grant the standard chess-capture CE.
- Binding Vows are optional turn actions: Oath of Restraint costs 2 CE, seals summoning and special moves for the turn, and grants 4 CE; Oath of the Hunter costs 3 CE and adds 3 CE to the next chess or technique capture that turn.
- Optional WebGL scenes use the prepared local chess-piece model for summons, domains, special moves, recovery, and wins. WebGL can be disabled or skipped; regular chess always remains on the 2D board. The field guide credits the source model and notes modifications.
- Sorcerer costs and domain concepts are drawn from the playable HTML reference; the simpler CE economy described above is used. Sukuna's Finger signature charge remains deferred because the game has no signature-charge system. Sorcerer X-factor capture rewards, AI opponents, and saving/resuming an in-progress match are not implemented.

The UI/data and code in this repository define the current implementation; the external HTML files are design and behavior references only.
