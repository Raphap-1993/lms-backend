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

1. **Auth E2E smoke automation** (implemented)
   - Validate login success/failure, cookie set, role redirect.
   - Validate protected route redirect when unauthenticated.
2. **Role access matrix validation** (implemented, optional instructor/admin credentials)
   - Confirm each role can only access its allowed route prefixes.
3. **Operational env hardening** (implemented)
   - Confirm required env vars in backend/frontend templates.
   - Confirm `JWT_ALGORITHM=HS256` and `JWT_SECRET` policy.
4. **Release checklist v1** (implemented)
   - Pre-release commands, health checks, rollback basics.

### P1 (next after P0)

1. **Empty/error states UX polish by role page** (implemented).
2. **Basic telemetry events for auth failures and redirects** (implemented).
3. **UAT script for PM/QA with expected outcomes** (implemented, see `docs/uat-p1.md`).

### P2 (design system + product UX)

1. **P2.1 - Compact dashboard IA by role** (completed).
   - Student, instructor, and admin dashboards reduced vertical scroll through summary grids and compact course snapshots.
   - Reusable `MetricGrid` component introduced for cross-role KPI consistency.
2. **P2.2 - Role surface header harmonization** (completed).
   - Shared workspace header component being rolled out across student/instructor/admin operational pages.
   - Goal: consistent information hierarchy and action placement across role surfaces.
   - Shared loading skeleton patterns now applied to role operational pages for consistent perceived performance.
   - Admin CRUD managers now share a common toolbar/meta/pagination pattern for users, courses, sections, lessons, and quizzes.
   - Role shell now exposes a single contextual topbar CTA per role and removes duplicated sidebar quick actions/logout controls.
   - CRUD row forms and filters now respond better on mobile/tablet breakpoints to reduce vertical friction.
3. **Aya visual theme baseline** (completed).
   - Brand tokens, typography, and gradient environment for the LMS shell.
4. **Dashboard IA refresh for LMS** (completed).
   - Student dashboard reorganized into quick-access, folders, and activity sections.
5. **Role-surface visual harmonization** (completed).
   - Align instructor/admin surfaces with final production component system.
6. **Role topbar + profile self-service** (completed).
   - Topbar shows current role + user email.
   - Profile pages wired for student/instructor/admin with secure update flow.
7. **P2 visual UAT by role** (completed, see `docs/uat-p2.md`).
   - Student/instructor/admin authenticated surfaces verified for layout consistency, route health, and guard redirects.

### P3 (internal admin CRUD hardening)

1. **P3.1 - Admin users CRUD** (completed).
   - Internal endpoint set: list/create/update with DB-level pagination and filtering.
   - Frontend admin users surface split into inbox table + separate create panel.
2. **P3.2 - Admin courses CRUD** (completed).
   - Internal endpoint set: list/create/update with DB-level pagination and filtering.
   - Frontend admin courses surface aligned to the same inbox/create pattern as users.
3. **P3.3 - Academic content CRUD** (completed).
   - Scope delivered: admin sections/modules CRUD + admin lessons CRUD with pagination/filtering and role-guarded Next bridges.
   - Acceptance delivered: role guards, controlled error states, and end-to-end validation through frontend API routes.
   - Execution plan: `docs/p3-3-plan.md`.
4. **P3.4 - Quiz CRUD split from lessons** (completed).
   - Internal endpoint set: `GET/POST/PATCH /internal/admin/quizzes` with DB-level pagination/filtering.
   - Frontend admin quizzes surface delivered as dedicated inbox/create panel with role-guarded Next bridges.
   - No public v1 contract changes.
5. **P3.5 - Delete operations across admin CRUD** (completed).
   - Internal endpoint set expanded with delete:
     - `DELETE /internal/admin/users/{user_id}`
     - `DELETE /internal/admin/courses/{course_id}`
     - `DELETE /internal/admin/sections/{section_id}`
     - `DELETE /internal/admin/lessons/{lesson_id}`
     - `DELETE /internal/admin/quizzes/{quiz_id}`
   - Frontend admin inbox rows now include guarded delete actions with confirmation + paginated reload.

### P4 (security hardening - role scope)

1. **Instructor/Admin content route guards** (completed).
   - Added role guards for instructor video endpoints and admin lesson-video attachment.
   - Added instructor scope checks for dashboard routes (`/instructor/dashboard/*` and `/internal/instructor/dashboard/*`).
