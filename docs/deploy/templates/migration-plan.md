# Migration Plan — YYYY-MM-DD

## Summary

- Goal: `<what schema change enables>`
- Environment: `<preprod rehearsal + prod window>`
- Owner (Migration Captain): `<name>`

## Migrations

- Alembic files:
  - `<alembic/versions/...py>`
- Revisions:
  - `<revision ids>`

## Risk assessment

- Locking risk: `<low/medium/high>`
- Expected duration: `<estimate>`
- Largest table touched: `<table>`
- Index changes: `<yes/no>`

## Rehearsal (pre-prod)

- Date/time:
- Command:
  - `alembic upgrade head`
- Results:
  - `<pass/fail + notes>`

## Production window

- Scheduled date/time (UTC):
- DB backup/snapshot taken: `<yes/no + id>`

## Verification checklist

- `GET /health` ok
- Smoke checks pass
- Key admin read models (internal) ok
- Any feature-specific checks: `<list>`

## Rollback strategy

- Preferred: forward-fix migration
- Fallback: restore snapshot (downtime coordination required)

