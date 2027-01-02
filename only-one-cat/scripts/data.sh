#!/bin/bash
# npm run data: models, textures and sound (30 MB) from the release of this repository into public/. Needs the GitHub CLI (gh), signed in.
set -e; cd "$(dirname "$0")/.."; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
gh release download only-one-cat-v1 --repo dazzbuilds/voyager-builds --pattern only-one-cat-data.zip --dir "$T"; mkdir -p public; unzip -q -o "$T/only-one-cat-data.zip" -d public; echo "$(find public -type f | wc -l) files in public/"
