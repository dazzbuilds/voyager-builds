#!/bin/bash
# scripts/quiet.sh <command…>: for measuring. Waits (at most WAIT=40 s) until nobody else works on the card, runs the command, and says at the end if somebody else was there meanwhile: then the numbers are worth nothing
cd "$(dirname "$0")/.."; others() { nvidia-smi | awk '/Processes/{p=1} p&&/MiB/' | grep -v "$1" ; }
for i in $(seq ${WAIT:-40}); do [ -z "$(others '^$')" ] && break; sleep 1; done; [ -n "$(others '^$')" ] && { echo "CARD BUSY: $(others '^$' | tr -s ' ' | cut -c1-90)"; exit 9; }
"$@" & me=$!; seen=""; while kill -0 $me 2>/dev/null; do x=$(nvidia-smi | awk '/Processes/{p=1} p&&/MiB/' | grep -i godot); [ -n "$x" ] && seen="$seen."; sleep 2; done; wait $me; r=$?; [ -n "$seen" ] && echo "NOT ALONE ON THE CARD ($(( ${#seen} * 2 )) s): numbers are worth nothing"; exit $r
