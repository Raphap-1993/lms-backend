# Traceability Matrix

| Concern | Repo evidence | Validation path |
| --- | --- | --- |
| Modular monolith architecture | `docs/architecture/01-system-overview.md`, `docs/architecture/02-module-map.md` | Review docs plus router/domain layout under `app/` |
| Deployment topology | `docs/deploy/deployment-topology.md`, `docs/deploy/railway-backend.md` | Confirm backend/frontend/internal frontend are treated as separate artifacts |
| Release governance | `docs/deploy/traceability.md`, `docs/deploy/release-process.md` | Check release tag, deployment log, migration plan when applicable |
| Backend concurrency baseline | `app/server.py`, `app/db/session.py`, `.env.example` | Verify `WEB_CONCURRENCY` and DB pool envs in target environment |
| Observability | `app/core/observability.py`, `tests/core/test_observability.py` | Run middleware-focused pytest cases |
| Public auth and session posture | `app/domains/auth/*`, `frontend/app/api/auth/route.ts`, `docs/auth.md` | Run auth tests and smoke checks |
| DB safety and RLS guardrail | `alembic/`, `tests/integration/test_database_rls_guardrail.py` | Run integration checks against a DB-enabled environment |
| Operational smoke validation | `app/scripts/smoke_check.py`, `app/scripts/p8_p10_automation.py` | Execute scripts against preprod/prod targets |
| Governance migration status | `ai/project-governance.json`, `AI_CONTEXT.md`, `PROJECT_MAP.md`, `ROADMAP_STATE.json` | Re-run template/governance verification once required artifacts are present |
