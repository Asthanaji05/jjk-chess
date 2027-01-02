# Agent instructions

## Project shape

- This is a browser-only, two-player hot-seat game. Do not add a server, accounts, API keys, or network-backed game logic.
- Use plain JavaScript modules, HTML, and CSS. Do not introduce TypeScript or a UI framework.
- Keep game rules in `src/game.js`, character balance/content in `src/data/sorcerers.json`, and DOM rendering/event handling in `src/main.js`.
- Give each `specialMoves` entry a unique `splMoveKey` and keep its visual design parameters in `src/data/specialMoveEffects.json`; animation execution is separate from this configuration.
- Keep one outline SVG crest per roster entry in `src/assets/sorcerers-crests/`. Use `fill="none"` and `stroke="currentColor"` so the UI can tint linework from the roster color.
- Sorcerer portrait assets live in `src/assets/sorcerer-faces/`, with `96px/` and `full/` variants for compact and large UI contexts.
- Full-body sorcerer mascot art lives in `src/assets/jujutsu-mascots/`; keep `manifest.json` aligned with the full roster. Mascots are optional presentation art, not a separate player identity or gameplay system.
- Keep cursed-tool definitions in `src/data/cursedTools.json`; illustration paths there must match lowercase hyphenated filenames in `src/assets/cursed-tools/`.
- Keep all entries from `Data/characters.json` represented in `src/data/sorcerers.json`. Domains are optional and `specialMoves` is always an array; special-move execution can be added incrementally.
- Keep docs in sync when changing rules or user-visible game behavior.
- Update `TODO.md` when checklist items are completed or new planned work is agreed.

## Working agreements

- Prefer small, readable functions and explicit game-state transitions.
- Validate moves with `chess.js`; do not reimplement standard chess movement rules.
- Never let a domain effect remove a king or leave its caster's king in check.
- Run `npm test` and `npm run build` after game or UI changes.
- Add focused tests for new game rules in `tests/`.
