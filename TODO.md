# Project checklist

Mark an item `[x]` when its behavior is implemented and verified. Keep this list aligned with the README.

## Product direction

- The board, pieces, arena, camera, lighting, and gameplay effects should be presented in 3D.
- Keep menus and the match HUD as HTML/CSS overlays for readability, accessibility, and responsive layouts.
- Keep the game browser-only and local hot-seat. Do not add accounts, servers, online matchmaking, invites, remote profiles, or global leaderboards.

## Completed

- [x] Set up a browser-only Vite app using plain JavaScript, HTML, and CSS.
- [x] Use `chess.js` for legal chess moves, check/checkmate, castling, en passant, and queen promotion.
- [x] Implement hot-seat turns and the cursed energy economy: +1 per move, +3 per capture, capped at 12 CE.
- [x] Draft eight characters per player from the complete 25-character roster.
- [x] Add sorcerer hosting, CE costs, one summon per turn, and 3×3 domain effects.
- [x] Keep domain effects from removing kings or leaving the caster's king in check.
- [x] Add one SVG crest per roster entry and tint SVG fills from roster colors.
- [x] Add 96px and full-size face portraits for every roster character.
- [x] Add transparent full-body mascot art and a manifest for all 25 roster characters.
- [x] Add named cursed-tool artwork for the ten weapons in `Docs/Weapons.md`.
- [x] Add stable `splMoveKey` identifiers and keyed visual-effect design data for every listed special move.
- [x] Add outline/solid SVG chess-piece artwork and prototype board perspective styling.
- [x] Add focused tests for chess moves, CE, summoning, domain safety, roster coverage, and crests.
- [x] Add project guidance in `AGENTS.md` and setup/rules documentation in `README.md`.

## Planned

### Phase 1: 3D gameplay vertical slice

- Available input: `src/assets/chess_set.glb` is a 4.9 MB CC BY 4.0 chess-set scene; inspect its generic mesh nodes and attribution before integration.
- [ ] Prototype a real-time 3D board, chess pieces, camera, lighting, and arena using a JavaScript 3D renderer.
- [ ] Connect the 3D scene to the existing `chess.js` game state without duplicating chess rules.
- [ ] Support selecting pieces, legal-move indicators, and player moves through the 3D board.
- [ ] Keep a readable, accessible HTML/CSS HUD layered over the scene.
- [ ] Check performance and interaction on desktop and mobile before expanding the scene.

### Phase 2: game entry and local setup

- [ ] Add a cinematic landing page with local play, how-to-play, and settings options.
- [ ] Add local hot-seat match setup for player names, rosters, and arena/board choice.
- [ ] Use face portraits and full-body mascot art in character selection and pre-match introductions; keep mascot selection optional.
- [ ] Add a pre-match player introduction and turn handoff.

### Phase 3: core match HUD and feedback

- [ ] Show player/turn status, captured pieces, move history, cursed energy, roster, and available abilities.
- [ ] Improve piece selection and legal-move/capture highlights for the 3D board.
- [ ] Add capture feedback and an optional capture-confirmation flow.
- [ ] Add check and checkmate feedback, followed by a results screen with match stats and rematch action.

### Phase 4: cursed techniques and cinematic moments

- [ ] Implement playable special moves and execute their animation designs from `src/data/specialMoveEffects.json`.
- [ ] Add summon and domain-expansion reveals with 3D effects.
- [ ] Implement the Reverse Cursed Technique capture prompt and outcome.
- [ ] Implement Binding Vows with their selection, cost, and turn consequences.
- [ ] Expand and balance character-specific domain effects across the roster.

### Phase 5: pause, settings, and onboarding

- [ ] Add a pause/settings overlay with graphics quality, controls, camera, and board-theme options.
- [ ] Add first-time onboarding/tutorial for chess, CE, summoning, and domains.
- [ ] Improve the mobile layout and provide usable touch controls for the board.
- [ ] Refine 3D asset contrast and readability across board themes and quality settings.

### Phase 6: local progression and expanded systems

- [ ] Add local match history and saved match stats.
- [ ] Add local save and resume for matches.
- [ ] Explore browser-local profiles, achievements, and roster progression without accounts or server services.
- [ ] Implement hidden cursed weapons and their capture effects from `src/data/cursedTools.json`.
- [ ] Add sorcerer X-factor capture rewards.
- [ ] Consider an optional local computer opponent.

## Deferred by the local-only scope

- Online matchmaking, invites, connection/reconnection states, remote profiles, ranked services, global ELO, and leaderboards require networking and are not part of this browser-only hot-seat plan.
