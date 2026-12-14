# AGENTS.md — rules for AI agents working on Cajudrum

## What this repo is

Caju Drum is a rethemed clone of BananaDrum (MIT, © 2022 James Stevenson).
Keep the original `LICENSE` file verbatim and the attribution in `README.md`.
Never remove the original author's copyright or claim the original code as ours.

## Hard rules

1. **Never break the build or the tests.** Before opening a PR or pushing,
   run `npm test` and `npm run build`. Both must pass.
   (`npm run lint` and `npm run typecheck` currently fail on pristine upstream
   files — a pre-existing BananaDrum issue, not caused by the rebrand. Do not
   "fix" CI by hiding them; fix the upstream files themselves in a later issue.)
2. **No new features in the v1 retheme unless asked.** The v1 scope is: exact
   BananaDrum clone + caju retheme only. Corrections and new features go through
   issues / WhatsApp requests from Quito, one at a time.
3. **Keep the workspace names** (`bananadrum-core`, `bananadrum-player`,
   `bananadrum-ui`, `bananadrum-webapp`). Renaming them breaks the build.
   The rebrand is only in visible strings, colours, logo and docs.
4. **Keep `packages/bananadrum-webapp/www/` deployable from a subpath.**
   The site lives at `https://luique16.github.io/cajudrum/` (a subpath, not a
   domain root), so never use root-absolute asset paths like `/bundle.js`.
   Use relative paths (`bundle.js`, `images/caju.svg`, `sounds/*.mp3`).
5. **Sounds are binary and are NOT in this repo.** The push tooling is
   text-only. The Pages workflow (`.github/workflows/pages.yml`) downloads the
   33 MP3s from the upstream BananaDrum repo at deploy time. Do not try to
   commit MP3s through the snapshot push — it rejects non-UTF-8 content.
   Locally, the samples live in `packages/bananadrum-webapp/www/sounds/`
   (copied from the upstream clone) so `npm run dev` / `npm run build` work.
   Exception: the 4 Cajudrum-only sounds (High Surdo rimshot/slap — surdo
   de terceira is High, segunda is Mid, primeira is Low — and the
   short/long apito blows) are
   embedded as base64 in `scripts/generate-sounds.mjs` and written into
   `www/sounds/` by `npm run build`; keep their provenance/attribution
   comments in that script (the apito is CC BY, credit in `README.md`).
6. **Vite build writes into `www/`** (`emptyOutDir: false`). Never delete
   `www/index.html`, `www/loader.js` or `www/style.css` — they are the site.

## Workflow

- Small, focused changes, one issue per change.
- Every change: run the checks in rule 1, update `SPEC.md` if behaviour changed.
- CI (`.github/workflows/ci.yml`) runs lint, typecheck, tests and build on
  every push / PR to `main`. Keep it green.
- Deploy is automatic via `.github/workflows/pages.yml` on push to `main`.

## Conventions

- Language of the code/comments: keep the original English.
- Language of issues/docs for Quito: Brazilian Portuguese.
- Colours: caju palette — primary `#D9382B`, secondary `#F2762E`,
  detail `#F2A0A0`, leaf accent `#3E7A3A` (see `www/style.css`).
