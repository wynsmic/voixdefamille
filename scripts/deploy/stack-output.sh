#!/usr/bin/env bash
# Usage: stack-output.sh <StackName> <OutputKey>   — prints the value, empty if missing.
set -euo pipefail
aws cloudformation describe-stacks --stack-name "$1" \
  --query "Stacks[0].Outputs[?OutputKey=='$2'].OutputValue | [0]" --output text 2>/dev/null | sed 's/^None$//'
