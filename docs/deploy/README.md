# Deployment (Prod + Pre-Prod)

This folder contains the operational runbooks for deploying the LMS backend + frontend to:

- **Production** (`prod`): user-facing environment.
- **Pre-production** (`preprod`): production-like environment for validation before promotion.

## Quick Links

- `docs/deploy/production-runbook.md`
- `docs/deploy/preprod-runbook.md`
- `docs/deploy/hestia-backend.md`
- `docs/deploy/release-process.md`
- `docs/deploy/migrations.md`
- `docs/deploy/railway-backend.md`
- `docs/deploy/traceability.md`

## Release Gates (RC)

Run these before promoting to `prod`:

- Backend tests: `pytest`
- Frontend unit: `npm --prefix frontend run test:unit`
- Frontend build: `npm --prefix frontend run build`
- Health check: `GET /health`
- Smoke checks (auth + role routing):
  - `python -m app.scripts.smoke_check --backend-url <backend> --frontend-url <frontend>`
- Optional (preprod only): full operational automation report:
  - `python -m app.scripts.p8_p10_automation --backend-url <backend> --frontend-url <frontend>`

## Platform Mapping (fill this in)

- Database
  - `prod`: Supabase project: `<name>`
  - `preprod`: Supabase project: `<name>`
- Backend hosting (`prod` + `preprod`): `<platform>`
- Frontend hosting (`prod` + `preprod`): `<platform>`
- Internal frontend (if separate): `<platform>`

## Traceability

- Logs: `docs/deploy/logs/`
- Templates: `docs/deploy/templates/`
