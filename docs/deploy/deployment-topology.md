# Deployment Topology (Recommended)

This LMS should be deployed as **three explicit artifacts** plus one managed database:

1. **Backend API**
   - Runtime: `FastAPI`
   - Source of truth: repo root (`app/`, `alembic/`, `requirements.txt`, `Procfile`)
   - Health probe: `GET /health`
   - Migrations: run separately in a controlled window

2. **Primary frontend**
   - Runtime: `Next.js 14`
   - Path: `frontend/`
   - Own environment variables pointing to the target backend
   - Must always be promoted together with the backend release commit

3. **Internal frontend**
   - Runtime: `Next.js 14`
   - Path: `frontend-internal/`
   - Uses `INTERNAL_API_TOKEN`
   - Should be treated as a deployable artifact even if it is only used by ops/internal staff

4. **Managed PostgreSQL/Supabase**
   - Schema changes only via Alembic
   - Production migrations stay decoupled from application rollout

## Concurrency baseline

The backend is still a synchronous SQLAlchemy application behind FastAPI, so the first scaling lever is not "more async code". The first lever is explicit process and connection sizing:

- `WEB_CONCURRENCY`: number of uvicorn worker processes
- `DATABASE_POOL_SIZE`: steady connections per worker
- `DATABASE_MAX_OVERFLOW`: burst connections per worker
- `DATABASE_POOL_TIMEOUT_SECONDS`: how long requests wait for a free DB connection before failing fast
- `DATABASE_POOL_RECYCLE_SECONDS`: how often long-lived DB connections are recycled

Recommended starting point for pre-prod load rehearsal:

- `WEB_CONCURRENCY=2`
- `DATABASE_POOL_SIZE=10`
- `DATABASE_MAX_OVERFLOW=20`
- `DATABASE_POOL_TIMEOUT_SECONDS=30`
- `DATABASE_POOL_RECYCLE_SECONDS=1800`

Sizing rule:

- keep `WEB_CONCURRENCY * (DATABASE_POOL_SIZE + DATABASE_MAX_OVERFLOW)` below the practical connection budget of the target Postgres plan
- reserve headroom for migrations, admin sessions, scripts, and incident access
- scale workers only after confirming the DB can absorb the extra pool width

This is the right next step for the current modular monolith because student traffic is dominated by short read/write requests, not long CPU-bound jobs.

## Why this topology

The repo is a monorepo, but the runtime is not a single deployable.

- Backend and main frontend already have separate operational concerns.
- `frontend-internal` exists in architecture and product docs, so leaving it out of CI or release gates creates silent deploy risk.
- Database migrations need their own production window and rollback logic.

## Promotion model

Use **branch promotion for environments** and **artifact separation for runtime**:

- `preprod` branch deploys to pre-production services
- `master` or a production tag deploys to production services
- backend, `frontend/`, and `frontend-internal/` build independently from the same commit
- DB migrations run manually or in a controlled job, never as an implicit side effect of app boot

## Release gates

Before promoting a commit, the minimum gate should cover all three runtime artifacts:

- `pytest`
- `npm --prefix frontend run test:unit`
- `npm --prefix frontend run build`
- `npm --prefix frontend-internal run build`
- `python -m app.scripts.smoke_check --backend-url <backend> --frontend-url <frontend>`

For pre-prod rehearsal, also run:

- `python -m app.scripts.p8_p10_automation --backend-url <backend> --frontend-url <frontend>`

## Operational implication

This is not a microservices move. It keeps the current modular monolith intact while making deployment boundaries explicit:

- one backend artifact,
- two frontend artifacts,
- one separately controlled database lifecycle.
