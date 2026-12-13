# Pord

Upload your notes, and AI turns the concepts in them into concept maps and charts, so you can see
how the ideas fit together.

This is the baseline: a desktop app (Tauri 2 + React 19 + TypeScript + Vite + Tailwind 4, SQLite)
with a notes library, upload and paste, a "Make pictures" action that asks Claude Code for a
structured description of each picture, and components that draw concept maps and bar and line charts.

## Running it

You need Node.js 22.12+ (or 20.19+), Rust, and [Claude Code](https://claude.com/claude-code)
installed and signed in (run `claude` once in a terminal). The AI runs through your own Claude Code.

```sh
npm ci
npm run go     # build and open the desktop app
npm run dev    # or: the same UI in a browser at http://localhost:1420
```

On Linux the desktop app also needs `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev`.

See [AGENTS.md](AGENTS.md) for how the code is laid out and the rules it follows.
