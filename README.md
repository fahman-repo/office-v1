# office-v1

Modern SaaS admin dashboard monorepo.

## Stack
- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui
- **Backend:** Next.js route handlers, Drizzle ORM, SQLite (better-sqlite3)
- **Monorepo:** pnpm workspaces

## Structure
```
apps/web/          Next.js application (UI + API)
packages/db/       Drizzle ORM schema, migrations, seed
```

## Quick start
```bash
pnpm install
pnpm db:push        # apply schema to packages/db/office.db
pnpm db:seed        # populate with demo data
pnpm dev            # start web app on http://localhost:3000
```

Then sign in at <http://localhost:3000/login>:

- **Email:** `admin@office.dev` (or `user1@office.dev` … `user10@office.dev`)
- **Password:** `office123` (forced reset on first login)

## Useful scripts
- `pnpm db:studio` — Drizzle Studio (DB GUI at https://local.drizzle.studio)
- `pnpm db:generate` — generate a new SQL migration from the schema
- `pnpm db:migrate` — apply pending migrations
- `pnpm --filter @office/db backfill:passwords` — set a default dev password on
  any user that doesn't have one yet (idempotent)
- `pnpm build` — production build
- `pnpm typecheck` — run TypeScript checks across all packages
- `pnpm lint` — ESLint

## Database
The SQLite file lives at `packages/db/office.db`. Schema lives in
`packages/db/src/schema/`. Add a new table by creating a file in `schema/`,
re-exporting it from `schema/index.ts`, then running `pnpm db:push`.
