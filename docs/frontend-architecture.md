# Frontend Architecture (Next.js 14, App Router)

## Scope

This document describes the current production frontend structure and auth model.

## Route Groups

`frontend/app` is organized by role/domain:

- `(public)`
  - `/login`
  - `/forgot-password`
- `(student)`
  - `/dashboard`
  - `/courses`
  - `/courses/[courseId]`
  - `/lessons/[lessonId]`
- `(instructor)`
  - `/instructor/dashboard`
  - `/instructor/courses`
- `(admin)`
  - `/admin/dashboard`
  - `/admin/users`
  - `/admin/courses`
  - `/admin/courses/[courseId]/builder`
  - `/admin/sections`
  - `/admin/lessons`
  - `/admin/quizzes`
  - `/admin/ui-kit`

Each role group has its own `layout.tsx` and session guard.

## Auth Model

- Client login form posts to `POST /api/auth`.
- Next route handler proxies to backend auth endpoints and sets httpOnly cookies.
- Middleware (`frontend/middleware.ts`) enforces route access by role.
- Session claims are decoded server-side from cookie token for role/user routing.
- Auth telemetry events are emitted for redirects and auth bridge failures.

## Key Files

- `frontend/app/api/auth/route.ts`
- `frontend/app/api/admin/users/route.ts`
- `frontend/app/api/admin/users/[userId]/route.ts`
- `frontend/app/api/admin/courses/route.ts`
- `frontend/app/api/admin/courses/[courseId]/route.ts`
- `frontend/app/api/admin/sections/route.ts`
- `frontend/app/api/admin/sections/[sectionId]/route.ts`
- `frontend/app/api/admin/lessons/route.ts`
- `frontend/app/api/admin/lessons/[lessonId]/route.ts`
- `frontend/app/api/admin/quizzes/route.ts`
- `frontend/app/api/admin/quizzes/[quizId]/route.ts`
- `frontend/middleware.ts`
- `frontend/lib/auth.ts`
- `frontend/lib/auth-server.ts`
- `frontend/lib/api.ts`
- `frontend/lib/telemetry.ts`
- `frontend/components/PageState.tsx`
- `frontend/components/admin/AdminUsersManager.tsx`
- `frontend/components/admin/AdminCoursesManager.tsx`
- `frontend/components/admin/AdminSectionsManager.tsx`
- `frontend/components/admin/AdminLessonsManager.tsx`
- `frontend/components/admin/AdminQuizzesManager.tsx`

## Non-Negotiables

- No `localStorage` tokens.
- Role access is centralized (middleware + layouts), not duplicated in pages.
- Use Server Components by default; Client Components only when needed.

## P2 Design Baseline

- Visual theme aligned to Aya Healing Retreats (Icaros programs).
- App shell distribution:
  - left icon rail
  - workspace navigation panel
  - central content board
  - right guidance panel
- Theme is implemented through Tailwind tokens + global gradients and role shells.
- Dashboard IA uses compact KPI rows + short course snapshots to keep laptop vertical scroll low.
- Reusable role KPI component: `frontend/components/MetricGrid.tsx`.
- Reusable role page heading component: `frontend/components/WorkspaceHeader.tsx`.
- Reusable role loading skeletons: `frontend/components/WorkspaceLoading.tsx`.
- Reusable admin CRUD layout primitives: `frontend/components/admin/AdminCrudLayout.tsx`.
- Role shell topbar now uses a single contextual CTA per role to avoid duplicated navigation actions.
- Admin CRUD forms now use shared responsive breakpoints for mobile/tablet/desktop density.
- Visual UAT pass recorded in `docs/uat-p2.md`.

## P3 Admin Operations Baseline

- Admin users, courses, sections, lessons, and quizzes use the same UX pattern:
  - inbox table with server-backed pagination/filtering
  - separate create panel toggled from the header action
  - row-level update/delete actions with controlled confirmation and feedback
- All admin operations stay behind role guards (`admin`) and Next route handlers.

## P4.1 Course Builder (Admin)

- Dedicated course workspace: `/admin/courses/[courseId]/builder`.
- Builder keeps one active course context and one active section context to avoid manual ID entry.
- Guided sequence in one screen:
  - create/update/delete sections
  - create/update/delete lessons
  - create/update/delete quizzes
- Lists stay paginated and filterable (`page`, `page_size`, `q`, `section_id`) through existing admin API bridges.

## Admin UI Kit

- Route: `/admin/ui-kit`.
- Purpose: visual reference of reusable admin interaction patterns before requesting implementation.
