# 0002 — Hexagonal modules in the API, enforced by lint

Date: 2026-11-05 · Status: accepted

The previous code described itself as hexagonal but controllers used Prisma types and repositories
directly, and `domain/ports` was empty. Authorization was missing on most endpoints.

Decision: each feature is a module with `domain` (pure, ports), `application` (use cases),
`adapters/http` and `adapters/persistence`. ESLint `no-restricted-imports` forbids framework/Prisma
imports in `domain` and adapter imports in `application`. Project access rules live in one pure
`ProjectAccessPolicy`; non-members get 404. Unit tests use in-memory fakes of the ports; integration
tests run the real HTTP pipeline on a real Postgres.
