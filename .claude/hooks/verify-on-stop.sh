#!/usr/bin/env bash
# Stop: before Claude ends its turn, make sure the working tree still typechecks
# and unit tests pass for the workspaces it touched. Exit 2 = keep working.
set -uo pipefail
input="$(cat)"
active="$(printf '%s' "$input" | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{process.stdout.write(String(JSON.parse(d).stop_hook_active??false))}catch{process.stdout.write("false")}})')"
[ "$active" = "true" ] && exit 0   # already continuing because of this hook: do not loop
cd "$CLAUDE_PROJECT_DIR" || exit 0

changed="$( (git diff --name-only HEAD; git ls-files --others --exclude-standard) 2>/dev/null | sort -u)"
[ -z "$changed" ] && exit 0

workspaces=()
grep -q '^apps/api/' <<<"$changed" && workspaces+=(apps/api)
grep -q '^apps/web/' <<<"$changed" && workspaces+=(apps/web)
grep -q '^infra/' <<<"$changed" && workspaces+=(infra)
grep -q '^e2e/' <<<"$changed" && workspaces+=(e2e)
[ ${#workspaces[@]} -eq 0 ] && exit 0

log="$(mktemp)"
for ws in "${workspaces[@]}"; do
  if ! npm run --silent typecheck --workspace "$ws" >>"$log" 2>&1; then
    echo "Typecheck failed in $ws — fix before finishing:" >&2; tail -40 "$log" >&2; exit 2
  fi
  if [ "$ws" != e2e ] && ! npm run --silent test --workspace "$ws" >>"$log" 2>&1; then
    echo "Unit tests failed in $ws — fix before finishing:" >&2; tail -60 "$log" >&2; exit 2
  fi
done
exit 0
