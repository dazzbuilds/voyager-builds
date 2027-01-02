#!/bin/bash
# scripts/roomy.sh <command...>: waits until this computer has room for one more game (ROOM MB free, default 4500; at most WAIT seconds, default 240), then runs the command. Exit 75: no room came
t=0; while [ "$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)" -lt "${ROOM:-4500}" ]; do t=$((t+3)); [ $t -gt "${WAIT:-240}" ] && { echo "no room"; exit 75; }; sleep 3; done; exec "$@"
