#!/bin/bash
# scripts/serve.sh <folder> <port> <command...>: serves a finished page while the command runs (on the card, one at a time), at most T seconds (default 110)
cd "$(dirname "$0")/.." || exit 1; D=$1; P=$2; shift 2; node play.mjs --no-open --dir "$D" --port "$P" > /dev/null 2>&1 & S=$!; trap 'kill $S' EXIT; sleep .8
( flock 9; timeout "${T:-110}" scripts/gpu.sh "$@" ) 9>out/.card.lock
