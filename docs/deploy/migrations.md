# Database Migrations Policy (Prod-Safe)

DB changes are allowed **only** via Alembic migrations.

## Non-negotiables

- Never create tables directly in app code.
- Pre-prod migration rehearsal is required before any production window.
- Every production migration must have:
  - an impact statement (locks/latency risk),
  - a rollback strategy (or explicit “no rollback” with mitigation),
  - a verification checklist.

## Scheduling (production)

- Production migrations run only on **pre-agreed days/windows** to avoid user disruption.
- Outside the window, ship only code that is backward compatible with the current schema.

## Expand / Contract strategy (recommended)

When a schema change could break older code, use two releases:

1) **Expand**
   - Add nullable columns / new tables / additive constraints.
   - Deploy code that can work with **both** old and new schema.

2) **Contract (later, scheduled)**
   - Remove old columns / tighten constraints only after the new code is fully rolled out.

This keeps prod safe even if deployments overlap or need rollback.

## Operational steps

Run migrations from a controlled runner (CI job, container shell, or SSH task):

```bash
alembic upgrade head
```

Useful diagnostics:

```bash
alembic history --verbose
alembic current
```

## Data migrations

Avoid large data backfills inside Alembic migrations during production windows.
Prefer:

- background jobs,
- explicit admin scripts,
- chunked batch updates,

so you can pause/resume and observe progress.

## Supabase RLS guardrail (public schema)

For every table exposed in `public`, Row Level Security (RLS) must be enabled.

- If a migration creates a table in `public`, include `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` in the migration.
- For Supabase Security Advisor hygiene, include at least one explicit RLS policy on `public` tables (for example `deny_client_access` to `anon`/`authenticated`) so `rls_enabled_no_policy` does not reappear.
- Keep the automatic DB-level guardrail enabled (`lms_ensure_rls` event trigger from `20260213_0001`) when the DB role allows `EVENT TRIGGER` DDL.
- In managed Supabase environments without that privilege, the migration falls back to enabling RLS on existing tables only; new table migrations must continue enabling RLS explicitly.
- Validate after migration with:

```sql
select
  n.nspname as schema,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind in ('r', 'p')
order by c.relname;
```
