---
name: add-api-endpoint
description: Recipe for adding or changing an API use case through the hexagonal layers of apps/api (domain port → application service → Prisma adapter → controller/DTO → tests). Use for any new endpoint, socket event or business rule in the API.
---

# Add an API use case

Example: "list chapters of a project".

1. **Domain** (`modules/<m>/domain`): add/extend the view type and the port method
   (`ChapterRepository.listByProject(projectId)`), plus any pure rule (e.g. in a `*Policy`).
   No Nest, no Prisma imports — ESLint enforces it.
2. **Application** (`modules/<m>/application`): add the use case to the service. Authorization first:
   `await this.projects.assertCanView(userId, projectId)` (or the edit/delete variant through
   `ProjectAccessPolicy`). Throw `NotFoundError`/`ForbiddenError`/`ConflictError`.
3. **Unit test** next to the service with an in-memory fake of the port: happy path, non-member → NotFound,
   insufficient role → Forbidden, edge cases.
4. **Persistence adapter** (`adapters/persistence/prisma-*.repository.ts`): implement the port with a
   `satisfies Prisma.XInclude` include and a `toView` mapper. Select only needed fields.
5. **HTTP adapter**: DTO with class-validator decorators (every field validated; unknown fields are
   stripped globally), controller method guarded by `JwtAuthGuard`, resolve the user with
   `identity.requireUser(principal)`, `ParseUUIDPipe` on ids.
6. **Module wiring**: provider `{ provide: X_REPOSITORY, useClass: PrismaX }`.
7. **Integration test** in `apps/api/test/int`: success, validation 400, unauthenticated 401,
   **other user 404**, and the response shape the web app expects.
8. **Web**: update `apps/web/src/types` and the thunk/slice if the client uses it.
9. `npm run verify && npm run test:int`.
