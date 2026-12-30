# SPEC.md — Caju Drum v1

## Goal

Preserve the original sequencer's functionality, rethemed as Caju Drum and
deployed on GitHub Pages at
https://luique16.github.io/cajudrum/.

## Base

- Upstream: https://github.com/mooseling/BananaDrum (commit `4ebc85525a5bacd3cf5065e1691e0225c480b31c`, cloned 2026-12-10)
- License: MIT, Copyright (c) 2022 James Stevenson — `LICENSE` kept verbatim.
- Stack: TypeScript + React, npm workspaces monorepo
  (`cajudrum-core`, `cajudrum-player`, `cajudrum-ui`, `cajudrum-webapp`).
- Scripts: `npm install`, `npm run dev`, `npm run build`, `npm test`,
  `npm run lint`, `npm run typecheck`.

## What was cloned unchanged

Everything functional: the step sequencer, transport, arrangement, undo/redo,
sharing via URL, the 33 bateria samples, and all tests.

## Default beat

- The initial beat and "Start fresh" use the serialized arrangement in
  `packages/cajudrum-webapp/src/demo-song.ts`: an untitled beat at 110 BPM. Its
  composition matches the shared-link `a2` value. Shared links and recoverable
  sessions retain precedence; this default is used only where the previous demo
  was used.

## What was rethemed (v1 only)

| File | Change |
|---|---|
| `packages/cajudrum-webapp/www/style.css` | `:root` palette: `--yellow #FFDE00` → `#D9382B` (caju red), `--light-yellow #FFE739` → `#F2762E` (orange), `--lighter-yellow #FFEB64` → `#F2A0A0` (pink), `--green #006666` → `#3E7A3A` (leaf), `--dark-green #005151` → `#2F5E2C`, `--darker-green #003737` → `#24471F`, `--light-green #0A7B7B` → `#5A9A52`, `--lighter-green #238B8B` → `#7FB877`, `--lightest-green #62BBBB` → `#A8D3A0`, `--secondary-yellow rgb(255,244,122)` → `rgb(242,160,160)` |
| `packages/cajudrum-ui/src/prod/track-colour.ts` | Track colour groups: `yellow` (hsl 52–67) → caju reds (hsl 8–28); `green` (hsl 162–182) → leaf greens (hsl 100–110) |
| `packages/cajudrum-webapp/www/index.html` | Title/og → Caju Drum, `og:url` → `https://luique16.github.io/cajudrum/`, `og:image` → `images/caju.svg`, favicon → `images/caju.svg`, logo `banana-with-feet.svg` → `images/caju.svg`, heading → "Bem-vindo ao Cajudrum!" |
| `packages/cajudrum-webapp/index.html` (dev) | Same title/logo/favicon/heading changes |
| `packages/cajudrum-webapp/www/images/caju.svg` | **New:** simple cashew logo (red fruit, green leaf, golden nut) — replaced 2026-12-10 by a fruit-only logo, see "Visual refresh" below |

## Visual refresh — buttons + logo (2026-12-10, at Quito's request)

No behaviour, layout or text changed — CSS and logo only.

