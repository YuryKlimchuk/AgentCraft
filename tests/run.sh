#!/usr/bin/env bash
# AgentCraft test entry point: runs the required validator and setup suites.
# Exits non-zero if either suite fails or is missing.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

overall=0

echo "== AgentCraft validator =="
if ! node "$SRC/tests/validate.mjs"; then
  overall=1
fi

if ! node --test "$SRC/tests/validate.test.mjs"; then
  overall=1
fi

echo
echo "== AgentCraft setup tests =="
if [ ! -f "$SRC/tests/setup/run.sh" ]; then
  echo "FAIL - required suite tests/setup/run.sh is missing"
  overall=1
elif ! bash "$SRC/tests/setup/run.sh"; then
  overall=1
fi

exit "$overall"
