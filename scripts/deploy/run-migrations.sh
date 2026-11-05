#!/usr/bin/env bash
# Runs `npm run db:migrate` with the NEW image as a one-off Fargate task, using the
# network/secrets of the environment's current task definition. Fails if the task fails.
# Usage: run-migrations.sh <StackName> <image-uri>
set -euo pipefail
stack="$1"; image="$2"
here="$(dirname "$0")"
out() { "$here/stack-output.sh" "$stack" "$1"; }

td_arn="$(out TaskDefinitionArn)"
if [ -z "$td_arn" ]; then
  echo "No task definition yet (first deploy): migrations will run after the stack is created."
  exit 0
fi
cluster="$(out ClusterName)"; subnets="$(out TaskSubnets)"; sg="$(out TaskSecurityGroup)"; log_group="$(out LogGroupName)"

workdir="$(mktemp -d)"
aws ecs describe-task-definition --task-definition "$td_arn" --query taskDefinition > "$workdir/td.json"
node -e '
  const fs = require("fs");
  const [file, image] = process.argv.slice(1);
  const td = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const k of ["taskDefinitionArn","revision","status","requiresAttributes","compatibilities","registeredAt","registeredBy","deregisteredAt"]) delete td[k];
  td.family = td.family + "-migrate";
  const api = td.containerDefinitions.find((c) => c.name === "api");
  api.image = image;
  api.command = ["npm", "run", "db:migrate"];
  delete api.healthCheck;
  td.tags = [{ key: "app", value: "memori" }];
  fs.writeFileSync(file, JSON.stringify(td));
' "$workdir/td.json" "$image"

migrate_td="$(aws ecs register-task-definition --cli-input-json "file://$workdir/td.json" --query taskDefinition.taskDefinitionArn --output text)"
echo "Registered $migrate_td"

task="$(aws ecs run-task --cluster "$cluster" --task-definition "$migrate_td" --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[${subnets}],securityGroups=[${sg}],assignPublicIp=ENABLED}" \
  --tags key=app,value=memori --query 'tasks[0].taskArn' --output text)"
echo "Started migration task $task"
aws ecs wait tasks-stopped --cluster "$cluster" --tasks "$task"

code="$(aws ecs describe-tasks --cluster "$cluster" --tasks "$task" --query 'tasks[0].containers[0].exitCode' --output text)"
task_id="${task##*/}"
aws logs get-log-events --log-group-name "$log_group" --log-stream-name "api/api/$task_id" \
  --query 'events[].message' --output text 2>/dev/null | tr '\t' '\n' | tail -30 || true
if [ "$code" != "0" ]; then
  echo "::error::Migration task exited with code $code"
  exit 1
fi
echo "Migrations applied."
