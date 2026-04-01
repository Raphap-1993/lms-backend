# Auth v1 (JWT)

This LMS uses **JWT (HS256)** with access + refresh tokens.
Auth is optional in dev and can be enforced in production.

## Environment

- `AUTH_MODE=optional|required|disabled` (default: `optional`)
- `JWT_SECRET=<strong secret>` (**required to issue/refresh/revoke tokens**)
- `JWT_ALGORITHM=HS256` (current supported algorithm)
- `JWT_ACCESS_EXPIRE_MINUTES` (settings)
- `JWT_REFRESH_EXPIRE_DAYS` (settings)

Frontend (`frontend/.env.local`) backend URL variables accepted by the Next auth bridge:
- `API_BASE_URL`
- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_API_BASE_URL`
- Template file: `frontend/.env.local.example`

## Token Flow

1. **Login** (`POST /auth/login`)
   - Validates email/password.
   - Issues short-lived access token and long-lived refresh token.
2. **Refresh** (`POST /auth/refresh`)
   - Rotates refresh token.
   - Revokes previous refresh token.
   - Issues a new access token.
3. **Logout** (`POST /auth/logout`)
   - Revokes the provided refresh token (idempotent).

## Password Reset

Endpoints:
- **Request reset email** (`POST /auth/password-reset/request`)
- **Confirm reset / set password** (`POST /auth/password-reset/confirm`)

Notes:
- The confirm endpoint is intentionally under `/auth/*` so it remains accessible without a token even when `AUTH_MODE=required`.
- Tokens are one-time use and expire (server-side).
- Reset request endpoint applies anti-spam throttling per user (minimum interval between token issuance attempts).
- Password policy is enforced server-side on reset/set/update flows:
  - minimum 10 characters
  - at least one uppercase letter
  - at least one lowercase letter
  - at least one number
- Email delivery uses SMTP configuration (`EMAIL_MODE=smtp` + `SMTP_*` env vars). See `.env.example`.
- Transactional emails:
  - request endpoint sends reset-link email
  - confirm endpoint sends password-updated confirmation email (best effort)

## Production Activation

- Set `AUTH_MODE=required`, `JWT_SECRET`, and `JWT_ALGORITHM=HS256`.
- Auth endpoints remain accessible without a token.
- Existing student read models stay unchanged.

## Frontend Auth Bridge

- Route handler: `frontend/app/api/auth/route.ts`
- Login call: Frontend form -> `POST /api/auth` -> backend `POST /auth/login`
- Cookies set by Next route handler:
  - `lms_access_token` (httpOnly)
  - `lms_refresh_token` (httpOnly)
- Post-login redirect is resolved by role claim:
  - `student` -> `/dashboard`
  - `instructor` -> `/instructor/dashboard`
  - `admin` -> `/admin/dashboard`

## Profile Self-Service (P2)

- Route handler: `frontend/app/api/profile/route.ts`
- `GET /api/profile` loads current authenticated user profile.
- `PATCH /api/profile` updates current authenticated user email/password.
- Backend persistence path:
  - `PATCH /users/{user_id}` (self or admin only)
- Cookies remain httpOnly; no token storage in `localStorage`.

## Notes

- Roles are internal (`student`, `instructor`, `admin`) and used only by backend guards.
- Instructor/admin content operations are role-protected:
  - `/instructor/*` authoring endpoints -> `instructor` or `admin`
  - `/admin/lessons/{lesson_id}/video` -> `admin`
  - Instructor dashboard scope is validated against token subject for instructor role.
- Video upload/status integration with Cloudflare Stream:
  - `POST /instructor/videos/upload-url`
  - `GET /instructor/videos/{stream_id}/status`
  - runtime credentials can be managed by admin at `/admin/settings`
  - Operational runbook: `docs/cloudflare-stream-runbook.md`
- Public v1 contracts are untouched.
