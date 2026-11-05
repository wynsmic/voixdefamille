#!/usr/bin/env bash
# PreToolUse(Edit|Write|MultiEdit): refuse edits that must never happen.
# Exit 2 = block the tool call; stderr is shown to Claude.
set -uo pipefail
file="$(node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{process.stdout.write(JSON.parse(d).tool_input?.file_path??"")}catch{}})')"
[ -z "$file" ] && exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0
rel="${file#"$CLAUDE_PROJECT_DIR"/}"

case "$rel" in
  *.env|*.env.local|*.env.production|*.pem|*.key|*.rsa|apps/api/config/*)
    echo "Blocked: $rel holds secrets or local credentials and must not be edited by Claude." >&2
    exit 2 ;;
  apps/api/src/prisma/migrations/*/migration.sql)
    # Applied migrations (present on origin/main) are immutable.
    if git cat-file -e "origin/main:$rel" 2>/dev/null || git cat-file -e "main:$rel" 2>/dev/null; then
      echo "Blocked: $rel is already on main. Create a new migration instead (see the db-migration skill)." >&2
      exit 2
    fi ;;
  .github/workflows/deploy-prod.yml)
    echo "Note: production deploy workflow changes require explicit human review in the PR." >&2 ;;
esac
exit 0
