#!/usr/bin/env bash
# PostToolUse(Edit|Write|MultiEdit): format the touched file and auto-fix lint.
# Never blocks: reporting is the Stop hook's job.
set -uo pipefail
file="$(node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{process.stdout.write(JSON.parse(d).tool_input?.file_path??"")}catch{}})')"
[ -z "$file" ] || [ ! -f "$file" ] && exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0
case "$file" in
  */node_modules/*|*/dist/*|*/build/*|*/migrations/*) exit 0 ;;
  *.ts|*.tsx|*.js|*.mjs|*.json|*.md|*.yml|*.yaml|*.css)
    npx --no-install prettier --write --log-level=silent "$file" >/dev/null 2>&1 ;;
esac
case "$file" in
  "$CLAUDE_PROJECT_DIR"/apps/api/*.ts) (cd apps/api && npx --no-install eslint --fix "$file" >/dev/null 2>&1) ;;
  "$CLAUDE_PROJECT_DIR"/apps/web/*.ts|"$CLAUDE_PROJECT_DIR"/apps/web/*.tsx) (cd apps/web && npx --no-install eslint --fix "$file" >/dev/null 2>&1) ;;
esac
exit 0
