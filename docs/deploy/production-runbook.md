# Production Runbook

This is the step-by-step checklist to deploy to **production** without breaking public v1 contracts or interrupting active users.

## 0) Preconditions

- You have a **release commit SHA** that passed RC gates (tests/build/smoke).
- `AUTH_MODE=required` in production (see `docs/auth.md`).
- Database migrations (if any) are scheduled for the agreed **migration window**.

## 1) Production environment variables (backend)

Backend requires the variables from `.env.example`.

Minimum required for a healthy boot:

- `ENV=prod`
- `API_NAME=<string>`
- `API_VERSION=<string>`
- `DATABASE_URL=<postgresql+psycopg://...>`
- `CORS_ORIGINS=["https://<your-frontend-domain>"]` (must be **JSON list**)
- `AUTH_MODE=required`
- `JWT_SECRET=<strong secret>`
- `JWT_ALGORITHM=HS256`
- `JWT_ACCESS_EXPIRE_MINUTES=<int>`
- `JWT_REFRESH_EXPIRE_DAYS=<int>`

Recommended:

- `APP_SECRET_ENCRYPTION_KEY=<Fernet key>`
- `CLOUDFLARE_ACCOUNT_ID=<id>` + `CLOUDFLARE_STREAM_API_TOKEN=<token>` (if using Cloudflare Stream features)

## 2) Database safety

- Take a database backup/snapshot in Supabase.
- Confirm `alembic current` matches the expected baseline (optional).

## 3) Apply migrations (only inside the migration window)

Run from the backend deploy context (CI job, container shell, or a controlled runner):

```bash
alembic upgrade head
```

If a migration fails, **stop the rollout** and execute the rollback plan before retrying.

## 4) Deploy backend

- Deploy the release commit SHA to the backend service.
- Verify:
  - `GET /health` returns `{"status":"ok"}`.
  - Logs show no boot-time errors.

## 5) Deploy frontend(s)

- Deploy the matching frontend commit/build artifact.
- Verify `/login` renders and `POST /api/auth` can reach backend.

Frontend env variables must point to the production backend (see `docs/auth.md`).

## 6) Post-deploy verification

- Run smoke checks against prod URLs (use seeded accounts; do not create random users in prod):

```bash
P0_STUDENT_EMAIL="<prod-student-email>" \
P0_STUDENT_PASSWORD="<prod-student-password>" \
P0_INSTRUCTOR_EMAIL="<prod-instructor-email>" \
P0_INSTRUCTOR_PASSWORD="<prod-instructor-password>" \
P0_ADMIN_EMAIL="<prod-admin-email>" \
P0_ADMIN_PASSWORD="<prod-admin-password>" \
python -m app.scripts.smoke_check \
  --backend-url https://<prod-backend> \
  --frontend-url https://<prod-frontend>
```

## 7) Rollback (baseline)

- Backend rollback: `git revert <release_commit_sha>` and redeploy backend.
- Frontend rollback: redeploy the last known-good build artifact.

If the issue is migration-related, rollback may require:

- a forward-fix migration (preferred), or
- restoring the DB snapshot (last resort; coordinate downtime).

