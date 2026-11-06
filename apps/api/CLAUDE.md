# apps/api — conventions

NestJS 11 + Prisma 6 on PostgreSQL. Entry: `src/main.ts` → `AppModule.forRoot()` → `configureApp()`
(`src/bootstrap.ts`, shared with integration tests so both run the same pipeline).

## Layout

```
src/
  config/            env schema (zod) — the app refuses to boot on invalid config
  shared/            DomainError types + HTTP filter mapping them to status codes
  prisma/            schema, migrations, PrismaService, seed (Prisma 7, config in prisma.config.ts)
  generated/prisma/  generated client (gitignored) — import types from here, never from @prisma/client
  modules/<name>/
    domain/          entities, policies, ports (interfaces + Symbol tokens). No Nest, no Prisma.
    application/     use cases (@Injectable services). Depend on ports only.
    adapters/http/   controllers + DTOs (class-validator)
    adapters/persistence/  Prisma repositories implementing the ports
    <name>.module.ts wires ports to adapters
  modules/signaling/ socket.io gateway (WebRTC signaling), authenticated at handshake
```

## Adding behavior

Follow the `add-api-endpoint` skill. In short: domain type/port → use case + unit test with an
in-memory fake → Prisma adapter → controller + DTO → integration test in `test/int` (including the
"another user is denied" case) → update `apps/web/src/types` if the wire format changes.

## Errors

Throw `NotFoundError` / `ForbiddenError` / `ConflictError` from `shared/domain/errors` in the
application layer. Do not throw Nest HTTP exceptions there. Use `NotFoundError` for "not a member".

## Tests

- Unit: `*.spec.ts` next to the code (`npm test`). Fakes over mocks; no database.
- Integration: `test/int/*.int-spec.ts` (`npm run test:int` from the root). Real Postgres
  (`memori_test`, recreated from migrations on each run), real HTTP pipeline, tokens from
  `harness.signUp()`. `harness.reset()` truncates tables between tests.
- Never point tests at anything but a local `*_test` database (the setup refuses otherwise).

## Logging

`nestjs-pino`: JSON in deployed envs. Use `new Logger(Context)` from `@nestjs/common`.
Log ids and outcomes, never tokens, bodies, transcripts or phone numbers.

## Prisma 7 notes

- `prisma.config.ts` holds schema/migrations paths, seed and datasource URL; `.env` is loaded there
  for local CLI use only.
- The client uses the `pg` driver adapter (`PrismaService`); connection pooling follows `pg` defaults.
- `prisma migrate dev` no longer runs `prisma generate` nor the seed: run `npx prisma generate`
  (or `npm run build`) and `npm run db:seed` explicitly.

## Config

All variables are declared in `src/config/env.ts` and documented in `.env.example`.
Adding a variable = schema + `.env.example` + `infra/lib/app-stack.ts` (environment or secret).
