# Project checklist

Mark an item `[x]` when its behavior is implemented and verified. Keep this list aligned with the README.

## Product direction

- Keep core chess gameplay on the existing 2D board for clear, reliable, mobile-friendly interaction.
- Use 3D selectively for optional cinematic moments such as domain casts, victory, and onboarding.
- Keep menus and the match HUD as HTML/CSS for readability, accessibility, and responsive layouts.
- Keep the game browser-only and local hot-seat. Do not add accounts, servers, online matchmaking, invites, remote profiles, or global leaderboards.

## Completed

- [x] Set up a browser-only Vite app using plain JavaScript, HTML, and CSS.
- [x] Use `chess.js` for legal chess moves, check/checkmate, castling, en passant, all four promotion choices, and supported draw detection.
- [x] Implement hot-seat turns and the cursed energy economy: +1 per move, +3 per capture, capped at 12 CE.
- [x] Let each player choose or randomize eight characters from the complete 26-character roster.
- [x] Preselect a randomized roster, cursed tool, and valid host piece for each player so setup can be completed by pressing Next.
- [x] Add sorcerer hosting, CE costs, one summon per turn, and 3×3 domain effects.
- [x] Keep domain effects from removing kings or leaving the caster's king in check.
- [x] Add one SVG crest per roster entry and tint SVG fills from roster colors.
- [x] Add 96px and full-size face portraits for every roster character.
- [x] Add transparent full-body mascot art and a manifest for all 26 roster characters.
- [x] Add named cursed-tool artwork for the ten weapons in `Docs/Weapons.md`.
- [x] Add stable `splMoveKey` identifiers and keyed visual-effect design data for every listed special move.
- [x] Replace inline board piece SVGs with locally bundled Neo (default) and Wood chess-piece PNG sets, selectable in Settings.
- [x] Add focused tests for chess moves, CE, summoning, domain safety, roster coverage, and crests.
- [x] Add project guidance in `AGENTS.md` and setup/rules documentation in `README.md`.

## Planned

### Phase 1: 2D gameplay and optional 3D presentation

- [x] Keep the existing 2D board as the default gameplay view and use `chess.js` as the single source of legal move state.
- [x] Polish 2D board selection, legal-move/capture highlights, and responsive touch interaction.
- [x] Prepare `src/assets/chess_set.glb` into `src/assets/chess_pieces.glb` with split, centered piece meshes and reduced geometry.
- [x] Integrate the prepared piece meshes into optional cinematic scenes; generated nodes are currently arranged only for preview.
- [x] Add optional 3D cinematic scenes for summons, domains, techniques, recovery, and victory; normal gameplay does not depend on WebGL.
- [x] Add the chess-set CC BY 4.0 credit and note modifications in the in-game guide.

### Phase 2: game entry and local setup

- [x] Add a CSS-led cinematic landing page with local play, how-to-play, and settings options.
- [x] Add local hot-seat setup for player names and rosters, with the single Jujutsu High arena.
- [x] Use face portraits and optional full-body mascot art in character selection and pre-match introductions.
- [x] Add a pre-match player introduction and private turn handoff.

### Phase 3: core match HUD and feedback

- [x] Show player/turn status, captured pieces, move history, cursed energy, roster, and character ability references.
- [x] Improve piece selection and legal-move/capture highlights for the 2D board.
- [x] Add capture feedback and an optional capture-confirmation flow.
- [x] Add check and checkmate feedback, followed by a results screen with match stats and rematch action.

### Phase 4: cursed techniques and cinematic moments

- [x] Implement playable special moves and execute their animation designs from `src/data/specialMoveEffects.json`.
- [x] Add summon and domain-expansion reveals with optional 3D effects.
- [x] Implement the Reverse Cursed Technique capture prompt and outcome.
- [x] Implement Binding Vows with their selection, cost, and turn consequences.
- [x] Expand character-specific domain effects across the roster, including Yuki's gravity effect.


### Phase 5: local progression and expanded systems

- [x] Add local match history and saved match stats, retaining the latest 50 completed matches.
- [x] Add browser-local profiles, achievements, and roster mastery without accounts or server services; keep the full roster unlocked.
- [x] Add per-player cursed-tool selection, piece-hosted equipment, and supported capture/activation effects from `src/data/cursedTools.json`.
- [x] Rebuild the visual design system: new typography (display/body/mono), ink-and-teal token palette, screen-change entrance choreography, dialog/cinematic transitions, capture and log micro-animations, and a victory flash, all honoring reduced-motion settings.
- [ ] Implement signature charges and a signature-charge consumer before activating Sukuna's Finger effect.

## Deferred by the local-only scope

- Online matchmaking, invites, connection/reconnection states, remote profiles, ranked services, global ELO, and leaderboards require networking and are not part of this browser-only hot-seat plan.