- `packages/cajudrum-webapp/www/style.css` (Buttons section):
  - `.push-button`: pill shape (`border-radius: 999pt`), soft drop shadow
    instead of the old heavy inset 3D effect, no `text-shadow`, no forced
    `text-transform: lowercase` (labels now render as written, e.g. "Add
    Instrument"), `font-weight: 600`, smooth transitions on
    background/shadow/transform only, hover lifts the button (`translateY(-1px)`
    + stronger shadow), `:active` presses it down (`translateY(1px)` instead of
    the old `top: 2px` shift), `:focus-visible` gets a visible outline,
    `:disabled` is `opacity: .55` + `cursor: not-allowed` (was `filter:
    brightness(0.5)`).
  - `.playback-control` (play/pause) is now caju red (`var(--yellow)`, `#D9382B`).
  - `.gray` now uses `--dark-gray` (`#606060`) instead of `--light-gray`:
    white text on light gray had too little contrast.
  - `.lighter-green` (active solo "S" button) now uses dark-green text
    (`#1E3A1B`): white text on the light leaf green had too little contrast.
  - Small/medium variants keep their sizes; only radius, padding and weight changed.
  - Stale comment on `.edit-title-button` (claimed `.push-button` lower-cases
    contents) removed.
- `packages/cajudrum-webapp/www/images/caju.svg`: redrawn as **the cashew
  fruit (caju) with its nut (castanha)** — a red pear-shaped fruit
  (`#D9382B`, narrow at the top, wide at the bottom, orange `#F2762E`
  highlight) with a kidney-shaped golden nut (`#E8B96A`–`#D9A441` gradient,
  `#B97F2E` outline) hanging below it. No leaf, no stem, no text, no
  background. Same file name/path, so favicon, welcome screen
  (`www/index.html`), dev page and `About.tsx` pick it up unchanged.
  Revision history 2026-12-10, at Quito's request: v1 logo (fruit + leaf +
  nut) → fruit-only (looked like an egg) → nut-only (Quito: it has to be
  both fruit and nut) → fruit + nut, realistic style → **current: modern
  flat, nut on top and fruit below, deliberately upside-down** (Quito:
  he knows it is the wrong way). Flat fills only (`#E9B949` nut,
  `#D9382B` fruit), no gradients, no outlines, one pale highlight per
  shape; the nut is a tilted kidney, the fruit a simple droplet/pear.
  Format fixed after Quito's feedback: the nut is now centred and glued
  to the fruit (no gap, no sharp beak), the fruit is wider/rounder, and
  the whole mark is compact and centred instead of tall, narrow and
  lopsided.
- Font: **Nunito** (Google Fonts, weights 400/600/700/800, loaded via
  `<link>` in `www/index.html` and dev `index.html`, with a system
  sans-serif fallback if the CDN is unreachable). `body` and
  `.push-button` now use `'Nunito', 'Segoe UI', system-ui, sans-serif`;
  buttons are `font-weight: 700`. Nunito is rounded and friendly, matching
  the pill buttons; the old generic `sans-serif` had no personality.
- Preview (local only, not deployed): `preview-redesign/index.html` with
  before/after logo PNGs and live samples of every button variant, using the
  real `style.css`.
| `packages/cajudrum-webapp/www/images/banana-with-feet.svg`, `banana_duck.jpg` | Removed |
| `packages/cajudrum-ui/src/prod/components/About.tsx` | Logo, heading, feedback link → Cajudrum GitHub; links: Cajudrum code + attribution to BananaDrum by James Stevenson (MIT License); Trello board link removed |
| `packages/cajudrum-webapp/www/loader.js` | `script.src '/bundle.js'` → `'bundle.js'` (relative — required for the GitHub Pages `/cajudrum/` subpath); user-facing strings → "Caju Drum"; Facebook contact → Cajudrum GitHub |
| `packages/cajudrum-webapp/src/index.ts` | Document title suffix and default title → `Caju Drum` |
| `packages/cajudrum-webapp/www/colour-scheme/index.html` | Title → "Caju Drum Colour Scheme", favicon → `../images/caju.svg` |
| `package.json` (root) | Root package is named `cajudrum`; `license` is `MIT` (matches the LICENSE file) |
| `README.md`, `AGENTS.md`, `SPEC.md` | New Cajudrum docs (this file included) |
| `.github/workflows/ci.yml`, `pages.yml` | New: CI + GitHub Pages deploy (see below) |
| `.github/ISSUE_TEMPLATE/feature.yml`, `correcao.yml` | New issue templates (PT-BR) |

## Copy / cut / paste selected beats (2026-12-11, at Quito's request)

Select notes as usual (click / drag), then:

- **Ctrl+C / Cmd+C** — copy the selection. **Ctrl+X / Cmd+X** — copy, then
  cut the selection (one undo step). After either shortcut, a plain click
  marks the paste destination without changing the note or clearing the
  clipboard. **Ctrl+V / Cmd+V** — paste the copied block starting at that
  clicked note; without a destination click, it uses the current selection
  anchor. The pasted region ends up selected (polyrhythm sub-notes
  included). Destination-click mode ends after the first paste, so the next
  plain click has its usual note behavior; repeating paste advances past
  the copied block.
