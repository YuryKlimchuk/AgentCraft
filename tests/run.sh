#!/usr/bin/env bash
# AgentCraft test entry point: runs the repository validator and (when present)
# the setup.sh regression suite. Exits non-zero if either suite fails.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

overall=0

echo "== AgentCraft validator =="
if ! node "$SRC/tests/validate.mjs"; then
  overall=1
fi

if [ -f "$SRC/tests/setup/run.sh" ]; then
  echo
  echo "== AgentCraft setup tests =="
  if ! bash "$SRC/tests/setup/run.sh"; then
    overall=1
  fi
else
  echo
  echo "== AgentCraft setup tests =="
  echo "N/A  - tests/setup/run.sh not present"
fi

exit "$overall"
