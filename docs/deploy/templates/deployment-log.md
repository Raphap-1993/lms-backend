# Deployment Log — <env> — YYYY-MM-DD

## Metadata

- Environment: `<prod|preprod>`
- Date/time (UTC): `YYYY-MM-DD HH:MM`
- Release tag: `<lms-vX.Y.Z>`
- Commit SHA: `<sha>`

## Platform targets

- Backend: `<platform + service name>`
- Frontend: `<platform + project>`
- DB: `<Supabase project>`

## Migrations

- Migration window: `<date/time or N/A>`
- Alembic upgrade: `<yes/no>`
- Revisions applied: `<revision ids>`
- DB backup/snapshot: `<yes/no + link/id>`

## Verification evidence

- RC gates: `<CI link or commands>`
- Smoke checks:
  - `/health`: `<pass/fail>`
  - `smoke_check.py`: `<pass/fail + link/output>`
- Pre-prod automation (if applicable): `<pass/fail + link/output>`

## Notes / Risks

- `<anything to call out>`

## Rollback plan

- Backend: `<how to revert + redeploy>`
- Frontend: `<how to redeploy last known-good>`
- DB: `<forward-fix vs snapshot restore>`

## Sign-off

- Release Captain: `<name>`
- Migration Captain: `<name>`
- Deploy Verifier: `<name>`

