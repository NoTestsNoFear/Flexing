# Workflow

## Env vars used in this repo

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_DB_URL`

Read them through `src/lib/server/env.ts`. Do not parse `process.env` ad hoc in new server code unless there is a strong reason.

## Commands

Install deps:

```bash
npm install
```

Apply migrations only:

```bash
npm run db:migrate
```

Reseed existing schema:

```bash
npm run db:seed
```

Rebuild schema state and seed:

```bash
npm run db:bootstrap
```

Backend verification:

```bash
npm run lint
npm test
npm run test:coverage
npm run build
```

## Data-layer pattern

For new backend features:

1. Add validation schema in `src/lib/validation/`.
2. Add SQL read/write logic in the relevant file under `src/lib/server/repositories/`.
3. Keep route handlers in `src/app/api/` focused on:
   - parsing request
   - validation
   - calling repository functions
   - mapping domain errors to HTTP status codes

## Testing pattern

- Route behavior tests: `tests/api-*.test.ts`
- Pure validation tests: `tests/*validation*.test.ts`
- Live repository checks against the configured Supabase DB: `tests/repositories.live.test.ts`

If you add a new repository or route, add at least one backend test for it.

## Reset behavior

`npm run db:bootstrap` is the safest way to leave the configured database in a clean seeded state after smoke tests that create rows.
