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
- [x] Add classic chess-piece silhouettes in an outline/solid SVG style and subtle board perspective.
- [x] Add focused tests for chess moves, CE, summoning, domain safety, roster coverage, and crests.
- [x] Add project guidance in `AGENTS.md` and setup/rules documentation in `README.md`.

## Planned

### Next: featured match flows

- [ ] Implement playable special moves from `src/data/sorcerers.json`
- [ ] Add a domain-expansion reveal/animation when a sorcerer is summoned.
- [ ] Implement the Reverse Cursed Technique capture prompt and outcome.
- [ ] Implement Binding Vows with their selection, cost, and turn consequences.
- [ ] Add a checkmate/victory screen with match stats and rematch action.

### Then: clarity and onboarding

- [ ] Show roster-card states clearly: ready, deployed, used, and fallen.
- [ ] Add first-time onboarding/tutorial for chess, CE, summoning, and domains.
- [ ] Improve the mobile layout with compact match controls and a usable board.
- [ ] Refine placeholder crests and review their contrast at board/card sizes.

### Later: expanded game systems

- [ ] Implement hidden cursed weapons and their capture effects.
- [ ] Add sorcerer X-factor capture rewards.
- [ ] Expand and balance character-specific domain effects across the roster.
- [ ] Add local save and resume for matches.
- [ ] Consider an optional local computer opponent. This is a gameplay feature, separate from the repository's `AGENTS.md` guidance.
