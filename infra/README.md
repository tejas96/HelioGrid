# HelioGrid infrastructure — state & one-command provisioning

The api and worker run against local Docker Postgres; deploys come later.

## Temporal

The local orchestration stack, its decisions and its runbooks: `infra/temporal/README.md`.
The reviewed — and **undeployed** — production candidate: `infra/temporal/deploy/README.md`.
Nothing exists for it yet; creating it is an owner-approved operation.

## Hosting

Nothing is deployed. Hosting moves to Oracle Cloud; its deploy config comes with that task.

## Local dev

```bash
pnpm infra:up      # from a clean clone: mints dev PKI, starts everything, bootstraps Temporal
pnpm infra:token   # re-mint the Temporal token (12-hour TTL)
pnpm infra:down    # stop, keep the data
pnpm infra:reset   # down -v — destroys the volume
```

**One Postgres container, four databases** (owner ruling 2026-08-27; the fourth 2026-10-05).
`heliogrid-pg-local` on port `5544` holds `heliogrid_dev` (the owner's development data) and
`heliogrid_test` (live QA, the local api tests and the invariants — disposable), both on the
Drizzle migrations, plus `temporal` and `temporal_visibility` (owned by `temporal-sql-tool`). Two
migration tools, separate databases, so neither can reach the other's tables — and the tenancy
invariant scans the one database its URL names, because `pg_class` is per-database.

**The test-database prefix.** The invariants and QA run on `heliogrid_test`, never the owner's
`heliogrid_dev`. Put this in front of the command; it stops when it cannot point both URLs there:

```bash
export DATABASE_URL="$(sed -n 's/^DATABASE_URL=//p' .env.local | sed 's/heliogrid_dev/heliogrid_test/')" DATABASE_ADMIN_URL="$(sed -n 's/^DATABASE_ADMIN_URL=//p' .env.local | sed 's/heliogrid_dev/heliogrid_test/')" && [[ "$DATABASE_URL $DATABASE_ADMIN_URL" == *heliogrid_test*heliogrid_test* ]] &&
```

A branch's first build rebuilds `heliogrid_test` empty, so no other branch's migration is left in
it (`pnpm infra:up` first when `docker ps` does not list `heliogrid-pg-local`), then migrates it
with the test-database prefix:

```bash
docker exec heliogrid-pg-local psql -U heliogrid -d heliogrid_dev -v ON_ERROR_STOP=1 -c 'DROP DATABASE IF EXISTS heliogrid_test WITH (FORCE)' && docker exec -i heliogrid-pg-local psql -U heliogrid -d heliogrid_dev -v ON_ERROR_STOP=1 -f - < infra/postgres/init/03-test-database.sql
```

Roles and databases are provisioned by `infra/postgres/init/*.sql`, which Postgres runs once on
an empty volume. Nothing is created by hand any more. Put these in `.env.local`:

```
DATABASE_URL=postgres://app_runtime:app_runtime@localhost:5544/heliogrid_dev
DATABASE_ADMIN_URL=postgres://app_admin:app_admin@localhost:5544/heliogrid_dev
```

Switching to the test database is the database name in both lines, then `pnpm db:migrate` with
the file exported (`set -a; . ./.env.local; set +a` — the command reads the shell, not the file)
and a restart of the api alone; web keeps talking to the api. A fresh test
database holds no market pack, so before the first sign-in there run
`pnpm --filter @heliogrid/api pack:publish` (it reads `.env.local` itself). `vitest.config.mts`
collects `apps/api/tests` locally only while both lines name `heliogrid_test`, skips them with a
warning otherwise, and throws when a collected run names `heliogrid_dev`. A volume created before
`03-test-database.sql` existed receives the database once:

```
docker exec -i heliogrid-pg-local psql -U heliogrid -d heliogrid_dev -v ON_ERROR_STOP=1 -f - < infra/postgres/init/03-test-database.sql
```

The four `TEMPORAL_TLS_*`/`TEMPORAL_AUTH_TOKEN_FILE` values ship as `/ABSOLUTE/PATH/TO/…`
placeholders. They must be ABSOLUTE: `apps/api`, `apps/worker` and `tests/invariants` each run
from their own directory, so no one relative value is right for all three. Run this from the repo
root and it fills them for you:

```bash
sed -i '' "s|/ABSOLUTE/PATH/TO|$PWD|g" .env.local   # GNU sed: drop the ''
```

**One object store** (`T-FPLAT-035`). `heliogrid-object-store-local` is RustFS on loopback port
`9000`, speaking the S3 API the api's one storage adapter speaks; `object-store-bucket` creates the
`heliogrid-files-local` bucket and exits. `.env.example`'s `OBJECT_STORE_*` block holds the matching
local values. Without them the api keeps files in memory and no client can upload one.

Redis is not started. `REDIS_URL` is declared in `.env.example` but no service reads it
(`packages/env/src/schema/api.ts` does not list it) — it returns with its module.

**Migrating from the old `heliogrid-temporal` compose project?** Its leftover Docker network
still holds subnet `172.29.0.0/24`, and `pnpm infra:up` fails with a pool-overlap error until
it's removed — a one-time step, not an ongoing one:

```bash
docker network rm heliogrid-temporal_default
```

### QA read-only role

`qa_readonly` is created by `infra/postgres/init/01-roles.sql` — no longer by hand. It can
connect and holds no write grants. Its `SELECT` grants come from the migrations, through its
`app_user` membership — `0001` grants the market pack tables.

**`qa_readonly`'s membership in `app_user` is load-bearing, and the reason is a trap worth
understanding.** Every tenant table is RLS ENABLED and FORCEd
(`tests/invariants/src/tenancy-rls.ts` asserts it), and the policies are written for
`app_user`. A read-only role with no applicable policy therefore reads **zero rows from
every tenant table** — a confident empty answer that proves nothing. That is exactly the
vacuous-pass failure this repo's invariants exist to prevent.

So `qa_readonly` inherits `app_user`'s policies but holds no write grants of its own, and a
tenant-scoped query must set the tenant first:

```sql
SET LOCAL app.tenant_id = '<uuid>';   -- inside a transaction; without it, fail-closed = 0 rows
```

## Running the app for QA

The session runs the app on `heliogrid_test` this way.

1. Stop an `api`, `web` or `worker` started from `.claude/launch.json` by its preview id. A worker
   on `heliogrid_dev` — a `pgrep -f 'src/main.ts|dist/main.js'` pid whose
   `lsof -a -p <pid> -d cwd -Fn` cwd is `apps/worker`, as the `worker` launch configuration
   checks; it has no port — would take QA's workflow work into the owner's data; one started
   outside the preview tool is the owner's: ask them to stop it.
2. With 3002 and 8084 free — an `api` in watch mode reloads `.env.local` — point `.env.local` at the
   test database once, never over an existing copy:
   `[ -e .qa/env.local.dev ] || { cp .env.local .qa/env.local.dev && sed -i '' '/^DATABASE_/s/heliogrid_dev/heliogrid_test/' .env.local; }`,
   then `<prefix> pnpm db:migrate > .qa/migrate.log 2>&1 && pnpm --filter @heliogrid/api pack:publish > .qa/pack.log 2>&1`
   (`<prefix>`: the test-database prefix above).
3. Start `worker`, then `api`, then `web`. No seed makes QA companies any more: a fresh test
   database holds none until one is made through the app or the api. A new number's code is read
   from the api's log, `.qa/api.log`, which the `api` launch configurations write.
4. Check the api first when a route changed, then the page. Rebuild a changed package before a
   re-check.
5. Once the session's last QA round is done — between fixes the app stays up, and a fix re-runs
   only the step it reaches (a migration or a pack: step 2), else a reload: stop what you started
   (never Docker), delete the logs, and `mv .qa/env.local.dev .env.local`. Ask the owner to
   restart what they stopped for you; a web dev server needs `rm -rf apps/web/.next` first.

## Secrets wiring (when deploys start)

The full variable census lives in [.env.example](../.env.example). Never commit values.
