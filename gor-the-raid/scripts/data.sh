#!/bin/bash
# npm run data: models, textures, motion and sound (about 0.7 GB) from the release of this repository into public/. Needs the GitHub CLI (gh), signed in with access to the repository.
set -e; cd "$(dirname "$0")/.."; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
gh release download gor-the-raid-v1 --repo dazzbuilds/voyager-builds --pattern gor-the-raid-data.zip --dir "$T"; mkdir -p public; unzip -q -o "$T/gor-the-raid-data.zip" -d public; echo "$(find public -type f | wc -l) files in public/"
