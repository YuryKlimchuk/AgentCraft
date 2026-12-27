#!/usr/bin/env bash
# AgentCraft — bootstrap installer.
# Downloads (or reuses) AgentCraft and runs setup.sh against a target repository,
# then removes its temporary files. This is the only network-touching part of
# AgentCraft; setup.sh itself stays offline.
#
# Usage:
#   install.sh [--update] [--ref <tag|branch|sha>] [target-directory]
#
#   --update      pass through to setup.sh (overwrite unchanged files)
#   --ref <ref>   AgentCraft revision to install (default: master)
#
# Source resolution:
#   - AGENTCRAFT_SOURCE set to a local directory → used in place, unchanged;
#   - AGENTCRAFT_SOURCE set to a git URL → cloned with --depth 1 --branch <ref>;
#   - otherwise the GitHub tarball for <ref> is downloaded and extracted.
set -euo pipefail

usage() {
  echo "Usage: install.sh [--update] [--ref <tag|branch|sha>] [target-directory]" >&2
  echo "  --update      overwrite AgentCraft-installed files only" >&2
  echo "  --ref <ref>   AgentCraft revision to install (default: master)" >&2
  echo "  target-directory  repository to install into (default: current directory)" >&2
}

UPDATE=0
REF="master"
TARGET="."

while [ $# -gt 0 ]; do
  case "$1" in
    --update|-u) UPDATE=1 ;;
    --ref)
      [ $# -ge 2 ] || { echo "Error: --ref requires an argument" >&2; exit 1; }
      REF="$2"
      shift
      ;;
    --ref=*) REF="${1#--ref=}" ;;
    -h|--help) usage; exit 0 ;;
    -*) echo "Error: unknown option: $1" >&2; usage; exit 1 ;;
    *) TARGET="$1" ;;
  esac
  shift
done

TMP=""
SRC=""

# Remove the temporary clone/extraction even on error, as soon as it exists.
cleanup_tmp() {
  if [ -n "$TMP" ]; then
    rm -rf "$TMP"
  fi
  return 0
}
trap cleanup_tmp EXIT

if [ -n "${AGENTCRAFT_SOURCE:-}" ]; then
  if [ -d "$AGENTCRAFT_SOURCE" ]; then
    # Local source: use it in place, never modify it, nothing to clean up.
    SRC="$(cd "$AGENTCRAFT_SOURCE" && pwd)"
  else
    # Assume a git URL.
    TMP="$(mktemp -d)"
    echo "Cloning AgentCraft @ $REF from $AGENTCRAFT_SOURCE ..." >&2
    if ! git clone --depth 1 --branch "$REF" "$AGENTCRAFT_SOURCE" "$TMP" >&2; then
      # A raw commit SHA cannot be used as --branch on a shallow clone. Fall
      # back to a full clone + checkout for refs that look like a hex SHA.
      if echo "$REF" | grep -Eq '^[0-9a-fA-F]{7,}$'; then
        rm -rf "$TMP"
        TMP="$(mktemp -d)"
        git clone "$AGENTCRAFT_SOURCE" "$TMP" >&2
        git -C "$TMP" checkout "$REF" >&2
      else
        exit 1
      fi
    fi
    SRC="$TMP"
  fi
else
  TMP="$(mktemp -d)"
  url="https://github.com/YuryKlimchuk/AgentCraft/archive/${REF}.tar.gz"
  archive="$TMP/agentcraft.tar.gz"
  echo "Downloading AgentCraft @ $REF ..." >&2
  curl -fsSL "$url" -o "$archive"
  tar -xzf "$archive" -C "$TMP" --strip-components=1
  rm -f "$archive"
  SRC="$TMP"
fi

SETUP="$SRC/setup.sh"
if [ ! -f "$SETUP" ]; then
  echo "Error: setup.sh not found in the AgentCraft source ($SRC)" >&2
  exit 1
fi

if [ "$UPDATE" -eq 1 ]; then
  "$SETUP" --update "$TARGET"
else
  "$SETUP" "$TARGET"
fi
