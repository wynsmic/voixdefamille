# apps/web — conventions

React 18 + Vite + MUI 5 + Redux Toolkit. Migrated from Create React App in Nov 2026.

- Env vars are `VITE_*`, typed in `src/vite-env.d.ts`, documented in `.env.example`.
- Auth: magic link (ADR 0005). `src/config/session.ts` (tokens, refresh), `src/config/auth.tsx`
  (context), pages in `components/pages/auth`. Test-token mode (`src/config/test-token.ts`) for local/CI
  (`VITE_AUTH_MODE=mock` + `VITE_MOCK_TOKEN`) and staging e2e (`VITE_ALLOW_TEST_TOKEN=true`,
  token injected in `localStorage['memori:test-token']`). Never enable either for production builds.
- API calls go through `axiosAuth` (`src/config/axios.ts`). Never log tokens (`no-console` is enforced).
- API wire types: `src/types/*`. Keep them in sync with `apps/api/src/modules/*/domain`.
- Tests: Vitest + Testing Library (`*.test.ts(x)` next to the code). User journeys belong in `/e2e`.
- Prefer stable, accessible selectors (roles, labels) so Playwright tests stay robust.

Legacy debt (see `docs/backlog.md`): `strict: false`, `any` in thunks, mixed French/English UI copy.
