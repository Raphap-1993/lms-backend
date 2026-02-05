# Deployment Agent Team (Roles + Responsibilities)

This is the “agent team” we use to keep deployments consistent and traceable. One person (or one Codex instance) can cover multiple roles, but every release must have explicit ownership.

## Roles

### 1) Release Captain

Owns the end-to-end release coordination.

Checklist:
- Confirm target release SHA and scope.
- Ensure RC gates are green (CI + pre-prod validation).
- Confirm migration window (if needed).
- Ensure a production rollback path is documented.
- Create the release tag and deployment log entry.

### 2) Migration Captain

Owns schema changes and migration safety.

Checklist:
- Verify Alembic migrations are additive or use expand/contract.
- Rehearse `alembic upgrade head` in pre-prod.
- Document impact (locks/latency) and rollback strategy.
- Coordinate DB backup/snapshot before the prod window.

### 3) Deploy Verifier (QA/Ops)

Owns go/no-go based on real verification.

Checklist:
- Run smoke checks against pre-prod/prod URLs.
- Validate `/health`, `/login`, and role routing.
- Validate admin operational workflow in pre-prod (automation runner).
- Confirm monitoring/logs are clean after deploy.

### 4) Security/Config Steward (optional but recommended)

Owns secrets, auth mode, and config correctness.

Checklist:
- `AUTH_MODE=required` in prod and secrets configured.
- Frontend API URLs point to the correct backend.
- No secrets are exposed in logs or client-side envs.
- Cloudflare integration settings are configured and masked.

## Codex skills (optional)

If you use Codex skills, the following are available in this environment:

- `lms-release-captain`
- `lms-migration-captain`
- `lms-deploy-verifier`
