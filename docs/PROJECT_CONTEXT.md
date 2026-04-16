# LMS Platform – Project Context

This repo is a monorepo for a production LMS with:
- Backend API (`FastAPI`)
- Frontend web app (`Next.js 14 App Router`)

## Tech Stack
- Python 3.11
- FastAPI
- SQLAlchemy 2.x (modern ORM usage)
- Pydantic v2 + pydantic-settings
- PostgreSQL via Supabase
- psycopg v3
- Alembic for migrations
- Next.js 14 + TypeScript + Tailwind (frontend)

## Architecture Principles
- Clean architecture
- Explicit imports (no magic)
- SQLAlchemy 2.x style (`Mapped`, `mapped_column`)
- No direct table creation, only migrations
- Centralized configuration via `Settings`
- Production-ready code only
- Public v1 contracts must remain stable

## Current Product State
- Auth v1 available with JWT access/refresh.
- Internal read models available for instructor/admin surfaces (`internal-v1`), including:
  - admin dashboard
  - admin users CRUD (paginated, with delete)
  - admin courses CRUD (paginated, with delete)
  - admin sections CRUD (paginated, with delete)
  - admin lessons CRUD (paginated, with delete)
  - admin quizzes CRUD (paginated, with delete)
  - admin enrollments CORD (paginated list + create/update activation/delete)
  - instructor dashboard
- Frontend organized by role route groups:
  - `(public)` login and forgot-password
  - `(student)` dashboard/courses/lessons
  - `(instructor)` dashboard/courses
  - `(admin)` dashboard/users/enrollments/courses
- Admin now includes a guided course builder route:
  - `/admin/courses/[courseId]/builder` (section/lesson/quiz workflow in one context)
  - builder now includes publication-readiness controls (draft/published) based on content completeness
  - publish guardrail is enforced in backend (not only in frontend)
- Frontend auth bridge uses `app/api/auth/route.ts` + httpOnly cookies.
- Role workspaces now share a consistent shell (left sidebar + topbar user card).
- Self profile pages are available by role:
  - `student` -> `/dashboard/profile`
  - `instructor` -> `/instructor/profile`
  - `admin` -> `/admin/profile`
- Admin settings page available:
  - `/admin/settings` for Cloudflare integration configuration (masked secrets)
- Cloudflare Stream onboarding and lesson attachment runbook:
  - `docs/cloudflare-stream-runbook.md`
- Admin builder now includes Cloudflare stream operations for video lessons (upload link, status, attach).

## Current Milestone
- Milestone 1 (stability + architecture alignment): completed.
- Milestone 2 (productization): completed (see `docs/milestone-2.md`).
  - P0: completed
  - P1: completed
  - P2: completed
  - P3.1/P3.2/P3.3/P3.4: completed
  - P4 (role security hardening): completed
  - P4.2 (admin CORD quality gates): completed
  - P5.1/P5.2/P5.3 (admin enrollments + UX hardening): completed
  - P6.1/P6.2 (builder publish workflow + RC validation): completed
  - P8/P9/P10 (accelerated orchestration + quality gates + evidence report): completed

## Architecture Pack

- Consolidated architecture documentation lives in `docs/architecture/README.md`.
- This package includes system overview, module map, data/contracts, critical flows, roadmap, and architecture decisions.