2. **Instructor content ownership checks** (completed).
   - Instructor lesson listing/mark-ready now enforce ownership scope by `courses.owner_id`.
3. **Regression coverage** (completed).
   - Added guard-focused tests for role mismatch, missing subject, and allowed-role behavior.

### Post-M2 (execution extension)

1. **P4.1 - Admin Course Builder UX-driven** (completed).
   - Added `/admin/courses/[courseId]/builder` with single-course context and active-section navigation.
   - Enabled operational flow in one workspace: sections -> lessons -> quizzes (C/U/D each).
   - Maintained paginated data access through existing admin API bridge routes.

## Execution Order (Fast Track)

1. Run backend tests (`pytest`) and frontend build (`npm run build`).
2. Run auth + role smoke checks against running services (`python -m app.scripts.smoke_check`).
3. Freeze config and document env matrix.
4. UAT pass with 3 role accounts.
5. Tag release candidate.

## P0 Automation Command

Run this with backend and frontend running:

```bash
python -m app.scripts.smoke_check \
  --backend-url http://127.0.0.1:8000 \
  --frontend-url http://127.0.0.1:3000
```

Optional role credentials for full matrix:

```bash
export P0_INSTRUCTOR_EMAIL=instructor@example.com
export P0_INSTRUCTOR_PASSWORD='***'
export P0_ADMIN_EMAIL=admin@example.com
export P0_ADMIN_PASSWORD='***'
```

Quick local seed for these accounts:

```bash
python -m app.scripts.seed_dev_users
export P0_INSTRUCTOR_EMAIL=instructor@example.com
export P0_INSTRUCTOR_PASSWORD='Secret123!'
export P0_ADMIN_EMAIL=admin@example.com
export P0_ADMIN_PASSWORD='Secret123!'
```

## QA Acceptance Checklist (P0)

- [x] `/login` returns 200.
- [x] Invalid credentials -> controlled `401`.
- [x] Valid login -> `200` + 2 httpOnly cookies.
- [x] Student redirect -> `/dashboard`.
- [x] Instructor redirect -> `/instructor/dashboard`.
- [x] Admin redirect -> `/admin/dashboard`.
- [x] Unauthenticated access to protected route redirects to `/login`.
- [x] Student access to unauthorized role routes is redirected.
- [x] Authenticated access to unauthorized role route is blocked/redirected (all roles).

## Release Checklist (RC)

- [x] Backend: `pytest` green.
- [x] Frontend: `npm run build` green.
- [x] `AUTH_MODE`, `JWT_SECRET`, `JWT_ALGORITHM` verified.
- [x] Frontend API URL envs verified.
- [x] Health endpoint responds (`/health`).
- [x] Rollback command/path documented.

## Rollback Basics

- Backend rollback:
  - `git revert <release_commit_sha>`
  - redeploy backend service
- Frontend rollback:
  - redeploy previous successful frontend artifact/image
  - verify `/login` and `/api/auth` smoke checks

## Current Status

- Milestone 1 complete.
- Milestone 2 P0 complete with automated smoke checks and env hardening.
- Milestone 2 P1 complete (UX state polish, telemetry baseline, UAT script).
- Milestone 2 P1 UAT executed and signed off on 2026-02-03.
- Milestone 2 P2 started on 2026-02-03 (Aya design system rollout in progress).
- P2.1 compact dashboards by role completed on 2026-02-04.
- P2.2 role-surface header harmonization started on 2026-02-04.
- P2.2 role-surface responsive harmonization completed on 2026-02-04.
- P2 role topbar + profile self-service completed on 2026-02-04.
- P2 visual UAT by role executed and signed off on 2026-02-04.
- P3.1 admin users CRUD completed on 2026-02-04.
- P3.2 admin courses CRUD completed on 2026-02-04.
- P3.3 academic content CRUD completed on 2026-02-04.
- P3.4 quizzes CRUD split completed on 2026-02-04.
- P3.5 admin delete operations completed on 2026-02-04.
- P4 role security hardening (content and instructor scope) completed on 2026-02-04.
- P4.1 admin course builder UX-driven completed on 2026-02-04.
- Milestone 2 completed on 2026-02-04.
