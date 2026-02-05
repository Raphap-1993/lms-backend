# Codex Agent Guide (LMS Backend)

This file is the operational guide for Codex working in this repo. Keep it short, concrete, and execution-first.

## Source of truth (read first)
- docs/PROJECT_CONTEXT.md
- docs/auth.md
- docs/internal-read-models.md

If any instruction conflicts, the docs above win. Do not delete existing docs; update only if strictly needed.

## Deployment (prod + pre-prod)
- Runbooks live in `docs/deploy/`:
  - `docs/deploy/production-runbook.md`
  - `docs/deploy/preprod-runbook.md`
  - `docs/deploy/release-process.md`
  - `docs/deploy/migrations.md`
- Use seeded credentials for smoke checks in production:
  - `P0_STUDENT_EMAIL/PASSWORD`, `P0_INSTRUCTOR_EMAIL/PASSWORD`, `P0_ADMIN_EMAIL/PASSWORD`
- Keep release traceability:
  - create a log entry under `docs/deploy/logs/` using `docs/deploy/templates/deployment-log.md`

## Non-negotiables
- Clean architecture; explicit imports only (no magic).
- SQLAlchemy 2.x style: use Mapped + mapped_column, modern ORM patterns.
- DB changes only via Alembic migrations (never create tables directly).
- Centralized configuration via Settings (pydantic-settings).
- Production-ready code only (no dev-only shortcuts).
- Public v1 contracts must not change.

## Local setup / Bootstrap
- Ensure VS Code uses the repo venv: `.venv/bin/python` (Command Palette: Python: Select Interpreter).
- If `.venv` is missing: `python -m venv .venv`
- Activate (macOS/Linux): `source .venv/bin/activate`
- Activate (Windows): `\\.venv\\Scripts\\activate`
- Install deps: `python -m pip install -r requirements.txt`
- If present: `python -m pip install -r requirements-dev.txt`
- Run tests: `pytest`

## Auth (v1)
- JWT HS256 with access + refresh tokens.
- AUTH_MODE=optional|required|disabled (default optional).
- Auth endpoints remain accessible without a token even when AUTH_MODE=required.
- Roles are internal: student, instructor, admin; used only by backend guards.

## Internal read models (v1.1)
- Internal-only endpoints (not part of public v1 contracts).
- Protected by role checks (admin / instructor as specified).
- Hidden from the public OpenAPI schema.
- Contract version: internal-v1.

## Workflow for Codex
1) Read the source-of-truth docs above before editing.
2) Propose a short plan listing files to touch.
3) Implement only what is necessary; do not change public v1 contracts.
4) Ensure local bootstrap is done (venv + deps) before running pytest.
5) Check for tests/lint and run what is reasonable.
6) Report back with a PR-style summary and local verification steps.

## UX-Driven Designer Mode (Frontend P2+)
- Prioritize clarity over decoration: remove non-functional UI placeholders.
- Keep dashboards compact: target low vertical scroll on laptop screens.
- Prefer simple, Udemy-like IA: clear hierarchy, obvious CTA, predictable navigation.
- Reuse existing design tokens/components; do not introduce visual inconsistency by role.
- Mobile-first: layouts must degrade cleanly without hidden critical actions.

## Command safety (optional)
Ask for confirmation before destructive actions like: rm -rf, git reset --hard, dropping databases, or deleting migrations.
