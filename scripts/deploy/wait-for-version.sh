#!/usr/bin/env bash
# Usage: wait-for-version.sh <api-url> <expected-version> [timeout-seconds]
set -euo pipefail
url="$1"; expected="$2"; timeout="${3:-900}"; start=$(date +%s)
while true; do
  body="$(curl -sf "$url/hb/ready" || true)"
  if [[ "$body" == *"\"version\":\"$expected\""* ]]; then echo "Ready: $body"; exit 0; fi
  if (( $(date +%s) - start > timeout )); then echo "::error::Timed out waiting for $expected (last: $body)"; exit 1; fi
  sleep 10
done
