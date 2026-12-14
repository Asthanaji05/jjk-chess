# Project checklist

Mark an item `[x]` when its behavior is implemented and verified. Add new work under **Planned**; keep this list aligned with the README.

## Completed

- [x] Set up a browser-only Vite app using plain JavaScript, HTML, and CSS.
- [x] Use `chess.js` for legal chess moves, check/checkmate, castling, en passant, and queen promotion.
- [x] Implement hot-seat turns and the cursed energy economy: +1 per move, +3 per capture, capped at 12 CE.
- [x] Draft eight characters per player from the complete 25-character roster.
- [x] Add sorcerer hosting, CE costs, one summon per turn, and 3×3 domain effects.
- [x] Keep domain effects from removing kings or leaving the caster's king in check.
- [x] Add one SVG crest per roster entry and tint SVG fills from roster colors.
- [x] Add metallic, shaded chess-piece SVG artwork and subtle board perspective styling.
- [x] Add focused tests for chess moves, CE, summoning, domain safety, roster coverage, and crests.
- [x] Add project guidance in `AGENTS.md` and setup/rules documentation in `README.md`.

## Planned

- [ ] Make the board 3d
- [ ] Implement playable special moves from `src/data/sorcerers.json`.
- [ ] Implement hidden cursed weapons and their capture effects.
- [ ] Add sorcerer X-factor capture rewards.
- [ ] Implement Reverse Cursed Technique.
- [ ] Implement Binding Vows.
- [ ] Add local save and resume for matches.
- [ ] Refine the custom placeholder crests and review color contrast at board/card sizes.
- [ ] Expand and balance character-specific domain effects across the roster.
- [ ] Consider an optional local computer opponent. This is a gameplay feature, separate from the repository's `AGENTS.md` guidance.
