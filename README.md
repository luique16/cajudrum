# Caju Drum 🥁

Online music maker for samba bands — a step sequencer for composing and sharing samba grooves in the browser.

**Live:** https://luique16.github.io/cajudrum/

## What is this?

Caju Drum is a **rethemed clone of Banana Drum**: the same sequencer, same sounds, same behaviour — with a cashew theme (caju colours and logo) instead of the banana theme.

> **Attribution — please keep:** Based on **BananaDrum by James Stevenson (MIT License)** — https://github.com/mooseling/BananaDrum — rethemed as Cajudrum. The original code is © 2022 James Stevenson, MIT License (see [LICENSE](LICENSE)). This project does not claim the original code as its own; only the caju retheme and the changes listed in [SPEC.md](SPEC.md) are new here.

## Quick start

```bash
npm install
npm run dev      # dev server (Vite)
npm run build    # production build into packages/bananadrum-webapp/www/
npm run preview  # serve the production build
npm test         # run the Vitest suite (bananadrum-core)
npm run lint     # ESLint
npm run typecheck
```

## How it works

- Monorepo with npm workspaces: `packages/bananadrum-core` (sequencer model), `packages/bananadrum-player` (Web Audio playback), `packages/bananadrum-ui` (React UI), `packages/bananadrum-webapp` (the site itself, served from `www/`).
- Sounds are MP3 samples of bateria instruments (surdo, caixa, tamborim, agogô, repique, timbau, chocalho, apito) in `packages/bananadrum-webapp/www/sounds/`. The 33 original samples are MIT-licensed as part of the original BananaDrum repo; the GitHub Pages workflow downloads them from the upstream repo at deploy time (see `.github/workflows/pages.yml`) because the push tooling for this repo is text-only. Four sounds added for Cajudrum (High Surdo — surdo de terceira — rimshot and slap, layered from the kit's own recordings, and the short/long apito blows) are generated at build time by `scripts/generate-sounds.mjs`, which documents their provenance.
- **Apito sound attribution:** ["sambawhistle4.wav"](https://freesound.org/people/reinsamba/sounds/34603) by **reinsamba** on Freesound, licensed under [Creative Commons Attribution (CC BY)](https://creativecommons.org/licenses/by/4.0/), sliced into single short/long blows (one blow per note), faded and peak-normalised for Cajudrum.
- No backend, no accounts. Beats are shared as a URL.

## Vibecoding this project

Quito's flow: he sends an idea on WhatsApp → Muse builds it → a preview link is sent back → he tests and approves (or asks for changes) on WhatsApp.

- To request a feature or a fix, open an issue with the **Feature** or **Correção** template (`.github/ISSUE_TEMPLATE/`), or just message Muse on WhatsApp describing it.
- Agents: read [AGENTS.md](AGENTS.md) before changing code.
- Roadmap and what was changed vs. the original: see [SPEC.md](SPEC.md).

## License

MIT License — Copyright (c) 2022 James Stevenson (original BananaDrum). See [LICENSE](LICENSE).
