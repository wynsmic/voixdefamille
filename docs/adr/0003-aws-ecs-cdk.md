# 0003 — AWS ECS Fargate + RDS, deployed with CDK from GitHub Actions

Date: 2026-11-05 · Status: accepted

Previously: a Lightsail VM updated over SSH (`rm -rf` + clone + PM2), no tests in the pipeline, no
rollback, migrations run at application start.

Decision (eu-west-3): API image in ECR (immutable tags = git sha), ECS Fargate behind an ALB with
deployment circuit breaker + rollback, CloudFront in front for HTTPS/WSS, RDS PostgreSQL 16, web on
S3 + CloudFront, CloudWatch JSON logs, alarms and dashboard. Infra as CDK in `infra/`, deployed only
by GitHub Actions via OIDC. Migrations run as a one-off task with the new image before the code is
replaced (backward-compatible migrations required). Staging deploys automatically and runs the full
e2e suite; production promotes the same image after human approval and runs smoke tests; both roll
back automatically on failure. Claude gets a read-only ops role for monitoring.

Trade-offs: no NAT gateway (tasks in public subnets, locked down by security groups) to keep costs
low; one API task until WebSocket state is shared.
