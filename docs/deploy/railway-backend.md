# Railway Backend Deploy (FastAPI)

This guide deploys the **backend** (`FastAPI`) to Railway.

## 1) Create project + service

1. Railway → **New Project** → **Deploy from GitHub repo**
2. Select `lms-backend` repo
3. Railway should detect **Python** from `requirements.txt` in the repo root.

## 2) Start command

Set the service **Start Command** to:

```bash
python -m app.server
```

## 3) Health check

Configure health check path (if available in Railway settings):

- `GET /health`

Expected response:

```json
{"status":"ok"}
```

## 4) Environment variables (production)

Set these variables in Railway (do **not** rely on `.env` files in prod):

- `ENV=prod`
- `API_NAME=<string>`
- `API_VERSION=<string>`
- `DATABASE_URL=<postgresql+psycopg://...>`
- `WEB_CONCURRENCY=2`
- `DATABASE_POOL_SIZE=10`
- `DATABASE_MAX_OVERFLOW=20`
- `DATABASE_POOL_TIMEOUT_SECONDS=30`
- `DATABASE_POOL_RECYCLE_SECONDS=1800`
- `CORS_ORIGINS=["https://<your-frontend-domain>"]` (**must be JSON list**)
- `AUTH_MODE=required`
- `JWT_SECRET=<strong secret>`
- `JWT_ALGORITHM=HS256`
- `JWT_ACCESS_EXPIRE_MINUTES=<int>`
- `JWT_REFRESH_EXPIRE_DAYS=<int>`

Recommended:

- `APP_SECRET_ENCRYPTION_KEY=<Fernet key>`

Optional (if using video features):

- `CLOUDFLARE_ACCOUNT_ID=<id>`
- `CLOUDFLARE_STREAM_API_TOKEN=<token>`

## 4.1) Concurrency sizing notes

Use pre-prod to tune the relation between workers and DB connections, not production traffic:

- start with `WEB_CONCURRENCY=2`
- keep `WEB_CONCURRENCY * (DATABASE_POOL_SIZE + DATABASE_MAX_OVERFLOW)` under the connection budget of the target Postgres plan
- if response time degrades while CPU is low, inspect DB saturation before adding more workers
- if CPU is saturated but DB remains healthy, add workers incrementally and rerun smoke/load checks

### Supabase connection string notes

Supabase typically requires SSL. Example pattern:

```text
postgresql+psycopg://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres?sslmode=require
```

## 5) Migrations (scheduled window)

When a release includes Alembic migrations:

1) Rehearse in pre-prod first (`docs/deploy/preprod-runbook.md`)
2) During the scheduled production window, run:

```bash
alembic upgrade head
```

On Railway you can run this from:

- a one-off command runner/shell (preferred), or
- a dedicated “migrations” job/service triggered manually.

## 6) Post-deploy verification (prod)

Run smoke checks using **seeded prod accounts** (no random user creation in prod):

```bash
P0_STUDENT_EMAIL="<email>" P0_STUDENT_PASSWORD="<password>" \
P0_INSTRUCTOR_EMAIL="<email>" P0_INSTRUCTOR_PASSWORD="<password>" \
P0_ADMIN_EMAIL="<email>" P0_ADMIN_PASSWORD="<password>" \
python -m app.scripts.smoke_check \
  --backend-url https://<railway-backend-domain> \
  --frontend-url https://<prod-frontend-domain>
```
