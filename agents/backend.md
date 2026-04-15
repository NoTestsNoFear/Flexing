# Backend Guidance

Apply this file for backend work, including route handlers, repositories, database access, validation, migrations, background logic, and backend tests.

## Design

- Keep backend code strongly typed end to end. Validate external input at the boundary and move typed data through the rest of the system.
- Keep route handlers thin. Put validation in the validation layer, persistence in repositories, and business logic in focused server modules.
- Prefer reusable service and repository patterns over route-local data access.
- Preserve clear contracts between request parsing, domain logic, and storage.

## Documentation And Readability

- Backend changes require strong documentation when they affect behavior, architecture, workflows, or data shape.
- Update the relevant docs in `docs/` when changing APIs, repositories, migrations, environment requirements, or operational steps.
- Add concise code comments for non-obvious logic, invariants, edge cases, and data-flow assumptions.
- Favor readable code over clever compression. Future maintainers should be able to follow the path from request to persistence without guesswork.
- Document schema and contract changes where the next engineer will look first.

## Data And API Discipline

- Treat schema, seed, validation, repository, and test changes as a connected unit when data shape changes.
- Prefer additive and backwards-compatible changes unless the task explicitly calls for a breaking change.
- Avoid hidden coupling between frontend assumptions and backend response shapes. Make contracts explicit.
- Keep environment usage centralized through existing env helpers.

## Verification

- Add or update backend tests when route behavior, query logic, persistence mapping, validation, or error handling changes.
- Run tests before committing or pushing: `npm test`
- E2e tests (authenticated smoke flows, run separately): `npm run test:e2e`
- `npm test` always shows 2 e2e file failures (Vitest can't parse Playwright syntax) — expected, ignore them. Any other failure means stop. With `E2E_SIGNIN_EMAIL` and `E2E_SIGNIN_PASSWORD` set, run `npm run test:e2e` and all tests must pass.
- Use the relevant repo skill in `.codex/skills/` before non-trivial database or deployment work.
- If you learn a backend workflow detail not already captured, update the matching docs or skill before finishing.
