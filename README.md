# Cursed Clash — Chess × Jujutsu Kaisen

A client-side, two-player hot-seat chess prototype. Standard chess rules are combined with cursed energy, a draft of sorcerers, host pieces, and 3×3 domain effects. A match runs entirely in the browser; it has no account, backend, or API key.

Gameplay stays on a responsive 2D board. Sorcerer crests, character palettes, and Japanese typography carry through the roster, domain HUD, and two-second summon cut-ins. The effects use CSS and locally bundled artwork.

## Run locally

Use Node.js 22 or newer.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite.

## Tests

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

`npm test` runs the Node suite. `npm run test:browser` builds the app, starts a local preview, and runs the Playwright suite in Chromium. See the [browser test guide](Docs/Browser%20Testing.md) for coverage and how to rerun a single case.

## Project structure

- `src/main.js` — browser UI and event handling
- `src/game.js` — chess integration and match rules
- `src/matchHistory.js` — validated local archive for the latest 50 completed matches
- `src/localProfiles.js` — browser-local player profiles, lifetime stats, achievements, and roster mastery
- `src/data/sorcerers.json` — the character roster, costs, optional domains, and special-move metadata
- `src/data/specialMoveEffects.json` — visual effect designs keyed by each move's `splMoveKey`
- `src/data/cursedTools.json` — cursed-tool IDs, descriptions, intended effects, and artwork paths
- `src/assets/sorcerers-crests/` — outline SVG crests whose strokes inherit each sorcerer’s color
- `src/assets/sorcerer-faces/96px/` and `src/assets/sorcerer-faces/full/` — compact and full-size portraits for roster and character-introduction UI
- `src/assets/jujutsu-mascots/` — transparent full-body character art, the roster manifest, and responsive WebP variants for the landing page
- `src/assets/cursed-tools/` — cursed-tool illustrations referenced by `src/data/cursedTools.json`
- `src/assets/chess-pieces/3d-staunton/` — locally bundled 3D Staunton piece artwork from [chess.com-boards-and-pieces](https://github.com/GiorgioMegrelli/chess.com-boards-and-pieces/tree/v2.x/pieces/3d_staunton); the source repository attributes the images to Chess.com but does not declare a license
- `src/assets/chess-pieces/3d-staunton/`, `neo/`, and `wood/` — local PNG board piece styles, sourced from [GiorgioMegrelli/chess.com-boards-and-pieces](https://github.com/GiorgioMegrelli/chess.com-boards-and-pieces); 3D Staunton is the default, and the style can be changed in Settings. The source repository attributes the images to Chess.com but does not declare a license.
- `src/chessPieces.js` — maps chess piece/color codes to the bundled PNG artwork
- `tests/` — focused game-rule tests
- `e2e/` — Playwright regression tests for the production web app
- `Docs/` — design and rules documentation
- `Docs/Game Guide.md` — current player-facing controls and rules
- `AGENTS.md` — coding-agent guidance for this repository
- `TODO.md` — completed work and the project backlog

## MVP rules

This prototype reconciles the initial README and HTML concepts as follows:

- The chess board, legal moves, check, checkmate, castling, en passant, and promotion use `chess.js`; a promoting pawn can become a queen, rook, bishop, or knight. The app ends when `chess.js` detects stalemate, threefold repetition, the 50-move rule, or insufficient material.
- Each legal move awards its player **1 CE**. A capture awards **3 additional CE**. CE is capped at **12**.
- Private setup uses three steps for player details, roster, and cursed tool. Keep the randomly dealt roster, reroll all eight, or use a saved profile. Player 1 finishes and passes the device to Player 2. The introduction shows both rosters while tools and hosts stay private. Summoning one costs its listed CE, attaches it to one of the player's non-king pieces, and leaves the chess move available. Each player can summon once per turn.
- Cursed tools move with their host piece. Active effects include capture CE bonuses, adjacent-piece freezes, enemy-domain cancellation, safe piece-pulls, Zenin Cursed Tool capture protection, and Slaughter Demon's once-per-turn two-square ranged capture. Tool choices are made each match and are not stored in local profiles.
- Players can create or select browser-local profiles that preserve names, rosters, and avatars. Completed results update lifetime profile stats, milestone achievements, and per-character roster-use counts. The full roster is available from the start. The latest 50 completed matches, with results and move notation, are stored in browser localStorage and can be reviewed from the landing page. This data does not leave the browser.
- The game opens with a landing page, private player setup, and a pre-match introduction with both featured mascots. The single Jujutsu High arena keeps gameplay on the 2D board. Pass the device after each chess move.
- The match HUD shows each player's turn and cursed energy, captured material, character roster and domain/special-move reference, recent actions, and SAN move history. Selecting a move previews the board after that move and its capture effects. Techniques used between chess moves appear in the next recorded position. Selecting a piece highlights its legal moves and captures. Check is highlighted on the board.
- **Confirm captures** adds a confirmation step before a capture and is off by default. Use Cancel or Escape to dismiss it and return to the board. Checkmate and chess-detected draws open a results screen with per-player moves, captures, summons, remaining CE, and a rematch option.
- Characters may have no domain, one domain, and zero or more special moves. Domains activate on summoning in the 3×3 area around their host; supported effects include freeze, gravity, and selective piece removal. Effects cannot remove a king or leave the caster's king in check.
- Hosted sorcerers can use their rostered special moves by paying the listed CE cost. Each move can be used once per match; one special move may be used on a turn. Effects include strikes, area effects, displacement, swaps, protection, focus, and transfiguration. Targets exclude kings and board-changing effects preserve the caster's king safety. Special-move captures are tracked but do not grant the standard chess-capture CE; applicable cursed-tool effects still resolve.
- Reverse Cursed Technique is an optional action after a non-pawn chess capture. A player may spend 5 CE to return the captured piece to a safe, empty home-rank square, up to twice per match; a captured host returns with it.
- A cursed tool's host looks like a normal piece to its opponent. Capturing that host reveals the tool in a popup and grants the capturer +2 CE (up to the cap). The Zenin Cursed Tool also blocks RCT for that capture. Slaughter Demon's special capture does not replace the chess move or grant the standard chess-capture CE.
- Binding Vows are optional turn actions: Oath of Restraint costs 2 CE, seals summoning and special moves for the turn, and grants 4 CE; Oath of the Hunter costs 3 CE and adds 3 CE to the next chess or technique capture that turn.
- Sorcerer costs and domain concepts are drawn from the playable HTML reference; the simpler CE economy described above is used. Sukuna's Finger signature charge remains deferred because the game has no signature-charge system. Sorcerer X-factor capture rewards, AI opponents, and saving/resuming an in-progress match are not implemented.

The UI/data and code in this repository define the current implementation; the external HTML files are design and behavior references only.
