#!/bin/sh
# Structure guard: FEATURES.md exists, no loose media files at the
# repository root, and every local asset reference resolves.
set -e
cd "$(dirname "$0")/.."

if [ ! -f FEATURES.md ]; then
  echo "FAIL: FEATURES.md is missing"
  exit 1
fi

loose=$(find . -maxdepth 1 -type f \( -name '*.png' -o -name '*.jpg' -o \
  -name '*.jpeg' -o -name '*.webp' -o -name '*.gif' -o -name '*.wav' -o \
  -name '*.mp3' \) | sort)
if [ -n "$loose" ]; then
  echo "FAIL: loose media files at repository root:"
  echo "$loose"
  exit 1
fi

python3 tools/check-paths.py
echo "Structure OK: FEATURES.md present, root holds no loose media, references resolve"
