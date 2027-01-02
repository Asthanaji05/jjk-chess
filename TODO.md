# Project checklist

Mark an item `[x]` when its behavior is implemented and verified. Keep this list aligned with the README.

## Product direction

- Keep core chess gameplay on the existing 2D board for clear, reliable, mobile-friendly interaction.
- Keep gameplay 2D and use lightweight CSS feedback with local 3D Staunton piece artwork.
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
- [x] Replace inline board piece SVGs with locally bundled 3D Staunton (default), Neo, and Wood chess-piece PNG sets, selectable in Settings.
- [x] Add focused tests for chess moves, CE, summoning, domain safety, roster coverage, and crests.
- [x] Add project guidance in `AGENTS.md` and setup/rules documentation in `README.md`.

## Planned

### Phase 1: 2D gameplay and visual feedback

- [x] Keep the existing 2D board as the default gameplay view and use `chess.js` as the single source of legal move state.
- [x] Polish 2D board selection, legal-move/capture highlights, and responsive touch interaction.
- [x] Remove the WebGL renderer and GLB assets; use the local 3D Staunton pieces by default and keep the board flat during special events.
- [x] Keep the board inside the gameplay layout while the three-second summon card is visible.

### Phase 2: game entry and local setup

- [x] Add an animated CSS landing page with local play, how-to-play, and settings options.
- [x] Add local hot-seat setup for player names and rosters, with the single Jujutsu High arena.
- [x] Use face portraits in setup and full-body mascot art in three-second summon cards.
- [x] Make private setup a three-step Player 1/Player 2 carousel and fit it to desktop without page scrolling.
- [x] Add a pre-match player introduction and private turn handoff.
- [x] Show both featured sorcerers' full-body mascots as color-lit page background art on the pre-match introduction.

### Phase 3: core match HUD and feedback

- [x] Show player/turn status, captured pieces, move history, cursed energy, roster, and character ability references.
- [x] Start both players with 3 CE and show live per-player turn clocks to hundredths of a second.
- [x] Add a three-second CSS perspective view for summons, domains, techniques, tool events, checks, and match endings.
- [x] Improve piece selection and legal-move/capture highlights for the 2D board.
- [x] Add capture feedback and an optional capture-confirmation flow.
- [x] Add check and checkmate feedback, followed by a results screen with match stats and rematch action.
- [x] Feature the winner's full-body sorcerer mascot as a softly tinted results-screen background.
- [x] Prioritize the gameplay board and reorganize the sidebar around sorcerers, move history, and match actions.
- [x] Fit the desktop match to the viewport without page/sidebar scrolling, remove redundant turn/capture banners and the match footer, move captures and optional RCT into the sidebar, show the active turn with a CE-bar glow, and maximize the board area.
- [x] Let players choose board flipping before the match and keep an in-match orientation toggle.
- [x] Remove the redundant gold selected-square and selection-guidance highlights; legal destination markers show available moves.

### Phase 4: cursed techniques and visual feedback

- [x] Implement playable special moves and keep their visual design data in `src/data/specialMoveEffects.json`.
- [x] Add a three-second mascot summon card and clear domain/technique outcome feedback.
- [x] Make Reverse Cursed Technique optional, non-pawn only, and limited to two uses per player.
- [x] Implement Binding Vows with their selection, cost, and turn consequences.
- [x] Expand character-specific domain effects across the roster, including Yuki's gravity effect.
- [x] Give each sorcerer's active domain a distinct color-coded board motif and HUD mark.


### Phase 5: local progression and expanded systems

- [x] Add local match history and saved match stats, retaining the latest 50 completed matches.
- [x] Add browser-local profiles, achievements, and roster mastery without accounts or server services; keep the full roster unlocked.
- [x] Add per-player cursed-tool selection, piece-hosted equipment, and supported capture/activation effects from `src/data/cursedTools.json`.
- [x] Rebuild the visual design system: new typography (display/body/mono), ink-and-teal token palette, screen-change entrance choreography, dialog transitions, capture and log micro-animations, and a victory flash, all honoring reduced-motion settings.
- [ ] Implement signature charges and a signature-charge consumer before activating Sukuna's Finger effect.

## Frontend review follow-up

- [x] Preview each recorded board position after its chess move and any resulting cursed-tool effects (#2).
- [x] Dismiss standard and Slaughter Demon capture prompts with Cancel or Escape (#3).
- [x] Restore the selected profile's avatar and clear stale avatar selections when switching profiles (#4).
- [x] Keep dialogs and focused controls intact when summon and event visuals expire (#6).
- [x] Keep live gameplay within the viewport and fix arrow-key navigation on the flipped board (#9, #11, #5).
- [x] Improve summon and Domain Expansion reveals, overlap cues, Cursed Energy feedback, and coordinate placement (#8, #10, #12, #14).
- [x] Reduce the size of landing-page mascot transfers (#7).
- [x] Align onboarding copy with randomized rosters and hidden cursed tools (#13).
- [x] Add a repeatable Playwright suite for all five frontend phases and document how to run it.
- [x] Carry character crests and palettes through the roster and add Japanese typography and summon cut-ins.
- [x] Use outline crests, tilted cards, diagonal marquees, and a typography hit before the mascot entrance.
- [x] Trigger a two-second cut-in automatically with a 3D card flip, centered title echoes, and a delayed full-body reveal.
- [x] Lead into the cut-in with a host-centered 3D board tilt, a glowing glass square, sparks, and a beam. Restore the board when the cut-in closes.

## Deferred by the local-only scope

- Online matchmaking, invites, connection/reconnection states, remote profiles, ranked services, global ELO, and leaderboards require networking and are not part of this browser-only hot-seat plan.
