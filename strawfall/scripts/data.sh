#!/bin/bash
# npm run data: models, textures and sound (59 MB) from the release of this repository into public/. Needs the GitHub CLI (gh), signed in.
set -e; cd "$(dirname "$0")/.."; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
gh release download strawfall-v1 --repo dazzbuilds/voyager-builds --pattern strawfall-data.zip --dir "$T"; mkdir -p public; unzip -q -o "$T/strawfall-data.zip" -d public; echo "$(find public -type f | wc -l) files in public/"
