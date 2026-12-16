# Project memory

## Product intent & audience

- Existing Vite + vanilla JS hot-seat chess-style game ("cursed" theme, two players, character roster with techniques/tools, energy system, domains, freeze/check mechanics).
- Nine screens: landing, setup (roster draft + loadouts), pre-match introduction, private handoff, match, results, match history, field guide, settings. All rendered via template strings.
- Active effort (this turn): elevate presentation to a premium AAA browser-game quality without changing gameplay rules, data, or event wiring.
- Repo has AGENTS.md requiring docs sync; 48 tests; production build uses lazy-loaded Three.js chunk.

## Brand personality & voice

- Dark-fantasy / occult chess identity: "cursed," ritual imagery, glowing emblems, cinematic tone.
- Copy: "how to play" guide exists; keep stale-claim review in mind when touching copy.

## Visual design & UX direction

- Design tokens: ink-dark layered surfaces; cursed-teal primary; crimson for black side/danger; gold for selection; azure for techniques. Restrained accents, no neon overload.
- Typography: Chakra Petch (display), Manrope (body), JetBrains Mono (numbers/energy readouts/notation).
- Atmosphere: layered background gradients, subtle film-grain overlay, glowing brand mark, floating landing hero art with VS emblem on checkered battlefield stage.
- Motion: gated screen-entrance choreography (plays only on screen transitions, not board clicks); dialog/cinematic scale-fade; turn banner side-marker shifts color per player; spring pop for legal-move/capture hints; captured pieces animate to tray; feed/history slide-in latest entry; energy pip pulse; button hover sheen/press states; one-time victory flash; in-check kings pulse red; frozen pieces chilled; domains glow in caster color.
- All motion disabled via in-game reduce-motion setting or `prefers-reduced-motion`.
- No character-specific UI or large character-illustration dependence; icon/emblem/typography-driven atmosphere.

## Decisions, constraints & rationale

- Never alter gameplay rules, state management, event hooks, or integrations — presentation-only transformation.
- Build reusable tokens/components, not per-screen styling; avoid new dependencies and placeholder/fake interactions.
- Fixed real bug: settings checkbox toggle no longer re-renders whole screen mid-click (focus retained).
- Verification path: run test suite + production build; no browser preview in this environment, so class hooks checked at code level.

## Open questions & assumptions

- Visual pass in browser preview still pending — motion timing/easing unverified by eye.
- Film-grain overlay and background gradient performance on low-end devices untested.
- Whether sound design hooks should be added later (design is "sound-ready" but no audio exists yet).