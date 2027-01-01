#!/bin/bash
# npm run data -- <path to gor-the-raid-data.zip>: unpacks models, textures, motion and sound (about 0.7 GB) into public/. The archive is not public: parts of it may not be passed on as files.
set -e
[ -f "$1" ] || { echo "Usage: npm run data -- <path to gor-the-raid-data.zip>   (the archive is not part of this repository, see README.md)"; exit 1; }
Z=$(realpath "$1"); cd "$(dirname "$0")/.."; mkdir -p public; unzip -q -o "$Z" -d public; echo "$(find public -type f | wc -l) files in public/"
