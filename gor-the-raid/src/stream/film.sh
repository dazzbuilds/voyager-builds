#!/bin/bash
# src/stream/film.sh <name> [second second ...]     makes out/phone/<name>.mp4 from the pictures of phone.mjs, and a sheet <name>_sheet.jpg of the named moments
set -e; cd "$(dirname "$0")/../../out/phone"; n=$1; shift; f="${n}_frames"
[ -f "$f/l.txt" ] && ffmpeg -v error -y -f concat -safe 0 -i "$f/l.txt" -vf scale=540:-2,fps=30 -c:v libx264 -preset veryfast -threads 4 -crf 24 -pix_fmt yuv420p -movflags +faststart "$n.mp4" && rm -rf "${f:?}"
[ $# = 0 ] && { echo "$PWD/$n.mp4"; exit; }
t=$(mktemp -d); i=0; for s in "$@"; do ffmpeg -v error -y -ss "$s" -i "$n.mp4" -frames:v 1 -vf "scale=${W:-300}:-2" "$t/$(printf %02d $i).jpg"; i=$((i+1)); done; c=$(( (i + 1) / 2 > 4 ? (i + 1) / 2 : i )); ffmpeg -v error -y -framerate 1 -i "$t/%02d.jpg" -vf "tile=${c}x$(( (i + c - 1) / c ))" -frames:v 1 "${n}_sheet.jpg"; rm -rf "${t:?}"; echo "$PWD/${n}_sheet.jpg"
