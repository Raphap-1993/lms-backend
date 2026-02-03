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

Each role group has its own `layout.tsx` and session guard.

## Auth Model

- Client login form posts to `POST /api/auth`.
- Next route handler proxies to backend auth endpoints and sets httpOnly cookies.
- Middleware (`frontend/middleware.ts`) enforces route access by role.
- Session claims are decoded server-side from cookie token for role/user routing.
- Auth telemetry events are emitted for redirects and auth bridge failures.

## Key Files

- `frontend/app/api/auth/route.ts`
- `frontend/middleware.ts`
- `frontend/lib/auth.ts`
- `frontend/lib/auth-server.ts`
- `frontend/lib/api.ts`
- `frontend/lib/telemetry.ts`
- `frontend/components/PageState.tsx`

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
