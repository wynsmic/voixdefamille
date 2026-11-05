# 0001 — Monorepo for API, web, infra and e2e

Date: 2026-11-05 · Status: accepted

The API (`memories-api`) and the web app (`memories-ui`) lived in two repositories. End-to-end work
(API contract + UI + tests + infra) was split across them, which makes autonomous development by an
agent fragile (cross-repo version skew, two CI setups, no single place for rules).

Decision: one npm-workspaces monorepo (`apps/api`, `apps/web`, `e2e`, `infra`), history of both
repositories preserved with `git subtree add`. One `CLAUDE.md`, one CI, e2e tests that run the
whole stack. Old repositories are archived after the switch.
