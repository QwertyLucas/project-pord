#!/usr/bin/env bash
# Get the newest Pord and open it. Run from anywhere: `npm run go` inside the folder,
# or `bash path/to/project-pord/scripts/go.sh`.
set -euo pipefail
cd "$(dirname "$0")/.."

# The build tools need Node 20.19+ or 22.12+; an older one fails with errors that don't say so.
if ! node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 12) || (a === 20 && b >= 19) ? 0 : 1)'; then
  echo "Pord needs a newer Node.js (this computer has $(node -v))."
  echo "Install the LTS version from https://nodejs.org, then run npm run go again."
  exit 1
fi

echo "› Getting the newest version…"
# npm and cargo sometimes rewrite these lists on their own; that should never block an update.
for f in package-lock.json src-tauri/Cargo.lock tsconfig.tsbuildinfo; do git checkout -- "$f" 2>/dev/null || true; done
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo
  echo "Couldn't update: these files in this folder were changed by hand:"
  git status --short --untracked-files=no
  echo "To throw those changes away and take the newest version, run:  git reset --hard origin/main"
  exit 1
fi
if ! git pull --ff-only --quiet; then
  echo "  Couldn't reach GitHub, so opening the version you already have."
fi
git log -1 --format="  now at: %s (%cr)"

# Install the exact package versions in package-lock.json, only when that list changed since last time.
stamp=node_modules/.pord-lock
if [ ! -f "$stamp" ] || ! cmp -s package-lock.json "$stamp"; then
  echo "› Installing packages…"
  npm ci --no-audit --no-fund --loglevel=error
  cp package-lock.json "$stamp"
fi

# Close a copy that's still open, so you don't keep using the old version without noticing
# (and two copies don't write to the same library at once).
pkill -f "[t]arget/release/pord" 2>/dev/null || true
old=$( (lsof -ti tcp:1420 -sTCP:LISTEN 2>/dev/null || true) | head -1)
if [ -n "$old" ] && ps -o command= -p "$old" | grep -q "[v]ite"; then
  pkill -f "[t]arget/debug/pord" 2>/dev/null || true
  kill "$old" 2>/dev/null || true
fi

# The optimized build, the same as a downloaded app would be (npm run app is the slower
# version for developing, which reloads as the code changes). Rebuilt only when the code changed.
app=src-tauri/target/release/pord
built=src-tauri/target/.pord-built
if [ ! -x "$app" ] || [ "$(cat "$built" 2>/dev/null)" != "$(git rev-parse HEAD)" ]; then
  echo "› Building the new version (the very first time takes several minutes, later ones about a minute)…"
  rm -f "$built"
  npm run tauri -- build --no-bundle --ci
  git rev-parse HEAD > "$built"
fi

echo "› Opening Pord…"
echo "  Keep this window open: if something goes wrong in the app, the error shows up here."
exec "$app"
