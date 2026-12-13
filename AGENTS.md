# Pord

A desktop app for students: upload your notes, and AI turns the concepts in them into models, graphs
and visualizations (concept maps and charts for now) so they're easier to understand.
Tauri 2 (Rust shell) + React 19 + TypeScript + Vite, Tailwind 4 + Radix UI, SQLite.
The structure, style and conventions follow SciosRE (Haron-Benfaida/max-snr). Private repo; we run it
from source, there are no releases.

## Commands

- `npm ci`: install exactly what `package-lock.json` lists
- `npm run go`: pull `main`, build the optimized app if anything changed, open it (daily use)
- `npm run app`: desktop app in dev mode with hot reload (slower than `go`)
- `npm run dev`: the same UI in a browser at http://localhost:1420 (sql.js database, AI through the dev server)
- `npm run typecheck`, `npm run build`: type check; type check + production bundle
- `cd src-tauri && cargo fmt && cargo clippy --all-targets -- -D warnings`: format and lint the Rust side

Before pushing, run what CI runs: `npm run build`, then in `src-tauri/` `cargo fmt --check`
and `cargo clippy --all-targets -- -D warnings`. On Linux the Rust side needs
`libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev`.

There is no test suite yet. Check UI changes by running the app (`npm run dev` + Playwright works;
mock `/__claude/ask`). Desktop-only behaviour must be checked in `npm run app`, because the desktop
web view is WebKit, not Chromium.

## Where things are

- `src/App.tsx`: layout, shortcuts, drag and drop. `src/state/app.tsx`: app data and actions.
- `src/palette.css`: every colour in the app (see Rules).
- `src/lib/`: logic without UI. `db.ts` schema and migrations, `store.ts` reads/writes,
  `ai/` every AI call (the one layer features import), `visuals.ts` the kinds of picture the AI can
  make (their JSON shapes), `visualize.ts` the request that makes them, `files.ts` which files can be added.
- `src/components/`: UI. `Dock.tsx` (bottom glass dock), `Sidebar.tsx` (left sidebar: the notes),
  `Home.tsx` (start page), `NoteView.tsx` (one set of notes and its pictures),
  `visuals/` (one drawing component per kind of picture).
- `src-tauri/src/`: `ai/` runs Claude Code (`claude -p`, one program per request).
- `tools/claude-dev.ts`: the Vite plugin that runs Claude Code for browser dev. `scripts/go.sh`: the `npm run go` launcher.

## Adding a kind of picture

The AI never writes code or markup. It answers with JSON in one of the shapes in `src/lib/visuals.ts`,
which is checked with zod and drawn by a component in `src/components/visuals/`. To add one (a
timeline, a flowchart, a 3D model...): add its schema to `VisualSpec`, describe it in `VISUAL_SHAPES`,
say when to use it in the system prompt in `visualize.ts`, and draw it in `VisualCard.tsx`.

## Pull requests

- Every change goes through a pull request into `main`. Keep each PR to one area of the app.
  Never push to `main` directly or force-push it.
- Name branches after the change in 2 to 4 lowercase words joined by hyphens: `concept-map-zoom`,
  `pdf-notes-import`. No dates, ticket numbers or random suffixes. (Cloud Claude threads that
  are handed a `claude/...` branch keep that name; they can't push anywhere else.)
- Only Lucas merges. When CI is green, say the PR is ready; never merge it yourself.
- Tiny changes (a config value, a typo, a version bump) don't get their own PR: fold them into the
  next real one.
- Once per PR, before opening it, get a Fable review of the whole branch and fix what it finds.
  Agents: start a subagent with model `fable` and tell it to review the branch's changes against
  `main` for bugs. From a plain shell:
  `claude --model fable -p "Review the changes on this branch against main for bugs"`.
  Fix every real finding, re-run the checks, and list any finding you didn't fix, with why, in the PR.
- Fill in `.github/pull_request_template.md`: two or three plain sentences on what changed, then
  screenshots or a screen recording that show it. Changes with nothing to see (CI, internals)
  say "No visible change".

## Rules

- Build only what was asked for. No extra features, settings or UI nobody requested.
- AI runs only through the user's own local, unmodified `claude` program, through
  `src/lib/ai` → `src-tauri/src/ai`. Never read or reuse their sign-in, and never add API keys, hosted
  AI SDKs, analytics or telemetry. AI requests stay out of the user's Claude Code history.
- Untrusted text (the user's notes) goes in the prompt on stdin, never in the system prompt.
- The AI's answers are data, never code: no `eval`, no HTML from the AI, no AI-written scripts.
  Pictures are drawn by our own components from a checked JSON shape.
- The window has a strict CSP (`src-tauri/tauri.conf.json`): no remote scripts, fonts or images, no
  `eval`. If a feature needs a new origin, add it to the CSP on purpose and say so in the PR.
  `src/main.tsx` must import `src/lib/no-eval.ts` before anything else.
- Colours live only in `src/palette.css`. Every UI element takes one of four roles: primary
  (apricot), secondary (honey), tertiary (ink: text, lines, hovers) and quaternary (room: window,
  panels), or one of the few extras listed there (red, shade, and the series colours pictures draw with).
  Components name them (`bg-primary`, `text-tertiary-muted`, `var(--secondary)`), never a colour code,
  `rgba()` or a Tailwind colour such as `bg-black` (those classes are switched off). To recolour
  something, change which role it uses, or change the palette; a new shade goes in the palette.
- UI: dark by default, system font (San Francisco), glass dock layout. Every action has a visible
  control; keyboard shortcuts are accelerators, not the only way in. No typed slash commands.
  User-facing text is plain English, no jargon.
- Database changes are a new entry at the end of `MIGRATIONS` in `src/lib/db.ts`. Never edit or
  reorder an old one: people's libraries have already run it.
- App errors reach the terminal and `pord.log` through `src/boot.ts`; when debugging a user's
  problem, ask for the `[Pord error]` lines.
- Comments explain why, in plain sentences. Match the surrounding code's style.
