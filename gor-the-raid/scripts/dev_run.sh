#!/bin/bash
# scripts/dev_run.sh <port> <command...>: the source as it is now, served by vite while the command runs (on the card, one at a time), at most T seconds (default 200)
cd "$(dirname "$0")/.." || exit 1; P=$1; shift; node node_modules/.bin/vite --host 127.0.0.1 --port "$P" --strictPort > out/s/vite.log 2>&1 & S=$!; trap 'kill $S 2>/dev/null' EXIT; sleep 2.5
( flock 9; timeout "${T:-200}" scripts/gpu.sh "$@" ) 9>out/.card.lock