- The copied block is normalized to the selection's top-left: offsets are
  independent of drag direction and of which selected note anchored the
  selection. Ctrl/Cmd+Shift+C/X/V and CapsLock letter keys work too.
- The block is copied per track, keeping each note's style (rests included)
  and the offsets between tracks: a block copied from two tracks pastes
  onto two tracks, in the same relative positions. Multi-track drag
  selection includes visible notes whose centers lie within the horizontal
  bounds of the dragged rectangle; notes that only cross a bound with their
  edges are excluded.
- Paste is clipped at the end (and start) of a track: it never extends a
  track and never breaks anything. A polyrhythm cell that does not fit
  entirely at the destination is skipped whole (never created partially).
  Pasting with nothing copied, or with no note selected to paste at,
  does nothing — it never pastes silently at bar 1.
- **Undo:** paste and cut both go through `cajuDrum.edit()`, so Ctrl+Z
  undoes a paste (restoring the note styles *and* polyrhythm structure
  the paste overwrote) and undoes a cut. The shortcuts do nothing while
  typing in inputs (title, tempo, etc.).
- **Keyboard note editing:** with the mouse over a cell, `1`–`9` applies
  that instrument's corresponding note style in the same order as the
  click cycle, and `0` clears the cell. Backspace/Delete also clear the
  hovered cell when there is no selection; with a selection, they retain
  their existing behavior of clearing its styles and deselecting it.
  These edits are undoable with Ctrl+Z, work on polyrhythm sub-notes
  without changing their structure, and are ignored while typing or while
  Ctrl/Cmd/Alt is held. Numbers with no matching style do nothing.
- **Polyrhythms (fixed 2026-12-11, at Quito's request):** copying a
  region that contains a whole polyrhythm copies its structure — span,
  number of sub-notes, and their styles, nested polyrhythms included —
  and pasting recreates it at the destination. Copying only *part* of a
  polyrhythm copies those sub-notes' styles as plain notes, which paste
  as plain notes. Pasting a flat block at a sub-note fills the sub-notes
  from that point, clips at the end of the polyrhythm, and preserves its
  structure; repeated pastes advance within it and stop at its end.
  Pasting a whole polyrhythm (or a mixed block) over a region that
  already has a polyrhythm removes/replaces that polyrhythm (including
  nested ones) instead of writing to its hidden parent notes. Cutting a region
  that contains a whole polyrhythm removes its structure too (the
  region goes back to main-note rests); cutting part of one only erases
  the selected sub-notes. Delete is unchanged: it only erases styles
  and never removes polyrhythm structure.
- **Manual polyrhythm removal:** selecting all visible cells of a
  polyrhythm and adding it again with a cell count equal to its span
  removes the structure instead of creating a 1:1 rhythm. The visible
  cell styles, including rests, are copied in order to the corresponding
  parent notes. This is one undoable edit; Ctrl+Z restores the polyrhythm
  and its cell styles.

Files: `packages/cajudrum-core/src/prod/SelectionClipboard.ts`
(`copySelection`, `applyPaste`, `applyCut`, `getPastedNotes`,
`resolveMainNote`; a copied block is a sequence of cells — note cells
and polyrhythm cells `{span, length, cells[]}` — see `CopiedCell` in
`packages/cajudrum-core/src/prod/types/edit_commands.ts`); edit
commands `pasteSelection` and `cutSelection`, handled in
`packages/cajudrum-core/src/prod/edit.ts` (undo works because
`CajuDrum.edit()` snapshots the whole arrangement after each edit,
polyrhythms included); `SelectionManager.getAnchor()` / `selectNotes()`
in `packages/cajudrum-ui/src/prod/SelectionManager.ts` (selection anchor,
separate paste destination + re-select the pasted region); Ctrl/Cmd+C/X/V cases in
`packages/cajudrum-ui/src/prod/KeyboardHandler.ts` (clipboard lives in
the handler, not in the system clipboard). UI interaction regressions are
in `packages/cajudrum-ui/test/ClipboardInteraction.test.ts`. The per-track
`TrackClipboard` is untouched and still used internally when an
arrangement grows. Tests:
`packages/cajudrum-core/src/test/unit/TrackClipboard.test.ts` (5 tests,
real 10-note track) and
`packages/cajudrum-core/src/test/unit/SelectionClipboard.test.ts`
(single/multi-track paste, offset between tracks, clipping at the end,
cut + paste-back, paste with nothing copied, rests, whole/nested/
partial polyrhythm copy, paste over an existing polyrhythm, cut
removing structure, polyrhythm clipping, multi-track with a polyrhythm
on one track, and undo/redo after paste, paste-over-polyrhythm and
cut). `npm test` and `npm run build` pass, ESLint clean on the changed
files, `tsc` clean for cajudrum-core; the pre-existing typecheck
failures elsewhere are unchanged.

## Meus beats — named saves in the browser (2026-12-14, at Quito's request)

A library of named beats kept in the browser, separate from
session-recovery's single autosaved beat and from share links (both
unchanged). The panel is in PT-BR on purpose — it is Quito's own
feature, in his language; the rest of the UI stays upstream English.

