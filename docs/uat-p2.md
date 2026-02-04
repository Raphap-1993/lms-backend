# P2 Visual UAT (Role Surfaces)

## Scope

Validate final P2 UX harmonization for:
- `student`
- `instructor`
- `admin`

Focus:
- visual consistency (topbar/sidebar/page header patterns)
- responsive behavior (compact/usable on laptop + mobile widths)
- role route health and access guards

## Preconditions

1. Backend running on `http://127.0.0.1:8000`
2. Frontend running on `http://127.0.0.1:3000`
3. Seed users available:
   - `student@example.com`
   - `instructor@example.com`
   - `admin@example.com`

## Validation Commands

```bash
python -m app.scripts.seed_dev_users
P0_INSTRUCTOR_EMAIL=instructor@example.com \
P0_INSTRUCTOR_PASSWORD='Secret123!' \
P0_ADMIN_EMAIL=admin@example.com \
P0_ADMIN_PASSWORD='Secret123!' \
python -m app.scripts.smoke_check --backend-url http://127.0.0.1:8000 --frontend-url http://127.0.0.1:3000
npm --prefix frontend run build
```

Additional route checks were executed for authenticated role surfaces:
- student: `/dashboard`, `/courses`, `/dashboard/profile`
- instructor: `/instructor/dashboard`, `/instructor/courses`, `/instructor/profile`
- admin: `/admin/dashboard`, `/admin/users`, `/admin/courses`, `/admin/sections`, `/admin/lessons`, `/admin/quizzes`, `/admin/profile`

Guard redirect checks:
- student -> `/admin/dashboard` redirects to `/dashboard`
- instructor -> `/admin/dashboard` redirects to `/instructor/dashboard`
- admin -> `/dashboard` redirects to `/admin/dashboard`

## Pass Criteria

- Login success + role redirects are stable.
- Main role pages render `200` with no runtime errors.
- Guard redirects enforce role boundaries.
- No duplicated navigation actions between topbar/sidebar.
- CRUD panels preserve pagination and action discoverability on mobile/laptop.

## Execution Record

Date: 2026-02-04

- Result: **PASS**
- Smoke checks: passed (`student`, `instructor`, `admin`)
- Frontend build: passed
- Route health checks by role: passed (`200`)
- Guard redirect checks: passed (`307` to expected role dashboards)
