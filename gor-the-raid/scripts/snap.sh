#!/bin/bash
# scripts/snap.sh <port> <command...>: copies the source as it is now into ../run/<port> and runs scripts/dev_run.sh there (same lock for the card), so that the source here can be worked on while the run waits. Pictures and logs lie in out/ here as usual
(exec 3<>/dev/tcp/127.0.0.1/"$1") 2>/dev/null && { echo "port $1 is in use by another run: take another one"; exit 3; }
G="$(cd "$(dirname "$0")/.." && pwd)"; R="$G/../run/$1"; mkdir -p "$R"; for f in public node_modules out; do [ -e "$R/$f" ] || ln -s "$(readlink -f "$G/$f")" "$R/$f"; done
rsync -a --delete "$G/src" "$G/scripts" "$R/"; cp "$G"/index.html "$G"/package.json "$G"/tsconfig.json "$G"/vite.config.js "$R/"; for f in play.mjs; do [ -e "$G/$f" ] && cp "$G/$f" "$R/"; done; cd "$R" && exec scripts/dev_run.sh "$@"
