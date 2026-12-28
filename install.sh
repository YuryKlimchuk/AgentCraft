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
      if [ $# -lt 2 ] || [[ "$2" == -* ]]; then
        echo "Error: --ref requires a revision" >&2
        exit 1
      fi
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

if [ -z "$REF" ]; then
  echo "Error: --ref requires a revision" >&2
  exit 1
fi

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Error: $1 is required to $2" >&2
    exit 1
  fi
}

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
trap 'exit 130' INT
trap 'exit 143' TERM

if [ -n "${AGENTCRAFT_SOURCE:-}" ]; then
  if [ -d "$AGENTCRAFT_SOURCE" ]; then
    # Local source: use it in place, never modify it, nothing to clean up.
    SRC="$(CDPATH= cd -P -- "$AGENTCRAFT_SOURCE" && pwd -P)"
  else
    require_command git "clone an AgentCraft Git source (or set AGENTCRAFT_SOURCE to a local directory)"
    export GIT_TERMINAL_PROMPT=0
    TMP="$(mktemp -d)"
    echo "Cloning AgentCraft @ $REF from $AGENTCRAFT_SOURCE ..." >&2
    if ! git clone --depth 1 --branch "$REF" -- "$AGENTCRAFT_SOURCE" "$TMP" >&2; then
      # A raw commit SHA cannot be used as --branch on a shallow clone. Fall
      # back to a full clone + checkout for refs that look like a hex SHA.
      if [[ "$REF" =~ ^[0-9a-fA-F]{7,}$ ]]; then
        rm -rf "$TMP"
        TMP="$(mktemp -d)"
        if ! git clone -- "$AGENTCRAFT_SOURCE" "$TMP" >&2 ||
           ! git -C "$TMP" checkout --detach "$REF" >&2; then
          echo "Error: could not clone or check out AgentCraft @ $REF" >&2
          exit 1
        fi
      else
        echo "Error: could not clone AgentCraft @ $REF" >&2
        exit 1
      fi
    fi
    SRC="$TMP"
  fi
else
  require_command curl "download the AgentCraft archive (or set AGENTCRAFT_SOURCE to a local directory)"
  require_command tar "extract the AgentCraft archive (or set AGENTCRAFT_SOURCE to a local directory)"
  TMP="$(mktemp -d)"
  url="https://github.com/YuryKlimchuk/AgentCraft/archive/${REF}.tar.gz"
  archive="$TMP/agentcraft.tar.gz"
  echo "Downloading AgentCraft @ $REF ..." >&2
  if ! curl -fsSL -o "$archive" -- "$url"; then
    echo "Error: could not download AgentCraft @ $REF" >&2
    exit 1
  fi
  if ! tar -xzf "$archive" -C "$TMP" --strip-components=1; then
    echo "Error: could not extract the AgentCraft archive @ $REF" >&2
    exit 1
  fi
  rm -f "$archive"
  SRC="$TMP"
fi

SETUP="$SRC/setup.sh"
if [ ! -f "$SETUP" ] || [ ! -x "$SETUP" ]; then
  echo "Error: no executable setup.sh in the AgentCraft source ($SRC)" >&2
  exit 1
fi

if [ "$UPDATE" -eq 1 ]; then
  "$SETUP" --update "$TARGET"
else
  "$SETUP" "$TARGET"
fi
