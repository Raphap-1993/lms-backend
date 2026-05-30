# AI Context

## Repo identity

- Project: `lms-backend`
- Workspace: `/Users/rapha/Projects/lms-backend`
- Product: production LMS monorepo

## Runtime architecture

- Backend API: `FastAPI` modular monolith in `app/`
- Primary frontend: `Next.js 14` in `frontend/`
- Internal frontend: `Next.js 14` in `frontend-internal/`
- Database: PostgreSQL / Supabase via SQLAlchemy 2.x + psycopg
- Migrations: Alembic only

## Current scaling posture

- Student traffic is served by synchronous request handlers plus a shared relational database.
- Immediate concurrency levers are backend worker count and DB pool sizing, not service decomposition.
- External effects like SMTP still run as in-process background tasks, so durable outbox/jobs remain a roadmap item.

## Governance status

- Current workspace governance state is `migrating`.
- Reason inside this repo: template adoption artifacts were incomplete and framework-adoption docs were still skeletal.
- Source of truth remains the repo plus the applied template, not Obsidian snapshots.

## Primary source documents

- [docs/PROJECT_CONTEXT.md](/Users/rapha/Projects/lms-backend/docs/PROJECT_CONTEXT.md)
- [docs/architecture/01-system-overview.md](/Users/rapha/Projects/lms-backend/docs/architecture/01-system-overview.md)
- [docs/architecture/02-module-map.md](/Users/rapha/Projects/lms-backend/docs/architecture/02-module-map.md)
- [docs/architecture/05-roadmap.md](/Users/rapha/Projects/lms-backend/docs/architecture/05-roadmap.md)
- [docs/deploy/deployment-topology.md](/Users/rapha/Projects/lms-backend/docs/deploy/deployment-topology.md)

## Operational notes

- Health endpoint: `GET /health`
- Production start command: `python -m app.server`
- Release evidence lives under `docs/deploy/`