- **Storage:** one versioned localStorage key, `cajudrum.saves.v1`,
  holding `{version: 1, saves: [{id, name, createdAt, updatedAt,
  snapshot, snapshotTrackIds, snapshotPolyrhythmIds}]}`. New snapshots
  store the same versioned composition string used by share links;
  internal track and polyrhythm ids are retained separately. Existing
  saves and imported backups with raw `ArrangementSnapshot` values
  remain readable and are written in the shared format on the next save.
  The currently open save's id is remembered under
  `cajudrum.saves.activeId.v1`. Saves live only in that browser:
  clearing site data deletes them, and the Share button remains the
  way to send a beat to someone. Export/import of a JSON backup
  (`cajudrum-meus-beats.json`) is in the panel footer; exports use the
  shared composition format, while imports also accept older raw
  snapshots. Importing merges and never overwrites existing saves
  (colliding ids get fresh ones).
- **Data layer:** `packages/cajudrum-core/src/prod/BeatSaves.ts`
  (`createBeatSavesStore`, exported from core `index.ts`), with
  injectable storage for tests. Defensive by design: corrupted JSON or
  an unexpected shape reads back as an empty library, individually
  broken saves are skipped, snapshots are validated before writing,
  and a full quota returns a `storage-full` result the UI shows as a
  friendly message — existing saves are never lost to a failed write.
- **Loading is undoable:** new `loadSnapshot` edit command
  (`types/edit_commands.ts`, handled in `edit.ts` via
  `applyArrangementSnapshot`), so loading goes through
  `cajuDrum.edit()` and lands on the undo stack — Ctrl+Z after
  loading brings the previous beat back (notes, tracks, polyrhythms,
  tempo; title is the exception, undo/redo ignore title by design).
  A same-id track with a different instrument is replaced rather than
  reusing the wrong instrument.
  Loading the beat that is already open adds no undo entry. Session
  autosave and the tab title follow via `topics.currentState` as usual.
- **UI:** "Meus beats" button next to Share in the top controls opens
  the `beat_saves` overlay
  (`packages/cajudrum-ui/src/prod/components/BeatSavesPanel.tsx`,
  manager in `packages/cajudrum-ui/src/prod/beat-saves.ts`, styles in
  `www/style.css`). Name field (defaults to the beat title, or
  "Beat N") + "Salvar beat atual"; cards newest-first with a
  tracks × steps mini-preview (coloured dots in the instrument colour
  groups, squeezed/sampled for long beats), name, PT-BR date, and
  BPM/bars/tracks metadata; per-card Carregar / Sobrescrever /
  Renomear (inline) / Duplicar / Excluir, with inline confirmation for
  overwrite and delete (no `window.confirm`/`alert`/`prompt`); search
  by name; empty state; the open save is badged "aberto agora", with a
  "● alterações não salvas" indicator when the open beat has been
  edited since saving/loading (snapshot comparison). Escape and the
  ✕ button close the panel. Inputs stop keydowns reaching the global
  handler (space = play/pause etc.), except Ctrl+S and Escape.
- **Shortcuts:** Ctrl+S / Cmd+S overwrites the open save (with a toast
  confirmation) or opens the panel when none is open; inside the
  panel's name field it saves with the typed name. Ctrl+Shift+S always
  opens the panel ("save as"). `preventDefault()` always, so the
  browser's save-page dialog never appears.
