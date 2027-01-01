#!/bin/bash
# src/living/mornings.sh [how many mornings, 200] [side by side, 2]     all together at most 2 GB
cd "$(dirname "$0")/../.."; N=${1:-200}; P=${2:-2}; mkdir -p out/m; rm -f out/m/part_*.json; S=$(((N+P-1)/P))
node src/living/load.mjs || exit 1
systemd-run --user --scope -q -p MemoryMax=2000M -- nice -n 10 bash -c "for ((i=0;i<$P;i++)); do c=\$(( (i+1)*$S>$N ? $N-i*$S : $S )); [ \$c -gt 0 ] && node --max-old-space-size=220 src/living/mornings.mjs \$((i*$S)) \$c out/m/part_\$i.json & done; wait"
node src/living/report.mjs out/m/part_*.json | tee out/m/report.txt
