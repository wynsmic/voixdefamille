#!/usr/bin/env bash
# Usage: current-image-tag.sh <StackName>  — image tag currently served (empty on first deploy).
set -euo pipefail
here="$(dirname "$0")"
td="$("$here/stack-output.sh" "$1" TaskDefinitionArn || true)"
[ -z "$td" ] && exit 0
aws ecs describe-task-definition --task-definition "$td" \
  --query "taskDefinition.containerDefinitions[?name=='api'].image | [0]" --output text | sed 's/.*://'
