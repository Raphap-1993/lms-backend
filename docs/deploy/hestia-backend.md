# Hestia Backend Runbook

## Scope

Production backend runtime for `AYA LMS` on the user's VPS with Hestia.

- Tenant/user: `aya-lms`
- Public API domain: `api.ayahealingretreats.com`
- Frontend domain: `classroom.ayahealingretreats.com`
- Runtime: `FastAPI` + `uvicorn` + `systemd`
- Internal bind: `127.0.0.1:18000`
- Database: Supabase PostgreSQL

## Operating model

The frontend stays on Vercel. Only the backend runs on the VPS.

Traffic flow:

`browser -> classroom.ayahealingretreats.com (Vercel) -> api.ayahealingretreats.com (Hestia/Nginx) -> 127.0.0.1:18000 (uvicorn) -> Supabase`

## Filesystem layout

Backend lives under:

```text
/home/aya-lms/apps/lms-backend/
  current -> releases/<release-id>
  releases/<release-id>/
  shared/.env
  shared/.venv/
```

Only the backend payload is deployed to the VPS:

- `app/`
- `alembic/`
- `alembic.ini`
- `requirements.txt`

## Systemd service

Unit file:

```text
/etc/systemd/system/aya-lms-backend.service
```

Runtime shape:

- user/group: `aya-lms`
- working directory: `/home/aya-lms/apps/lms-backend/current`
- environment file: `/home/aya-lms/apps/lms-backend/shared/.env`
- command:

```bash
/home/aya-lms/apps/lms-backend/shared/.venv/bin/uvicorn \
  app.main:app \
  --host 127.0.0.1 \
  --port 18000 \
  --workers 1 \
  --proxy-headers
```

Guardrails:

- `MemoryMax=768M`
- `CPUQuota=150%`
- `Restart=always`
- `NoNewPrivileges=true`
- `PrivateTmp=true`

## Hestia / Nginx

Domain config stays under the Hestia user `aya-lms`.

Effective Hestia settings:

- `TPL=default`
- `PROXY=aya-lms-api`
- `SSL=yes`
- `LETSENCRYPT=yes`

Custom proxy template files:

```text
/usr/local/hestia/data/templates/web/nginx/aya-lms-api.tpl
/usr/local/hestia/data/templates/web/nginx/aya-lms-api.stpl
```

Those templates proxy `/` to:

```text
http://127.0.0.1:18000
```

Do not edit generated domain files by hand. Change the template and reapply:

```bash
sudo /usr/local/hestia/bin/v-change-web-domain-proxy-tpl \
  aya-lms api.ayahealingretreats.com aya-lms-api yes yes
```

## Environment policy

Source of secret truth for the June 1, 2026 cutover was the Render export file `~/Downloads/lms-backend.env`, with these production corrections:

- `CORS_ORIGINS=["https://classroom.ayahealingretreats.com"]`
- `FRONTEND_BASE_URL=https://classroom.ayahealingretreats.com`
- `WEB_CONCURRENCY=1`
- `DATABASE_POOL_SIZE=2`
- `DATABASE_MAX_OVERFLOW=2`
- `DATABASE_POOL_TIMEOUT_SECONDS=5`

## Supabase connection decision

The exported `DATABASE_URL` pointed to Supavisor session mode:

```text
aws-1-us-east-1.pooler.supabase.com:5432
```

That route was saturated during cutover with:

```text
EMAXCONNSESSION max clients reached in session mode - pool_size: 15
```

For the VPS backend we switched to the direct connection form:

```text
postgresql+psycopg://postgres@db.<project-ref>.supabase.co:5432/postgres
```

using the same project ref and password from the Render export.

Rationale:

- VPS is a persistent server, not a serverless function.
- Supabase recommends direct connections for persistent servers when they work from the host.
- Direct connection from this VPS was verified successfully.

Reference:

- `https://supabase.com/docs/reference/postgres/connection-strings`

## Release procedure

1. Deploy from a clean checkout of `origin/master`.
2. Create a new release dir under `releases/<release-id>`.
3. Copy only backend payload files.
4. Update `shared/.env` if secrets changed.
5. Point `current` to the new release.
6. Reinstall or refresh `shared/.venv` if dependencies changed.
7. Run:

```bash
cd /home/aya-lms/apps/lms-backend/current
/home/aya-lms/apps/lms-backend/shared/.venv/bin/alembic current
/home/aya-lms/apps/lms-backend/shared/.venv/bin/alembic upgrade head
```

8. Restart service:

```bash
sudo systemctl restart aya-lms-backend.service
sudo systemctl status aya-lms-backend.service --no-pager
```

9. Verify:

```bash
curl http://127.0.0.1:18000/health
curl --resolve api.ayahealingretreats.com:443:192.99.43.76 \
  https://api.ayahealingretreats.com/health
```

10. Ensure Vercel env vars point to the VPS backend:

```text
API_BASE_URL=https://api.ayahealingretreats.com
NEXT_PUBLIC_API_URL=https://api.ayahealingretreats.com
NEXT_PUBLIC_API_BASE_URL=https://api.ayahealingretreats.com
```

## Rollback

- backend code rollback:
  - repoint `current` to the prior release
  - `sudo systemctl restart aya-lms-backend.service`
- Hestia rollback:
  - keep `PROXY=aya-lms-api`
  - rollback should happen at release or env level, not by deleting the domain
- DB rollback:
  - prefer forward fix
  - restore snapshot only as last resort