- **Timeline seek:** a step ruler above the tracks shows bar numbers and
  subdivisions, with a playhead that follows playback. Click or drag the
  ruler to set the loop start and seek there; Shift-click or right-click sets
  the exclusive loop end, and dragging sets both markers. The independent
  markers snap to steps, can be dragged or clicked to remove, and are kept in
  the current session only. Touch taps set the start, long presses set the end,
  and drags set both. Playback loops the full arrangement when no markers are
  set, or the half-open marked range otherwise. Stop returns to the effective
  loop start, and seeking outside a marked range returns to its start. Home or
  Escape clears markers and returns to the first step (Home is ignored while
  editing text). Auto-follow tracks the playhead unless the user scrolls or
  scrubs.
- **Keyboard:** `I` / `O` set the loop start / end at the playhead;
  `Shift+I` / `Shift+O` remove the corresponding marker. The Atalhos menu lists
  these and the app's implemented playback, edit, save and selection shortcuts.
- **Save name = beat title, synced both ways (2026-12-14 fix):** the
  open save's name and the beat title on the page are one and the
  same, and saving never silently reverts a rename. Renaming by
  tapping the title and pressing Ctrl+S (or Sobrescrever) renames the
  save to the current title (`resolveOverwriteName` in core; a blank
  title keeps the save's existing name, never renames to blank);
  renaming the open save in the panel retitles the beat on the page.
  Renaming some other save does not touch the current title. The
  stored `snapshot.title` always equals the save name.
- **Renaming by tapping the title (2026-12-14, at Quito's request):**
  the beat title at the top is itself the rename control — tap/click
  it (or tab to it and press Enter/Space) to edit, with a dotted
  underline, a discreet pencil and a soft hover/focus pill as the
  affordance; the old grey "T ✏️" button is gone. The title area is
  always visible: with no title it shows a muted italic "Beat sem
  título" placeholder that invites a tap to name the beat. Editing
  keeps the old behaviour (Enter/blur confirm, Escape discards,
  typing space does not play/pause), with a PT-BR input placeholder
  ("Nome do beat...").
- **Tests:** `packages/cajudrum-core/src/test/unit/BeatSaves.test.ts`
  (21 tests, in-memory storage): save/list ordering, clone isolation,
  overwrite keeps id/createdAt, overwrite with a new name renames the
  save with `snapshot.title` in step, `resolveOverwriteName` (current
  title wins, blank keeps the old name), rename, duplicate naming, delete,
  corrupted JSON, broken entries skipped, quota-full keeps existing
  saves, invalid snapshot rejected, export/import merge, no-storage,
  shared-format save/share round-trip with many repique and caixa
  articulations, old snapshot and backup compatibility, instrument-safe
  same-id load, and load-is-undoable (undo/redo around a load with a
  polyrhythm, no-op load adds no undo entry). `npm test` and `npm run build` pass,
  ESLint clean on the changed files, no new typecheck errors (the 3
  pre-existing webapp ones are unchanged).

## New sounds — surdo de terceira, chocalho, apito (2026-12-14, at Quito's request)

More articulations, chosen by ear from previews before wiring anything in.
Existing instrument/note-style ids are unchanged, so saved beats and old
share links keep working; new note styles only append to the click cycle.

- **High Surdo (surdo de terceira** — primeira is Low, segunda is Mid,
  terceira/de corte is High) gains **rimshot** (note style id `3`,
  `High_Surdo_Rimshot.mp3`, sun-rise-rays symbol like the repinique
  rimshot) and **slap** (id `4`, `High_Surdo_Slap.mp3`, sun-rays symbol
  like the repinique/timbau slap), after accent (`1`) and muted (`2`).
  Both mute `sameTrack`, like the existing High Surdo styles. The sounds
  are layered from real recordings already in the kit (High Surdo skin +
  pitched-down repinique rim click for the rimshot; pitched-down
  repinique slap over the High Surdo's skin resonance, time-stretched so
  the skin keeps singing, for the slap) — recipes in
  `scripts/generate-sounds.mjs`. (They were briefly published on the Mid
  Surdo by mistake and moved the same day; Mid is back to accent/muted
  only.)
- **Chocalho** gains the **half accent** that was already in the kit but
  never wired up (`Chocalho_Half_Accent.mp3`, downloaded from upstream like
  the other 33 samples), note style id `3`, sitting between accent (`1`)
  and ghost (`2`) in click order, with a new `x_medium.svg` symbol between
  `x_big` and `x_small`.
- **Apito** is a new instrument (id `b`, displayOrder 11, `yellow` colour
  group, new flat `apito.svg` instrument icon) with two note styles, one
  blow per note: **short** (id `1`, `Apito_Curto.mp3`, sun-rays symbol)
  and **long** (id `2`, `Apito_Longo.mp3`, sun-rise-rays symbol). It is
  **not** in the demo song — it only appears in "Add Instrument". The
  sounds are single blows sliced from "sambawhistle4.wav" by reinsamba on
  Freesound (https://freesound.org/people/reinsamba/sounds/34603),
  CC BY — the source is a phrase of several blows, so each note style is
  one sliced blow, faded and peak-normalised; attribution in `README.md`.
- The four sounds that are not upstream samples (High Surdo rimshot/slap,
  apito short/long) cannot be committed as MP3s (text-only push) and cannot be added
  to the Pages workflow (no `workflow` permission), so they are embedded
  as base64 in `scripts/generate-sounds.mjs` and written into
  `www/sounds/` by `npm run build` before the webapp build — locally and
  at deploy, after the workflow downloads the upstream samples. The script
  is idempotent and needs no network or ffmpeg.

## Share links point to Caju Drum (2026-12-15, at Quito's request)

- `baseUrl` in `serialisation/constants.ts` is
  `https://luique16.github.io/cajudrum/`, so generated share links open
  the beat on Caju Drum (`.../cajudrum/?t=<title>&a2=<composition>`),
  not on a different domain. Reading URL params is unchanged, so old links
  opened on the Caju Drum domain still load. A unit test in
  `serialisation.test.ts` locks the share-link base to the Caju Drum site.
- The Share overlay identifies links as Caju Drum: the native-share
  title is `<title> - Caju Drum` (or `Caju Drum - Samba Rhythms`) and the
  Facebook-page sentence is gone. MIT attribution in the About overlay
  and `README.md` is untouched.

## What was intentionally NOT changed

- Internal workspace/package names (`cajudrum-*`) — renaming breaks the build.
- Layout, behaviour and sounds.
- Instrument icons (`www/images/instrument-icons/*`) — they are instruments, not bananas.

## Deploy (GitHub Pages)

- `pages.yml` runs on push to `main`: `npm ci` → downloads the 33 MP3 samples
  from the upstream source repository (raw.githubusercontent.com, same MIT
  commit) into `www/sounds/` → `npm run build` (which first runs
  `scripts/generate-sounds.mjs` to write the 4 Cajudrum-only sounds —
  High Surdo rimshot/slap and apito short/long — into `www/sounds/`) → uploads
  `packages/cajudrum-webapp/www/` as the Pages artifact → deploys.
- The samples are not stored in this repo because the push tooling is
  text-only; the workflow fetches the upstream ones at deploy time and the
  build generates the Cajudrum-only ones from base64 in the script.
- Expected URL: https://luique16.github.io/cajudrum/

## Known issues (pre-existing upstream, NOT caused by the rebrand)

- `npm run lint` fails with 14 errors in untouched upstream files
  (`cajudrum-core/src/test/lib/set-global-mocks.ts`, `.../mocks/WebAudio.ts`,
  `.../unit/loadAudio.ts`, `cajudrum-player/src/prod/EventEngine.ts`).
- `npm run typecheck` fails in the `cajudrum-webapp` workspace: `--jsx` is
  not set in its tsconfig, and `PackedInstrument` is not exported from
  `cajudrum-core`. Files involved are byte-identical to upstream.
- The rebranded files (`About.tsx`, `track-colour.ts`, `index.ts`,
  `loader.js`) pass ESLint cleanly. CI therefore runs `npm test` + `npm run
  build` only, until these upstream issues are fixed.

## Future backlog (empty — Quito adds corrections as he tests)

- Fix upstream `lint` / `typecheck` failures above.
- (nothing else yet — corrections and adaptations go here as issues)
