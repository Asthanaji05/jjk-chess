# Browser testing

Use Node.js 22 or newer. Install the development dependencies and the pinned Chromium build before the first run.

```sh
npm ci
npx playwright install chromium
npm run test:browser
```

The suite builds the production bundle and starts its own preview on port 4175. Each test opens an isolated browser context. Screenshots and traces from failures are saved under `test-results/`.

| Area | Browser coverage |
| --- | --- |
| Functional stability | Preview a move made possible by a domain and return to live play. Cancel and confirm standard and Slaughter Demon captures. Switch saved and legacy profiles. Keep open dialogs and keyboard focus when effects expire. Finish and archive a checkmate. |
| Responsive gameplay | Fit the board and both CE meters at nine viewport sizes from phone portrait and landscape through large desktop. Use touch turn controls, scroll the desktop sidebar, and navigate with the keyboard in both orientations. |
| Visual feedback | Exercise two distinct domains, overlapping zones and expiry, stable rank and file labels on the edges, reduced motion, and a summon without a domain. Verify CE gains, spending, and roster costs. Check outline crests, the 3D card flip and centered stop, growing and fading title echoes, the delayed mascot entrance, marquee motion, replay, keyboard focus, and touch dismissal. |
| Landing performance | In cold browser contexts, check the selected WebP sizes and byte budgets at standard desktop, high-density desktop, and high-density phone sizes. |
| Onboarding | Walk from the field guide through a saved roster, reroll, private tool selection, accessible briefing lists, and White's first move on desktop and phone sizes. |

Run a single case by its title with `--grep`. Add `--headed` to watch Chromium.

```sh
npm run test:browser -- --grep 'capture prompts' --headed
```

Run `npm test` for the Node suite. See the [game guide](Game%20Guide.md) for player controls and rules.
