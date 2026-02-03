# Milestone 2 - Productization Plan

## Goal

Move from "architecture stable" to "operational product" with role flows validated, predictable quality gates, and release readiness.

## Timebox

Target: next hours (execution-focused sprint).

## Definition of Done

- Role flows verified end-to-end (`student`, `instructor`, `admin`).
- Auth regressions blocked by automated checks.
- Clear QA checklist for release candidate.
- Deployment checklist documented and executable.

## Priority Backlog

### P0 (must close now)

1. **Auth E2E smoke automation**
   - Validate login success/failure, cookie set, role redirect.
   - Validate protected route redirect when unauthenticated.
2. **Role access matrix validation**
   - Confirm each role can only access its allowed route prefixes.
3. **Operational env hardening**
   - Confirm required env vars in backend/frontend templates.
   - Confirm `JWT_ALGORITHM=HS256` and `JWT_SECRET` policy.
4. **Release checklist v1**
   - Pre-release commands, health checks, rollback basics.

### P1 (next after P0)

1. Empty/error states UX polish by role page.
2. Basic telemetry events for auth failures and redirects.
3. UAT script for PM/QA with expected outcomes.

## Execution Order (Fast Track)

1. Run backend tests (`pytest`) and frontend build (`npm run build`).
2. Run auth + role smoke checks against running services.
3. Freeze config and document env matrix.
4. UAT pass with 3 role accounts.
5. Tag release candidate.

## QA Acceptance Checklist

- [ ] `/login` returns 200.
- [ ] Invalid credentials -> controlled `401`.
- [ ] Valid login -> `200` + 2 httpOnly cookies.
- [ ] Student redirect -> `/dashboard`.
- [ ] Instructor redirect -> `/instructor/dashboard`.
- [ ] Admin redirect -> `/admin/dashboard`.
- [ ] Unauthenticated access to protected route redirects to `/login`.
- [ ] Authenticated access to unauthorized role route is blocked/redirected.

## Release Checklist (RC)

- [ ] Backend: `pytest` green.
- [ ] Frontend: `npm run build` green.
- [ ] `AUTH_MODE`, `JWT_SECRET`, `JWT_ALGORITHM` verified.
- [ ] Frontend API URL envs verified.
- [ ] Health endpoint responds (`/health`).
- [ ] Rollback command/path documented.

## Current Status

- Milestone 1 complete.
- Milestone 2 started with auth/routing stabilization and updated docs.
