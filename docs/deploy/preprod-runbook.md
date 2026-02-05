# Pre-Prod Runbook

Pre-prod (a.k.a. staging) is where we validate **migrations**, **RC gates**, and **operational workflows** before promoting to production.

## 0) Pre-prod principles

- Pre-prod must be **as close to production as possible**:
  - `AUTH_MODE=required`
  - production-like domain + TLS
  - separate database (recommended)
  - separate Cloudflare credentials (recommended)
- Pre-prod can contain test data and seed users.

## 1) Provisioning checklist

- Create a separate Supabase project (or database) for `preprod`.
- Create backend service and set env vars (same keys as `.env.example`):
  - `ENV=preprod`
  - `DATABASE_URL` pointing to pre-prod DB
  - `CORS_ORIGINS=["https://<preprod-frontend-domain>"]` (JSON list)
- Create frontend deployment pointing to pre-prod backend URL (see `docs/auth.md`).

## 2) Migrations rehearsal

Before any production migration window:

```bash
alembic upgrade head
```

Validate:

- App boots and `GET /health` returns ok.
- Key internal admin read models still work (auth + role claims).

## 3) Seed users (optional)

For automated validation and QA:

```bash
python -m app.scripts.seed_dev_users
```

## 4) Run automated RC validation

Smoke + admin lifecycle + quality gates (recommended in pre-prod):

```bash
python -m app.scripts.p8_p10_automation \
  --backend-url https://<preprod-backend> \
  --frontend-url https://<preprod-frontend>
```

## 5) Promote to prod

Only after pre-prod is green:

- Create a release tag for the commit you’re promoting (see `docs/deploy/release-process.md` once added).
- Schedule migrations and production cutover.

