# P1 UAT Script (PM/QA)

## Scope

Validate P1 readiness for:
- Role-based login redirects.
- Auth guard redirects.
- Empty/error state UX on role pages.

## Preconditions

1. Backend running: `uvicorn app.main:app --reload`
2. Frontend running: `npm --prefix frontend run dev`
3. Frontend env configured (`frontend/.env.local`) with backend URL.
4. Seed users available:
   - `student@example.com`
   - `instructor@example.com`
   - `admin@example.com`

## Test Accounts

- Password: `Secret123!` (or local seeded password).

## UAT Steps

1. **Invalid login**
   - Open `/login`.
   - Submit valid email with wrong password.
   - Expected: request returns controlled `401`, inline error is shown, no crash.

2. **Student happy path**
   - Login with `student@example.com`.
   - Expected: redirect to `/dashboard` and student shell is visible.
   - Open `/courses` and `/courses/<courseId>?enrollment_id=<id>` from UI links.
   - Expected: pages render; empty states are user-friendly when data is missing.

3. **Instructor happy path**
   - Login with `instructor@example.com`.
   - Expected: redirect to `/instructor/dashboard`.
   - Open `/instructor/courses`.
   - Expected: assigned-courses view or clear empty state.

4. **Admin happy path**
   - Login with `admin@example.com`.
   - Expected: redirect to `/admin/dashboard`.
   - Open `/admin/users` and `/admin/courses`.
   - Expected: list data or clear empty state.

5. **Role guard validation**
   - While logged in as student, open `/admin/dashboard`.
   - Expected: redirected to `/dashboard`.
   - While logged in as instructor, open `/dashboard`.
   - Expected: redirected to `/instructor/dashboard`.

6. **Logout**
   - Click `Sign out`.
   - Expected: redirected to `/login`, protected route navigation sends user back to login.

7. **Error state validation**
   - Login successfully, then stop backend.
   - Refresh `/dashboard`, `/instructor/dashboard`, or `/admin/dashboard`.
   - Expected: clear "unavailable" state card appears (no raw stack trace).

## Pass Criteria

- No `500` for invalid credentials.
- Redirects honor role matrix.
- Empty/error states render intentionally for all role surfaces.
- Login/logout flow remains end-to-end functional with httpOnly cookies.

## Execution Record

Date: 2026-02-03

- Result: PASS
- Smoke command: `python -m app.scripts.smoke_check --backend-url http://127.0.0.1:8000 --frontend-url http://127.0.0.1:3000` (passed with student/instructor/admin checks).
- Invalid login check: `POST /api/auth` returns `401` (controlled).
- Role redirects: student/instructor/admin redirect and guard behavior validated.
- Logout check: protected routes redirect back to `/login?next=...` after sign-out.
- Error-state check: with backend stopped, role dashboards render explicit "unavailable" state cards.
