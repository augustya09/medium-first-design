#!/bin/bash
# Builds dist/medium-first-design.zip for claude.ai.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 -m unittest tests.test_skill
mkdir -p dist
rm -f dist/medium-first-design.zip
cd skill
zip -rqX ../dist/medium-first-design.zip medium-first-design -x '*/__pycache__/*' '*.pyc' '*/.DS_Store'
cd ..
unzip -l dist/medium-first-design.zip
