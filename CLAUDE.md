# Mathimatika

Offline PWA for practising primary-school maths (grades 1-6), following the class book unit by unit. Sibling of Glossa (`C:\Code\Glossa`). The spec is `docs/PRD – Παιχνίδι Μαθηματικών Δημοτικού (Α'–ΣΤ').md`; read the relevant section before changing behaviour. Where it is silent, the decisions of the Glossa PRD apply.

## Commands

- `npm run dev` – Vite dev server
- `npm run dev`, then `?try=<generator id>&level=1|2|3` (optional `&seed=N`) – plays one exercise at one stage, writing no answers; `?try=` alone lists them. Dev server only, not in the build (`src/dev/TryScreen.tsx`)
- `npm run dev:lan` – dev server reachable from the tablet on the home Wi-Fi (plain http: no secure-context APIs without a fallback)
- `npm test` – Vitest (`npm run test:watch` for watch mode)
- `npm run validate-content` – checks `src/content/*.json` (runs in CI)
- `npm run typecheck` – `tsc -b`
- `npm run build` – typecheck + production build
- **Since 28-12-2026 the game is open only on GitHub Pages** (`CLOSED` in `scripts/closed.mjs`): any other build, so also Cloudflare's for miaidea.gr, publishes only the under-construction page in `closed/`, without the game or its recordings, until the recorded voices are settled. For a local production build use `OPEN=1 npm run build`. Set `CLOSED` to false to reopen everywhere; the progress on each device is kept.
- `npm run ci` – everything CI runs, in order
- `npm run build && npm run preview` – production build with the service worker (the dev server has no service worker)
- `bash scripts/icons/render.sh` – re-renders the PNG app icons from `public/icon.svg` with headless Edge
- `npm run play-all` – the robot player (Playwright, `e2e/`): every exercise to the end of a round and a whole session, at six phone and tablet sizes, in the local Edge on a dev server at port 5198; fails on page errors, stuck rounds, anything off the screen, child buttons under 44px. Local only, not in CI. `npm run play-report` shows the screenshots (also files in `play-shots/`, git-ignored); `PLAY=full` plays every stage. `?fast` (dev only) makes the audio silent; `src/dev/robot.ts` gives the robot the answer.
- `python scripts/generate-audio/generate.py` – makes the clips that are missing or whose text changed, with the ElevenLabs voice «Eleni» (same voice and settings as Glossa). `--dry-run` lists them and spends nothing. Run it after changing a phrase in `audio.json` or a form in `numberWords.json`.

Node ≥ 22.18 (scripts in `scripts/` run as plain `.ts` via Node type stripping, so use only erasable TS syntax there).

## Rules

