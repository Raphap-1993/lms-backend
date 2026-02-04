# P3.3 - Academic Content CRUD (Execution Plan)

## Goal

Close content authoring operations with role-safe, production-ready flows for:
- modules (`sections` in backend model)
- lessons
- video attachment/readiness

All new authoring endpoints remain **internal-only** and must not change public v1 contracts.

## Scope

### In

1. Internal admin content CRUD (`internal-v1`)
   - list/create/update for sections (modules)
   - list/create/update for lessons
   - attach/update video metadata for video lessons
2. Instructor operational flow
   - list assigned-course lessons with readiness
   - upload URL + status checks
   - mark ready with validation feedback
3. Frontend admin/instructor surfaces
   - role-guarded pages and API bridges
   - controlled error states (`401/403/404/409/422`)
4. UAT + smoke updates for content flows

### Out (for this phase)

- Student-facing redesign of curriculum UX.
- Rich editor for lesson text/quiz authoring.
- Bulk import/export.

## Role Matrix (Target)

- `admin`
  - full content operations for any course
- `instructor`
  - content operations only for owned/assigned course scope
  - no user/course governance operations
- `student`
  - read-only learning flow (no authoring access)

## Backend Work Packages

1. Internal admin content domain
   - `app/domains/internal_admin_sections/*`
   - `app/domains/internal_admin_lessons/*`
   - pagination + query filters where list size can grow
2. Instructor guard hardening
   - enforce ownership/assignment checks for lesson/video operations
3. Contracts
   - internal schemas with `contract_version = "internal-v1"` for list responses
   - stable error mapping for validation/conflicts/not found
4. Tests
   - service tests for list/create/update paths
   - router tests for role-guard behavior and error codes

## Frontend Work Packages

1. Next API route handlers (bridge)
   - `/api/admin/sections`
   - `/api/admin/sections/[sectionId]`
   - `/api/admin/lessons`
   - `/api/admin/lessons/[lessonId]`
2. Admin content manager UI
   - paginated inbox pattern (same as users/courses)
   - separate create panel
   - row-level update actions
3. Instructor content operations
   - readiness + video operations in instructor courses surface
4. Role-safe navigation
   - no duplicate actions across topbar/sidebar
   - consistent UX states for empty/loading/error

## Acceptance Criteria (P3.3)

1. Admin can create/update sections and lessons for a selected course.
2. Admin can attach/update video metadata on video lessons.
3. Instructor can perform allowed content operations only within assigned scope.
4. Unauthorized role/path returns controlled response (no 500).
5. Frontend flows preserve httpOnly cookie auth and App Router architecture.
6. `pytest`, frontend build, and smoke/UAT checks pass.

## Validation Plan

1. Backend
   - `pytest`
2. Frontend
   - `npm --prefix frontend run build`
3. Smoke
   - `python -m app.scripts.smoke_check --backend-url http://127.0.0.1:8000 --frontend-url http://127.0.0.1:3000`
4. UAT extension
   - new script section for admin/instructor content CRUD happy/error paths

## Execution Order (Fast Track)

1. Backend internal sections/lessons CRUD + tests.
2. Next API bridges + frontend types/api clients.
3. Admin content UI (table/create/edit, paginated).
4. Instructor content operations integration + role checks.
5. UAT update and release gate validation.
