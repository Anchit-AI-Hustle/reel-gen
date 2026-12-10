#!/usr/bin/env bash
# Compatibility entrypoint: never provision, rotate secrets or deploy.
set -euo pipefail
if [ "$#" -gt 1 ] || { [ "$#" -eq 1 ] && [ "$1" != "--preflight" ]; }; then
  echo "Only read-only --preflight is supported by this entrypoint." >&2
  exit 2
fi
exec bash "$(dirname "${BASH_SOURCE[0]}")/../setup-cloudflare-and-vercel.sh"