- **`C:\Code\Glossa` is read-only here.** Read it as a model and copy what fits; never change a file in it.
- **The ElevenLabs key lives only in `.env` (or the PC's `~/.elevenlabs-key`), never in the app or in git.** The app never calls ElevenLabs.
- **No network calls in app code.** No `fetch`, XHR, WebSocket, external URLs, analytics or cookies. `src/repoRules.test.ts` enforces this. The one link out is the lamp on the start screen back to https://miaidea.gr/ (`src/ui/MiaideaLink.tsx`, same corner in every miaidea game): a plain link the user taps, never a request; its URL is `__MIAIDEA_URL__`, defined in `vite.config.ts` so the test keeps watching `src/`.
- **No new dependency without the user's approval.** The stack is the one of Glossa (Vite, React, TypeScript, Dexie, vite-plugin-pwa, Vitest, `fake-indexeddb` for tests, `@playwright/test` for the robot player). `fast-check` is approved by the PRD for ΜΘ1; add each only in the milestone that needs it.
- **NFC everywhere.** Content files must already be NFC (`validate-content` checks).
- **No Greek text hardcoded outside `src/content/`.** UI strings go in `src/content/ui.el.json` and are read with `t()` from `src/i18n.ts`. Test files are exempt. `src/repoRules.test.ts` enforces this.
- **Never an `<input>` for numbers**, for the child or the parent: use `src/ui/NumPad.tsx`, so the system keyboard never opens.
- **In `math-core` no float, `parseFloat`, `toFixed`, `Intl` or `Math.random`.** Everything goes through `Rational` and `formatNumber`. `math-core` has no React.
- **No string with a number built by template literal;** always `formatNumber`.
- **Every new generator comes with** property tests, an independent check of the answer, detectors and their simulators.
- **Problem text only from template + lexicon.** A change to a golden file needs the parent's approval.
- **Every manipulative implements `Manipulative`,** with tap instead of drag and targets ≥ 96px (on a tablet; see «Any screen» below).
- **Nothing visible about time or speed, anywhere.** No timers, streaks, leaderboards; never the word «λάθος» in audio, no red X, no shaking.
- Instructions and praise always ship as clips in one voice (Eleni). Device TTS is only a fallback for numbers and joined phrases, only with a local `el-GR` voice.
- In grades 1-2 every problem is read aloud automatically and «listen» does **not** count as help: the opposite of Glossa (PRD §7).

## Deliberate differences from the PRD text

- **The class has a different grade 1 book from the one in PRD §3.** The real one is «Μαθηματικά της Φύσης και της Ζωής» (Λεμονίδης κ.ά., 64 chapters, 9 units), in `docs/`; the PRD's table, its «κεφ. 1-19» MVP boundary and its grade 1 skill list describe the newer Διόφαντος book. Where they differ the book in `docs/` wins (the parent confirmed it). It has no fractions, charts or probability, and it has money, ordinals, time and weight.

- Clips live in `src/audio/files/<kind>/<key>.mp3`, not `public/audio/` (PRD §9): Vite hashes them, they are precached, and `src/audio/bundled.test.ts` fails on a missing one. Decided with the user at ΜΘ0.
- `src/` also has `app/` (context, theme, updates), `storage/` (Dexie) and `ui/`, which the PRD's folder list omits.

## Any screen, phone to tablet

- The app is meant for other families too, on devices we do not know. The child's screens are laid out once, for a tablet, and must fit 1024×768 and 768×1024; any other screen shows the same layout scaled with CSS `zoom` (`src/app/fit.ts`): down on a phone, up on a larger tablet (at most 1.5×), only when the screen changes, never mid-round. Class `fit` on a question round, `fit-light` on the simple screens (home, break, end, Workshop), which keep bigger buttons on a phone. Start and the parent's screens are documents and are not scaled.
- On a phone the 96px targets become about 45-50px. Check a layout change with the try page at a tablet size, then with the robot player.

## PWA

- vite-plugin-pwa, `registerType: 'prompt'`: a new version waits and is applied only on the start screen, on arriving home, or from the parent screen (`src/app/appUpdate.ts`), never mid-round. The installed app looks for one each time it comes back from the background.
- Everything is precached, including bundled clips; `base: './'` so the build works at a domain root or a subpath.
- `navigator.storage.persist()` runs at startup when installed.
- The parent screen says whether the app can already play offline (`src/app/offline.ts`: a worker that has finished installing holds a complete copy). The robot checks it on the production build (port 5199, `play-dist/`) with the connection cut (`e2e/offline.spec.ts`).
- Hosted at https://mathimatika.miaidea.gr/ on Cloudflare Workers static assets (`wrangler.jsonc`, build command `npm run build`, headers incl. `noindex` in `public/_headers`); every push to `main` deploys. Moving from https://tzoidis.github.io/mathimatika/: until the child's progress has been carried over (parent screen, export there, import here), GitHub Pages keeps deploying too; then the Pages job goes and the repo becomes private.
- **Same origin as Glossa on GitHub Pages** (`tzoidis.github.io`): IndexedDB names (`mathimatika`, `mathimatika-backups`) and any future storage key must never collide with Glossa's. The manifest has its own `id` (`/mathimatika/`); keep it while Pages still serves the app. On its own subdomain the origin is no longer shared.
- The tab icon (`public/favicon.svg`) is the miaidea.gr lamp; the installed app keeps its own icons.
- Manual tablet checks: `docs/tablet-checklist.md`.
- **Oldest browsers:** Safari 15.4 (iOS 15.4, so an iPad Air 2 or mini 4 still works), Chrome/Edge 105, Firefox 126. `build.target` in `vite.config.ts` lowers syntax to these; a newer API needs a guard, a newer CSS feature a fallback line before it. `src/app/browserCheck.ts` is inlined into `index.html` as a classic script: on anything older (or if the app fails before drawing) the parent reads a message instead of an empty screen. Taps never do coordinate maths (old Chrome measures differently under CSS `zoom`): the number line gives each number its own band.

## Conventions

- The pure session flow is `src/engine/session.ts`: 3 fixed rounds (warm-up, workshop, mix) × 5 questions, no station choice in grades 1-2.
- `src/exercises/registry.ts` decides what a round plays: `question` when the chapter set by the parent makes generators available, otherwise `placeholder`, which writes no answers or stars (`countsForProgress: false`). A skill names its generators in `skills.<grade>.json`; `src/math-core/generators/` holds them. Until the adaptive engine (ΜΘ6), `planRound` treats the latest chapter with exercises as the current unit.
- `AnswerLog` has the same shape as Glossa's (PRD §9). Exercises leave `childId` empty; the session fills it.
- Theme is data per age band: `src/app/theme.ts` sets `<html data-band>`, and the tokens are in `src/index.css`. Only `early` exists so far.
- Number words: every form is written out in `src/content/numberWords.json` (Greek stays out of code); `numberToGreekWords` only assembles them. `numberRequest(n, gender, case)` picks the clip; 0-100 have clips, anything else falls back to the local voice. A clip may be made from a spelling chosen by ear (`audio.json` `numberSpeech`, e.g. «Ένα.» for 1, which «ένα» cut short); `scripts/generate-audio/trial.py` makes takes into the git-ignored `audio-trials/` to choose from.
- `AudioService.ts` is deliberately identical to Glossa's so a fix can be carried over. Parent recordings are not used: `getRecording` always returns nothing.
- Skills live in `src/content/skills.<grade>.json`, stable across books; `book-map.<grade>.json` says which chapter teaches each one, so a new book is a new map. `src/engine/curriculum.ts` validates them (shared with `validate-content`) and computes what is available. The PRD's `Skill.unitId` is left out on purpose: the map alone places a skill.
- Grade 1 map: the 64 chapters of the book in `docs/` (git-ignored, the repo is public). Review and assessment chapters have `review: true` and no skills. The numerals follow that book: επτά, οκτώ, εννέα.
- A manipulative shows its `demo` states once, the first time it appears; `settings.seenDemos` remembers which.
- Ordinals are read off a picture and typed: ten floors at 96px would not fit a tablet.
- The mix round is the musical chain every other session (`isFluencySession`) once enough facts are open; `src/math-core/facts.ts` says which. The notes are made by the device (`src/audio/melody.ts`), not clips. The garden is derived from the answers of `fluency`, never from latency.
- Stars are spent in the Workshop (`workshop.json`, `buyItem`): 3 stars pick one of the next two items. The drawings are ours, in `src/screens/workshop/art.tsx`. Its goal is the hedgehog's festival: a path of rooms at the top, a celebration when one fills (`filledBy`), garlands once all are full. Each item answers a tap (`react` in `workshop.json`, `src/screens/workshop/react.ts`: a CSS movement and device notes, no clips). Time there counts toward the daily limit (`usePlayTime`).
- Progress per skill (`src/engine/adaptive.ts`) is derived from the answers, never stored: stage, review queue, the four states, the usual mistake (from `AnswerLog.code`, an addition to Glossa's shape). Clearing the answers (`resetProgress`) resets it all. `planRound` uses it; `settings.focusSkill` is the parent's «practise this» for one workshop round.
- A new or chosen skill takes four questions of the workshop round; the fifth stays number sense, as PRD §7 asks of every grade 1 round.
- Word problems: `word-problems.json` (templates) + `lexicon.json` → `node scripts/word-problems.ts` writes `word-problems.golden.json` and `docs/word-problems.md`. The app plays exactly the golden problems, each recorded whole (`problem/<id>`). `validate-content` fails if the golden file is out of date or its `approvedHash` is not the parent's approval of exactly these problems: `--approve` only after the parent has read them. All objects are neuter, so numerals never need agreement.
- The reading rule is Glossa's, copied into `src/engine/reading/` with `greek.json`; `letters.json` carries its sight words and flags. Text is shown only if every word passes; otherwise picture and sound.
- Migrations are append-only; `openDb` snapshots before upgrading. Tables for the review queue (ΜΘ6) and the world (ΜΘ5) are added in those milestones.
- `src/content/audio-catalog.json` records what each clip was made from; `validate-content` fails if a phrase changed without its clip.

## Layout

```
src/
  content/       ui.el.json, audio.json, audio-catalog.json; later curriculum, book-map, lexicon, templates
  engine/        session, rng, shared types; later adaptive and review
  audio/         AudioService (+ mock), clip list, bundled files
  math-core/     Rational, formatNumber/parseNumber, numberToGreekWords; later generators, detectors. No React
  manipulatives/ (ΜΘ4) ten frame, number line, cubes, balance
  exercises/     one folder per mechanism
  screens/       Start, Home, Session, Parent
  storage/       Dexie db, migrations, backup
  app/ ui/       context, theme, updates; shared components
scripts/         validate-content.ts, generate-audio/, icons/
```

## Milestones (PRD §10)

ΜΘ0 skeleton, CI, audio, empty 3 × 5 session · ΜΘ1 `math-core`, number clips · ΜΘ2 skill graph, book map, `validate-content` · ΜΘ3 keypad, `check`, 3 generators · ΜΘ4 manipulatives, remaining MVP generators · ΜΘ5 fluency, Workshop · ΜΘ6 adaptive, review queue, skill map · ΜΘ7 word problems · ΜΘ8+ one per grade.
