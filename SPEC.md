# SPEC.md — Caju Drum v1

## Goal

Ship an exact functional clone of BananaDrum (https://bananadrum.net),
rethemed as Caju Drum, deployed on GitHub Pages at
https://luique16.github.io/cajudrum/.

## Base

- Upstream: https://github.com/mooseling/BananaDrum (commit `4ebc85525a5bacd3cf5065e1691e0225c480b31c`, cloned 2026-12-10)
- License: MIT, Copyright (c) 2022 James Stevenson — `LICENSE` kept verbatim.
- Stack: TypeScript + React, npm workspaces monorepo
  (`bananadrum-core`, `bananadrum-player`, `bananadrum-ui`, `bananadrum-webapp`).
- Scripts: `npm install`, `npm run dev`, `npm run build`, `npm test`,
  `npm run lint`, `npm run typecheck`.

## What was cloned unchanged

Everything functional: the step sequencer, transport, arrangement, undo/redo,
sharing via URL, the 33 bateria samples, the demo song, and all tests.

## What was rethemed (v1 only)

| File | Change |
|---|---|
| `packages/bananadrum-webapp/www/style.css` | `:root` palette: `--yellow #FFDE00` → `#D9382B` (caju red), `--light-yellow #FFE739` → `#F2762E` (orange), `--lighter-yellow #FFEB64` → `#F2A0A0` (pink), `--green #006666` → `#3E7A3A` (leaf), `--dark-green #005151` → `#2F5E2C`, `--darker-green #003737` → `#24471F`, `--light-green #0A7B7B` → `#5A9A52`, `--lighter-green #238B8B` → `#7FB877`, `--lightest-green #62BBBB` → `#A8D3A0`, `--secondary-yellow rgb(255,244,122)` → `rgb(242,160,160)` |
| `packages/bananadrum-ui/src/prod/track-colour.ts` | Track colour groups: `yellow` (hsl 52–67) → caju reds (hsl 8–28); `green` (hsl 162–182) → leaf greens (hsl 100–110) |
| `packages/bananadrum-webapp/www/index.html` | Title/og → Caju Drum, `og:url` → `https://luique16.github.io/cajudrum/`, `og:image` → `images/caju.svg`, favicon → `images/caju.svg`, logo `banana-with-feet.svg` → `images/caju.svg`, heading → "Welcome to Caju Drum!" |
| `packages/bananadrum-webapp/index.html` (dev) | Same title/logo/favicon/heading changes |
| `packages/bananadrum-webapp/www/images/caju.svg` | **New:** simple cashew logo (red fruit, green leaf, golden nut) |
| `packages/bananadrum-webapp/www/images/banana-with-feet.svg`, `banana_duck.jpg` | Removed |
| `packages/bananadrum-ui/src/prod/components/About.tsx` | Logo, heading, feedback link → Cajudrum GitHub; links: Cajudrum code + original BananaDrum code by James Stevenson (MIT); Trello board link removed |
| `packages/bananadrum-webapp/www/loader.js` | `script.src '/bundle.js'` → `'bundle.js'` (relative — required for the GitHub Pages `/cajudrum/` subpath); user-facing "Banana Drum" strings → "Caju Drum"; Facebook contact → Cajudrum GitHub |
| `packages/bananadrum-webapp/src/index.ts` | `document.title` suffix `' - Banana Drum'` → `' - Caju Drum'`, default title → `Caju Drum` |
| `packages/bananadrum-webapp/www/colour-scheme/index.html` | Title → "Caju Drum Colour Scheme", favicon → `../images/caju.svg` |
| `package.json` (root) | `name` `banana-drum` → `cajudrum`; `license` `ISC` → `MIT` (matches the LICENSE file) |
| `README.md`, `AGENTS.md`, `SPEC.md` | New Cajudrum docs (this file included) |
| `.github/workflows/ci.yml`, `pages.yml` | New: CI + GitHub Pages deploy (see below) |
| `.github/ISSUE_TEMPLATE/feature.yml`, `correcao.yml` | New issue templates (PT-BR) |

## What was intentionally NOT changed

- Internal workspace/package names (`bananadrum-*`) — renaming breaks the build.
- Layout, behaviour, sounds, demo song, tests.
- Instrument icons (`www/images/instrument-icons/*`) — they are instruments, not bananas.

## Deploy (GitHub Pages)

- `pages.yml` runs on push to `main`: `npm ci` → downloads the 33 MP3 samples
  from the upstream BananaDrum repo (raw.githubusercontent.com, same MIT
  commit) into `www/sounds/` → `npm run build` → uploads
  `packages/bananadrum-webapp/www/` as the Pages artifact → deploys.
- The samples are not stored in this repo because the push tooling is
  text-only; the workflow fetches them at deploy time instead.
- Expected URL: https://luique16.github.io/cajudrum/

## Known issues (pre-existing upstream, NOT caused by the rebrand)

- `npm run lint` fails with 14 errors in untouched upstream files
  (`bananadrum-core/src/test/lib/set-global-mocks.ts`, `.../mocks/WebAudio.ts`,
  `.../unit/loadAudio.ts`, `bananadrum-player/src/prod/EventEngine.ts`).
- `npm run typecheck` fails in the `bananadrum-webapp` workspace: `--jsx` is
  not set in its tsconfig, and `PackedInstrument` is not exported from
  `bananadrum-core`. Files involved are byte-identical to upstream.
- The rebranded files (`About.tsx`, `track-colour.ts`, `index.ts`,
  `loader.js`) pass ESLint cleanly. CI therefore runs `npm test` + `npm run
  build` only, until these upstream issues are fixed.

## Future backlog (empty — Quito adds corrections as he tests)

- Fix upstream `lint` / `typecheck` failures above.
- (nothing else yet — corrections and adaptations go here as issues)
