#!/usr/bin/env bash
# Post-deploy smoke check of the production site (read-only GETs).
# Usage: scripts/deploy-smoke.sh <base-url> "<path>|<text the page must show>" ...
set -euo pipefail

BASE="${1:?usage: deploy-smoke.sh <base-url> \"<path>|<text>\" ...}"
BASE="${BASE%/}"
shift
[ "$#" -gt 0 ] || { echo "no page to check"; exit 2; }
fail=0
body="$(mktemp)"
trap 'rm -f "$body"' EXIT

for item in "$@"; do
  path="${item%%|*}"
  marker="${item#*|}"
  code="$(curl -sS -L --max-time 30 -H 'cache-control: no-cache' -o "$body" -w '%{http_code}' "$BASE$path" || echo "000")"
  if [ "$code" = 200 ] && grep -qF -- "$marker" "$body"; then
    echo "ok   $code $path shows \"$marker\""
  else
    echo "::error::FAIL $code $path (must answer 200 and show \"$marker\")"
    fail=1
  fi
done
exit "$fail"
